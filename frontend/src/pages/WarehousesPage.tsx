import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeftRight, Pencil, Plus, SlidersHorizontal } from "lucide-react";
import { inventoryApi } from "../api/services";
import { Layout } from "../components/Layout";
import { Modal } from "../components/Modal";
import { useAuth } from "../context/AuthContext";
import type { Product, Stock, StockMovement, Warehouse } from "../types";

export function WarehousesPage() {
  const { hasRole } = useAuth();
  const canWrite = hasRole("ADMIN", "MANAGER");

  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedWh, setSelectedWh] = useState("");
  const [error, setError] = useState("");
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
    try {
      if (editingWh) {
        await inventoryApi.updateWarehouse(editingWh.id, whForm);
      } else {
        await inventoryApi.createWarehouse(whForm);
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
    try {
      await inventoryApi.transferStock({
        product: Number(transferForm.product),
        source_warehouse: Number(transferForm.source_warehouse),
        target_warehouse: Number(transferForm.target_warehouse),
        quantity: Number(transferForm.quantity),
        notes: transferForm.notes,
      });
      setTransferModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Stock transfer failed.");
    }
  };

  const handleAdjust = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await inventoryApi.adjustStock({
        product: Number(adjustForm.product),
        warehouse: Number(adjustForm.warehouse),
        quantity_delta: Number(adjustForm.quantity_delta),
        notes: adjustForm.notes,
      });
      setAdjustModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Stock adjustment failed.");
    }
  };

  return (
    <Layout title="Warehouses & Stock Movements">
      <div className="space-y-6">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <select
            value={selectedWh}
            onChange={(e) => setSelectedWh(e.target.value)}
            className="input-field w-auto min-w-[220px]"
          >
            <option value="">All Warehouses</option>
            {warehouses.map((wh) => (
              <option key={wh.id} value={wh.id}>
                {wh.name} ({wh.code})
              </option>
            ))}
          </select>

          {canWrite && (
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
                className="btn-secondary"
              >
                <SlidersHorizontal className="h-4 w-4" />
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
                className="btn-secondary"
              >
                <ArrowLeftRight className="h-4 w-4" />
                Transfer Stock
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingWh(null);
                  setWhForm({ name: "", code: "", location: "" });
                  setWhModalOpen(true);
                }}
                className="btn-primary"
              >
                <Plus className="h-4 w-4" />
                Add Warehouse
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {warehouses.map((wh) => (
            <div key={wh.id} className="card-surface p-4">
              <div className="flex items-center justify-between">
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                  {wh.code}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-emerald-600">
                    {wh.total_units.toLocaleString()} units
                  </span>
                  {canWrite && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingWh(wh);
                        setWhForm({ name: wh.name, code: wh.code, location: wh.location });
                        setWhModalOpen(true);
                      }}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-navy-900"
                      aria-label={`Edit ${wh.name}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <h3 className="mt-2 font-semibold text-slate-900">{wh.name}</h3>
              <p className="text-xs text-slate-500">{wh.location || "No address specified"}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <div className="card-surface overflow-hidden">
            <div className="border-b border-slate-200 px-4 py-3">
              <h2 className="text-sm font-semibold text-slate-900">Warehouse Stock Balances</h2>
            </div>
            {loading ? (
              <p className="p-6 text-center text-sm text-slate-500">Loading stock...</p>
            ) : stocks.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-400">No stock entries recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Product</th>
                      <th className="px-4 py-2.5">Warehouse</th>
                      <th className="px-4 py-2.5 text-right">Quantity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stocks.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-900">{s.product_name}</div>
                          <div className="text-xs text-slate-400">{s.product_sku}</div>
                        </td>
                        <td className="px-4 py-2.5 text-slate-600">
                          {s.warehouse_name} ({s.warehouse_code})
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                          {s.quantity}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="card-surface overflow-hidden">
            <div className="border-b border-slate-200 px-4 py-3">
              <h2 className="text-sm font-semibold text-slate-900">Stock Movement History</h2>
            </div>
            {movements.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-400">No movements recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Type</th>
                      <th className="px-4 py-2.5">Product</th>
                      <th className="px-4 py-2.5">Warehouse</th>
                      <th className="px-4 py-2.5 text-right">Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {movements.slice(0, 15).map((m) => (
                      <tr key={m.id}>
                        <td className="px-4 py-2.5">
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                            {m.movement_type}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-slate-800">{m.product_sku}</td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">
                          {m.warehouse_name}
                          {m.target_warehouse_name ? ` → ${m.target_warehouse_name}` : ""}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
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
        </div>
      </div>

      <Modal
        open={whModalOpen}
        title={editingWh ? "Edit Warehouse" : "Add Warehouse"}
        onClose={() => setWhModalOpen(false)}
      >
        <form onSubmit={handleSaveWarehouse} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Warehouse Name</label>
            <input
              className="input-field"
              required
              value={whForm.name}
              onChange={(e) => setWhForm({ ...whForm, name: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Code</label>
            <input
              className="input-field"
              required
              placeholder="e.g. WH-CENTRAL"
              value={whForm.code}
              onChange={(e) => setWhForm({ ...whForm, code: e.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Location</label>
            <input
              className="input-field"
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

      <Modal open={transferModalOpen} title="Transfer Stock" onClose={() => setTransferModalOpen(false)}>
        <form onSubmit={handleTransfer} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Product</label>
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
              <label className="mb-1 block text-xs font-semibold text-slate-600">From Warehouse</label>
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
              <label className="mb-1 block text-xs font-semibold text-slate-600">To Warehouse</label>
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
            <label className="mb-1 block text-xs font-semibold text-slate-600">Quantity</label>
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
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
            <input
              className="input-field"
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

      <Modal open={adjustModalOpen} title="Manual Stock Adjustment" onClose={() => setAdjustModalOpen(false)}>
        <form onSubmit={handleAdjust} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Product</label>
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
            <label className="mb-1 block text-xs font-semibold text-slate-600">Warehouse</label>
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
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Quantity Delta (positive or negative)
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
            <label className="mb-1 block text-xs font-semibold text-slate-600">Notes</label>
            <input
              className="input-field"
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
