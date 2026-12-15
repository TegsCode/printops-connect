import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { FolderKanban, Plus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll, todayISO } from "@/lib/data";
import { useAuth } from "@/lib/AuthContext";
import { listMyWork, submitStage } from "@/lib/stage-fns";
import { isAdmin, stageIsOpen } from "@/lib/permissions";
import PageHeader from "@/components/PageHeader";
import TaskCard from "@/components/tasks/TaskCard";
import TaskRow from "@/components/tasks/TaskRow";
import TaskDialog from "@/components/tasks/TaskDialog";
import CompleteTaskDialog from "@/components/tasks/CompleteTaskDialog";
import RescheduleTaskDialog from "@/components/tasks/RescheduleTaskDialog";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/tasks/")({
  head: () => ({ meta: [{ title: "My tasks — PressLedger" }] }),
  component: TasksPage,
});

const VIEWS = [
  { key: "open", label: "Open" },
  { key: "overdue", label: "Overdue" },
  { key: "today", label: "Today" },
  { key: "week", label: "Next 7 days" },
  { key: "done", label: "Done" },
];

const PRIORITY_ORDER = { urgent: 0, high: 1, normal: 2, low: 3 };

const shift = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

const byDue = (a, b) => {
  const due = String(a.due_date || "9999-12-31").localeCompare(String(b.due_date || "9999-12-31"));
  if (due) return due;
  return (PRIORITY_ORDER[a.priority] ?? 2) - (PRIORITY_ORDER[b.priority] ?? 2);
};

function TasksPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const loadWork = useServerFn(listMyWork);
  const sendStage = useServerFn(submitStage);

  const [scope, setScope] = useState("mine");
  const [view, setView] = useState("open");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [finishing, setFinishing] = useState(null);
  const [reschedule, setReschedule] = useState(null);
  const [busy, setBusy] = useState("");

  const today = todayISO();
  const weekEnd = shift(7);

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => filterAll(base44.entities.Task, {}, 600),
  });
  const { data: jobs = [], isLoading: loadingStages } = useQuery({
    queryKey: ["my-work", user?.id],
    queryFn: () => loadWork(),
    enabled: Boolean(user?.id),
  });

  const myTasks = useMemo(
    () =>
      tasks.filter(
        (task) =>
          same(task.assignee_email, user?.email) ||
          task.assignee_id === user?.id ||
          (same(task.created_by_email, user?.email) && !task.assignee_email),
      ),
    [tasks, user],
  );

  const scoped = scope === "team" && isAdmin(user) ? tasks : myTasks;

  const open = scoped.filter((task) => !["done", "cancelled"].includes(task.status));
  const overdue = open.filter((task) => task.due_date && task.due_date < today).sort(byDue);
  const dueToday = open.filter((task) => task.due_date === today).sort(byDue);
  const thisWeek = open.filter((task) => task.due_date && task.due_date > today && task.due_date <= weekEnd).sort(byDue);
  const later = open.filter((task) => !task.due_date || task.due_date > weekEnd).sort(byDue);
  const done = scoped
    .filter((task) => task.status === "done")
    .sort((a, b) => String(b.completed_on || "").localeCompare(String(a.completed_on || "")));

  const sections = {
    open: [
      { title: "Overdue", hint: "Past their date and still open", items: overdue },
      { title: "Due today", hint: "For today", items: dueToday },
      { title: "Next 7 days", hint: "Coming up this week", items: thisWeek },
      { title: "Later and undated", hint: "No rush yet, or no date set", items: later },
    ],
    overdue: [{ title: "Overdue", hint: "Past their date and still open", items: overdue }],
    today: [{ title: "Due today", hint: "For today", items: dueToday }],
    week: [{ title: "Next 7 days", hint: "Coming up this week", items: thisWeek }],
    done: [{ title: "Done", hint: "Finished work", items: done.slice(0, 40) }],
  }[view];

  const stages = useMemo(
    () => jobs.flatMap((job) => (job.stages || []).map((stage) => ({ ...stage, job }))),
    [jobs],
  );
  const stageOpen = stages
    .filter(stageIsOpen)
    .sort((a, b) => {
      const rush = (b.job.priority === "rush" ? 1 : 0) - (a.job.priority === "rush" ? 1 : 0);
      if (rush) return rush;
      return String(a.job.due_date || "9999").localeCompare(String(b.job.due_date || "9999"));
    });
  const stageAwaiting = stages.filter((stage) => stage.status === "awaiting_approval");
  const stageDone = stages
    .filter((stage) => stage.status === "completed")
    .sort((a, b) => String(b.completed_on || "").localeCompare(String(a.completed_on || "")))
    .slice(0, 6);

  const markStageDone = async (task) => {
    setBusy(`${task.job.id}-${task.index}`);
    try {
      await sendStage({ data: { job_id: task.job.id, index: task.index } });
      toast.success("Sent for admin approval.");
      await queryClient.invalidateQueries();
    } catch (error) {
      toast.error(error?.message || "That did not go through.");
    } finally {
      setBusy("");
    }
  };

  const moveTask = (task, dueDate) => setReschedule({ task, dueDate });

  const counts = [
    { label: "Overdue", value: overdue.length, view: "overdue", tone: overdue.length ? "text-destructive" : "" },
    { label: "Due today", value: dueToday.length, view: "today", tone: "" },
    { label: "Next 7 days", value: thisWeek.length, view: "week", tone: "" },
    { label: "Open in all", value: open.length, view: "open", tone: "" },
  ];

  return (
    <div className="mx-auto max-w-[1040px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        eyebrow="Work"
        title={scope === "team" ? "Everyone's tasks" : "My tasks"}
        lead="Follow-ups, project work and production stages in one place, so nothing is waiting on memory."
        action={
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Link
              to="/projects"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-input bg-card px-3.5 py-2 text-[12.5px] font-semibold text-foreground transition-colors hover:bg-secondary sm:min-h-0"
            >
              <FolderKanban className="h-4 w-4" /> Projects
            </Link>
            <button
              type="button"
              onClick={() => setDialogOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-primary bg-primary px-3.5 py-2 text-[12.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 sm:min-h-0"
            >
              <Plus className="h-4 w-4" /> New task
            </button>
          </div>
        }
      />

      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {counts.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => setView(item.view)}
            className={cn(
              "rounded-block border px-3 py-2.5 text-left transition-colors",
              view === item.view ? "border-ink-soft bg-secondary/70" : "border-ink bg-card hover:bg-secondary/40",
            )}
          >
            <p className="stat-label">{item.label}</p>
            <p className={cn("display-number mt-1 text-[22px]", item.tone)}>{item.value}</p>
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {VIEWS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setView(item.key)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-[11.5px] font-medium transition-colors",
                view === item.key
                  ? "border-foreground/20 bg-secondary text-foreground"
                  : "border-transparent text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {isAdmin(user) && (
          <div className="flex rounded-full border border-ink bg-card p-0.5">
            {[
              { key: "mine", label: "Mine" },
              { key: "team", label: "Everyone" },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setScope(item.key)}
                className={cn(
                  "rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors",
                  scope === item.key ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {isLoading ? (
        <p className="mt-8 text-center text-[13px] text-muted-foreground">Loading your tasks…</p>
      ) : (
        <div className="mt-5 space-y-5">
          {sections.map((section) => (
            <TaskSection
              key={section.title}
              {...section}
              empty={
                section.title === "Done"
                  ? "Nothing completed yet."
                  : "Nothing here. Add a task, or take a follow-up off the list."
              }
              onComplete={setFinishing}
              onReschedule={moveTask}
              showAssignee={scope === "team"}
              busy={Boolean(busy)}
            />
          ))}

          {scope === "mine" && view === "open" && (
            <div className="space-y-5 pt-2">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-heading text-[17px] font-semibold text-foreground">Production stages</h2>
                  <p className="text-[11.5px] text-muted-foreground">
                    Job stages an admin put on your plate. Finishing one sends it for approval.
                  </p>
                </div>
              </div>

              {loadingStages ? (
                <p className="text-center text-[12.5px] text-muted-foreground">Loading production work…</p>
              ) : (
                <>
                  <StageSection
                    dataTour="tasks-open"
                    title="To do"
                    hint="Rush work first, then whatever is due soonest"
                    items={stageOpen}
                    busy={busy}
                    onDone={markStageDone}
                    empty="No production stages assigned to you right now."
                  />
                  <StageSection
                    dataTour="tasks-awaiting"
                    title="Waiting on an admin"
                    hint="Work you have marked done"
                    items={stageAwaiting}
                    busy={busy}
                    onDone={markStageDone}
                    empty="Nothing waiting for approval."
                  />
                  <StageSection
                    dataTour="tasks-done"
                    title="Completed"
                    hint="Stages you have finished and had cleared"
                    items={stageDone}
                    busy={busy}
                    onDone={markStageDone}
                    empty="Nothing cleared yet."
                  />
                </>
              )}
            </div>
          )}
        </div>
      )}

      <TaskDialog open={dialogOpen} onOpenChange={setDialogOpen} />
      <CompleteTaskDialog
        task={finishing}
        open={Boolean(finishing)}
        onOpenChange={(next) => !next && setFinishing(null)}
      />
      <RescheduleTaskDialog
        task={reschedule?.task}
        proposedDate={reschedule?.dueDate || ""}
        open={Boolean(reschedule)}
        onOpenChange={(next) => !next && setReschedule(null)}
      />
    </div>
  );
}

function TaskSection({ title, hint, items, empty, onComplete, onReschedule, showAssignee, busy }) {
  return (
    <section className="overflow-hidden card-block">
      <div className="flex items-center justify-between border-b border-ink/60 px-4 py-3">
        <div>
          <h2 className="font-heading text-[16px] font-semibold leading-tight text-foreground">{title}</h2>
          <p className="text-[11px] text-muted-foreground">{hint}</p>
        </div>
        <span className="font-mono text-[12px] text-muted-foreground">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="px-4 py-7 text-center text-[12.5px] text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y divide-border/60">
          {items.map((task) => (
            <TaskRow
              key={task.id}
              task={task}
              onComplete={onComplete}
              onReschedule={onReschedule}
              showAssignee={showAssignee}
              busy={busy}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function StageSection({ dataTour, title, hint, items, busy, onDone, empty }) {
  return (
    <section data-tour={dataTour} className="overflow-hidden card-block">
      <div className="flex items-center justify-between border-b border-ink/60 px-5 py-4">
        <div>
          <h2 className="font-display text-[18px] font-semibold leading-tight text-foreground">{title}</h2>
          <p className="text-[11.5px] text-muted-foreground">{hint}</p>
        </div>
        <span className="font-mono text-[12px] text-muted-foreground">{items.length}</span>
      </div>
      {items.length === 0 ? (
        <p className="px-5 py-7 text-center text-[12.5px] text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y-2 divide-border/60">
          {items.map((task) => (
            <TaskCard key={`${task.job.id}-${task.index}`} task={task} busy={busy} onDone={onDone} />
          ))}
        </ul>
      )}
    </section>
  );
}