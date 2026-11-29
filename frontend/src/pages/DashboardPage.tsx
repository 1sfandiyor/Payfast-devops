import { useEffect, useState } from "react";
import { AlertTriangle, Boxes, DollarSign, Package, ShoppingBag, TrendingUp } from "lucide-react";
import { reportsApi } from "../api/services";
import { Layout } from "../components/Layout";
import { MonthlySalesChart } from "../components/MonthlySalesChart";
import { StatCard } from "../components/StatCard";
import type { ReportsOverview } from "../types";

export function DashboardPage() {
  const [data, setData] = useState<ReportsOverview | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    reportsApi
      .overview()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout title="Executive Dashboard">
      {loading ? (
        <div className="card-surface p-8 text-center text-sm text-slate-500">
          Loading dashboard metrics...
        </div>
      ) : error ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{error}</div>
      ) : (
        data && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                title="Total Sales Revenue"
                value={`$${Number(data.summary.total_sales_revenue).toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                })}`}
                subtitle={`${data.summary.total_sales_count} completed orders`}
                icon={<DollarSign className="h-5 w-5" />}
                accent="emerald"
              />
              <StatCard
                title="Available Stock Units"
                value={data.summary.total_stock_units.toLocaleString()}
                subtitle={`Across ${data.summary.total_warehouses} active warehouses`}
                icon={<Boxes className="h-5 w-5" />}
                accent="navy"
              />
              <StatCard
                title="Inventory Valuation"
                value={`$${Number(data.summary.inventory_valuation).toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                })}`}
                subtitle={`${data.summary.total_products} active products`}
                icon={<TrendingUp className="h-5 w-5" />}
                accent="navy"
              />
              <StatCard
                title="Low Stock Alerts"
                value={data.summary.low_stock_count}
                subtitle={`${data.summary.total_suppliers} active suppliers`}
                icon={<AlertTriangle className="h-5 w-5" />}
                accent={data.summary.low_stock_count > 0 ? "rose" : "emerald"}
              />
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <div className="card-surface p-5 xl:col-span-2">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">Monthly Sales Performance</h2>
                    <p className="text-xs text-slate-500">Completed revenue by calendar month</p>
                  </div>
                </div>
                <MonthlySalesChart data={data.monthly_sales} />
              </div>

              <div className="card-surface p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">Top Selling Products</h2>
                  <ShoppingBag className="h-4 w-4 text-slate-400" />
                </div>
                {data.top_products.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-400">No sales items recorded yet.</p>
                ) : (
                  <div className="space-y-3">
                    {data.top_products.slice(0, 5).map((item) => (
                      <div
                        key={item.product_id}
                        className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">{item.name}</p>
                          <p className="text-xs text-slate-500">
                            {item.sku} · {item.total_quantity_sold} sold
                          </p>
                        </div>
                        <span className="ml-2 text-sm font-semibold text-navy-900">
                          ${Number(item.total_revenue).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <div className="card-surface p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">Low Stock Watchlist</h2>
                  <Package className="h-4 w-4 text-amber-500" />
                </div>
                {data.low_stock.length === 0 ? (
                  <p className="py-6 text-center text-sm text-emerald-600">
                    All active products are stocked above reorder thresholds.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                          <th className="py-2 pr-3">Product</th>
                          <th className="py-2 pr-3">SKU</th>
                          <th className="py-2 pr-3 text-right">Stock</th>
                          <th className="py-2 text-right">Reorder At</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.low_stock.slice(0, 6).map((item) => (
                          <tr key={item.id}>
                            <td className="py-2.5 pr-3 font-medium text-slate-900">{item.name}</td>
                            <td className="py-2.5 pr-3 text-slate-500">{item.sku}</td>
                            <td className="py-2.5 pr-3 text-right font-semibold text-rose-600">
                              {item.total_stock}
                            </td>
                            <td className="py-2.5 text-right text-slate-600">{item.reorder_level}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="card-surface p-5">
                <h2 className="mb-4 text-base font-semibold text-slate-900">Stock by Warehouse</h2>
                {data.warehouses.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-400">No active warehouses found.</p>
                ) : (
                  <div className="space-y-3">
                    {data.warehouses.map((wh) => (
                      <div
                        key={wh.warehouse_id}
                        className="flex items-center justify-between rounded-lg border border-slate-100 px-4 py-3"
                      >
                        <div>
                          <p className="text-sm font-medium text-slate-900">{wh.name}</p>
                          <p className="text-xs text-slate-500">Code: {wh.code}</p>
                        </div>
                        <span className="rounded-full bg-navy-900/10 px-3 py-1 text-xs font-semibold text-navy-900">
                          {wh.total_units.toLocaleString()} units
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      )}
    </Layout>
  );
}
