import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { similarGroups } from "@/lib/clientGraph";
import { useAuth } from "@/lib/AuthContext";
import { isAdmin } from "@/lib/permissions";
import PageHeader from "@/components/PageHeader";
import MergeGroupCard from "@/components/crm/MergeGroupCard";

export const Route = createFileRoute("/_authed/clients/mentions")({
  head: () => ({ meta: [{ title: "Merge profiles — PressLedger" }] }),
  component: MergePage,
});

function MergePage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const { data: clients = [], isLoading } = useQuery({
    queryKey: ["clients"],
    queryFn: () => filterAll(base44.entities.Client, {}, 400),
  });

  // Dismissed sets are remembered for admins, who are the ones who merge.
  const { data: dismissals = [] } = useQuery({
    queryKey: ["merge-dismissals"],
    queryFn: () => filterAll(base44.entities.MergeDismissal, {}, 300),
    enabled: isAdmin(user),
  });

  // Every typed name gets its own profile, so look for the ones that are
  // really the same customer and offer them as one set — leaving out any set
  // the shop already said is not the same customer.
  const groups = useMemo(() => {
    const jobsIn = (group) => group.reduce((s, c) => s + Number(c.job_count || 0), 0);
    const dismissed = dismissals
      .map((entry) => new Set(entry.client_ids || []))
      .filter((ids) => ids.size > 1);
    return similarGroups(clients)
      .filter((group) => {
        const ids = new Set(group.map((client) => client.id));
        return !dismissed.some((entry) => [...entry].every((id) => ids.has(id)));
      })
      .sort((a, b) => b.length - a.length || jobsIn(b) - jobsIn(a));
  }, [clients, dismissals]);

  return (
    <div className="mx-auto max-w-[980px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        title="Merge profiles"
        lead="Every name typed becomes its own profile. When two or more profiles look like the same customer, merge them here so their jobs, payments and totals sit on one profile."
        action={
          <Link
            to="/clients"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-ink bg-card px-4 py-2.5 text-[12.5px] font-bold text-foreground transition-colors hover:border-ink-soft hover:bg-secondary"
          >
            All clients
          </Link>
        }
      />

      <p className="mt-4 text-[12px] text-muted-foreground">
        {isLoading
          ? "Looking for similar profiles…"
          : groups.length
            ? `${groups.length} ${groups.length === 1 ? "set" : "sets"} of similar profiles`
            : "No similar profiles"}
      </p>

      <div className="mt-4 space-y-3">
        {groups.map((group) => (
          <MergeGroupCard
            key={group.map((c) => c.id).join("-")}
            group={group}
            canMerge={isAdmin(user)}
            onMerged={() => queryClient.invalidateQueries()}
          />
        ))}

        {!isLoading && groups.length === 0 && (
          <div className="rounded-block border border-dashed border-ink/40 bg-card/50 px-5 py-14 text-center">
            <p className="font-display text-[22px] font-semibold text-foreground">Nothing to merge</p>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              Every profile looks distinct. New duplicates show up here as names are typed.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}