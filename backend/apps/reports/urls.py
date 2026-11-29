"""URL routes for reporting and analytics."""

from django.urls import path

from apps.reports.views import (
    DashboardSummaryView,
    LowStockReportView,
    MonthlySalesReportView,
    ReportsOverviewView,
    TopProductsReportView,
)

urlpatterns = [
    path("reports/dashboard/", DashboardSummaryView.as_view(), name="reports-dashboard"),
    path("reports/low-stock/", LowStockReportView.as_view(), name="reports-low-stock"),
    path("reports/top-products/", TopProductsReportView.as_view(), name="reports-top-products"),
    path("reports/monthly-sales/", MonthlySalesReportView.as_view(), name="reports-monthly-sales"),
    path("reports/overview/", ReportsOverviewView.as_view(), name="reports-overview"),
]
