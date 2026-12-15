import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { KeyRound, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveApprovalPin } from "@/lib/stage-fns";

export default function PinSetupCard({ isSet }) {
  const queryClient = useQueryClient();
  const save = useServerFn(saveApprovalPin);
  const [pin, setPin] = useState("");
  const [current, setCurrent] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!/^\d{4}$/.test(pin)) {
      toast.error("Use four digits.");
      return;
    }
    if (isSet && !/^\d{4}$/.test(current)) {
      toast.error("Type the current PIN first.");
      return;
    }
    setBusy(true);
    try {
      await save({ data: { pin, current_pin: current } });
      toast.success(isSet ? "Approval PIN changed." : "Approval PIN set.");
      setPin("");
      setCurrent("");
      await queryClient.invalidateQueries({ queryKey: ["approval-pin"] });
    } catch (error) {
      toast.error(error?.message || "That did not save.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-border/70 bg-card p-5">
      <div className="flex items-center gap-2">
        <KeyRound className="h-4 w-4 text-muted-foreground" strokeWidth={1.7} />
        <h2 className="font-display text-[19px] leading-tight text-foreground">
          {isSet ? "Approval PIN" : "Set the approval PIN"}
        </h2>
      </div>
      <p className="mt-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
        {isSet
          ? "Every approval asks for these four digits, so only an admin can clear work."
          : "Nothing can be approved until this is set. Choose four digits only you know."}
      </p>
      {isSet && (
        <div className="mt-3">
          <Label htmlFor="pin-current" className="text-[11.5px]">
            Current PIN
          </Label>
          <Input
            id="pin-current"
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
      <div className="mt-3">
        <Label htmlFor="pin-setup" className={isSet ? "text-[11.5px]" : "sr-only"}>
          {isSet ? "New PIN" : "Approval PIN"}
        </Label>
        <Input
          id="pin-setup"
          type="password"
          inputMode="numeric"
          maxLength={4}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
          placeholder="0000"
          className="h-11 w-32 text-center font-mono text-lg tracking-[0.4em]"
        />
      </div>
      <Button
        size="sm"
        onClick={submit}
        disabled={busy}
        className="mt-3 bg-accent text-accent-foreground hover:bg-accent/90"
      >
        {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
        {isSet ? "Change PIN" : "Save PIN"}
      </Button>
    </section>
  );
}