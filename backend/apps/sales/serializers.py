"""Serializers for sales transactions and line items."""

from rest_framework import serializers

from apps.inventory.models import Product, Warehouse
from apps.sales.models import Sale, SaleItem
from apps.sales.services import create_sale


class SaleItemReadSerializer(serializers.ModelSerializer):
    """Read serializer for sale line items."""

    product_name = serializers.CharField(source="product.name", read_only=True)
    product_sku = serializers.CharField(source="product.sku", read_only=True)

    class Meta:
        model = SaleItem
        fields = ["id", "product", "product_name", "product_sku", "quantity", "unit_price", "line_total"]


class SaleItemWriteSerializer(serializers.Serializer):
    """Input serializer for sale line items."""

    product = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all())
    quantity = serializers.IntegerField(min_value=1)
    unit_price = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, min_value=0)


class SaleReadSerializer(serializers.ModelSerializer):
    """Read serializer for sales with line items."""

    warehouse_name = serializers.CharField(source="warehouse.name", read_only=True)
    sold_by_username = serializers.CharField(source="sold_by.username", read_only=True)
    items = SaleItemReadSerializer(many=True, read_only=True)

    class Meta:
        model = Sale
        fields = [
            "id",
            "invoice_number",
            "warehouse",
            "warehouse_name",
            "customer_name",
            "status",
            "total_amount",
            "notes",
            "sold_by",
            "sold_by_username",
            "sold_at",
            "items",
            "created_at",
            "updated_at",
        ]


class SaleCreateSerializer(serializers.Serializer):
    """Input serializer creating an atomic sale with automatic stock deduction."""

    warehouse = serializers.PrimaryKeyRelatedField(queryset=Warehouse.objects.all())
    customer_name = serializers.CharField(required=False, allow_blank=True, default="Walk-in Customer")
    invoice_number = serializers.CharField(required=False, allow_blank=True, default="")
    notes = serializers.CharField(required=False, allow_blank=True, default="")
    items = SaleItemWriteSerializer(many=True)

    def create(self, validated_data):
        user = self.context["request"].user
        return create_sale(
            warehouse=validated_data["warehouse"],
            items=validated_data["items"],
            user=user,
            customer_name=validated_data.get("customer_name", "Walk-in Customer"),
            invoice_number=validated_data.get("invoice_number", ""),
            notes=validated_data.get("notes", ""),
        )
