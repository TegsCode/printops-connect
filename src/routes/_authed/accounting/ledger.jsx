import { createFileRoute } from "@tanstack/react-router";
import { requireGrant } from "@/lib/permissions";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, Plus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll, todayISO } from "@/lib/data";
import { buildBalances, normalSide } from "@/lib/accounting";
import { postManualEntry } from "@/lib/server-fns";
import { naira, parseAmount, shortDate, withCommas } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import FieldSelect from "@/components/ui/field-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/_authed/accounting/ledger")({
  ...requireGrant("accounting"),
  head: () => ({ meta: [{ title: "Ledger — PressLedger" }] }),
  component: LedgerPage,
});

function LedgerPage() {
  const queryClient = useQueryClient();
  const post = useServerFn(postManualEntry);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    date: todayISO(),
    description: "",
    debit: "",
    credit: "",
    amount: "",
  });

  const { data: accounts = [] } = useQuery({
    queryKey: ["accounts"],
    queryFn: () => filterAll(base44.entities.Account, {}, 100),
  });
  const { data: entries = [] } = useQuery({
    queryKey: ["journal"],
    queryFn: () => filterAll(base44.entities.JournalEntry, {}, 400),
  });

  const balances = useMemo(() => buildBalances(accounts, entries), [accounts, entries]);

  const save = async () => {
    if (!form.description.trim() || !form.debit || !form.credit || !parseAmount(form.amount)) {
      toast.error("A description, both accounts and an amount are needed.");
      return;
    }
    if (form.debit === form.credit) {
      toast.error("Debit and credit must be different accounts.");
      return;
    }
    setSaving(true);
    try {
      await post({
        data: {
          date: form.date,
          description: form.description,
          lines: [
            { account_code: form.debit, debit: parseAmount(form.amount), credit: 0 },
            { account_code: form.credit, debit: 0, credit: parseAmount(form.amount) },
          ],
        },
      });
      toast.success("Journal entry posted.");
      await queryClient.invalidateQueries();
      setForm({ ...form, description: "", amount: "" });
    } catch (error) {
      toast.error(error?.message || "That entry could not be posted.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        title="General ledger"
        lead="The chart of accounts with live balances, every posted entry, and a controlled way to add adjustments."
      />

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <section className="overflow-hidden rounded-2xl border border-border/70 bg-card">
          <div className="border-b border-border/70 px-5 py-4">
            <h2 className="font-display text-[19px] leading-tight text-foreground">Chart of accounts</h2>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-5 text-[9px] uppercase tracking-[0.12em]">Code</TableHead>
                <TableHead className="text-[9px] uppercase tracking-[0.12em]">Account</TableHead>
                <TableHead className="hidden text-[9px] uppercase tracking-[0.12em] sm:table-cell">Type</TableHead>
                <TableHead className="pr-5 text-right text-[9px] uppercase tracking-[0.12em]">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {balances.map((a) => (
                <TableRow key={a.code}>
                  <TableCell className="pl-5 font-mono text-[11px]">{a.code}</TableCell>
                  <TableCell className="text-[12.5px] text-foreground">
                    {a.name}
                    <span className="block text-[10.5px] capitalize text-muted-foreground sm:hidden">
                      {a.account_type} · {normalSide(a.account_type)}
                    </span>
                  </TableCell>
                  <TableCell className="hidden text-[11px] capitalize text-muted-foreground sm:table-cell">
                    {a.account_type} · {normalSide(a.account_type)}
                  </TableCell>
                  <TableCell className="pr-5 text-right font-mono text-[11.5px]">{naira(a.balance)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>

        <section className="rounded-2xl border border-border/70 bg-card p-5">
          <h2 className="font-display text-[19px] leading-tight text-foreground">Manual adjustment</h2>
          <p className="text-[11.5px] text-muted-foreground">
            Posted entries are never edited or deleted. Correct a mistake with a reversing entry.
          </p>
          <div className="mt-4 space-y-3">
            <div>
              <label className="text-[11.5px] text-muted-foreground">Description</label>
              <Input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="mt-1.5 h-10"
                placeholder="e.g. Correction of duplicate paper purchase"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11.5px] text-muted-foreground">Date</label>
                <Input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="mt-1.5 h-10"
                />
              </div>
              <div>
                <label className="text-[11.5px] text-muted-foreground">Amount</label>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: withCommas(e.target.value) })}
                  className="mt-1.5 h-10 font-mono"
                  placeholder="0"
                />
              </div>
            </div>
            <div>
              <label className="text-[11.5px] text-muted-foreground">Debit</label>
              <FieldSelect
                className="mt-1.5"
                value={form.debit}
                onValueChange={(next) => setForm({ ...form, debit: next })}
                options={accounts.map((a) => ({ value: a.code, label: `${a.code} · ${a.name}` }))}
                placeholder="Choose account…"
              />
            </div>
            <div>
              <label className="text-[11.5px] text-muted-foreground">Credit</label>
              <FieldSelect
                className="mt-1.5"
                value={form.credit}
                onValueChange={(next) => setForm({ ...form, credit: next })}
                options={accounts.map((a) => ({ value: a.code, label: `${a.code} · ${a.name}` }))}
                placeholder="Choose account…"
              />
            </div>
            <Button onClick={save} disabled={saving} className="h-10 w-full">
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
              Post entry
            </Button>
          </div>
        </section>
      </div>

      <section className="mt-5 rounded-2xl border border-border/70 bg-card">
        <div className="border-b border-border/70 px-5 py-4">
          <h2 className="font-display text-[19px] leading-tight text-foreground">Journal</h2>
        </div>
        <ul className="divide-y divide-border/60">
          {entries.map((e) => (
            <li key={e.id} className="px-5 py-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[12.5px] text-foreground">{e.description}</p>
                  <p className="text-[10.5px] text-muted-foreground">
                    <span className="font-mono">{e.entry_number}</span> · {shortDate(e.date)} · {e.source}
                    {e.created_by_name ? ` · ${e.created_by_name}` : ""}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[11.5px]">{naira(e.total_debit)}</span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5">
                {(e.lines || []).map((l, i) => (
                  <span key={`${e.id}-${i}`} className="text-[10.5px] text-muted-foreground">
                    {l.account_code} {l.account_name}{" "}
                    <span className="font-mono text-foreground">
                      {Number(l.debit) ? `Dr ${naira(l.debit)}` : `Cr ${naira(l.credit)}`}
                    </span>
                  </span>
                ))}
              </div>
            </li>
          ))}
          {entries.length === 0 && (
            <li className="px-5 py-10 text-center text-[12.5px] text-muted-foreground">Nothing posted yet.</li>
          )}
        </ul>
      </section>
    </div>
  );
}