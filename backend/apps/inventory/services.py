"""Transactional stock services with row-level locking."""

from django.db import IntegrityError, transaction

from apps.inventory.models import MovementType, Product, Stock, StockMovement, Warehouse


class InvalidStockOperationError(ValueError):
    """Raised when a stock operation has invalid inputs."""


class InsufficientStockError(InvalidStockOperationError):
    """Raised when available warehouse stock is lower than requested."""


def get_or_create_locked_stock(product: Product, warehouse: Warehouse) -> Stock:
    """Return a row-locked Stock instance, creating it safely if missing."""
    try:
        stock = Stock.objects.select_for_update().get(product=product, warehouse=warehouse)
        return stock
    except Stock.DoesNotExist:
        try:
            with transaction.atomic():
                Stock.objects.create(product=product, warehouse=warehouse, quantity=0)
        except IntegrityError:
            pass
        return Stock.objects.select_for_update().get(product=product, warehouse=warehouse)


@transaction.atomic
def adjust_stock(
    *,
    product: Product,
    warehouse: Warehouse,
    quantity_delta: int,
    movement_type: str,
    user,
    reference_type: str = "",
    reference_id: int | None = None,
    notes: str = "",
) -> StockMovement:
    """Atomically adjust warehouse stock and record an audit StockMovement."""
    if quantity_delta == 0:
        raise InvalidStockOperationError("Quantity change must be non-zero.")

    stock = get_or_create_locked_stock(product, warehouse)
    new_quantity = stock.quantity + quantity_delta
    if new_quantity < 0:
        raise InsufficientStockError(
            f"Insufficient stock for {product.sku} in {warehouse.code}: "
            f"available {stock.quantity}, requested {abs(quantity_delta)}."
        )

    stock.quantity = new_quantity
    stock.save(update_fields=["quantity", "updated_at"])

    return StockMovement.objects.create(
        product=product,
        warehouse=warehouse,
        movement_type=movement_type,
        quantity_change=quantity_delta,
        reference_type=reference_type,
        reference_id=reference_id,
        notes=notes,
        performed_by=user,
    )


@transaction.atomic
def transfer_stock(
    *,
    product: Product,
    source_warehouse: Warehouse,
    target_warehouse: Warehouse,
    quantity: int,
    user,
    notes: str = "",
) -> StockMovement:
    """Atomically transfer stock between two warehouses without deadlocks."""
    if quantity <= 0:
        raise InvalidStockOperationError("Transfer quantity must be greater than zero.")
    if source_warehouse.pk == target_warehouse.pk:
        raise InvalidStockOperationError("Source and target warehouses must be different.")
    if not source_warehouse.is_active or not target_warehouse.is_active:
        raise InvalidStockOperationError("Both warehouses must be active for transfers.")

    # Lock warehouses in deterministic primary-key order to prevent concurrent deadlocks.
    ordered = sorted([source_warehouse, target_warehouse], key=lambda w: w.pk)
    locked = {wh.pk: get_or_create_locked_stock(product, wh) for wh in ordered}

    source_stock = locked[source_warehouse.pk]
    target_stock = locked[target_warehouse.pk]

    if source_stock.quantity < quantity:
        raise InsufficientStockError(
            f"Insufficient stock for {product.sku} in {source_warehouse.code}: "
            f"available {source_stock.quantity}, requested {quantity}."
        )

    source_stock.quantity -= quantity
    target_stock.quantity += quantity
    source_stock.save(update_fields=["quantity", "updated_at"])
    target_stock.save(update_fields=["quantity", "updated_at"])

    return StockMovement.objects.create(
        product=product,
        warehouse=source_warehouse,
        target_warehouse=target_warehouse,
        movement_type=MovementType.TRANSFER,
        quantity_change=quantity,
        reference_type="TRANSFER",
        notes=notes,
        performed_by=user,
    )
