from decimal import Decimal
from rest_framework import serializers
from .models import (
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


class ProductVariationSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductVariation
        fields = [
            "id",
            "color",
            "color_hex",
            "size",
            "sku",
            "price_delta_usd",
            "stock",
        ]


class ProductSerializer(serializers.ModelSerializer):
    variations = ProductVariationSerializer(many=True)
    total_stock = serializers.IntegerField(read_only=True)
    price_etb = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id",
            "category",
            "name",
            "slug",
            "collection",
            "material",
            "description",
            "craftsmanship_notes",
            "price_usd",
            "price_etb",
            "compare_at_price_usd",
            "images",
            "variations",
            "total_stock",
            "published",
            "featured",
            "display_order",
            "created_at",
        ]

    def get_price_etb(self, obj):
        settings_obj = StoreSettings.objects.first()
        rate = settings_obj.exchange_rate_etb if settings_obj else Decimal("125.00")
        return round(obj.price_usd * rate, 2)


class CategorySerializer(serializers.ModelSerializer):
    in_stock_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Category
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "collection_tag",
            "image_url",
            "published",
            "display_order",
            "in_stock_count",
        ]


class CheckoutItemInputSerializer(serializers.Serializer):
    product_id = serializers.IntegerField()
    variation_id = serializers.IntegerField()
    quantity = serializers.IntegerField(min_value=1, max_value=99)


class CheckoutCreateSerializer(serializers.Serializer):
    customer_name = serializers.CharField(max_length=120)
    customer_email = serializers.EmailField()
    customer_phone = serializers.CharField(max_length=32)
    shipping_address = serializers.CharField(max_length=255)
    city = serializers.CharField(max_length=64)
    delivery_zone_id = serializers.IntegerField()
    payment_method = serializers.ChoiceField(choices=["chapa", "cod", "bank_transfer"])
    coupon_code = serializers.CharField(max_length=32, required=False, allow_blank=True)
    items = CheckoutItemInputSerializer(many=True, min_length=1)


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product_id",
            "variation_id",
            "product_name",
            "color",
            "size",
            "sku",
            "unit_price_usd",
            "quantity",
        ]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer_name",
            "customer_email",
            "customer_phone",
            "shipping_address",
            "city",
            "delivery_zone_name",
            "subtotal_usd",
            "discount_usd",
            "coupon_code",
            "delivery_fee_usd",
            "tax_usd",
            "total_usd",
            "payment_method",
            "payment_status",
            "chapa_tx_ref",
            "status",
            "timeline",
            "items",
            "created_at",
        ]


class ReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = Review
        fields = [
            "id",
            "product",
            "customer_name",
            "rating",
            "title",
            "comment",
            "status",
            "verified_purchase",
            "order_number",
            "created_at",
        ]
        read_only_fields = ["status", "verified_purchase", "created_at"]


class BannerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Banner
        fields = "__all__"


class CouponSerializer(serializers.ModelSerializer):
    class Meta:
        model = Coupon
        fields = "__all__"


class DeliveryZoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = DeliveryZone
        fields = "__all__"
