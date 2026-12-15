import { createFileRoute } from "@tanstack/react-router";
import { isPermanentAdmin, requireGrant } from "@/lib/permissions";
import { useAuth } from "@/lib/AuthContext";
import PageHeader from "@/components/PageHeader";
import FuturePlans from "@/components/reports/FuturePlans";

export const Route = createFileRoute("/_authed/future-plans")({
  ...requireGrant("reports"),
  head: () => ({ meta: [{ title: "Future plans — PressLedger" }] }),
  component: FuturePlansPage,
});

function FuturePlansPage() {
  const { user } = useAuth();

  if (!isPermanentAdmin(user)) {
    return (
      <div className="mx-auto max-w-[760px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
        <PageHeader title="Future plans" lead="Only the founding admin can see the app's future plans." />
        <div className="mt-5 rounded-2xl border border-border/70 bg-card p-6 text-[12.5px] text-muted-foreground">
          Ask the founding admin to add or review plans for the app.
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[820px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        title="Future plans"
        eyebrow="Founding admin only"
        lead="Changes we want to make later, kept here so we don't start from square one."
      />
      <div className="mt-5">
        <FuturePlans />
      </div>
    </div>
  );
}