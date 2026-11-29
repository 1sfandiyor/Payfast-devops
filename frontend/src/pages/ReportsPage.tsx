import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { reportsApi } from "../api/services";
import { Layout } from "../components/Layout";
import { MonthlySalesChart } from "../components/MonthlySalesChart";
import type { ReportsOverview } from "../types";

export function ReportsPage() {
  const [data, setData] = useState<ReportsOverview | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    reportsApi
      .overview()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load reports."))
      .finally(() => setLoading(false));
  }, []);

  const exportLowStockCsv = () => {
    if (!data) return;
    const header = ["ID", "Name", "SKU", "Category", "Current Stock", "Reorder Level", "Deficit"];
    const rows = data.low_stock.map((item) => [
      item.id,
      `"${item.name.replace(/"/g, '""')}"`,
      item.sku,
      `"${item.category_name.replace(/"/g, '""')}"`,
      item.total_stock,
      item.reorder_level,
      item.deficit,
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "low-stock-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Layout title="Reports & Analytics">
      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">Generating reports...</div>
      ) : error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>
      ) : (
        data && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="card-surface p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">Total Sales Revenue</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  ${data.summary.total_sales_revenue}
                </p>
              </div>
              <div className="card-surface p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">Received Purchases</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  ${data.summary.total_purchases_amount}
                </p>
              </div>
              <div className="card-surface p-4">
                <p className="text-xs font-semibold uppercase text-slate-500">Inventory Valuation</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  ${data.summary.inventory_valuation}
                </p>
              </div>
            </div>

            <div className="card-surface p-5">
              <h2 className="mb-4 text-base font-semibold text-slate-900">Monthly Sales Revenue</h2>
              <MonthlySalesChart data={data.monthly_sales} />
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <div className="card-surface overflow-hidden">
                <div className="border-b border-slate-200 px-4 py-3">
                  <h2 className="text-sm font-semibold text-slate-900">Most Popular Products</h2>
                </div>
                {data.top_products.length === 0 ? (
                  <p className="p-6 text-center text-sm text-slate-400">No sales data yet.</p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5">Product</th>
                        <th className="px-4 py-2.5">Category</th>
                        <th className="px-4 py-2.5 text-right">Units Sold</th>
                        <th className="px-4 py-2.5 text-right">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.top_products.map((item) => (
                        <tr key={item.product_id}>
                          <td className="px-4 py-2.5 font-medium text-slate-900">
                            {item.name} <span className="text-xs text-slate-400">({item.sku})</span>
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">{item.category_name}</td>
                          <td className="px-4 py-2.5 text-right font-semibold">{item.total_quantity_sold}</td>
                          <td className="px-4 py-2.5 text-right font-semibold text-emerald-700">
                            ${item.total_revenue}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="card-surface overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                  <h2 className="text-sm font-semibold text-slate-900">Low-Stock Products Report</h2>
                  <button type="button" onClick={exportLowStockCsv} className="btn-secondary py-1 text-xs">
                    <Download className="h-3.5 w-3.5" />
                    Export CSV
                  </button>
                </div>
                {data.low_stock.length === 0 ? (
                  <p className="p-6 text-center text-sm text-emerald-600">No low-stock items detected.</p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                      <tr>
                        <th className="px-4 py-2.5">Product</th>
                        <th className="px-4 py-2.5 text-right">Stock</th>
                        <th className="px-4 py-2.5 text-right">Reorder At</th>
                        <th className="px-4 py-2.5 text-right">Deficit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.low_stock.map((item) => (
                        <tr key={item.id}>
                          <td className="px-4 py-2.5 font-medium text-slate-900">
                            {item.name} <span className="text-xs text-slate-400">({item.sku})</span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-semibold text-rose-600">
                            {item.total_stock}
                          </td>
                          <td className="px-4 py-2.5 text-right text-slate-600">{item.reorder_level}</td>
                          <td className="px-4 py-2.5 text-right font-medium text-amber-700">
                            {item.deficit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )
      )}
    </Layout>
  );
}
