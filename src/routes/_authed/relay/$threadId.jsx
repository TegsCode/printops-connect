import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertCircle, ArrowLeft, Phone, RefreshCw, Users } from "lucide-react";
import {
  getRelayGroup,
  listRelayChats,
  listRelayLines,
  listRelayMessages,
  sendRelayMessage,
} from "@/lib/relay-fns";
import { isGroupChat, toDate, toLiveMessage } from "@/lib/relayLive";
import MessageBubble from "@/components/relay/MessageBubble";
import RelaySendBox from "@/components/relay/RelaySendBox";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/relay/$threadId")({
  validateSearch: (search) => ({
    account: typeof search.account === "string" ? search.account : undefined,
    name: typeof search.name === "string" ? search.name : undefined,
  }),
  head: () => ({ meta: [{ title: "Live conversation — PressLedger" }] }),
  component: RelayThreadPage,
});

function RelayThreadPage() {
  const { threadId } = Route.useParams();
  const { account, name } = Route.useSearch();
  const getChats = useServerFn(listRelayChats);
  const getMessages = useServerFn(listRelayMessages);
  const getGroup = useServerFn(getRelayGroup);
  const getLines = useServerFn(listRelayLines);
  const sendMessage = useServerFn(sendRelayMessage);

  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  const group = isGroupChat({ chat_id: threadId });

  const { data: accounts = [] } = useQuery({
    queryKey: ["relay-lines"],
    queryFn: () => getLines(),
    staleTime: 30_000,
  });
  const line = accounts.find((item) => item.account_id === account);
  const connected = line ? line.status === "connected" : true;

  const { data: chats = [] } = useQuery({
    queryKey: ["relay-chats", account],
    queryFn: () => getChats({ data: { account_id: account, limit: 60 } }),
    enabled: Boolean(account),
    staleTime: 15_000,
    refetchInterval: 60_000,
  });

  const chat = chats.find(
    (item) =>
      item.chat_id === threadId ||
      item.chat_id === `${threadId}@c.us` ||
      String(item.chat_id || "").replace("@c.us", "") === threadId,
  );
  const title = chat?.name || name || (group ? "Group chat" : threadId.replace("@c.us", ""));

  const {
    data: messages = [],
    isLoading,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["relay-messages", account, threadId],
    queryFn: () =>
      getMessages({ data: { chat_id: threadId, account_id: account, limit: 100 } }),
    enabled: Boolean(account && threadId),
    staleTime: 10_000,
    refetchInterval: 20_000,
  });

  const { data: groupInfo } = useQuery({
    queryKey: ["relay-group", account, threadId],
    queryFn: () => getGroup({ data: { jid: threadId, account_id: account } }),
    enabled: Boolean(account && threadId && group),
    staleTime: 60_000,
  });

  const mapped = useMemo(
    () =>
      [...messages]
        .map((message) => toLiveMessage(message, chat))
        .sort(
          (a, b) =>
            (toDate(a.created_date)?.getTime() || 0) -
            (toDate(b.created_date)?.getTime() || 0),
        ),
    [messages, chat],
  );

  const participants = groupInfo?.participants || [];
  const shownParticipants = participants.slice(0, 20);

  const handleSend = async (text) => {
    setSending(true);
    setSendError("");
    try {
      await sendMessage({ data: { chat_id: threadId, text } });
      await refetch();
      return true;
    } catch (sendFailure) {
      setSendError(sendFailure?.message || "That message did not send.");
      return false;
    } finally {
      setSending(false);
    }
  };

  if (!account) {
    return (
      <div className="mx-auto max-w-md px-6 py-20 text-center">
        <p className="font-display text-2xl text-foreground">Choose a WhatsApp line first</p>
        <p className="mt-2 text-[12.5px] text-muted-foreground">
          Open Relay and pick the line this conversation belongs to.
        </p>
        <Link to="/relay" className="mt-3 inline-block text-[12.5px] font-medium text-accent">
          Back to Relay
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1080px] px-5 pb-16 pt-6 sm:px-7 lg:px-10 lg:pt-8">
      <Link
        to="/relay"
        search={{ account }}
        className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> All live conversations
      </Link>

      <div className="card-block mt-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-heading text-[20px] font-semibold leading-tight tracking-[-0.01em] text-foreground">
              {groupInfo?.name || (group ? "Group chat" : title)}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-muted-foreground">
              {group ? (
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> Group chat
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5" /> {threadId.replace("@c.us", "")}
                </span>
              )}
              {chat?.unread > 0 && <span>· {chat.unread} unread</span>}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", isFetching && "animate-spin")} />
              Refresh
            </Button>
            <span className="inline-flex items-center gap-1 rounded-pill border border-success/30 bg-success/10 px-2.5 py-1 text-[10px] font-semibold text-success">
              <span className="h-1.5 w-1.5 rounded-full bg-success" /> Live
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1.7fr_1fr]">
        <div className="space-y-3">
          {isLoading ? (
            <p className="card-block px-4 py-10 text-center text-[12.5px] text-muted-foreground">
              Loading messages…
            </p>
          ) : error ? (
            <div className="card-block flex items-start gap-2 border-destructive/40 p-4 text-[12.5px] text-destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{error.message || "Relay did not answer."}</p>
            </div>
          ) : mapped.length === 0 ? (
            <p className="card-block px-4 py-10 text-center text-[12.5px] text-muted-foreground">
              No messages on this chat yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {mapped.map((message) => (
                <MessageBubble key={message.id} message={message} />
              ))}
            </div>
          )}

          <RelaySendBox
            onSend={handleSend}
            busy={sending}
            disabled={!connected}
            error={sendError}
          />
        </div>

        <aside className="space-y-3">
          {group && groupInfo && (
            <div className="card-block p-4">
              <p className="label-eyebrow">Group</p>
              <p className="mt-2 text-[13px] font-semibold text-foreground">
                {groupInfo.name || "Group chat"}
              </p>
              {groupInfo.description && (
                <p className="mt-1 text-[11.5px] text-muted-foreground">{groupInfo.description}</p>
              )}
              <p className="mt-2 text-[11.5px] text-muted-foreground">
                {participants.length} participants
              </p>
              <ul className="mt-3 space-y-1.5 border-t border-ink/60 pt-3">
                {shownParticipants.map((participant) => (
                  <li
                    key={participant.phone}
                    className="flex items-center justify-between gap-2 text-[11.5px]"
                  >
                    <span className="truncate text-foreground">{participant.phone}</span>
                    {participant.admin && (
                      <span className="rounded bg-gold/15 px-1.5 py-[1px] text-[9px] font-bold uppercase tracking-wide text-gold-foreground">
                        Admin
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              {participants.length > shownParticipants.length && (
                <p className="mt-2 text-[10.5px] text-muted-foreground">
                  +{participants.length - shownParticipants.length} more
                </p>
              )}
            </div>
          )}

          <div className="card-block p-4">
            <p className="label-eyebrow">About this view</p>
            <p className="mt-2 text-[11.5px] leading-relaxed text-muted-foreground">
              This is the live WhatsApp thread from the connected Relay line. Replies send from
              that line, and sent messages show as Sent. Delivered and read receipts depend on
              WhatsApp and the contact.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}