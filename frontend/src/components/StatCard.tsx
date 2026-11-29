import type { ReactNode } from "react";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: ReactNode;
  accent?: "navy" | "emerald" | "amber" | "rose" | "sky";
}

const accentStyles: Record<NonNullable<StatCardProps["accent"]>, string> = {
  navy: "bg-navy-900/5 text-navy-900 ring-1 ring-navy-900/10",
  sky: "bg-sky-50 text-sky-600 ring-1 ring-sky-200/70",
  emerald: "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70",
  amber: "bg-amber-50 text-amber-600 ring-1 ring-amber-200/70",
  rose: "bg-rose-50 text-rose-600 ring-1 ring-rose-200/70",
};

export function StatCard({ title, value, subtitle, icon, accent = "navy" }: StatCardProps) {
  return (
    <div className="card-surface p-5 transition hover:border-slate-300/90 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{title}</p>
          <p className="tabular-nums mt-2 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
          {subtitle && <p className="mt-1.5 text-xs font-medium text-slate-500">{subtitle}</p>}
        </div>
        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${accentStyles[accent]}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}
