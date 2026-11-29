import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { tokenStorage } from "../api/client";
import { AuthProvider } from "../context/AuthContext";
import { SalesPage } from "../pages/SalesPage";

describe("SalesPage", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it("calculates line-item total and submits a new sale to the API", async () => {
    tokenStorage.setTokens("fake-access", "fake-refresh");

    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.endsWith("/auth/me/")) {
        return new Response(
          JSON.stringify({
            id: 3,
            username: "cashier",
            email: "cashier@example.com",
            first_name: "",
            last_name: "",
            role_display: "EMPLOYEE",
            is_active: true,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/sales/") && (!init?.method || init.method === "GET")) {
        return new Response(JSON.stringify({ count: 0, next: null, previous: null, results: [] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/products/")) {
        return new Response(
          JSON.stringify({
            count: 1,
            next: null,
            previous: null,
            results: [
              {
                id: 10,
                category: 1,
                category_name: "Electronics",
                name: "USB Hub",
                sku: "USB-10",
                barcode: null,
                description: "",
                cost_price: "12.00",
                selling_price: "25.00",
                reorder_level: 5,
                is_active: true,
                total_stock: 40,
                is_low_stock: false,
                created_at: "",
                updated_at: "",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("/warehouses/")) {
        return new Response(
          JSON.stringify({
            count: 1,
            next: null,
            previous: null,
            results: [{ id: 1, name: "Main Store", code: "WH-1", location: "", is_active: true, total_units: 40 }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.endsWith("/sales/") && init?.method === "POST") {
        return new Response(
          JSON.stringify({
            id: 99,
            invoice_number: "INV-20261129-ABC123",
            warehouse: 1,
            warehouse_name: "Main Store",
            customer_name: "Walk-in Customer",
            status: "COMPLETED",
            total_amount: "75.00",
            notes: "",
            sold_by_username: "cashier",
            sold_at: "2026-11-29T10:00:00Z",
            items: [],
          }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("Not Found", { status: 404 });
    });

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter>
          <SalesPage />
        </MemoryRouter>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /new sale/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /new sale/i }));
    const qtyInput = screen.getByLabelText(/line item quantity 1/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, "3");

    expect(screen.getByTestId("sale-estimated-total")).toHaveTextContent("$75.00");

    await user.click(screen.getByRole("button", { name: /complete sale/i }));

    await waitFor(() => {
      const postCalls = fetchMock.mock.calls.filter(
        ([req, init]) =>
          (typeof req === "string" ? req : req instanceof URL ? req.toString() : req.url).endsWith("/sales/") &&
          init?.method === "POST",
      );
      expect(postCalls).toHaveLength(1);
    });
  });
});
