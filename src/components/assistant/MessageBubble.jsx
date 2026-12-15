import { useState } from "react";
import { Check, ChevronRight, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import Markdown from "@/components/assistant/Markdown";

const RUNNING = ["pending", "running", "in_progress"];
const FAILED = ["failed", "error"];

function parseJson(value) {
  if (value == null) return null;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

function ToolCall({ call }) {
  const [open, setOpen] = useState(false);
  const projection = call.display_projection || {};
  const hidden = projection.hide_details && projection.details_redacted;
  const parsed = parseJson(call.results);
  const failed = FAILED.includes(call.status) || (parsed && typeof parsed === "object" && parsed.success === false);
  const running = RUNNING.includes(call.status);
  const name = (call.name || "lookup").replace(/_/g, " ");
  const text = hidden
    ? (failed ? projection.error_label : running ? projection.active_label : projection.label) || name
    : name;

  return (
    <div className="mt-1.5">
      <button
        type="button"
        onClick={() => !hidden && setOpen(!open)}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-2 py-[3px] text-[10.5px]",
          failed ? "border-destructive/30 text-destructive" : "border-border text-muted-foreground hover:bg-secondary",
        )}
      >
        {running ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : failed ? (
          <X className="h-3 w-3" />
        ) : (
          <Check className="h-3 w-3 text-accent" />
        )}
        <span className="capitalize">{text}</span>
        {!hidden && <ChevronRight className={cn("h-3 w-3 transition-transform", open && "rotate-90")} />}
      </button>
      {open && !hidden && (
        <pre className="mt-1 max-h-52 overflow-auto rounded-lg bg-secondary p-2 text-[10px] leading-relaxed text-muted-foreground">
          {JSON.stringify(parseJson(call.arguments_string) ?? {}, null, 2)}
          {"\n\n"}
          {typeof parsed === "string" ? parsed : JSON.stringify(parsed ?? {}, null, 2)}
        </pre>
      )}
    </div>
  );
}

export default function MessageBubble({ message }) {
  const isUser = message.role === "user";
  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "rounded-xl px-3.5 py-2.5",
          isUser
            ? "max-w-[86%] bg-foreground text-background"
            : "w-full max-w-[96%] border border-ink bg-background",
        )}
      >
        {message.content &&
          (isUser ? (
            <p className="whitespace-pre-wrap text-[13px] leading-relaxed">{message.content}</p>
          ) : (
            <div className="text-[13px] leading-relaxed text-foreground">
              <Markdown>{message.content}</Markdown>
            </div>
          ))}
        {message.tool_calls?.map((call, index) => <ToolCall key={index} call={call} />)}
      </div>
    </div>
  );
}