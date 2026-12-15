import { createFileRoute, useNavigate } from "@tanstack/react-router";
import PageHeader from "@/components/PageHeader";
import LeadForm from "@/components/leads/LeadForm";

export const Route = createFileRoute("/_authed/leads/new")({
  head: () => ({ meta: [{ title: "New lead — PressLedger" }] }),
  component: NewLeadPage,
});

function NewLeadPage() {
  const navigate = useNavigate();

  return (
    <div className="mx-auto max-w-[820px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        eyebrow="Leads"
        title="New lead"
        lead="Only a business or contact name is required. Everything else can be filled in as you learn it."
      />
      <div className="card-block mt-6 p-4 sm:p-6">
        <LeadForm
          onSaved={(lead) => navigate({ to: "/leads/$leadId", params: { leadId: lead.id } })}
          onCancel={() => navigate({ to: "/leads" })}
        />
      </div>
    </div>
  );
}