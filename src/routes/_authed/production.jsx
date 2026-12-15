import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { updateJobStage } from "@/lib/server-fns";
import { submitStage } from "@/lib/stage-fns";
import { useAuth } from "@/lib/AuthContext";
import { can, isAdmin, isMyStage, stageIsOpen } from "@/lib/permissions";
import ReviewStageDialog from "@/components/dashboard/ReviewStageDialog";
import PageHeader from "@/components/PageHeader";
import StatusPill from "@/components/StatusPill";
import { naira, shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/production")({
  head: () => ({ meta: [{ title: "Production — PressLedger" }] }),
  component: ProductionPage,
});

function ProductionPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const advance = useServerFn(updateJobStage);
  const sendForApproval = useServerFn(submitStage);
  const [busy, setBusy] = useState("");
  const [review, setReview] = useState(null);
  const admin = isAdmin(user);

  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => filterAll(base44.entities.Job, {}, 400),
  });

  const active = jobs.filter((j) => !["delivered", "cancelled"].includes(j.status));
  const vendorStages = [];
  const approvalJobs = [];
  active.forEach((job) => {
    (job.stages || []).forEach((stage, index) => {
      if (stage.status === "outsourced") vendorStages.push({ job, stage, index });
      if (stage.status === "awaiting_approval") approvalJobs.push({ job, stage, index });
    });
  });

  const submitDone = async (job, index) => {
    setBusy(`${job.id}-${index}`);
    try {
      await sendForApproval({ data: { job_id: job.id, index } });
      toast.success("Sent to an admin for approval.");
      await queryClient.invalidateQueries();
    } catch (error) {
      toast.error(error?.message || "That did not go through.");
    } finally {
      setBusy("");
    }
  };

  const step = async (job, index, status) => {
    setBusy(`${job.id}-${index}`);
    try {
      await advance({ data: { job_id: job.id, index, status } });
      toast.success(`${job.job_number} updated.`);
      await queryClient.invalidateQueries();
    } catch (error) {
      toast.error(error?.message || "That update did not save.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        title="Production"
        lead="What is on the floor right now, who has it, and what is waiting on the client."
      />

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <section data-tour="production-board" className="space-y-3">
          {isLoading && <p className="text-[13px] text-muted-foreground">Loading the floor…</p>}
          {!isLoading && active.length === 0 && (
            <div className="rounded-block border border-dashed border-ink/40 bg-card/50 py-14 text-center">
              <p className="text-[13px] text-muted-foreground">Nothing in production.</p>
              <Link to="/jobs/new" className="mt-2 inline-block text-[12.5px] font-medium text-accent">
                Start a job
              </Link>
            </div>
          )}
          {active.map((job) => {
            const stages = job.stages || [];
            const doneCount = stages.filter((s) => s.status === "completed").length;
            const nextIndex = stages.findIndex((s) => s.status !== "completed");
            const next = nextIndex >= 0 ? stages[nextIndex] : null;
            const pct = stages.length ? Math.round((doneCount / stages.length) * 100) : 0;
            return (
              <article key={job.id} className="card-block p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        to="/jobs/$jobId"
                        params={{ jobId: job.id }}
                        className="font-mono text-[11px] text-muted-foreground hover:text-accent"
                      >
                        {job.job_number}
                      </Link>
                      <StatusPill status={job.status} />
                      {job.priority === "rush" && (
                        <span className="rounded-full bg-accent/10 px-2 py-[2px] text-[9.5px] font-medium text-accent">
                          Rush
                        </span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-[13.5px] font-medium text-foreground">
                      {job.product} · {job.client_name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {job.current_stage || "—"}
                      {job.due_date ? ` · promised ${shortDate(job.due_date)}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-[11.5px] text-foreground">{naira(job.total_value)}</p>
                    <p className="text-[10.5px] text-muted-foreground">
                      {doneCount}/{stages.length} stages
                    </p>
                  </div>
                </div>

                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-md bg-secondary">
                  <div className="h-full rounded-md bg-accent transition-all" style={{ width: `${pct}%` }} />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {stages.map((s, i) => (
                    <span
                      key={`${s.name}-${i}`}
                      className={cn(
                        "rounded-lg border px-2 py-[1px] text-[9.5px] font-bold uppercase tracking-[0.06em]",
                        s.status === "completed"
                          ? "border-success/35 bg-success/12 text-success"
                          : i === nextIndex
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-ink bg-secondary text-muted-foreground",
                      )}
                    >
                      {s.name}
                    </span>
                  ))}
                </div>

                {next && admin && (
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      onClick={() => step(job, nextIndex, next.status === "pending" ? "in_progress" : "completed")}
                      disabled={busy === `${job.id}-${nextIndex}`}
                      className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-accent bg-accent px-3 text-[12.5px] font-bold text-accent-foreground transition-all hover:opacity-95 disabled:opacity-60 sm:h-8 sm:w-auto sm:text-[11px]"
                    >
                      {busy === `${job.id}-${nextIndex}` && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {next.status === "pending" ? `Start ${next.name}` : `Finish ${next.name}`}
                    </button>
                    <button
                      type="button"
                      onClick={() => step(job, nextIndex, "awaiting_approval")}
                      className="h-9 w-full rounded-lg border border-ink bg-card px-3 text-[11.5px] font-semibold text-muted-foreground transition-colors hover:border-ink-soft hover:bg-secondary hover:text-foreground sm:h-8 sm:w-auto sm:text-[11px]"
                    >
                      Needs client approval
                    </button>
                  </div>
                )}
                {next && !admin && (isMyStage(next, user) || can(user, "stages.move_any")) && stageIsOpen(next) && (
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={() => submitDone(job, nextIndex)}
                      disabled={busy === `${job.id}-${nextIndex}`}
                      className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-accent bg-accent px-3 text-[12.5px] font-bold text-accent-foreground transition-all hover:opacity-95 disabled:opacity-60 sm:h-8 sm:w-auto sm:text-[11px]"
                    >
                      {busy === `${job.id}-${nextIndex}` && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      I've finished {next.name}
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </section>

        <div className="space-y-5">
          <section data-tour="prod-vendors" className="card-block p-5">
            <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Out with vendors</h2>
            <ul className="mt-3 space-y-2">
              {vendorStages.length === 0 && <li className="text-[12px] text-muted-foreground">Nothing outsourced.</li>}
              {vendorStages.map(({ job, stage }) => (
                <li key={`${job.id}-${stage.name}`} className="rounded-xl border border-ink/20 px-3 py-2">
                  <p className="text-[12.5px] font-medium text-foreground">{stage.vendor_name || "Vendor not named"}</p>
                  <p className="text-[10.5px] text-muted-foreground">
                    {job.job_number} · {stage.name}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section data-tour="prod-approvals" className="card-block p-5">
            <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Waiting on approval</h2>
            <ul className="mt-3 space-y-2">
              {approvalJobs.length === 0 && <li className="text-[12px] text-muted-foreground">Nothing waiting.</li>}
              {approvalJobs.map(({ job, stage, index }) => (
                <li key={`${job.id}-${stage.name}-a`} className="flex items-center justify-between gap-2 rounded-xl border border-ink/20 px-3 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] font-medium text-foreground">{job.client_name}</p>
                    <p className="text-[10.5px] text-muted-foreground">
                      {job.job_number} · {stage.name}
                    </p>
                  </div>
                  {admin ? (
                    <button
                      type="button"
                      onClick={() => setReview({ item: { job, stage, index }, mode: "approve" })}
                      className="shrink-0 rounded-md border border-ink bg-card px-2.5 py-1 text-[10.5px] font-bold shadow-block-xs hover:bg-secondary"
                    >
                      Review
                    </button>
                  ) : (
                    <span className="shrink-0 text-[10.5px] text-warning">Waiting on an admin</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <ReviewStageDialog
        item={review?.item}
        mode={review?.mode || "approve"}
        open={Boolean(review)}
        onOpenChange={(next) => !next && setReview(null)}
        onDone={() => queryClient.invalidateQueries()}
      />
    </div>
  );
}