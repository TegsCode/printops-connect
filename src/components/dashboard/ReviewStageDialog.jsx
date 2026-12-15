import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { approveStage, rejectStage } from "@/lib/stage-fns";

export default function ReviewStageDialog({ item, mode, open, onOpenChange, onDone }) {
  const approve = useServerFn(approveStage);
  const reject = useServerFn(rejectStage);
  const [pin, setPin] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPin("");
    setNote("");
  }, [open, item]);

  if (!item) return null;

  const submit = async () => {
    if (mode === "approve" && !/^\d{4}$/.test(pin)) {
      toast.error("Type the four-digit approval PIN.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "approve") {
        await approve({ data: { job_id: item.job.id, index: item.index, pin, note } });
        toast.success(`${item.stage.name} approved.`);
      } else {
        await reject({ data: { job_id: item.job.id, index: item.index, note } });
        toast.success(`${item.stage.name} sent back to the shop.`);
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
            {mode === "approve" ? "Approve this stage" : "Send this stage back"}
          </DialogTitle>
          <DialogDescription>
            {item.stage.name} · {item.job.job_number} ({item.job.product}) · marked done by{" "}
            {item.stage.submitted_by || "staff"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {mode === "approve" && (
            <div>
              <Label htmlFor="review-pin">Approval PIN</Label>
              <Input
                id="review-pin"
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
            <Label htmlFor="review-note">Note for the shop</Label>
            <Textarea
              id="review-note"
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