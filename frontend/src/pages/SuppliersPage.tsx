import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { CheckCircle2, Mail, Pencil, Phone, Plus, Trash2, XCircle } from "lucide-react";
import { inventoryApi, suppliersApi } from "../api/services";
import { Layout } from "../components/Layout";
import { Modal } from "../components/Modal";
import { useAuth } from "../context/AuthContext";
import type { Product, Purchase, Supplier, Warehouse } from "../types";

export function SuppliersPage() {
  const { hasRole } = useAuth();
  const canWrite = hasRole("ADMIN", "MANAGER");

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [activeTab, setActiveTab] = useState<"purchases" | "suppliers">("purchases");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [supModalOpen, setSupModalOpen] = useState(false);
  const [editingSup, setEditingSup] = useState<Supplier | null>(null);
  const [poModalOpen, setPoModalOpen] = useState(false);

  const [supForm, setSupForm] = useState({
    name: "",
    contact_person: "",
    email: "",
    phone: "",
    address: "",
  });

  const [poForm, setPoForm] = useState<{
    supplier: string;
    warehouse: string;
    notes: string;
    receive_immediately: boolean;
    items: Array<{ product: string; quantity: string; unit_cost: string }>;
  }>({
    supplier: "",
    warehouse: "",
    notes: "",
    receive_immediately: false,
    items: [{ product: "", quantity: "1", unit_cost: "" }],
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [supRes, poRes, prodRes, whRes] = await Promise.all([
        suppliersApi.listSuppliers(),
        suppliersApi.listPurchases(),
        inventoryApi.listProducts(),
        inventoryApi.listWarehouses(),
      ]);
      setSuppliers(supRes.results);
      setPurchases(poRes.results);
      setProducts(prodRes.results);
      setWarehouses(whRes.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load suppliers and purchases.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveSupplier = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      if (editingSup) {
        await suppliersApi.updateSupplier(editingSup.id, supForm);
        setNotice(`Updated supplier "${supForm.name}".`);
      } else {
        await suppliersApi.createSupplier(supForm);
        setNotice(`Added supplier "${supForm.name}".`);
      }
      setSupForm({ name: "", contact_person: "", email: "", phone: "", address: "" });
      setEditingSup(null);
      setSupModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save supplier.");
    }
  };

  const handleDeleteSupplier = async (s: Supplier) => {
    setError("");
    setNotice("");
    try {
      await suppliersApi.deleteSupplier(s.id);
      setNotice(`Deleted supplier "${s.name}".`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cannot delete supplier.");
    }
  };

  const openPoModal = () => {
    const firstProd = products[0];
    setPoForm({
      supplier: suppliers[0] ? String(suppliers[0].id) : "",
      warehouse: warehouses[0] ? String(warehouses[0].id) : "",
      notes: "",
      receive_immediately: false,
      items: [
        {
          product: firstProd ? String(firstProd.id) : "",
          quantity: "5",
          unit_cost: firstProd ? firstProd.cost_price : "",
        },
      ],
    });
    setPoModalOpen(true);
  };

  const estimatedOrderTotal = useMemo(() => {
    return poForm.items.reduce((sum, row) => {
      return sum + (Number(row.quantity) || 0) * (Number(row.unit_cost) || 0);
    }, 0);
  }, [poForm.items]);

  const handleCreatePurchase = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      await suppliersApi.createPurchase({
        supplier: Number(poForm.supplier),
        warehouse: Number(poForm.warehouse),
        notes: poForm.notes,
        receive_immediately: poForm.receive_immediately,
        items: poForm.items.map((row) => ({
          product: Number(row.product),
          quantity: Number(row.quantity),
          unit_cost: row.unit_cost || undefined,
        })),
      });
      setPoModalOpen(false);
      setNotice(
        poForm.receive_immediately
          ? "Purchase order created and stock received into warehouse."
          : "Purchase order created (Pending receipt).",
      );
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create purchase order.");
    }
  };

  const handleReceivePurchase = async (po: Purchase) => {
    setError("");
    setNotice("");
    try {
      await suppliersApi.receivePurchase(po.id);
      setNotice(`Received ${po.reference_number}; warehouse stock incremented.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to receive purchase.");
    }
  };

  const handleCancelPurchase = async (po: Purchase) => {
    setError("");
    setNotice("");
    try {
      await suppliersApi.cancelPurchase(po.id);
      setNotice(`Cancelled ${po.reference_number}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel purchase.");
    }
  };

  return (
    <Layout
      title="Suppliers & Procurement"
      subtitle="Manage vendor contacts, place purchase orders, and receive incoming stock"
      actions={
        canWrite ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingSup(null);
                setSupForm({ name: "", contact_person: "", email: "", phone: "", address: "" });
                setSupModalOpen(true);
              }}
              className="btn-secondary py-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Supplier
            </button>
            <button type="button" onClick={openPoModal} className="btn-primary py-2 text-xs">
              <Plus className="h-3.5 w-3.5" />
              New Purchase Order
            </button>
          </div>
        ) : undefined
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

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab("purchases")}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "purchases"
                ? "bg-navy-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Purchase Orders ({purchases.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("suppliers")}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
              activeTab === "suppliers"
                ? "bg-navy-900 text-white"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Suppliers Directory ({suppliers.length})
          </button>
        </div>

        {activeTab === "purchases" ? (
          <div className="card-surface overflow-hidden">
            {loading ? (
              <p className="p-8 text-center text-sm text-slate-500">Loading purchase orders...</p>
            ) : purchases.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-semibold text-slate-700">No purchase orders yet</p>
                <p className="mt-1 text-xs text-slate-500">
                  Create a purchase order to restock a warehouse from a supplier.
                </p>
                {canWrite && (
                  <button type="button" onClick={openPoModal} className="btn-primary mt-4">
                    <Plus className="h-4 w-4" />
                    New Purchase Order
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Reference</th>
                      <th className="px-5 py-3.5">Supplier</th>
                      <th className="px-5 py-3.5">Destination</th>
                      <th className="px-5 py-3.5">Items</th>
                      <th className="px-5 py-3.5 text-right">Total</th>
                      <th className="px-5 py-3.5">Status</th>
                      {canWrite && <th className="px-5 py-3.5 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {purchases.map((po) => (
                      <tr key={po.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-mono text-xs font-bold text-slate-900">
                          {po.reference_number}
                        </td>
                        <td className="px-5 py-3.5 font-medium text-slate-800">{po.supplier_name}</td>
                        <td className="px-5 py-3.5 text-slate-600">{po.warehouse_name}</td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">
                          {po.items.map((it) => `${it.product_sku} × ${it.quantity}`).join(", ")}
                        </td>
                        <td className="tabular-nums px-5 py-3.5 text-right font-bold text-slate-900">
                          ${po.total_amount}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              po.status === "RECEIVED"
                                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                                : po.status === "CANCELLED"
                                  ? "bg-slate-100 text-slate-600"
                                  : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                            }`}
                          >
                            {po.status}
                          </span>
                        </td>
                        {canWrite && (
                          <td className="px-5 py-3.5 text-right">
                            {po.status === "PENDING" && (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleReceivePurchase(po)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Receive
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCancelPurchase(po)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                  Cancel
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="card-surface overflow-hidden">
            {suppliers.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">No suppliers registered yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Supplier</th>
                      <th className="px-5 py-3.5">Contact Person</th>
                      <th className="px-5 py-3.5">Contact Details</th>
                      <th className="px-5 py-3.5 text-right">Orders</th>
                      {canWrite && <th className="px-5 py-3.5 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {suppliers.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900">{s.name}</div>
                          {s.address && <div className="text-xs text-slate-400">{s.address}</div>}
                        </td>
                        <td className="px-5 py-3.5 text-slate-700">{s.contact_person || "—"}</td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">
                          <div className="flex items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5 text-slate-400" />
                            <span>{s.email || "—"}</span>
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <Phone className="h-3.5 w-3.5 text-slate-400" />
                            <span>{s.phone || "—"}</span>
                          </div>
                        </td>
                        <td className="tabular-nums px-5 py-3.5 text-right font-semibold text-slate-800">
                          {s.purchase_count}
                        </td>
                        {canWrite && (
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSup(s);
                                  setSupForm({
                                    name: s.name,
                                    contact_person: s.contact_person,
                                    email: s.email,
                                    phone: s.phone,
                                    address: s.address,
                                  });
                                  setSupModalOpen(true);
                                }}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
                                aria-label={`Edit ${s.name}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSupplier(s)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                                aria-label={`Delete ${s.name}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      <Modal
        open={supModalOpen}
        title={editingSup ? "Edit Supplier" : "Add Supplier"}
        subtitle="Store vendor contact info for quick procurement."
        onClose={() => setSupModalOpen(false)}
      >
        <form onSubmit={handleSaveSupplier} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Company Name</label>
            <input
              className="input-field"
              required
              value={supForm.name}
              onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Contact Person</label>
              <input
                className="input-field"
                value={supForm.contact_person}
                onChange={(e) => setSupForm({ ...supForm, contact_person: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Phone</label>
              <input
                className="input-field"
                value={supForm.phone}
                onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Email</label>
            <input
              type="email"
              className="input-field"
              value={supForm.email}
              onChange={(e) => setSupForm({ ...supForm, email: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Address</label>
            <textarea
              rows={2}
              className="input-field"
              value={supForm.address}
              onChange={(e) => setSupForm({ ...supForm, address: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSupModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {editingSup ? "Save Changes" : "Save Supplier"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={poModalOpen}
        title="Create Purchase Order"
        subtitle="Select supplier, receiving warehouse, and ordered quantities."
        onClose={() => setPoModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreatePurchase} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Supplier</label>
              <select
                className="input-field"
                required
                value={poForm.supplier}
                onChange={(e) => setPoForm({ ...poForm, supplier: e.target.value })}
              >
                <option value="">Select supplier...</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Destination Warehouse</label>
              <select
                className="input-field"
                required
                value={poForm.warehouse}
                onChange={(e) => setPoForm({ ...poForm, warehouse: e.target.value })}
              >
                <option value="">Select warehouse...</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Order Items
              </label>
              <button
                type="button"
                onClick={() =>
                  setPoForm({
                    ...poForm,
                    items: [...poForm.items, { product: "", quantity: "1", unit_cost: "" }],
                  })
                }
                className="text-xs font-semibold text-sky-600 hover:underline"
              >
                + Add Line
              </button>
            </div>
            {poForm.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <select
                  className="input-field col-span-6"
                  required
                  value={item.product}
                  onChange={(e) => {
                    const updated = [...poForm.items];
                    const prod = products.find((p) => String(p.id) === e.target.value);
                    updated[idx] = {
                      ...updated[idx],
                      product: e.target.value,
                      unit_cost: prod ? prod.cost_price : updated[idx].unit_cost,
                    };
                    setPoForm({ ...poForm, items: updated });
                  }}
                >
                  <option value="">Product...</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  required
                  placeholder="Qty"
                  className="input-field col-span-2"
                  value={item.quantity}
                  onChange={(e) => {
                    const updated = [...poForm.items];
                    updated[idx].quantity = e.target.value;
                    setPoForm({ ...poForm, items: updated });
                  }}
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Unit Cost"
                  className="input-field col-span-3"
                  value={item.unit_cost}
                  onChange={(e) => {
                    const updated = [...poForm.items];
                    updated[idx].unit_cost = e.target.value;
                    setPoForm({ ...poForm, items: updated });
                  }}
                />
                {poForm.items.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setPoForm({
                        ...poForm,
                        items: poForm.items.filter((_, i) => i !== idx),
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

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={poForm.receive_immediately}
              onChange={(e) => setPoForm({ ...poForm, receive_immediately: e.target.checked })}
              className="rounded border-slate-300"
            />
            Receive stock into warehouse immediately upon creation
          </label>

          <div className="flex items-center justify-between rounded-xl bg-navy-900/5 px-4 py-3">
            <span className="text-sm font-medium text-slate-600">Estimated Order Total</span>
            <span className="tabular-nums text-lg font-bold text-navy-900">
              ${estimatedOrderTotal.toFixed(2)}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setPoModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Submit Purchase Order
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
