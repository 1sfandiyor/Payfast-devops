"""Django admin registrations for inventory models."""

from django.contrib import admin

from apps.inventory.models import Category, Product, Stock, StockMovement, Warehouse


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "created_at")
    search_fields = ("name",)


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "sku", "category", "selling_price", "reorder_level", "is_active")
    list_filter = ("category", "is_active")
    search_fields = ("name", "sku", "barcode")


@admin.register(Warehouse)
class WarehouseAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "code", "location", "is_active")
    list_filter = ("is_active",)
    search_fields = ("name", "code", "location")


@admin.register(Stock)
class StockAdmin(admin.ModelAdmin):
    list_display = ("id", "product", "warehouse", "quantity", "updated_at")
    list_filter = ("warehouse",)
    search_fields = ("product__name", "product__sku")


@admin.register(StockMovement)
class StockMovementAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "movement_type",
        "product",
        "warehouse",
        "target_warehouse",
        "quantity_change",
        "performed_by",
        "created_at",
    )
    list_filter = ("movement_type", "warehouse")
    search_fields = ("product__name", "product__sku", "reference_type")
