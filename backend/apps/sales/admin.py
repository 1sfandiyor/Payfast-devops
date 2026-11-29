"""Django admin registrations for sales models."""

from django.contrib import admin

from apps.sales.models import Sale, SaleItem


class SaleItemInline(admin.TabularInline):
    model = SaleItem
    extra = 0


@admin.register(Sale)
class SaleAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "invoice_number",
        "warehouse",
        "customer_name",
        "status",
        "total_amount",
        "sold_by",
        "sold_at",
    )
    list_filter = ("status", "warehouse")
    search_fields = ("invoice_number", "customer_name")
    inlines = [SaleItemInline]
