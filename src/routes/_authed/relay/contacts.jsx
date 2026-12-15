import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, MessageCircle, Search, Users } from "lucide-react";
import { listRelayContacts, listRelayLines } from "@/lib/relay-fns";
import PageHeader from "@/components/PageHeader";
import LinePicker from "@/components/relay/LinePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { initials } from "@/lib/format";

export const Route = createFileRoute("/_authed/relay/contacts")({
  validateSearch: (search) => ({
    account: typeof search.account === "string" ? search.account : undefined,
  }),
  head: () => ({ meta: [{ title: "Relay contacts — PressLedger" }] }),
  component: RelayContacts,
});

function RelayContacts() {
  const { account } = Route.useSearch();
  const getLines = useServerFn(listRelayLines);
  const getContacts = useServerFn(listRelayContacts);
  const [accountId, setAccountId] = useState(account || "");
  const [search, setSearch] = useState("");

  const {
    data: accounts = [],
    isLoading: loadingLines,
    error: linesError,
  } = useQuery({
    queryKey: ["relay-lines"],
    queryFn: () => getLines(),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });

  const selected =
    accounts.find((line) => line.account_id === accountId) ||
    accounts.find((line) => line.status === "connected") ||
    accounts[0];
  const selectedId = selected?.account_id || "";
  const isConnected = selected?.status === "connected";

  const {
    data: contacts = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["relay-contacts", selectedId],
    queryFn: () => getContacts({ data: { account_id: selectedId } }),
    enabled: Boolean(selectedId) && isConnected,
    staleTime: 60_000,
    refetchInterval: 120_000,
  });

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return contacts
      .filter((contact) =>
        term
          ? [contact.name, contact.phone, ...(Array.isArray(contact.tags) ? contact.tags : [])]
              .filter(Boolean)
              .some((value) => String(value).toLowerCase().includes(term))
          : true,
      )
      .sort((a, b) =>
        String(a.name || a.phone || "").localeCompare(String(b.name || b.phone || "")),
      );
  }, [contacts, search]);

  return (
    <div className="mx-auto max-w-[1080px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        eyebrow="Relationships"
        title="Relay contacts"
        lead="The address book Relay keeps for the connected WhatsApp line."
        action={
          <Button asChild variant="outline" className="h-11 sm:h-9">
            <Link to="/relay" search={{ account: selectedId }}>
              <ArrowLeft className="mr-2 h-4 w-4" /> Live chats
            </Link>
          </Button>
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
            placeholder="Search contacts"
            className="pl-9"
          />
        </div>
      </div>

      {linesError && (
        <div className="card-block mt-4 border-destructive/40 p-4 text-[12.5px] text-destructive">
          {linesError.message || "Relay did not answer."}
        </div>
      )}

      {selected && !isConnected && (
        <div className="card-block mt-4 border-warning/40 bg-warning/5 p-4 text-[12.5px]">
          <p className="font-semibold text-foreground">
            {selected.label || selected.session} is {selected.status}.
          </p>
          <p className="mt-1 text-muted-foreground">Contacts appear once the line connects.</p>
        </div>
      )}

      {error && (
        <div className="card-block mt-4 border-destructive/40 p-4 text-[12.5px] text-destructive">
          {error.message || "Relay did not answer."}
        </div>
      )}

      <div className="card-block mt-4 overflow-hidden">
        {loadingLines || isLoading ? (
          <p className="px-4 py-14 text-center text-[13px] text-muted-foreground">
            Loading contacts…
          </p>
        ) : visible.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Users className="mx-auto h-7 w-7 text-muted-foreground/60" />
            <p className="mt-3 font-display text-[19px] text-foreground">No contacts</p>
            <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] text-muted-foreground">
              {!selectedId
                ? "No WhatsApp line is connected yet."
                : !isConnected
                  ? "This line is still starting. Contacts will appear once it connects."
                  : "Nothing matches that search."}
            </p>
          </div>
        ) : (
          visible.map((contact) => (
            <div
              key={contact.id || contact.phone}
              className="flex items-start gap-3 border-b border-ink/60 px-4 py-3.5 last:border-b-0"
            >
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-ink bg-card text-[11px] font-semibold text-muted-foreground">
                {initials(String(contact.name || contact.phone || "?"))}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold text-foreground">
                  {contact.name || "Unnamed contact"}
                </p>
                <p className="truncate text-[11.5px] text-muted-foreground">{contact.phone}</p>
                {contact.notes && (
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground/80">
                    {contact.notes}
                  </p>
                )}
                {(Array.isArray(contact.tags) ? contact.tags : []).length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {contact.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded bg-secondary px-1.5 py-[1px] text-[9.5px] font-medium text-muted-foreground"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              {contact.phone && (
                <Button asChild size="sm" variant="ghost" className="shrink-0">
                  <Link
                    to="/relay/$threadId"
                    params={{ threadId: String(contact.phone) }}
                    search={{ account: selectedId, name: String(contact.name || "") }}
                  >
                    <MessageCircle className="mr-1.5 h-3.5 w-3.5" /> Chat
                  </Link>
                </Button>
              )}
            </div>
          ))
        )}
      </div>

      {contacts.length >= 200 && (
        <p className="mt-3 text-[11px] text-muted-foreground">
          Showing the first 200 contacts from Relay.
        </p>
      )}
    </div>
  );
}