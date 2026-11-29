import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { CheckCircle2, Eye, Plus, Search, XCircle } from "lucide-react";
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
  const [notice, setNotice] = useState("");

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
    setNotice("");
    try {
      const created = await salesApi.createSale({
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
      setNotice(`Completed sale ${created.invoice_number} ($${created.total_amount}). Stock deducted automatically.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete sale.");
    }
  };

  const handleCancelSale = async (sale: Sale) => {
    setError("");
    setNotice("");
    try {
      await salesApi.cancelSale(sale.id);
      setNotice(`Cancelled sale ${sale.invoice_number} and restored stock.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel sale.");
    }
  };

  return (
    <Layout
      title="Sales & Transactions"
      subtitle="Create invoices with automatic stock deduction and review transaction history"
      actions={
        <button type="button" onClick={openSaleModal} className="btn-primary py-2 text-xs">
          <Plus className="h-3.5 w-3.5" />
          New Sale
        </button>
      }
    >
      <div className="space-y-5">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <div className="card-surface flex flex-wrap items-center gap-3 p-4">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by invoice # or customer name..."
              className="input-field pl-10"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field w-auto min-w-[170px]"
          >
            <option value="">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        <div className="card-surface overflow-hidden">
          {loading ? (
            <p className="p-8 text-center text-sm text-slate-500">Loading sales transactions...</p>
          ) : sales.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-semibold text-slate-700">No sales transactions recorded yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Click &ldquo;New Sale&rdquo; to create your first invoice and update stock.
              </p>
              <button type="button" onClick={openSaleModal} className="btn-primary mt-4">
                <Plus className="h-4 w-4" />
                Create First Sale
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Invoice</th>
                    <th className="px-5 py-3.5">Customer</th>
                    <th className="px-5 py-3.5">Warehouse</th>
                    <th className="px-5 py-3.5">Items</th>
                    <th className="px-5 py-3.5">Sold By</th>
                    <th className="px-5 py-3.5 text-right">Total</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sales.map((sale) => (
                    <tr key={sale.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-mono text-xs font-bold text-slate-900">
                        {sale.invoice_number}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-slate-800">{sale.customer_name}</td>
                      <td className="px-5 py-3.5 text-slate-600">{sale.warehouse_name}</td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {sale.items.map((it) => `${it.product_name} × ${it.quantity}`).join(", ")}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-medium text-slate-600">
                        {sale.sold_by_username}
                      </td>
                      <td className="tabular-nums px-5 py-3.5 text-right font-bold text-slate-900">
                        ${sale.total_amount}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            sale.status === "COMPLETED"
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {sale.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedSale(sale)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Details
                          </button>
                          {canCancel && sale.status === "COMPLETED" && (
                            <button
                              type="button"
                              onClick={() => handleCancelSale(sale)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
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
        subtitle="Stock is checked and deducted atomically when the sale is completed."
        onClose={() => setSaleModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreateSale} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Warehouse</label>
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
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Customer Name</label>
              <input
                aria-label="Customer Name"
                className="input-field"
                value={saleForm.customer_name}
                onChange={(e) => setSaleForm({ ...saleForm, customer_name: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Line Items
              </label>
              <button
                type="button"
                onClick={() =>
                  setSaleForm({
                    ...saleForm,
                    items: [...saleForm.items, { product: "", quantity: "1", unit_price: "0.00" }],
                  })
                }
                className="text-xs font-semibold text-sky-600 hover:underline"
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
                    className="col-span-1 text-sm font-bold text-rose-600 hover:text-rose-700"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between rounded-xl bg-navy-900/5 px-4 py-3.5">
            <span className="text-sm font-semibold text-slate-600">Calculated Total</span>
            <span className="tabular-nums text-xl font-bold text-navy-900" data-testid="sale-estimated-total">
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
        subtitle="Full line-item breakdown and warehouse dispatch summary."
        onClose={() => setSelectedSale(null)}
        maxWidth="max-w-xl"
      >
        {selectedSale && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-xs">
              <div>
                <p className="text-slate-500">Customer</p>
                <p className="mt-0.5 font-semibold text-slate-900">{selectedSale.customer_name}</p>
              </div>
              <div>
                <p className="text-slate-500">Warehouse</p>
                <p className="mt-0.5 font-semibold text-slate-900">{selectedSale.warehouse_name}</p>
              </div>
              <div>
                <p className="text-slate-500">Sold By</p>
                <p className="mt-0.5 font-semibold text-slate-900">{selectedSale.sold_by_username}</p>
              </div>
              <div>
                <p className="text-slate-500">Status</p>
                <p className="mt-0.5 font-semibold text-slate-900">{selectedSale.status}</p>
              </div>
            </div>

            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2.5">Product</th>
                  <th className="py-2.5 text-right">Qty</th>
                  <th className="py-2.5 text-right">Unit Price</th>
                  <th className="py-2.5 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {selectedSale.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 font-semibold text-slate-900">
                      {item.product_name}{" "}
                      <span className="font-mono text-xs font-normal text-slate-400">
                        ({item.product_sku})
                      </span>
                    </td>
                    <td className="tabular-nums py-2.5 text-right">{item.quantity}</td>
                    <td className="tabular-nums py-2.5 text-right">${item.unit_price}</td>
                    <td className="tabular-nums py-2.5 text-right font-semibold">${item.line_total}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex items-center justify-between border-t border-slate-200 pt-3">
              <span className="font-semibold text-slate-600">Grand Total</span>
              <span className="tabular-nums text-xl font-bold text-navy-900">${selectedSale.total_amount}</span>
            </div>
          </div>
        )}
      </Modal>
    </Layout>
  );
}
