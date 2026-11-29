"""Views for sales transactions and cancellation."""

from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.permissions import SalesAccessPermission
from apps.inventory.services import InvalidStockOperationError
from apps.sales.models import Sale
from apps.sales.serializers import SaleCreateSerializer, SaleReadSerializer
from apps.sales.services import InvalidSaleOperationError, cancel_sale


class SaleViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet,
):
    """API for listing, creating, and cancelling sales."""

    queryset = (
        Sale.objects.select_related("warehouse", "sold_by")
        .prefetch_related("items__product")
        .all()
    )
    permission_classes = [SalesAccessPermission]
    search_fields = ["invoice_number", "customer_name", "notes"]
    filterset_fields = ["status", "warehouse", "sold_by"]
    ordering_fields = ["sold_at", "total_amount", "created_at"]

    def get_serializer_class(self):
        if self.action == "create":
            return SaleCreateSerializer
        return SaleReadSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            sale = serializer.save()
        except (InvalidSaleOperationError, InvalidStockOperationError) as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(SaleReadSerializer(sale).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        """Cancel a completed sale and restore stock."""
        sale = self.get_object()
        try:
            updated = cancel_sale(sale_id=sale.pk, user=request.user)
        except (InvalidSaleOperationError, InvalidStockOperationError) as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(SaleReadSerializer(updated).data, status=status.HTTP_200_OK)
