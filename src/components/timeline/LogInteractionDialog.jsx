import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function LogInteractionDialog({
  open,
  onOpenChange,
  kind = "note",
  customerType = "client",
  customer,
  onSaved,
}) {
  const { user } = useAuth();
  const [who, setWho] = useState("");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const name = customer.business_name || customer.name || "the customer";
  const call = kind === "call";

  useEffect(() => {
    if (!open) return;
    setWho(customer.name || customer.business_name || "");
    setText("");
    setError("");
    // Only reset when the dialog opens or the customer changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, customer.id]);

  const save = async () => {
    const body = text.trim();
    if (!body) {
      setError(call ? "Say what was agreed." : "Write the note.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await base44.entities.ActivityLog.create({
        actor_name: user?.full_name || user?.email || "Team member",
        actor_email: user?.email || "",
        action: kind,
        entity_type: customerType === "client" ? "Client" : "Lead",
        entity_id: customer.id,
        summary: call ? `Call with ${who.trim() || name}` : "Note",
        detail: body,
      });
      toast.success(call ? "Call logged." : "Note added.");
      onSaved?.();
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || "That did not save.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="font-heading text-[18px]">
            {call ? "Log a call" : "Add a note"}
          </DialogTitle>
          <DialogDescription>
            {call
              ? `What was said with ${name}, kept on their timeline.`
              : `A note about ${name}, kept on their timeline.`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {call && (
            <div>
              <Label htmlFor="call-who" className="text-[11.5px] text-muted-foreground">
                Who you spoke to
              </Label>
              <Input
                id="call-who"
                value={who}
                onChange={(event) => setWho(event.target.value)}
                className="mt-1.5"
                placeholder="Name or role"
              />
            </div>
          )}

          <div>
            <Label htmlFor="call-text" className="text-[11.5px] text-muted-foreground">
              {call ? "What was agreed" : "Note"}
            </Label>
            <Textarea
              id="call-text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={4}
              className="mt-1.5"
              autoFocus
              placeholder={
                call
                  ? "They asked for 500 flyers, quotation to follow."
                  : "Anything worth remembering."
              }
            />
          </div>

          {error && <p className="text-[12px] text-destructive">{error}</p>}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={save} disabled={saving}>
              {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {call ? "Log call" : "Add note"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}