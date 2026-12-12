import hashlib
import hmac
import uuid
from decimal import Decimal

import requests
from django.conf import settings
from django.db import transaction
from django.db.models import F, Q, Sum
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .models import (
    ActivityLog,
    Banner,
    Category,
    Coupon,
    DeliveryZone,
    Order,
    OrderItem,
    Product,
    ProductVariation,
    Review,
    StoreSettings,
)
from .permissions import IsCatalogManager, IsOrderManagerOrOwner, IsStoreStaffOrReadOnly
from .serializers import (
    BannerSerializer,
    CategorySerializer,
    CheckoutCreateSerializer,
    OrderSerializer,
    ProductSerializer,
    ReviewSerializer,
)


class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = [IsCatalogManager]

    def get_queryset(self):
        qs = Category.objects.all()
        if not (self.request.user.is_authenticated and self.request.user.role != "customer"):
            qs = qs.filter(published=True)
        return qs.annotate(
            in_stock_count=Sum(
                "products__variations__stock",
                filter=Q(products__published=True, products__variations__stock__gt=0),
            )
        )


class ProductViewSet(viewsets.ModelViewSet):
    """
    - Public storefront ONLY lists published products with stock > 0.
      Once the last unit is bought (total_stock == 0), the product disappears automatically.
    - Admin POST checks (name, category): if it already exists, it increments
      the variation stock quantity on that single product object instead of duplicating it.
    """

    serializer_class = ProductSerializer
    permission_classes = [IsCatalogManager]

    def get_queryset(self):
        user = self.request.user
        is_staff_viewer = bool(user.is_authenticated and (user.is_staff or user.role != "customer"))
        qs = Product.objects.prefetch_related("variations", "reviews").select_related("category")
        if not is_staff_viewer:
            qs = (
                qs.filter(published=True)
                .annotate(stock_sum=Sum("variations__stock"))
                .filter(stock_sum__gt=0)
            )
        category_id = self.request.query_params.get("category")
        if category_id:
            qs = qs.filter(category_id=category_id)
        return qs

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        variations_data = data.pop("variations", [])

        existing = Product.objects.select_for_update().filter(
            category=data["category"],
            name__iexact=data["name"].strip(),
        ).first()

        if existing:
            added_units = 0
            for var_data in variations_data:
                qty = max(0, int(var_data.get("stock", 0)))
                added_units += qty
                existing_var = existing.variations.filter(
                    Q(sku__iexact=var_data.get("sku", ""))
                    | Q(color__iexact=var_data["color"], size__iexact=var_data["size"])
                ).first()
                if existing_var:
                    existing_var.stock = F("stock") + qty
                    existing_var.save(update_fields=["stock"])
                else:
                    ProductVariation.objects.create(product=existing, **var_data)

            existing.published = data.get("published", existing.published)
            existing.save(update_fields=["published", "updated_at"])
            ActivityLog.objects.create(
                actor_name=request.user.username,
                actor_role=getattr(request.user, "role", "staff"),
                action=f"Restocked Existing Product (+{added_units} qty)",
                entity_type="Inventory",
                entity_label=existing.name,
            )
            return Response(ProductSerializer(existing).data, status=status.HTTP_200_OK)

        base_slug = slugify(data.get("slug") or data["name"])
        data["slug"] = base_slug or f"prod-{uuid.uuid4().hex[:8]}"
        product = Product.objects.create(**data)
        for var_data in variations_data:
            ProductVariation.objects.create(product=product, **var_data)

        ActivityLog.objects.create(
            actor_name=request.user.username,
            actor_role=getattr(request.user, "role", "staff"),
            action="Created Product",
            entity_type="Product",
            entity_label=product.name,
        )
        return Response(ProductSerializer(product).data, status=status.HTTP_201_CREATED)


