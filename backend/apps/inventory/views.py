"""Views for inventory management, warehouses, stocks, and transfers."""

from django.db.models import Count, F, Sum
from django.db.models.deletion import ProtectedError
from django.db.models.functions import Coalesce
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.permissions import IsAdminManagerOrReadOnly, IsAdminOrManager
from apps.inventory.models import Category, MovementType, Product, Stock, StockMovement, Warehouse
from apps.inventory.serializers import (
    CategorySerializer,
    ProductSerializer,
    StockAdjustmentSerializer,
    StockMovementSerializer,
    StockSerializer,
    StockTransferSerializer,
    WarehouseSerializer,
)
from apps.inventory.services import (
    InvalidStockOperationError,
    adjust_stock,
    transfer_stock,
)


class CategoryViewSet(viewsets.ModelViewSet):
    """CRUD API for product categories."""

    queryset = Category.objects.annotate(product_count=Count("products")).order_by("name")
    serializer_class = CategorySerializer
    permission_classes = [IsAdminManagerOrReadOnly]
    search_fields = ["name", "description"]
    ordering_fields = ["name", "created_at"]

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {"detail": "Cannot delete category because products still belong to it."},
                status=status.HTTP_400_BAD_REQUEST,
            )


class ProductViewSet(viewsets.ModelViewSet):
    """CRUD API for products with aggregated stock and low-stock filtering."""

    serializer_class = ProductSerializer
    permission_classes = [IsAdminManagerOrReadOnly]
    search_fields = ["name", "sku", "barcode", "category__name"]
    filterset_fields = ["category", "is_active"]
    ordering_fields = ["name", "sku", "selling_price", "total_stock", "created_at"]

    def get_queryset(self):
        queryset = (
            Product.objects.select_related("category")
            .annotate(total_stock=Coalesce(Sum("stocks__quantity"), 0))
            .order_by("name")
        )
        low_stock = self.request.query_params.get("low_stock")
        if low_stock and low_stock.lower() in {"1", "true", "yes"}:
            queryset = queryset.filter(total_stock__lte=F("reorder_level"))
        return queryset

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {"detail": "Cannot delete product referenced by sales, purchases, or movements."},
                status=status.HTTP_400_BAD_REQUEST,
            )


class WarehouseViewSet(viewsets.ModelViewSet):
    """CRUD API for warehouses."""

    queryset = Warehouse.objects.annotate(total_units=Coalesce(Sum("stocks__quantity"), 0)).order_by("name")
    serializer_class = WarehouseSerializer
    permission_classes = [IsAdminManagerOrReadOnly]
    search_fields = ["name", "code", "location"]
    filterset_fields = ["is_active"]
    ordering_fields = ["name", "code", "created_at"]

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {"detail": "Cannot delete warehouse referenced by sales, purchases, or movements."},
                status=status.HTTP_400_BAD_REQUEST,
            )


class StockViewSet(viewsets.ReadOnlyModelViewSet):
    """Read warehouse stock levels and perform adjustments or transfers."""

    serializer_class = StockSerializer
    permission_classes = [IsAuthenticated]
    search_fields = ["product__name", "product__sku", "warehouse__name", "warehouse__code"]
    filterset_fields = ["warehouse", "product"]
    ordering_fields = ["quantity", "updated_at", "product__name"]

    def get_queryset(self):
        queryset = Stock.objects.select_related("product", "warehouse").order_by(
            "product__name", "warehouse__name"
        )
        low_stock = self.request.query_params.get("low_stock")
        if low_stock and low_stock.lower() in {"1", "true", "yes"}:
            queryset = queryset.filter(quantity__lte=F("product__reorder_level"))
        return queryset

    @action(detail=False, methods=["post"], permission_classes=[IsAdminOrManager])
    def adjust(self, request):
        serializer = StockAdjustmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            movement = adjust_stock(
                product=data["product"],
                warehouse=data["warehouse"],
                quantity_delta=data["quantity_delta"],
                movement_type=MovementType.ADJUSTMENT,
                user=request.user,
                reference_type="MANUAL",
                notes=data["notes"],
            )
        except InvalidStockOperationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(StockMovementSerializer(movement).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["post"], permission_classes=[IsAdminOrManager])
    def transfer(self, request):
        serializer = StockTransferSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            movement = transfer_stock(
                product=data["product"],
                source_warehouse=data["source_warehouse"],
                target_warehouse=data["target_warehouse"],
                quantity=data["quantity"],
                user=request.user,
                notes=data["notes"],
            )
        except InvalidStockOperationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(StockMovementSerializer(movement).data, status=status.HTTP_201_CREATED)


class StockMovementViewSet(viewsets.ReadOnlyModelViewSet):
    """Read-only audit history of stock movements."""

    queryset = StockMovement.objects.select_related(
        "product", "warehouse", "target_warehouse", "performed_by"
    ).all()
    serializer_class = StockMovementSerializer
    permission_classes = [IsAuthenticated]
    search_fields = ["product__name", "product__sku", "notes", "reference_type"]
    filterset_fields = ["product", "warehouse", "movement_type"]
    ordering_fields = ["created_at", "quantity_change"]
