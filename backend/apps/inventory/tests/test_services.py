"""Tests for inventory stock adjustments and warehouse transfers."""

from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model

from apps.inventory.models import Category, MovementType, Product, Stock, StockMovement, Warehouse
from apps.inventory.services import (
    InsufficientStockError,
    InvalidStockOperationError,
    adjust_stock,
    transfer_stock,
)

User = get_user_model()


@pytest.mark.django_db
def test_adjust_and_transfer_stock_atomically() -> None:
    user = User.objects.create_user(
        username="manager1",
        email="manager1@example.com",
        password="StrongPassword123!",
    )
    category = Category.objects.create(name="Peripherals")
    product = Product.objects.create(
        category=category,
        name="Mechanical Keyboard",
        sku="KB-001",
        cost_price=Decimal("40.00"),
        selling_price=Decimal("75.00"),
        reorder_level=5,
    )
    wh_a = Warehouse.objects.create(name="Main", code="WH-A")
    wh_b = Warehouse.objects.create(name="Branch", code="WH-B")

    adjust_stock(
        product=product,
        warehouse=wh_a,
        quantity_delta=20,
        movement_type=MovementType.IN,
        user=user,
        notes="Initial intake",
    )
    movement = transfer_stock(
        product=product,
        source_warehouse=wh_a,
        target_warehouse=wh_b,
        quantity=7,
        user=user,
        notes="Rebalance branch stock",
    )

    assert Stock.objects.get(product=product, warehouse=wh_a).quantity == 13
    assert Stock.objects.get(product=product, warehouse=wh_b).quantity == 7
    assert movement.movement_type == MovementType.TRANSFER
    assert StockMovement.objects.count() == 2


@pytest.mark.django_db
def test_transfer_fails_when_insufficient_stock() -> None:
    user = User.objects.create_user(
        username="manager2",
        email="manager2@example.com",
        password="StrongPassword123!",
    )
    category = Category.objects.create(name="Cables")
    product = Product.objects.create(
        category=category,
        name="USB-C Cable",
        sku="CBL-001",
        cost_price=Decimal("3.00"),
        selling_price=Decimal("9.00"),
    )
    wh_a = Warehouse.objects.create(name="Main A", code="WH-A2")
    wh_b = Warehouse.objects.create(name="Branch B", code="WH-B2")

    adjust_stock(
        product=product,
        warehouse=wh_a,
        quantity_delta=3,
        movement_type=MovementType.IN,
        user=user,
    )

    with pytest.raises(InsufficientStockError):
        transfer_stock(
            product=product,
            source_warehouse=wh_a,
            target_warehouse=wh_b,
            quantity=10,
            user=user,
        )

    assert Stock.objects.get(product=product, warehouse=wh_a).quantity == 3
    assert not Stock.objects.filter(product=product, warehouse=wh_b).exists()


@pytest.mark.django_db
def test_transfer_to_same_warehouse_rejected() -> None:
    user = User.objects.create_user(
        username="manager3",
        email="manager3@example.com",
        password="StrongPassword123!",
    )
    category = Category.objects.create(name="Audio")
    product = Product.objects.create(
        category=category,
        name="Headset",
        sku="AUD-001",
        cost_price=Decimal("20.00"),
        selling_price=Decimal("45.00"),
    )
    wh_a = Warehouse.objects.create(name="Main Only", code="WH-ONLY")

    with pytest.raises(InvalidStockOperationError):
        transfer_stock(
            product=product,
            source_warehouse=wh_a,
            target_warehouse=wh_a,
            quantity=1,
            user=user,
        )
