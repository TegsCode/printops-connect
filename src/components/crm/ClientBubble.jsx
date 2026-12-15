import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { initials, naira } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function ClientBubble({ client, onClear, className }) {
  if (!client) return null;
  const name = client.business_name || client.name || "Unnamed customer";
  return (
    <div className={cn("relative flex items-start gap-3 rounded-2xl border border-border bg-card p-3.5", className)}>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-foreground font-display text-[15px] text-background">
        {initials(name)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-[13.5px] font-semibold text-foreground">{name}</p>
          <span className="rounded-full bg-accent/10 px-1.5 py-[1px] text-[9px] font-semibold uppercase tracking-[0.1em] text-accent">
            linked
          </span>
        </div>
        <p className="truncate text-[11.5px] text-muted-foreground">
          {client.phone || "No phone"} {client.client_type === "individual" ? "· Individual" : "· Business"}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10.5px] text-muted-foreground">
          <span>
            <span className="font-mono text-foreground">{client.job_count || 0}</span> jobs
          </span>
          <span>
            <span className="font-mono text-foreground">{naira(client.total_paid || 0)}</span> received
          </span>
          <span>
            <span className={cn("font-mono", client.outstanding ? "text-accent" : "text-foreground")}>
              {naira(client.outstanding || 0)}
            </span>{" "}
            owed
          </span>
        </div>
      </div>
      {client.id && (
        <Link
          to="/clients/$clientId"
          params={{ clientId: client.id }}
          className="hidden shrink-0 rounded-lg border border-border px-2 py-1 text-[10.5px] font-medium text-foreground/70 hover:bg-secondary sm:block"
        >
          Profile
        </Link>
      )}
      {onClear && (
        <button
          type="button"
          onClick={onClear}
          className="shrink-0 rounded-lg p-1 text-muted-foreground hover:bg-secondary hover:text-foreground"
          aria-label="Unlink client"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}