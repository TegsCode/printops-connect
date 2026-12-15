import { useState } from "react";
import { Loader2, StickyNote, MessageSquareReply } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

export default function RelayComposer({ onSend, busy }) {
  const [body, setBody] = useState("");

  const send = async (direction) => {
    const text = body.trim();
    if (!text) return;
    const ok = await onSend(direction, text);
    if (ok) setBody("");
  };

  return (
    <div className="card-block p-3.5">
      <Textarea
        value={body}
        onChange={(event) => setBody(event.target.value)}
        placeholder="Type what was said, or the reply the shop sent."
        className="min-h-[84px] resize-y text-[12.5px]"
      />
      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[10.5px] text-muted-foreground">
          Relay keeps the conversation on file. Send the message in WhatsApp or email as usual, then log it here.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => send("note")}
            disabled={busy || !body.trim()}
            className="h-10 flex-1 sm:h-8 sm:flex-none"
          >
            <StickyNote className="mr-1.5 h-3.5 w-3.5" /> Internal note
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => send("inbound")}
            disabled={busy || !body.trim()}
            className="h-10 flex-1 sm:h-8 sm:flex-none"
          >
            Customer wrote
          </Button>
          <Button
            size="sm"
            onClick={() => send("outbound")}
            disabled={busy || !body.trim()}
            className="h-10 flex-1 sm:h-8 sm:flex-none"
          >
            {busy ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : <MessageSquareReply className="mr-1.5 h-3.5 w-3.5" />}
            We replied
          </Button>
        </div>
      </div>
    </div>
  );
}