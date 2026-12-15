import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, CalendarClock, Check, Pencil, Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { listTeamDirectory } from "@/lib/team-fns";
import { deleteTask, reassignTask, setTaskStatus } from "@/lib/task-fns";
import { useAuth } from "@/lib/AuthContext";
import { can, isAdmin } from "@/lib/permissions";
import { shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import FieldSelect from "@/components/ui/field-select";
import StatusPill from "@/components/StatusPill";
import TaskDialog from "@/components/tasks/TaskDialog";
import CompleteTaskDialog from "@/components/tasks/CompleteTaskDialog";
import RescheduleTaskDialog from "@/components/tasks/RescheduleTaskDialog";
import CommentThread from "@/components/work/CommentThread";
import CustomerTimeline from "@/components/timeline/CustomerTimeline";

export const Route = createFileRoute("/_authed/tasks/$taskId")({
  head: () => ({ meta: [{ title: "Task — PressLedger" }] }),
  component: TaskDetail,
});

const ORIGIN_LABEL = { manual: "Task", follow_up: "Follow-up", project: "Project", system: "System" };
const REPEAT_LABEL = {
  daily: "Every day",
  weekly: "Every week",
  biweekly: "Every two weeks",
  monthly: "Every month",
};

function TaskDetail() {
  const { taskId } = Route.useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const setStatus = useServerFn(setTaskStatus);
  const reassign = useServerFn(reassignTask);
  const remove = useServerFn(deleteTask);
  const loadDirectory = useServerFn(listTeamDirectory);

  const [editing, setEditing] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduling, setRescheduling] = useState(false);
  const [busy, setBusy] = useState("");

  const { data: task, isLoading } = useQuery({
    queryKey: ["task", taskId],
    queryFn: async () => (await filterAll(base44.entities.Task, { id: taskId }, 1))[0] || null,
  });
  const { data: taskOpportunity = null } = useQuery({
    queryKey: ["task-opportunity", task?.opportunity_id],
    queryFn: async () =>
      (await filterAll(base44.entities.Opportunity, { id: task.opportunity_id }, 1))[0] || null,
    enabled: Boolean(task?.opportunity_id),
  });
  const { data: taskJob = null } = useQuery({
    queryKey: ["task-job", task?.job_id],
    queryFn: async () => (await filterAll(base44.entities.Job, { id: task.job_id }, 1))[0] || null,
    enabled: Boolean(task?.job_id),
  });
  const customerType = task?.client_id
    ? "client"
    : task?.lead_id
      ? "lead"
      : taskOpportunity?.client_id
        ? "client"
        : taskOpportunity?.lead_id
          ? "lead"
          : taskJob?.client_id
            ? "client"
            : null;
  const customerId =
    task?.client_id ||
    task?.lead_id ||
    taskOpportunity?.client_id ||
    taskOpportunity?.lead_id ||
    taskJob?.client_id ||
    "";
  const { data: linkedClient = null } = useQuery({
    queryKey: ["task-linked-client", customerType === "client" ? customerId : ""],
    queryFn: async () => (await filterAll(base44.entities.Client, { id: customerId }, 1))[0] || null,
    enabled: customerType === "client" && Boolean(customerId),
  });
  const { data: linkedLead = null } = useQuery({
    queryKey: ["task-linked-lead", customerType === "lead" ? customerId : ""],
    queryFn: async () => (await filterAll(base44.entities.Lead, { id: customerId }, 1))[0] || null,
    enabled: customerType === "lead" && Boolean(customerId),
  });
  const { data: customerJobs = [] } = useQuery({
    queryKey: ["task-customer-jobs", customerId],
    queryFn: () => filterAll(base44.entities.Job, { client_id: customerId }, 300),
    enabled: customerType === "client",
  });
  const { data: customerPayments = [] } = useQuery({
    queryKey: ["task-customer-payments", customerId],
    queryFn: () => filterAll(base44.entities.Payment, { client_id: customerId }, 300),
    enabled: customerType === "client",
  });
  const { data: customerOpportunities = [] } = useQuery({
    queryKey: ["task-customer-opportunities", customerType, customerId],
    queryFn: () =>
      filterAll(
        base44.entities.Opportunity,
        customerType === "client" ? { client_id: customerId } : { lead_id: customerId },
        200,
      ),
    enabled: Boolean(customerType),
  });

  const { data: team = [] } = useQuery({ queryKey: ["team-directory"], queryFn: () => loadDirectory() });
  const { data: allTasks = [] } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => filterAll(base44.entities.Task, {}, 600),
  });
  const { data: comments = [], isLoading: loadingComments } = useQuery({
    queryKey: ["comments", "task", taskId],
    queryFn: () => filterAll(base44.entities.WorkComment, { task_id: taskId }),
  });
  const { data: activity = [] } = useQuery({
    queryKey: ["activity", "task", taskId],
    queryFn: () => filterAll(base44.entities.ActivityLog, { entity_id: taskId }, 100),
  });

  if (isLoading) {
    return <p className="px-6 py-16 text-center text-[13px] text-muted-foreground">Loading task…</p>;
  }
  if (!task) {
    return (
      <div className="px-6 py-16 text-center">
        <p className="text-[13px] text-muted-foreground">That task is not here any more.</p>
        <Button asChild variant="outline" className="mt-3">
          <Link to="/tasks">Back to my tasks</Link>
        </Button>
      </div>
    );
  }

  const customer = customerType === "client" ? linkedClient : customerType === "lead" ? linkedLead : null;
  const customerTasks = allTasks.filter((item) => {
    if (!customerType) return false;
    if (customerType === "client") return item.client_id === customerId;
    return (
      item.lead_id === customerId ||
      (item.opportunity_id && customerOpportunities.some((opportunity) => opportunity.id === item.opportunity_id))
    );
  });

  const canChange = isAdmin(user) || task.assignee_email === user?.email || task.created_by_email === user?.email;
  const canReassign = isAdmin(user) || task.created_by_email === user?.email;
  const pendingApproval = task.approval_status === "pending";
  const pipelineTask = Boolean(task.opportunity_id);
  const dependencies = (task.depends_on || [])
    .map((id) => allTasks.find((candidate) => candidate.id === id))
    .filter(Boolean);
  const blockedBy = dependencies.filter((item) => !["done", "cancelled"].includes(item.status));

  const changeStatus = async (status) => {
    setBusy(status);
    try {
      await setStatus({ data: { id: task.id, status } });
      toast.success("Task updated.");
      await queryClient.invalidateQueries();
    } catch (error) {
      toast.error(error?.message || "That did not go through.");
    } finally {
      setBusy("");
    }
  };

  const giveTo = async (email) => {
    const member = team.find((person) => person.email === email);
    try {
      await reassign({
        data: {
          id: task.id,
          assignee_id: member?.id || "",
          assignee_name: member?.full_name || "",
          assignee_email: member?.email || "",
        },
      });
      toast.success(member ? `Now owned by ${member.full_name || member.email}.` : "Task is unassigned.");
      await queryClient.invalidateQueries();
    } catch (error) {
      toast.error(error?.message || "That did not go through.");
    }
  };

  const removeTask = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBusy("delete");
    try {
      await remove({ data: { id: task.id } });
      toast.success("Task deleted.");
      await queryClient.invalidateQueries();
      navigate({ to: "/tasks" });
    } catch (error) {
      toast.error(error?.message || "That did not go through.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="mx-auto max-w-[900px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <Link to="/tasks" className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> My tasks
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3 border-b border-ink pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={task.status} kind="stage" />
            <span className="rounded bg-secondary px-1.5 py-[2px] text-[10px] font-semibold uppercase tracking-[0.06em] text-foreground/70">
              {ORIGIN_LABEL[task.origin] || "Task"}
            </span>
            {task.priority !== "normal" && (
              <span
                className={cn(
                  "rounded px-1.5 py-[2px] text-[10px] font-semibold uppercase tracking-[0.06em]",
                  task.priority === "urgent"
                    ? "bg-destructive/10 text-destructive"
                    : "bg-warning/10 text-warning",
                )}
              >
                {task.priority}
              </span>
            )}
          </div>
          <h1 className="mt-2 font-heading text-[22px] font-semibold leading-tight tracking-[-0.015em] text-foreground">
            {task.title}
          </h1>
          <p className="mt-1 text-[11.5px] text-muted-foreground">
            Added by {task.created_by_name || "a team member"}
            {task.completed_on ? ` · finished ${shortDate(task.completed_on)}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit
          </Button>
          {canReassign && (
            <Button
              variant="ghost"
              size="sm"
              onClick={removeTask}
              disabled={busy === "delete"}
              className={confirmDelete ? "text-destructive" : "text-muted-foreground"}
            >
              <Trash2 className="mr-1.5 h-3.5 w-3.5" />
              {confirmDelete ? "Tap again to delete" : "Delete"}
            </Button>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          <section className="card-block p-4">
            <h2 className="font-heading text-[15px] font-semibold text-foreground">What needs doing</h2>
            <p className="mt-1.5 whitespace-pre-line text-[13px] leading-relaxed text-muted-foreground">
              {task.description || "No extra detail was added."}
            </p>

            {(task.outcome || task.next_contact_date) && (
              <div className="mt-3 rounded-md border border-ink bg-secondary/50 px-3 py-2">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {pipelineTask ? "What happened" : "Outcome"}
                </p>
                {task.outcome && (
                  <p className="mt-0.5 whitespace-pre-line text-[12.5px] text-foreground">{task.outcome}</p>
                )}
                {task.next_contact_date && (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Next contact: {shortDate(task.next_contact_date)}
                  </p>
                )}
              </div>
            )}

            {task.review_note && (
              <div
                className={cn(
                  "mt-3 rounded-md border px-3 py-2",
                  task.approval_status === "rejected"
                    ? "border-destructive/30 bg-destructive/5"
                    : "border-success/30 bg-success/5",
                )}
              >
                <p
                  className={cn(
                    "text-[10.5px] font-semibold uppercase tracking-[0.08em]",
                    task.approval_status === "rejected" ? "text-destructive" : "text-success",
                  )}
                >
                  {task.approval_status === "rejected" ? "Sent back" : "Approved"}
                </p>
                <p className="mt-0.5 whitespace-pre-line text-[12.5px] text-foreground">{task.review_note}</p>
              </div>
            )}

            {dependencies.length > 0 && (
              <div className="mt-3">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Waiting on {blockedBy.length ? `(${blockedBy.length} still open)` : "(all clear)"}
                </p>
                <ul className="mt-1.5 space-y-1">
                  {dependencies.map((item) => (
                    <li key={item.id} className="flex items-center gap-2 text-[12.5px]">
                      <StatusPill status={item.status} kind="stage" />
                      <Link to="/tasks/$taskId" params={{ taskId: item.id }} className="truncate hover:text-accent">
                        {item.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {customer && (
            <CustomerTimeline
              compact
              customerType={customerType}
              customer={customer}
              jobs={customerType === "client" ? customerJobs : []}
              payments={customerType === "client" ? customerPayments : []}
              tasks={customerTasks}
              opportunities={customerOpportunities}
            />
          )}

          <CommentThread
            taskId={task.id}
            comments={comments}
            loading={loadingComments}
            title="Updates and questions"
          />
        </div>

        <div className="space-y-4">
          <section className="card-block p-4">
            <p className="label-eyebrow">Status</p>
            {pendingApproval ? (
              <div className="mt-2 rounded-md border border-warning/30 bg-warning/5 px-3 py-2.5">
                <p className="text-[12px] font-medium text-warning">Waiting for an admin to approve this task.</p>
                <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
                  The pipeline moves to its next stage only after this is cleared. The admin can adjust the next contact date.
                </p>
                {can(user, "approvals.review") && (
                  <Button asChild size="sm" variant="outline" className="mt-2">
                    <Link to="/approvals">Review it in Approvals</Link>
                  </Button>
                )}
              </div>
            ) : (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {task.status !== "in_progress" && task.status !== "done" && (
                  <Button size="sm" variant="outline" onClick={() => changeStatus("in_progress")} disabled={!canChange || Boolean(busy)}>
                    Start
                  </Button>
                )}
                {task.status !== "waiting" && task.status !== "done" && (
                  <Button size="sm" variant="outline" onClick={() => changeStatus("waiting")} disabled={!canChange || Boolean(busy)}>
                    Waiting
                  </Button>
                )}
                {task.status === "done" ? (
                  <Button size="sm" variant="outline" onClick={() => changeStatus("todo")} disabled={!canChange || Boolean(busy)}>
                    Reopen
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => setFinishing(true)} disabled={!canChange || Boolean(busy)}>
                    <Check className="mr-1.5 h-3.5 w-3.5" /> {pipelineTask ? "Send for approval" : "Mark done"}
                  </Button>
                )}
              </div>
            )}
          </section>

          <section className="card-block space-y-3 p-4">
            <div>
              <Label className="text-[11.5px] text-muted-foreground">Due date</Label>
              <div className="mt-1.5 flex items-center gap-2">
                <Input
                  type="date"
                  value={task.due_date || ""}
                  onChange={(event) => {
                    const next = event.target.value;
                    if (next === task.due_date) return;
                    setRescheduleDate(next);
                    setRescheduling(true);
                  }}
                  disabled={task.reschedule_status === "pending"}
                />
                <CalendarClock className="h-4 w-4 shrink-0 text-muted-foreground" />
              </div>
              {task.reschedule_status === "pending" && (
                <div className="mt-2 rounded-md border border-warning/30 bg-warning/5 px-3 py-2.5">
                  <p className="text-[11.5px] font-medium text-warning">Date change waiting for approval.</p>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
                    {task.proposed_due_date ? `Requested: ${shortDate(task.proposed_due_date)}` : "Requested: remove the date"}
                    {task.reschedule_reason ? ` · ${task.reschedule_reason}` : ""}
                  </p>
                  {can(user, "approvals.review") && (
                    <Button asChild size="sm" variant="outline" className="mt-2">
                      <Link to="/approvals">Review it in Approvals</Link>
                    </Button>
                  )}
                </div>
              )}
              {task.reschedule_status === "rejected" && (
                <div className="mt-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2.5">
                  <p className="text-[11.5px] font-medium text-destructive">Date change sent back.</p>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
                    {task.reschedule_note || "Ask again with a different date."}
                  </p>
                </div>
              )}
            </div>

            <FieldSelect
              label="Who owns it"
              value={task.assignee_email || ""}
              onValueChange={giveTo}
              options={team.map((member) => ({ value: member.email, label: member.full_name || member.email }))}
              emptyOption="Unassigned"
              disabled={!canReassign}
              hint={canReassign ? undefined : "Only the creator or an admin can reassign this."}
            />

            <div>
              <p className="text-[11.5px] font-bold text-foreground/75">Repeats</p>
              <p className="mt-1 text-[12.5px] text-foreground">
                {REPEAT_LABEL[task.recurrence] || "Does not repeat"}
                {task.recurrence_until ? ` · until ${shortDate(task.recurrence_until)}` : ""}
              </p>
            </div>
          </section>

          {(task.project_id || task.client_id || task.lead_id || task.job_id || task.opportunity_id) && (
            <section className="card-block space-y-2 p-4">
              <p className="label-eyebrow">Connected to</p>
              {task.opportunity_id && (
                <p className="text-[12px] text-muted-foreground">
                  Pipeline · {task.pipeline_stage || "stage"}
                </p>
              )}
              {task.project_id && (
                <Link
                  to="/projects/$projectId"
                  params={{ projectId: task.project_id }}
                  className="block truncate text-[13px] text-foreground hover:text-accent"
                >
                  Project · {task.project_name || "Open project"}
                </Link>
              )}
              {task.client_id && (
                <Link
                  to="/clients/$clientId"
                  params={{ clientId: task.client_id }}
                  className="block truncate text-[13px] text-foreground hover:text-accent"
                >
                  Client · {task.client_name || "Open client"}
                </Link>
              )}
              {task.lead_id && (
                <Link
                  to="/leads/$leadId"
                  params={{ leadId: task.lead_id }}
                  className="block truncate text-[13px] text-foreground hover:text-accent"
                >
                  Lead · {task.lead_name || "Open lead"}
                </Link>
              )}
              {task.job_id && (
                <Link
                  to="/jobs/$jobId"
                  params={{ jobId: task.job_id }}
                  className="block truncate text-[13px] text-foreground hover:text-accent"
                >
                  Job · {task.job_number || "Open job"}
                </Link>
              )}
            </section>
          )}

          <section className="card-block overflow-hidden">
            <div className="border-b border-ink/60 px-4 py-3">
              <h2 className="font-heading text-[15px] font-semibold text-foreground">History</h2>
            </div>
            {activity.length === 0 ? (
              <p className="px-4 py-5 text-center text-[12px] text-muted-foreground">Nothing recorded yet.</p>
            ) : (
              <ul className="divide-y divide-border/60">
                {activity.map((entry) => (
                  <li key={entry.id} className="px-4 py-2.5">
                    <p className="text-[12px] text-foreground">{entry.summary}</p>
                    <p className="text-[10.5px] text-muted-foreground">
                      {entry.actor_name || "Team member"} · {shortDate(entry.created_date)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <TaskDialog open={editing} onOpenChange={setEditing} task={task} />
      <CompleteTaskDialog task={task} open={finishing} onOpenChange={setFinishing} />
      <RescheduleTaskDialog
        task={task}
        proposedDate={rescheduleDate}
        open={rescheduling}
        onOpenChange={setRescheduling}
      />
    </div>
  );
}