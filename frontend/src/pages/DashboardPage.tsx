import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  DollarSign,
  PackagePlus,
  RefreshCw,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Truck,
  Warehouse,
} from "lucide-react";
import { reportsApi } from "../api/services";
import { Layout } from "../components/Layout";
import { MonthlySalesChart } from "../components/MonthlySalesChart";
import { StatCard } from "../components/StatCard";
import { useAuth } from "../context/AuthContext";
import type { ReportsOverview } from "../types";

export function DashboardPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole("ADMIN", "MANAGER");

  const [data, setData] = useState<ReportsOverview | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadOverview = () => {
    setLoading(true);
    setError("");
    reportsApi
      .overview()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load dashboard"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOverview();
  }, []);

  const maxWarehouseUnits = Math.max(
    ...(data?.warehouses.map((w) => w.total_units) || [1]),
    1,
  );

  return (
    <Layout
      title="Executive Dashboard"
      subtitle="Live overview of inventory health, warehouse balances, and sales revenue"
      actions={
        <div className="flex items-center gap-2">
          <button type="button" onClick={loadOverview} className="btn-secondary py-2 text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <Link to="/sales" className="btn-primary py-2 text-xs">
            <ShoppingCart className="h-3.5 w-3.5" />
            New Sale
          </Link>
        </div>
      }
    >
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="card-surface h-28 animate-pulse bg-slate-100/80 p-5" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-700">{error}</div>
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
                accent="sky"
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Link
                to="/sales"
                className="card-surface flex items-center justify-between p-4 transition hover:border-sky-300 hover:bg-sky-50/40"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
                    <ShoppingCart className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Record a Sale</p>
                    <p className="text-xs text-slate-500">Auto-deducts stock</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>

              <Link
                to="/products"
                className="card-surface flex items-center justify-between p-4 transition hover:border-sky-300 hover:bg-sky-50/40"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-sky-50 p-2.5 text-sky-600">
                    <PackagePlus className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Browse Inventory</p>
                    <p className="text-xs text-slate-500">
                      {canManage ? "Add or edit SKUs" : "Check stock & prices"}
                    </p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>

              <Link
                to="/warehouses"
                className="card-surface flex items-center justify-between p-4 transition hover:border-sky-300 hover:bg-sky-50/40"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
                    <Warehouse className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Warehouse Transfers</p>
                    <p className="text-xs text-slate-500">Move &amp; audit stock</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>

              <Link
                to="/suppliers"
                className="card-surface flex items-center justify-between p-4 transition hover:border-sky-300 hover:bg-sky-50/40"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
                    <Truck className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Purchase Orders</p>
                    <p className="text-xs text-slate-500">Restock from vendors</p>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <div className="card-surface p-5 xl:col-span-2">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Monthly Sales Performance</h2>
                    <p className="text-xs text-slate-500">Completed revenue by calendar month</p>
                  </div>
                  <Link to="/reports" className="text-xs font-semibold text-sky-600 hover:underline">
                    Full Reports →
                  </Link>
                </div>
                <MonthlySalesChart data={data.monthly_sales} />
              </div>

              <div className="card-surface p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Top Selling Products</h2>
                    <p className="text-xs text-slate-500">Ranked by units sold</p>
                  </div>
                  <ShoppingBag className="h-4 w-4 text-slate-400" />
                </div>
                {data.top_products.length === 0 ? (
                  <div className="flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center">
                    <p className="text-sm font-medium text-slate-500">No sales items yet</p>
                    <p className="mt-1 text-xs text-slate-400">
                      Completed sales will appear here automatically.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {data.top_products.slice(0, 5).map((item, idx) => (
                      <div
                        key={item.product_id}
                        className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy-900 text-[11px] font-bold text-white">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900">{item.name}</p>
                            <p className="text-xs text-slate-500">
                              {item.sku} · {item.total_quantity_sold} sold
                            </p>
                          </div>
                        </div>
                        <span className="tabular-nums ml-2 text-sm font-bold text-navy-900">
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
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Low Stock Watchlist</h2>
                    <p className="text-xs text-slate-500">Products at or below reorder threshold</p>
                  </div>
                  <Link to="/suppliers" className="text-xs font-semibold text-sky-600 hover:underline">
                    Order Restock →
                  </Link>
                </div>
                {data.low_stock.length === 0 ? (
                  <div className="rounded-xl bg-emerald-50/70 p-6 text-center text-sm font-medium text-emerald-700">
                    All active products are stocked above reorder thresholds.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                          <th className="py-2.5 pr-3">Product</th>
                          <th className="py-2.5 pr-3">SKU</th>
                          <th className="py-2.5 pr-3 text-right">Stock</th>
                          <th className="py-2.5 text-right">Reorder At</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.low_stock.slice(0, 6).map((item) => (
                          <tr key={item.id}>
                            <td className="py-3 pr-3 font-semibold text-slate-900">{item.name}</td>
                            <td className="py-3 pr-3 text-xs text-slate-500">{item.sku}</td>
                            <td className="tabular-nums py-3 pr-3 text-right font-bold text-rose-600">
                              {item.total_stock}
                            </td>
                            <td className="tabular-nums py-3 text-right text-slate-600">
                              {item.reorder_level}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="card-surface p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Stock by Warehouse</h2>
                    <p className="text-xs text-slate-500">Inventory distribution across locations</p>
                  </div>
                  <Link to="/warehouses" className="text-xs font-semibold text-sky-600 hover:underline">
                    Manage →
                  </Link>
                </div>
                {data.warehouses.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-400">No active warehouses found.</p>
                ) : (
                  <div className="space-y-3">
                    {data.warehouses.map((wh) => {
                      const pct = Math.max(4, Math.round((wh.total_units / maxWarehouseUnits) * 100));
                      return (
                        <div
                          key={wh.warehouse_id}
                          className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-sm font-semibold text-slate-900">{wh.name}</p>
                              <p className="text-xs text-slate-500">Code: {wh.code}</p>
                            </div>
                            <span className="tabular-nums rounded-full bg-navy-900/10 px-3 py-1 text-xs font-semibold text-navy-900">
                              {wh.total_units} units
                            </span>
                          </div>
                          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-navy-900 to-sky-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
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
