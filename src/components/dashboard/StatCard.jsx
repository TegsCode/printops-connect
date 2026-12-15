import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

const TONE = {
  accent: { label: "text-accent" },
  success: { label: "text-success" },
  warning: { label: "text-warning" },
  info: { label: "text-info" },
  special: { label: "text-special" },
  destructive: { label: "text-destructive" },
  ink: { label: "text-muted-foreground" },
};

export default function StatCard({ label, value, hint, icon: Icon, accent = false, tone, className, to, search }) {
  const scheme = TONE[tone] || (accent ? TONE.accent : TONE.ink);
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className={cn("stat-label", scheme.label)}>{label}</p>
        {Icon ? <Icon className="h-4 w-4 shrink-0 text-muted-foreground/50" strokeWidth={1.8} /> : null}
      </div>
      <p className="mt-2.5 font-heading text-[clamp(15px,4.8vw,26px)] font-semibold leading-none tracking-[-0.01em] text-foreground tabular-nums">
        {value}
      </p>
      {hint ? <p className="mt-2 text-[11.5px] leading-snug text-muted-foreground">{hint}</p> : null}
    </>
  );

  // A count is only useful if it leads somewhere: tapping it opens that list.
  if (to) {
    return (
      <Link
        to={to}
        search={search}
        className={cn("card-block press-block block p-4", className)}
      >
        {body}
      </Link>
    );
  }

  return <div className={cn("card-block p-4", className)}>{body}</div>;
}