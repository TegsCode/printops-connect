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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function NewChatDialog({ open, onOpenChange, onSent }) {
  const send = useServerFn(sendRelayMessage);
  const [phone, setPhone] = useState("");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setPhone("");
    setText("");
    setError("");
  }, [open]);

  const submit = async () => {
    const digits = phone.replace(/\D/g, "");
    const body = text.trim();
    if (digits.length < 7) {
      setError("Enter the phone number with its country code.");
      return;
    }
    if (!body) {
      setError("Write the message first.");
      return;
    }
    setSending(true);
    setError("");
    try {
      await send({ data: { to: digits, text: body } });
      toast.success("Message sent. The chat will appear in the list.");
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
          <DialogTitle className="font-heading text-[18px]">New WhatsApp message</DialogTitle>
          <DialogDescription>
            Start a conversation with a number that is not in the list yet.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <Label htmlFor="new-chat-phone" className="text-[11.5px] text-muted-foreground">
              Phone number
            </Label>
            <Input
              id="new-chat-phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="mt-1.5"
              placeholder="2348012345678"
              inputMode="tel"
            />
            <p className="mt-1 text-[10.5px] text-muted-foreground">
              Include the country code, for example 234 for Nigeria.
            </p>
          </div>

          <div>
            <Label htmlFor="new-chat-text" className="text-[11.5px] text-muted-foreground">
              Message
            </Label>
            <Textarea
              id="new-chat-text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={4}
              className="mt-1.5"
              placeholder="Good morning, this is Pure Gold printing."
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