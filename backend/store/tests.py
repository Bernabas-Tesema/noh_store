import hashlib
import hmac
import json
import re
import tempfile
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from store.models import (
    Category,
    ContactMessage,
    Coupon,
    DeliveryZone,
    Order,
    Product,
    ProductVariation,
    Review,
)

User = get_user_model()


class NuhaStoreBackendTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_store")
        cls.admin_user = User.objects.get(email="admin@nuhastore.com")
        cls.customer_user = User.objects.get(email="customer@nuhastore.com")
        cls.category = Category.objects.first()
        cls.zone = DeliveryZone.objects.filter(active=True).first()
        cls.product = Product.objects.first()
        cls.variation = cls.product.variations.first()

    def test_register_login_profile_and_wishlist(self):
        reg_resp = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Abebe Bikila",
                "email": "abebe@example.com",
                "phone": "+251911223344",
                "password": "Password123!",
                "city": "Addis Ababa",
            },
            format="json",
        )
        self.assertEqual(reg_resp.status_code, status.HTTP_201_CREATED)
        self.assertIn("access", reg_resp.data)

        login_resp = self.client.post(
            "/api/auth/login/",
            {"email": "abebe@example.com", "password": "Password123!"},
            format="json",
        )
        self.assertEqual(login_resp.status_code, status.HTTP_200_OK)
        token = login_resp.data["access"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        me_resp = self.client.patch(
            "/api/auth/me/",
            {"city": "Hawassa", "default_address": "Piassa St"},
            format="json",
        )
        self.assertEqual(me_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(me_resp.data["city"], "Hawassa")

        wish_resp = self.client.post(
            "/api/wishlist/toggle/", {"product_id": self.product.id}, format="json"
        )
        self.assertEqual(wish_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(wish_resp.data["added"])
        self.assertIn(self.product.id, wish_resp.data["wishlist_ids"])

    def test_product_uniqueness_restock_and_sold_out_hiding(self):
        self.client.force_authenticate(user=self.admin_user)
        payload = {
            "category": self.category.id,
            "name": "Atelier Silk Scarf",
            "price_usd": "95.00",
            "variations": [
                {
                    "color": "Ivory",
                    "color_hex": "#F5F0E6",
                    "size": "One Size",
                    "sku": "NH-SCARF-IVR",
                    "price_delta_usd": "0.00",
                    "stock": 2,
                }
            ],
        }
        create_resp = self.client.post("/api/products/", payload, format="json")
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        prod_id = create_resp.data["id"]

        # Posting same (category, name) should restock rather than duplicate
        restock_resp = self.client.post("/api/products/", payload, format="json")
        self.assertEqual(restock_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(restock_resp.data["id"], prod_id)
        self.assertEqual(restock_resp.data["total_stock"], 4)

        # Set stock to 0 -> hidden from public, visible to staff
        var_id = restock_resp.data["variations"][0]["id"]
        stock_resp = self.client.patch(
            f"/api/products/{prod_id}/variations/{var_id}/stock/",
            {"stock": 0},
            format="json",
        )
        self.assertEqual(stock_resp.status_code, status.HTTP_200_OK)

        self.client.force_authenticate(user=None)
        public_list = self.client.get("/api/products/")
        public_ids = [p["id"] for p in public_list.data]
        self.assertNotIn(prod_id, public_ids)

    def test_checkout_coupon_tracking_and_cancel_restores_stock(self):
        # Validate coupon
        val_resp = self.client.post(
            "/api/coupons/validate/",
            {"code": "NUHA10", "subtotal_usd": "100.00"},
            format="json",
        )
        self.assertEqual(val_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(val_resp.data["valid"])
        self.assertEqual(Decimal(val_resp.data["discount_usd"]), Decimal("10.00"))

        initial_stock = self.variation.stock
        self.client.force_authenticate(user=self.customer_user)
        checkout_resp = self.client.post(
            "/api/checkout/",
            {
                "customer_name": "Selam Tadesse",
                "customer_email": "customer@nuhastore.com",
                "customer_phone": "+251911000111",
                "shipping_address": "Bole Atlas",
                "city": "Addis Ababa",
                "delivery_zone_id": self.zone.id,
                "payment_method": "chapa",
                "coupon_code": "NUHA10",
                "items": [
                    {
                        "product_id": self.product.id,
                        "variation_id": self.variation.id,
                        "quantity": 2,
                    }
                ],
            },
            format="json",
        )
        self.assertEqual(checkout_resp.status_code, status.HTTP_201_CREATED)
        order_id = checkout_resp.data["id"]
        order_number = checkout_resp.data["order_number"]

        self.variation.refresh_from_db()
        self.assertEqual(self.variation.stock, initial_stock - 2)

        # Insufficient stock returns 409
        bad_resp = self.client.post(
            "/api/checkout/",
            {
                "customer_name": "Selam Tadesse",
                "customer_email": "customer@nuhastore.com",
                "customer_phone": "+251911000111",
                "shipping_address": "Bole Atlas",
                "city": "Addis Ababa",
                "delivery_zone_id": self.zone.id,
                "payment_method": "cod",
                "items": [
                    {
                        "product_id": self.product.id,
                        "variation_id": self.variation.id,
                        "quantity": 99,
                    }
                ],
            },
            format="json",
        )
        self.assertEqual(bad_resp.status_code, status.HTTP_409_CONFLICT)

        # Public tracking
        self.client.force_authenticate(user=None)
        track_resp = self.client.get(
            f"/api/orders/track/?order_number={order_number}&email=customer@nuhastore.com"
        )
        self.assertEqual(track_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(track_resp.data["order_number"], order_number)

        # Staff cancels order -> stock restored
        self.client.force_authenticate(user=self.admin_user)
        cancel_resp = self.client.post(
            f"/api/orders/{order_id}/update-status/",
            {"status": "cancelled", "note": "Customer requested cancel"},
            format="json",
        )
        self.assertEqual(cancel_resp.status_code, status.HTTP_200_OK)
        self.variation.refresh_from_db()
        self.assertEqual(self.variation.stock, initial_stock)

    @override_settings(CHAPA_WEBHOOK_SECRET="test_chapa_secret")
    def test_chapa_webhook_hmac_verification(self):
        order = Order.objects.create(
            order_number="NUHA-TEST99",
            customer=self.customer_user,
            customer_name="Selam",
            customer_email="customer@nuhastore.com",
            customer_phone="+251911000111",
            shipping_address="Bole",
            city="Addis Ababa",
            delivery_zone_name="Addis Ababa Express",
            subtotal_usd=Decimal("100.00"),
            total_usd=Decimal("105.00"),
            payment_method="chapa",
            chapa_tx_ref="CHAPA-NH-TEST99",
        )
        body = json.dumps({"tx_ref": "CHAPA-NH-TEST99"}).encode("utf-8")

        bad_resp = self.client.post(
            "/api/payments/chapa/webhook/",
            data=body,
            content_type="application/json",
            HTTP_CHAPA_SIGNATURE="invalid",
        )
        self.assertEqual(bad_resp.status_code, status.HTTP_403_FORBIDDEN)

        sig = hmac.new(b"test_chapa_secret", body, hashlib.sha256).hexdigest()
        ok_resp = self.client.post(
            "/api/payments/chapa/webhook/",
            data=body,
            content_type="application/json",
            HTTP_CHAPA_SIGNATURE=sig,
        )
        self.assertEqual(ok_resp.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertEqual(order.payment_status, "paid")
        self.assertEqual(order.status, "confirmed")

    def test_reviews_bootstrap_contact_and_rbac(self):
        # Guest review starts pending
        rev_resp = self.client.post(
            "/api/reviews/",
            {
                "product": self.product.id,
                "customer_name": "Guest",
                "rating": 5,
                "title": "Gorgeous",
                "comment": "Loved the quality.",
            },
            format="json",
        )
        self.assertEqual(rev_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(rev_resp.data["status"], "pending")

        # Bootstrap returns storefront state
        boot_resp = self.client.get("/api/bootstrap/")
        self.assertEqual(boot_resp.status_code, status.HTTP_200_OK)
        self.assertIn("categories", boot_resp.data)
        self.assertIn("products", boot_resp.data)
        self.assertIn("store_settings", boot_resp.data)

        # Contact message
        msg_resp = self.client.post(
            "/api/contact-messages/",
            {
                "name": "Hana",
                "email": "hana@example.com",
                "subject": "Sizing",
                "message": "Do you have size L?",
            },
            format="json",
        )
        self.assertEqual(msg_resp.status_code, status.HTTP_201_CREATED)

        # RBAC: customer cannot update store settings
        self.client.force_authenticate(user=self.customer_user)
        denied = self.client.patch(
            "/api/settings/store/", {"store_name": "HACKED"}, format="json"
        )
        self.assertEqual(denied.status_code, status.HTTP_403_FORBIDDEN)

        # Super admin can update store settings & moderate review
        self.client.force_authenticate(user=self.admin_user)
        allowed = self.client.patch(
            "/api/settings/store/", {"exchange_rate_etb": "130.00"}, format="json"
        )
        self.assertEqual(allowed.status_code, status.HTTP_200_OK)

        mod_resp = self.client.post(
            f"/api/reviews/{rev_resp.data['id']}/moderate/",
            {"status": "approved"},
            format="json",
        )
        self.assertEqual(mod_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(mod_resp.data["status"], "approved")

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_registration_sends_verification_email_and_verifies(self):
        mail.outbox.clear()
        reg_resp = self.client.post(
            "/api/auth/register/",
            {
                "full_name": "Selam Tesfaye",
                "email": "selam@example.com",
                "password": "Password123!",
            },
            format="json",
        )
        self.assertEqual(reg_resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(reg_resp.data["verification_email_sent"])
        self.assertFalse(reg_resp.data["user"]["email_verified"])
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, ["selam@example.com"])

        match = re.search(r"uid=([^&\s]+)&token=([^\s]+)", mail.outbox[0].body)
        self.assertIsNotNone(match)
        uid, token = match.group(1), match.group(2)

        # Invalid token should fail
        bad_resp = self.client.get(f"/api/auth/verify-email/?uid={uid}&token=invalid-token")
        self.assertEqual(bad_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Resend verification email should send another email while unverified
        resend_resp = self.client.post(
            "/api/auth/resend-verification/",
            {"email": "selam@example.com"},
            format="json",
        )
        self.assertEqual(resend_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(mail.outbox), 2)

        # Valid token verifies the user
        verify_resp = self.client.get(f"/api/auth/verify-email/?uid={uid}&token={token}")
        self.assertEqual(verify_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(verify_resp.data["email_verified"])
        user = User.objects.get(email="selam@example.com")
        self.assertTrue(user.email_verified)

    def test_admin_product_image_upload(self):
        self.client.force_authenticate(user=self.admin_user)
        with tempfile.TemporaryDirectory() as tmp_media:
            with override_settings(MEDIA_ROOT=tmp_media):
                img = SimpleUploadedFile(
                    "silk-bag.png",
                    b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR",
                    content_type="image/png",
                )
                resp = self.client.post(
                    "/api/media/upload/",
                    {"file": img, "category": "product"},
                    format="multipart",
                )
                self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
                self.assertTrue(resp.data["url"].startswith("/media/products/"))

                bad_file = SimpleUploadedFile("script.txt", b"hello", content_type="text/plain")
                bad_resp = self.client.post(
                    "/api/media/upload/",
                    {"file": bad_file},
                    format="multipart",
                )
                self.assertEqual(bad_resp.status_code, status.HTTP_400_BAD_REQUEST)
