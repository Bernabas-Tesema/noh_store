import hashlib
import hmac
import logging
import os
import uuid
from decimal import Decimal

import requests
from django.conf import settings
from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.files.storage import default_storage
from django.core.mail import send_mail
from django.db import transaction
from django.db.models import F, Q, Sum
from django.db.models.functions import Coalesce
from django.urls import reverse
from django.utils import timezone
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.utils.text import slugify
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, parser_classes, permission_classes
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

from .models import (
    ActivityLog,
    Banner,
    Category,
    ContactMessage,
    Coupon,
    DeliverySettings,
    DeliveryZone,
    FaqItem,
    FooterConfig,
    HomepageSection,
    MediaAsset,
    NavLinkItem,
    Order,
    OrderItem,
    PageContent,
    PaymentSettings,
    Product,
    ProductVariation,
    Review,
    RolePermissionConfig,
    StoreSettings,
)
from .permissions import (
    IsCatalogManager,
    IsContentManagerOrReadOnly,
    IsOrderManager,
    IsOrderManagerOrOwner,
    IsReviewPermission,
    IsSettingsManagerOrReadOnly,
    IsStoreStaff,
    IsSuperAdmin,
)
from .serializers import (
    ActivityLogSerializer,
    AdminUserManageSerializer,
    BannerSerializer,
    CategorySerializer,
    CheckoutCreateSerializer,
    ContactMessageSerializer,
    CouponSerializer,
    CouponValidateSerializer,
    DeliverySettingsSerializer,
    DeliveryZoneSerializer,
    FaqItemSerializer,
    FooterConfigSerializer,
    HomepageSectionSerializer,
    LoginSerializer,
    MediaAssetSerializer,
    NavLinkItemSerializer,
    OrderSerializer,
    PageContentSerializer,
    PaymentSettingsSerializer,
    ProductSerializer,
    RegisterSerializer,
    ReviewSerializer,
    RolePermissionConfigSerializer,
    StoreSettingsSerializer,
    UserProfileSerializer,
)

User = get_user_model()
logger = logging.getLogger(__name__)


def _is_staff_user(user) -> bool:
    return bool(user and user.is_authenticated and (user.is_superuser or user.is_staff or user.role != "customer"))


def _log_activity(user, action_text: str, entity_type: str, entity_label: str) -> None:
    actor_name = getattr(user, "username", "system") if user and user.is_authenticated else "system"
    actor_role = getattr(user, "role", "system") if user and user.is_authenticated else "system"
    ActivityLog.objects.create(
        actor_name=actor_name,
        actor_role=actor_role,
        action=action_text,
        entity_type=entity_type,
        entity_label=entity_label,
    )


def _reorder_model_instance(model_cls, instance, direction: str) -> bool:
    if direction not in ("up", "down"):
        return False
    ordered = list(model_cls.objects.order_by("display_order", "id"))
    idx = next((i for i, item in enumerate(ordered) if item.pk == instance.pk), None)
    if idx is None:
        return False
    swap_idx = idx - 1 if direction == "up" else idx + 1
    if swap_idx < 0 or swap_idx >= len(ordered):
        return True
    other = ordered[swap_idx]
    instance.display_order, other.display_order = other.display_order, instance.display_order
    if instance.display_order == other.display_order:
        other.display_order = swap_idx + 1 if direction == "up" else swap_idx
        instance.display_order = idx if direction == "up" else idx + 2
    instance.save(update_fields=["display_order"])
    other.save(update_fields=["display_order"])
    return True


def _validate_coupon_for_subtotal(code: str, subtotal: Decimal):
    clean_code = code.strip().upper()
    if not clean_code:
        return False, None, Decimal("0.00"), "Coupon code is required."
    coupon = Coupon.objects.filter(code__iexact=clean_code, active=True).first()
    if not coupon:
        return False, None, Decimal("0.00"), "Invalid or inactive coupon code."
    if coupon.expires_at and coupon.expires_at < timezone.localdate():
        return False, None, Decimal("0.00"), "This coupon has expired."
    if coupon.usage_count >= coupon.max_uses:
        return False, None, Decimal("0.00"), "This coupon has reached its usage limit."
    if subtotal < coupon.min_order_amount_usd:
        return (
            False,
            None,
            Decimal("0.00"),
            f"Minimum order of ${coupon.min_order_amount_usd} required for this coupon.",
        )
    if coupon.discount_type == "percent":
        discount = (subtotal * coupon.value / Decimal("100")).quantize(Decimal("0.01"))
    else:
        discount = min(subtotal, coupon.value).quantize(Decimal("0.01"))
    return True, coupon, discount, ""


