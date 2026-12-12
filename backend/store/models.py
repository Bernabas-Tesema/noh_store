from decimal import Decimal
from django.contrib.auth.models import AbstractUser
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class User(AbstractUser):
    ROLE_CHOICES = [
        ("customer", "Customer"),
        ("super_admin", "Super Admin"),
        ("store_manager", "Store Manager"),
        ("merchandiser", "Merchandiser"),
        ("order_ops", "Order Operations"),
        ("content_editor", "Content Editor"),
    ]
    STATUS_CHOICES = [
        ("active", "Active"),
        ("blocked", "Blocked"),
    ]

    role = models.CharField(max_length=24, choices=ROLE_CHOICES, default="customer")
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default="active")
    email_verified = models.BooleanField(default=False)
    phone = models.CharField(max_length=32, blank=True)
    city = models.CharField(max_length=64, default="Addis Ababa")
    default_address = models.CharField(max_length=255, blank=True)
    wishlist = models.ManyToManyField("Product", blank=True, related_name="wishlisted_by")

    @property
    def is_admin_staff(self) -> bool:
        return bool(self.is_superuser or self.is_staff or self.role != "customer")


class StoreSettings(models.Model):
    CURRENCY_CHOICES = [("USD", "USD"), ("ETB", "ETB")]

    store_name = models.CharField(max_length=120, default="NUHA STORE")
    tagline = models.CharField(max_length=255, default="From China & Dubai to Ethiopia")
    currency_code = models.CharField(max_length=8, choices=CURRENCY_CHOICES, default="USD")
    currency_symbol = models.CharField(max_length=8, default="$")
    exchange_rate_etb = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("125.00"))
    tax_percent = models.DecimalField(max_digits=5, decimal_places=2, default=Decimal("0.00"))
    whatsapp_number = models.CharField(max_length=32, default="251938047615")
    dubai_phone = models.CharField(max_length=32, default="+971 55 630 1753")
    telegram_handle = models.CharField(max_length=64, default="chuye@121")
    support_email = models.EmailField(default="hello@nuhastore.com")
    cloudinary_cloud_name = models.CharField(max_length=120, blank=True)
    cloudinary_upload_preset = models.CharField(max_length=120, blank=True)
    auto_approve_reviews = models.BooleanField(default=False)

    class Meta:
        verbose_name_plural = "Store settings"

    def __str__(self):
        return self.store_name


class PaymentSettings(models.Model):
    MODE_CHOICES = [("sandbox", "Sandbox"), ("live", "Live")]

    chapa_enabled = models.BooleanField(default=True)
    chapa_mode = models.CharField(max_length=16, choices=MODE_CHOICES, default="sandbox")
    chapa_merchant_name = models.CharField(max_length=120, default="NUHA STORE")
    chapa_public_key_mask = models.CharField(max_length=120, default="CHAPUBK_TEST-••••••••")
    cod_enabled = models.BooleanField(default=True)
    bank_transfer_enabled = models.BooleanField(default=True)
    bank_account_info = models.TextField(
        default="Commercial Bank of Ethiopia (CBE) — NUHA STORE PLC — 1000123456789"
    )

    class Meta:
        verbose_name_plural = "Payment settings"


class DeliverySettings(models.Model):
    free_shipping_threshold_usd = models.DecimalField(
        max_digits=10, decimal_places=2, default=Decimal("300.00")
    )
    packaging_note = models.TextField(
        default="Every order is packed in signature NUHA dust bags and inspected before dispatch."
    )
    whatsapp_concierge_enabled = models.BooleanField(default=True)

    class Meta:
        verbose_name_plural = "Delivery settings"


class Category(models.Model):
    name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=140, unique=True)
    description = models.TextField(blank=True)
    collection_tag = models.CharField(max_length=80, blank=True)
    image_url = models.CharField(max_length=500, blank=True)
    published = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ["display_order", "name"]
        verbose_name_plural = "Categories"

    def __str__(self):
        return self.name


class Product(models.Model):
    """
    Represents ONE unique storefront product object per (name, category).
    Restocking increments variation stock without creating duplicate cards,
    and storefront queries hide the item automatically when total_stock == 0.
    """

    category = models.ForeignKey(Category, related_name="products", on_delete=models.PROTECT)
    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True)
    collection = models.CharField(max_length=120, blank=True)
    material = models.CharField(max_length=120, blank=True)
    description = models.TextField(blank=True)
    craftsmanship_notes = models.TextField(blank=True)
    price_usd = models.DecimalField(
        max_digits=10, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))]
    )
    compare_at_price_usd = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    images = models.JSONField(default=list, blank=True)
    published = models.BooleanField(default=True)
    featured = models.BooleanField(default=False)
    display_order = models.PositiveIntegerField(default=1)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["display_order", "-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["category", "name"],
                name="unique_product_per_category_name",
            )
        ]

    @property
    def total_stock(self) -> int:
        return sum(v.stock for v in self.variations.all())

    def __str__(self):
        return self.name


