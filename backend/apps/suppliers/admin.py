"""Django admin registrations for supplier models."""

from django.contrib import admin

from apps.suppliers.models import Purchase, PurchaseItem, Supplier


class PurchaseItemInline(admin.TabularInline):
    model = PurchaseItem
    extra = 0


@admin.register(Supplier)
class SupplierAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "contact_person", "email", "phone", "is_active")
    list_filter = ("is_active",)
    search_fields = ("name", "contact_person", "email")


@admin.register(Purchase)
class PurchaseAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "reference_number",
        "supplier",
        "warehouse",
        "status",
        "total_amount",
        "purchased_by",
        "created_at",
    )
    list_filter = ("status", "warehouse")
    search_fields = ("reference_number", "supplier__name")
    inlines = [PurchaseItemInline]
