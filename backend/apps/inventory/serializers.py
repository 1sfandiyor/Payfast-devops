"""Serializers for inventory categories, products, warehouses, stocks, and movements."""

from rest_framework import serializers

from apps.inventory.models import Category, Product, Stock, StockMovement, Warehouse


class CategorySerializer(serializers.ModelSerializer):
    """Product category serializer with optional annotated count."""

    product_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Category
        fields = ["id", "name", "description", "product_count", "created_at", "updated_at"]
        read_only_fields = ["id", "product_count", "created_at", "updated_at"]


class ProductSerializer(serializers.ModelSerializer):
    """Product serializer with category name, total stock, and low-stock status."""

    category_name = serializers.CharField(source="category.name", read_only=True)
    total_stock = serializers.IntegerField(read_only=True, default=0)
    is_low_stock = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id",
            "category",
            "category_name",
            "name",
            "sku",
            "barcode",
            "description",
            "cost_price",
            "selling_price",
            "reorder_level",
            "is_active",
            "total_stock",
            "is_low_stock",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "category_name", "total_stock", "is_low_stock", "created_at", "updated_at"]

    def validate_barcode(self, value: str | None) -> str | None:
        if value is not None and value.strip() == "":
            return None
        return value.strip() if value else None

    def get_is_low_stock(self, obj) -> bool:
        total = getattr(obj, "total_stock", None)
        if total is None:
            total = sum(s.quantity for s in obj.stocks.all())
        return total <= obj.reorder_level


class WarehouseSerializer(serializers.ModelSerializer):
    """Warehouse serializer with total unit count."""

    total_units = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Warehouse
        fields = ["id", "name", "code", "location", "is_active", "total_units", "created_at", "updated_at"]
        read_only_fields = ["id", "total_units", "created_at", "updated_at"]


class StockSerializer(serializers.ModelSerializer):
    """Per-warehouse product stock serializer."""

    product_name = serializers.CharField(source="product.name", read_only=True)
    product_sku = serializers.CharField(source="product.sku", read_only=True)
    reorder_level = serializers.IntegerField(source="product.reorder_level", read_only=True)
    warehouse_name = serializers.CharField(source="warehouse.name", read_only=True)
    warehouse_code = serializers.CharField(source="warehouse.code", read_only=True)
    is_low_stock = serializers.SerializerMethodField()

    class Meta:
        model = Stock
        fields = [
            "id",
            "product",
            "product_name",
            "product_sku",
            "reorder_level",
            "warehouse",
            "warehouse_name",
            "warehouse_code",
            "quantity",
            "is_low_stock",
            "updated_at",
        ]

    def get_is_low_stock(self, obj) -> bool:
        return obj.quantity <= obj.product.reorder_level


class StockAdjustmentSerializer(serializers.Serializer):
    """Input serializer for manual stock adjustments."""

    product = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all())
    warehouse = serializers.PrimaryKeyRelatedField(queryset=Warehouse.objects.all())
    quantity_delta = serializers.IntegerField()
    notes = serializers.CharField(required=False, allow_blank=True, default="")

    def validate_quantity_delta(self, value: int) -> int:
        if value == 0:
            raise serializers.ValidationError("Quantity delta must be non-zero.")
        return value


class StockTransferSerializer(serializers.Serializer):
    """Input serializer for warehouse-to-warehouse transfers."""

    product = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all())
    source_warehouse = serializers.PrimaryKeyRelatedField(queryset=Warehouse.objects.all())
    target_warehouse = serializers.PrimaryKeyRelatedField(queryset=Warehouse.objects.all())
    quantity = serializers.IntegerField(min_value=1)
    notes = serializers.CharField(required=False, allow_blank=True, default="")


class StockMovementSerializer(serializers.ModelSerializer):
    """Read-only serializer for stock movement history."""

    product_name = serializers.CharField(source="product.name", read_only=True)
    product_sku = serializers.CharField(source="product.sku", read_only=True)
    warehouse_name = serializers.CharField(source="warehouse.name", read_only=True)
    target_warehouse_name = serializers.CharField(
        source="target_warehouse.name", read_only=True, default=None
    )
    performed_by_username = serializers.CharField(source="performed_by.username", read_only=True)

    class Meta:
        model = StockMovement
        fields = [
            "id",
            "product",
            "product_name",
            "product_sku",
            "warehouse",
            "warehouse_name",
            "target_warehouse",
            "target_warehouse_name",
            "movement_type",
            "quantity_change",
            "reference_type",
            "reference_id",
            "notes",
            "performed_by",
            "performed_by_username",
            "created_at",
        ]
