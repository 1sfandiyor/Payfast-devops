"""Transactional services for creating and cancelling sales."""

import uuid
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from apps.inventory.models import MovementType, Product, Warehouse
from apps.inventory.services import adjust_stock
from apps.sales.models import Sale, SaleItem, SaleStatus


class InvalidSaleOperationError(ValueError):
    """Raised when a sale transaction cannot be completed or cancelled."""


def _generate_invoice_number() -> str:
    stamp = timezone.now().strftime("%Y%m%d")
    suffix = uuid.uuid4().hex[:6].upper()
    return f"INV-{stamp}-{suffix}"


@transaction.atomic
def create_sale(
    *,
    warehouse: Warehouse,
    items: list[dict],
    user,
    customer_name: str = "Walk-in Customer",
    invoice_number: str = "",
    notes: str = "",
) -> Sale:
    """Create a sale and atomically deduct stock for every line item."""
    if not items:
        raise InvalidSaleOperationError("Sale must include at least one item.")
    if not warehouse.is_active:
        raise InvalidSaleOperationError("Cannot sell from an inactive warehouse.")

    seen_products: set[int] = set()
    normalized_items: list[tuple[Product, int, Decimal]] = []
    for entry in items:
        product: Product = entry["product"]
        if not product.is_active:
            raise InvalidSaleOperationError(f"Product {product.sku} is inactive.")
        if product.pk in seen_products:
            raise InvalidSaleOperationError(f"Duplicate product {product.sku} in sale items.")
        seen_products.add(product.pk)

        quantity = int(entry["quantity"])
        if quantity < 1:
            raise InvalidSaleOperationError("Sale quantity must be at least 1.")

        unit_price = Decimal(
            entry.get("unit_price") if entry.get("unit_price") is not None else product.selling_price
        )
        if unit_price < Decimal("0.00"):
            raise InvalidSaleOperationError("Unit price cannot be negative.")
        normalized_items.append((product, quantity, unit_price))

    # Sort by product ID so concurrent multi-item sales acquire locks in deterministic order.
    normalized_items.sort(key=lambda row: row[0].pk)

    invoice = invoice_number.strip() or _generate_invoice_number()
    sale = Sale.objects.create(
        invoice_number=invoice,
        warehouse=warehouse,
        customer_name=customer_name.strip() or "Walk-in Customer",
        notes=notes,
        sold_by=user,
    )

    total = Decimal("0.00")
    for product, quantity, unit_price in normalized_items:
        line_total = (unit_price * quantity).quantize(Decimal("0.01"))
        SaleItem.objects.create(
            sale=sale,
            product=product,
            quantity=quantity,
            unit_price=unit_price,
            line_total=line_total,
        )
        adjust_stock(
            product=product,
            warehouse=warehouse,
            quantity_delta=-quantity,
            movement_type=MovementType.OUT,
            user=user,
            reference_type="SALE",
            reference_id=sale.pk,
            notes=f"Sale {sale.invoice_number}",
        )
        total += line_total

    sale.total_amount = total
    sale.save(update_fields=["total_amount", "updated_at"])
    return sale


@transaction.atomic
def cancel_sale(*, sale_id: int, user) -> Sale:
    """Cancel a completed sale and atomically restore warehouse stock."""
    sale = Sale.objects.select_for_update().select_related("warehouse").get(pk=sale_id)
    if sale.status != SaleStatus.COMPLETED:
        raise InvalidSaleOperationError(
            f"Only COMPLETED sales can be cancelled (current status: {sale.status})."
        )

    items = list(sale.items.select_related("product").order_by("product_id"))
    for item in items:
        adjust_stock(
            product=item.product,
            warehouse=sale.warehouse,
            quantity_delta=item.quantity,
            movement_type=MovementType.IN,
            user=user,
            reference_type="SALE_CANCEL",
            reference_id=sale.pk,
            notes=f"Cancelled sale {sale.invoice_number}",
        )

    sale.status = SaleStatus.CANCELLED
    sale.save(update_fields=["status", "updated_at"])
    return sale
