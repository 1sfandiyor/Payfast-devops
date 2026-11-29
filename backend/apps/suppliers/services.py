"""Transactional services for supplier purchases."""

import uuid
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from apps.inventory.models import MovementType, Product, Warehouse
from apps.inventory.services import adjust_stock
from apps.suppliers.models import Purchase, PurchaseItem, PurchaseStatus, Supplier


class InvalidPurchaseOperationError(ValueError):
    """Raised when a purchase cannot be created, received, or cancelled."""


def _generate_reference_number() -> str:
    stamp = timezone.now().strftime("%Y%m%d")
    suffix = uuid.uuid4().hex[:6].upper()
    return f"PO-{stamp}-{suffix}"


@transaction.atomic
def create_purchase(
    *,
    supplier: Supplier,
    warehouse: Warehouse,
    items: list[dict],
    user,
    reference_number: str = "",
    notes: str = "",
    receive_immediately: bool = False,
) -> Purchase:
    """Create a purchase order with line items inside an atomic transaction."""
    if not items:
        raise InvalidPurchaseOperationError("Purchase must include at least one line item.")
    if not supplier.is_active:
        raise InvalidPurchaseOperationError("Cannot create purchase for an inactive supplier.")
    if not warehouse.is_active:
        raise InvalidPurchaseOperationError("Cannot receive into an inactive warehouse.")

    ref = reference_number.strip() or _generate_reference_number()
    purchase = Purchase.objects.create(
        reference_number=ref,
        supplier=supplier,
        warehouse=warehouse,
        notes=notes,
        purchased_by=user,
    )

    seen_products: set[int] = set()
    total = Decimal("0.00")
    for entry in items:
        product: Product = entry["product"]
        if product.pk in seen_products:
            raise InvalidPurchaseOperationError(
                f"Duplicate product {product.sku} in purchase items."
            )
        seen_products.add(product.pk)

        quantity = int(entry["quantity"])
        if quantity < 1:
            raise InvalidPurchaseOperationError("Item quantity must be at least 1.")

        unit_cost = Decimal(entry.get("unit_cost") if entry.get("unit_cost") is not None else product.cost_price)
        if unit_cost < Decimal("0.00"):
            raise InvalidPurchaseOperationError("Unit cost cannot be negative.")

        line_total = (unit_cost * quantity).quantize(Decimal("0.01"))
        PurchaseItem.objects.create(
            purchase=purchase,
            product=product,
            quantity=quantity,
            unit_cost=unit_cost,
            line_total=line_total,
        )
        total += line_total

    purchase.total_amount = total
    purchase.save(update_fields=["total_amount", "updated_at"])

    if receive_immediately:
        purchase = receive_purchase(purchase_id=purchase.pk, user=user)

    return purchase


@transaction.atomic
def receive_purchase(*, purchase_id: int, user) -> Purchase:
    """Mark a pending purchase as received and atomically increment warehouse stock."""
    purchase = Purchase.objects.select_for_update().select_related("warehouse").get(pk=purchase_id)
    if purchase.status != PurchaseStatus.PENDING:
        raise InvalidPurchaseOperationError(
            f"Only PENDING purchases can be received (current status: {purchase.status})."
        )

    items = list(purchase.items.select_related("product").order_by("product_id"))
    for item in items:
        adjust_stock(
            product=item.product,
            warehouse=purchase.warehouse,
            quantity_delta=item.quantity,
            movement_type=MovementType.IN,
            user=user,
            reference_type="PURCHASE",
            reference_id=purchase.pk,
            notes=f"Received purchase {purchase.reference_number}",
        )

    purchase.status = PurchaseStatus.RECEIVED
    purchase.received_at = timezone.now()
    purchase.save(update_fields=["status", "received_at", "updated_at"])
    return purchase


@transaction.atomic
def cancel_purchase(*, purchase_id: int) -> Purchase:
    """Cancel a pending purchase order."""
    purchase = Purchase.objects.select_for_update().get(pk=purchase_id)
    if purchase.status != PurchaseStatus.PENDING:
        raise InvalidPurchaseOperationError(
            f"Only PENDING purchases can be cancelled (current status: {purchase.status})."
        )
    purchase.status = PurchaseStatus.CANCELLED
    purchase.save(update_fields=["status", "updated_at"])
    return purchase
