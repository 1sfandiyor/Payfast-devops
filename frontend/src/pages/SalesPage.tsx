import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Eye, Plus, Search, XCircle } from "lucide-react";
import { inventoryApi, salesApi } from "../api/services";
import { Layout } from "../components/Layout";
import { Modal } from "../components/Modal";
import { useAuth } from "../context/AuthContext";
import type { Product, Sale, Warehouse } from "../types";

export function SalesPage() {
  const { hasRole } = useAuth();
  const canCancel = hasRole("ADMIN", "MANAGER");

  const [sales, setSales] = useState<Sale[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [saleForm, setSaleForm] = useState<{
    warehouse: string;
    customer_name: string;
    notes: string;
    items: Array<{ product: string; quantity: string; unit_price: string }>;
  }>({
    warehouse: "",
    customer_name: "Walk-in Customer",
    notes: "",
    items: [{ product: "", quantity: "1", unit_price: "0.00" }],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [salesRes, prodRes, whRes] = await Promise.all([
        salesApi.listSales({
          search: search.trim() || undefined,
          status: statusFilter || undefined,
        }),
        inventoryApi.listProducts(),
        inventoryApi.listWarehouses(),
      ]);
      setSales(salesRes.results);
      setProducts(prodRes.results);
      setWarehouses(whRes.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sales.");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openSaleModal = () => {
    const firstProd = products[0];
    setSaleForm({
      warehouse: warehouses[0] ? String(warehouses[0].id) : "",
      customer_name: "Walk-in Customer",
      notes: "",
      items: [
        {
          product: firstProd ? String(firstProd.id) : "",
          quantity: "1",
          unit_price: firstProd ? firstProd.selling_price : "0.00",
        },
      ],
    });
    setSaleModalOpen(true);
  };

  const estimatedTotal = useMemo(() => {
    return saleForm.items.reduce((sum, item) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unit_price) || 0;
      return sum + qty * price;
    }, 0);
  }, [saleForm.items]);

  const handleCreateSale = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await salesApi.createSale({
        warehouse: Number(saleForm.warehouse),
        customer_name: saleForm.customer_name.trim() || "Walk-in Customer",
        notes: saleForm.notes.trim(),
        items: saleForm.items.map((it) => ({
          product: Number(it.product),
          quantity: Number(it.quantity),
          unit_price: it.unit_price || undefined,
        })),
      });
      setSaleModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete sale.");
    }
  };

  const handleCancelSale = async (id: number) => {
    setError("");
    try {
      await salesApi.cancelSale(id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel sale.");
    }
  };

  return (
    <Layout title="Sales & Transactions">
      <div className="space-y-5">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="card-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search invoice # or customer..."
                className="input-field pl-9"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field w-auto min-w-[160px]"
            >
              <option value="">All Statuses</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <button type="button" onClick={openSaleModal} className="btn-primary">
            <Plus className="h-4 w-4" />
            New Sale
          </button>
        </div>

        <div className="card-surface overflow-hidden">
          {loading ? (
            <p className="p-6 text-center text-sm text-slate-500">Loading sales transactions...</p>
          ) : sales.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-400">No sales transactions recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Warehouse</th>
                    <th className="px-4 py-3">Items</th>
                    <th className="px-4 py-3">Sold By</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sales.map((sale) => (
                    <tr key={sale.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">{sale.invoice_number}</td>
                      <td className="px-4 py-3 text-slate-700">{sale.customer_name}</td>
                      <td className="px-4 py-3 text-slate-600">{sale.warehouse_name}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {sale.items.map((it) => `${it.product_name} × ${it.quantity}`).join(", ")}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{sale.sold_by_username}</td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        ${sale.total_amount}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            sale.status === "COMPLETED"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {sale.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedSale(sale)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Details
                          </button>
                          {canCancel && sale.status === "COMPLETED" && (
                            <button
                              type="button"
                              onClick={() => handleCancelSale(sale.id)}
                              className="inline-flex items-center gap-1 rounded border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={saleModalOpen}
        title="Create New Sale"
        onClose={() => setSaleModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreateSale} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Warehouse</label>
              <select
                aria-label="Warehouse"
                className="input-field"
                required
                value={saleForm.warehouse}
                onChange={(e) => setSaleForm({ ...saleForm, warehouse: e.target.value })}
              >
                <option value="">Select warehouse...</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Customer Name</label>
              <input
                aria-label="Customer Name"
                className="input-field"
                value={saleForm.customer_name}
                onChange={(e) => setSaleForm({ ...saleForm, customer_name: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase text-slate-600">Line Items</label>
              <button
                type="button"
                onClick={() =>
                  setSaleForm({
                    ...saleForm,
                    items: [...saleForm.items, { product: "", quantity: "1", unit_price: "0.00" }],
                  })
                }
                className="text-xs font-semibold text-sky-700 hover:underline"
              >
                + Add Product
              </button>
            </div>

            {saleForm.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <select
                  aria-label={`Line item product ${idx + 1}`}
                  className="input-field col-span-6"
                  required
                  value={item.product}
                  onChange={(e) => {
                    const updated = [...saleForm.items];
                    const prod = products.find((p) => String(p.id) === e.target.value);
                    updated[idx] = {
                      ...updated[idx],
                      product: e.target.value,
                      unit_price: prod ? prod.selling_price : updated[idx].unit_price,
                    };
                    setSaleForm({ ...saleForm, items: updated });
                  }}
                >
                  <option value="">Select product...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku}) — Stock: {p.total_stock}
                    </option>
                  ))}
                </select>
                <input
                  aria-label={`Line item quantity ${idx + 1}`}
                  type="number"
                  min="1"
                  required
                  className="input-field col-span-2"
                  value={item.quantity}
                  onChange={(e) => {
                    const updated = [...saleForm.items];
                    updated[idx].quantity = e.target.value;
                    setSaleForm({ ...saleForm, items: updated });
                  }}
                />
                <input
                  aria-label={`Line item price ${idx + 1}`}
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  className="input-field col-span-3"
                  value={item.unit_price}
                  onChange={(e) => {
                    const updated = [...saleForm.items];
                    updated[idx].unit_price = e.target.value;
                    setSaleForm({ ...saleForm, items: updated });
                  }}
                />
                {saleForm.items.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setSaleForm({
                        ...saleForm,
                        items: saleForm.items.filter((_, i) => i !== idx),
                      })
                    }
                    className="col-span-1 text-xs text-rose-600 hover:underline"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3">
            <span className="text-sm font-medium text-slate-600">Calculated Total</span>
            <span className="text-lg font-bold text-navy-900" data-testid="sale-estimated-total">
              ${estimatedTotal.toFixed(2)}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setSaleModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Complete Sale
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(selectedSale)}
        title={selectedSale ? `Invoice ${selectedSale.invoice_number}` : "Invoice Details"}
        onClose={() => setSelectedSale(null)}
        maxWidth="max-w-xl"
      >
        {selectedSale && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 text-xs">
              <div>
                <p className="text-slate-500">Customer</p>
                <p className="font-semibold text-slate-900">{selectedSale.customer_name}</p>
              </div>
              <div>
                <p className="text-slate-500">Warehouse</p>
                <p className="font-semibold text-slate-900">{selectedSale.warehouse_name}</p>
              </div>
              <div>
                <p className="text-slate-500">Sold By</p>
                <p className="font-semibold text-slate-900">{selectedSale.sold_by_username}</p>
              </div>
              <div>
                <p className="text-slate-500">Status</p>
                <p className="font-semibold text-slate-900">{selectedSale.status}</p>
              </div>
            </div>

            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2">Product</th>
                  <th className="py-2 text-right">Qty</th>
                  <th className="py-2 text-right">Unit Price</th>
                  <th className="py-2 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selectedSale.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2 font-medium text-slate-900">
                      {item.product_name}{" "}
                      <span className="text-xs text-slate-400">({item.product_sku})</span>
                    </td>
                    <td className="py-2 text-right">{item.quantity}</td>
                    <td className="py-2 text-right">${item.unit_price}</td>
                    <td className="py-2 text-right font-semibold">${item.line_total}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex items-center justify-between border-t border-slate-200 pt-3">
              <span className="font-medium text-slate-600">Grand Total</span>
              <span className="text-lg font-bold text-navy-900">${selectedSale.total_amount}</span>
            </div>
          </div>
        )}
      </Modal>
    </Layout>
  );
}
