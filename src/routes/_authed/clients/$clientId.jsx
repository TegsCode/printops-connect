import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { similarity } from "@/lib/clientGraph";
import { useAuth } from "@/lib/AuthContext";
import { can } from "@/lib/permissions";
import { initials, naira, shortDate } from "@/lib/format";
import { listCrmConfig } from "@/lib/lead-fns";
import { listTeamDirectory } from "@/lib/team-fns";
import { assignPipelineOwner } from "@/lib/crm-fns";
import ClientEditDialog from "@/components/crm/ClientEditDialog";
import CustomerTimeline from "@/components/timeline/CustomerTimeline";
import PipelineProcessCard from "@/components/crm/PipelineProcessCard";
import PipelineProcessDialog from "@/components/crm/PipelineProcessDialog";
import RecordPaymentDialog from "@/components/accounting/RecordPaymentDialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Banknote, MoreHorizontal } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/_authed/clients/$clientId")({
  head: () => ({ meta: [{ title: "Client profile — PressLedger" }] }),
  component: ClientProfile,
});

function ClientProfile() {
  const { clientId } = Route.useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const assignOwner = useServerFn(assignPipelineOwner);
  const [payOpen, setPayOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [draft, setDraft] = useState(null);
  const [savingNotes, setSavingNotes] = useState(false);
  const [pipelineOpen, setPipelineOpen] = useState(false);
  const [editingProcess, setEditingProcess] = useState(null);
  const [assigningOwner, setAssigningOwner] = useState(false);

  const { data: clients = [], isLoading } = useQuery({
    queryKey: ["client", clientId],
    queryFn: () => filterAll(base44.entities.Client, { id: clientId }, 1),
  });
  const { data: allClients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: () => filterAll(base44.entities.Client, {}, 400),
  });
  const { data: jobs = [] } = useQuery({
    queryKey: ["client-jobs", clientId],
    queryFn: () => filterAll(base44.entities.Job, { client_id: clientId }, 300),
  });
  const { data: payments = [] } = useQuery({
    queryKey: ["client-payments", clientId],
    queryFn: () => filterAll(base44.entities.Payment, { client_id: clientId }, 300),
  });
  const { data: tasks = [] } = useQuery({
    queryKey: ["client-tasks", clientId],
    queryFn: () => filterAll(base44.entities.Task, { client_id: clientId }, 300),
  });
  const { data: opportunities = [] } = useQuery({
    queryKey: ["client-opportunities", clientId],
    queryFn: () => filterAll(base44.entities.Opportunity, { client_id: clientId }, 50),
  });
  const { data: config = { pipelines: [], sources: [] } } = useQuery({
    queryKey: ["crm-config"],
    queryFn: () => listCrmConfig(),
  });
  const { data: team = [] } = useQuery({
    queryKey: ["team-directory"],
    queryFn: () => listTeamDirectory(),
  });

  const saveNotes = async () => {
    setSavingNotes(true);
    try {
      await base44.entities.Client.update(clientId, { notes: draft ?? "" });
      toast.success("Note saved to the profile.");
      await queryClient.invalidateQueries();
      setDraft(null);
    } catch (error) {
      toast.error(error?.message || "The note could not be saved.");
    } finally {
      setSavingNotes(false);
    }
  };

  if (isLoading) {
    return <div className="px-6 py-16 text-center text-[13px] text-muted-foreground">Loading profile…</div>;
  }

  const client = clients[0];
  if (!client) {
    return (
      <div className="mx-auto max-w-xl px-6 py-20 text-center">
        <p className="font-display text-2xl text-foreground">This profile is not on file</p>
        <Link to="/clients" className="mt-3 inline-block text-[12.5px] font-medium text-accent">
          Back to clients
        </Link>
      </div>
    );
  }

  const archived = client.status === "archived";
  const process = opportunities.find((item) => item.pipeline_id) || opportunities[0] || null;
  const pipelineConfig = process
    ? config.pipelines.find((item) => item.id === process.pipeline_id) || null
    : null;

  const toggleArchive = async () => {
    setArchiving(true);
    try {
      await base44.entities.Client.update(client.id, { status: archived ? "active" : "archived" });
      await queryClient.invalidateQueries();
      toast.success(archived ? "Client restored." : "Client archived.");
    } catch (error) {
      toast.error(error?.message || "That change could not be saved.");
    } finally {
      setArchiving(false);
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

  const similar = allClients
    .filter((c) => c.id !== client.id)
    .map((c) => ({ client: c, score: similarity(client, c) }))
    .filter((r) => r.score >= 0.3)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <div data-tour="client-head" className="flex items-start gap-3.5">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-secondary text-[18px] font-semibold text-foreground">
          {initials(client.business_name || client.name)}
        </span>
        <div>
          <h1 className="font-heading text-[24px] font-semibold leading-tight tracking-[-0.015em] text-foreground">
            {client.business_name || client.name}
          </h1>
          <p className="mt-1 text-[12.5px] text-muted-foreground">
            {client.phone || "No phone"}
            {client.alt_phone ? ` · ${client.alt_phone}` : ""}
            {client.email ? ` · ${client.email}` : ""}
          </p>
          {client.address && <p className="text-[12px] text-muted-foreground">{client.address}</p>}
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="rounded-md border border-ink bg-accent/15 px-2.5 py-[1px] text-[9.5px] font-semibold uppercase tracking-wide text-accent">
              {client.client_type === "individual" ? "Individual" : "Business"}
            </span>
            {client.status && client.status !== "active" && (
              <span className="rounded-md border border-ink bg-secondary px-2.5 py-[1px] text-[9.5px] font-semibold uppercase tracking-wide text-muted-foreground">
                {client.status}
              </span>
            )}
            {(client.tags || []).map((t) => (
              <span key={t} className="rounded-md border border-ink/40 bg-secondary px-2.5 py-[1px] text-[9.5px] font-bold text-foreground">
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div data-tour="client-metrics" className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card-block p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Jobs</p>
          <p className="mt-1.5 font-display text-[20px] leading-none sm:text-[26px] text-foreground">{client.job_count || jobs.length}</p>
        </div>
        <div className="card-block p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Billed</p>
          <p className="mt-1.5 font-display text-[20px] leading-none sm:text-[26px] text-foreground">{naira(client.total_billed)}</p>
        </div>
        <div className="card-block p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Received</p>
          <p className="mt-1.5 font-display text-[20px] leading-none sm:text-[26px] text-foreground">{naira(client.total_paid)}</p>
        </div>
        <div className="rounded-block border border-ink bg-panel p-4 text-panel-foreground shadow-block">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-panel-foreground/50">Still owed</p>
          <p className="mt-1.5 font-display text-[20px] leading-none sm:text-[26px]">{naira(client.outstanding)}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <Button
          onClick={() => setPayOpen(true)}
          className="h-11 w-full bg-accent text-accent-foreground hover:bg-accent/90 sm:h-9 sm:w-auto"
        >
          <Banknote className="mr-2 h-4 w-4" /> Record payment
        </Button>
        <Button variant="outline" asChild className="h-11 w-full sm:h-9 sm:w-auto">
          <Link to="/jobs/new" search={{ clientId: client.id }}>
            New job
          </Link>
        </Button>
        {can(user, "clients.edit") && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-11 w-full sm:h-9 sm:w-auto">
                <MoreHorizontal className="mr-2 h-4 w-4" /> More
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-[204px]">
              <DropdownMenuItem onClick={() => setEditOpen(true)} className="py-2.5 text-[13px]">
                Edit details
              </DropdownMenuItem>
              <DropdownMenuItem onClick={toggleArchive} disabled={archiving} className="py-2.5 text-[13px]">
                {archiving && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
                {archived ? "Restore client" : "Archive client"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <CustomerTimeline
            customerType="client"
            customer={client}
            jobs={jobs}
            payments={payments}
            tasks={tasks}
            opportunities={opportunities}
          />

          <section data-tour="client-jobs" className="card-block">
            <div className="border-b border-ink/60 px-5 py-4">
              <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Job history</h2>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5 text-[9px] uppercase tracking-[0.12em]">Job</TableHead>
                  <TableHead className="text-[9px] uppercase tracking-[0.12em]">Stage</TableHead>
                  <TableHead className="pr-5 text-right text-[9px] uppercase tracking-[0.12em]">Value</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobs.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={3} className="py-8 text-center text-[12px] text-muted-foreground">
                      No jobs yet.
                    </TableCell>
                  </TableRow>
                )}
                {jobs.map((j) => (
                  <TableRow key={j.id}>
                    <TableCell className="pl-5">
                      <Link to="/jobs/$jobId" params={{ jobId: j.id }} className="font-mono text-[11px] hover:text-accent">
                        {j.job_number}
                      </Link>
                      <p className="text-[10.5px] text-muted-foreground">{j.product}</p>
                    </TableCell>
                    <TableCell className="text-[11px] text-muted-foreground">{j.current_stage || "—"}</TableCell>
                    <TableCell className="pr-5 text-right">
                      <p className="font-mono text-[11.5px]">{naira(j.total_value)}</p>
                      <p className="text-[10px] text-muted-foreground">{shortDate(j.date_received)}</p>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>

          <PipelineProcessCard
            process={process}
            pipeline={pipelineConfig}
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

          <section className="card-block p-5">
            <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Notes</h2>
            {can(user, "clients.edit") ? (
              <>
                <Textarea
                  value={draft ?? client.notes ?? ""}
                  onChange={(e) => setDraft(e.target.value)}
                  className="mt-3 min-h-[110px] text-[12.5px]"
                  placeholder="How they like to be reached, standing instructions, anything worth remembering"
                />
                <div className="mt-3 flex items-center gap-3">
                  <Button size="sm" onClick={saveNotes} disabled={savingNotes || draft === null}>
                    {savingNotes && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
                    Save note
                  </Button>
                  <p className="text-[11px] text-muted-foreground">Saved to this profile only.</p>
                </div>
              </>
            ) : (
              <p className="mt-2 whitespace-pre-wrap text-[12.5px] leading-relaxed text-muted-foreground">
                {client.notes || "No notes on this profile."}
              </p>
            )}
          </section>
        </div>

        <div className="space-y-5">
          <section data-tour="client-related" className="card-block p-5">
            <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Looks related to</h2>
            <p className="text-[11.5px] text-muted-foreground">Accounts sharing a name, phone, email or address.</p>
            <ul className="mt-3 space-y-2">
              {similar.length === 0 && <li className="text-[12px] text-muted-foreground">No similar accounts on file.</li>}
              {similar.map(({ client: c, score }) => (
                <li key={c.id}>
                  <Link
                    to="/clients/$clientId"
                    params={{ clientId: c.id }}
                    className="flex items-center gap-2.5 rounded-xl border border-ink/25 px-3 py-2 transition-colors hover:border-ink hover:bg-secondary"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary font-mono text-[10px] text-foreground">
                      {initials(c.business_name || c.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-medium text-foreground">
                        {c.business_name || c.name}
                      </span>
                      <span className="block truncate text-[10.5px] text-muted-foreground">{c.phone || "No phone"}</span>
                    </span>
                    <span className="font-mono text-[10px] text-accent">{Math.round(score * 100)}%</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section data-tour="client-payments" className="card-block">
            <div className="border-b border-ink/60 px-5 py-4">
              <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Payments</h2>
            </div>
            <ul className="divide-y divide-border/60">
              {payments.length === 0 && (
                <li className="px-5 py-6 text-center text-[12px] text-muted-foreground">Nothing received yet.</li>
              )}
              {payments.slice(0, 8).map((p) => (
                <li key={p.id} className="flex items-center justify-between px-5 py-2.5">
                  <div>
                    <p className="font-mono text-[11px] text-foreground">{p.payment_number}</p>
                    <p className="text-[10.5px] text-muted-foreground">
                      {shortDate(p.date_received)} {p.job_number ? `· ${p.job_number}` : ""}
                    </p>
                  </div>
                  <span className="font-mono text-[11.5px] text-foreground">{naira(p.amount)}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <RecordPaymentDialog open={payOpen} onOpenChange={setPayOpen} presetClientId={client.id} />
      <PipelineProcessDialog
        open={pipelineOpen}
        onOpenChange={setPipelineOpen}
        process={editingProcess}
        client={client}
        pipelines={config.pipelines}
        team={team}
      />
      <ClientEditDialog open={editOpen} onOpenChange={setEditOpen} client={client} />
    </div>
  );
}