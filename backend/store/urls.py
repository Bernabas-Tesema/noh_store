from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    BannerViewSet,
    CategoryViewSet,
    OrderViewSet,
    ProductViewSet,
    ReviewViewSet,
    chapa_webhook,
    checkout_order,
)

router = DefaultRouter()
router.register(r"categories", CategoryViewSet, basename="category")
router.register(r"products", ProductViewSet, basename="product")
router.register(r"banners", BannerViewSet, basename="banner")
router.register(r"reviews", ReviewViewSet, basename="review")
router.register(r"orders", OrderViewSet, basename="order")

urlpatterns = [
    path("", include(router.urls)),
    path("checkout/", checkout_order, name="checkout-order"),
    path("payments/chapa/webhook/", chapa_webhook, name="chapa-webhook"),
]
