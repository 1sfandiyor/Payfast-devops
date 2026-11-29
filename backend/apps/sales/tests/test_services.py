"""Tests for atomic sales creation and cancellation."""

from decimal import Decimal

import pytest
from django.contrib.auth import get_user_model

from apps.inventory.models import Category, MovementType, Product, Stock, Warehouse
from apps.inventory.services import InsufficientStockError, adjust_stock
from apps.sales.models import Sale, SaleStatus
from apps.sales.services import cancel_sale, create_sale

User = get_user_model()


@pytest.mark.django_db
def test_create_sale_deducts_stock_and_cancel_restores() -> None:
    user = User.objects.create_user(
        username="seller1",
        email="seller1@example.com",
        password="StrongPassword123!",
    )
    category = Category.objects.create(name="Laptops")
    product = Product.objects.create(
        category=category,
        name="DevBook 15",
        sku="LAP-15",
        cost_price=Decimal("700.00"),
        selling_price=Decimal("1000.00"),
    )
    warehouse = Warehouse.objects.create(name="Showroom", code="WH-SR")
    adjust_stock(
        product=product,
        warehouse=warehouse,
        quantity_delta=10,
        movement_type=MovementType.IN,
        user=user,
    )

    sale = create_sale(
        warehouse=warehouse,
        items=[{"product": product, "quantity": 4}],
        user=user,
        customer_name="Acme LLC",
    )
    assert sale.status == SaleStatus.COMPLETED
    assert sale.total_amount == Decimal("4000.00")
    assert Stock.objects.get(product=product, warehouse=warehouse).quantity == 6

    cancelled = cancel_sale(sale_id=sale.pk, user=user)
    assert cancelled.status == SaleStatus.CANCELLED
    assert Stock.objects.get(product=product, warehouse=warehouse).quantity == 10


@pytest.mark.django_db
def test_create_sale_rolls_back_all_items_on_insufficient_stock() -> None:
    user = User.objects.create_user(
        username="seller2",
        email="seller2@example.com",
        password="StrongPassword123!",
    )
    category = Category.objects.create(name="Accessories")
    mouse = Product.objects.create(
        category=category,
        name="Wireless Mouse",
        sku="MS-1",
        cost_price=Decimal("10.00"),
        selling_price=Decimal("25.00"),
    )
    pad = Product.objects.create(
        category=category,
        name="Desk Pad",
        sku="PD-1",
        cost_price=Decimal("5.00"),
        selling_price=Decimal("15.00"),
    )
    warehouse = Warehouse.objects.create(name="Store", code="WH-ST")
    adjust_stock(product=mouse, warehouse=warehouse, quantity_delta=10, movement_type=MovementType.IN, user=user)
    adjust_stock(product=pad, warehouse=warehouse, quantity_delta=1, movement_type=MovementType.IN, user=user)

    with pytest.raises(InsufficientStockError):
        create_sale(
            warehouse=warehouse,
            items=[
                {"product": mouse, "quantity": 3},
                {"product": pad, "quantity": 5},
            ],
            user=user,
        )

    # Atomic rollback must keep both products unchanged and create zero Sale rows.
    assert Stock.objects.get(product=mouse, warehouse=warehouse).quantity == 10
    assert Stock.objects.get(product=pad, warehouse=warehouse).quantity == 1
    assert Sale.objects.count() == 0
