import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { FolderKanban, Plus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import PageHeader from "@/components/PageHeader";
import ProjectCard from "@/components/projects/ProjectCard";
import ProjectDialog from "@/components/projects/ProjectDialog";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/projects/")({
  head: () => ({ meta: [{ title: "Projects — PressLedger" }] }),
  component: ProjectsPage,
});

const VIEWS = [
  { key: "open", label: "Open" },
  { key: "planning", label: "Planning" },
  { key: "completed", label: "Completed" },
  { key: "all", label: "All" },
];

function ProjectsPage() {
  const [view, setView] = useState("open");
  const [dialogOpen, setDialogOpen] = useState(false);

  const { data: projects = [], isLoading } = useQuery({
    queryKey: ["projects"],
    queryFn: () => filterAll(base44.entities.Project, {}, 200),
  });
  const { data: tasks = [] } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => filterAll(base44.entities.Task, {}, 600),
  });

  const progress = useMemo(() => {
    const map = {};
    tasks.forEach((task) => {
      if (!task.project_id) return;
      const entry = map[task.project_id] || { total: 0, done: 0 };
      entry.total += 1;
      if (task.status === "done") entry.done += 1;
      map[task.project_id] = entry;
    });
    return map;
  }, [tasks]);

  const visible = projects
    .filter((project) => {
      if (view === "open") return !["completed", "cancelled"].includes(project.status);
      if (view === "planning") return project.status === "planning";
      if (view === "completed") return project.status === "completed";
      return true;
    })
    .sort((a, b) => String(a.target_date || "9999").localeCompare(String(b.target_date || "9999")));

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        eyebrow="Work"
        title="Projects"
        lead="Bigger internal work, broken into tasks with one owner and a target date."
        action={
          <button
            type="button"
            onClick={() => setDialogOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-primary bg-primary px-3.5 py-2 text-[12.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 sm:min-h-0"
          >
            <Plus className="h-4 w-4" /> New project
          </button>
        }
      />

      <div className="mt-4 flex flex-wrap gap-1.5">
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

      {isLoading ? (
        <p className="mt-10 text-center text-[13px] text-muted-foreground">Loading projects…</p>
      ) : visible.length === 0 ? (
        <div className="mt-6 card-block px-6 py-14 text-center">
          <FolderKanban className="mx-auto h-7 w-7 text-muted-foreground" strokeWidth={1.7} />
          <p className="mt-3 font-heading text-[16px] font-semibold text-foreground">No projects here yet</p>
          <p className="mx-auto mt-1 max-w-[46ch] text-[12.5px] leading-relaxed text-muted-foreground">
            A project holds multi-step internal work, like building the referral programme or setting up a new
            supplier. Its tasks show up in everyone&apos;s My tasks.
          </p>
          <button
            type="button"
            onClick={() => setDialogOpen(true)}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-primary bg-primary px-3.5 py-2 text-[12.5px] font-semibold text-primary-foreground"
          >
            <Plus className="h-4 w-4" /> Start a project
          </button>
        </div>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              done={progress[project.id]?.done || 0}
              total={progress[project.id]?.total || 0}
            />
          ))}
        </div>
      )}

      <ProjectDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </div>
  );
}