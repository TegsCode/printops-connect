import { Link } from "@tanstack/react-router";
import { CalendarClock, UserRound } from "lucide-react";
import ProjectProgress from "@/components/projects/ProjectProgress";
import { shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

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

export default function ProjectCard({ project, done = 0, total = 0 }) {
  return (
    <Link
      to="/projects/$projectId"
      params={{ projectId: project.id }}
      className="press-block card-block flex flex-col gap-3 p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-heading text-[15.5px] font-semibold leading-snug text-foreground">{project.name}</h3>
        <span
          className={cn(
            "shrink-0 rounded px-1.5 py-[2px] text-[10px] font-medium",
            TONE[project.status] || TONE.active,
          )}
        >
          {LABEL[project.status] || "Active"}
        </span>
      </div>

      {project.description && (
        <p className="line-clamp-2 text-[12px] leading-relaxed text-muted-foreground">{project.description}</p>
      )}

      <ProjectProgress done={done} total={total} />

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <UserRound className="h-3 w-3" />
          {project.owner_name || "No owner"}
        </span>
        <span className="inline-flex items-center gap-1">
          <CalendarClock className="h-3 w-3" />
          {project.target_date ? shortDate(project.target_date) : "No target"}
        </span>
        {(project.client_name || project.job_number) && (
          <span className="truncate">{project.client_name || project.job_number}</span>
        )}
      </div>
    </Link>
  );
}