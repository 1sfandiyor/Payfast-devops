"""Serializers for suppliers and purchase orders."""

from rest_framework import serializers

from apps.inventory.models import Product, Warehouse
from apps.suppliers.models import Purchase, PurchaseItem, Supplier
from apps.suppliers.services import create_purchase


class SupplierSerializer(serializers.ModelSerializer):
    """Supplier profile serializer."""

    purchase_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Supplier
        fields = [
            "id",
            "name",
            "contact_person",
            "email",
            "phone",
            "address",
            "is_active",
            "purchase_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "purchase_count", "created_at", "updated_at"]


class PurchaseItemReadSerializer(serializers.ModelSerializer):
    """Read serializer for purchase line items."""

    product_name = serializers.CharField(source="product.name", read_only=True)
    product_sku = serializers.CharField(source="product.sku", read_only=True)

    class Meta:
        model = PurchaseItem
        fields = ["id", "product", "product_name", "product_sku", "quantity", "unit_cost", "line_total"]


class PurchaseItemWriteSerializer(serializers.Serializer):
    """Input serializer for purchase line items."""

    product = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all())
    quantity = serializers.IntegerField(min_value=1)
    unit_cost = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, min_value=0)


class PurchaseReadSerializer(serializers.ModelSerializer):
    """Read serializer for purchase orders with line items."""

    supplier_name = serializers.CharField(source="supplier.name", read_only=True)
    warehouse_name = serializers.CharField(source="warehouse.name", read_only=True)
    purchased_by_username = serializers.CharField(source="purchased_by.username", read_only=True)
    items = PurchaseItemReadSerializer(many=True, read_only=True)

    class Meta:
        model = Purchase
        fields = [
            "id",
            "reference_number",
            "supplier",
            "supplier_name",
            "warehouse",
            "warehouse_name",
            "status",
            "total_amount",
            "notes",
            "purchased_by",
            "purchased_by_username",
            "received_at",
            "items",
            "created_at",
            "updated_at",
        ]


class PurchaseCreateSerializer(serializers.Serializer):
    """Input serializer creating an atomic purchase order."""

    supplier = serializers.PrimaryKeyRelatedField(queryset=Supplier.objects.all())
    warehouse = serializers.PrimaryKeyRelatedField(queryset=Warehouse.objects.all())
    reference_number = serializers.CharField(required=False, allow_blank=True, default="")
    notes = serializers.CharField(required=False, allow_blank=True, default="")
    receive_immediately = serializers.BooleanField(required=False, default=False)
    items = PurchaseItemWriteSerializer(many=True)

    def create(self, validated_data):
        user = self.context["request"].user
        return create_purchase(
            supplier=validated_data["supplier"],
            warehouse=validated_data["warehouse"],
            items=validated_data["items"],
            user=user,
            reference_number=validated_data.get("reference_number", ""),
            notes=validated_data.get("notes", ""),
            receive_immediately=validated_data.get("receive_immediately", False),
        )
