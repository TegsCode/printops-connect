import { Link } from "@tanstack/react-router";
import { CalendarClock, Check, ChevronDown, UserRound } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { todayISO } from "@/lib/data";
import { shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const ORIGIN_LABEL = { manual: "Task", follow_up: "Follow-up", project: "Project", system: "System" };
const ORIGIN_TONE = {
  manual: "bg-secondary text-foreground/70",
  follow_up: "bg-special/10 text-special",
  project: "bg-success/10 text-success",
  system: "bg-secondary text-muted-foreground",
};

const shift = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
};

export default function TaskRow({ task, onComplete, onReschedule, busy, showAssignee, dense }) {
  const today = todayISO();
  const overdue = task.due_date && task.due_date < today && !["done", "cancelled"].includes(task.status);
  const isDone = task.status === "done";
  const pendingApproval = task.approval_status === "pending";
  const rejected = task.approval_status === "rejected";

  return (
    <li className={cn("group flex items-start gap-3 px-4", dense ? "py-2.5" : "py-3.5")}>
      <button
        type="button"
        onClick={() => onComplete(task)}
        disabled={busy || pendingApproval}
        aria-label={
          pendingApproval
            ? `${task.title} is waiting for approval`
            : isDone
              ? `${task.title} is done`
              : `Complete ${task.title}`
        }
        className={cn(
          "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-colors",
          pendingApproval
            ? "border-warning/60 bg-warning/10 text-warning"
            : isDone
              ? "border-success bg-success text-success-foreground"
              : "border-ink-soft text-transparent hover:border-accent hover:bg-accent/10 hover:text-accent",
        )}
      >
        <Check className="h-3.5 w-3.5" strokeWidth={3} />
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <Link
            to="/tasks/$taskId"
            params={{ taskId: task.id }}
            className={cn(
              "truncate text-[13.5px] font-medium hover:text-accent",
              isDone ? "text-muted-foreground line-through" : "text-foreground",
            )}
          >
            {task.title}
          </Link>
          <span className={cn("rounded px-1.5 py-[1px] text-[9.5px] font-semibold uppercase tracking-[0.06em]", ORIGIN_TONE[task.origin] || ORIGIN_TONE.manual)}>
            {ORIGIN_LABEL[task.origin] || "Task"}
          </span>
          {pendingApproval && (
            <span className="rounded bg-warning/10 px-1.5 py-[1px] text-[9.5px] font-semibold uppercase tracking-[0.06em] text-warning">
              Waiting approval
            </span>
          )}
          {rejected && (
            <span className="rounded bg-destructive/10 px-1.5 py-[1px] text-[9.5px] font-semibold uppercase tracking-[0.06em] text-destructive">
              Sent back
            </span>
          )}
          {task.reschedule_status === "pending" && (
            <span className="rounded bg-warning/10 px-1.5 py-[1px] text-[9.5px] font-semibold uppercase tracking-[0.06em] text-warning">
              Date change
            </span>
          )}
          {task.priority === "urgent" && (
            <span className="rounded bg-destructive/10 px-1.5 py-[1px] text-[9.5px] font-semibold uppercase tracking-[0.06em] text-destructive">
              Urgent
            </span>
          )}
          {task.priority === "high" && (
            <span className="rounded bg-warning/10 px-1.5 py-[1px] text-[9.5px] font-semibold uppercase tracking-[0.06em] text-warning">
              High
            </span>
          )}
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground">
          <span className={cn("inline-flex items-center gap-1", overdue && "font-medium text-destructive")}>
            <CalendarClock className="h-3 w-3" />
            {task.due_date ? shortDate(task.due_date) : "No date"}
            {overdue && " · overdue"}
          </span>
          {task.project_name && (
            <Link
              to="/projects/$projectId"
              params={{ projectId: task.project_id }}
              className="truncate hover:text-accent"
            >
              {task.project_name}
            </Link>
          )}
          {task.client_name &&
            (task.client_id ? (
              <Link
                to="/clients/$clientId"
                params={{ clientId: task.client_id }}
                className="truncate hover:text-accent"
              >
                {task.client_name}
              </Link>
            ) : (
              <span className="truncate">{task.client_name}</span>
            ))}
          {task.job_number && (
            <Link to="/jobs/$jobId" params={{ jobId: task.job_id }} className="font-mono hover:text-accent">
              {task.job_number}
            </Link>
          )}
          {showAssignee && (
            <span className="inline-flex items-center gap-1">
              <UserRound className="h-3 w-3" />
              {task.assignee_name || "Unassigned"}
            </span>
          )}
        </div>
      </div>

      {onReschedule && !isDone && task.reschedule_status !== "pending" && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`Reschedule ${task.title}`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuLabel className="text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">
              Move to
            </DropdownMenuLabel>
            <DropdownMenuItem onClick={() => onReschedule(task, shift(0))}>Today</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onReschedule(task, shift(1))}>Tomorrow</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onReschedule(task, shift(7))}>Next week</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onReschedule(task, shift(30))}>Next month</DropdownMenuItem>
            <DropdownMenuItem onClick={() => onReschedule(task, task.due_date || "")}>Pick a date</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onReschedule(task, "")}>Remove date</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  );
}