import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import PageHeader from "@/components/PageHeader";
import StatusPill from "@/components/StatusPill";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { naira, shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/jobs/")({
  validateSearch: (search) => ({
    view: typeof search.view === "string" ? search.view : undefined,
  }),
  head: () => ({ meta: [{ title: "Jobs — PressLedger" }] }),
  component: JobsPage,
});

const VIEWS = [
  { key: "all", label: "All jobs" },
  { key: "active", label: "Active" },
  { key: "approval", label: "Awaiting approval" },
  { key: "ready", label: "Ready" },
  { key: "overdue", label: "Overdue" },
  { key: "owed", label: "With balance" },
  { key: "delivered", label: "Delivered" },
];

function JobsPage() {
  const navigate = useNavigate();
  const { view: askedView } = Route.useSearch();
  const [view, setView] = useState("all");
  const [term, setTerm] = useState("");

  // A count tapped on the dashboard opens this page already filtered.
  useEffect(() => {
    if (askedView && VIEWS.some((v) => v.key === askedView)) setView(askedView);
  }, [askedView]);
  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => filterAll(base44.entities.Job, {}, 400),
  });

  const today = new Date().toISOString().slice(0, 10);

  const visible = useMemo(() => {
    const q = term.trim().toLowerCase();
    return jobs
      .filter((j) => {
        if (q) {
          const hay = `${j.job_number} ${j.client_name} ${j.product} ${j.current_stage}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        if (view === "active") return !["delivered", "cancelled"].includes(j.status);
        if (view === "approval") return j.status === "awaiting_approval";
        if (view === "ready") return j.status === "ready";
        if (view === "delivered") return j.status === "delivered";
        if (view === "owed") return Number(j.balance || 0) > 0;
        if (view === "overdue")
          return Boolean(j.due_date) && j.due_date < today && !["delivered", "cancelled"].includes(j.status);
        return true;
      })
      .sort((a, b) => String(b.job_number).localeCompare(String(a.job_number)));
  }, [jobs, view, term, today]);

  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        title="Jobs"
        lead="Every order is its own job, with its own workflow, costs and balance."
        action={
          <Link
            to="/jobs/new"
            className="inline-flex items-center gap-2 rounded-lg border border-primary bg-primary px-3.5 py-2 text-[12.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" /> New job
          </Link>
        }
      />

      <div data-tour="jobs-views" className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Phones swipe one row of filters instead of wrapping them over three. */}
        <div className="-mx-5 flex gap-1.5 overflow-x-auto px-5 pb-1 [&::-webkit-scrollbar]:hidden sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">
          {VIEWS.map((v) => (
            <button
              key={v.key}
              type="button"
              onClick={() => setView(v.key)}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-2 text-[12.5px] font-medium transition-colors sm:py-1.5",
                view === v.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-ink bg-card text-muted-foreground hover:bg-secondary hover:text-foreground",
              )}
            >
              {v.label}
            </button>
          ))}
        </div>
        <div className="relative sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            data-tour="jobs-search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Job number, client, product"
            className="h-10 pl-9"
          />
        </div>
      </div>

      <div data-tour="job-list" className="mt-5 overflow-hidden card-block">
        {/* Phones get one card per job instead of a six-column table. */}
        <div className="sm:hidden">
          {isLoading && <p className="px-4 py-10 text-center text-[12.5px] text-muted-foreground">Loading jobs…</p>}
          {!isLoading && visible.length === 0 && (
            <div className="px-4 py-12 text-center">
              <p className="text-[13px] text-muted-foreground">No jobs in this view yet.</p>
              <Link to="/jobs/new" className="mt-2 inline-block text-[12.5px] font-medium text-accent">
                Create the first job
              </Link>
            </div>
          )}
          <div className="divide-y divide-ink/60">
            {visible.map((j) => (
              <Link key={j.id} to="/jobs/$jobId" params={{ jobId: j.id }} className="block px-4 py-3 active:bg-secondary/60">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[10.5px] text-muted-foreground">{j.job_number}</p>
                    <p className="truncate text-[13.5px] font-medium text-foreground">{j.client_name}</p>
                    <p className="truncate text-[11.5px] text-muted-foreground">
                      {j.product} · {j.quantity?.toLocaleString?.("en-NG") || j.quantity}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-mono text-[12px] text-foreground">
                      {Number(j.balance) > 0 ? naira(j.balance) : "Settled"}
                    </p>
                    <p className="text-[10.5px] text-muted-foreground">due {shortDate(j.due_date)}</p>
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <StatusPill status={j.status} />
                  <span className="truncate text-[10.5px] text-muted-foreground">{j.current_stage || "—"}</span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="hidden sm:block">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-5 text-[10px] uppercase tracking-[0.12em]">Job</TableHead>
              <TableHead className="text-[10px] uppercase tracking-[0.12em]">Client</TableHead>
              <TableHead className="text-[10px] uppercase tracking-[0.12em]">Stage</TableHead>
              <TableHead className="text-[10px] uppercase tracking-[0.12em]">Due</TableHead>
              <TableHead className="text-right text-[10px] uppercase tracking-[0.12em]">Value</TableHead>
              <TableHead className="pr-5 text-right text-[10px] uppercase tracking-[0.12em]">Balance</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-[12.5px] text-muted-foreground">
                  Loading jobs…
                </TableCell>
              </TableRow>
            )}
            {!isLoading && visible.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-12 text-center">
                  <p className="text-[13px] text-muted-foreground">No jobs in this view yet.</p>
                  <Link to="/jobs/new" className="mt-2 inline-block text-[12.5px] font-medium text-accent">
                    Create the first job
                  </Link>
                </TableCell>
              </TableRow>
            )}
            {visible.map((j) => (
              <TableRow
                key={j.id}
                onClick={() => navigate({ to: "/jobs/$jobId", params: { jobId: j.id } })}
                className="cursor-pointer transition-colors hover:bg-secondary/60"
              >
                <TableCell className="pl-5">
                  <Link
                    to="/jobs/$jobId"
                    params={{ jobId: j.id }}
                    onClick={(event) => event.stopPropagation()}
                    className="font-mono text-[11.5px] hover:text-accent"
                  >
                    {j.job_number}
                  </Link>
                  <p className="mt-0.5 text-[10.5px] text-muted-foreground">{shortDate(j.date_received)}</p>
                </TableCell>
                <TableCell>
                  <p className="text-[13px] font-medium text-foreground">{j.client_name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {j.product} · {j.quantity?.toLocaleString?.("en-NG") || j.quantity}
                  </p>
                </TableCell>
                <TableCell>
                  <StatusPill status={j.status} />
                  <p className="mt-1 text-[10.5px] text-muted-foreground">{j.current_stage || "—"}</p>
                </TableCell>
                <TableCell className="text-[11.5px] text-muted-foreground">{shortDate(j.due_date)}</TableCell>
                <TableCell className="text-right font-mono text-[11.5px]">{naira(j.total_value)}</TableCell>
                <TableCell className="pr-5 text-right font-mono text-[11.5px]">
                  <span className={Number(j.balance) > 0 ? "font-medium text-foreground" : "text-muted-foreground"}>
                    {Number(j.balance) > 0 ? naira(j.balance) : "Settled"}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        </div>
      </div>
    </div>
  );
}