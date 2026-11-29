import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertTriangle, CheckCircle2, FolderKanban, Package, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { inventoryApi } from "../api/services";
import { Layout } from "../components/Layout";
import { Modal } from "../components/Modal";
import { useAuth } from "../context/AuthContext";
import type { Category, Product } from "../types";

export function ProductsPage() {
  const { hasRole } = useAuth();
  const canWrite = hasRole("ADMIN", "MANAGER");

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  const [form, setForm] = useState({
    name: "",
    sku: "",
    barcode: "",
    category: "",
    cost_price: "0.00",
    selling_price: "0.00",
    reorder_level: "10",
    description: "",
  });
  const [newCategory, setNewCategory] = useState({ name: "", description: "" });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [prodRes, catRes] = await Promise.all([
        inventoryApi.listProducts({
          search: search.trim() || undefined,
          category: categoryFilter || undefined,
          low_stock: lowStockOnly ? "true" : undefined,
        }),
        inventoryApi.listCategories(),
      ]);
      setProducts(prodRes.results);
      setCategories(catRes.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load inventory.");
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, lowStockOnly]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      name: "",
      sku: "",
      barcode: "",
      category: categories[0] ? String(categories[0].id) : "",
      cost_price: "0.00",
      selling_price: "0.00",
      reorder_level: "10",
      description: "",
    });
    setProductModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name,
      sku: p.sku,
      barcode: p.barcode || "",
      category: String(p.category),
      cost_price: p.cost_price,
      selling_price: p.selling_price,
      reorder_level: String(p.reorder_level),
      description: p.description,
    });
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      const payload = {
        name: form.name.trim(),
        sku: form.sku.trim(),
        barcode: form.barcode.trim() || null,
        category: Number(form.category),
        cost_price: form.cost_price,
        selling_price: form.selling_price,
        reorder_level: Number(form.reorder_level),
        description: form.description.trim(),
      };
      if (editing) {
        await inventoryApi.updateProduct(editing.id, payload);
        setNotice(`Updated product "${payload.name}".`);
      } else {
        await inventoryApi.createProduct(payload);
        setNotice(`Created product "${payload.name}".`);
      }
      setProductModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save product.");
    }
  };

  const handleDeleteProduct = async (p: Product) => {
    setError("");
    setNotice("");
    try {
      await inventoryApi.deleteProduct(p.id);
      setNotice(`Deleted product "${p.name}".`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete product.");
    }
  };

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      const name = newCategory.name.trim();
      await inventoryApi.createCategory({
        name,
        description: newCategory.description.trim(),
      });
      setNewCategory({ name: "", description: "" });
      setNotice(`Category "${name}" added.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create category.");
    }
  };

  const handleDeleteCategory = async (id: number) => {
    setError("");
    setNotice("");
    try {
      await inventoryApi.deleteCategory(id);
      setNotice("Category deleted.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete category.");
    }
  };

  const lowCount = products.filter((p) => p.is_low_stock).length;

  return (
    <Layout
      title="Inventory Catalog"
      subtitle="Manage products, SKU barcodes, pricing, categories, and reorder alerts"
      actions={
        canWrite ? (
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setCategoryModalOpen(true)} className="btn-secondary py-2 text-xs">
              <FolderKanban className="h-3.5 w-3.5" />
              Categories
            </button>
            <button type="button" onClick={openCreateModal} className="btn-primary py-2 text-xs">
              <Plus className="h-3.5 w-3.5" />
              Add Product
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="card-surface flex items-center gap-3 px-4 py-3">
            <div className="rounded-xl bg-sky-50 p-2.5 text-sky-600">
              <Package className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Shown Products</p>
              <p className="tabular-nums text-lg font-bold text-slate-900">{products.length}</p>
            </div>
          </div>
          <div className="card-surface flex items-center gap-3 px-4 py-3">
            <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
              <FolderKanban className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Categories</p>
              <p className="tabular-nums text-lg font-bold text-slate-900">{categories.length}</p>
            </div>
          </div>
          <div className="card-surface flex items-center gap-3 px-4 py-3">
            <div className="rounded-xl bg-rose-50 p-2.5 text-rose-600">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Low Stock Items</p>
              <p className="tabular-nums text-lg font-bold text-rose-600">{lowCount}</p>
            </div>
          </div>
        </div>

        <div className="card-surface flex flex-wrap items-center gap-3 p-4">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by product name, SKU, or barcode..."
              className="input-field pl-10"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="input-field w-auto min-w-[180px]"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => setLowStockOnly(e.target.checked)}
              className="rounded border-slate-300"
            />
            Low stock only
          </label>
        </div>

        <div className="card-surface overflow-hidden">
          {loading ? (
            <p className="p-8 text-center text-sm text-slate-500">Loading product catalog...</p>
          ) : products.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-semibold text-slate-700">No products found</p>
              <p className="mt-1 text-xs text-slate-500">
                Try clearing filters or add a new product to get started.
              </p>
              {canWrite && (
                <button type="button" onClick={openCreateModal} className="btn-primary mt-4">
                  <Plus className="h-4 w-4" />
                  Add First Product
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Product</th>
                    <th className="px-5 py-3.5">SKU / Barcode</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5 text-right">Cost</th>
                    <th className="px-5 py-3.5 text-right">Selling Price</th>
                    <th className="px-5 py-3.5 text-right">Stock</th>
                    <th className="px-5 py-3.5">Health</th>
                    {canWrite && <th className="px-5 py-3.5 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => {
                    const margin = Number(p.selling_price) - Number(p.cost_price);
                    return (
                      <tr key={p.id} className="transition hover:bg-slate-50/80">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-900">{p.name}</p>
                          {p.description && (
                            <p className="max-w-xs truncate text-xs text-slate-400">{p.description}</p>
                          )}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
                            {p.sku}
                          </span>
                          {p.barcode && <div className="mt-0.5 text-xs text-slate-400">{p.barcode}</div>}
                        </td>
                        <td className="px-5 py-3.5 text-slate-600">{p.category_name}</td>
                        <td className="tabular-nums px-5 py-3.5 text-right text-slate-500">
                          ${p.cost_price}
                        </td>
                        <td className="tabular-nums px-5 py-3.5 text-right">
                          <div className="font-semibold text-slate-900">${p.selling_price}</div>
                          <div className="text-[11px] text-emerald-600">
                            +${margin.toFixed(2)} margin
                          </div>
                        </td>
                        <td className="tabular-nums px-5 py-3.5 text-right font-bold text-slate-900">
                          {p.total_stock}
                        </td>
                        <td className="px-5 py-3.5">
                          {p.is_low_stock ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                              Low (≤ {p.reorder_level})
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                              Healthy
                            </span>
                          )}
                        </td>
                        {canWrite && (
                          <td className="px-5 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditModal(p)}
                                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-navy-900"
                                aria-label={`Edit ${p.name}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(p)}
                                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                                aria-label={`Delete ${p.name}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <Modal
        open={productModalOpen}
        title={editing ? "Edit Product" : "Add New Product"}
        subtitle="Set SKU, pricing, category, and automatic low-stock alert threshold."
        onClose={() => setProductModalOpen(false)}
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Product Name</label>
            <input
              className="input-field"
              required
              placeholder="e.g. ProBook 14 Laptop"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">SKU Code</label>
              <input
                className="input-field"
                required
                placeholder="e.g. ELEC-LAP-001"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Barcode (optional)</label>
              <input
                className="input-field"
                placeholder="EAN / UPC"
                value={form.barcode}
                onChange={(e) => setForm({ ...form, barcode: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Category</label>
            <select
              className="input-field"
              required
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              <option value="">Select category...</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Cost Price ($)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                className="input-field"
                value={form.cost_price}
                onChange={(e) => setForm({ ...form, cost_price: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Selling Price ($)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                className="input-field"
                value={form.selling_price}
                onChange={(e) => setForm({ ...form, selling_price: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Reorder At</label>
              <input
                type="number"
                min="0"
                required
                className="input-field"
                value={form.reorder_level}
                onChange={(e) => setForm({ ...form, reorder_level: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">Description</label>
            <textarea
              rows={2}
              className="input-field"
              placeholder="Optional specifications or notes"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setProductModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {editing ? "Save Changes" : "Create Product"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={categoryModalOpen}
        title="Manage Product Categories"
        subtitle="Organize your catalog into clear product groups."
        onClose={() => setCategoryModalOpen(false)}
      >
        <div className="space-y-4">
          {categories.length > 0 && (
            <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-sm shadow-sm"
                >
                  <div>
                    <span className="font-semibold text-slate-800">{cat.name}</span>
                    <span className="ml-2 text-xs text-slate-400">({cat.product_count} products)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat.id)}
                    className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Delete category ${cat.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleCreateCategory} className="space-y-3.5 border-t border-slate-200 pt-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">New Category Name</label>
              <input
                className="input-field"
                required
                placeholder="e.g. Networking"
                value={newCategory.name}
                onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">Description</label>
              <textarea
                rows={2}
                className="input-field"
                value={newCategory.description}
                onChange={(e) => setNewCategory({ ...newCategory, description: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setCategoryModalOpen(false)} className="btn-secondary">
                Close
              </button>
              <button type="submit" className="btn-primary">
                Create Category
              </button>
            </div>
          </form>
        </div>
      </Modal>
    </Layout>
  );
}
