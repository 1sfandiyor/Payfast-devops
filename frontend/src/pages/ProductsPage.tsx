import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Plus, Search, Trash2, Pencil } from "lucide-react";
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
      } else {
        await inventoryApi.createProduct(payload);
      }
      setProductModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save product.");
    }
  };

  const handleDeleteProduct = async (id: number) => {
    setError("");
    try {
      await inventoryApi.deleteProduct(id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete product.");
    }
  };

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await inventoryApi.createCategory({
        name: newCategory.name.trim(),
        description: newCategory.description.trim(),
      });
      setNewCategory({ name: "", description: "" });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create category.");
    }
  };

  const handleDeleteCategory = async (id: number) => {
    setError("");
    try {
      await inventoryApi.deleteCategory(id);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete category.");
    }
  };

  return (
    <Layout title="Products & Categories">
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
                placeholder="Search by name, SKU, or barcode..."
                className="input-field pl-9"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="input-field w-auto min-w-[160px]"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => setLowStockOnly(e.target.checked)}
                className="rounded border-slate-300"
              />
              Low stock only
            </label>
          </div>

          {canWrite && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCategoryModalOpen(true)}
                className="btn-secondary"
              >
                + Category
              </button>
              <button type="button" onClick={openCreateModal} className="btn-primary">
                <Plus className="h-4 w-4" />
                Add Product
              </button>
            </div>
          )}
        </div>

        <div className="card-surface overflow-hidden">
          {loading ? (
            <p className="p-6 text-center text-sm text-slate-500">Loading products...</p>
          ) : products.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-400">No products match your filters.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">SKU / Barcode</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3 text-right">Cost</th>
                    <th className="px-4 py-3 text-right">Price</th>
                    <th className="px-4 py-3 text-right">Stock</th>
                    <th className="px-4 py-3">Status</th>
                    {canWrite && <th className="px-4 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-medium text-slate-900">{p.name}</td>
                      <td className="px-4 py-3 text-slate-600">
                        <div>{p.sku}</div>
                        {p.barcode && <div className="text-xs text-slate-400">{p.barcode}</div>}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{p.category_name}</td>
                      <td className="px-4 py-3 text-right text-slate-600">${p.cost_price}</td>
                      <td className="px-4 py-3 text-right font-medium text-slate-900">${p.selling_price}</td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">{p.total_stock}</td>
                      <td className="px-4 py-3">
                        {p.is_low_stock ? (
                          <span className="inline-flex rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                            Low (≤ {p.reorder_level})
                          </span>
                        ) : (
                          <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                            In Stock
                          </span>
                        )}
                      </td>
                      {canWrite && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900"
                              aria-label={`Edit ${p.name}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p.id)}
                              className="rounded p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                              aria-label={`Delete ${p.name}`}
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
      </div>

      <Modal
        open={productModalOpen}
        title={editing ? "Edit Product" : "Create Product"}
        onClose={() => setProductModalOpen(false)}
      >
        <form onSubmit={handleSaveProduct} className="space-y-3.5">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Product Name</label>
            <input
              className="input-field"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">SKU</label>
              <input
                className="input-field"
                required
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Barcode (optional)</label>
              <input
                className="input-field"
                value={form.barcode}
                onChange={(e) => setForm({ ...form, barcode: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Category</label>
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
              <label className="mb-1 block text-xs font-semibold text-slate-600">Cost Price</label>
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
              <label className="mb-1 block text-xs font-semibold text-slate-600">Selling Price</label>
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
              <label className="mb-1 block text-xs font-semibold text-slate-600">Reorder Level</label>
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
            <label className="mb-1 block text-xs font-semibold text-slate-600">Description</label>
            <textarea
              rows={2}
              className="input-field"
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
        onClose={() => setCategoryModalOpen(false)}
      >
        <div className="space-y-4">
          {categories.length > 0 && (
            <div className="max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 p-2">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between rounded px-2.5 py-1.5 text-sm hover:bg-slate-50"
                >
                  <div>
                    <span className="font-medium text-slate-800">{cat.name}</span>
                    <span className="ml-2 text-xs text-slate-400">({cat.product_count} products)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(cat.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Delete category ${cat.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleCreateCategory} className="space-y-3.5 border-t border-slate-200 pt-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Category Name</label>
              <input
                className="input-field"
                required
                value={newCategory.name}
                onChange={(e) => setNewCategory({ ...newCategory, name: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Description</label>
              <textarea
                rows={2}
                className="input-field"
                value={newCategory.description}
                onChange={(e) => setNewCategory({ ...newCategory, description: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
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