class ProductVariation(models.Model):
    product = models.ForeignKey(Product, related_name="variations", on_delete=models.CASCADE)
    color = models.CharField(max_length=80)
    color_hex = models.CharField(max_length=16, default="#181412")
    size = models.CharField(max_length=48)
    sku = models.CharField(max_length=64, unique=True)
    price_delta_usd = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    stock = models.PositiveIntegerField(default=0)

    class Meta:
        unique_together = ("product", "color", "size")

    def __str__(self):
        return f"{self.product.name} ({self.color} / {self.size})"


class MediaAsset(models.Model):
    CATEGORY_CHOICES = [("product", "Product"), ("banner", "Banner"), ("editorial", "Editorial")]
    SOURCE_CHOICES = [("studio", "Studio"), ("upload", "Upload"), ("cloudinary", "Cloudinary")]

    name = models.CharField(max_length=160)
    url = models.CharField(max_length=500)
    category = models.CharField(max_length=24, choices=CATEGORY_CHOICES, default="product")
    source = models.CharField(max_length=24, choices=SOURCE_CHOICES, default="upload")
    uploaded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-uploaded_at"]

    def __str__(self):
        return self.name


class HomepageSection(models.Model):
    TYPE_CHOICES = [
        ("hero_banner", "Hero Banner"),
        ("promo_banner", "Promo Banner"),
        ("catalog_grid", "Catalog Grid"),
        ("featured_categories", "Featured Categories"),
        ("editorial_story", "Editorial Story"),
        ("reviews_showcase", "Reviews Showcase"),
    ]

    type = models.CharField(max_length=32, choices=TYPE_CHOICES)
    label = models.CharField(max_length=120)
    title = models.CharField(max_length=200)
    subtitle = models.TextField(blank=True)
    visible = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=1)
    max_items = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        ordering = ["display_order", "id"]

    def __str__(self):
        return self.label


class DeliveryZone(models.Model):
    name = models.CharField(max_length=120)
    region = models.CharField(max_length=180)
    fee_usd = models.DecimalField(max_digits=10, decimal_places=2)
    estimated_days = models.CharField(max_length=80)
    active = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.name} ({self.region})"


class Coupon(models.Model):
    TYPE_CHOICES = [("percent", "Percentage"), ("fixed", "Fixed USD")]

    code = models.CharField(max_length=32, unique=True)
    description = models.CharField(max_length=255, blank=True)
    discount_type = models.CharField(max_length=12, choices=TYPE_CHOICES, default="percent")
    value = models.DecimalField(max_digits=10, decimal_places=2)
    min_order_amount_usd = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    usage_count = models.PositiveIntegerField(default=0)
    max_uses = models.PositiveIntegerField(default=100)
    expires_at = models.DateField(null=True, blank=True)
    active = models.BooleanField(default=True)

    def __str__(self):
        return self.code


class Order(models.Model):
    PAYMENT_METHODS = [("chapa", "Chapa"), ("cod", "Cash on Delivery"), ("bank_transfer", "Bank Transfer")]
    PAYMENT_STATUSES = [
        ("pending", "Pending"),
        ("paid", "Paid"),
        ("failed", "Failed"),
        ("refunded", "Refunded"),
    ]
    ORDER_STATUSES = [
        ("pending", "Pending"),
        ("confirmed", "Confirmed"),
        ("preparing", "Preparing"),
        ("shipped", "Shipped"),
        ("delivered", "Delivered"),
        ("cancelled", "Cancelled"),
    ]

    order_number = models.CharField(max_length=32, unique=True)
    customer = models.ForeignKey(User, related_name="orders", null=True, blank=True, on_delete=models.SET_NULL)
    customer_name = models.CharField(max_length=120)
    customer_email = models.EmailField()
    customer_phone = models.CharField(max_length=32)
    shipping_address = models.CharField(max_length=255)
    city = models.CharField(max_length=64)
    delivery_zone_name = models.CharField(max_length=120)
    subtotal_usd = models.DecimalField(max_digits=10, decimal_places=2)
    discount_usd = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    coupon_code = models.CharField(max_length=32, blank=True)
    delivery_fee_usd = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    tax_usd = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    total_usd = models.DecimalField(max_digits=10, decimal_places=2)
    payment_method = models.CharField(max_length=20, choices=PAYMENT_METHODS, default="chapa")
    payment_status = models.CharField(max_length=16, choices=PAYMENT_STATUSES, default="pending")
    chapa_tx_ref = models.CharField(max_length=80, blank=True, null=True, unique=True)
    chapa_verified_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=ORDER_STATUSES, default="pending")
    timeline = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.order_number


