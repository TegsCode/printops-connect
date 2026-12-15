import { useEffect, useState } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { shortDate } from "@/lib/format";
import { approvePipelineTask } from "@/lib/crm-fns";

export default function BulkApproveTasksDialog({ tasks = [], open, onOpenChange, onDone }) {
  const approve = useServerFn(approvePipelineTask);
  const [pin, setPin] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPin("");
    setNote("");
  }, [open]);

  const missingDate = tasks.some((task) => !task.next_contact_date);

  const submit = async () => {
    if (!/^\d{4}$/.test(pin)) {
      toast.error("Type the four-digit approval PIN.");
      return;
    }
    if (missingDate) {
      toast.error("Some selected tasks have no next contact date.");
      return;
    }
    setBusy(true);
    try {
      const results = await Promise.allSettled(
        tasks.map((task) => approve({ data: { task_id: task.id, pin, note } })),
      );
      const ok = results.filter((result) => result.status === "fulfilled").length;
      const failed = results.filter((result) => result.status === "rejected");
      if (ok) toast.success(`${ok} task${ok === 1 ? "" : "s"} approved.`);
      if (failed.length) {
        const firstError = failed[0]?.reason?.message || "Open them one by one to see why.";
        toast.error(`${failed.length} could not be approved. ${firstError}`);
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
            Approve {tasks.length} task{tasks.length === 1 ? "" : "s"}
          </DialogTitle>
          <DialogDescription>
            Each task keeps the move and person its owner proposed. Open one on its own to change them.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <ul className="max-h-56 space-y-1.5 overflow-y-auto rounded-md border border-ink bg-secondary/30 p-2.5">
            {tasks.map((task) => (
              <li key={task.id} className="rounded-md bg-card px-2.5 py-2">
                <p className="truncate text-[12.5px] font-medium text-foreground">{task.title}</p>
                <p className="truncate text-[10.5px] text-muted-foreground">
                  {task.pipeline_stage || "Pipeline"}
                  {task.client_name ? ` · ${task.client_name}` : ""}
                  {task.next_contact_date
                    ? ` · next contact ${shortDate(task.next_contact_date)}`
                    : " · no next contact date"}
                </p>
                {task.outcome && (
                  <p className="mt-1 line-clamp-2 text-[10.5px] text-muted-foreground">{task.outcome}</p>
                )}
              </li>
            ))}
          </ul>

          {missingDate && (
            <p className="text-[11px] leading-relaxed text-destructive">
              Some selected tasks have no next contact date. Open them one by one to set one.
            </p>
          )}

          <div>
            <Label htmlFor="bulk-approval-pin">Approval PIN</Label>
            <Input
              id="bulk-approval-pin"
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="0000"
              className="mt-1.5 h-11 w-32 text-center font-mono text-lg tracking-[0.4em]"
            />
          </div>

          <div>
            <Label htmlFor="bulk-approval-note">Note for the team</Label>
            <Textarea
              id="bulk-approval-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional — anything worth recording on all of them"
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
            disabled={busy || !tasks.length || missingDate}
            className="bg-accent text-accent-foreground hover:bg-accent/90"
          >
            {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            Approve all
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}