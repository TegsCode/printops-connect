import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AlertCircle, ArrowLeft, RefreshCw, UserSearch } from "lucide-react";
import { listUnmatchedChats } from "@/lib/relay-fns";
import PageHeader from "@/components/PageHeader";
import WhoIsThisRow from "@/components/relay/WhoIsThisRow";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/relay/who-is-this")({
  validateSearch: (search) => ({
    account: typeof search.account === "string" ? search.account : undefined,
  }),
  head: () => ({ meta: [{ title: "Who is this? — PressLedger" }] }),
  component: WhoIsThisPage,
});

function WhoIsThisPage() {
  const { account } = Route.useSearch();
  const load = useServerFn(listUnmatchedChats);
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["relay-unmatched"],
    queryFn: () => load(),
    staleTime: 15_000,
  });

  const chats = data?.chats || [];
  const lineError = data?.error || "";

  return (
    <div className="mx-auto max-w-[900px] px-5 pb-16 pt-6 sm:px-7 lg:px-10 lg:pt-8">
      <Link
        to="/relay"
        search={{ account }}
        className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Relay
      </Link>

      <PageHeader
        eyebrow="Relay"
        title="Who is this?"
        lead="WhatsApp numbers that are not on a lead or client yet. Link each one, or create a profile."
        action={
          <Button
            variant="outline"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-10"
          >
            <RefreshCw className={cn("mr-2 h-4 w-4", isFetching && "animate-spin")} />
            Refresh
          </Button>
        }
      />

      {error && (
        <div className="card-block mt-4 flex items-start gap-2 border-destructive/40 p-4 text-[12.5px] text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{error.message || "Relay did not answer."}</p>
        </div>
      )}

      {lineError && !error && (
        <div className="card-block mt-4 flex items-start gap-2 border-warning/40 bg-warning/5 p-4 text-[12.5px]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <p className="text-foreground">{lineError}</p>
        </div>
      )}

      <div className="card-block mt-4 overflow-hidden">
        {isLoading ? (
          <p className="px-4 py-14 text-center text-[13px] text-muted-foreground">
            Checking the conversations…
          </p>
        ) : chats.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <UserSearch className="mx-auto h-7 w-7 text-muted-foreground/60" />
            <p className="mt-3 font-display text-[19px] text-foreground">
              {lineError ? "The line is not ready" : "Every conversation is linked"}
            </p>
            <p className="mx-auto mt-1.5 max-w-sm text-[12.5px] text-muted-foreground">
              {lineError
                ? "Once the WhatsApp line is connected, its conversations appear here."
                : "Every WhatsApp number on this line is already on a lead or client."}
            </p>
          </div>
        ) : (
          chats.map((chat) => (
            <WhoIsThisRow key={chat.chat_id} chat={chat} onLinked={refetch} />
          ))
        )}
      </div>
    </div>
  );
}