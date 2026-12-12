from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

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
    User,
)


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ("username", "email", "role", "status", "email_verified", "is_staff")
    list_filter = ("role", "status", "email_verified", "is_staff")
    fieldsets = BaseUserAdmin.fieldsets + (
        (
            "NUHA Store Profile",
            {"fields": ("role", "status", "email_verified", "phone", "city", "default_address", "wishlist")},
        ),
    )


class VariationInline(admin.TabularInline):
    model = ProductVariation
    extra = 1


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "price_usd", "total_stock", "published", "featured")
    list_filter = ("category", "published", "featured")
    search_fields = ("name", "collection", "material")
    inlines = [VariationInline]


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ("product_name", "color", "size", "sku", "unit_price_usd", "quantity")


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = (
        "order_number",
        "customer_name",
        "total_usd",
        "payment_method",
        "payment_status",
        "status",
        "created_at",
    )
    list_filter = ("status", "payment_status", "payment_method")
    inlines = [OrderItemInline]


admin.site.register(Category)
admin.site.register(Review)
admin.site.register(Banner)
admin.site.register(Coupon)
admin.site.register(DeliveryZone)
admin.site.register(DeliverySettings)
admin.site.register(PaymentSettings)
admin.site.register(StoreSettings)
admin.site.register(MediaAsset)
admin.site.register(HomepageSection)
admin.site.register(FaqItem)
admin.site.register(PageContent)
admin.site.register(NavLinkItem)
admin.site.register(FooterConfig)
admin.site.register(ContactMessage)
admin.site.register(RolePermissionConfig)
admin.site.register(ActivityLog)
