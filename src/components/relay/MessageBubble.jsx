import { StickyNote } from "lucide-react";
import { toDate } from "@/lib/relayLive";
import { cn } from "@/lib/utils";

const stamp = (value) => {
  const date = toDate(value);
  if (!date) return "";
  return date.toLocaleString("en-NG", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  });
};

export default function MessageBubble({ message }) {
  if (message.direction === "note") {
    return (
      <div className="rounded-block border border-gold/50 bg-gold/10 px-3.5 py-3">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
          <StickyNote className="h-3 w-3" /> Internal note · {message.author_name || "Team"}
        </p>
        <p className="mt-1.5 whitespace-pre-wrap text-[12.5px] leading-relaxed text-foreground">{message.body}</p>
        <p className="mt-1.5 text-[10px] text-muted-foreground">{stamp(message.created_date)}</p>
      </div>
    );
  }

  const outbound = message.direction === "outbound";

  return (
    <div className={cn("flex", outbound ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[86%] rounded-block border px-3.5 py-2.5",
          outbound ? "border-accent/30 bg-accent/10" : "border-ink bg-card",
        )}
      >
        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          {outbound
            ? message.live
              ? "You"
              : `We replied · ${message.author_name || "Team"}`
            : message.author_name || "Customer"}
        </p>
        <p className="mt-1 whitespace-pre-wrap text-[12.5px] leading-relaxed text-foreground">{message.body}</p>
        <p className="mt-1.5 flex items-center justify-end gap-1.5 text-[10px] text-muted-foreground">
          {outbound && <span>{message.pending ? "Sending…" : "Sent"}</span>}
          <span>{stamp(message.created_date)}</span>
        </p>
      </div>
    </div>
  );
}