class OrderItem(models.Model):
    order = models.ForeignKey(Order, related_name="items", on_delete=models.CASCADE)
    product = models.ForeignKey(Product, on_delete=models.PROTECT)
    variation = models.ForeignKey(ProductVariation, on_delete=models.PROTECT)
    product_name = models.CharField(max_length=200)
    image = models.CharField(max_length=500, blank=True)
    color = models.CharField(max_length=80)
    size = models.CharField(max_length=48)
    sku = models.CharField(max_length=64)
    unit_price_usd = models.DecimalField(max_digits=10, decimal_places=2)
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])


class Review(models.Model):
    STATUS_CHOICES = [("pending", "Pending"), ("approved", "Approved"), ("hidden", "Hidden")]

    product = models.ForeignKey(Product, related_name="reviews", on_delete=models.CASCADE)
    customer = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL)
    customer_name = models.CharField(max_length=120)
    rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    title = models.CharField(max_length=160)
    comment = models.TextField()
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default="pending")
    verified_purchase = models.BooleanField(default=False)
    order_number = models.CharField(max_length=32, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class Banner(models.Model):
    POSITION_CHOICES = [("hero", "Hero"), ("editorial", "Editorial"), ("promo", "Promo")]

    title = models.CharField(max_length=180)
    subtitle = models.TextField(blank=True)
    eyebrow = models.CharField(max_length=160, blank=True)
    cta_label = models.CharField(max_length=80, default="Explore")
    cta_target = models.CharField(max_length=120, default="catalog")
    image_url = models.CharField(max_length=500)
    position = models.CharField(max_length=20, choices=POSITION_CHOICES, default="hero")
    active = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ["display_order", "id"]

    def __str__(self):
        return self.title


class FaqItem(models.Model):
    question = models.CharField(max_length=255)
    answer = models.TextField()
    category = models.CharField(max_length=80, default="General")
    visible = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ["display_order", "id"]

    def __str__(self):
        return self.question


class PageContent(models.Model):
    about_eyebrow = models.CharField(max_length=120, default="NUHA ATELIER")
    about_headline = models.CharField(max_length=220, default="From China & Dubai to Ethiopia")
    about_intro = models.TextField(blank=True)
    about_story_body = models.TextField(blank=True)
    about_pillars = models.JSONField(default=list, blank=True)
    contact_headline = models.CharField(max_length=180, default="Concierge & Boutique Support")
    contact_subtitle = models.TextField(blank=True)
    contact_address = models.CharField(max_length=255, default="Bole Medhanialem, Addis Ababa, Ethiopia")
    contact_hours = models.CharField(max_length=120, default="Mon–Sat · 9:00 AM – 8:00 PM EAT")
    contact_phone = models.CharField(max_length=32, default="+251 93 804 7615")
    dubai_phone = models.CharField(max_length=32, default="+971 55 630 1753")
    telegram_handle = models.CharField(max_length=64, default="chuye@121")
    contact_email = models.EmailField(default="hello@nuhastore.com")

    class Meta:
        verbose_name_plural = "Page content"


class NavLinkItem(models.Model):
    label = models.CharField(max_length=80)
    target = models.CharField(max_length=120)
    visible = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ["display_order", "id"]

    def __str__(self):
        return self.label


class FooterConfig(models.Model):
    brand_statement = models.TextField(
        default="Curated luxury fashion, virgin human hair, cosmetics, and signature scents sourced from China & Dubai."
    )
    newsletter_headline = models.CharField(max_length=180, default="Receive private archive drops")
    copyright_text = models.CharField(max_length=160, default="© 2026 NUHA STORE. All rights reserved.")
    show_whatsapp_button = models.BooleanField(default=True)
    shop_links = models.JSONField(default=list, blank=True)
    client_care_links = models.JSONField(default=list, blank=True)

    class Meta:
        verbose_name_plural = "Footer config"


class ContactMessage(models.Model):
    STATUS_CHOICES = [("new", "New"), ("replied", "Replied")]

    name = models.CharField(max_length=120)
    email = models.EmailField()
    subject = models.CharField(max_length=180)
    message = models.TextField()
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default="new")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.subject} ({self.email})"


class RolePermissionConfig(models.Model):
    role = models.CharField(max_length=24, unique=True)
    permissions = models.JSONField(default=list, blank=True)

    def __str__(self):
        return self.role


class ActivityLog(models.Model):
    actor_name = models.CharField(max_length=120)
    actor_role = models.CharField(max_length=32)
    action = models.CharField(max_length=180)
    entity_type = models.CharField(max_length=64)
    entity_label = models.CharField(max_length=200)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
