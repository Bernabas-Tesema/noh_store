from decimal import Decimal
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction

from store.models import (
    Banner,
    Category,
    Coupon,
    DeliverySettings,
    DeliveryZone,
    FaqItem,
    FooterConfig,
    HomepageSection,
    NavLinkItem,
    PageContent,
    PaymentSettings,
    Product,
    ProductVariation,
    RolePermissionConfig,
    StoreSettings,
)

User = get_user_model()


class Command(BaseCommand):
    help = "Idempotently seed NUHA STORE initial catalog, CMS, settings, and demo accounts."

    @transaction.atomic
    def handle(self, *args, **options):
        StoreSettings.objects.get_or_create(id=1)
        PaymentSettings.objects.get_or_create(id=1)
        DeliverySettings.objects.get_or_create(id=1)
        PageContent.objects.get_or_create(
            id=1,
            defaults={
                "about_intro": "NUHA STORE bridges China & Dubai's finest ateliers with Ethiopia.",
                "about_story_body": "Every piece is inspected for authenticity, craftsmanship, and timeless elegance.",
                "about_pillars": [
                    {"id": "p1", "title": "Direct Atelier Sourcing", "detail": "Curated in Dubai & Guangzhou."},
                    {"id": "p2", "title": "Chapa & COD Ready", "detail": "Seamless ETB & USD checkout."},
                ],
                "contact_subtitle": "Reach our Addis Ababa & Dubai concierge team.",
            },
        )
        FooterConfig.objects.get_or_create(
            id=1,
            defaults={
                "shop_links": [
                    {"id": "sl1", "label": "All Collections", "target": "catalog", "visible": True},
                    {"id": "sl2", "label": "Track Order", "target": "track", "visible": True},
                ],
                "client_care_links": [
                    {"id": "cl1", "label": "About NUHA", "target": "about", "visible": True},
                    {"id": "cl2", "label": "FAQ", "target": "faq", "visible": True},
                    {"id": "cl3", "label": "Contact", "target": "contact", "visible": True},
                ],
            },
        )

        role_perms = {
            "super_admin": [
                "view_analytics",
                "manage_catalog",
                "manage_pricing_inventory",
                "manage_orders",
                "manage_customers_reviews",
                "manage_content_layout",
                "manage_settings",
                "manage_admins_logs",
            ],
            "store_manager": [
                "view_analytics",
                "manage_catalog",
                "manage_pricing_inventory",
                "manage_orders",
                "manage_customers_reviews",
                "manage_content_layout",
                "manage_settings",
            ],
            "merchandiser": ["view_analytics", "manage_catalog", "manage_pricing_inventory"],
            "order_ops": ["view_analytics", "manage_orders", "manage_customers_reviews"],
            "content_editor": ["manage_content_layout", "manage_customers_reviews"],
        }
        for role, perms in role_perms.items():
            RolePermissionConfig.objects.get_or_create(role=role, defaults={"permissions": perms})

        categories_data = [
            ("Cosmetics", "cosmetics", "Beauty & Skincare", "/src/assets/images/nuha_cosmetics_serum_set_1797030134167.jpg", 1),
            ("Human Hair", "human-hair", "Beauty in Every Strand", "/src/assets/images/nuha_curly_hair_1797028961106.jpg", 2),
            ("Women Fashion", "women-fashion", "Dubai & China Select", "/src/assets/images/nuha_womens_silk_dress_1797030134672.jpg", 3),
            ("Men's Fashion", "mens-fashion", "Curated Menswear", "/src/assets/images/nuha_mens_charcoal_suit_1797029215879.jpg", 4),
            ("Perfume", "perfume", "Signature Scents", "/src/assets/images/nuha_perfume_amber_oud_1797029214697.jpg", 5),
            ("Shoes", "shoes", "Footwear Collection", "/src/assets/images/nuha_shoes_leather_loafers_1797029215618.jpg", 6),
        ]
        cats = {}
        for name, slug, tag, img, order in categories_data:
            cat, _ = Category.objects.get_or_create(
                slug=slug,
                defaults={
                    "name": name,
                    "collection_tag": tag,
                    "image_url": img,
                    "published": True,
                    "display_order": order,
                },
            )
            cats[slug] = cat

        products_data = [
            (
                "cosmetics",
                "Botanical Vitamin-C Radiance Glow Drops",
                "botanical-vitamin-c-glow-drops",
                Decimal("68.00"),
                Decimal("85.00"),
                ["/src/assets/images/nuha_cosmetics_serum_set_1797030134167.jpg"],
                [("Golden Glow Serum", "#D89B2B", "30ml", "NH-CS-SRM-30", 18)],
            ),
            (
                "human-hair",
                "Virgin Deep Curly Lace Frontal Wig",
                "virgin-deep-curly-lace-frontal-wig",
                Decimal("240.00"),
                Decimal("290.00"),
                ["/src/assets/images/nuha_curly_hair_1797028961106.jpg"],
                [("Natural Black", "#181412", "22 inch", "NH-HH-CRLY-22", 10)],
            ),
            (
                "women-fashion",
                "Pleated Silk Wrap Evening Dress",
                "pleated-silk-wrap-evening-dress",
                Decimal("185.00"),
                None,
                ["/src/assets/images/nuha_womens_silk_dress_1797030134672.jpg"],
                [("Champagne Ivory", "#E7DCC9", "M", "NH-WF-SLK-M", 12)],
            ),
            (
                "perfume",
                "Amber Oud Royale Eau de Parfum",
                "amber-oud-royale-edp",
                Decimal("145.00"),
                Decimal("175.00"),
                ["/src/assets/images/nuha_perfume_amber_oud_1797029214697.jpg"],
                [("Amber Oud", "#8C5A2B", "100ml", "NH-PF-AMB-100", 15)],
            ),
        ]
        for cat_slug, name, slug, price, cmp_price, images, variations in products_data:
            prod, created = Product.objects.get_or_create(
                slug=slug,
                defaults={
                    "category": cats[cat_slug],
                    "name": name,
                    "price_usd": price,
                    "compare_at_price_usd": cmp_price,
                    "images": images,
                    "published": True,
                    "featured": True,
                },
            )
            if created:
                for color, hex_code, size, sku, stock in variations:
                    ProductVariation.objects.get_or_create(
                        sku=sku,
                        defaults={
                            "product": prod,
                            "color": color,
                            "color_hex": hex_code,
                            "size": size,
                            "stock": stock,
                        },
                    )

        if not Banner.objects.exists():
            Banner.objects.create(
                title="NUHA AW26 — From China & Dubai to Ethiopia",
                subtitle="Curated luxury fashion, virgin human hair, cosmetics & signature scents.",
                eyebrow="NEW SEASON ARCHIVE",
                cta_label="Explore Collection",
                cta_target="catalog",
                image_url="/src/assets/images/nuha_hero_campaign_1797026804014.jpg",
                position="hero",
                active=True,
                display_order=1,
            )

        if not HomepageSection.objects.exists():
            sections = [
                ("hero_banner", "Hero Campaign", "NUHA Archive", "", 1, None),
                ("featured_categories", "Categories", "Shop by Category", "Curated essentials", 2, 6),
                ("catalog_grid", "Catalog Grid", "Featured Pieces", "In-stock arrivals", 3, 8),
                ("reviews_showcase", "Reviews", "Verified Client Notes", "", 4, 4),
            ]
            for s_type, label, title, sub, order, max_items in sections:
                HomepageSection.objects.create(
                    type=s_type,
                    label=label,
                    title=title,
                    subtitle=sub,
                    display_order=order,
                    max_items=max_items,
                )

        if not DeliveryZone.objects.exists():
            DeliveryZone.objects.create(
                name="Addis Ababa Express",
                region="Bole, Kazanchis, Old Airport, CMC",
                fee_usd=Decimal("5.00"),
                estimated_days="Same day / 24h",
                active=True,
            )
            DeliveryZone.objects.create(
                name="Regional Ethiopia Courier",
                region="Adama, Hawassa, Bahir Dar, Dire Dawa",
                fee_usd=Decimal("12.00"),
                estimated_days="2-4 business days",
                active=True,
            )

        Coupon.objects.get_or_create(
            code="NUHA10",
            defaults={
                "description": "10% welcome privilege",
                "discount_type": "percent",
                "value": Decimal("10.00"),
                "min_order_amount_usd": Decimal("50.00"),
                "active": True,
            },
        )

        if not FaqItem.objects.exists():
            FaqItem.objects.create(
                question="How does Chapa payment work?",
                answer="Select Chapa at checkout to pay securely in ETB via Telebirr, CBE Birr, or cards.",
                category="Payments",
                display_order=1,
            )

        if not NavLinkItem.objects.exists():
            for idx, (lbl, tgt) in enumerate(
                [("Home", "home"), ("Shop", "catalog"), ("About", "about"), ("Track Order", "track"), ("FAQ", "faq")],
                start=1,
            ):
                NavLinkItem.objects.create(label=lbl, target=tgt, display_order=idx)

        if not User.objects.filter(email="admin@nuhastore.com").exists():
            User.objects.create_superuser(
                username="nuha_admin",
                email="admin@nuhastore.com",
                password="NuhaAdmin2026!",
                first_name="Nuha",
                last_name="Admin",
                role="super_admin",
            )

        if not User.objects.filter(email="customer@nuhastore.com").exists():
            User.objects.create_user(
                username="demo_customer",
                email="customer@nuhastore.com",
                password="Customer2026!",
                first_name="Selam",
                last_name="Tadesse",
                role="customer",
            )

        self.stdout.write(self.style.SUCCESS("NUHA STORE seeded successfully."))
