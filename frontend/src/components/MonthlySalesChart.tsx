import type { MonthlySalesRow } from "../types";

export function MonthlySalesChart({ data }: { data: MonthlySalesRow[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center text-sm text-slate-400">
        No completed sales recorded yet.
      </div>
    );
  }

  const values = data.map((d) => Number(d.revenue) || 0);
  const maxVal = Math.max(...values, 1);

  return (
    <div className="space-y-3">
      <div className="flex h-52 items-end gap-3 border-b border-slate-200 px-2 pt-4">
        {data.map((row) => {
          const val = Number(row.revenue) || 0;
          const heightPct = Math.max(8, Math.round((val / maxVal) * 100));
          return (
            <div key={row.month} className="group flex flex-1 flex-col items-center gap-2">
              <span className="text-[11px] font-medium text-slate-600 opacity-90">
                ${val.toLocaleString()}
              </span>
              <div className="flex h-36 w-full max-w-[48px] items-end rounded-t-md bg-slate-100">
                <div
                  className="w-full rounded-t-md bg-navy-900 transition-all duration-300 group-hover:bg-sky-600"
                  style={{ height: `${heightPct}%` }}
                  title={`${row.month}: $${val.toFixed(2)} (${row.orders_count} orders)`}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex gap-3 px-2">
        {data.map((row) => (
          <div key={row.month} className="flex-1 text-center">
            <p className="text-xs font-medium text-slate-700">{row.month}</p>
            <p className="text-[11px] text-slate-400">{row.orders_count} orders</p>
          </div>
        ))}
      </div>
    </div>
  );
}
