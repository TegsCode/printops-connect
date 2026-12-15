import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { filterAll, todayISO } from "@/lib/data";
import { shortDate } from "@/lib/format";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const DAY = 86400000;
const isClosed = (stage) => ["won", "lost"].includes(String(stage || "").toLowerCase());
const daysLate = (due) => {
  if (!due) return 0;
  const time = new Date(due).getTime();
  if (Number.isNaN(time)) return 0;
  return Math.max(0, Math.floor((Date.now() - time) / DAY));
};
const nameOf = (...values) => values.find(Boolean) || "Unassigned";

export default function FollowUpCompliance() {
  const { data: tasks = [], isLoading: tasksLoading } = useQuery({
    queryKey: ["report-follow-up-tasks"],
    queryFn: () => filterAll(base44.entities.Task, {}, 500),
  });
  const { data: deals = [], isLoading: dealsLoading } = useQuery({
    queryKey: ["report-opportunities"],
    queryFn: () => filterAll(base44.entities.Opportunity, {}, 500),
  });

  const today = todayISO();

  const report = useMemo(() => {
    const byPerson = new Map();
    const overdue = [];

    const add = (name, key) => {
      const entry = byPerson.get(name) || { name, due: 0, onTime: 0, late: 0, open: 0 };
      entry[key] += 1;
      entry.due += 1;
      byPerson.set(name, entry);
    };

    tasks.forEach((task) => {
      if (!task.due_date || task.due_date > today || task.status === "cancelled") return;
      const name = nameOf(task.assignee_name, task.assignee_email);
      if (task.completed_on) {
        add(name, task.completed_on <= task.due_date ? "onTime" : "late");
      } else {
        add(name, "open");
        overdue.push({
          id: task.id,
          title: task.title || "Task",
          kind: "Task",
          person: name,
          due: task.due_date,
          days: daysLate(task.due_date),
        });
      }
    });

    deals.forEach((deal) => {
      if (!deal.next_step_date || deal.next_step_date > today || isClosed(deal.stage)) return;
      const name = nameOf(deal.owner_name, deal.owner_email);
      const last = deal.last_contact_date || "";
      if (last && last >= deal.next_step_date) {
        add(name, last === deal.next_step_date ? "onTime" : "late");
      } else {
        add(name, "open");
        overdue.push({
          id: deal.id,
          title: deal.title || deal.lead_name || deal.client_name || "Lead",
          kind: deal.client_id ? "Client" : "Lead",
          person: name,
          due: deal.next_step_date,
          days: daysLate(deal.next_step_date),
        });
      }
    });

    const people = [...byPerson.values()].sort((a, b) => b.open - a.open || b.due - a.due);
    const totals = people.reduce(
      (sum, entry) => ({
        due: sum.due + entry.due,
        onTime: sum.onTime + entry.onTime,
        late: sum.late + entry.late,
        open: sum.open + entry.open,
      }),
      { due: 0, onTime: 0, late: 0, open: 0 },
    );

    return {
      people,
      totals,
      overdue: overdue
        .filter((item) => item.days > 0)
        .sort((a, b) => b.days - a.days)
        .slice(0, 6),
    };
  }, [tasks, deals, today]);

  const loading = tasksLoading || dealsLoading;

  return (
    <section className="rounded-2xl border border-border/70 bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-[19px] leading-tight text-foreground">Follow-up compliance</h2>
          <p className="text-[11.5px] text-muted-foreground">Tasks and leads whose follow-up date has arrived.</p>
        </div>
        <span className="rounded-pill border border-ink bg-secondary px-2.5 py-[2px] text-[9.5px] font-semibold uppercase tracking-wide text-muted-foreground">
          {report.totals.due} due
        </span>
      </div>

      {loading ? (
        <p className="mt-4 text-[12px] text-muted-foreground">Loading follow-ups…</p>
      ) : report.totals.due === 0 ? (
        <p className="mt-4 text-[12px] text-muted-foreground">No follow-ups are due yet.</p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-border/70 bg-secondary/40 px-3 py-2.5">
              <p className="text-[9.5px] uppercase tracking-[0.1em] text-muted-foreground">On time</p>
              <p className="mt-0.5 font-mono text-[20px] font-semibold text-success">{report.totals.onTime}</p>
            </div>
            <div className="rounded-xl border border-border/70 bg-secondary/40 px-3 py-2.5">
              <p className="text-[9.5px] uppercase tracking-[0.1em] text-muted-foreground">Late</p>
              <p className="mt-0.5 font-mono text-[20px] font-semibold text-destructive">{report.totals.late}</p>
            </div>
            <div className="rounded-xl border border-border/70 bg-secondary/40 px-3 py-2.5">
              <p className="text-[9.5px] uppercase tracking-[0.1em] text-muted-foreground">Still open</p>
              <p className="mt-0.5 font-mono text-[20px] font-semibold text-warning">{report.totals.open}</p>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-0 text-[9px] uppercase tracking-[0.12em]">Person</TableHead>
                  <TableHead className="text-right text-[9px] uppercase tracking-[0.12em]">Due</TableHead>
                  <TableHead className="text-right text-[9px] uppercase tracking-[0.12em]">On time</TableHead>
                  <TableHead className="text-right text-[9px] uppercase tracking-[0.12em]">Late</TableHead>
                  <TableHead className="pr-0 text-right text-[9px] uppercase tracking-[0.12em]">Open</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.people.map((entry) => (
                  <TableRow key={entry.name}>
                    <TableCell className="py-2 pl-0 text-[12px] text-foreground">{entry.name}</TableCell>
                    <TableCell className="py-2 text-right font-mono text-[11.5px] text-muted-foreground">{entry.due}</TableCell>
                    <TableCell className="py-2 text-right font-mono text-[11.5px] text-success">{entry.onTime}</TableCell>
                    <TableCell className="py-2 text-right font-mono text-[11.5px] text-destructive">{entry.late}</TableCell>
                    <TableCell className="py-2 pr-0 text-right font-mono text-[11.5px] text-warning">{entry.open}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {report.overdue.length > 0 && (
            <div className="mt-4 border-t border-border/70 pt-3">
              <p className="label-eyebrow">Most overdue</p>
              <ul className="mt-2 divide-y divide-border/50">
                {report.overdue.map((item) => (
                  <li key={`${item.kind}-${item.id}`} className="flex items-start justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-medium text-foreground">{item.title}</p>
                      <p className="truncate text-[10.5px] text-muted-foreground">
                        {item.kind} · {item.person} · due {shortDate(item.due)}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-[12px] font-semibold text-destructive">{item.days}d late</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}