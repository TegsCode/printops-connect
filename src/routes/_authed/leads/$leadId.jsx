import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowRight, Pencil, Target, Trash2, UserPlus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { naira, shortDate } from "@/lib/format";
import { rankMatches } from "@/lib/clientGraph";
import { deleteLead, listCrmConfig, saveLead } from "@/lib/lead-fns";
import { assignPipelineOwner } from "@/lib/crm-fns";
import { listTeamDirectory } from "@/lib/team-fns";
import { useAuth } from "@/lib/AuthContext";
import { isAdmin } from "@/lib/permissions";
import PageHeader from "@/components/PageHeader";
import StatusPill from "@/components/StatusPill";
import LeadForm from "@/components/leads/LeadForm";
import ConvertLeadDialog from "@/components/leads/ConvertLeadDialog";
import PipelineProcessCard from "@/components/crm/PipelineProcessCard";
import PipelineProcessDialog from "@/components/crm/PipelineProcessDialog";
import CustomerTimeline from "@/components/timeline/CustomerTimeline";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authed/leads/$leadId")({
  head: () => ({ meta: [{ title: "Lead — PressLedger" }] }),
  component: LeadPage,
});

const QUICK_STATUS = [
  { value: "new", label: "New" },
  { value: "working", label: "Working" },
  { value: "qualified", label: "Qualified" },
  { value: "lost", label: "Lost" },
  { value: "dormant", label: "Dormant" },
];

const stageLabel = (value = "") =>
  String(value)
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

function Row({ label, value }) {
  if (!value) return null;
  return (
    <div className="flex items-start justify-between gap-3 border-b border-ink/60 py-1.5 last:border-0">
      <span className="text-[11.5px] text-muted-foreground">{label}</span>
      <span className="text-right text-[12px] font-medium text-foreground">{value}</span>
    </div>
  );
}

