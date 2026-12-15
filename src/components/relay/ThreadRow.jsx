import { Link } from "@tanstack/react-router";
import { Mail, MessageCircle, Instagram, Phone, Store } from "lucide-react";
import StatusPill from "@/components/StatusPill";
import { initials, shortDate } from "@/lib/format";

export const CHANNELS = [
  { value: "whatsapp", label: "WhatsApp", icon: MessageCircle },
  { value: "email", label: "Email", icon: Mail },
  { value: "instagram", label: "Instagram", icon: Instagram },
  { value: "phone", label: "Phone call", icon: Phone },
  { value: "walk_in", label: "Walk-in", icon: Store },
];

export const channelMeta = (value) => CHANNELS.find((channel) => channel.value === value) || CHANNELS[0];

export default function ThreadRow({ thread }) {
  const meta = channelMeta(thread.channel);
  const Icon = meta.icon;

  return (
    <Link
      to="/relay/$threadId"
      params={{ threadId: thread.id }}
      className="flex items-start gap-3 border-b border-ink/60 px-4 py-3.5 transition-colors last:border-b-0 hover:bg-secondary/50"
    >
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-ink bg-card text-muted-foreground">
        <Icon className="h-4 w-4" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-[13px] font-semibold text-foreground">{thread.subject}</p>
          {thread.priority === "urgent" && (
            <span className="shrink-0 rounded bg-destructive/10 px-1.5 py-[1px] text-[9px] font-bold uppercase tracking-wide text-destructive">
              Urgent
            </span>
          )}
        </div>
        <p className="truncate text-[11.5px] text-muted-foreground">
          {thread.client_name || thread.contact_name || "No client linked"}
          {thread.contact_phone ? ` · ${thread.contact_phone}` : ""}
        </p>
        {thread.last_message_preview && (
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground/80">
            {thread.last_direction === "outbound" ? "You: " : ""}
            {thread.last_message_preview}
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <span className="text-[10px] text-muted-foreground">
          {thread.last_message_at ? shortDate(thread.last_message_at) : shortDate(thread.created_date)}
        </span>
        <StatusPill status={thread.status} kind="thread" />
        <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-secondary text-[8px] font-semibold text-foreground">
            {initials(thread.assignee_name || "?")}
          </span>
          <span className="max-w-[74px] truncate">{thread.assignee_name || "Unassigned"}</span>
        </span>
      </div>
    </Link>
  );
}