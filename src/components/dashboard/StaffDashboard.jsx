import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowUpRight, Banknote, Check, Loader2, Plus, ReceiptText, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { listMyWork, submitStage } from "@/lib/stage-fns";
import { stageIsOpen } from "@/lib/permissions";
import { naira, shortDate } from "@/lib/format";
import StatCard from "@/components/dashboard/StatCard";
import StatusPill from "@/components/StatusPill";
import RecordPaymentDialog from "@/components/accounting/RecordPaymentDialog";
import RecordExpenseDialog from "@/components/accounting/RecordExpenseDialog";

function QuickAction({ to, label, icon: Icon, onClick, primary = false }) {
  const className = primary
    ? "flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-accent bg-accent px-4 text-[13.5px] font-bold text-accent-foreground transition-colors hover:bg-accent/90"
    : "flex h-[62px] flex-col items-center justify-center gap-1.5 rounded-xl border border-ink bg-card px-2 text-[11.5px] font-bold text-foreground transition-colors hover:border-ink-soft hover:bg-secondary";
  const inner = primary ? (
    <>
      <Icon className="h-4 w-4" strokeWidth={2.2} />
      {label}
    </>
  ) : (
    <>
      <Icon className="h-[17px] w-[17px]" strokeWidth={2} />
      <span className="leading-none">{label}</span>
    </>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={className}>
        {inner}
      </button>
    );
  }
  return (
    <Link to={to} className={className}>
      {inner}
    </Link>
  );
}

