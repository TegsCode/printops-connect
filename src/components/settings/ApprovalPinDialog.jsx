import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveApprovalPin } from "@/lib/stage-fns";

export default function ApprovalPinDialog({ open, onOpenChange, onSaved, isSet = false }) {
  const save = useServerFn(saveApprovalPin);
  const [pin, setPin] = useState("");
  const [current, setCurrent] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!/^\d{4}$/.test(pin)) {
      toast.error("The PIN is four digits.");
      return;
    }
    if (isSet && !/^\d{4}$/.test(current)) {
      toast.error("Type the current PIN first.");
      return;
    }
    setBusy(true);
    try {
      await save({ data: { pin, current_pin: current } });
      toast.success(isSet ? "Approval PIN changed." : "Approval PIN saved.");
      setPin("");
      setCurrent("");
      onOpenChange(false);
      onSaved();
    } catch (error) {
      toast.error(error?.message || "That PIN did not save.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="font-display text-[22px]">{isSet ? "Change the PIN" : "Approval PIN"}</DialogTitle>
          <DialogDescription>
            An admin types this to clear work staff have marked done.
            {isSet ? " Confirm the PIN in use before setting a new one." : ""}
          </DialogDescription>
        </DialogHeader>
        {isSet && (
          <div>
            <Label htmlFor="approval-pin-current">Current PIN</Label>
            <Input
              id="approval-pin-current"
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={current}
              onChange={(e) => setCurrent(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="0000"
              className="mt-1.5 h-11 w-32 text-center font-mono text-lg tracking-[0.4em]"
            />
          </div>
        )}
        <div>
          <Label htmlFor="approval-pin">{isSet ? "New PIN" : "Four digits"}</Label>
          <Input
            id="approval-pin"
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
            placeholder="0000"
            className="mt-1.5 h-11 w-32 text-center font-mono text-lg tracking-[0.4em]"
          />
        </div>
        <DialogFooter className="mt-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy} className="bg-accent text-accent-foreground hover:bg-accent/90">
            {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            {isSet ? "Change PIN" : "Save PIN"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}