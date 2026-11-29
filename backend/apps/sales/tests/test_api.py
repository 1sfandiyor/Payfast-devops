"""API tests for sales endpoints and role enforcement."""

from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from apps.accounts.models import Role, RoleName
from apps.inventory.models import Category, MovementType, Product, Stock, Warehouse
from apps.inventory.services import adjust_stock

User = get_user_model()


@pytest.mark.django_db
def test_employee_creates_sale_and_manager_cancels() -> None:
    manager_role, _ = Role.objects.get_or_create(name=RoleName.MANAGER)
    employee_role, _ = Role.objects.get_or_create(name=RoleName.EMPLOYEE)
    manager = User.objects.create_user(
        username="sale_mgr",
        email="sale_mgr@example.com",
        password="StrongPassword123!",
        role=manager_role,
    )
    employee = User.objects.create_user(
        username="sale_emp",
        email="sale_emp@example.com",
        password="StrongPassword123!",
        role=employee_role,
    )

    cat = Category.objects.create(name="Tablets")
    prod = Product.objects.create(
        category=cat,
        name="Tab S9",
        sku="TAB-09",
        cost_price=Decimal("400.00"),
        selling_price=Decimal("600.00"),
    )
    wh = Warehouse.objects.create(name="Retail Store", code="RET-1")
    adjust_stock(product=prod, warehouse=wh, quantity_delta=5, movement_type=MovementType.IN, user=manager)

    client = APIClient()
    client.force_authenticate(user=employee)

    over_res = client.post(
        "/api/v1/sales/",
        {"warehouse": wh.pk, "items": [{"product": prod.pk, "quantity": 9}]},
        format="json",
    )
    assert over_res.status_code == 400
    assert Stock.objects.get(product=prod, warehouse=wh).quantity == 5

    ok_res = client.post(
        "/api/v1/sales/",
        {
            "warehouse": wh.pk,
            "customer_name": "Nodira",
            "items": [{"product": prod.pk, "quantity": 2}],
        },
        format="json",
    )
    assert ok_res.status_code == 201
    assert ok_res.data["total_amount"] == "1200.00"
    assert Stock.objects.get(product=prod, warehouse=wh).quantity == 3

    # Employee cannot cancel a completed sale.
    cancel_denied = client.post(f"/api/v1/sales/{ok_res.data['id']}/cancel/")
    assert cancel_denied.status_code == 403

    client.force_authenticate(user=manager)
    cancel_ok = client.post(f"/api/v1/sales/{ok_res.data['id']}/cancel/")
    assert cancel_ok.status_code == 200
    assert cancel_ok.data["status"] == "CANCELLED"
    assert Stock.objects.get(product=prod, warehouse=wh).quantity == 5
