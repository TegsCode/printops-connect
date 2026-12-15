import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { shortDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import ReviewRescheduleDialog from "@/components/approvals/ReviewRescheduleDialog";

export default function PendingRescheduleList() {
  const queryClient = useQueryClient();
  const [review, setReview] = useState(null);

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ["tasks", "pending-reschedule"],
    queryFn: () => filterAll(base44.entities.Task, { reschedule_status: "pending" }, 200),
  });

  const pending = useMemo(() => tasks.filter((task) => task.reschedule_status === "pending"), [tasks]);

  return (
    <section className="overflow-hidden rounded-2xl border border-border/70 bg-card">
      <div className="flex items-center justify-between border-b border-border/70 px-5 py-4">
        <div>
          <h2 className="font-display text-[19px] leading-tight text-foreground">Date changes waiting</h2>
          <p className="text-[11.5px] text-muted-foreground">
            {pending.length} task{pending.length === 1 ? "" : "s"} asking to move
          </p>
        </div>
        <CalendarClock className="h-4 w-4 text-muted-foreground" strokeWidth={1.7} />
      </div>

      {isLoading ? (
        <p className="px-5 py-10 text-center text-[12.5px] text-muted-foreground">Loading the queue…</p>
      ) : pending.length === 0 ? (
        <p className="px-5 py-12 text-center text-[12.5px] text-muted-foreground">
          Nothing waiting. A date change lands here when someone asks to move a task.
        </p>
      ) : (
        <ul className="divide-y divide-border/60">
          {pending.map((task) => (
            <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {task.client_name || task.project_name || "Task"}
                </p>
                <p className="mt-0.5 truncate text-[13.5px] font-medium text-foreground">{task.title}</p>
                <p className="text-[11px] text-muted-foreground">
                  {task.due_date ? shortDate(task.due_date) : "No date"} →{" "}
                  {task.proposed_due_date ? shortDate(task.proposed_due_date) : "Remove the date"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  by {task.reschedule_submitted_by || task.assignee_name || "staff"}
                  {task.reschedule_submitted_on ? ` on ${shortDate(task.reschedule_submitted_on)}` : ""}
                </p>
                {task.reschedule_reason && (
                  <p className="mt-1 line-clamp-2 text-[10.5px] text-muted-foreground">{task.reschedule_reason}</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Button size="sm" variant="outline" onClick={() => setReview({ task, mode: "reject" })}>
                  Send back
                </Button>
                <Button
                  size="sm"
                  onClick={() => setReview({ task, mode: "approve" })}
                  className="bg-accent text-accent-foreground hover:bg-accent/90"
                >
                  Approve
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ReviewRescheduleDialog
        task={review?.task}
        mode={review?.mode || "approve"}
        open={Boolean(review)}
        onOpenChange={(next) => !next && setReview(null)}
        onDone={() => queryClient.invalidateQueries()}
      />
    </section>
  );
}