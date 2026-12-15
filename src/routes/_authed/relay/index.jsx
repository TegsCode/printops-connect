import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertCircle, Inbox, Plus, RefreshCw, Search, UserSearch, Users } from "lucide-react";
import { listRelayChats, listRelayLines } from "@/lib/relay-fns";
import { isGroupChat, toDate } from "@/lib/relayLive";
import PageHeader from "@/components/PageHeader";
import LiveChatRow from "@/components/relay/LiveChatRow";
import LinePicker from "@/components/relay/LinePicker";
import NewChatDialog from "@/components/relay/NewChatDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const VIEWS = [
  { key: "all", label: "All" },
  { key: "direct", label: "Direct" },
  { key: "groups", label: "Groups" },
];

export const Route = createFileRoute("/_authed/relay/")({
  validateSearch: (search) => ({
    account: typeof search.account === "string" ? search.account : undefined,
  }),
  head: () => ({ meta: [{ title: "Relay — PressLedger" }] }),
  component: RelayInbox,
});

function RelayInbox() {
  const { account } = Route.useSearch();
  const getLines = useServerFn(listRelayLines);
  const getChats = useServerFn(listRelayChats);
  const [accountId, setAccountId] = useState(account || "");
  const [search, setSearch] = useState("");
  const [view, setView] = useState("all");
  const [newChatOpen, setNewChatOpen] = useState(false);

  const {
    data: accounts = [],
    isLoading: loadingLines,
    error: linesError,
    refetch: refetchLines,
    isFetching: fetchingLines,
  } = useQuery({
    queryKey: ["relay-lines"],
    queryFn: () => getLines(),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const selected =
    accounts.find((account) => account.account_id === accountId) ||
    accounts.find((account) => account.status === "connected") ||
    accounts[0];
  const selectedId = selected?.account_id || "";
  const isConnected = selected?.status === "connected";

  const {
    data: liveChats = [],
    isLoading,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["relay-chats", selectedId],
    queryFn: () => getChats({ data: { account_id: selectedId, limit: 60 } }),
    enabled: Boolean(selectedId) && isConnected,
    staleTime: 15_000,
    refetchInterval: 30_000,
  });

  const counts = useMemo(
    () => ({
      all: liveChats.length,
      direct: liveChats.filter((chat) => !isGroupChat(chat)).length,
      groups: liveChats.filter((chat) => isGroupChat(chat)).length,
    }),
    [liveChats],
  );

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return liveChats
      .filter((chat) => {
        if (view === "groups" && !isGroupChat(chat)) return false;
        if (view === "direct" && isGroupChat(chat)) return false;
        return term
          ? [chat.name, chat.chat_id, chat.last_message]
              .filter(Boolean)
              .some((value) => String(value).toLowerCase().includes(term))
          : true;
      })
      .sort(
        (a, b) =>
          (toDate(b.last_activity)?.getTime() || 0) -
          (toDate(a.last_activity)?.getTime() || 0),
      );
  }, [liveChats, search, view]);

  return (
    <div className="mx-auto max-w-[1080px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        eyebrow="Relationships"
        title="Relay"
        lead="Live WhatsApp conversations from the shop's connected line."
        action={
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button asChild variant="outline" className="h-11 sm:h-9">
              <Link to="/relay/contacts" search={{ account: selectedId }}>
                <Users className="mr-2 h-4 w-4" /> Contacts
              </Link>
            </Button>
            <Button
              onClick={() => {
                refetchLines();
                refetch();
              }}
              disabled={isFetching || fetchingLines}
              className="h-11 sm:h-9"
            >
              <RefreshCw
                className={cn(
                  "mr-2 h-4 w-4",
                  (isFetching || fetchingLines) && "animate-spin",
                )}
              />
              Refresh
            </Button>
          </div>
        }
      />

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="w-full sm:w-[320px]">
          <LinePicker
            accounts={accounts}
            value={selectedId}
            onChange={setAccountId}
            loading={loadingLines}
          />
        </div>
        <div className="relative sm:w-[280px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search live chats"
            className="pl-9"
          />
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-1.5 overflow-x-auto">
          {VIEWS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setView(item.key)}
              className={cn(
                "shrink-0 rounded-pill border px-3 py-1 text-[11px] font-semibold transition-colors",
                view === item.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-ink bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
              <span className="ml-1.5 text-[10px] opacity-70">{counts[item.key]}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="h-9"
            onClick={() => setNewChatOpen(true)}
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" /> New message
          </Button>
          <Button asChild variant="outline" size="sm" className="h-9">
            <Link to="/relay/who-is-this" search={{ account: selectedId }}>
              <UserSearch className="mr-1.5 h-3.5 w-3.5" /> Who is this?
            </Link>
          </Button>
        </div>
      </div>

      {linesError && (
        <div className="card-block mt-4 flex items-start gap-2 border-destructive/40 p-4 text-[12.5px] text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{linesError.message || "Relay did not answer."}</p>
        </div>
      )}

      {selected && !isConnected && (
        <div className="card-block mt-4 border-warning/40 bg-warning/5 p-4 text-[12.5px]">
          <p className="font-semibold text-foreground">
            {selected.label || selected.session} is {selected.status}.
          </p>
          <p className="mt-1 text-muted-foreground">
            Chats appear once WhatsApp connects. If it was just paired, give it a minute to sync
            history.
          </p>
        </div>
      )}

      {error && (
        <div className="card-block mt-4 flex items-start gap-2 border-destructive/40 p-4 text-[12.5px] text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error.message || "Relay did not answer."}</p>
        </div>
      )}

      <div className="card-block mt-4 overflow-hidden">
        {loadingLines || isLoading ? (
          <p className="px-4 py-14 text-center text-[13px] text-muted-foreground">
            Loading live conversations…
          </p>
        ) : visible.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Inbox className="mx-auto h-7 w-7 text-muted-foreground/60" />
            <p className="mt-3 font-display text-[19px] text-foreground">
              {view === "groups" ? "No group chats" : view === "direct" ? "No direct chats" : "No live chats"}
            </p>
            <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] text-muted-foreground">
              {!selectedId
                ? "No WhatsApp line is connected yet. Add a line in Relay first."
                : !isConnected
                  ? "This line is still starting. Chats will appear once it connects."
                  : view === "groups"
                    ? "Groups appear here as soon as WhatsApp syncs them."
                    : view === "direct"
                      ? "One-to-one chats appear here as soon as WhatsApp syncs them."
                      : "Nothing on this line yet. If it was just connected, WhatsApp may still be syncing history."}
            </p>
          </div>
        ) : (
          visible.map((chat) => (
            <LiveChatRow key={chat.chat_id} chat={chat} accountId={selectedId} />
          ))
        )}
      </div>

      <p className="mt-3 text-[11px] text-muted-foreground">
        Replies send from the connected line. Sent messages show as Sent.
      </p>

      <NewChatDialog open={newChatOpen} onOpenChange={setNewChatOpen} onSent={refetch} />
    </div>
  );
}