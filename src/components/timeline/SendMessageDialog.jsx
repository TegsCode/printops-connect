import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { sendRelayMessage } from "@/lib/relay-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function SendMessageDialog({ open, onOpenChange, phone, customerName, onSent }) {
  const send = useServerFn(sendRelayMessage);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setText("");
    setError("");
  }, [open]);

  const submit = async () => {
    const body = text.trim();
    if (!body) {
      setError("Write the message first.");
      return;
    }
    setSending(true);
    setError("");
    try {
      await send({ data: { to: phone, text: body } });
      toast.success("Message sent on WhatsApp.");
      onSent?.();
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || "That message did not send.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="font-heading text-[18px]">Message {customerName}</DialogTitle>
          <DialogDescription>
            Sends on the connected WhatsApp line. The reply appears on this timeline.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <Label htmlFor="timeline-message" className="text-[11.5px] text-muted-foreground">
              Message
            </Label>
            <Textarea
              id="timeline-message"
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={4}
              className="mt-1.5"
              autoFocus
              placeholder="Good morning, just following up on the quotation we sent."
            />
          </div>

          {error && <p className="text-[12px] text-destructive">{error}</p>}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={submit} disabled={sending}>
              {sending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Send
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}