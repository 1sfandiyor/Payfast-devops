import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeftRight, CheckCircle2, MapPin, Pencil, Plus, SlidersHorizontal } from "lucide-react";
import { inventoryApi } from "../api/services";
import { Layout } from "../components/Layout";
import { Modal } from "../components/Modal";
import { useAuth } from "../context/AuthContext";
import type { Product, Stock, StockMovement, Warehouse } from "../types";

const movementBadge: Record<StockMovement["movement_type"], string> = {
  IN: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  OUT: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",
  TRANSFER: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",
  ADJUSTMENT: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
};

export function WarehousesPage() {
  const { hasRole } = useAuth();
  const canWrite = hasRole("ADMIN", "MANAGER");

  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedWh, setSelectedWh] = useState("");
  const [activeTab, setActiveTab] = useState<"balances" | "movements">("balances");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);

  const [whModalOpen, setWhModalOpen] = useState(false);
  const [editingWh, setEditingWh] = useState<Warehouse | null>(null);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);

  const [whForm, setWhForm] = useState({ name: "", code: "", location: "" });
  const [transferForm, setTransferForm] = useState({
    product: "",
    source_warehouse: "",
    target_warehouse: "",
    quantity: "1",
    notes: "",
  });
  const [adjustForm, setAdjustForm] = useState({
    product: "",
    warehouse: "",
    quantity_delta: "10",
    notes: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [whRes, stockRes, movRes, prodRes] = await Promise.all([
        inventoryApi.listWarehouses(),
        inventoryApi.listStocks({ warehouse: selectedWh || undefined }),
        inventoryApi.listMovements({ warehouse: selectedWh || undefined }),
        inventoryApi.listProducts(),
      ]);
      setWarehouses(whRes.results);
      setStocks(stockRes.results);
      setMovements(movRes.results);
      setProducts(prodRes.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load warehouse data.");
    } finally {
      setLoading(false);
    }
  }, [selectedWh]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveWarehouse = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      if (editingWh) {
        await inventoryApi.updateWarehouse(editingWh.id, whForm);
        setNotice(`Updated warehouse "${whForm.name}".`);
      } else {
        await inventoryApi.createWarehouse(whForm);
        setNotice(`Created warehouse "${whForm.name}".`);
      }
      setWhForm({ name: "", code: "", location: "" });
      setEditingWh(null);
      setWhModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save warehouse.");
    }
  };

  const handleTransfer = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      await inventoryApi.transferStock({
        product: Number(transferForm.product),
        source_warehouse: Number(transferForm.source_warehouse),
        target_warehouse: Number(transferForm.target_warehouse),
        quantity: Number(transferForm.quantity),
        notes: transferForm.notes,
      });
      setTransferModalOpen(false);
      setNotice("Stock transfer completed.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Stock transfer failed.");
    }
  };

  const handleAdjust = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      await inventoryApi.adjustStock({
        product: Number(adjustForm.product),
        warehouse: Number(adjustForm.warehouse),
        quantity_delta: Number(adjustForm.quantity_delta),
        notes: adjustForm.notes,
      });
      setAdjustModalOpen(false);
      setNotice("Manual stock adjustment recorded.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Stock adjustment failed.");
    }
  };

  return (
    <Layout
      title="Warehouses & Stock Flow"
      subtitle="Monitor storage locations, transfer stock between hubs, and review movement history"
      actions={
        canWrite ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setAdjustForm({
                  product: products[0] ? String(products[0].id) : "",
                  warehouse: warehouses[0] ? String(warehouses[0].id) : "",
                  quantity_delta: "10",
                  notes: "",
                });
                setAdjustModalOpen(true);
              }}
              className="btn-secondary py-2 text-xs"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Adjust Stock
            </button>
            <button
              type="button"
              onClick={() => {
                setTransferForm({
                  product: products[0] ? String(products[0].id) : "",
                  source_warehouse: warehouses[0] ? String(warehouses[0].id) : "",
                  target_warehouse: warehouses[1] ? String(warehouses[1].id) : "",
                  quantity: "1",
                  notes: "",
                });
                setTransferModalOpen(true);
              }}
              className="btn-secondary py-2 text-xs"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Transfer Stock
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingWh(null);
                setWhForm({ name: "", code: "", location: "" });
                setWhModalOpen(true);
              }}
              className="btn-primary py-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Warehouse
            </button>
          </div>
        ) : undefined
      }
    >
      <div className="space-y-6">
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

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {warehouses.map((wh) => {
            const activeSelected = selectedWh === String(wh.id);
            return (
              <div
                key={wh.id}
                onClick={() => setSelectedWh(activeSelected ? "" : String(wh.id))}
                className={`card-surface cursor-pointer p-5 transition ${
                  activeSelected
                    ? "border-sky-400 ring-2 ring-sky-500/20"
                    : "hover:border-slate-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="rounded-lg bg-navy-900/5 px-2.5 py-1 font-mono text-xs font-bold text-navy-900">
                    {wh.code}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      {wh.total_units.toLocaleString()} units
                    </span>
                    {canWrite && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingWh(wh);
                          setWhForm({ name: wh.name, code: wh.code, location: wh.location });
                          setWhModalOpen(true);
                        }}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-navy-900"
                        aria-label={`Edit ${wh.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <h3 className="mt-3 text-base font-bold text-slate-900">{wh.name}</h3>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  <span>{wh.location || "No address specified"}</span>
                </p>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setActiveTab("balances")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                activeTab === "balances"
                  ? "bg-navy-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Stock Balances ({stocks.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("movements")}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
                activeTab === "movements"
                  ? "bg-navy-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Movement Audit Log ({movements.length})
            </button>
          </div>

          <select
            value={selectedWh}
            onChange={(e) => setSelectedWh(e.target.value)}
            className="input-field w-auto min-w-[220px]"
          >
            <option value="">Filter: All Warehouses</option>
            {warehouses.map((wh) => (
              <option key={wh.id} value={wh.id}>
                {wh.name} ({wh.code})
              </option>
            ))}
          </select>
        </div>

        {activeTab === "balances" ? (
          <div className="card-surface overflow-hidden">
            {loading ? (
              <p className="p-8 text-center text-sm text-slate-500">Loading stock balances...</p>
            ) : stocks.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">No stock entries recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Product</th>
                      <th className="px-5 py-3.5">SKU</th>
                      <th className="px-5 py-3.5">Warehouse</th>
                      <th className="px-5 py-3.5 text-right">On Hand</th>
                      <th className="px-5 py-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stocks.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-semibold text-slate-900">{s.product_name}</td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-500">{s.product_sku}</td>
                        <td className="px-5 py-3.5 text-slate-700">
                          {s.warehouse_name} <span className="text-xs text-slate-400">({s.warehouse_code})</span>
                        </td>
                        <td className="tabular-nums px-5 py-3.5 text-right font-bold text-slate-900">
                          {s.quantity}
                        </td>
                        <td className="px-5 py-3.5">
                          {s.is_low_stock ? (
                            <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
                              Low (≤ {s.reorder_level})
                            </span>
                          ) : (
                            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
                              Available
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="card-surface overflow-hidden">
            {movements.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">No stock movements recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5">Type</th>
                      <th className="px-5 py-3.5">Product</th>
                      <th className="px-5 py-3.5">Route / Warehouse</th>
                      <th className="px-5 py-3.5">Notes</th>
                      <th className="px-5 py-3.5">By</th>
                      <th className="px-5 py-3.5 text-right">Quantity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {movements.map((m) => (
                      <tr key={m.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${movementBadge[m.movement_type]}`}
                          >
                            {m.movement_type}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="font-semibold text-slate-900">{m.product_name}</div>
                          <div className="font-mono text-xs text-slate-400">{m.product_sku}</div>
                        </td>
                        <td className="px-5 py-3.5 text-slate-700">
                          {m.warehouse_name}
                          {m.target_warehouse_name ? ` → ${m.target_warehouse_name}` : ""}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500">{m.notes || "—"}</td>
                        <td className="px-5 py-3.5 text-xs font-medium text-slate-600">
                          {m.performed_by_username}
                        </td>
                        <td className="tabular-nums px-5 py-3.5 text-right font-bold text-slate-900">
                          {m.quantity_change > 0 && m.movement_type !== "TRANSFER"
                            ? `+${m.quantity_change}`
                            : m.quantity_change}
                        </td>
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
        open={whModalOpen}
        title={editingWh ? "Edit Warehouse" : "Add Warehouse"}
        subtitle="Define a storage facility or retail stock hub."
        onClose={() => setWhModalOpen(false)}
      >
        <form onSubmit={handleSaveWarehouse} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Warehouse Name</label>
            <input
              className="input-field"
              required
              placeholder="e.g. Central Distribution Hub"
              value={whForm.name}
              onChange={(e) => setWhForm({ ...whForm, name: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Code</label>
            <input
              className="input-field"
              required
              placeholder="e.g. WH-MAIN"
              value={whForm.code}
              onChange={(e) => setWhForm({ ...whForm, code: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Location</label>
            <input
              className="input-field"
              placeholder="City, street, or hub label"
              value={whForm.location}
              onChange={(e) => setWhForm({ ...whForm, location: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setWhModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {editingWh ? "Save Changes" : "Create Warehouse"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={transferModalOpen}
        title="Transfer Stock Between Warehouses"
        subtitle="Atomically moves stock from source to target warehouse with audit logging."
        onClose={() => setTransferModalOpen(false)}
      >
        <form onSubmit={handleTransfer} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Product</label>
            <select
              className="input-field"
              required
              value={transferForm.product}
              onChange={(e) => setTransferForm({ ...transferForm, product: e.target.value })}
            >
              <option value="">Select product...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">From Warehouse</label>
              <select
                className="input-field"
                required
                value={transferForm.source_warehouse}
                onChange={(e) => setTransferForm({ ...transferForm, source_warehouse: e.target.value })}
              >
                <option value="">Select...</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">To Warehouse</label>
              <select
                className="input-field"
                required
                value={transferForm.target_warehouse}
                onChange={(e) => setTransferForm({ ...transferForm, target_warehouse: e.target.value })}
              >
                <option value="">Select...</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Quantity</label>
            <input
              type="number"
              min="1"
              required
              className="input-field"
              value={transferForm.quantity}
              onChange={(e) => setTransferForm({ ...transferForm, quantity: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Notes</label>
            <input
              className="input-field"
              placeholder="Optional reason or dispatch reference"
              value={transferForm.notes}
              onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTransferModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Execute Transfer
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={adjustModalOpen}
        title="Manual Stock Adjustment"
        subtitle="Use positive numbers to add stock or negative numbers to write off damaged items."
        onClose={() => setAdjustModalOpen(false)}
      >
        <form onSubmit={handleAdjust} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Product</label>
            <select
              className="input-field"
              required
              value={adjustForm.product}
              onChange={(e) => setAdjustForm({ ...adjustForm, product: e.target.value })}
            >
              <option value="">Select product...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.sku})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Warehouse</label>
            <select
              className="input-field"
              required
              value={adjustForm.warehouse}
              onChange={(e) => setAdjustForm({ ...adjustForm, warehouse: e.target.value })}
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
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Quantity Change (+/-)
            </label>
            <input
              type="number"
              required
              className="input-field"
              value={adjustForm.quantity_delta}
              onChange={(e) => setAdjustForm({ ...adjustForm, quantity_delta: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Reason / Notes</label>
            <input
              className="input-field"
              placeholder="e.g. Cycle count reconciliation"
              value={adjustForm.notes}
              onChange={(e) => setAdjustForm({ ...adjustForm, notes: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAdjustModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Apply Adjustment
            </button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
}
