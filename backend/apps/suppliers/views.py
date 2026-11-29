"""Views for suppliers and purchase order lifecycle."""

from django.db.models import Count
from django.db.models.deletion import ProtectedError
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.permissions import IsAdminManagerOrReadOnly
from apps.inventory.services import InvalidStockOperationError
from apps.suppliers.models import Purchase, Supplier
from apps.suppliers.serializers import (
    PurchaseCreateSerializer,
    PurchaseReadSerializer,
    SupplierSerializer,
)
from apps.suppliers.services import (
    InvalidPurchaseOperationError,
    cancel_purchase,
    receive_purchase,
)


class SupplierViewSet(viewsets.ModelViewSet):
    """CRUD API for suppliers."""

    queryset = Supplier.objects.annotate(purchase_count=Count("purchases")).order_by("name")
    serializer_class = SupplierSerializer
    permission_classes = [IsAdminManagerOrReadOnly]
    search_fields = ["name", "contact_person", "email", "phone"]
    filterset_fields = ["is_active"]
    ordering_fields = ["name", "created_at"]

    def destroy(self, request, *args, **kwargs):
        try:
            return super().destroy(request, *args, **kwargs)
        except ProtectedError:
            return Response(
                {"detail": "Cannot delete supplier with existing purchase records."},
                status=status.HTTP_400_BAD_REQUEST,
            )


class PurchaseViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet,
):
    """API for creating, listing, receiving, and cancelling purchase orders."""

    queryset = (
        Purchase.objects.select_related("supplier", "warehouse", "purchased_by")
        .prefetch_related("items__product")
        .all()
    )
    permission_classes = [IsAdminManagerOrReadOnly]
    search_fields = ["reference_number", "supplier__name", "notes"]
    filterset_fields = ["status", "supplier", "warehouse"]
    ordering_fields = ["created_at", "total_amount", "received_at"]

    def get_serializer_class(self):
        if self.action == "create":
            return PurchaseCreateSerializer
        return PurchaseReadSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            purchase = serializer.save()
        except (InvalidPurchaseOperationError, InvalidStockOperationError) as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        read_serializer = PurchaseReadSerializer(purchase)
        return Response(read_serializer.data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def receive(self, request, pk=None):
        """Receive a pending purchase and increment warehouse stock."""
        purchase = self.get_object()
        try:
            updated = receive_purchase(purchase_id=purchase.pk, user=request.user)
        except (InvalidPurchaseOperationError, InvalidStockOperationError) as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(PurchaseReadSerializer(updated).data, status=status.HTTP_200_OK)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        """Cancel a pending purchase order."""
        purchase = self.get_object()
        try:
            updated = cancel_purchase(purchase_id=purchase.pk)
        except InvalidPurchaseOperationError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(PurchaseReadSerializer(updated).data, status=status.HTTP_200_OK)
