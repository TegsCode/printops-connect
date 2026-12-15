import { Briefcase, Building2, FileText, Receipt, TrendingUp, UserRound, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { num } from "@/lib/format";

const ICONS = {
  job: Briefcase,
  client: Building2,
  staff: UserRound,
  payment: Wallet,
  expense: Receipt,
  vendor: Building2,
  stat: TrendingUp,
};

const TONES = {
  neutral: "bg-secondary text-foreground/70",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  info: "bg-info/10 text-info",
  danger: "bg-destructive/10 text-destructive",
  special: "bg-special/10 text-special",
};

function toRows(rows) {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => {
      if (Array.isArray(row)) return [row[0], row[1]];
      if (row && typeof row === "object") return [row.label ?? row.key, row.value];
      return null;
    })
    .filter((row) => row && row[0] != null && row[1] != null && row[1] !== "")
    .map(([label, value]) => [String(label), typeof value === "number" ? num(value) : String(value)]);
}

function StatCard({ data }) {
  return (
    <div className="rounded-lg border border-ink bg-card px-3 py-2.5">
      <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
        {data.title || data.label || "Figure"}
      </p>
      <p className="mt-1 text-[19px] font-semibold leading-none tracking-tight text-foreground">
        {typeof data.value === "number" ? num(data.value) : data.value}
      </p>
      {(data.hint || data.subtitle) && (
        <p className="mt-1 text-[11px] text-muted-foreground">{data.hint || data.subtitle}</p>
      )}
    </div>
  );
}

export default function RecordCard({ data }) {
  if (!data || typeof data !== "object") return null;
  const type = String(data.type || "record").toLowerCase();
  if (type === "stat" || type === "figure") return <StatCard data={data} />;

  const Icon = ICONS[type] || FileText;
  const rows = toRows(data.rows);
  const tone = TONES[String(data.tone || "neutral").toLowerCase()] || TONES.neutral;

  return (
    <div className="overflow-hidden rounded-lg border border-ink bg-card">
      <div className="flex items-start gap-2.5 px-3 py-2.5">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-secondary text-muted-foreground">
          <Icon className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12.5px] font-semibold leading-snug text-foreground">
            {data.title || data.name || "Record"}
          </p>
          {data.subtitle && <p className="truncate text-[11px] text-muted-foreground">{data.subtitle}</p>}
        </div>
        {data.badge && (
          <span className={cn("shrink-0 rounded-md px-1.5 py-[2px] text-[10.5px] font-medium", tone)}>
            {data.badge}
          </span>
        )}
      </div>

      {rows.length > 0 && (
        <dl className="divide-y divide-ink border-t border-ink">
          {rows.map(([label, value], index) => (
            <div key={`${label}-${index}`} className="flex items-baseline justify-between gap-3 px-3 py-1.5">
              <dt className="text-[11px] text-muted-foreground">{label}</dt>
              <dd className="text-right text-[12px] font-medium text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {data.footer && (
        <p className="border-t border-ink bg-secondary/40 px-3 py-1.5 text-[11px] text-muted-foreground">
          {data.footer}
        </p>
      )}
    </div>
  );
}