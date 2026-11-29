"""Sale and SaleItem models."""

from decimal import Decimal

from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q
from django.utils import timezone

from apps.common.models import TimeStampedModel
from apps.inventory.models import Product, Warehouse


class SaleStatus(models.TextChoices):
    """Lifecycle status of a sales transaction."""

    COMPLETED = "COMPLETED", "Completed"
    CANCELLED = "CANCELLED", "Cancelled"


class Sale(TimeStampedModel):
    """Sales invoice deducted from a specific warehouse."""

    invoice_number = models.CharField(max_length=64, unique=True, db_index=True)
    warehouse = models.ForeignKey(
        Warehouse,
        on_delete=models.PROTECT,
        related_name="sales",
    )
    customer_name = models.CharField(max_length=150, default="Walk-in Customer")
    status = models.CharField(
        max_length=20,
        choices=SaleStatus.choices,
        default=SaleStatus.COMPLETED,
        db_index=True,
    )
    total_amount = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=Decimal("0.00"),
    )
    notes = models.TextField(blank=True)
    sold_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="sales",
    )
    sold_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ["-sold_at", "-id"]

    def __str__(self) -> str:
        return f"{self.invoice_number} ({self.total_amount})"


class SaleItem(TimeStampedModel):
    """Line item belonging to a sale transaction."""

    sale = models.ForeignKey(
        Sale,
        on_delete=models.CASCADE,
        related_name="items",
    )
    product = models.ForeignKey(
        Product,
        on_delete=models.PROTECT,
        related_name="sale_items",
    )
    quantity = models.PositiveIntegerField(validators=[MinValueValidator(1)])
    unit_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    line_total = models.DecimalField(
        max_digits=14,
        decimal_places=2,
        default=Decimal("0.00"),
    )

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["sale", "product"],
                name="uniq_sale_product",
            ),
            models.CheckConstraint(
                condition=Q(quantity__gte=1),
                name="chk_sale_item_quantity_positive",
            ),
            models.CheckConstraint(
                condition=Q(unit_price__gte=Decimal("0.00")),
                name="chk_sale_item_unit_price_non_negative",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.sale.invoice_number} - {self.product.sku} x {self.quantity}"
