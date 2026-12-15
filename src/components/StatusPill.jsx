import { cn } from "@/lib/utils";

const JOB_STATUS = {
  received: "bg-secondary text-foreground/70",
  in_production: "bg-info/10 text-info",
  awaiting_approval: "bg-warning/10 text-warning",
  ready: "bg-success/10 text-success",
  delivered: "bg-success/10 text-success",
  cancelled: "bg-destructive/10 text-destructive",
};

const STAGE_STATUS = {
  pending: "bg-secondary text-muted-foreground",
  in_progress: "bg-info/10 text-info",
  awaiting_approval: "bg-warning/10 text-warning",
  awaiting_materials: "bg-warning/10 text-warning",
  outsourced: "bg-special/10 text-special",
  completed: "bg-success/10 text-success",
  on_hold: "bg-destructive/10 text-destructive",
  todo: "bg-secondary text-foreground/70",
  waiting: "bg-warning/10 text-warning",
  done: "bg-success/10 text-success",
  cancelled: "bg-destructive/10 text-destructive",
};

const DEAL_STATUS = {
  new: "bg-info/10 text-info",
  qualified: "bg-special/10 text-special",
  proposal: "bg-warning/10 text-warning",
  negotiation: "bg-gold/15 text-gold-foreground",
  won: "bg-success/10 text-success",
  lost: "bg-destructive/10 text-destructive",
};

const THREAD_STATUS = {
  open: "bg-info/10 text-info",
  waiting: "bg-warning/10 text-warning",
  closed: "bg-secondary text-muted-foreground",
};

const LEAD_STATUS = {
  new: "bg-info/10 text-info",
  working: "bg-warning/10 text-warning",
  qualified: "bg-special/10 text-special",
  converted: "bg-success/10 text-success",
  lost: "bg-destructive/10 text-destructive",
  dormant: "bg-secondary text-muted-foreground",
};

const MAPS = {
  job: JOB_STATUS,
  stage: STAGE_STATUS,
  deal: DEAL_STATUS,
  thread: THREAD_STATUS,
  lead: LEAD_STATUS,
};

const label = (value = "") =>
  value
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

export default function StatusPill({ status, kind = "job", className }) {
  const tone = (MAPS[kind] || JOB_STATUS)[status] || "bg-secondary text-foreground/70";
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-1.5 py-[2px] text-[10.5px] font-medium tracking-[0.01em] whitespace-nowrap",
        tone,
        className,
      )}
    >
      {label(status || "")}
    </span>
  );
}