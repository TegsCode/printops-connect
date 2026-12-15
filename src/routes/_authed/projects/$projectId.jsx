import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowLeft, CalendarClock, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { deleteProject } from "@/lib/task-fns";
import { shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import ProjectProgress from "@/components/projects/ProjectProgress";
import ProjectDialog from "@/components/projects/ProjectDialog";
import TaskRow from "@/components/tasks/TaskRow";
import TaskDialog from "@/components/tasks/TaskDialog";
import CompleteTaskDialog from "@/components/tasks/CompleteTaskDialog";
import RescheduleTaskDialog from "@/components/tasks/RescheduleTaskDialog";
import CommentThread from "@/components/work/CommentThread";

export const Route = createFileRoute("/_authed/projects/$projectId")({
  head: () => ({ meta: [{ title: "Project — PressLedger" }] }),
  component: ProjectDetail,
});

const TONE = {
  planning: "bg-info/10 text-info",
  active: "bg-success/10 text-success",
  on_hold: "bg-warning/10 text-warning",
  completed: "bg-secondary text-muted-foreground",
  cancelled: "bg-destructive/10 text-destructive",
};

const LABEL = {
  planning: "Planning",
  active: "Active",
  on_hold: "On hold",
  completed: "Completed",
  cancelled: "Cancelled",
};

function ProjectDetail() {
  const { projectId } = Route.useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const remove = useServerFn(deleteProject);

  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [finishing, setFinishing] = useState(null);
  const [reschedule, setReschedule] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const { data: project, isLoading } = useQuery({
    queryKey: ["project", projectId],
    queryFn: async () => (await filterAll(base44.entities.Project, { id: projectId }, 1))[0] || null,
  });
  const { data: tasks = [] } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => filterAll(base44.entities.Task, {}, 600),
  });
  const { data: comments = [], isLoading: loadingComments } = useQuery({
    queryKey: ["comments", "project", projectId],
    queryFn: () => filterAll(base44.entities.WorkComment, { project_id: projectId }),
  });

  if (isLoading) {
    return <p className="px-6 py-16 text-center text-[13px] text-muted-foreground">Loading project…</p>;
  }
  if (!project) {
    return (
      <div className="px-6 py-16 text-center">
        <p className="text-[13px] text-muted-foreground">That project is not here any more.</p>
        <Button asChild variant="outline" className="mt-3">
          <Link to="/projects">Back to projects</Link>
        </Button>
      </div>
    );
  }

  const projectTasks = tasks
    .filter((task) => task.project_id === project.id)
    .sort((a, b) => {
      const openA = ["done", "cancelled"].includes(a.status) ? 1 : 0;
      const openB = ["done", "cancelled"].includes(b.status) ? 1 : 0;
      if (openA !== openB) return openA - openB;
      return String(a.due_date || "9999").localeCompare(String(b.due_date || "9999"));
    });
  const done = projectTasks.filter((task) => task.status === "done").length;

  const moveTask = (task, dueDate) => setReschedule({ task, dueDate });

  const removeProject = async () => {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setBusy(true);
    try {
      await remove({ data: { id: project.id } });
      toast.success("Project deleted. Its tasks are still in My tasks.");
      await queryClient.invalidateQueries();
      navigate({ to: "/projects" });
    } catch (error) {
      toast.error(error?.message || "That did not go through.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1040px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <Link
        to="/projects"
        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Projects
      </Link>

      <div className="mt-3 flex flex-wrap items-start justify-between gap-3 border-b border-ink pb-4">
        <div className="min-w-0">
          <span
            className={cn(
              "inline-flex rounded px-1.5 py-[2px] text-[10px] font-medium",
              TONE[project.status] || TONE.active,
            )}
          >
            {LABEL[project.status] || "Active"}
          </span>
          <h1 className="mt-2 font-heading text-[23px] font-semibold leading-tight tracking-[-0.015em] text-foreground">
            {project.name}
          </h1>
          {project.description && (
            <p className="mt-1.5 max-w-[70ch] whitespace-pre-line text-[13px] leading-relaxed text-muted-foreground">
              {project.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={removeProject}
            disabled={busy}
            className={confirmDelete ? "text-destructive" : "text-muted-foreground"}
          >
            <Trash2 className="mr-1.5 h-3.5 w-3.5" />
            {confirmDelete ? "Tap again to delete" : "Delete"}
          </Button>
        </div>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <div className="space-y-4">
          <section className="card-block overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/60 px-4 py-3">
              <div>
                <h2 className="font-heading text-[16px] font-semibold text-foreground">Tasks</h2>
                <p className="text-[11px] text-muted-foreground">Each one also appears in the owner&apos;s My tasks.</p>
              </div>
              <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
                <Plus className="mr-1.5 h-3.5 w-3.5" /> Add task
              </Button>
            </div>
            {projectTasks.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-[12.5px] text-muted-foreground">No tasks yet. Break the work into steps.</p>
                <Button size="sm" variant="outline" className="mt-3" onClick={() => setAdding(true)}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" /> First task
                </Button>
              </div>
            ) : (
              <ul className="divide-y divide-border/60">
                {projectTasks.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    onComplete={setFinishing}
                    onReschedule={moveTask}
                    showAssignee
                  />
                ))}
              </ul>
            )}
          </section>

          <CommentThread
            projectId={project.id}
            comments={comments}
            loading={loadingComments}
            title="Project updates"
          />
        </div>

        <div className="space-y-4">
          <section className="card-block space-y-3 p-4">
            <div>
              <p className="label-eyebrow">Progress</p>
              <ProjectProgress done={done} total={projectTasks.length} className="mt-2" />
            </div>

            <div className="space-y-2 border-t border-ink/60 pt-3 text-[12.5px]">
              <p className="flex items-center gap-2 text-foreground">
                <UserRound className="h-3.5 w-3.5 text-muted-foreground" />
                {project.owner_name || "No owner"}
                <span className="text-[10.5px] text-muted-foreground">owner</span>
              </p>
              <p className="flex items-center gap-2 text-foreground">
                <CalendarClock className="h-3.5 w-3.5 text-muted-foreground" />
                {project.target_date ? shortDate(project.target_date) : "No target date"}
              </p>
              {project.start_date && (
                <p className="text-[11.5px] text-muted-foreground">Started {shortDate(project.start_date)}</p>
              )}
            </div>

            {(project.contributor_names || []).length > 0 && (
              <div className="border-t border-ink/60 pt-3">
                <p className="label-eyebrow">Contributors</p>
                <p className="mt-1 text-[12.5px] text-foreground">{(project.contributor_names || []).join(", ")}</p>
              </div>
            )}

            {(project.client_id || project.job_id) && (
              <div className="space-y-1.5 border-t border-ink/60 pt-3">
                <p className="label-eyebrow">Connected to</p>
                {project.client_id && (
                  <Link
                    to="/clients/$clientId"
                    params={{ clientId: project.client_id }}
                    className="block truncate text-[13px] text-foreground hover:text-accent"
                  >
                    Client · {project.client_name || "Open client"}
                  </Link>
                )}
                {project.job_id && (
                  <Link
                    to="/jobs/$jobId"
                    params={{ jobId: project.job_id }}
                    className="block truncate text-[13px] text-foreground hover:text-accent"
                  >
                    Job · {project.job_number || "Open job"}
                  </Link>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      <ProjectDialog open={editing} onOpenChange={setEditing} project={project} />
      <TaskDialog
        open={adding}
        onOpenChange={setAdding}
        defaults={{ project_id: project.id, project_name: project.name, origin: "project" }}
      />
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