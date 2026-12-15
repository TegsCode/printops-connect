import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { shortDate } from "@/lib/format";

export default function RecentDecisions() {
  const { data: jobs = [] } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => filterAll(base44.entities.Job, {}, 400),
  });

  const recent = useMemo(
    () =>
      jobs
        .flatMap((job) =>
          (job.stages || [])
            .filter((stage) => stage.reviewed_on)
            .map((stage) => ({ job, stage })),
        )
        .sort((a, b) => String(b.stage.reviewed_on).localeCompare(String(a.stage.reviewed_on)))
        .slice(0, 6),
    [jobs],
  );

  return (
    <section className="rounded-2xl border border-border/70 bg-card">
      <div className="border-b border-border/70 px-5 py-4">
        <h2 className="font-display text-[19px] leading-tight text-foreground">Recently decided</h2>
        <p className="text-[11.5px] text-muted-foreground">The last few approvals and send-backs</p>
      </div>
      <ul className="divide-y divide-border/60">
        {recent.length === 0 && (
          <li className="px-5 py-8 text-center text-[12.5px] text-muted-foreground">No decisions yet.</li>
        )}
        {recent.map(({ job, stage }, i) => {
          const approved = stage.status === "completed";
          return (
            <li key={`${job.id}-${stage.name}-${i}`} className="px-5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-[12.5px] font-medium text-foreground">
                  {stage.name} · {job.job_number}
                </p>
                <span
                  className={
                    approved
                      ? "shrink-0 rounded-full bg-success/10 px-2 py-[2px] text-[9.5px] font-medium text-success"
                      : "shrink-0 rounded-full bg-destructive/10 px-2 py-[2px] text-[9.5px] font-medium text-destructive"
                  }
                >
                  {approved ? "Approved" : "Sent back"}
                </span>
              </div>
              <p className="text-[10.5px] text-muted-foreground">
                {job.client_name} · {shortDate(stage.reviewed_on)}
                {stage.review_note ? ` · ${stage.review_note}` : ""}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}