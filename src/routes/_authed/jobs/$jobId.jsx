import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { naira, shortDate } from "@/lib/format";
import JobStages from "@/components/jobs/JobStages";
import StatusPill from "@/components/StatusPill";
import RecordPaymentDialog from "@/components/accounting/RecordPaymentDialog";
import RecordExpenseDialog from "@/components/accounting/RecordExpenseDialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Banknote, MoreHorizontal, ReceiptText, User } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/_authed/jobs/$jobId")({
  head: () => ({ meta: [{ title: "Job — PressLedger" }] }),
  component: JobDetail,
});

function JobDetail() {
  const { jobId } = Route.useParams();
  const [payOpen, setPayOpen] = useState(false);
  const [expOpen, setExpOpen] = useState(false);

  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ["job", jobId],
    queryFn: () => filterAll(base44.entities.Job, { id: jobId }, 1),
  });
  const { data: payments = [] } = useQuery({
    queryKey: ["job-payments", jobId],
    queryFn: () => filterAll(base44.entities.Payment, { job_id: jobId }, 100),
  });

  if (isLoading) {
    return <div className="px-6 py-16 text-center text-[13px] text-muted-foreground">Loading job…</div>;
  }

  const job = jobs[0];
  if (!job) {
    return (
      <div className="mx-auto max-w-xl px-6 py-20 text-center">
        <p className="font-display text-2xl text-foreground">This job is not on file</p>
        <Link to="/jobs" className="mt-3 inline-block text-[12.5px] font-medium text-accent">
          Back to jobs
        </Link>
      </div>
    );
  }

  const profit = Number(job.total_value || 0) - Number(job.direct_costs || 0);
  const margin = job.total_value ? Math.round((profit / job.total_value) * 100) : 0;

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <div data-tour="job-head" className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11.5px] text-muted-foreground">{job.job_number}</span>
            <StatusPill status={job.status} />
            {job.priority === "rush" && (
              <span className="rounded-full bg-accent/10 px-2 py-[3px] text-[10px] font-medium text-accent">Rush</span>
            )}
          </div>
          <h1 className="mt-2 font-display text-[34px] font-semibold leading-tight tracking-tight text-foreground">{job.product}</h1>
          <p className="mt-1.5 text-[12.5px] text-muted-foreground">
            <Link
              to="/clients/$clientId"
              params={{ clientId: job.client_id }}
              className="font-medium text-foreground hover:text-accent"
            >
              {job.client_name}
            </Link>
            {" · "}
            {Number(job.quantity || 0).toLocaleString("en-NG")} units · received {shortDate(job.date_received)}
            {job.due_date ? ` · promised ${shortDate(job.due_date)}` : ""}
          </p>
          {job.spec_summary && <p className="mt-2 text-[12px] text-muted-foreground">{job.spec_summary}</p>}
        </div>
        <div className="rounded-block border border-ink bg-card px-4 py-2.5 text-right shadow-block-xs">
          <p className="text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">Promised</p>
          <p className="text-[12px] font-medium text-foreground">{shortDate(job.due_date)}</p>
        </div>
      </div>

      <div data-tour="job-money" className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-block border border-ink bg-panel p-4 text-panel-foreground shadow-block">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-panel-foreground/50">Job value</p>
          <p className="mt-1.5 font-display text-[25px] font-semibold leading-none">{naira(job.total_value)}</p>
        </div>
        <div className="rounded-block border border-ink bg-card p-4 shadow-block">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Received</p>
          <p className="mt-1.5 font-display text-[20px] leading-none sm:text-[24px] text-foreground">{naira(job.amount_paid)}</p>
        </div>
        <div className="rounded-block border border-ink bg-card p-4 shadow-block">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Balance</p>
          <p
            className={`mt-1.5 font-display text-[20px] leading-none sm:text-[24px] ${
              Number(job.balance) > 0 ? "text-accent" : "text-foreground"
            }`}
          >
            {naira(job.balance)}
          </p>
        </div>
        <div className="rounded-block border border-ink bg-card p-4 shadow-block">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Gross profit</p>
          <p className="mt-1.5 font-display text-[20px] leading-none sm:text-[24px] text-foreground">{naira(profit)}</p>
          <p className="mt-1 text-[10.5px] text-muted-foreground">
            costs {naira(job.direct_costs)} · {margin}% margin
          </p>
        </div>
      </div>

      {/* One clear action; the rest of the job's actions sit in More. */}
      <div data-tour="job-actions" className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <Button
          onClick={() => setPayOpen(true)}
          className="h-11 w-full bg-accent text-accent-foreground hover:bg-accent/90 sm:h-9 sm:w-auto"
        >
          <Banknote className="mr-2 h-4 w-4" /> Record payment
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="h-11 w-full sm:h-9 sm:w-auto">
              <MoreHorizontal className="mr-2 h-4 w-4" /> More
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[232px]">
            <DropdownMenuItem onClick={() => setExpOpen(true)} className="py-2.5 text-[13px]">
              <ReceiptText className="mr-2 h-4 w-4" /> Add job expense
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="py-2.5 text-[13px]">
              <Link to="/clients/$clientId" params={{ clientId: job.client_id }}>
                <User className="mr-2 h-4 w-4" /> Open client profile
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.45fr_1fr]">
        <section data-tour="job-stages" className="card-block p-5">
          <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Production</h2>
          <p className="text-[11.5px] text-muted-foreground">
            {job.workflow_name || "Standard"} · stage by stage
          </p>
          <JobStages job={job} />
        </section>

        <div className="space-y-5">
          <section data-tour="job-payments" className="card-block">
            <div className="border-b border-ink/60 px-5 py-4">
              <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Payments</h2>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5 text-[9px] uppercase tracking-[0.12em]">Ref</TableHead>
                  <TableHead className="text-[9px] uppercase tracking-[0.12em]">Date</TableHead>
                  <TableHead className="pr-5 text-right text-[9px] uppercase tracking-[0.12em]">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="py-8 text-center text-[12px] text-muted-foreground">
                      Nothing received against this job yet.
                    </TableCell>
                  </TableRow>
                )}
                {payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="pl-5 font-mono text-[11px]">{p.payment_number}</TableCell>
                    <TableCell className="text-[11px] text-muted-foreground">{shortDate(p.date_received)}</TableCell>
                    <TableCell className="pr-5 text-right font-mono text-[11.5px]">{naira(p.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>

          {job.notes && (
            <section className="card-block p-5">
              <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Notes</h2>
              <p className="mt-2 whitespace-pre-wrap text-[12.5px] leading-relaxed text-muted-foreground">
                {job.notes}
              </p>
            </section>
          )}
        </div>
      </div>

      <RecordPaymentDialog
        open={payOpen}
        onOpenChange={setPayOpen}
        presetClientId={job.client_id}
        presetJobId={job.id}
      />
      <RecordExpenseDialog open={expOpen} onOpenChange={setExpOpen} presetJobId={job.id} />
    </div>
  );
}