from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    AdminUserViewSet,
    BannerViewSet,
    CategoryViewSet,
    ContactMessageViewSet,
    CouponViewSet,
    DeliveryZoneViewSet,
    FaqItemViewSet,
    HomepageSectionViewSet,
    MediaAssetViewSet,
    NavLinkItemViewSet,
    OrderViewSet,
    ProductViewSet,
    ReviewViewSet,
    RolePermissionConfigViewSet,
    activity_logs_list,
    admin_analytics,
    admin_customers_list,
    chapa_webhook,
    checkout_order,
    delivery_settings_view,
    footer_config_view,
    login_user,
    me_profile,
    page_content_view,
    payment_settings_view,
    register_customer,
    resend_verification_email,
    store_settings_view,
    storefront_bootstrap,
    toggle_customer_status,
    toggle_wishlist,
    upload_media_file,
    verify_email,
)

router = DefaultRouter()
router.register(r"categories", CategoryViewSet, basename="category")
router.register(r"products", ProductViewSet, basename="product")
router.register(r"banners", BannerViewSet, basename="banner")
router.register(r"reviews", ReviewViewSet, basename="review")
router.register(r"orders", OrderViewSet, basename="order")
router.register(r"coupons", CouponViewSet, basename="coupon")
router.register(r"delivery-zones", DeliveryZoneViewSet, basename="delivery-zone")
router.register(r"media", MediaAssetViewSet, basename="media-asset")
router.register(r"homepage-sections", HomepageSectionViewSet, basename="homepage-section")
router.register(r"faqs", FaqItemViewSet, basename="faq")
router.register(r"nav-links", NavLinkItemViewSet, basename="nav-link")
router.register(r"contact-messages", ContactMessageViewSet, basename="contact-message")
router.register(r"admin/users", AdminUserViewSet, basename="admin-user")
router.register(r"admin/role-permissions", RolePermissionConfigViewSet, basename="role-permission")

urlpatterns = [
    path("media/upload/", upload_media_file, name="media-upload"),
    path("", include(router.urls)),
    path("bootstrap/", storefront_bootstrap, name="storefront-bootstrap"),
    path("auth/register/", register_customer, name="auth-register"),
    path("auth/login/", login_user, name="auth-login"),
    path("auth/verify-email/", verify_email, name="auth-verify-email"),
    path("auth/resend-verification/", resend_verification_email, name="auth-resend-verification"),
    path("auth/me/", me_profile, name="auth-me"),
    path("wishlist/toggle/", toggle_wishlist, name="wishlist-toggle"),
    path("checkout/", checkout_order, name="checkout-order"),
    path("payments/chapa/webhook/", chapa_webhook, name="chapa-webhook"),
    path("settings/store/", store_settings_view, name="store-settings"),
    path("settings/payment/", payment_settings_view, name="payment-settings"),
    path("settings/delivery/", delivery_settings_view, name="delivery-settings"),
    path("cms/page-content/", page_content_view, name="page-content"),
    path("cms/footer/", footer_config_view, name="footer-config"),
    path("admin/customers/", admin_customers_list, name="admin-customers"),
    path("admin/customers/<int:pk>/toggle-status/", toggle_customer_status, name="toggle-customer-status"),
    path("admin/activity-logs/", activity_logs_list, name="admin-activity-logs"),
    path("admin/analytics/", admin_analytics, name="admin-analytics"),
]
