from decimal import Decimal
from django.contrib.auth import get_user_model
from rest_framework import serializers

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

User = get_user_model()


class UserProfileSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    wishlist_ids = serializers.PrimaryKeyRelatedField(
        source="wishlist", many=True, read_only=True
    )

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "role",
            "status",
            "email_verified",
            "phone",
            "city",
            "default_address",
            "wishlist_ids",
            "date_joined",
        ]
        read_only_fields = ["id", "username", "email", "role", "status", "email_verified", "date_joined"]

    def get_full_name(self, obj):
        name = f"{obj.first_name} {obj.last_name}".strip()
        return name or obj.username


class RegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True)
    password = serializers.CharField(min_length=6, write_only=True)
    default_address = serializers.CharField(max_length=255, required=False, allow_blank=True)
    city = serializers.CharField(max_length=64, required=False, default="Addis Ababa")

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value.strip()).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value.strip().lower()


class LoginSerializer(serializers.Serializer):
    email = serializers.CharField()
    password = serializers.CharField(write_only=True)


class AdminUserManageSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=False, min_length=6)
    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "role",
            "status",
            "is_active",
            "password",
            "last_login",
            "date_joined",
        ]
        read_only_fields = ["id", "last_login", "date_joined"]

    def get_full_name(self, obj):
        name = f"{obj.first_name} {obj.last_name}".strip()
        return name or obj.username

    def create(self, validated_data):
        password = validated_data.pop("password", None)
        user = User(**validated_data)
        user.is_staff = user.role != "customer"
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)
        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.is_staff = instance.role != "customer"
        if password:
            instance.set_password(password)
        instance.save()
        return instance


class ProductVariationSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(required=False)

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
        extra_kwargs = {
            "sku": {"validators": []},
        }


class ProductSerializer(serializers.ModelSerializer):
    variations = ProductVariationSerializer(many=True)
    total_stock = serializers.IntegerField(read_only=True)
    price_etb = serializers.SerializerMethodField()
    category_name = serializers.CharField(source="category.name", read_only=True)

    class Meta:
        model = Product
        fields = [
            "id",
            "category",
            "category_name",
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
            "updated_at",
        ]
        read_only_fields = ["slug", "created_at", "updated_at"]
        validators = []

    def get_price_etb(self, obj):
        settings_obj = self.context.get("store_settings") or StoreSettings.objects.first()
        rate = settings_obj.exchange_rate_etb if settings_obj else Decimal("125.00")
        return round(obj.price_usd * rate, 2)


class CategorySerializer(serializers.ModelSerializer):
    in_stock_count = serializers.IntegerField(read_only=True, default=0)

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
            "image",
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
            "chapa_verified_at",
            "status",
            "timeline",
            "items",
            "created_at",
        ]


class ReviewSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True)

    class Meta:
        model = Review
        fields = [
            "id",
            "product",
            "product_name",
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


class CouponValidateSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=32)
    subtotal_usd = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=Decimal("0.00"))


class DeliveryZoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = DeliveryZone
        fields = "__all__"


class MediaAssetSerializer(serializers.ModelSerializer):
    class Meta:
        model = MediaAsset
        fields = "__all__"


class HomepageSectionSerializer(serializers.ModelSerializer):
    class Meta:
        model = HomepageSection
        fields = "__all__"


class FaqItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = FaqItem
        fields = "__all__"


class PageContentSerializer(serializers.ModelSerializer):
    class Meta:
        model = PageContent
        fields = "__all__"


class NavLinkItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = NavLinkItem
        fields = "__all__"


class FooterConfigSerializer(serializers.ModelSerializer):
    class Meta:
        model = FooterConfig
        fields = "__all__"


class PaymentSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentSettings
        fields = "__all__"


class DeliverySettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = DeliverySettings
        fields = "__all__"


class StoreSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = StoreSettings
        fields = "__all__"


class ContactMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = "__all__"
        read_only_fields = ["status", "created_at"]


class RolePermissionConfigSerializer(serializers.ModelSerializer):
    class Meta:
        model = RolePermissionConfig
        fields = "__all__"


class ActivityLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = ActivityLog
        fields = "__all__"
