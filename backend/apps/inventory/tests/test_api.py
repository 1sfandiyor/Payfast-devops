"""API tests for inventory, products, warehouses, and stock operations."""

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from apps.accounts.models import Role, RoleName
from apps.inventory.models import Category, Warehouse

User = get_user_model()


@pytest.mark.django_db
def test_inventory_crud_rbac_and_stock_transfer() -> None:
    manager_role, _ = Role.objects.get_or_create(name=RoleName.MANAGER)
    employee_role, _ = Role.objects.get_or_create(name=RoleName.EMPLOYEE)
    manager = User.objects.create_user(
        username="inv_mgr",
        email="inv_mgr@example.com",
        password="StrongPassword123!",
        role=manager_role,
    )
    employee = User.objects.create_user(
        username="inv_emp",
        email="inv_emp@example.com",
        password="StrongPassword123!",
        role=employee_role,
    )

    category = Category.objects.create(name="Networking")
    wh1 = Warehouse.objects.create(name="Hub 1", code="HUB-1")
    wh2 = Warehouse.objects.create(name="Hub 2", code="HUB-2")

    client = APIClient()
    client.force_authenticate(user=employee)
    denied = client.post(
        "/api/v1/products/",
        {
            "category": category.pk,
            "name": "Router X",
            "sku": "RTR-1",
            "cost_price": "50.00",
            "selling_price": "89.00",
            "reorder_level": 10,
        },
        format="json",
    )
    assert denied.status_code == 403

    client.force_authenticate(user=manager)
    prod_res = client.post(
        "/api/v1/products/",
        {
            "category": category.pk,
            "name": "Router X",
            "sku": "RTR-1",
            "barcode": "",
            "cost_price": "50.00",
            "selling_price": "89.00",
            "reorder_level": 10,
        },
        format="json",
    )
    assert prod_res.status_code == 201
    assert prod_res.data["barcode"] is None
    product_id = prod_res.data["id"]

    adj_res = client.post(
        "/api/v1/stocks/adjust/",
        {
            "product": product_id,
            "warehouse": wh1.pk,
            "quantity_delta": 15,
            "notes": "Opening balance",
        },
        format="json",
    )
    assert adj_res.status_code == 201

    trf_res = client.post(
        "/api/v1/stocks/transfer/",
        {
            "product": product_id,
            "source_warehouse": wh1.pk,
            "target_warehouse": wh2.pk,
            "quantity": 6,
            "notes": "Move to Hub 2",
        },
        format="json",
    )
    assert trf_res.status_code == 201
    assert trf_res.data["movement_type"] == "TRANSFER"

    list_res = client.get("/api/v1/products/")
    assert list_res.status_code == 200
    assert list_res.data["results"][0]["total_stock"] == 15