class BannerViewSet(viewsets.ModelViewSet):
    serializer_class = BannerSerializer
    permission_classes = [IsStoreStaffOrReadOnly]

    def get_queryset(self):
        return Banner.objects.filter(active=True).exclude(position="promo").order_by("display_order")


class ReviewViewSet(viewsets.ModelViewSet):
    serializer_class = ReviewSerializer

    def get_queryset(self):
        qs = Review.objects.select_related("product").all()
        if not (self.request.user.is_authenticated and self.request.user.role != "customer"):
            qs = qs.filter(status="approved")
        return qs

    def perform_create(self, serializer):
        product = serializer.validated_data["product"]
        user = self.request.user if self.request.user.is_authenticated else None
        is_verified = False
        order_number = ""

        if user:
            bought = (
                Order.objects.filter(
                    Q(customer=user) | Q(customer_email__iexact=user.email),
                    items__product=product,
                )
                .order_by("-created_at")
                .first()
            )
            if bought:
                is_verified = True
                order_number = bought.order_number

        settings_obj = StoreSettings.objects.first()
        auto_approve = bool(settings_obj and settings_obj.auto_approve_reviews)
        serializer.save(
            customer=user,
            verified_purchase=is_verified,
            order_number=order_number,
            status="approved" if (is_verified or auto_approve) else "pending",
        )