function LeadPage() {
  const { leadId } = Route.useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const save = useServerFn(saveLead);
  const remove = useServerFn(deleteLead);
  const assignOwner = useServerFn(assignPipelineOwner);

  const [editOpen, setEditOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);
  const [pipelineOpen, setPipelineOpen] = useState(false);
  const [editingProcess, setEditingProcess] = useState(null);
  const [assigningOwner, setAssigningOwner] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [statusSaving, setStatusSaving] = useState(false);

  const { data: lead, isLoading } = useQuery({
    queryKey: ["lead", leadId],
    queryFn: async () => (await filterAll(base44.entities.Lead, { id: leadId }, 1))[0] || null,
  });
  const { data: opportunities = [] } = useQuery({
    queryKey: ["opportunities", "lead", leadId],
    queryFn: () => filterAll(base44.entities.Opportunity, { lead_id: leadId }, 100),
    enabled: Boolean(lead),
  });
  const { data: config = { pipelines: [], sources: [] } } = useQuery({
    queryKey: ["crm-config"],
    queryFn: () => listCrmConfig(),
  });
  const { data: team = [] } = useQuery({
    queryKey: ["team-directory"],
    queryFn: () => listTeamDirectory(),
  });
  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: () => filterAll(base44.entities.Client, {}, 400),
  });
  const { data: leads = [] } = useQuery({
    queryKey: ["leads"],
    queryFn: () => filterAll(base44.entities.Lead, {}, 500),
  });
  const { data: allTasks = [] } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => filterAll(base44.entities.Task, {}, 500),
  });

  const process = opportunities.find((item) => item.pipeline_id) || opportunities[0] || null;
  const pipelineConfig = process
    ? config.pipelines.find((item) => item.id === process.pipeline_id) || null
    : null;

  const timelineTasks = useMemo(
    () =>
      allTasks.filter(
        (task) =>
          task.lead_id === leadId ||
          (task.opportunity_id && opportunities.some((item) => item.id === task.opportunity_id)),
      ),
    [allTasks, opportunities, leadId],
  );

  const matches = useMemo(() => {
    if (!lead) return [];
    return rankMatches(
      {
        name: lead.business_name || lead.name,
        business_name: lead.business_name,
        phone: lead.phone,
        email: lead.email,
        address: lead.address,
      },
      [...clients, ...leads.filter((item) => item.id !== lead.id)],
      4,
    ).filter(({ client }) => client.id !== lead.id);
  }, [lead, clients, leads]);

  const changeStatus = async (status) => {
    setStatusSaving(true);
    try {
      await save({ data: { id: lead.id, status } });
      toast.success("Status updated.");
      await queryClient.invalidateQueries();
    } catch (error) {
      toast.error(error?.message || "That did not go through.");
    } finally {
      setStatusSaving(false);
    }
  };

  const handleAssignOwner = async (item, email) => {
    setAssigningOwner(true);
    try {
      await assignOwner({ data: { id: item.id, owner_email: email } });
      toast.success("Pipeline assigned.");
      await queryClient.invalidateQueries();
    } catch (error) {
      toast.error(error?.message || "That assignment did not go through.");
    } finally {
      setAssigningOwner(false);
    }
  };

  const handleRemove = async () => {
    try {
      await remove({ data: { id: lead.id } });
      toast.success("Lead deleted.");
      await queryClient.invalidateQueries();
      navigate({ to: "/leads" });
    } catch (error) {
      toast.error(error?.message || "That lead could not be deleted.");
    } finally {
      setRemoving(false);
    }
  };

  if (isLoading) {
    return <p className="px-6 py-16 text-center text-[13px] text-muted-foreground">Loading the lead…</p>;
  }
  if (!lead) {
    return (
      <div className="card-block mx-auto mt-10 max-w-md px-6 py-12 text-center">
        <Target className="mx-auto h-7 w-7 text-muted-foreground/60" />
        <p className="mt-3 font-display text-[18px] text-foreground">This lead is not available</p>
        <p className="mt-1.5 text-[12.5px] text-muted-foreground">
          It may have been deleted, or it belongs to someone else.
        </p>
        <Button asChild className="mt-4">
          <Link to="/leads">Back to leads</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1120px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        eyebrow="Lead"
        title={lead.business_name || lead.name}
        lead={[lead.name !== (lead.business_name || lead.name) ? lead.name : "", lead.industry, lead.city]
          .filter(Boolean)
          .join(" · ")}
        action={
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Button variant="outline" onClick={() => setEditOpen(true)} className="flex-1 sm:flex-none">
              <Pencil className="mr-2 h-4 w-4" /> Edit
            </Button>
            {lead.status !== "converted" && (
              <Button variant="outline" onClick={() => setConvertOpen(true)} className="flex-1 sm:flex-none">
                <UserPlus className="mr-2 h-4 w-4" /> Convert
              </Button>
            )}
          </div>
        }
      />

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <StatusPill status={lead.status} kind="lead" />
        <span className="rounded-md border border-ink bg-card px-2 py-1 text-[11px] text-muted-foreground">
          {lead.source_name || "No source"}
          {lead.campaign ? ` · ${lead.campaign}` : ""}
        </span>
        <span className="rounded-md border border-ink bg-card px-2 py-1 text-[11px] text-muted-foreground">
          Owner: {lead.owner_name || "Unassigned"}
        </span>
        {lead.priority !== "normal" && (
          <span className="rounded-md border border-warning/30 bg-warning/10 px-2 py-1 text-[11px] font-medium capitalize text-warning">
            {lead.priority}
          </span>
        )}
      </div>

      {lead.client_id && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-success/30 bg-success/5 px-3 py-2.5">
          <p className="text-[12px] text-foreground">
            Converted to a client{lead.converted_on ? ` on ${shortDate(lead.converted_on)}` : ""}.
          </p>
          <Button asChild size="sm" variant="outline">
            <Link to="/clients/$clientId" params={{ clientId: lead.client_id }}>
              Open client profile <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      )}

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-4">
          <section className="card-block p-4">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.1em] text-foreground/70">Next action</h2>
            {lead.next_action || lead.next_action_date ? (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] font-medium text-foreground">{lead.next_action || "No action written"}</p>
                <p
                  className={`text-[12px] ${
                    lead.next_action_date && lead.next_action_date < new Date().toISOString().slice(0, 10)
                      ? "font-semibold text-destructive"
                      : "text-muted-foreground"
                  }`}
                >
                  {lead.next_action_date ? shortDate(lead.next_action_date) : "No date"}
                </p>
              </div>
            ) : (
              <p className="mt-1.5 text-[12.5px] text-muted-foreground">
                Nothing booked. Add a next action so this lead does not go quiet.
              </p>
            )}
            {lead.re_engage_on && (
              <p className="mt-2 text-[11px] text-muted-foreground">Revisit on {shortDate(lead.re_engage_on)}</p>
            )}
            {lead.status === "lost" && lead.lost_reason && (
              <p className="mt-2 text-[11.5px] text-destructive">Lost: {lead.lost_reason}</p>
            )}
          </section>

          <PipelineProcessCard
            process={process}
            pipeline={pipelineConfig}
            lead={lead}
            team={team}
            opportunities={opportunities}
            onConnect={() => {
              setEditingProcess(null);
              setPipelineOpen(true);
            }}
            onEdit={(item) => {
              setEditingProcess(item);
              setPipelineOpen(true);
            }}
            onAssign={handleAssignOwner}
            busy={assigningOwner}
          />

          <CustomerTimeline
            customerType="lead"
            customer={lead}
            tasks={timelineTasks}
            opportunities={opportunities}
          />

          <section className="card-block p-4">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.1em] text-foreground/70">Contact</h2>
            <div className="mt-2">
              <Row label="Contact person" value={lead.name} />
              <Row label="Phone" value={lead.phone} />
              <Row label="Other phone" value={lead.alt_phone} />
              <Row label="Email" value={lead.email} />
              <Row label="Address" value={lead.address} />
              <Row label="City or area" value={lead.city} />
              <Row label="Market or landmark" value={lead.shop_location} />
            </div>
          </section>

          {lead.notes && (
            <section className="card-block p-4">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.1em] text-foreground/70">Notes</h2>
              <p className="mt-2 whitespace-pre-wrap text-[12.5px] leading-relaxed text-foreground/85">
                {lead.notes}
              </p>
            </section>
          )}
        </div>

        <aside className="space-y-4">
          <section className="card-block p-4">
            <h2 className="text-[11px] font-bold uppercase tracking-[0.1em] text-foreground/70">Snapshot</h2>
            <div className="mt-2">
              <Row label="Category" value={stageLabel(lead.business_category)} />
              <Row label="Industry" value={lead.industry} />
              <Row label="Products" value={(lead.products || []).join(", ")} />
              <Row label="Estimated value" value={lead.estimated_value ? naira(lead.estimated_value) : ""} />
              <Row label="Estimated quantity" value={lead.estimated_quantity || ""} />
              <Row label="Budget known" value={lead.budget_known ? "Yes" : "No"} />
              <Row label="Decision maker" value={lead.decision_maker} />
              <Row label="Timeline" value={lead.timeline} />
              <Row label="Quotation given" value={lead.quotation_given ? "Yes" : "No"} />
              <Row label="Field marketer" value={lead.assigned_marketer} />
              <Row label="Owner" value={lead.owner_name} />
              <Row label="Source" value={lead.source_name} />
              <Row label="Campaign" value={lead.campaign} />
              <Row label="Last activity" value={lead.last_activity ? shortDate(lead.last_activity) : ""} />
            </div>
            {lead.status !== "converted" && (
              <div className="mt-3 border-t border-ink pt-3">
                <p className="text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">Move status</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {QUICK_STATUS.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => changeStatus(option.value)}
                      disabled={statusSaving || lead.status === option.value}
                      className={`rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition-colors ${
                        lead.status === option.value
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-ink bg-card text-muted-foreground hover:text-foreground"
                      } disabled:opacity-100`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {lead.tags?.length > 0 && (
            <section className="card-block p-4">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.1em] text-foreground/70">Tags</h2>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {lead.tags.map((tag) => (
                  <span key={tag} className="rounded-md bg-secondary px-2 py-1 text-[11px] text-foreground/75">
                    {tag}
                  </span>
                ))}
              </div>
            </section>
          )}

          {matches.length > 0 && (
            <section className="card-block p-4">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.1em] text-foreground/70">
                Looks similar to
              </h2>
              <div className="mt-2 space-y-1.5">
                {matches.map(({ client: match }) => (
                  <Link
                    key={match.id}
                    to={match.business_name !== undefined && match.client_type ? "/clients/$clientId" : "/leads/$leadId"}
                    params={match.client_type ? { clientId: match.id } : { leadId: match.id }}
                    className="block truncate rounded-md border border-ink px-2.5 py-2 text-[12px] text-foreground hover:bg-secondary/60"
                  >
                    {match.business_name || match.name}
                    {match.phone ? ` · ${match.phone}` : ""}
                  </Link>
                ))}
              </div>
            </section>
          )}

          {isAdmin(user) && (
            <section className="card-block p-4">
              <h2 className="text-[11px] font-bold uppercase tracking-[0.1em] text-destructive">Danger</h2>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                Deleting a lead removes it for everyone. Its pipeline process stays, without the lead link.
              </p>
              <Button variant="outline" className="mt-2.5 w-full text-destructive" onClick={() => setRemoving(true)}>
                <Trash2 className="mr-2 h-4 w-4" /> Delete lead
              </Button>
            </section>
          )}
        </aside>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-[720px]">
          <DialogHeader>
            <DialogTitle className="font-heading text-[19px]">Edit lead</DialogTitle>
          </DialogHeader>
          <LeadForm lead={lead} onSaved={() => setEditOpen(false)} onCancel={() => setEditOpen(false)} />
        </DialogContent>
      </Dialog>

      <ConvertLeadDialog
        lead={lead}
        open={convertOpen}
        onOpenChange={setConvertOpen}
        onConverted={() => queryClient.invalidateQueries()}
      />

      <PipelineProcessDialog
        open={pipelineOpen}
        onOpenChange={setPipelineOpen}
        process={editingProcess}
        lead={lead}
        pipelines={config.pipelines}
        team={team}
      />

      <AlertDialog open={removing} onOpenChange={setRemoving}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this lead?</AlertDialogTitle>
            <AlertDialogDescription>
              “{lead.business_name || lead.name}” is removed for everyone. Its pipeline process stays, but the lead
              link is cleared.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemove}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete lead
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}