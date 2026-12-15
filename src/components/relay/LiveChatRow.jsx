import { Link } from "@tanstack/react-router";
import { MessageCircle, Users } from "lucide-react";
import { chatStamp, chatTitle, isGroupChat } from "@/lib/relayLive";
import { cn } from "@/lib/utils";

export default function LiveChatRow({ chat, accountId }) {
  const group = isGroupChat(chat);
  const Icon = group ? Users : MessageCircle;
  const unread = Number(chat.unread || 0);

  return (
    <Link
      to="/relay/$threadId"
      params={{ threadId: chat.chat_id }}
      search={{ account: accountId, name: String(chat.name || "") }}
      className="flex items-start gap-3 border-b border-ink/60 px-4 py-3.5 transition-colors last:border-b-0 hover:bg-secondary/50"
    >
      <span
        className={cn(
          "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border",
          group
            ? "border-special/30 bg-special/10 text-special"
            : "border-ink bg-card text-muted-foreground",
        )}
      >
        <Icon className="h-4 w-4" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-[13px] font-semibold text-foreground">{chatTitle(chat)}</p>
          {group && (
            <span className="shrink-0 rounded bg-special/10 px-1.5 py-[1px] text-[9px] font-bold uppercase tracking-wide text-special">
              Group
            </span>
          )}
        </div>
        <p className="truncate text-[11.5px] text-muted-foreground">
          {chat.last_message || "No messages yet"}
        </p>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="text-[10px] text-muted-foreground">{chatStamp(chat.last_activity)}</span>
        {unread > 0 && (
          <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-accent-foreground">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </div>
    </Link>
  );
}