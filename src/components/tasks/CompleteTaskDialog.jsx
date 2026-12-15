import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { saveTask, setTaskStatus } from "@/lib/task-fns";
import { getPipelineTaskStageOptions } from "@/lib/crm-fns";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import FieldSelect from "@/components/ui/field-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const REPEAT_LABEL = {
  daily: "every day",
  weekly: "every week",
  biweekly: "every two weeks",
  monthly: "every month",
};

export default function CompleteTaskDialog({ task, open, onOpenChange }) {
  const queryClient = useQueryClient();
  const finish = useServerFn(setTaskStatus);
  const addTask = useServerFn(saveTask);
  const loadStage = useServerFn(getPipelineTaskStageOptions);
  const [outcome, setOutcome] = useState("");
  const [nextDate, setNextDate] = useState("");
  const [nextText, setNextText] = useState("");
  const [nextTitle, setNextTitle] = useState("");
  const [advanceStage, setAdvanceStage] = useState(true);
  const [nextOwnerEmail, setNextOwnerEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const repeats = task?.recurrence && task.recurrence !== "none";
  const pipelineTask = Boolean(task?.opportunity_id);
  const pendingApproval = task?.approval_status === "pending";
  const { data: stageInfo, isLoading: stageLoading } = useQuery({
    queryKey: ["task-stage-options", task?.id],
    queryFn: () => loadStage({ data: { task_id: task.id } }),
    enabled: open && Boolean(task?.id) && Boolean(task?.opportunity_id),
    refetchOnWindowFocus: false,
  });
  const nextStageName = stageInfo?.next_stage || "";
  const nextOwners = stageInfo?.owners || [];
  const canMove = Boolean(nextStageName);

  useEffect(() => {
    if (!open || !task) return;
    setOutcome(task.outcome || "");
    setNextDate("");
    setNextText(task.next_contact_text || "");
    setNextTitle(`Follow up: ${task.title}`);
    setAdvanceStage(task.advance_stage !== false);
    setNextOwnerEmail(task.next_stage_owner_email || "");
    setError("");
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

  const submit = async (event) => {
    event.preventDefault();
    if (pipelineTask && !nextDate) {
      setError("Choose the next contact date.");
      return;
    }
    if (pipelineTask && !nextText.trim()) {
      setError("Say what the next contact should be.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = { id: task.id, status: "done", outcome };
      if (pipelineTask) {
        payload.next_contact_date = nextDate;
        payload.next_contact_text = nextText.trim();
        payload.advance_stage = canMove ? advanceStage : false;
        if (canMove && advanceStage && nextOwnerEmail) {
          const owner = nextOwners.find((item) => item.email === nextOwnerEmail);
          payload.next_stage_owner_email = nextOwnerEmail;
          payload.next_stage_owner_name = owner?.name || "";
        }
      }
      const result = await finish({ data: payload });
      if (result?.approval_pending) {
        toast.success("Sent for approval. The admin can adjust the date, the move choice and who takes it next.");
        await queryClient.invalidateQueries();
        onOpenChange(false);
        return;
      }
      if (nextDate && !pipelineTask) {
        await addTask({
          data: {
            title: nextTitle.trim() || `Follow up: ${task.title}`,
            description: "",
            origin: "follow_up",
            category: task.category || "sales",
            priority: task.priority || "normal",
            due_date: nextDate,
            assignee_id: task.assignee_id || "",
            assignee_name: task.assignee_name || "",
            assignee_email: task.assignee_email || "",
            client_id: task.client_id || "",
            job_id: task.job_id || "",
            project_id: task.project_id || "",
          },
        });
      }
      toast.success(
        result?.next?.due_date
          ? `Done. The next one is due ${result.next.due_date}.`
          : nextDate
            ? "Done, and the next step is on the board."
            : "Task completed.",
      );
      await queryClient.invalidateQueries();
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || "That did not go through.");
    } finally {
      setSaving(false);
    }
  };

  if (!task) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="font-heading text-[19px]">
            {pipelineTask ? "Send this task for approval" : "Finish this task"}
          </DialogTitle>
          <DialogDescription className="line-clamp-2">{task.title}</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label htmlFor="task-outcome" className="text-[11.5px] text-muted-foreground">
              What happened? (optional)
            </Label>
            <Textarea
              id="task-outcome"
              value={outcome}
              onChange={(event) => setOutcome(event.target.value)}
              rows={3}
              className="mt-1.5"
              placeholder="What happened, what was agreed, anything to remember."
            />
          </div>

          {pipelineTask && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="task-next-contact-text" className="text-[11.5px] text-muted-foreground">
                  Next contact
                </Label>
                <Input
                  id="task-next-contact-text"
                  value={nextText}
                  onChange={(event) => setNextText(event.target.value)}
                  placeholder="Call back with sample prices"
                  className="mt-1.5"
                  required
                />
              </div>
              <div>
                <Label htmlFor="task-next-contact" className="text-[11.5px] text-muted-foreground">
                  By when
                </Label>
                <Input
                  id="task-next-contact"
                  type="date"
                  value={nextDate}
                  onChange={(event) => setNextDate(event.target.value)}
                  className="mt-1.5"
                  required
                />
              </div>
              <p className="text-[11px] leading-relaxed text-muted-foreground sm:col-span-2">
                What should happen at the next contact, and when. The admin can change the date before approving.
              </p>
            </div>
          )}

          {pipelineTask ? (
            <div className="space-y-2">
              {pendingApproval ? (
                <p className="rounded-md border border-ink bg-secondary/50 px-3 py-2 text-[11.5px] text-muted-foreground">
                  This task is already waiting for an admin to clear it.
                </p>
              ) : stageLoading ? (
                <p className="rounded-md border border-ink bg-secondary/50 px-3 py-2 text-[11.5px] text-muted-foreground">
                  Checking the next stage…
                </p>
              ) : canMove ? (
                <div className="rounded-md border border-ink p-3">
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
                          ? `Approval moves it to ${nextStageName}.`
                          : "Approval keeps it here and creates a new follow-up task for this stage."}
                      </span>
                    </span>
                  </label>
                  {advanceStage && nextOwners.length > 0 && (
                    <div className="mt-3">
                      <FieldSelect
                        label="Who takes it next"
                        value={nextOwnerEmail}
                        onValueChange={setNextOwnerEmail}
                        options={nextOwners.map((owner) => ({
                          value: owner.email,
                          label: owner.name || owner.email,
                        }))}
                        emptyOption="Let the admin choose"
                        size="sm"
                      />
                    </div>
                  )}
                  {advanceStage && nextOwners.length === 0 && (
                    <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
                      No one is set in charge of {nextStageName}. The current owner keeps it, or the admin can choose.
                    </p>
                  )}
                </div>
              ) : (
                <p className="rounded-md border border-ink bg-secondary/50 px-3 py-2 text-[11.5px] text-muted-foreground">
                  This is the last stage. Approval records the contact and creates a new follow-up task for this stage.
                </p>
              )}
              {!pendingApproval && (
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  The admin can change the date, the move choice and who takes it next before approving.
                </p>
              )}
            </div>
          ) : repeats ? (
            <p className="rounded-md border border-ink bg-secondary/50 px-3 py-2 text-[11.5px] text-muted-foreground">
              This task repeats {REPEAT_LABEL[task.recurrence]}. Its next occurrence is created automatically.
            </p>
          ) : (
            <div className="rounded-md border border-ink bg-secondary/50 p-3">
              <p className="text-[11px] font-semibold text-foreground/80">Schedule the next action (optional)</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <Input
                  value={nextTitle}
                  onChange={(event) => setNextTitle(event.target.value)}
                  placeholder="Follow up"
                  aria-label="Next action"
                />
                <Input
                  type="date"
                  value={nextDate}
                  onChange={(event) => setNextDate(event.target.value)}
                  aria-label="Next action date"
                />
              </div>
            </div>
          )}

          {error && <p className="text-[12px] text-destructive">{error}</p>}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || pendingApproval || (pipelineTask && stageLoading)}>
              {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {pipelineTask ? "Send for approval" : "Mark done"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}