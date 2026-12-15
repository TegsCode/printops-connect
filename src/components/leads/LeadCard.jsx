import { Link } from "@tanstack/react-router";
import { CalendarDays, Phone, Target } from "lucide-react";
import { naira, shortDate, initials } from "@/lib/format";
import StatusPill from "@/components/StatusPill";

const CHANNEL = {
  advertising: "Ads",
  field_marketing: "Field",
  cold_calling: "Cold call",
  referral: "Referral",
  walk_in: "Walk-in",
  organic: "Organic",
  direct: "Direct",
  other: "Other",
};

export default function LeadCard({ lead, process, pipelineName }) {
  const overdue =
    lead.next_action_date &&
    lead.next_action_date < new Date().toISOString().slice(0, 10) &&
    !["converted", "lost", "dormant"].includes(lead.status);

  return (
    <Link
      to="/leads/$leadId"
      params={{ leadId: lead.id }}
      className="card-block press-block block p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold leading-snug text-foreground">
            {lead.business_name || lead.name}
          </p>
          {lead.business_name && lead.name && (
            <p className="truncate text-[11.5px] text-muted-foreground">{lead.name}</p>
          )}
        </div>
        <StatusPill status={lead.status} kind="lead" />
      </div>

      {process && (
        <span
          title={pipelineName || "Pipeline"}
          className="mt-1.5 inline-flex max-w-full items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-accent"
        >
          <Target className="h-2.5 w-2.5 shrink-0" />
          <span className="truncate">{process.stage}</span>
        </span>
      )}

      <div className="mt-2 space-y-1 text-[11px] text-muted-foreground">
        {lead.phone && (
          <p className="flex items-center gap-1.5">
            <Phone className="h-3 w-3 shrink-0" />
            <span className="truncate">{lead.phone}</span>
          </p>
        )}
        <p className="truncate">
          {lead.source_name || "No source"}
          {lead.campaign ? ` · ${lead.campaign}` : ""}
          {lead.source_channel ? ` · ${CHANNEL[lead.source_channel] || ""}` : ""}
        </p>
      </div>

      {lead.next_action && (
        <p
          className={`mt-2.5 rounded-md border px-2 py-1.5 text-[11px] leading-snug ${
            overdue
              ? "border-destructive/30 bg-destructive/5 text-destructive"
              : "border-ink bg-secondary/50 text-foreground/75"
          }`}
        >
          {overdue ? "Overdue: " : ""}
          {lead.next_action}
          {lead.next_action_date ? ` · ${shortDate(lead.next_action_date)}` : ""}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-ink/60 pt-2">
        <span className="flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-secondary text-[8px] font-semibold text-foreground">
            {initials(lead.owner_name || "?")}
          </span>
          <span className="truncate">{lead.owner_name || "Unassigned"}</span>
        </span>
        <span className="flex items-center gap-2">
          {lead.next_action_date && !overdue && (
            <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <CalendarDays className="h-3 w-3" />
              {shortDate(lead.next_action_date)}
            </span>
          )}
          <span className="font-mono text-[11px] font-medium text-foreground">
            {lead.estimated_value ? naira(lead.estimated_value) : "—"}
          </span>
        </span>
      </div>
    </Link>
  );
}