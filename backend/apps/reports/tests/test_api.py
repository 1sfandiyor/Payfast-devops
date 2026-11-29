"""API tests for reporting, analytics, healthcheck, and OpenAPI schema."""

from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from apps.accounts.models import Role, RoleName
from apps.inventory.models import Category, MovementType, Product, Warehouse
from apps.inventory.services import adjust_stock
from apps.sales.services import create_sale

User = get_user_model()


@pytest.mark.django_db
def test_reports_endpoints_and_healthcheck() -> None:
    admin_role, _ = Role.objects.get_or_create(name=RoleName.ADMIN)
    admin = User.objects.create_user(
        username="rep_admin",
        email="rep_admin@example.com",
        password="StrongPassword123!",
        role=admin_role,
    )
    cat = Category.objects.create(name="Smartphones")
    phone = Product.objects.create(
        category=cat,
        name="Pixel Pro",
        sku="PHN-1",
        cost_price=Decimal("500.00"),
        selling_price=Decimal("800.00"),
        reorder_level=5,
    )
    wh = Warehouse.objects.create(name="Central", code="CNT-1")
    adjust_stock(product=phone, warehouse=wh, quantity_delta=8, movement_type=MovementType.IN, user=admin)
    create_sale(warehouse=wh, items=[{"product": phone, "quantity": 4}], user=admin)

    client = APIClient()
    assert client.get("/api/health/").status_code == 200

    client.force_authenticate(user=admin)
    overview = client.get("/api/v1/reports/overview/")
    assert overview.status_code == 200
    assert overview.data["summary"]["total_sales_revenue"] == "3200.00"
    assert overview.data["summary"]["total_stock_units"] == 4
    assert overview.data["summary"]["low_stock_count"] == 1
    assert len(overview.data["low_stock"]) == 1
    assert overview.data["top_products"][0]["total_quantity_sold"] == 4
    assert len(overview.data["monthly_sales"]) == 1

    assert client.get("/api/v1/reports/dashboard/").status_code == 200
    assert client.get("/api/v1/reports/low-stock/").status_code == 200
    assert client.get("/api/v1/reports/top-products/").status_code == 200
    assert client.get("/api/v1/reports/monthly-sales/").status_code == 200
    assert client.get("/api/schema/").status_code == 200
