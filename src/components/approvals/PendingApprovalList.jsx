import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldCheck } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { shortDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import ReviewStageDialog from "@/components/dashboard/ReviewStageDialog";

export default function PendingApprovalList() {
  const queryClient = useQueryClient();
  const [review, setReview] = useState(null);

  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => filterAll(base44.entities.Job, {}, 400),
  });

  const pending = useMemo(
    () =>
      jobs.flatMap((job) =>
        (job.stages || [])
          .map((stage, index) => ({ job, stage, index }))
          .filter((item) => item.stage.status === "awaiting_approval"),
      ),
    [jobs],
  );

  return (
    <section className="overflow-hidden rounded-2xl border border-border/70 bg-card">
      <div className="flex items-center justify-between border-b border-border/70 px-5 py-4">
        <div>
          <h2 className="font-display text-[19px] leading-tight text-foreground">Waiting for you</h2>
          <p className="text-[11.5px] text-muted-foreground">
            {pending.length} stage{pending.length === 1 ? "" : "s"} marked done by the shop
          </p>
        </div>
        <ShieldCheck className="h-4 w-4 text-muted-foreground" strokeWidth={1.7} />
      </div>

      {isLoading ? (
        <p className="px-5 py-10 text-center text-[12.5px] text-muted-foreground">Loading the queue…</p>
      ) : pending.length === 0 ? (
        <p className="px-5 py-12 text-center text-[12.5px] text-muted-foreground">
          Nothing waiting. Stages land here the moment a staff member marks one done.
        </p>
      ) : (
        <ul className="divide-y divide-border/60">
          {pending.map((item) => (
            <li
              key={`${item.job.id}-${item.index}`}
              className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Link
                    to="/jobs/$jobId"
                    params={{ jobId: item.job.id }}
                    className="font-mono text-[11px] text-muted-foreground hover:text-accent"
                  >
                    {item.job.job_number}
                  </Link>
                  {item.job.priority === "rush" && (
                    <span className="rounded-full bg-accent/10 px-2 py-[2px] text-[9.5px] font-medium text-accent">
                      Rush
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-[13.5px] font-medium text-foreground">
                  {item.stage.name} · {item.job.product}
                </p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {item.job.client_name} · by {item.stage.submitted_by || "staff"}
                  {item.stage.submitted_on ? ` on ${shortDate(item.stage.submitted_on)}` : ""}
                </p>
                {item.stage.notes && (
                  <p className="mt-1 line-clamp-2 text-[10.5px] text-muted-foreground">{item.stage.notes}</p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Button size="sm" variant="outline" onClick={() => setReview({ item, mode: "reject" })}>
                  Send back
                </Button>
                <Button
                  size="sm"
                  onClick={() => setReview({ item, mode: "approve" })}
                  className="bg-accent text-accent-foreground hover:bg-accent/90"
                >
                  Approve
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ReviewStageDialog
        item={review?.item}
        mode={review?.mode || "approve"}
        open={Boolean(review)}
        onOpenChange={(next) => !next && setReview(null)}
        onDone={() => queryClient.invalidateQueries()}
      />
    </section>
  );
}