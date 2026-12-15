import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { GitMerge, Loader2, X } from "lucide-react";
import { dismissMerge, mergeClients } from "@/lib/server-fns";
import { initials, naira } from "@/lib/format";

/**
 * One set of profiles that look like the same customer. With nothing picked,
 * both actions work on the whole set; tapping profiles narrows them to just
 * the ones picked, and the buttons change to say so.
 */
export default function MergeGroupCard({ group, canMerge, onMerged }) {
  const merge = useServerFn(mergeClients);
  const dismiss = useServerFn(dismissMerge);
  const [busy, setBusy] = useState("");
  const [picked, setPicked] = useState([]);

  const ordered = useMemo(
    () =>
      [...group].sort(
        (a, b) =>
          Number(b.job_count || 0) - Number(a.job_count || 0) ||
          String(a.created_date || "").localeCompare(String(b.created_date || "")),
      ),
    [group],
  );

  const selected = ordered.filter((client) => picked.includes(client.id));
  // Two or more picked means the buttons work on just those.
  const narrowed = selected.length > 1;
  const targets = narrowed ? selected : ordered;
  const keep = targets[0];
  const others = targets.slice(1);
  const nameOf = (client) => client.business_name || client.name;
  const ready = canMerge && !busy && others.length > 0;

  const toggle = (id) =>
    setPicked((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));

  const runMerge = async () => {
    if (!keep || !others.length) return;
    setBusy("merge");
    try {
      await merge({ data: { keep_id: keep.id, merge_ids: others.map((client) => client.id) } });
      toast.success(`Merged into ${nameOf(keep)}.`);
      await onMerged();
    } catch (error) {
      toast.error(error?.message || "Those profiles could not be merged.");
    } finally {
      setBusy("");
    }
  };

  const runDismiss = async () => {
    if (targets.length < 2) return;
    setBusy("dismiss");
    try {
      await dismiss({
        data: {
          client_ids: targets.map((client) => client.id),
          client_names: targets.map(nameOf).join(", "),
        },
      });
      toast.success(
        narrowed
          ? "Dismissed. Those profiles won't be suggested together again."
          : "Dismissed. This set won't be suggested again.",
      );
      await onMerged();
    } catch (error) {
      toast.error(error?.message || "That suggestion could not be dismissed.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="card-block p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Looks like one customer
        </p>
        <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 font-mono text-[10px] text-foreground">
          {group.length} profiles
        </span>
      </div>

      <ul className="mt-3 space-y-2">
        {ordered.map((client) => {
          const on = picked.includes(client.id);
          return (
            <li key={client.id}>
              <button
                type="button"
                onClick={() => toggle(client.id)}
                disabled={Boolean(busy)}
                aria-pressed={on}
                className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all duration-200 ${
                  on
                    ? "border-accent/60 bg-accent/[0.08] ring-1 ring-accent/25"
                    : "border-ink/60 bg-card hover:bg-secondary/40"
                }`}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary font-mono text-[10px] text-foreground">
                  {initials(nameOf(client))}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-foreground">
                    {nameOf(client)}
                  </span>
                  <span className="block truncate text-[10.5px] text-muted-foreground">
                    {client.phone || "No phone"} · {client.job_count || 0}{" "}
                    {Number(client.job_count) === 1 ? "job" : "jobs"} · {naira(client.outstanding)} owed
                  </span>
                </span>
                {client.id === keep?.id && (
                  <span className="shrink-0 rounded-full bg-accent/10 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-accent">
                    Keep
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={runMerge}
          disabled={!ready}
          className={`flex h-11 w-full items-center justify-center gap-2 rounded-lg border px-4 text-[13px] font-semibold transition-all duration-200 disabled:opacity-50 ${
            narrowed
              ? "action-fill border-gold bg-accent text-gold-foreground"
              : "border-accent bg-accent text-accent-foreground hover:bg-accent/90"
          }`}
        >
          {busy === "merge" ? <Loader2 className="h-4 w-4 animate-spin" /> : <GitMerge className="h-4 w-4" />}
          {narrowed ? `Merge ${targets.length} selected` : "Merge into one profile"}
        </button>
        <button
          type="button"
          onClick={runDismiss}
          disabled={!ready}
          className={`flex h-11 w-full items-center justify-center gap-2 rounded-lg border px-4 text-[13px] font-semibold transition-all duration-200 disabled:opacity-50 ${
            narrowed
              ? "action-fill action-fill-soft border-gold bg-gold/15 text-foreground"
              : "border-ink bg-card text-foreground hover:border-ink-soft hover:bg-secondary"
          }`}
        >
          {busy === "dismiss" ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
          {narrowed ? `Dismiss ${targets.length} selected` : "Dismiss set"}
        </button>
      </div>

      <p className="mt-2 text-[10.5px] leading-relaxed text-muted-foreground">
        {narrowed
          ? `Working on the ${targets.length} you picked: they become “${nameOf(keep)}”, taking every job, payment, phone number, email and note. Tap them again to go back to the whole set.`
          : `Every job, payment, phone number, email and note moves onto “${nameOf(keep)}”, and the other ${
              others.length === 1 ? "profile is" : "profiles are"
            } removed. Tap profiles to pick just those, or dismiss the set to hide it for good.`}
      </p>
      {!canMerge && (
        <p className="mt-1 text-[10.5px] text-destructive">Only an admin can merge or dismiss profiles.</p>
      )}
    </div>
  );
}