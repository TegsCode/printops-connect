import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ListChecks } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { shortDate } from "@/lib/format";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import BulkApproveTasksDialog from "@/components/approvals/BulkApproveTasksDialog";
import ReviewTaskDialog from "@/components/approvals/ReviewTaskDialog";

export default function PendingTaskApprovalList() {
  const queryClient = useQueryClient();
  const [review, setReview] = useState(null);
  const [selected, setSelected] = useState(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);

  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ["tasks", "pending-approval"],
    queryFn: () => filterAll(base44.entities.Task, { approval_status: "pending" }, 200),
  });

  const pending = useMemo(() => tasks.filter((task) => task.approval_status === "pending"), [tasks]);
  const selectedTasks = pending.filter((task) => selected.has(task.id));
  const atLimit = selectedTasks.length >= 5;

  const toggle = (id) => {
    if (selected.has(id)) {
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      return;
    }
    if (atLimit) {
      toast.error("You can approve up to 5 at a time.");
      return;
    }
    setSelected((prev) => new Set(prev).add(id));
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-border/70 bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-5 py-4">
        <div>
          <h2 className="font-display text-[19px] leading-tight text-foreground">Pipeline tasks waiting</h2>
          <p className="text-[11.5px] text-muted-foreground">
            {pending.length} task{pending.length === 1 ? "" : "s"} marked done by the team
            {pending.length > 0 ? " · tick up to 5 to approve together" : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {selectedTasks.length > 0 && (
            <Button
              size="sm"
              onClick={() => setBulkOpen(true)}
              className="bg-accent text-accent-foreground hover:bg-accent/90"
            >
              Approve selected ({selectedTasks.length})
            </Button>
          )}
          <ListChecks className="h-4 w-4 text-muted-foreground" strokeWidth={1.7} />
        </div>
      </div>

      {isLoading ? (
        <p className="px-5 py-10 text-center text-[12.5px] text-muted-foreground">Loading the queue…</p>
      ) : pending.length === 0 ? (
        <p className="px-5 py-12 text-center text-[12.5px] text-muted-foreground">
          Nothing waiting. A pipeline task lands here when its owner marks it done.
        </p>
      ) : (
        <ul className="divide-y divide-border/60">
          {pending.map((task) => (
            <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
              <div className="flex min-w-0 items-start gap-2.5">
                <Checkbox
                  checked={selected.has(task.id)}
                  disabled={!selected.has(task.id) && atLimit}
                  onCheckedChange={() => toggle(task.id)}
                  className="mt-0.5"
                  aria-label={`Select ${task.title}`}
                />
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {task.pipeline_stage || "Pipeline"}
                    {task.client_name ? ` · ${task.client_name}` : ""}
                  </p>
                  <p className="mt-0.5 truncate text-[13.5px] font-medium text-foreground">{task.title}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {task.assignee_name || "Unassigned"} · by {task.submitted_by || "staff"}
                    {task.submitted_on ? ` on ${shortDate(task.submitted_on)}` : ""}
                  </p>
                  {task.outcome && (
                    <p className="mt-1 line-clamp-2 text-[10.5px] text-muted-foreground">{task.outcome}</p>
                  )}
                </div>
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

      <ReviewTaskDialog
        task={review?.task}
        mode={review?.mode || "approve"}
        open={Boolean(review)}
        onOpenChange={(next) => !next && setReview(null)}
        onDone={() => queryClient.invalidateQueries()}
      />

      <BulkApproveTasksDialog
        tasks={selectedTasks}
        open={bulkOpen}
        onOpenChange={setBulkOpen}
        onDone={() => {
          setSelected(new Set());
          queryClient.invalidateQueries();
        }}
      />
    </section>
  );
}