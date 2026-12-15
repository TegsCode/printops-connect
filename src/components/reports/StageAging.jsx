import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { shortDate } from "@/lib/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const DAY = 86400000;
const isClosed = (stage) => ["won", "lost"].includes(String(stage || "").toLowerCase());
const daysSince = (value) => {
  if (!value) return 0;
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return 0;
  return Math.max(0, Math.floor((Date.now() - time) / DAY));
};
const person = (deal) => deal.owner_name || deal.owner_email || "Unassigned";

export default function StageAging() {
  const { data: deals = [], isLoading } = useQuery({
    queryKey: ["report-opportunities"],
    queryFn: () => filterAll(base44.entities.Opportunity, {}, 500),
  });

  const open = useMemo(() => deals.filter((deal) => !isClosed(deal.stage)), [deals]);

  const stages = useMemo(() => {
    const map = new Map();
    open.forEach((deal) => {
      const name = deal.stage || "No stage";
      const days = daysSince(deal.stage_since || deal.created_date);
      const entry = map.get(name) || { name, count: 0, total: 0, longest: 0 };
      entry.count += 1;
      entry.total += days;
      entry.longest = Math.max(entry.longest, days);
      map.set(name, entry);
    });
    return [...map.values()]
      .map((entry) => ({ ...entry, average: Math.round(entry.total / entry.count) }))
      .sort((a, b) => b.average - a.average);
  }, [open]);

  const longest = useMemo(
    () =>
      [...open]
        .map((deal) => ({ ...deal, days: daysSince(deal.stage_since || deal.created_date) }))
        .sort((a, b) => b.days - a.days)
        .slice(0, 5),
    [open],
  );

  return (
    <section className="rounded-2xl border border-border/70 bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-[19px] leading-tight text-foreground">Days stuck in each stage</h2>
          <p className="text-[11.5px] text-muted-foreground">Open leads only, counted from the day they entered the stage.</p>
        </div>
        <span className="rounded-pill border border-ink bg-secondary px-2.5 py-[2px] text-[9.5px] font-semibold uppercase tracking-wide text-muted-foreground">
          {open.length} open
        </span>
      </div>

      {isLoading ? (
        <p className="mt-4 text-[12px] text-muted-foreground">Loading leads…</p>
      ) : stages.length === 0 ? (
        <p className="mt-4 text-[12px] text-muted-foreground">No open leads in a pipeline yet.</p>
      ) : (
        <>
          <div className="mt-3 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-0 text-[9px] uppercase tracking-[0.12em]">Stage</TableHead>
                  <TableHead className="text-right text-[9px] uppercase tracking-[0.12em]">Leads</TableHead>
                  <TableHead className="text-right text-[9px] uppercase tracking-[0.12em]">Average</TableHead>
                  <TableHead className="pr-0 text-right text-[9px] uppercase tracking-[0.12em]">Longest</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stages.map((stage) => (
                  <TableRow key={stage.name}>
                    <TableCell className="py-2 pl-0 text-[12.5px] text-foreground">{stage.name}</TableCell>
                    <TableCell className="py-2 text-right font-mono text-[11.5px] text-muted-foreground">{stage.count}</TableCell>
                    <TableCell className="py-2 text-right font-mono text-[11.5px] text-foreground">{stage.average}d</TableCell>
                    <TableCell className="py-2 pr-0 text-right font-mono text-[11.5px] text-muted-foreground">{stage.longest}d</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="mt-4 border-t border-border/70 pt-3">
            <p className="label-eyebrow">Stuck longest</p>
            <ul className="mt-2 divide-y divide-border/50">
              {longest.map((deal) => (
                <li key={deal.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-medium text-foreground">
                      {deal.title || deal.lead_name || deal.client_name || "Lead"}
                    </p>
                    <p className="truncate text-[10.5px] text-muted-foreground">
                      {deal.stage || "No stage"} · {person(deal)} · since {shortDate(deal.stage_since || deal.created_date)}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[12px] font-semibold text-accent">{deal.days}d</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}