import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ShieldAlert } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { useAuth } from "@/lib/AuthContext";
import { can } from "@/lib/permissions";
import { getApprovalPinStatus } from "@/lib/stage-fns";
import { shortDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import ReviewStageDialog from "@/components/dashboard/ReviewStageDialog";

export default function ApprovalsPanel() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const loadPin = useServerFn(getApprovalPinStatus);
  const [review, setReview] = useState(null);

  const { data: jobs = [] } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => filterAll(base44.entities.Job, {}, 400),
  });
  const { data: pinStatus } = useQuery({
    queryKey: ["approval-pin"],
    queryFn: () => loadPin(),
    enabled: can(user, "approvals.review"),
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

  if (!can(user, "approvals.review") || pending.length === 0) return null;

  return (
    <section className="mt-6 overflow-hidden rounded-2xl border border-warning/30 bg-warning/5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warning/30 px-5 py-4">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-warning" strokeWidth={1.8} />
          <div>
            <h2 className="font-display text-[19px] leading-tight text-foreground">Waiting for your approval</h2>
            <p className="text-[11.5px] text-muted-foreground">
              {pending.length} stage{pending.length === 1 ? "" : "s"} marked done by the shop
            </p>
          </div>
        </div>
        {!pinStatus?.set && (
          <Link to="/settings" className="text-[11.5px] font-medium text-foreground underline">
            Set the approval PIN in Settings
          </Link>
        )}
      </div>
      <ul className="divide-y divide-warning/20">
        {pending.map((item) => (
          <li key={`${item.job.id}-${item.index}`} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-foreground">
                {item.stage.name} · {item.job.product}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {item.job.job_number} · {item.job.client_name} · by {item.stage.submitted_by || "staff"} on{" "}
                {shortDate(item.stage.submitted_on)}
              </p>
              {item.stage.notes && <p className="text-[10.5px] text-muted-foreground">{item.stage.notes}</p>}
            </div>
            <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto">
              <Button size="sm" variant="ghost" asChild className="h-10 flex-1 sm:h-8 sm:flex-none">
                <Link to="/jobs/$jobId" params={{ jobId: item.job.id }}>
                  Open job
                </Link>
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setReview({ item, mode: "reject" })}
                className="h-10 flex-1 sm:h-8 sm:flex-none"
              >
                Send back
              </Button>
              <Button
                size="sm"
                onClick={() => setReview({ item, mode: "approve" })}
                className="h-10 w-full bg-accent text-accent-foreground hover:bg-accent/90 sm:h-8 sm:w-auto"
              >
                Approve
              </Button>
            </div>
          </li>
        ))}
      </ul>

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