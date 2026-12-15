import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { approveTaskReschedule, rejectTaskReschedule } from "@/lib/task-fns";
import { shortDate } from "@/lib/format";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function ReviewRescheduleDialog({ task, mode, open, onOpenChange, onDone }) {
  const approve = useServerFn(approveTaskReschedule);
  const reject = useServerFn(rejectTaskReschedule);
  const [pin, setPin] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPin("");
    setNote("");
  }, [open, task]);

  if (!task) return null;

  const submit = async () => {
    if (mode === "approve" && !/^\d{4}$/.test(pin)) {
      toast.error("Type the four-digit approval PIN.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "approve") {
        await approve({ data: { id: task.id, pin, note } });
        toast.success("Approved. The task moved to the new date.");
      } else {
        await reject({ data: { id: task.id, note } });
        toast.success("Sent back. The date stays where it was.");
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
            {mode === "approve" ? "Approve this date change" : "Send this date change back"}
          </DialogTitle>
          <DialogDescription>
            {task.client_name || task.title} · asked for by{" "}
            {task.reschedule_submitted_by || task.assignee_name || "the owner"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-md border border-ink bg-secondary/40 px-3 py-2.5">
            <p className="text-[12.5px] font-medium text-foreground">{task.title}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div>
                <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">Now due</p>
                <p className="mt-0.5 text-[12px] text-foreground">
                  {task.due_date ? shortDate(task.due_date) : "No date"}
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.08em] text-muted-foreground">Move to</p>
                <p className="mt-0.5 text-[12px] font-medium text-foreground">
                  {task.proposed_due_date ? shortDate(task.proposed_due_date) : "Remove the date"}
                </p>
              </div>
            </div>
            <p className="mt-2 text-[10px] uppercase tracking-[0.08em] text-muted-foreground">Reason</p>
            <p className="mt-0.5 whitespace-pre-line text-[11.5px] leading-relaxed text-muted-foreground">
              {task.reschedule_reason || "No reason given."}
            </p>
          </div>

          {mode === "approve" && (
            <div>
              <Label htmlFor="reschedule-review-pin">Approval PIN</Label>
              <Input
                id="reschedule-review-pin"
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
            <Label htmlFor="reschedule-review-note">Note for the assignee</Label>
            <Textarea
              id="reschedule-review-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={mode === "approve" ? "Optional — anything worth recording" : "Why the date stays"}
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
            disabled={busy}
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