@api_view(["POST"])
@permission_classes([AllowAny])
@transaction.atomic
def checkout_order(request):
    """
    Atomically locks product variations via select_for_update(), verifies stock,
    decrements quantities immediately (hiding sold-out products from catalog),
    and optionally initializes a Chapa Ethiopia hosted checkout session.
    """
    serializer = CheckoutCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    payload = serializer.validated_data

    zone = DeliveryZone.objects.filter(id=payload["delivery_zone_id"], active=True).first()
    if not zone:
        return Response({"detail": "Selected courier zone is unavailable."}, status=400)

    store_cfg = StoreSettings.objects.first()
    tax_percent = store_cfg.tax_percent if store_cfg else Decimal("0.00")
    exchange_rate = store_cfg.exchange_rate_etb if store_cfg else Decimal("125.00")

    subtotal = Decimal("0.00")
    locked_lines = []

    for item in payload["items"]:
        variation = (
            ProductVariation.objects.select_for_update()
            .select_related("product")
            .filter(id=item["variation_id"], product_id=item["product_id"], product__published=True)
            .first()
        )
        if not variation or variation.stock < item["quantity"]:
            return Response(
                {"detail": "Insufficient stock for one or more selected items."},
                status=status.HTTP_409_CONFLICT,
            )
        unit_price = variation.product.price_usd + variation.price_delta_usd
        subtotal += unit_price * item["quantity"]
        locked_lines.append((variation, item["quantity"], unit_price))

    discount_usd = Decimal("0.00")
    coupon_code = payload.get("coupon_code", "").strip().upper()
    if coupon_code:
        coupon = Coupon.objects.select_for_update().filter(code__iexact=coupon_code, active=True).first()
        if coupon and coupon.usage_count < coupon.max_uses and subtotal >= coupon.min_order_amount_usd:
            if coupon.discount_type == "percent":
                discount_usd = (subtotal * coupon.value / Decimal("100")).quantize(Decimal("0.01"))
            else:
                discount_usd = min(subtotal, coupon.value)
            coupon.usage_count = F("usage_count") + 1
            coupon.save(update_fields=["usage_count"])
        else:
            coupon_code = ""

    after_discount = max(Decimal("0.00"), subtotal - discount_usd)
    delivery_fee = Decimal("0.00") if after_discount >= Decimal("300.00") else zone.fee_usd
    tax_usd = (after_discount * tax_percent / Decimal("100")).quantize(Decimal("0.01"))
    total_usd = (after_discount + delivery_fee + tax_usd).quantize(Decimal("0.01"))

    order_number = f"NUHA-{uuid.uuid4().hex[:6].upper()}"
    tx_ref = f"CHAPA-NH-{uuid.uuid4().hex[:8].upper()}" if payload["payment_method"] == "chapa" else None

    order = Order.objects.create(
        order_number=order_number,
        customer=request.user if request.user.is_authenticated else None,
        customer_name=payload["customer_name"],
        customer_email=payload["customer_email"],
        customer_phone=payload["customer_phone"],
        shipping_address=payload["shipping_address"],
        city=payload["city"],
        delivery_zone_name=zone.name,
        subtotal_usd=subtotal,
        discount_usd=discount_usd,
        coupon_code=coupon_code,
        delivery_fee_usd=delivery_fee,
        tax_usd=tax_usd,
        total_usd=total_usd,
        payment_method=payload["payment_method"],
        chapa_tx_ref=tx_ref,
        timeline=[
            {
                "status": "pending",
                "label": "Order Placed",
                "note": "Stock reserved atomically upon checkout.",
                "timestamp": timezone.now().isoformat(),
            }
        ],
    )

    for variation, qty, unit_price in locked_lines:
        OrderItem.objects.create(
            order=order,
            product=variation.product,
            variation=variation,
            product_name=variation.product.name,
            color=variation.color,
            size=variation.size,
            sku=variation.sku,
            unit_price_usd=unit_price,
            quantity=qty,
        )
        variation.stock = F("stock") - qty
        variation.save(update_fields=["stock"])

    chapa_checkout_url = None
    if payload["payment_method"] == "chapa" and settings.CHAPA_SECRET_KEY:
        total_etb = str((total_usd * exchange_rate).quantize(Decimal("0.01")))
        resp = requests.post(
            f"{settings.CHAPA_BASE_URL}/transaction/initialize",
            headers={"Authorization": f"Bearer {settings.CHAPA_SECRET_KEY}"},
            json={
                "amount": total_etb,
                "currency": "ETB",
                "email": payload["customer_email"],
                "first_name": payload["customer_name"].split(" ")[0],
                "tx_ref": tx_ref,
            },
            timeout=10,
        )
        if resp.ok:
            chapa_checkout_url = resp.json().get("data", {}).get("checkout_url")

    data = OrderSerializer(order).data
    if chapa_checkout_url:
        data["chapa_checkout_url"] = chapa_checkout_url
    return Response(data, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([AllowAny])
def chapa_webhook(request):
    """
    Verifies Chapa HMAC-SHA256 webhook signature before marking payment paid.
    """
    secret = settings.CHAPA_WEBHOOK_SECRET
    if not secret:
        return Response({"detail": "Webhook secret not configured."}, status=503)

    signature = request.headers.get("Chapa-Signature", "")
    expected = hmac.new(secret.encode("utf-8"), request.body, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(signature, expected):
        return Response({"detail": "Invalid signature."}, status=403)

    tx_ref = request.data.get("tx_ref")
    order = Order.objects.filter(chapa_tx_ref=tx_ref).first()
    if not order:
        return Response({"detail": "Order not found."}, status=404)

    order.payment_status = "paid"
    order.chapa_verified_at = timezone.now()
    if order.status == "pending":
        order.status = "confirmed"
    order.save(update_fields=["payment_status", "chapa_verified_at", "status"])
    return Response({"status": "verified"})


class OrderViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated, IsOrderManagerOrOwner]

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser or user.role in {"super_admin", "store_manager", "order_ops"}:
            return Order.objects.prefetch_related("items").all()
        return Order.objects.prefetch_related("items").filter(customer=user)

    @action(detail=True, methods=["post"], permission_classes=[IsStoreStaffOrReadOnly])
    def verify_payment(self, request, pk=None):
        order = self.get_object()
        order.payment_status = "paid"
        order.chapa_verified_at = timezone.now()
        if order.status == "pending":
            order.status = "confirmed"
        order.save(update_fields=["payment_status", "chapa_verified_at", "status"])
        return Response(OrderSerializer(order).data)
