import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2, Link2, UserPlus } from "lucide-react";
import { promoteMention, linkMention } from "@/lib/server-fns";
import { rankMatches } from "@/lib/clientGraph";
import { initials } from "@/lib/format";
import { Button } from "@/components/ui/button";
import LinkMentionDialog from "@/components/crm/LinkMentionDialog";

export default function MentionCard({ mention, clients, onChanged }) {
  const promote = useServerFn(promoteMention);
  const link = useServerFn(linkMention);
  const [busy, setBusy] = useState("");
  const [pickOpen, setPickOpen] = useState(false);

  const suggestions = rankMatches(
    {
      name: mention.raw_name,
      phone: mention.phone,
      email: mention.email,
      address: mention.address,
    },
    clients || [],
    3,
  );

  const run = async (key, action, message) => {
    setBusy(key);
    try {
      await action();
      toast.success(message);
      await onChanged();
    } catch (error) {
      toast.error(error?.message || "That could not be saved.");
    } finally {
      setBusy("");
    }
  };

  const linkTo = (client) =>
    run(
      `link-${client.id}`,
      () => link({ data: { mention_id: mention.id, client_id: client.id } }),
      `Linked to ${client.business_name || client.name}.`,
    );

  const createProfile = () =>
    run("promote", () => promote({ data: { mention_id: mention.id } }), `Profile created for ${mention.raw_name}.`);

  return (
    <div className="rounded-2xl border border-border/70 bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold text-foreground">{mention.raw_name}</p>
          <p className="mt-0.5 text-[11.5px] text-muted-foreground">
            Typed {mention.times_seen || 1} {mention.times_seen === 1 ? "time" : "times"}
            {mention.phone ? ` · ${mention.phone}` : ""}
            {mention.email ? ` · ${mention.email}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPickOpen(true)}
            disabled={busy !== ""}
          >
            <Link2 className="mr-1.5 h-3.5 w-3.5" /> Link to a profile
          </Button>
          <Button
            size="sm"
            onClick={createProfile}
            disabled={busy !== ""}
            className="bg-accent text-accent-foreground hover:bg-accent/90"
          >
            {busy === "promote" ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <UserPlus className="mr-1.5 h-3.5 w-3.5" />
            )}
            Create profile
          </Button>
        </div>
      </div>

      {suggestions.length > 0 && (
        <div className="mt-3 border-t border-border/60 pt-3">
          <p className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Likely the same customer
          </p>
          <ul className="mt-2 space-y-1.5">
            {suggestions.map(({ client, score }) => (
              <li key={client.id}>
                <button
                  type="button"
                  onClick={() => linkTo(client)}
                  disabled={busy !== ""}
                  className="flex w-full items-center gap-2.5 rounded-xl border border-border px-2.5 py-2 text-left transition-colors hover:bg-secondary disabled:opacity-60"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary font-mono text-[10px] text-foreground">
                    {initials(client.business_name || client.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-medium text-foreground">
                      {client.business_name || client.name}
                    </span>
                    <span className="block truncate text-[10.5px] text-muted-foreground">
                      {client.phone || "No phone"} · {client.job_count || 0} jobs
                    </span>
                  </span>
                  {busy === `link-${client.id}` ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                  ) : (
                    <span className="shrink-0 font-mono text-[10px] text-accent">{Math.round(score * 100)}%</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <LinkMentionDialog
        open={pickOpen}
        onOpenChange={setPickOpen}
        clients={clients}
        busy={busy !== ""}
        onPick={async (client) => {
          await linkTo(client);
          setPickOpen(false);
        }}
      />
    </div>
  );
}