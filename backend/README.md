# NUHA STORE — Django REST Backend

Production-ready Django 5 + Django REST Framework backend structure for **NUHA STORE**, aligned with the React storefront and Admin dashboard:
- Dual **ETB & USD** pricing (`StoreSettings.exchange_rate_etb`)
- Single-object product uniqueness + atomic stock decrement (`select_for_update`) + automatic hiding of sold-out (`total_stock == 0`) products from public catalog endpoints
- Verified-buyer product star ratings & reviews
- Role-based Admin permissions (`Super Admin`, `Store Manager`, `Merchandiser`, `Order Ops`, `Content Editor`)
- Chapa payment initialization & HMAC webhook signature verification

## Directory Structure

```text
backend/
├── .env.example
├── manage.py
├── requirements.txt
├── README.md
├── nuha_backend/
│   ├── __init__.py
│   ├── settings.py
│   ├── urls.py
│   └── wsgi.py
└── store/
    ├── __init__.py
    ├── admin.py
    ├── apps.py
    ├── models.py
    ├── permissions.py
    ├── serializers.py
    ├── urls.py
    └── views.py
```

## Quick Local Setup

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # fill in your local PostgreSQL, Django & Chapa keys
python manage.py makemigrations
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver 8000
```
