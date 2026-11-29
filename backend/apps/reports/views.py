"""API views for analytics and business reports."""

from drf_spectacular.utils import OpenApiTypes, extend_schema
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.reports.services import (
    get_dashboard_summary,
    get_low_stock_products,
    get_monthly_sales,
    get_top_products,
    get_warehouse_stock_breakdown,
)


def _parse_limit(request, default: int, maximum: int = 100) -> int:
    raw = request.query_params.get("limit")
    if not raw:
        return default
    try:
        parsed = int(raw)
        return max(1, min(parsed, maximum))
    except ValueError:
        return default


class DashboardSummaryView(APIView):
    """Return summary KPIs for the dashboard."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses=OpenApiTypes.OBJECT)
    def get(self, _request):
        return Response(get_dashboard_summary())


class LowStockReportView(APIView):
    """Return products at or below reorder threshold."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses=OpenApiTypes.OBJECT)
    def get(self, request):
        limit = _parse_limit(request, default=50)
        return Response({"results": get_low_stock_products(limit=limit)})


class TopProductsReportView(APIView):
    """Return top selling products by quantity and revenue."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses=OpenApiTypes.OBJECT)
    def get(self, request):
        limit = _parse_limit(request, default=10)
        return Response({"results": get_top_products(limit=limit)})


class MonthlySalesReportView(APIView):
    """Return monthly sales revenue and transaction counts."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses=OpenApiTypes.OBJECT)
    def get(self, request):
        limit = _parse_limit(request, default=12, maximum=36)
        return Response({"results": get_monthly_sales(limit=limit)})


class ReportsOverviewView(APIView):
    """Combined analytics payload for dashboard and reports views."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses=OpenApiTypes.OBJECT)
    def get(self, _request):
        return Response(
            {
                "summary": get_dashboard_summary(),
                "low_stock": get_low_stock_products(limit=25),
                "top_products": get_top_products(limit=10),
                "monthly_sales": get_monthly_sales(limit=12),
                "warehouses": get_warehouse_stock_breakdown(),
            }
        )