def _jwt_payload_for_user(user) -> dict:
    refresh = RefreshToken.for_user(user)
    return {
        "access": str(refresh.access_token),
        "refresh": str(refresh),
        "user": UserProfileSerializer(user).data,
    }


def _send_verification_email(user, request=None) -> bool:
    """Send an account verification email with a signed single-use token."""
    if not user.email:
        return False

    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    verify_path = f"{reverse('auth-verify-email')}?uid={uid}&token={token}"
    if request is not None:
        verify_url = request.build_absolute_uri(verify_path)
    else:
        base_url = getattr(settings, "FRONTEND_URL", "http://localhost:8000").rstrip("/")
        verify_url = f"{base_url}{verify_path}"

    display_name = f"{user.first_name} {user.last_name}".strip() or user.username
    subject = "Verify your NUHA STORE account"
    message = (
        f"Hello {display_name},\n\n"
        "Thank you for creating an account with NUHA STORE.\n"
        "Please verify your email address by opening the link below:\n\n"
        f"{verify_url}\n\n"
        "If you did not create this account, you can safely ignore this email."
    )
    try:
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )
        return True
    except Exception:
        logger.exception("Failed to send verification email to %s", user.email)
        return False


# ================= AUTH & PROFILE =================


@api_view(["POST"])
@permission_classes([AllowAny])
def register_customer(request):
    serializer = RegisterSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data

    parts = data["full_name"].strip().split(" ", 1)
    first_name = parts[0]
    last_name = parts[1] if len(parts) > 1 else ""
    base_username = slugify(data["email"].split("@")[0]) or "customer"
    username = base_username
    while User.objects.filter(username=username).exists():
        username = f"{base_username}-{uuid.uuid4().hex[:4]}"

    user = User.objects.create_user(
        username=username,
        email=data["email"],
        password=data["password"],
        first_name=first_name,
        last_name=last_name,
        phone=data.get("phone", ""),
        city=data.get("city", "Addis Ababa"),
        default_address=data.get("default_address", ""),
        role="customer",
        status="active",
        email_verified=False,
    )
    email_sent = _send_verification_email(user, request=request)
    payload = _jwt_payload_for_user(user)
    payload["verification_email_sent"] = email_sent
    return Response(payload, status=status.HTTP_201_CREATED)


