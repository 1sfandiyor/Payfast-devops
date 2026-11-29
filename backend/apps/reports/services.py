"""Database-aggregated reporting and analytics queries."""

from decimal import Decimal

from django.db.models import Count, DecimalField, ExpressionWrapper, F, Sum
from django.db.models.functions import Coalesce, TruncMonth

from apps.inventory.models import Product, Stock, Warehouse
from apps.sales.models import Sale, SaleItem, SaleStatus
from apps.suppliers.models import Purchase, PurchaseStatus, Supplier


def _fmt_money(value: Decimal | None) -> str:
    """Format monetary totals consistently across SQLite and PostgreSQL."""
    return str((value or Decimal("0.00")).quantize(Decimal("0.01")))


def get_dashboard_summary() -> dict:
    """Return high-level KPIs for sales, inventory, and operations."""
    sales_agg = Sale.objects.filter(status=SaleStatus.COMPLETED).aggregate(
        total_sales_revenue=Coalesce(Sum("total_amount"), Decimal("0.00")),
        total_sales_count=Count("id"),
    )
    purchases_agg = Purchase.objects.filter(status=PurchaseStatus.RECEIVED).aggregate(
        total_purchases_amount=Coalesce(Sum("total_amount"), Decimal("0.00")),
    )
    stock_agg = Stock.objects.filter(warehouse__is_active=True, product__is_active=True).aggregate(
        total_stock_units=Coalesce(Sum("quantity"), 0),
        inventory_valuation=Coalesce(
            Sum(
                ExpressionWrapper(
                    F("quantity") * F("product__cost_price"),
                    output_field=DecimalField(max_digits=16, decimal_places=2),
                )
            ),
            Decimal("0.00"),
        ),
    )
    low_stock_count = (
        Product.objects.filter(is_active=True)
        .annotate(total_stock=Coalesce(Sum("stocks__quantity"), 0))
        .filter(total_stock__lte=F("reorder_level"))
        .count()
    )

    return {
        "total_sales_revenue": _fmt_money(sales_agg["total_sales_revenue"]),
        "total_sales_count": sales_agg["total_sales_count"],
        "total_purchases_amount": _fmt_money(purchases_agg["total_purchases_amount"]),
        "total_products": Product.objects.filter(is_active=True).count(),
        "total_warehouses": Warehouse.objects.filter(is_active=True).count(),
        "total_suppliers": Supplier.objects.filter(is_active=True).count(),
        "total_stock_units": stock_agg["total_stock_units"],
        "inventory_valuation": _fmt_money(stock_agg["inventory_valuation"]),
        "low_stock_count": low_stock_count,
    }


def get_low_stock_products(limit: int = 50) -> list[dict]:
    """Return active products whose aggregate stock is at or below reorder_level."""
    rows = (
        Product.objects.filter(is_active=True)
        .select_related("category")
        .annotate(total_stock=Coalesce(Sum("stocks__quantity"), 0))
        .filter(total_stock__lte=F("reorder_level"))
        .order_by("total_stock", "name")[:limit]
    )
    return [
        {
            "id": p.pk,
            "name": p.name,
            "sku": p.sku,
            "category_name": p.category.name,
            "total_stock": p.total_stock,
            "reorder_level": p.reorder_level,
            "deficit": max(0, p.reorder_level - p.total_stock),
        }
        for p in rows
    ]


def get_top_products(limit: int = 10) -> list[dict]:
    """Return most popular products ranked by completed units sold."""
    rows = (
        SaleItem.objects.filter(sale__status=SaleStatus.COMPLETED)
        .values("product_id", "product__name", "product__sku", "product__category__name")
        .annotate(
            total_quantity_sold=Coalesce(Sum("quantity"), 0),
            total_revenue=Coalesce(Sum("line_total"), Decimal("0.00")),
        )
        .order_by("-total_quantity_sold", "-total_revenue")[:limit]
    )
    return [
        {
            "product_id": row["product_id"],
            "name": row["product__name"],
            "sku": row["product__sku"],
            "category_name": row["product__category__name"],
            "total_quantity_sold": row["total_quantity_sold"],
            "total_revenue": _fmt_money(row["total_revenue"]),
        }
        for row in rows
    ]


def get_monthly_sales(limit: int = 12) -> list[dict]:
    """Return monthly completed sales revenue and order counts."""
    rows = (
        Sale.objects.filter(status=SaleStatus.COMPLETED)
        .annotate(month=TruncMonth("sold_at"))
        .values("month")
        .annotate(
            revenue=Coalesce(Sum("total_amount"), Decimal("0.00")),
            orders_count=Count("id"),
        )
        .order_by("month")
    )
    formatted = [
        {
            "month": row["month"].strftime("%Y-%m") if row["month"] else "Unknown",
            "revenue": _fmt_money(row["revenue"]),
            "orders_count": row["orders_count"],
        }
        for row in rows
    ]
    return formatted[-limit:]


def get_warehouse_stock_breakdown() -> list[dict]:
    """Return total units per active warehouse."""
    rows = (
        Warehouse.objects.filter(is_active=True)
        .annotate(total_units=Coalesce(Sum("stocks__quantity"), 0))
        .order_by("name")
    )
    return [
        {
            "warehouse_id": wh.pk,
            "name": wh.name,
            "code": wh.code,
            "total_units": wh.total_units,
        }
        for wh in rows
    ]
