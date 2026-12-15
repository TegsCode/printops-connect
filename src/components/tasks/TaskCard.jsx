import { Link } from "@tanstack/react-router";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import StatusPill from "@/components/StatusPill";
import { stageIsOpen } from "@/lib/permissions";
import { naira, shortDate } from "@/lib/format";

export default function TaskCard({ task, busy, onDone }) {
  const open = stageIsOpen(task);
  const awaiting = task.status === "awaiting_approval";
  const done = task.status === "completed";

  return (
    <li className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/jobs/$jobId"
            params={{ jobId: task.job.id }}
            className="font-mono text-[11px] text-muted-foreground hover:text-accent"
          >
            {task.job.job_number}
          </Link>
          <StatusPill status={task.status} kind="stage" />
          {task.job.priority === "rush" && (
            <span className="rounded-full bg-accent/10 px-2 py-[2px] text-[9.5px] font-medium text-accent">Rush</span>
          )}
        </div>
        <p className="mt-1 truncate text-[13.5px] font-medium text-foreground">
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

      <div className="flex w-full shrink-0 items-center gap-1.5 sm:w-auto">
        <Button size="sm" variant="ghost" asChild className="h-10 flex-1 sm:h-8 sm:flex-none">
          <Link to="/jobs/$jobId" params={{ jobId: task.job.id }}>
            Open
          </Link>
        </Button>
        {open && (
          <Button
            size="sm"
            onClick={() => onDone(task)}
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
        )}
        {awaiting && <span className="text-[10.5px] text-warning">Waiting on an admin</span>}
        {done && <span className="text-[10.5px] text-success">Cleared</span>}
      </div>
    </li>
  );
}