export default function StaffDashboard() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const load = useServerFn(listMyWork);
  const send = useServerFn(submitStage);
  const [payOpen, setPayOpen] = useState(false);
  const [expOpen, setExpOpen] = useState(false);
  const [busy, setBusy] = useState("");

  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ["my-work", user?.id],
    queryFn: () => load(),
    enabled: Boolean(user?.id),
  });

  const tasks = useMemo(
    () => jobs.flatMap((job) => (job.stages || []).map((stage) => ({ ...stage, job }))),
    [jobs],
  );

  const open = tasks.filter((t) => stageIsOpen(t));
  const inProgress = open.filter((t) => t.status === "in_progress");
  const awaiting = tasks.filter((t) => t.status === "awaiting_approval");
  const done = tasks.filter((t) => t.status === "completed");

  const ordered = [...open].sort((a, b) => {
    const rush = (b.job.priority === "rush" ? 1 : 0) - (a.job.priority === "rush" ? 1 : 0);
    if (rush) return rush;
    return String(a.job.due_date || "9999").localeCompare(String(b.job.due_date || "9999"));
  });
  const recentDone = [...done].sort((a, b) => String(b.completed_on || "").localeCompare(String(a.completed_on || ""))).slice(0, 4);

  const markDone = async (task) => {
    setBusy(`${task.job.id}-${task.index}`);
    try {
      await send({ data: { job_id: task.job.id, index: task.index } });
      toast.success("Sent for admin approval.");
      await queryClient.invalidateQueries();
    } catch (error) {
      toast.error(error?.message || "That did not go through.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        {new Date().toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long" })}
      </p>
      <h1
        data-tour="dash-head"
        className="mt-1.5 font-display text-[34px] leading-[1.05] tracking-tight text-foreground sm:text-[40px]"
      >
        Your work today
      </h1>
      <p className="mt-2 max-w-lg text-[13.5px] leading-relaxed text-muted-foreground">
        The stages the shop has given you, in the order they need doing.
      </p>

      <div data-tour="dash-quick" className="mt-6 space-y-2">
        <QuickAction to="/jobs/new" label="New job" icon={Plus} primary />
        <div className="grid grid-cols-3 gap-2">
          <QuickAction to="/clients/new" label="New client" icon={UserPlus} />
          <QuickAction label="Payment" icon={Banknote} onClick={() => setPayOpen(true)} />
          <QuickAction label="Expense" icon={ReceiptText} onClick={() => setExpOpen(true)} />
        </div>
      </div>

      <div data-tour="dash-stats" className="mt-7 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="My tasks" value={open.length} hint={`${jobs.length} job${jobs.length === 1 ? "" : "s"} assigned`} />
        <StatCard label="In progress" value={inProgress.length} hint="Open stages on your list" />
        <StatCard
          label="Awaiting approval"
          value={awaiting.length}
          hint="Marked done, waiting on an admin"
          accent={awaiting.length > 0}
        />
        <StatCard label="Completed" value={done.length} hint="Stages you have finished" />
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        <section data-tour="staff-tasks" className="rounded-2xl border border-border/70 bg-card">
          <div className="flex items-center justify-between border-b border-border/70 px-5 py-4">
            <div>
              <h2 className="font-display text-[19px] leading-tight text-foreground">My tasks</h2>
              <p className="text-[11.5px] text-muted-foreground">Rush work first, then whatever is due soonest</p>
            </div>
            <Link to="/jobs" className="inline-flex items-center gap-1 text-[12px] font-medium text-foreground/70 hover:text-foreground">
              All jobs <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {isLoading ? (
            <p className="px-5 py-8 text-center text-[12.5px] text-muted-foreground">Loading your tasks…</p>
          ) : ordered.length === 0 ? (
            <p className="px-5 py-10 text-center text-[12.5px] text-muted-foreground">
              Nothing assigned to you right now. An admin assigns stages from a job.
            </p>
          ) : (
            <ul className="divide-y divide-border/60">
              {ordered.slice(0, 6).map((task) => (
                <li key={`${task.job.id}-${task.index}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        to="/jobs/$jobId"
                        params={{ jobId: task.job.id }}
                        className="font-mono text-[11px] text-muted-foreground hover:text-accent"
                      >
                        {task.job.job_number}
                      </Link>
                      {task.job.priority === "rush" && (
                        <span className="rounded-full bg-accent/10 px-2 py-[2px] text-[9.5px] font-medium text-accent">Rush</span>
                      )}
                      <StatusPill status={task.status} kind="stage" />
                    </div>
                    <p className="mt-0.5 truncate text-[13px] font-medium text-foreground">
                      {task.name} · {task.job.product}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {task.job.client_name} · due {shortDate(task.job.due_date)} · {naira(task.job.total_value)}
                    </p>
                    {task.review_note && (
                      <p className={`mt-1 text-[10.5px] ${task.completed_on ? "text-success" : "text-destructive"}`}>
                        {task.completed_on ? task.review_note : `Sent back: ${task.review_note}`}
                      </p>
                    )}
                  </div>
                  <div className="flex w-full items-center gap-1.5 sm:w-auto">
                    <Button size="sm" variant="ghost" asChild className="h-10 flex-1 sm:h-8 sm:flex-none">
                      <Link to="/jobs/$jobId" params={{ jobId: task.job.id }}>
                        Open
                      </Link>
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => markDone(task)}
                      disabled={busy === `${task.job.id}-${task.index}`}
                      className="h-10 flex-1 bg-accent text-accent-foreground hover:bg-accent/90 sm:h-8 sm:flex-none"
                    >
                      {busy === `${task.job.id}-${task.index}` ? (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      Mark done
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {ordered.length > 6 && (
            <div className="border-t border-border/60 px-5 py-2.5 text-[11.5px] text-muted-foreground">
              <Link to="/tasks" className="font-medium text-foreground/70 hover:text-foreground">
                {ordered.length - 6} more on your list — see all tasks
              </Link>
            </div>
          )}
        </section>

        <div className="space-y-5">
          <section data-tour="staff-waiting" className="rounded-2xl border border-border/70 bg-card">
            <div className="border-b border-border/70 px-5 py-4">
              <h2 className="font-display text-[19px] leading-tight text-foreground">Waiting on an admin</h2>
              <p className="text-[11.5px] text-muted-foreground">Work you have marked done</p>
            </div>
            <ul className="divide-y divide-border/60">
              {awaiting.length === 0 && (
                <li className="px-5 py-8 text-center text-[12.5px] text-muted-foreground">Nothing waiting.</li>
              )}
              {awaiting.map((task) => (
                <li key={`${task.job.id}-${task.index}`} className="px-5 py-3">
                  <p className="text-[12.5px] font-medium text-foreground">
                    {task.name} · {task.job.job_number}
                  </p>
                  <p className="text-[10.5px] text-muted-foreground">
                    {task.job.product} · submitted {shortDate(task.submitted_on)}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section data-tour="staff-done" className="rounded-2xl border border-border/70 bg-card">
            <div className="border-b border-border/70 px-5 py-4">
              <h2 className="font-display text-[19px] leading-tight text-foreground">Recently completed</h2>
              <p className="text-[11.5px] text-muted-foreground">Your last stages that were approved</p>
            </div>
            <ul className="divide-y divide-border/60">
              {recentDone.length === 0 && (
                <li className="px-5 py-8 text-center text-[12.5px] text-muted-foreground">Nothing approved yet.</li>
              )}
              {recentDone.map((task) => (
                <li key={`${task.job.id}-${task.index}`} className="flex items-center justify-between px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-medium text-foreground">
                      {task.name} · {task.job.job_number}
                    </p>
                    <p className="text-[10.5px] text-muted-foreground">{task.job.client_name}</p>
                  </div>
                  <span className="font-mono text-[10.5px] text-muted-foreground">{shortDate(task.completed_on)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <RecordPaymentDialog open={payOpen} onOpenChange={setPayOpen} />
      <RecordExpenseDialog open={expOpen} onOpenChange={setExpOpen} />
    </div>
  );
}