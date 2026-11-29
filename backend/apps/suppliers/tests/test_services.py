"""Tests for supplier purchase creation and receiving."""

from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model

from apps.inventory.models import Category, Product, Stock, StockMovement, Warehouse
from apps.suppliers.models import PurchaseStatus, Supplier
from apps.suppliers.services import (
    InvalidPurchaseOperationError,
    create_purchase,
    receive_purchase,
)

User = get_user_model()


@pytest.mark.django_db
def test_purchase_create_and_receive_updates_stock() -> None:
    user = User.objects.create_user(
        username="buyer1",
        email="buyer1@example.com",
        password="StrongPassword123!",
    )
    category = Category.objects.create(name="Displays")
    product = Product.objects.create(
        category=category,
        name="24-inch Monitor",
        sku="MON-24",
        cost_price=Decimal("120.00"),
        selling_price=Decimal("199.00"),
    )
    warehouse = Warehouse.objects.create(name="North Hub", code="WH-N1")
    supplier = Supplier.objects.create(name="DisplayCorp", email="supply@displaycorp.test")

    purchase = create_purchase(
        supplier=supplier,
        warehouse=warehouse,
        items=[{"product": product, "quantity": 5, "unit_cost": Decimal("115.00")}],
        user=user,
    )
    assert purchase.status == PurchaseStatus.PENDING
    assert purchase.total_amount == Decimal("575.00")
    assert not Stock.objects.filter(product=product, warehouse=warehouse).exists()

    received = receive_purchase(purchase_id=purchase.pk, user=user)
    assert received.status == PurchaseStatus.RECEIVED
    assert received.received_at is not None
    assert Stock.objects.get(product=product, warehouse=warehouse).quantity == 5
    assert StockMovement.objects.filter(reference_type="PURCHASE", reference_id=purchase.pk).count() == 1

    with pytest.raises(InvalidPurchaseOperationError):
        receive_purchase(purchase_id=purchase.pk, user=user)
