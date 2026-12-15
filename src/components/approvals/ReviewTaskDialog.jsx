import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import FieldSelect from "@/components/ui/field-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { approvePipelineTask, getPipelineTaskStageOptions, rejectPipelineTask } from "@/lib/crm-fns";
import { listTeamDirectory } from "@/lib/team-fns";

export default function ReviewTaskDialog({ task, mode, open, onOpenChange, onDone }) {
  const approve = useServerFn(approvePipelineTask);
  const reject = useServerFn(rejectPipelineTask);
  const loadStage = useServerFn(getPipelineTaskStageOptions);
  const loadTeam = useServerFn(listTeamDirectory);
  const [pin, setPin] = useState("");
  const [note, setNote] = useState("");
  const [nextContact, setNextContact] = useState("");
  const [advanceStage, setAdvanceStage] = useState(true);
  const [nextOwnerEmail, setNextOwnerEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const { data: stageInfo, isLoading: stageLoading } = useQuery({
    queryKey: ["task-stage-options", task?.id],
    queryFn: () => loadStage({ data: { task_id: task.id } }),
    enabled: open && Boolean(task?.id),
    refetchOnWindowFocus: false,
  });
  const { data: team = [], isLoading: teamLoading } = useQuery({
    queryKey: ["team-directory"],
    queryFn: () => loadTeam(),
    enabled: open && mode === "approve",
  });
  const nextStageName = stageInfo?.next_stage || "";
  const nextOwners = stageInfo?.owners || [];
  const people = [
    ...nextOwners,
    ...team
      .filter((member) => member.email && !nextOwners.some((owner) => owner.email === member.email))
      .map((member) => ({ email: member.email, name: member.full_name || member.email })),
  ];
  const canMove = Boolean(nextStageName);

  useEffect(() => {
    if (!open) return;
    setPin("");
    setNote("");
    setNextContact(task?.next_contact_date || "");
    setAdvanceStage(task?.advance_stage !== false);
    setNextOwnerEmail(task?.next_stage_owner_email || "");
  }, [open, task]);

  useEffect(() => {
    if (!open || !stageInfo) return;
    setAdvanceStage(stageInfo.saved_advance !== false);
    setNextOwnerEmail(
      stageInfo.owners?.some((owner) => owner.email === stageInfo.saved_owner_email)
        ? stageInfo.saved_owner_email
        : stageInfo.owners?.length === 1
          ? stageInfo.owners[0].email
          : "",
    );
  }, [open, stageInfo]);

  if (!task) return null;

  const submit = async () => {
    if (mode === "approve" && !/^\d{4}$/.test(pin)) {
      toast.error("Type the four-digit approval PIN.");
      return;
    }
    if (mode === "approve" && !nextContact) {
      toast.error("Choose the next contact date before approving.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "approve") {
        const owner = people.find((item) => item.email === nextOwnerEmail);
        const result = await approve({
          data: {
            task_id: task.id,
            pin,
            note,
            next_contact_date: nextContact,
            advance_stage: canMove ? advanceStage : false,
            next_stage_owner_email: canMove && advanceStage ? nextOwnerEmail : "",
            next_stage_owner_name: canMove && advanceStage && nextOwnerEmail ? owner?.name || "" : "",
          },
        });
        toast.success(
          result?.moved
            ? `Approved. The lead moved to ${result.moved_to}${
                result.assigned_to ? ` and ${result.assigned_to} takes it.` : "."
              }`
            : "Approved. The contact is recorded and a new follow-up task is created for this stage.",
        );
      } else {
        await reject({ data: { task_id: task.id, note } });
        toast.success("Sent back to the assignee.");
      }
      onOpenChange(false);
      onDone();
    } catch (error) {
      toast.error(error?.message || "That did not go through.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-[22px]">
            {mode === "approve" ? "Approve this pipeline task" : "Send this task back"}
          </DialogTitle>
          <DialogDescription>
            {task.pipeline_stage || "Pipeline"} · {task.client_name || task.title} · marked done by{" "}
            {task.submitted_by || task.assignee_name || "the owner"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-md border border-ink bg-secondary/40 px-3 py-2.5">
            <p className="text-[12.5px] font-medium text-foreground">{task.title}</p>
            <p className="mt-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              What happened (optional)
            </p>
            <p className="mt-0.5 whitespace-pre-line text-[11.5px] leading-relaxed text-muted-foreground">
              {task.outcome || "No note."}
            </p>
          </div>

          {mode === "approve" && (
            <div className="rounded-md border border-ink p-3">
              {stageLoading ? (
                <p className="text-[11.5px] text-muted-foreground">Checking the next stage…</p>
              ) : canMove ? (
                <>
                  <label className="flex items-start gap-2.5">
                    <Checkbox
                      checked={advanceStage}
                      onCheckedChange={(value) => setAdvanceStage(Boolean(value))}
                      className="mt-0.5"
                    />
                    <span className="min-w-0">
                      <span className="block text-[12.5px] font-medium text-foreground">
                        Move this lead to the next stage
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-relaxed text-muted-foreground">
                        {advanceStage
                          ? `It will move to ${nextStageName}.`
                          : "It stays here and a new follow-up task is created for this stage."}
                      </span>
                    </span>
                  </label>
                  {advanceStage && people.length > 0 && (
                    <div className="mt-3">
                      <FieldSelect
                        label="Who takes it next"
                        value={nextOwnerEmail}
                        onValueChange={setNextOwnerEmail}
                        options={people.map((person) => ({
                          value: person.email,
                          label: person.name || person.email,
                        }))}
                        emptyOption="Keep the current owner"
                        size="sm"
                      />
                      <p className="mt-1 text-[10.5px] text-muted-foreground">
                        {nextOwners.length > 0
                          ? "Stage owners are listed first. You can pick anyone on the team."
                          : `No one is set in charge of ${nextStageName}. Pick anyone on the team.`}
                      </p>
                    </div>
                  )}
                  {advanceStage && people.length === 0 && (
                    <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                      {teamLoading
                        ? "Loading the team…"
                        : "No one is on the team yet. Add someone in Settings first."}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-[11.5px] leading-relaxed text-muted-foreground">
                  This is the last stage. Approval records the contact and creates a new follow-up task for this stage.
                </p>
              )}
            </div>
          )}

          {mode === "approve" && (
            <div>
              <Label htmlFor="task-review-next-contact">Next contact date</Label>
              <Input
                id="task-review-next-contact"
                type="date"
                value={nextContact}
                onChange={(e) => setNextContact(e.target.value)}
                className="mt-1.5"
                required
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                This is what the assignee proposed. Change it if needed before approving.
              </p>
            </div>
          )}

          {mode === "approve" && (
            <div>
              <Label htmlFor="task-review-pin">Approval PIN</Label>
              <Input
                id="task-review-pin"
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="0000"
                className="mt-1.5 h-11 w-32 text-center font-mono text-lg tracking-[0.4em]"
              />
            </div>
          )}
          <div>
            <Label htmlFor="task-review-note">Note for the assignee</Label>
            <Textarea
              id="task-review-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={mode === "approve" ? "Optional — anything worth recording" : "What needs fixing"}
              className="mt-1.5 min-h-[80px]"
            />
          </div>
        </div>

        <DialogFooter className="mt-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={submit}
            disabled={busy || (mode === "approve" && (!nextContact || stageLoading))}
            className={
              mode === "approve"
                ? "bg-accent text-accent-foreground hover:bg-accent/90"
                : "bg-destructive text-destructive-foreground hover:bg-destructive/90"
            }
          >
            {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            {mode === "approve" ? "Approve" : "Send back"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}