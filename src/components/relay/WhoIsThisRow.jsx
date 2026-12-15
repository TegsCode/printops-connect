import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Link2, MessageCircle, UserPlus } from "lucide-react";
import { chatStamp } from "@/lib/relayLive";
import { Button } from "@/components/ui/button";
import LinkChatDialog from "@/components/relay/LinkChatDialog";
import CreateCustomerDialog from "@/components/relay/CreateCustomerDialog";

export default function WhoIsThisRow({ chat, onLinked }) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <div className="border-b border-ink/60 px-4 py-3.5 last:border-b-0">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-ink bg-card text-muted-foreground">
          <MessageCircle className="h-4 w-4" />
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-semibold text-foreground">
            {chat.name || chat.phone}
          </p>
          <p className="truncate text-[11px] text-muted-foreground">{chat.phone}</p>
          <p className="mt-0.5 line-clamp-1 text-[11.5px] text-muted-foreground">
            {chat.last_message || "No messages yet"}
          </p>
        </div>

        <span className="shrink-0 text-[10px] text-muted-foreground">
          {chatStamp(chat.last_activity)}
        </span>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        <Button asChild size="sm" variant="outline" className="h-9">
          <Link
            to="/relay/$threadId"
            params={{ threadId: chat.chat_id }}
            search={{ account: chat.account_id, name: chat.name || "" }}
          >
            <MessageCircle className="mr-1.5 h-3.5 w-3.5" /> Open
          </Link>
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="h-9"
          onClick={() => setLinkOpen(true)}
        >
          <Link2 className="mr-1.5 h-3.5 w-3.5" /> Link
        </Button>
        <Button size="sm" className="h-9" onClick={() => setCreateOpen(true)}>
          <UserPlus className="mr-1.5 h-3.5 w-3.5" /> Create
        </Button>
      </div>

      <LinkChatDialog
        open={linkOpen}
        onOpenChange={setLinkOpen}
        chat={chat}
        onLinked={onLinked}
      />
      <CreateCustomerDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        chat={chat}
        onCreated={onLinked}
      />
    </div>
  );
}