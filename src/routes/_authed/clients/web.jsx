import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { buildGraph } from "@/lib/clientGraph";
import { naira, initials } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import CustomerConstellation from "@/components/crm/CustomerConstellation";

export const Route = createFileRoute("/_authed/clients/web")({
  head: () => ({ meta: [{ title: "Customer web — PressLedger" }] }),
  component: CustomerWeb,
});

function CustomerWeb() {
  const { data: clients = [], isLoading } = useQuery({
    queryKey: ["clients"],
    queryFn: () => filterAll(base44.entities.Client, {}, 400),
  });

  const graph = useMemo(() => buildGraph(clients, 0.42), [clients]);
  const strongest = [...graph.links].sort((a, b) => b.strength - a.strength).slice(0, 6);
  const nameOf = (id) => clients.find((c) => c.id === id);

  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        title="Customer web"
        lead="Every account as a dot, joined by string where the details look like the same customer. Tap a dot to open its bubble."
      />

      <div className="mt-6 grid gap-5 xl:grid-cols-[1.7fr_1fr]">
        <section className="overflow-hidden card-block">
          <div className="flex items-center justify-between border-b border-ink/60 px-5 py-3.5">
            <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
              {clients.length} accounts · {graph.links.length} links
            </p>
            <div className="flex items-center gap-3 text-[10.5px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-foreground/80" /> account
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-px w-4 bg-foreground/30" /> similarity
              </span>
            </div>
          </div>
          <div className="p-3">
            {isLoading ? (
              <div className="flex h-[520px] items-center justify-center text-[13px] text-muted-foreground">
                Mapping accounts…
              </div>
            ) : (
              <CustomerConstellation nodes={graph.nodes} links={graph.links} height={520} />
            )}
          </div>
        </section>

        <div className="space-y-5">
          <section className="card-block p-5">
            <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Strongest links</h2>
            <p className="text-[11.5px] text-muted-foreground">Where two records probably belong to one customer.</p>
            <ul className="mt-3 space-y-2">
              {strongest.length === 0 && (
                <li className="text-[12px] text-muted-foreground">
                  No overlaps found yet. Links appear as names, phones or addresses start to repeat.
                </li>
              )}
              {strongest.map((l, i) => {
                const a = nameOf(l.source);
                const b = nameOf(l.target);
                if (!a || !b) return null;
                return (
                  <li key={`${l.source}-${l.target}-${i}`} className="rounded-xl border border-ink/20 px-3 py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-foreground font-mono text-[9px] text-background">
                          {initials(a.business_name || a.name)}
                        </span>
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border font-mono text-[9px] text-foreground">
                          {initials(b.business_name || b.name)}
                        </span>
                      </div>
                      <span className="font-mono text-[10.5px] text-accent">{Math.round(l.strength * 100)}%</span>
                    </div>
                    <p className="mt-2 truncate text-[12px] text-foreground">
                      {a.business_name || a.name} <span className="text-muted-foreground">and</span>{" "}
                      {b.business_name || b.name}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="card-block p-5">
            <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Largest accounts</h2>
            <ul className="mt-3 space-y-2.5">
              {[...clients]
                .sort((a, b) => Number(b.total_paid || 0) - Number(a.total_paid || 0))
                .slice(0, 5)
                .map((c) => (
                  <li key={c.id}>
                    <Link to="/clients/$clientId" params={{ clientId: c.id }} className="flex items-center gap-2.5 group">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary font-mono text-[10px] text-foreground">
                        {initials(c.business_name || c.name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[12.5px] font-medium text-foreground group-hover:text-accent">
                          {c.business_name || c.name}
                        </span>
                        <span className="block text-[10.5px] text-muted-foreground">{c.job_count || 0} jobs</span>
                      </span>
                      <span className="font-mono text-[11px] text-foreground">{naira(c.total_paid)}</span>
                    </Link>
                  </li>
                ))}
              {clients.length === 0 && <li className="text-[12px] text-muted-foreground">No accounts yet.</li>}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}