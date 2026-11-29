import { useCallback, useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Pencil, Plus, Trash2, XCircle } from "lucide-react";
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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
    try {
      if (editingSup) {
        await suppliersApi.updateSupplier(editingSup.id, supForm);
      } else {
        await suppliersApi.createSupplier(supForm);
      }
      setSupForm({ name: "", contact_person: "", email: "", phone: "", address: "" });
      setEditingSup(null);
      setSupModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save supplier.");
    }
  };

  const handleDeleteSupplier = async (id: number) => {
    setError("");
    try {
      await suppliersApi.deleteSupplier(id);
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

  const handleCreatePurchase = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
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
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create purchase order.");
    }
  };

  const handleReceivePurchase = async (id: number) => {
    setError("");
    try {
      await suppliersApi.receivePurchase(id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to receive purchase.");
    }
  };

  const handleCancelPurchase = async (id: number) => {
    setError("");
    try {
      await suppliersApi.cancelPurchase(id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel purchase.");
    }
  };

  return (
    <Layout title="Suppliers & Purchase Orders">
      <div className="space-y-6">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">
            Manage vendor profiles and receive incoming inventory shipments.
          </p>
          {canWrite && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingSup(null);
                  setSupForm({ name: "", contact_person: "", email: "", phone: "", address: "" });
                  setSupModalOpen(true);
                }}
                className="btn-secondary"
              >
                <Plus className="h-4 w-4" />
                Add Supplier
              </button>
              <button type="button" onClick={openPoModal} className="btn-primary">
                <Plus className="h-4 w-4" />
                New Purchase Order
              </button>
            </div>
          )}
        </div>

        <div className="card-surface overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Suppliers Directory</h2>
          </div>
          {loading ? (
            <p className="p-6 text-center text-sm text-slate-500">Loading suppliers...</p>
          ) : suppliers.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-400">No suppliers registered yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Supplier</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3 text-right">Orders</th>
                    {canWrite && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {suppliers.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">{s.name}</td>
                      <td className="px-4 py-3 text-slate-600">{s.contact_person || "—"}</td>
                      <td className="px-4 py-3 text-slate-600">{s.email || "—"}</td>
                      <td className="px-4 py-3 text-slate-600">{s.phone || "—"}</td>
                      <td className="px-4 py-3 text-right font-medium text-slate-800">{s.purchase_count}</td>
                      {canWrite && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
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
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
                              aria-label={`Edit ${s.name}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteSupplier(s.id)}
                              className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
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

        <div className="card-surface overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">Purchase Records</h2>
          </div>
          {purchases.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-400">No purchase orders created yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Reference</th>
                    <th className="px-4 py-3">Supplier</th>
                    <th className="px-4 py-3">Warehouse</th>
                    <th className="px-4 py-3">Items</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Status</th>
                    {canWrite && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {purchases.map((po) => (
                    <tr key={po.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">{po.reference_number}</td>
                      <td className="px-4 py-3 text-slate-700">{po.supplier_name}</td>
                      <td className="px-4 py-3 text-slate-600">{po.warehouse_name}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {po.items.map((it) => `${it.product_sku} × ${it.quantity}`).join(", ")}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">
                        ${po.total_amount}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            po.status === "RECEIVED"
                              ? "bg-emerald-100 text-emerald-700"
                              : po.status === "CANCELLED"
                                ? "bg-slate-200 text-slate-600"
                                : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {po.status}
                        </span>
                      </td>
                      {canWrite && (
                        <td className="px-4 py-3 text-right">
                          {po.status === "PENDING" && (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleReceivePurchase(po.id)}
                                className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Receive
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCancelPurchase(po.id)}
                                className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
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
      </div>

      <Modal
        open={supModalOpen}
        title={editingSup ? "Edit Supplier" : "Add Supplier"}
        onClose={() => setSupModalOpen(false)}
      >
        <form onSubmit={handleSaveSupplier} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Company Name</label>
            <input
              className="input-field"
              required
              value={supForm.name}
              onChange={(e) => setSupForm({ ...supForm, name: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Contact Person</label>
              <input
                className="input-field"
                value={supForm.contact_person}
                onChange={(e) => setSupForm({ ...supForm, contact_person: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Phone</label>
              <input
                className="input-field"
                value={supForm.phone}
                onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Email</label>
            <input
              type="email"
              className="input-field"
              value={supForm.email}
              onChange={(e) => setSupForm({ ...supForm, email: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Address</label>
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
              Save Supplier
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={poModalOpen}
        title="Create Purchase Order"
        onClose={() => setPoModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleCreatePurchase} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Supplier</label>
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
              <label className="mb-1 block text-xs font-semibold text-slate-600">Destination Warehouse</label>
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

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase text-slate-600">Order Items</label>
              <button
                type="button"
                onClick={() =>
                  setPoForm({
                    ...poForm,
                    items: [...poForm.items, { product: "", quantity: "1", unit_cost: "" }],
                  })
                }
                className="text-xs font-semibold text-sky-700 hover:underline"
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
                    className="col-span-1 text-xs text-rose-600 hover:underline"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={poForm.receive_immediately}
              onChange={(e) => setPoForm({ ...poForm, receive_immediately: e.target.checked })}
              className="rounded border-slate-300"
            />
            Receive stock immediately upon creation
          </label>

          <div className="flex justify-end gap-2 pt-2">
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
