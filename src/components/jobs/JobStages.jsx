import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Check, Clock, Loader2 } from "lucide-react";
import { updateJobStage } from "@/lib/server-fns";
import { submitStage } from "@/lib/stage-fns";
import { listTeamDirectory } from "@/lib/team-fns";
import { can, isAdmin, isMyStage, stageIsOpen } from "@/lib/permissions";
import { naira } from "@/lib/format";
import { useAuth } from "@/lib/AuthContext";
import StatusPill from "@/components/StatusPill";
import { Button } from "@/components/ui/button";
import FieldSelect from "@/components/ui/field-select";
import { cn } from "@/lib/utils";

const STATUSES = [
  "pending",
  "in_progress",
  "awaiting_approval",
  "awaiting_materials",
  "outsourced",
  "completed",
  "redo",
  "on_hold",
];

export default function JobStages({ job }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const updateStage = useServerFn(updateJobStage);
  const sendForApproval = useServerFn(submitStage);
  const loadDirectory = useServerFn(listTeamDirectory);
  const [busy, setBusy] = useState("");

  const admin = isAdmin(user);
  const canMoveAny = can(user, "stages.move_any");
  const { data: directory = [] } = useQuery({
    queryKey: ["team-directory"],
    queryFn: () => loadDirectory(),
    enabled: admin,
  });

  const refresh = async () => queryClient.invalidateQueries();

  const update = async (index, patch) => {
    setBusy(`${index}-${patch.status || "edit"}`);
    try {
      await updateStage({ data: { job_id: job.id, index, ...patch } });
      toast.success("Production stage updated.");
      await refresh();
    } catch (error) {
      toast.error(error?.message || "That update did not go through.");
    } finally {
      setBusy("");
    }
  };

  const markDone = async (index) => {
    setBusy(`${index}-done`);
    try {
      await sendForApproval({ data: { job_id: job.id, index } });
      toast.success("Sent to an admin for approval.");
      await refresh();
    } catch (error) {
      toast.error(error?.message || "That did not go through.");
    } finally {
      setBusy("");
    }
  };

  // The stage the job is actually waiting on, so it can be finished without
  // scrolling the whole list.
  const stages = job.stages || [];
  const nextIndex = stages.findIndex((s) => s.status !== "completed");
  const nextStage = nextIndex >= 0 ? stages[nextIndex] : null;
  const canMoveNext =
    nextStage && stageIsOpen(nextStage) && (admin || canMoveAny || isMyStage(nextStage, user));

  return (
    <div>
      {canMoveNext && (
        <div className="mt-4 flex flex-col gap-2 rounded-xl border border-accent/30 bg-accent/5 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Next up</p>
            <p className="truncate text-[13px] font-medium text-foreground">{nextStage.name}</p>
          </div>
          <Button
            onClick={() => (admin ? update(nextIndex, { status: "completed" }) : markDone(nextIndex))}
            disabled={busy.startsWith(`${nextIndex}-`)}
            className="h-11 w-full bg-accent text-accent-foreground hover:bg-accent/90 sm:h-8 sm:w-auto"
          >
            {busy.startsWith(`${nextIndex}-`) ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Check className="mr-1.5 h-3.5 w-3.5" />
            )}
            {admin ? `Finish ${nextStage.name}` : `I've finished ${nextStage.name}`}
          </Button>
        </div>
      )}
      <ol className="mt-4 space-y-2">
      {(job.stages || []).map((stage, index) => {
        const done = stage.status === "completed";
        const waiting = stage.status === "awaiting_approval";
        const mine = isMyStage(stage, user);
        const mayMove = admin || canMoveAny || mine;
        const assignees = [...directory];
        if (stage.assignee && !assignees.some((d) => d.email === stage.assignee_email)) {
          assignees.push({ id: `legacy-${index}`, full_name: stage.assignee, email: stage.assignee_email || "" });
        }

        return (
          <li
            key={`${stage.name}-${index}`}
            className={cn(
              "rounded-xl border p-3 transition-colors",
              done
                ? "border-success/30 bg-success/5"
                : waiting
                  ? "border-warning/30 bg-warning/5"
                  : "border-border bg-card",
            )}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[10px]",
                  done ? "border-success bg-success text-white" : "border-border text-muted-foreground",
                )}
              >
                {done ? <Check className="h-3 w-3" /> : index + 1}
              </span>
              <p className="flex-1 text-[13px] font-medium text-foreground">{stage.name}</p>
              {mine && !admin && (
                <span className="rounded-full bg-accent/10 px-2 py-[2px] text-[9.5px] font-medium text-accent">Yours</span>
              )}
              <StatusPill status={stage.status} kind="stage" />
              {admin && (
                <FieldSelect
                  value={stage.status}
                  onValueChange={(next) => update(index, { status: next })}
                  size="sm"
                  className="w-[132px] shrink-0"
                  options={STATUSES.map((s) => ({ value: s, label: s.replace(/_/g, " ") }))}
                />
              )}
            </div>

            {admin ? (
              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                <FieldSelect
                  value={stage.assignee_email || ""}
                  onValueChange={(next) => {
                    const person = assignees.find((d) => d.email === next);
                    update(index, {
                      status: stage.status || "pending",
                      assignee: person?.full_name || "",
                      assignee_email: person?.email || "",
                    });
                  }}
                  size="sm"
                  emptyOption="Unassigned"
                  options={assignees.map((person) => ({
                    value: person.email,
                    label: person.full_name || person.email,
                  }))}
                />
                <input
                  defaultValue={stage.vendor_name || ""}
                  placeholder="Vendor (if outsourced)"
                  onBlur={(e) =>
                    e.target.value !== (stage.vendor_name || "") &&
                    update(index, { status: stage.status || "pending", vendor_name: e.target.value })
                  }
                  className="h-8 rounded-lg border border-input bg-background px-2 text-[11px]"
                />
                <div className="flex items-center gap-2">
                  <span className="text-[10.5px] uppercase tracking-[0.1em] text-muted-foreground">Cost</span>
                  <input
                    type="number"
                    defaultValue={stage.cost || ""}
                    placeholder="0"
                    onBlur={(e) =>
                      update(index, { status: stage.status || "pending", cost: Number(e.target.value || 0) })
                    }
                    className="h-8 w-full rounded-md border border-input bg-background px-2 font-mono text-[11px]"
                  />
                </div>
              </div>
            ) : (
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] text-muted-foreground">
                <span>Assigned to {stage.assignee || "nobody yet"}</span>
                {stage.vendor_name && <span>Vendor {stage.vendor_name}</span>}
                {Number(stage.cost) > 0 && <span className="font-mono">Cost {naira(stage.cost)}</span>}
              </div>
            )}

            {waiting && (
              <p className="mt-2 flex items-center gap-1.5 text-[10.5px] text-warning">
                <Clock className="h-3 w-3" /> Marked done by {stage.submitted_by || "staff"} on{" "}
                {stage.submitted_on || "—"} · waiting for an admin
              </p>
            )}
            {stage.review_note && (
              <p className="mt-1 text-[10.5px] text-destructive">
                {stage.reviewed_by ? `${stage.reviewed_by}: ` : ""}
                {stage.review_note}
              </p>
            )}

            {(stage.started_on || stage.completed_on) && (
              <p className="mt-2 text-[10.5px] text-muted-foreground">
                {stage.started_on && `Started ${stage.started_on}`}
                {stage.completed_on && ` · Completed ${stage.completed_on}`}
              </p>
            )}

            {stageIsOpen(stage) && mayMove && (
              <div className="mt-2">
                <Button
                  size="sm"
                  onClick={() => (admin ? update(index, { status: "completed" }) : markDone(index))}
                  disabled={busy.startsWith(`${index}-`)}
                  className="h-11 w-full bg-accent text-accent-foreground hover:bg-accent/90 sm:h-8 sm:w-auto"
                >
                  {busy.startsWith(`${index}-`) ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Check className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  {admin ? "Mark this stage done" : "I've finished this stage"}
                </Button>
              </div>
            )}
            {stageIsOpen(stage) && !mayMove && (
              <p className="mt-2 text-[10.5px] text-muted-foreground">Not assigned to you.</p>
            )}
            {busy.startsWith(`${index}-`) && !stageIsOpen(stage) && (
              <p className="mt-1 text-[10.5px] text-accent">Saving…</p>
            )}
          </li>
        );
      })}
        {!job.stages?.length && <li className="text-[12px] text-muted-foreground">No stages on this job yet.</li>}
      </ol>
    </div>
  );
}