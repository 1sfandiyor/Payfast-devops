import type { MonthlySalesRow } from "../types";

export function MonthlySalesChart({ data }: { data: MonthlySalesRow[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-56 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-center">
        <p className="text-sm font-medium text-slate-500">No completed sales recorded yet</p>
        <p className="mt-1 text-xs text-slate-400">
          Create your first sale in Sales &amp; POS to visualize monthly revenue trends.
        </p>
      </div>
    );
  }

  const values = data.map((d) => Number(d.revenue) || 0);
  const maxVal = Math.max(...values, 1);

  return (
    <div className="space-y-4">
      <div className="relative h-56 rounded-xl bg-slate-50/60 px-4 pt-6 pb-3">
        <div className="pointer-events-none absolute inset-x-4 top-6 bottom-3 flex flex-col justify-between">
          <div className="border-b border-dashed border-slate-200" />
          <div className="border-b border-dashed border-slate-200" />
          <div className="border-b border-slate-200" />
        </div>

        <div className="relative flex h-full items-end gap-3 sm:gap-5">
          {data.map((row) => {
            const val = Number(row.revenue) || 0;
            const heightPct = Math.max(10, Math.round((val / maxVal) * 100));
            return (
              <div key={row.month} className="group flex h-full flex-1 flex-col items-center justify-end gap-2">
                <span className="tabular-nums rounded-md bg-white px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200/80">
                  ${val.toLocaleString()}
                </span>
                <div className="flex h-36 w-full max-w-[52px] items-end rounded-t-xl bg-slate-200/50 p-0.5">
                  <div
                    className="w-full rounded-t-lg bg-gradient-to-t from-navy-900 to-sky-500 transition-all duration-300 group-hover:from-navy-800 group-hover:to-sky-400"
                    style={{ height: `${heightPct}%` }}
                    title={`${row.month}: $${val.toFixed(2)} (${row.orders_count} orders)`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex gap-3 px-4">
        {data.map((row) => (
          <div key={row.month} className="flex-1 text-center">
            <p className="text-xs font-semibold text-slate-700">{row.month}</p>
            <p className="text-[11px] text-slate-400">{row.orders_count} orders</p>
          </div>
        ))}
      </div>
    </div>
  );
}
