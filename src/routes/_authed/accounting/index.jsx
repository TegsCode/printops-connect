import { createFileRoute, Link } from "@tanstack/react-router";
import { requireGrant } from "@/lib/permissions";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Banknote, ReceiptText, ArrowUpRight } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { buildBalances, cashPosition, profitAndLoss } from "@/lib/accounting";
import { naira, shortDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import RecordPaymentDialog from "@/components/accounting/RecordPaymentDialog";
import RecordExpenseDialog from "@/components/accounting/RecordExpenseDialog";

export const Route = createFileRoute("/_authed/accounting/")({
  ...requireGrant("accounting"),
  head: () => ({ meta: [{ title: "Accounting — PressLedger" }] }),
  component: AccountingOverview,
});

function AccountingOverview() {
  const [payOpen, setPayOpen] = useState(false);
  const [expOpen, setExpOpen] = useState(false);

  const { data: accounts = [] } = useQuery({
    queryKey: ["accounts"],
    queryFn: () => filterAll(base44.entities.Account, {}, 100),
  });
  const { data: entries = [] } = useQuery({
    queryKey: ["journal"],
    queryFn: () => filterAll(base44.entities.JournalEntry, {}, 400),
  });
  const { data: jobs = [] } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => filterAll(base44.entities.Job, {}, 400),
  });
  const { data: parties = [] } = useQuery({
    queryKey: ["parties"],
    queryFn: () => filterAll(base44.entities.Party, {}, 200),
  });

  const balances = useMemo(() => buildBalances(accounts, entries), [accounts, entries]);
  const cash = cashPosition(balances);
  const pl = profitAndLoss(balances);
  const receivable = jobs.reduce((s, j) => s + Number(j.balance || 0), 0);
  const payable = parties.reduce((s, p) => s + Number(p.outstanding || 0), 0);
  const cashTotal = cash.reduce((s, c) => s + Number(c.balance || 0), 0);

  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        title="Accounting"
        lead="Every payment and expense posts a balanced journal entry, so these figures come straight from the ledger."
        action={
          <div data-tour="acct-actions" className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => setPayOpen(true)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-primary bg-primary px-3.5 text-[13px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 sm:h-9 sm:text-[12.5px]"
            >
              <Banknote className="h-4 w-4" /> Record payment
            </button>
            <button
              type="button"
              onClick={() => setExpOpen(true)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-ink bg-card px-4 text-[13px] font-bold text-foreground transition-colors hover:border-ink-soft hover:bg-secondary sm:h-9 sm:text-[12.5px]"
            >
              <ReceiptText className="h-4 w-4" /> Record expense
            </button>
          </div>
        }
      />

      <div data-tour="acct-cards" className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-block border border-ink bg-panel p-4 text-panel-foreground shadow-block">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-panel-foreground/50">Cash &amp; bank</p>
          <p className="mt-1.5 font-display text-[clamp(15px,4.8vw,26px)] tracking-[-0.01em] tabular-nums font-semibold leading-none">{naira(cashTotal)}</p>
        </div>
        <div className="card-block p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Receivables</p>
          <p className="mt-1.5 font-display text-[clamp(15px,4.8vw,26px)] tracking-[-0.01em] tabular-nums font-semibold leading-none text-foreground">{naira(receivable)}</p>
        </div>
        <div className="card-block p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Payables</p>
          <p className="mt-1.5 font-display text-[clamp(15px,4.8vw,26px)] tracking-[-0.01em] tabular-nums font-semibold leading-none text-foreground">{naira(payable)}</p>
        </div>
        <div className="card-block p-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Net profit</p>
          <p className="mt-1.5 font-display text-[clamp(15px,4.8vw,26px)] tracking-[-0.01em] tabular-nums font-semibold leading-none text-foreground">{naira(pl.netProfit)}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_1.4fr]">
        <section data-tour="acct-accounts" className="card-block p-5">
          <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Accounts</h2>
          <p className="text-[11.5px] text-muted-foreground">Live book balances</p>
          <ul className="mt-4 divide-y-2 divide-border/60">
            {cash.map((c) => (
              <li key={c.code} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="text-[12.5px] font-medium text-foreground">{c.name}</p>
                  <p className="font-mono text-[10.5px] text-muted-foreground">{c.code}</p>
                </div>
                <span className="font-mono text-[12px] text-foreground">{naira(c.balance)}</span>
              </li>
            ))}
            {cash.length === 0 && <li className="py-4 text-[12px] text-muted-foreground">No cash accounts yet.</li>}
          </ul>

          <div className="mt-5 rounded-block border border-ink/20 bg-secondary/50 p-3.5">
            <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">This period</p>
            <dl className="mt-2 space-y-1.5 text-[12px]">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Revenue</dt>
                <dd className="font-mono">{naira(pl.revenue)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Cost of sales</dt>
                <dd className="font-mono">{naira(pl.costOfSales)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Overheads</dt>
                <dd className="font-mono">{naira(pl.opex)}</dd>
              </div>
              <div className="flex justify-between border-t border-border pt-1.5 font-medium">
                <dt>Net profit</dt>
                <dd className="font-mono">{naira(pl.netProfit)}</dd>
              </div>
            </dl>
          </div>
        </section>

        <section data-tour="acct-entries" className="card-block">
          <div className="flex items-center justify-between border-b border-ink/60 px-5 py-4">
            <div>
              <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Recent journal entries</h2>
              <p className="text-[11.5px] text-muted-foreground">Posted automatically from the shop's activity</p>
            </div>
            <Link
              to="/accounting/ledger"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-lg px-2 text-[12px] font-medium text-foreground/70 hover:bg-secondary hover:text-foreground sm:min-h-0"
            >
              Ledger <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <ul className="divide-y-2 divide-border/60">
            {entries.slice(0, 9).map((e) => (
              <li key={e.id} className="px-5 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[12.5px] text-foreground">{e.description}</p>
                    <p className="text-[10.5px] text-muted-foreground">
                      <span className="font-mono">{e.entry_number}</span> · {shortDate(e.date)} · {e.source}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[11.5px] text-foreground">{naira(e.total_debit)}</span>
                </div>
              </li>
            ))}
            {entries.length === 0 && (
              <li className="px-5 py-10 text-center text-[12.5px] text-muted-foreground">
                No entries yet. The first job or payment will post one.
              </li>
            )}
          </ul>
        </section>
      </div>

      <RecordPaymentDialog open={payOpen} onOpenChange={setPayOpen} />
      <RecordExpenseDialog open={expOpen} onOpenChange={setExpOpen} />
    </div>
  );
}