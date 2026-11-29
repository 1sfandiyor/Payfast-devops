import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { tokenStorage } from "../api/client";
import { AuthProvider } from "../context/AuthContext";
import { DashboardPage } from "../pages/DashboardPage";

describe("DashboardPage", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("renders KPI metrics fetched from backend reports overview and hides admin link for manager", async () => {
    tokenStorage.setTokens("fake-access", "fake-refresh");

    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.endsWith("/auth/me/")) {
        return new Response(
          JSON.stringify({
            id: 2,
            username: "manager_user",
            email: "mgr@example.com",
            first_name: "Ali",
            last_name: "Valiyev",
            role_display: "MANAGER",
            is_active: true,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.endsWith("/reports/overview/")) {
        return new Response(
          JSON.stringify({
            summary: {
              total_sales_revenue: "14500.00",
              total_sales_count: 18,
              total_purchases_amount: "9000.00",
              total_products: 24,
              total_warehouses: 2,
              total_suppliers: 5,
              total_stock_units: 320,
              inventory_valuation: "8400.00",
              low_stock_count: 2,
            },
            low_stock: [
              {
                id: 1,
                name: "4K Monitor",
                sku: "MON-4K",
                category_name: "Electronics",
                total_stock: 3,
                reorder_level: 10,
                deficit: 7,
              },
            ],
            top_products: [],
            monthly_sales: [{ month: "2026-11", revenue: "14500.00", orders_count: 18 }],
            warehouses: [{ warehouse_id: 1, name: "Central", code: "WH-1", total_units: 320 }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("Not Found", { status: 404 });
    });

    render(
      <AuthProvider>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText("320 units")).toBeInTheDocument();
      expect(screen.getByText("4K Monitor")).toBeInTheDocument();
    });

    expect(screen.queryByText(/users & roles/i)).not.toBeInTheDocument();
  });
});
