import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckSquare, Loader2, MessageSquare, Phone, StickyNote } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { getCustomerRelayMessages } from "@/lib/timeline-fns";
import { buildTimelineEntries, groupTimeline, TIMELINE_FILTERS } from "@/lib/timeline";
import TimelineRow from "@/components/timeline/TimelineRow";
import LogInteractionDialog from "@/components/timeline/LogInteractionDialog";
import SendMessageDialog from "@/components/timeline/SendMessageDialog";
import TaskDialog from "@/components/tasks/TaskDialog";
import { cn } from "@/lib/utils";

const COMPOSER = [
  { key: "call", label: "Call", icon: Phone },
  { key: "note", label: "Note", icon: StickyNote },
  { key: "message", label: "Message", icon: MessageSquare },
  { key: "task", label: "Task", icon: CheckSquare },
];

export default function CustomerTimeline({
  customerType = "client",
  customer,
  jobs = [],
  payments = [],
  tasks = [],
  opportunities = [],
  compact = false,
}) {
  const [filter, setFilter] = useState("all");
  const [limit, setLimit] = useState(40);
  const [composer, setComposer] = useState(null);
  const queryClient = useQueryClient();
  const loadMessages = useServerFn(getCustomerRelayMessages);
  const phone = customer.phone || String(customer.alt_phone || "").split(/[,;]/)[0].trim() || "";
  const hasPhone = Boolean(String(phone).replace(/\D/g, ""));
  const name = customer.business_name || customer.name || "this customer";

  const messagesQuery = useQuery({
    queryKey: ["customer-relay-messages", customerType, customer.id],
    queryFn: () =>
      loadMessages({ data: { customer_type: customerType, customer_id: customer.id } }),
    enabled: hasPhone,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const interactionsQuery = useQuery({
    queryKey: ["customer-interactions", customerType, customer.id],
    queryFn: async () => {
      const page = await base44.entities.ActivityLog.filter(
        {
          entity_type: customerType === "client" ? "Client" : "Lead",
          entity_id: customer.id,
          action: { $in: ["call", "note"] },
        },
        { sort: "-created_date", limit: 100 },
      );
      return page?.items || (Array.isArray(page) ? page : []);
    },
    staleTime: 30_000,
  });

  const messages = messagesQuery.data?.messages || [];
  const interactions = interactionsQuery.data || [];

  const entries = useMemo(
    () =>
      buildTimelineEntries({
        customerType,
        customer,
        jobs,
        payments,
        tasks,
        messages,
        interactions,
        opportunities,
      }),
    [customerType, customer, jobs, payments, tasks, messages, interactions, opportunities],
  );

  const filters = TIMELINE_FILTERS.filter(
    (item) => !item.clientsOnly || customerType === "client",
  );
  const filtered = filter === "all" ? entries : entries.filter((entry) => entry.type === filter);
  const visible = filtered.slice(0, limit);
  const groups = useMemo(() => groupTimeline(visible), [visible]);

  const refreshInteractions = () =>
    queryClient.invalidateQueries({
      queryKey: ["customer-interactions", customerType, customer.id],
    });
  const refreshMessages = () =>
    queryClient.invalidateQueries({
      queryKey: ["customer-relay-messages", customerType, customer.id],
    });

  if (compact) {
    const recent = filtered.slice(0, 6);
    return (
      <section className="card-block">
        <div className="flex items-end justify-between gap-3 border-b border-ink/60 px-4 py-3">
          <div>
            <p className="label-eyebrow">Customer history</p>
            <h2 className="font-display text-[17px] font-semibold leading-tight text-foreground">
              Recent activity
            </h2>
          </div>
          {customerType === "client" ? (
            <Link
              to="/clients/$clientId"
              params={{ clientId: customer.id }}
              className="text-[11.5px] font-semibold text-accent hover:underline"
            >
              Open profile
            </Link>
          ) : (
            <Link
              to="/leads/$leadId"
              params={{ leadId: customer.id }}
              className="text-[11.5px] font-semibold text-accent hover:underline"
            >
              Open profile
            </Link>
          )}
        </div>

        {recent.length === 0 ? (
          <p className="px-4 py-8 text-center text-[12px] text-muted-foreground">
            Nothing has happened with this customer yet.
          </p>
        ) : (
          <ul className="divide-y divide-border/60">
            {recent.map((entry) => (
              <TimelineRow key={entry.id} entry={entry} />
            ))}
          </ul>
        )}

        <p className="border-t border-ink/60 px-4 py-2 text-[10.5px] text-muted-foreground">
          {entries.length} events · open the profile for the full timeline
        </p>
      </section>
    );
  }

  return (
    <section className="card-block">
      <div className="flex items-end justify-between gap-3 border-b border-ink/60 px-4 py-3.5">
        <div>
          <p className="label-eyebrow">Activity</p>
          <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">
            Timeline
          </h2>
        </div>
        <p className="text-[10.5px] text-muted-foreground">{entries.length} events</p>
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-ink/60 px-4 py-2.5">
        {COMPOSER.map((item) => {
          const Icon = item.icon;
          const disabled = item.key === "message" && !hasPhone;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setComposer(item.key)}
              disabled={disabled}
              title={disabled ? "Add a phone number first" : undefined}
              className="inline-flex items-center gap-1.5 rounded-pill border border-ink bg-card px-2.5 py-1 text-[11px] font-semibold text-foreground transition-colors hover:border-ink-soft hover:bg-secondary/60 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Icon className="h-3 w-3" /> {item.label}
            </button>
          );
        })}
      </div>

      <div className="flex gap-1.5 overflow-x-auto border-b border-ink/60 px-4 py-2.5">
        {filters.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setFilter(item.key);
              setLimit(40);
            }}
            className={cn(
              "shrink-0 rounded-pill border px-3 py-1 text-[11px] font-semibold transition-colors",
              filter === item.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-ink bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {groups.length === 0 ? (
        <p className="px-4 py-10 text-center text-[12px] text-muted-foreground">
          {entries.length === 0
            ? "Nothing has happened with this customer yet."
            : "Nothing in this filter yet."}
        </p>
      ) : (
        <div>
          {groups.map((group) => (
            <div key={group.key || "undated"}>
              <p className="bg-secondary/60 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                {group.label}
              </p>
              <ul className="divide-y divide-border/60">
                {group.items.map((entry) => (
                  <TimelineRow key={entry.id} entry={entry} />
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {filtered.length > limit && (
        <button
          type="button"
          onClick={() => setLimit((value) => value + 40)}
          className="w-full border-t border-ink/60 px-4 py-3 text-[11.5px] font-semibold text-accent hover:bg-secondary/60"
        >
          Show more
        </button>
      )}

      {messagesQuery.isLoading && (
        <p className="flex items-center gap-2 border-t border-ink/60 px-4 py-2.5 text-[10.5px] text-muted-foreground">
          <Loader2 className="h-3 w-3 animate-spin" /> Loading WhatsApp messages…
        </p>
      )}
      {!messagesQuery.isLoading && !hasPhone && (
        <p className="flex items-center gap-2 border-t border-ink/60 px-4 py-2.5 text-[10.5px] text-muted-foreground">
          <MessageSquare className="h-3 w-3" /> Add a phone number to pull in WhatsApp messages.
        </p>
      )}
      {!messagesQuery.isLoading && hasPhone && messagesQuery.data?.error && (
        <p className="flex items-center gap-2 border-t border-ink/60 px-4 py-2.5 text-[10.5px] text-muted-foreground">
          <MessageSquare className="h-3 w-3" /> {messagesQuery.data.error}
        </p>
      )}

      <LogInteractionDialog
        open={composer === "call" || composer === "note"}
        kind={composer === "call" ? "call" : "note"}
        customerType={customerType}
        customer={customer}
        onOpenChange={(open) => !open && setComposer(null)}
        onSaved={refreshInteractions}
      />

      <SendMessageDialog
        open={composer === "message"}
        phone={phone}
        customerName={name}
        onOpenChange={(open) => !open && setComposer(null)}
        onSent={refreshMessages}
      />

      <TaskDialog
        open={composer === "task"}
        onOpenChange={(open) => !open && setComposer(null)}
        defaults={{
          title: `Follow up with ${name}`,
          origin: "follow_up",
          category: "sales",
          ...(customerType === "client"
            ? { client_id: customer.id }
            : { lead_id: customer.id }),
        }}
      />
    </section>
  );
}