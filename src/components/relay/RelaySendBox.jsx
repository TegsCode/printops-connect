import { useState } from "react";
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export default function RelaySendBox({ onSend, busy, disabled, error }) {
  const [text, setText] = useState("");

  const send = async () => {
    const body = text.trim();
    if (!body || busy || disabled) return;
    const ok = await onSend(body);
    if (ok) setText("");
  };

  return (
    <div className="card-block p-3.5">
      <Textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={3}
        className="min-h-[84px] resize-y text-[12.5px]"
        placeholder={disabled ? "This line is not connected." : "Type the reply to send on WhatsApp."}
        disabled={disabled || busy}
      />

      {error && <p className="mt-2 text-[11.5px] text-destructive">{error}</p>}

      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[10.5px] text-muted-foreground">
          Sends from the connected WhatsApp line. Sent messages show as Sent.
        </p>
        <Button
          type="button"
          onClick={send}
          disabled={disabled || busy || !text.trim()}
          className="h-10 w-full sm:h-9 sm:w-auto"
        >
          {busy ? (
            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
          ) : (
            <Send className="mr-1.5 h-4 w-4" />
          )}
          Send
        </Button>
      </div>
    </div>
  );
}