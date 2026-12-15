import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getApprovalPinStatus } from "@/lib/stage-fns";
import { isAdmin, requireGrant } from "@/lib/permissions";
import { useAuth } from "@/lib/AuthContext";
import PageHeader from "@/components/PageHeader";
import PendingApprovalList from "@/components/approvals/PendingApprovalList";
import PendingTaskApprovalList from "@/components/approvals/PendingTaskApprovalList";
import PendingRescheduleList from "@/components/approvals/PendingRescheduleList";
import RecentDecisions from "@/components/approvals/RecentDecisions";
import PinSetupCard from "@/components/approvals/PinSetupCard";

export const Route = createFileRoute("/_authed/approvals")({
  ...requireGrant("approvals.review"),
  head: () => ({ meta: [{ title: "Approvals — PressLedger" }] }),
  component: ApprovalsPage,
});

function ApprovalsPage() {
  const { user } = useAuth();
  const loadPin = useServerFn(getApprovalPinStatus);
  const { data: pinStatus } = useQuery({
    queryKey: ["approval-pin"],
    queryFn: () => loadPin(),
    enabled: isAdmin(user),
  });

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        eyebrow="Work"
        title="Approvals"
        lead="Work the shop has marked done, and date changes waiting for you. Nothing moves until you clear it."
      />

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-5">
          <PendingApprovalList />
          <PendingTaskApprovalList />
          <PendingRescheduleList />
        </div>
        <div className="space-y-5">
          {isAdmin(user) && <PinSetupCard isSet={Boolean(pinStatus?.set)} />}
          <RecentDecisions />
        </div>
      </div>
    </div>
  );
}