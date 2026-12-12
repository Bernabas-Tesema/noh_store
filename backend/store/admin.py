from django.contrib import admin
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
    User,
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
    list_display = ("order_number", "customer_name", "total_usd", "payment_method", "payment_status", "status", "created_at")
    list_filter = ("status", "payment_status", "payment_method")
    inlines = [OrderItemInline]


admin.site.register(User)
admin.site.register(Category)
admin.site.register(Review)
admin.site.register(Banner)
admin.site.register(Coupon)
admin.site.register(DeliveryZone)
admin.site.register(StoreSettings)
admin.site.register(ActivityLog)
