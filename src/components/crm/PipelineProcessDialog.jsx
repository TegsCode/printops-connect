import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { savePipelineProcess } from "@/lib/crm-fns";
import { useAuth } from "@/lib/AuthContext";
import { shortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import FieldSelect from "@/components/ui/field-select";
import PipelineProgress from "@/components/crm/PipelineProgress";

const blank = (process, lead, user, pipelines) => {
  const pipelineId = process?.pipeline_id || pipelines[0]?.id || "";
  const pipeline = pipelines.find((item) => item.id === pipelineId);
  return {
    pipeline_id: pipelineId,
    stage: process?.stage || pipeline?.stages?.[0]?.name || "",
    owner_email: process?.owner_email || lead?.owner_email || user?.email || "",
    last_contact: process?.last_contact || "",
    last_contact_date: process?.last_contact_date || "",
    next_step: process?.next_step || lead?.next_action || "",
    next_step_date: process?.next_step_date || lead?.next_action_date || "",
    notes: process?.notes || "",
  };
};

export default function PipelineProcessDialog({
  open,
  onOpenChange,
  process,
  lead,
  client,
  pipelines = [],
  team = [],
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const save = useServerFn(savePipelineProcess);
  const [form, setForm] = useState(() => blank(process, lead, user, pipelines));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setForm(blank(process, lead, user, pipelines));
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, process?.id, lead?.id, client?.id]);

  const selectedPipeline = useMemo(
    () => pipelines.find((item) => item.id === form.pipeline_id),
    [pipelines, form.pipeline_id],
  );
  const stages = selectedPipeline?.stages?.filter((stage) => stage.name) || [];
  const teamOptions = team.map((member) => ({ value: member.email, label: member.full_name || member.email }));

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const choosePipeline = (pipeline) => {
    setForm((current) => ({
      ...current,
      pipeline_id: pipeline.id,
      stage: pipeline.stages?.[0]?.name || "",
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!form.pipeline_id) {
      setError("Pick a pipeline first.");
      return;
    }
    if (!form.stage) {
      setError("This pipeline has no stages yet.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await save({
        data: {
          id: process?.id,
          lead_id: lead?.id || "",
          client_id: client?.id || lead?.client_id || "",
          pipeline_id: form.pipeline_id,
          stage: form.stage,
          owner_email: form.owner_email,
          last_contact: form.last_contact,
          last_contact_date: form.last_contact_date,
          next_step: form.next_step,
          next_step_date: form.next_step_date,
          notes: form.notes,
        },
      });
      toast.success(process ? "Pipeline updated." : "Connected to the pipeline.");
      await queryClient.invalidateQueries();
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || "That did not go through.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="font-heading text-[19px]">
            {process ? "Pipeline process" : "Connect to pipeline"}
          </DialogTitle>
          <DialogDescription>
            {process
              ? "The stage, previous and next contact, and who owns this process."
              : `Pick the funnel this ${lead ? "lead" : "client"} belongs to. It starts at the first stage.`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Pipeline</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {pipelines.map((pipeline) => (
                <button
                  key={pipeline.id}
                  type="button"
                  onClick={() => choosePipeline(pipeline)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-[11.5px] font-semibold transition-colors",
                    form.pipeline_id === pipeline.id
                      ? "border-accent bg-accent/10 text-accent"
                      : "border-ink bg-card text-muted-foreground hover:text-foreground",
                  )}
                >
                  {pipeline.name}
                </button>
              ))}
              {pipelines.length === 0 && (
                <p className="text-[12px] text-muted-foreground">
                  No pipelines configured yet. Add one in Leads setup.
                </p>
              )}
            </div>
          </div>

          {stages.length > 0 && (
            <div className="rounded-md border border-ink bg-secondary/30 px-3 py-2.5">
              <PipelineProgress stages={stages} current={form.stage} />
              <p className="mt-1.5 text-[10.5px] text-muted-foreground">
                {process
                  ? "Move the stage from the lead or client page."
                  : "The first stage is where this process starts."}
              </p>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="process-last" className="text-[11.5px] text-muted-foreground">
                Previous contact
              </Label>
              <Input
                id="process-last"
                value={form.last_contact}
                onChange={(event) => set("last_contact", event.target.value)}
                placeholder="What was said or agreed"
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="process-last-date" className="text-[11.5px] text-muted-foreground">
                When
              </Label>
              <Input
                id="process-last-date"
                type="date"
                value={form.last_contact_date}
                onChange={(event) => set("last_contact_date", event.target.value)}
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="process-next" className="text-[11.5px] text-muted-foreground">
                Next contact
              </Label>
              <Input
                id="process-next"
                value={form.next_step}
                onChange={(event) => set("next_step", event.target.value)}
                placeholder="Call back with sample prices"
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="process-next-date" className="text-[11.5px] text-muted-foreground">
                By when
              </Label>
              <Input
                id="process-next-date"
                type="date"
                value={form.next_step_date}
                onChange={(event) => set("next_step_date", event.target.value)}
                className="mt-1.5"
              />
            </div>
            <FieldSelect
              label="Assigned"
              value={form.owner_email}
              onValueChange={(value) => set("owner_email", value)}
              options={teamOptions}
              emptyOption="Unassigned"
              className="sm:col-span-2"
            />
          </div>

          {process?.contact_log?.length > 0 && (
            <div className="rounded-md border border-ink bg-secondary/20 px-3 py-2.5">
              <p className="text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">Contact history</p>
              <ul className="mt-1.5 max-h-40 space-y-1.5 overflow-y-auto">
                {[...process.contact_log].reverse().map((entry, index) => (
                  <li key={index} className="flex items-start gap-2 text-[11.5px]">
                    <span className="w-[74px] shrink-0 font-mono text-[10px] text-muted-foreground">
                      {shortDate(entry.date)}
                    </span>
                    <span className="min-w-0 flex-1 text-foreground">{entry.note || "No note"}</span>
                    {entry.stage && (
                      <span className="shrink-0 text-[9.5px] uppercase tracking-[0.06em] text-muted-foreground">
                        {entry.stage}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <Label htmlFor="process-notes" className="text-[11.5px] text-muted-foreground">
              Notes
            </Label>
            <Textarea
              id="process-notes"
              value={form.notes}
              onChange={(event) => set("notes", event.target.value)}
              placeholder="What was discussed, who to ask for, anything worth remembering"
              className="mt-1.5 min-h-[76px] text-[12.5px]"
            />
          </div>

          {error && <p className="text-[11.5px] text-destructive">{error}</p>}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button type="submit" disabled={saving || pipelines.length === 0} className="w-full sm:w-auto">
              {saving && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
              {process ? "Save process" : "Connect to pipeline"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}