@api_view(["GET", "POST"])
@permission_classes([AllowAny])
def verify_email(request):
    uid = (request.query_params.get("uid") or request.data.get("uid") or "").strip()
    token = (request.query_params.get("token") or request.data.get("token") or "").strip()
    if not uid or not token:
        return Response(
            {"detail": "Both uid and token are required."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        user_id = force_str(urlsafe_base64_decode(uid))
        user = User.objects.get(pk=user_id)
    except (TypeError, ValueError, OverflowError, User.DoesNotExist):
        return Response(
            {"detail": "Invalid verification link."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    if user.email_verified:
        return Response({"detail": "Email is already verified.", "email_verified": True})

    if not default_token_generator.check_token(user, token):
        return Response(
            {"detail": "Verification link is invalid or has expired."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    user.email_verified = True
    user.save(update_fields=["email_verified"])
    return Response({"detail": "Email verified successfully.", "email_verified": True})


@api_view(["POST"])
@permission_classes([AllowAny])
def resend_verification_email(request):
    if request.user and request.user.is_authenticated:
        user = request.user
    else:
        email = (request.data.get("email") or "").strip().lower()
        if not email:
            return Response(
                {"detail": "Email address is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user = User.objects.filter(email__iexact=email).first()
        if not user:
            return Response(
                {"detail": "If an account exists for that email, a verification email has been sent."}
            )

    if user.email_verified:
        return Response({"detail": "Email is already verified.", "email_verified": True})

    sent = _send_verification_email(user, request=request)
    if not sent:
        return Response(
            {"detail": "Could not send verification email. Check email configuration."},
            status=status.HTTP_503_SERVICE_UNAVAILABLE,
        )
    return Response({"detail": "Verification email sent.", "verification_email_sent": True})


@api_view(["POST"])
@permission_classes([AllowAny])
def login_user(request):
    serializer = LoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    identifier = serializer.validated_data["email"].strip()
    password = serializer.validated_data["password"]

    candidate = User.objects.filter(Q(email__iexact=identifier) | Q(username__iexact=identifier)).first()
    if not candidate:
        return Response({"detail": "Invalid credentials."}, status=status.HTTP_401_UNAUTHORIZED)

    user = authenticate(request, username=candidate.username, password=password)
    if not user:
        return Response({"detail": "Invalid credentials."}, status=status.HTTP_401_UNAUTHORIZED)
    if user.status == "blocked" or not user.is_active:
        return Response({"detail": "Account is disabled or blocked."}, status=status.HTTP_403_FORBIDDEN)

    return Response(_jwt_payload_for_user(user))


@api_view(["GET", "PATCH"])
@permission_classes([IsAuthenticated])
def me_profile(request):
    user = request.user
    if request.method == "GET":
        return Response(UserProfileSerializer(user).data)

    allowed = {"first_name", "last_name", "phone", "city", "default_address"}
    full_name = request.data.get("full_name")
    if isinstance(full_name, str) and full_name.strip():
        parts = full_name.strip().split(" ", 1)
        user.first_name = parts[0]
        user.last_name = parts[1] if len(parts) > 1 else ""
    for field in allowed:
        if field in request.data:
            setattr(user, field, request.data[field])
    user.save()
    return Response(UserProfileSerializer(user).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def toggle_wishlist(request):
    product_id = request.data.get("product_id")
    product = Product.objects.filter(pk=product_id, published=True).first()
    if not product:
        return Response({"detail": "Product not found."}, status=status.HTTP_404_NOT_FOUND)
    user = request.user
    if user.wishlist.filter(pk=product.pk).exists():
        user.wishlist.remove(product)
        added = False
    else:
        user.wishlist.add(product)
        added = True
    return Response(
        {
            "added": added,
            "wishlist_ids": list(user.wishlist.values_list("id", flat=True)),
        }
    )


# ================= CATALOG & INVENTORY =================


class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    permission_classes = [IsCatalogManager]

    def get_queryset(self):
        qs = Category.objects.all()
        if not _is_staff_user(self.request.user):
            qs = qs.filter(published=True)
        return qs.annotate(
            in_stock_count=Coalesce(
                Sum(
                    "products__variations__stock",
                    filter=Q(products__published=True, products__variations__stock__gt=0),
                ),
                0,
            )
        )

    @action(detail=True, methods=["post"], permission_classes=[IsCatalogManager])
    def reorder(self, request, pk=None):
        category = self.get_object()
        direction = request.data.get("direction", "")
        if not _reorder_model_instance(Category, category, direction):
            return Response({"detail": "direction must be 'up' or 'down'."}, status=status.HTTP_400_BAD_REQUEST)
        return Response(self.get_serializer(category).data)


class ProductViewSet(viewsets.ModelViewSet):
    """
    - Public storefront ONLY lists published products with stock > 0.
      Once the last unit is bought (total_stock == 0), the product disappears automatically.
    - Admin POST checks (name, category): if it already exists, it increments
      the variation stock quantity on that single product object instead of duplicating it.
    """

    serializer_class = ProductSerializer
    permission_classes = [IsCatalogManager]

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        ctx["store_settings"] = StoreSettings.objects.first()
        return ctx

    def get_queryset(self):
        qs = Product.objects.prefetch_related("variations", "reviews").select_related("category")
        if not _is_staff_user(self.request.user):
            qs = (
                qs.filter(published=True)
                .annotate(stock_sum=Coalesce(Sum("variations__stock"), 0))
                .filter(stock_sum__gt=0)
            )
        category_id = self.request.query_params.get("category")
        if category_id:
            qs = qs.filter(category_id=category_id)
        featured = self.request.query_params.get("featured")
        if featured in ("true", "1"):
            qs = qs.filter(featured=True)
        search = self.request.query_params.get("q")
        if search:
            qs = qs.filter(
                Q(name__icontains=search)
                | Q(collection__icontains=search)
                | Q(material__icontains=search)
                | Q(description__icontains=search)
            )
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
                var_data.pop("id", None)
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
            existing.refresh_from_db()
            _log_activity(
                request.user,
                f"Restocked Existing Product (+{added_units} qty)",
                "Inventory",
                existing.name,
            )
            return Response(self.get_serializer(existing).data, status=status.HTTP_200_OK)

        base_slug = slugify(data["name"]) or f"prod-{uuid.uuid4().hex[:8]}"
        slug = base_slug
        while Product.objects.filter(slug=slug).exists():
            slug = f"{base_slug}-{uuid.uuid4().hex[:4]}"
        data["slug"] = slug
        product = Product.objects.create(**data)
        for var_data in variations_data:
            var_data.pop("id", None)
            ProductVariation.objects.create(product=product, **var_data)

        _log_activity(request.user, "Created Product", "Product", product.name)
        return Response(self.get_serializer(product).data, status=status.HTTP_201_CREATED)

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        variations_data = data.pop("variations", None)

        for attr, val in data.items():
            setattr(instance, attr, val)
        instance.save()

        if variations_data is not None:
            kept_ids = []
            for var_data in variations_data:
                var_id = var_data.pop("id", None)
                if var_id:
                    var_obj = instance.variations.filter(id=var_id).first()
                    if var_obj:
                        for v_attr, v_val in var_data.items():
                            setattr(var_obj, v_attr, v_val)
                        var_obj.save()
                        kept_ids.append(var_obj.id)
                        continue
                var_obj = ProductVariation.objects.create(product=instance, **var_data)
                kept_ids.append(var_obj.id)
            if not partial:
                instance.variations.exclude(id__in=kept_ids).delete()

        _log_activity(request.user, "Updated Product", "Product", instance.name)
        return Response(self.get_serializer(instance).data)

    @action(detail=True, methods=["post"], url_path="toggle-published")
    def toggle_published(self, request, pk=None):
        product = self.get_object()
        product.published = not product.published
        product.save(update_fields=["published", "updated_at"])
        _log_activity(
            request.user,
            f"{'Published' if product.published else 'Unpublished'} Product",
            "Product",
            product.name,
        )
        return Response(self.get_serializer(product).data)

    @action(detail=True, methods=["post"], url_path="adjust-price")
    def adjust_price(self, request, pk=None):
        product = self.get_object()
        try:
            new_price = Decimal(str(request.data["price_usd"]))
        except (KeyError, ValueError, ArithmeticError):
            return Response({"detail": "Valid price_usd is required."}, status=status.HTTP_400_BAD_REQUEST)
        if new_price <= Decimal("0"):
            return Response({"detail": "price_usd must be positive."}, status=status.HTTP_400_BAD_REQUEST)
        product.price_usd = new_price
        if "compare_at_price_usd" in request.data:
            cmp_val = request.data["compare_at_price_usd"]
            product.compare_at_price_usd = Decimal(str(cmp_val)) if cmp_val is not None else None
        product.save(update_fields=["price_usd", "compare_at_price_usd", "updated_at"])
        _log_activity(request.user, f"Updated Price (${new_price})", "Pricing", product.name)
        return Response(self.get_serializer(product).data)

    @action(detail=True, methods=["patch"], url_path=r"variations/(?P<variation_id>\d+)/stock")
    def update_variation_stock(self, request, pk=None, variation_id=None):
        product = self.get_object()
        variation = product.variations.filter(id=variation_id).first()
        if not variation:
            return Response({"detail": "Variation not found."}, status=status.HTTP_404_NOT_FOUND)
        try:
            stock = int(request.data["stock"])
        except (KeyError, ValueError, TypeError):
            return Response({"detail": "Valid integer stock is required."}, status=status.HTTP_400_BAD_REQUEST)
        if stock < 0:
            return Response({"detail": "stock cannot be negative."}, status=status.HTTP_400_BAD_REQUEST)
        variation.stock = stock
        variation.save(update_fields=["stock"])
        _log_activity(
            request.user,
            f"Updated Stock ({variation.sku} -> {stock})",
            "Inventory",
            product.name,
        )
        return Response(self.get_serializer(product).data)


# ================= BANNERS, CMS, LAYOUT, MEDIA, FAQS =================


class BannerViewSet(viewsets.ModelViewSet):
    serializer_class = BannerSerializer
    permission_classes = [IsContentManagerOrReadOnly]

    def get_queryset(self):
        qs = Banner.objects.order_by("display_order", "id")
        if not _is_staff_user(self.request.user):
            qs = qs.filter(active=True)
        return qs


class MediaAssetViewSet(viewsets.ModelViewSet):
    serializer_class = MediaAssetSerializer
    permission_classes = [IsContentManagerOrReadOnly]
    queryset = MediaAsset.objects.all()


@api_view(["POST"])
@permission_classes([IsCatalogManager])
@parser_classes([MultiPartParser, FormParser])
def upload_media_file(request):
    """Upload a product or editorial image file to MEDIA_ROOT and register a MediaAsset."""
    file_obj = request.FILES.get("file")
    if not file_obj:
        return Response({"detail": "No image file provided."}, status=status.HTTP_400_BAD_REQUEST)

    ext = os.path.splitext(file_obj.name)[1].lower()
    allowed_exts = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"}
    if ext not in allowed_exts:
        return Response(
            {"detail": "Unsupported image format. Use JPG, PNG, WEBP, GIF, or AVIF."},
            status=status.HTTP_400_BAD_REQUEST,
        )
    if file_obj.size > 10 * 1024 * 1024:
        return Response(
            {"detail": "Image file exceeds 10 MB limit."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    base_name = slugify(os.path.splitext(file_obj.name)[0]) or "product-image"
    rel_path = f"products/{base_name}-{uuid.uuid4().hex[:8]}{ext}"
    saved_path = default_storage.save(rel_path, file_obj)
    raw_url = default_storage.url(saved_path)
    url = raw_url if raw_url.startswith("http") else f"/{raw_url.lstrip('/')}"

    category = request.data.get("category") or "product"
    if category not in ("product", "banner", "editorial"):
        category = "product"

    asset = MediaAsset.objects.create(
        name=request.data.get("name") or base_name,
        url=url,
        category=category,
        source="upload",
    )
    _log_activity(request.user, "Uploaded Product Image", "Media", asset.name)
    return Response(MediaAssetSerializer(asset).data, status=status.HTTP_201_CREATED)


class HomepageSectionViewSet(viewsets.ModelViewSet):
    serializer_class = HomepageSectionSerializer
    permission_classes = [IsContentManagerOrReadOnly]

    def get_queryset(self):
        qs = HomepageSection.objects.order_by("display_order", "id")
        if not _is_staff_user(self.request.user):
            qs = qs.filter(visible=True)
        return qs

    @action(detail=True, methods=["post"])
    def reorder(self, request, pk=None):
        section = self.get_object()
        direction = request.data.get("direction", "")
        if not _reorder_model_instance(HomepageSection, section, direction):
            return Response({"detail": "direction must be 'up' or 'down'."}, status=status.HTTP_400_BAD_REQUEST)
        return Response(self.get_serializer(section).data)


class FaqItemViewSet(viewsets.ModelViewSet):
    serializer_class = FaqItemSerializer
    permission_classes = [IsContentManagerOrReadOnly]

    def get_queryset(self):
        qs = FaqItem.objects.order_by("display_order", "id")
        if not _is_staff_user(self.request.user):
            qs = qs.filter(visible=True)
        return qs

    @action(detail=True, methods=["post"])
    def reorder(self, request, pk=None):
        faq = self.get_object()
        direction = request.data.get("direction", "")
        if not _reorder_model_instance(FaqItem, faq, direction):
            return Response({"detail": "direction must be 'up' or 'down'."}, status=status.HTTP_400_BAD_REQUEST)
        return Response(self.get_serializer(faq).data)


class NavLinkItemViewSet(viewsets.ModelViewSet):
    serializer_class = NavLinkItemSerializer
    permission_classes = [IsContentManagerOrReadOnly]

    def get_queryset(self):
        qs = NavLinkItem.objects.order_by("display_order", "id")
        if not _is_staff_user(self.request.user):
            qs = qs.filter(visible=True)
        return qs

    @action(detail=True, methods=["post"])
    def reorder(self, request, pk=None):
        link = self.get_object()
        direction = request.data.get("direction", "")
        if not _reorder_model_instance(NavLinkItem, link, direction):
            return Response({"detail": "direction must be 'up' or 'down'."}, status=status.HTTP_400_BAD_REQUEST)
        return Response(self.get_serializer(link).data)


# ================= REVIEWS =================


class ReviewViewSet(viewsets.ModelViewSet):
    serializer_class = ReviewSerializer
    permission_classes = [IsReviewPermission]

    def get_queryset(self):
        qs = Review.objects.select_related("product").all()
        if not _is_staff_user(self.request.user):
            qs = qs.filter(status="approved")
        product_id = self.request.query_params.get("product")
        if product_id:
            qs = qs.filter(product_id=product_id)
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

    @action(detail=True, methods=["post"])
    def moderate(self, request, pk=None):
        review = self.get_object()
        new_status = request.data.get("status")
        if new_status not in ("pending", "approved", "hidden"):
            return Response(
                {"detail": "status must be 'pending', 'approved', or 'hidden'."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        review.status = new_status
        review.save(update_fields=["status"])
        _log_activity(request.user, f"Moderated Review ({new_status})", "Review", review.title)
        return Response(self.get_serializer(review).data)


# ================= COUPONS & DELIVERY ZONES =================


class CouponViewSet(viewsets.ModelViewSet):
    serializer_class = CouponSerializer
    permission_classes = [IsCatalogManager]
    queryset = Coupon.objects.all().order_by("-id")

    @action(detail=False, methods=["post"], permission_classes=[AllowAny])
    def validate(self, request):
        serializer = CouponValidateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        valid, coupon, discount, error = _validate_coupon_for_subtotal(
            serializer.validated_data["code"],
            serializer.validated_data["subtotal_usd"],
        )
        if not valid:
            return Response({"valid": False, "discount_usd": "0.00", "error": error}, status=status.HTTP_200_OK)
        return Response(
            {
                "valid": True,
                "coupon": CouponSerializer(coupon).data,
                "discount_usd": str(discount),
            }
        )


class DeliveryZoneViewSet(viewsets.ModelViewSet):
    serializer_class = DeliveryZoneSerializer
    permission_classes = [IsSettingsManagerOrReadOnly]

    def get_queryset(self):
        qs = DeliveryZone.objects.all().order_by("id")
        if not _is_staff_user(self.request.user):
            qs = qs.filter(active=True)
        return qs


# ================= CHECKOUT, CHAPA, ORDERS =================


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
        return Response({"detail": "Selected courier zone is unavailable."}, status=status.HTTP_400_BAD_REQUEST)

    store_cfg = StoreSettings.objects.first()
    delivery_cfg = DeliverySettings.objects.first()
    tax_percent = store_cfg.tax_percent if store_cfg else Decimal("0.00")
    exchange_rate = store_cfg.exchange_rate_etb if store_cfg else Decimal("125.00")
    free_threshold = (
        delivery_cfg.free_shipping_threshold_usd if delivery_cfg else Decimal("300.00")
    )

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
        if (
            coupon
            and coupon.usage_count < coupon.max_uses
            and subtotal >= coupon.min_order_amount_usd
            and (not coupon.expires_at or coupon.expires_at >= timezone.localdate())
        ):
            if coupon.discount_type == "percent":
                discount_usd = (subtotal * coupon.value / Decimal("100")).quantize(Decimal("0.01"))
            else:
                discount_usd = min(subtotal, coupon.value).quantize(Decimal("0.01"))
            coupon.usage_count = F("usage_count") + 1
            coupon.save(update_fields=["usage_count"])
        else:
            coupon_code = ""

    after_discount = max(Decimal("0.00"), subtotal - discount_usd)
    delivery_fee = Decimal("0.00") if after_discount >= free_threshold else zone.fee_usd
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
        images = variation.product.images or []
        OrderItem.objects.create(
            order=order,
            product=variation.product,
            variation=variation,
            product_name=variation.product.name,
            image=images[0] if images else "",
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
        try:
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
        except requests.RequestException:
            pass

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
        return Response({"detail": "Webhook secret not configured."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

    signature = request.headers.get("Chapa-Signature", "")
    expected = hmac.new(secret.encode("utf-8"), request.body, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(signature, expected):
        return Response({"detail": "Invalid signature."}, status=status.HTTP_403_FORBIDDEN)

    tx_ref = request.data.get("tx_ref")
    order = Order.objects.filter(chapa_tx_ref=tx_ref).first()
    if not order:
        return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)

    order.payment_status = "paid"
    order.chapa_verified_at = timezone.now()
    if order.status == "pending":
        order.status = "confirmed"
    order.timeline = list(order.timeline or []) + [
        {
            "status": order.status,
            "label": "Payment Verified",
            "note": f"Chapa webhook verified ({tx_ref}).",
            "timestamp": timezone.now().isoformat(),
        }
    ]
    order.save(update_fields=["payment_status", "chapa_verified_at", "status", "timeline"])
    return Response({"status": "verified"})


class OrderViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = OrderSerializer
    permission_classes = [IsAuthenticated, IsOrderManagerOrOwner]

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser or user.role in {"super_admin", "store_manager", "order_ops"}:
            return Order.objects.prefetch_related("items").all()
        return Order.objects.prefetch_related("items").filter(customer=user)

    @action(detail=False, methods=["get"], permission_classes=[AllowAny])
    def track(self, request):
        order_number = request.query_params.get("order_number", "").strip()
        email = request.query_params.get("email", "").strip()
        if not order_number or not email:
            return Response(
                {"detail": "order_number and email query parameters are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        order = (
            Order.objects.prefetch_related("items")
            .filter(order_number__iexact=order_number, customer_email__iexact=email)
            .first()
        )
        if not order:
            return Response({"detail": "Order not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(OrderSerializer(order).data)

    @action(detail=True, methods=["post"], permission_classes=[IsOrderManager])
    def verify_payment(self, request, pk=None):
        order = self.get_object()
        order.payment_status = "paid"
        order.chapa_verified_at = timezone.now()
        if order.status == "pending":
            order.status = "confirmed"
        order.timeline = list(order.timeline or []) + [
            {
                "status": order.status,
                "label": "Payment Verified",
                "note": f"Manually verified by {request.user.username}.",
                "timestamp": timezone.now().isoformat(),
            }
        ]
        order.save(update_fields=["payment_status", "chapa_verified_at", "status", "timeline"])
        _log_activity(request.user, "Verified Payment", "Order", order.order_number)
        return Response(OrderSerializer(order).data)

    @action(detail=True, methods=["post"], permission_classes=[IsOrderManager], url_path="update-status")
    @transaction.atomic
    def update_status(self, request, pk=None):
        order = Order.objects.select_for_update().prefetch_related("items").get(pk=pk)
        new_status = request.data.get("status")
        note = request.data.get("note", "").strip()
        valid_statuses = {choice[0] for choice in Order.ORDER_STATUSES}
        if new_status not in valid_statuses:
            return Response({"detail": "Invalid order status."}, status=status.HTTP_400_BAD_REQUEST)

        prev_status = order.status
        if new_status == "cancelled" and prev_status != "cancelled":
            for item in order.items.select_related("variation"):
                item.variation.stock = F("stock") + item.quantity
                item.variation.save(update_fields=["stock"])

        order.status = new_status
        order.timeline = list(order.timeline or []) + [
            {
                "status": new_status,
                "label": dict(Order.ORDER_STATUSES).get(new_status, new_status.title()),
                "note": note or f"Status updated from {prev_status} to {new_status}.",
                "timestamp": timezone.now().isoformat(),
            }
        ]
        order.save(update_fields=["status", "timeline"])
        _log_activity(request.user, f"Order Status -> {new_status}", "Order", order.order_number)
        return Response(OrderSerializer(order).data)


# ================= CONTACT MESSAGES & SINGLETON SETTINGS =================


class ContactMessageViewSet(viewsets.ModelViewSet):
    serializer_class = ContactMessageSerializer
    queryset = ContactMessage.objects.all()

    def get_permissions(self):
        if self.action == "create":
            return [AllowAny()]
        return [IsStoreStaff()]

    @action(detail=True, methods=["post"], permission_classes=[IsStoreStaff], url_path="mark-replied")
    def mark_replied(self, request, pk=None):
        msg = self.get_object()
        msg.status = "replied"
        msg.save(update_fields=["status"])
        _log_activity(request.user, "Marked Contact Replied", "Contact", msg.subject)
        return Response(self.get_serializer(msg).data)


def _singleton_view(model_cls, serializer_cls, log_label=None):
    @api_view(["GET", "PATCH", "PUT"])
    @permission_classes([IsSettingsManagerOrReadOnly])
    def _view(request):
        obj, _ = model_cls.objects.get_or_create(id=1)
        if request.method == "GET":
            return Response(serializer_cls(obj).data)
        serializer = serializer_cls(obj, data=request.data, partial=(request.method == "PATCH"))
        serializer.is_valid(raise_exception=True)
        serializer.save()
        if log_label:
            _log_activity(request.user, f"Updated {log_label}", "Settings", log_label)
        return Response(serializer.data)

    return _view


store_settings_view = _singleton_view(StoreSettings, StoreSettingsSerializer, "Store Settings")
payment_settings_view = _singleton_view(PaymentSettings, PaymentSettingsSerializer, "Payment Settings")
delivery_settings_view = _singleton_view(DeliverySettings, DeliverySettingsSerializer, "Delivery Settings")


@api_view(["GET", "PATCH", "PUT"])
@permission_classes([IsContentManagerOrReadOnly])
def page_content_view(request):
    obj, _ = PageContent.objects.get_or_create(id=1)
    if request.method == "GET":
        return Response(PageContentSerializer(obj).data)
    serializer = PageContentSerializer(obj, data=request.data, partial=(request.method == "PATCH"))
    serializer.is_valid(raise_exception=True)
    serializer.save()
    _log_activity(request.user, "Updated Page Content", "CMS", "About & Contact")
    return Response(serializer.data)


@api_view(["GET", "PATCH", "PUT"])
@permission_classes([IsContentManagerOrReadOnly])
def footer_config_view(request):
    obj, _ = FooterConfig.objects.get_or_create(id=1)
    if request.method == "GET":
        return Response(FooterConfigSerializer(obj).data)
    serializer = FooterConfigSerializer(obj, data=request.data, partial=(request.method == "PATCH"))
    serializer.is_valid(raise_exception=True)
    serializer.save()
    _log_activity(request.user, "Updated Footer Config", "CMS", "Footer")
    return Response(serializer.data)


# ================= ADMIN MANAGEMENT & ANALYTICS =================


class AdminUserViewSet(viewsets.ModelViewSet):
    serializer_class = AdminUserManageSerializer
    permission_classes = [IsSuperAdmin]

    def get_queryset(self):
        return User.objects.exclude(role="customer").order_by("id")


@api_view(["GET"])
@permission_classes([IsOrderManager])
def admin_customers_list(request):
    customers = User.objects.filter(role="customer").order_by("-date_joined")
    return Response(UserProfileSerializer(customers, many=True).data)


@api_view(["POST"])
@permission_classes([IsOrderManager])
def toggle_customer_status(request, pk):
    customer = User.objects.filter(pk=pk, role="customer").first()
    if not customer:
        return Response({"detail": "Customer not found."}, status=status.HTTP_404_NOT_FOUND)
    customer.status = "blocked" if customer.status == "active" else "active"
    customer.is_active = customer.status == "active"
    customer.save(update_fields=["status", "is_active"])
    _log_activity(request.user, f"Customer Status -> {customer.status}", "Customer", customer.email)
    return Response(UserProfileSerializer(customer).data)


class RolePermissionConfigViewSet(viewsets.ModelViewSet):
    serializer_class = RolePermissionConfigSerializer
    permission_classes = [IsSuperAdmin]
    queryset = RolePermissionConfig.objects.all().order_by("role")
    lookup_field = "role"


@api_view(["GET"])
@permission_classes([IsStoreStaff])
def activity_logs_list(request):
    logs = ActivityLog.objects.all()[:200]
    return Response(ActivityLogSerializer(logs, many=True).data)


@api_view(["GET"])
@permission_classes([IsStoreStaff])
def admin_analytics(request):
    orders = Order.objects.all()
    paid_revenue = orders.filter(payment_status="paid").aggregate(total=Coalesce(Sum("total_usd"), Decimal("0.00")))[
        "total"
    ]
    total_revenue = orders.exclude(status="cancelled").aggregate(
        total=Coalesce(Sum("total_usd"), Decimal("0.00"))
    )["total"]
    low_stock_variations = ProductVariation.objects.select_related("product").filter(stock__lte=5).count()
    return Response(
        {
            "total_orders": orders.count(),
            "pending_orders": orders.filter(status="pending").count(),
            "paid_revenue_usd": str(paid_revenue),
            "total_revenue_usd": str(total_revenue),
            "total_products": Product.objects.count(),
            "in_stock_products": Product.objects.filter(published=True)
            .annotate(s=Coalesce(Sum("variations__stock"), 0))
            .filter(s__gt=0)
            .count(),
            "low_stock_variations": low_stock_variations,
            "total_customers": User.objects.filter(role="customer").count(),
            "pending_reviews": Review.objects.filter(status="pending").count(),
            "unread_messages": ContactMessage.objects.filter(status="new").count(),
        }
    )


@api_view(["GET"])
@permission_classes([AllowAny])
def storefront_bootstrap(request):
    """
    Single public endpoint returning all storefront initial data in one round-trip.
    """
    store_cfg, _ = StoreSettings.objects.get_or_create(id=1)
    payment_cfg, _ = PaymentSettings.objects.get_or_create(id=1)
    delivery_cfg, _ = DeliverySettings.objects.get_or_create(id=1)
    page_cfg, _ = PageContent.objects.get_or_create(id=1)
    footer_cfg, _ = FooterConfig.objects.get_or_create(id=1)

    categories = Category.objects.filter(published=True).annotate(
        in_stock_count=Coalesce(
            Sum(
                "products__variations__stock",
                filter=Q(products__published=True, products__variations__stock__gt=0),
            ),
            0,
        )
    )
    products = (
        Product.objects.filter(published=True)
        .prefetch_related("variations")
        .select_related("category")
        .annotate(stock_sum=Coalesce(Sum("variations__stock"), 0))
        .filter(stock_sum__gt=0)
    )

    return Response(
        {
            "categories": CategorySerializer(categories, many=True).data,
            "products": ProductSerializer(
                products, many=True, context={"store_settings": store_cfg}
            ).data,
            "banners": BannerSerializer(Banner.objects.filter(active=True), many=True).data,
            "homepage_sections": HomepageSectionSerializer(
                HomepageSection.objects.filter(visible=True), many=True
            ).data,
            "faqs": FaqItemSerializer(FaqItem.objects.filter(visible=True), many=True).data,
            "nav_links": NavLinkItemSerializer(NavLinkItem.objects.filter(visible=True), many=True).data,
            "reviews": ReviewSerializer(Review.objects.filter(status="approved"), many=True).data,
            "delivery_zones": DeliveryZoneSerializer(DeliveryZone.objects.filter(active=True), many=True).data,
            "store_settings": StoreSettingsSerializer(store_cfg).data,
            "payment_settings": PaymentSettingsSerializer(payment_cfg).data,
            "delivery_settings": DeliverySettingsSerializer(delivery_cfg).data,
            "page_content": PageContentSerializer(page_cfg).data,
            "footer_config": FooterConfigSerializer(footer_cfg).data,
        }
    )
