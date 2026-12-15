import { Pencil, Plus } from "lucide-react";
import { shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { suggestAssignees } from "@/lib/assigneeSuggestions";
import { Button } from "@/components/ui/button";
import PipelineProgress from "@/components/crm/PipelineProgress";

const today = () => new Date().toISOString().slice(0, 10);

function Detail({ label, value, alert, className }) {
  if (!value) return null;
  return (
    <div className={cn("border-b border-ink/60 py-1.5", className)}>
      <p className="text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 text-[12px] font-medium", alert ? "text-destructive" : "text-foreground")}>{value}</p>
    </div>
  );
}

function Contact({ label, text, date, alert, empty }) {
  return (
    <div className="border-b border-ink/60 py-1.5 sm:col-span-2">
      <p className="text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">{label}</p>
      <p className={cn("mt-0.5 text-[12px] font-medium", alert ? "text-destructive" : "text-foreground")}>
        {text || (date ? "No note" : empty)}
      </p>
      {date && <p className="mt-0.5 font-mono text-[10.5px] text-muted-foreground">{shortDate(date)}</p>}
    </div>
  );
}

export default function PipelineProcessCard({
  process,
  pipeline,
  lead,
  onConnect,
  onEdit,
  onAssign,
  team = [],
  opportunities = [],
  busy = false,
}) {
  const configured = (pipeline?.stages || []).filter((stage) => stage.name);
  const stages =
    process?.stage && !configured.some((stage) => stage.name === process.stage)
      ? [...configured, { name: process.stage }]
      : configured;
  const currentStage = stages.find((stage) => stage.name === process?.stage) || null;

  const assignedName = process?.owner_name || process?.owner_email || lead?.owner_name || lead?.owner_email || "Unassigned";
  const previousContactText = process?.last_contact || "";
  const previousContactDate = process?.last_contact_date || "";
  const nextContactDate = process?.next_step_date || lead?.next_action_date || "";
  const nextContactText = process?.next_step || lead?.next_action || "";
  const overdue = nextContactDate && nextContactDate < today();
  const suggestions = process
    ? suggestAssignees({ process, currentStage, lead, opportunities, team })
    : [];

  return (
    <section className="card-block p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="label-eyebrow">Pipeline</p>
          <h2 className="mt-1 font-heading text-[16px] font-semibold leading-tight text-foreground">
            {process ? pipeline?.name || process.pipeline_name || "Pipeline" : "Not in a pipeline"}
          </h2>
        </div>
        {process ? (
          <Button size="sm" variant="outline" onClick={() => onEdit(process)} className="shrink-0">
            <Pencil className="mr-1.5 h-3.5 w-3.5" /> Manage
          </Button>
        ) : (
          <Button size="sm" onClick={onConnect} className="shrink-0">
            <Plus className="mr-1.5 h-3.5 w-3.5" /> Connect
          </Button>
        )}
      </div>

      {!process ? (
        <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">
          Connect this {lead ? "lead" : "client"} to the funnel it belongs to, then track its stage, contacts and who
          owns it here.
        </p>
      ) : (
        <>
          <div className="mt-3">
            <PipelineProgress stages={stages} current={process.stage} />
            <p className="mt-1.5 text-[10.5px] text-muted-foreground">
              The stage moves when this task is approved.
            </p>
          </div>

          <div className="mt-3 grid gap-x-4 gap-y-1 sm:grid-cols-2">
            <Contact
              label="Previous contact"
              text={previousContactText}
              date={previousContactDate}
              empty="No previous contact yet"
            />
            <Contact
              label="Next contact"
              text={nextContactText}
              date={nextContactDate}
              empty="Nothing booked"
              alert={overdue}
            />
            <Detail label="Assigned" value={assignedName} />
            <div className="border-b border-ink/60 py-1.5">
              <p className="text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">
                Recommended assignee
              </p>
              {suggestions.length === 0 ? (
                <p className="mt-0.5 text-[12px] text-muted-foreground">No suggestions yet.</p>
              ) : (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion.email}
                      type="button"
                      onClick={() => onAssign?.(process, suggestion.email)}
                      disabled={busy || !onAssign}
                      className="rounded-full border border-ink bg-card px-2.5 py-1 text-left transition-colors hover:border-accent hover:bg-accent/10 disabled:opacity-50"
                    >
                      <span className="block text-[11.5px] font-semibold leading-tight text-foreground">
                        {suggestion.name}
                      </span>
                      <span className="block text-[9px] uppercase tracking-[0.06em] text-muted-foreground">
                        {suggestion.reason}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {currentStage?.task && (
              <Detail label="What happens here" value={currentStage.task} className="sm:col-span-2" />
            )}
            <Detail label="Started" value={process.created_date ? shortDate(process.created_date) : "—"} />
            {process.notes && <Detail label="Notes" value={process.notes} className="sm:col-span-2" />}
          </div>
        </>
      )}
    </section>
  );
}