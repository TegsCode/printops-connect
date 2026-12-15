import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { requestTaskReschedule } from "@/lib/task-fns";
import { shortDate } from "@/lib/format";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function RescheduleTaskDialog({ task, proposedDate, open, onOpenChange }) {
  const queryClient = useQueryClient();
  const request = useServerFn(requestTaskReschedule);
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !task) return;
    setDate(proposedDate || "");
    setReason("");
    setError("");
  }, [open, task?.id, proposedDate]);

  if (!task) return null;

  const submit = async (event) => {
    event.preventDefault();
    if (!reason.trim()) {
      setError("Give a reason for moving this date.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await request({
        data: { id: task.id, proposed_due_date: date || "", reason: reason.trim() },
      });
      toast.success("Date change sent for approval.");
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
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="font-heading text-[19px]">Move this task</DialogTitle>
          <DialogDescription className="line-clamp-2">{task.title}</DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-3">
          <div className="rounded-md border border-ink bg-secondary/50 px-3 py-2">
            <p className="text-[10.5px] uppercase tracking-[0.08em] text-muted-foreground">Currently due</p>
            <p className="mt-0.5 text-[12.5px] font-medium text-foreground">
              {task.due_date ? shortDate(task.due_date) : "No date"}
            </p>
          </div>

          <div>
            <Label htmlFor="reschedule-date" className="text-[11.5px] text-muted-foreground">
              New date
            </Label>
            <Input
              id="reschedule-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="mt-1.5"
            />
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              Leave it empty to remove the date. The change only takes effect once an admin approves it.
            </p>
          </div>

          <div>
            <Label htmlFor="reschedule-reason" className="text-[11.5px] text-muted-foreground">
              Reason
            </Label>
            <Textarea
              id="reschedule-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              className="mt-1.5"
              required
              placeholder="Waiting on the client's artwork, so this needs another week."
            />
          </div>

          {error && <p className="text-[12px] text-destructive">{error}</p>}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Send for approval
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}