"""API tests for suppliers and purchase orders."""

from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from apps.accounts.models import Role, RoleName
from apps.inventory.models import Category, Product, Stock, Warehouse

User = get_user_model()


@pytest.mark.django_db
def test_supplier_and_purchase_receive_api() -> None:
    manager_role, _ = Role.objects.get_or_create(name=RoleName.MANAGER)
    manager = User.objects.create_user(
        username="sup_mgr",
        email="sup_mgr@example.com",
        password="StrongPassword123!",
        role=manager_role,
    )
    cat = Category.objects.create(name="Printers")
    prod = Product.objects.create(
        category=cat,
        name="LaserJet Pro",
        sku="PRN-100",
        cost_price=Decimal("150.00"),
        selling_price=Decimal("240.00"),
    )
    wh = Warehouse.objects.create(name="Main Depot", code="DEP-1")

    client = APIClient()
    client.force_authenticate(user=manager)
    sup_res = client.post(
        "/api/v1/suppliers/",
        {"name": "PrintWholesale", "contact_person": "Timur", "email": "t@pw.test"},
        format="json",
    )
    assert sup_res.status_code == 201
    supplier_id = sup_res.data["id"]

    po_res = client.post(
        "/api/v1/purchases/",
        {
            "supplier": supplier_id,
            "warehouse": wh.pk,
            "items": [{"product": prod.pk, "quantity": 12}],
        },
        format="json",
    )
    assert po_res.status_code == 201
    assert po_res.data["status"] == "PENDING"
    assert po_res.data["total_amount"] == "1800.00"

    recv_res = client.post(f"/api/v1/purchases/{po_res.data['id']}/receive/")
    assert recv_res.status_code == 200
    assert recv_res.data["status"] == "RECEIVED"
    assert Stock.objects.get(product=prod, warehouse=wh).quantity == 12
