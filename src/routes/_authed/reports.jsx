import { createFileRoute } from "@tanstack/react-router";
import { requireGrant } from "@/lib/permissions";
import StageAging from "@/components/reports/StageAging";
import FollowUpCompliance from "@/components/reports/FollowUpCompliance";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { buildBalances, profitAndLoss, trialBalance, balanceSheet, withinRange, downloadCsv } from "@/lib/accounting";
import { naira, shortDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/_authed/reports")({
  ...requireGrant("reports"),
  head: () => ({ meta: [{ title: "Reports — PressLedger" }] }),
  component: ReportsPage,
});

function Row({ label, value, bold = false, tone }) {
  return (
    <div className={`flex items-center justify-between py-1.5 ${bold ? "font-medium text-foreground" : "text-muted-foreground"}`}>
      <span className="text-[12.5px]">{label}</span>
      <span className={`font-mono text-[12px] ${tone || "text-foreground"}`}>{naira(value)}</span>
    </div>
  );
}

function ReportsPage() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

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

  const scoped = useMemo(
    () => entries.filter((e) => withinRange(e.date, from, to)),
    [entries, from, to],
  );
  const balances = useMemo(() => buildBalances(accounts, scoped), [accounts, scoped]);
  const pl = profitAndLoss(balances);
  const tb = trialBalance(balances);
  const bs = balanceSheet(balances);
  const openJobs = jobs.filter((j) => Number(j.balance || 0) > 0);

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        title="Reports"
        lead="Money statements from posted entries, plus sales and follow-up health."
        action={
          <div className="flex items-end gap-2">
            <div>
              <label className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">From</label>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 h-9 w-[140px]" />
            </div>
            <div>
              <label className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">To</label>
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 h-9 w-[140px]" />
            </div>
          </div>
        }
      />

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-border/70 bg-card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[19px] leading-tight text-foreground">Profit &amp; loss</h2>
            <button
              type="button"
              onClick={() =>
                downloadCsv("profit-and-loss.csv", [
                  { line: "Revenue", amount: pl.revenue },
                  { line: "Cost of sales", amount: pl.costOfSales },
                  { line: "Gross profit", amount: pl.grossProfit },
                  { line: "Operating expenses", amount: pl.opex },
                  { line: "Net profit", amount: pl.netProfit },
                ])
              }
              className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground hover:text-foreground"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>
          </div>
          <div className="mt-3 divide-y divide-border/60">
            <Row label="Revenue" value={pl.revenue} bold />
            <Row label="Cost of sales" value={pl.costOfSales} />
            <Row label="Gross profit" value={pl.grossProfit} bold />
            <Row label="Operating expenses" value={pl.opex} />
            <Row label="Net profit" value={pl.netProfit} bold tone={pl.netProfit < 0 ? "text-destructive" : "text-success"} />
          </div>
        </section>

        <section className="rounded-2xl border border-border/70 bg-card p-5">
          <h2 className="font-display text-[19px] leading-tight text-foreground">Balance sheet</h2>
          <div className="mt-3 divide-y divide-border/60">
            <Row label="Assets" value={bs.assets} bold />
            <Row label="Liabilities" value={bs.liabilities} />
            <Row label="Equity (incl. profit)" value={bs.equity} />
            <div className="pt-2 text-[11px] text-muted-foreground">
              {bs.balanced ? "Assets equal liabilities plus equity." : "Assets and equity differ — check unposted entries."}
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-border/70 bg-card p-5">
          <h2 className="font-display text-[19px] leading-tight text-foreground">Trial balance</h2>
          <p className="text-[11.5px] text-muted-foreground">
            Debits {naira(tb.debit)} · Credits {naira(tb.credit)} {tb.balanced ? "· balanced" : "· out of balance"}
          </p>
          <ul className="mt-3 max-h-64 divide-y divide-border/60 overflow-y-auto">
            {balances
              .filter((a) => Math.abs(a.balance) > 0.5)
              .map((a) => (
                <li key={a.code} className="flex items-center justify-between py-1.5">
                  <span className="text-[12px] text-foreground">
                    {a.code} {a.name}
                  </span>
                  <span className="font-mono text-[11.5px]">{naira(Math.abs(a.balance))}</span>
                </li>
              ))}
            {balances.every((a) => Math.abs(a.balance) < 0.5) && (
              <li className="py-4 text-[12px] text-muted-foreground">Nothing posted in this period.</li>
            )}
          </ul>
        </section>

        <section className="rounded-2xl border border-border/70 bg-card p-5">
          <h2 className="font-display text-[19px] leading-tight text-foreground">Accounts payable</h2>
          <ul className="mt-3 divide-y divide-border/60">
            {parties.filter((p) => Number(p.outstanding || 0) > 0).length === 0 && (
              <li className="py-4 text-[12px] text-muted-foreground">No supplier balances outstanding.</li>
            )}
            {parties
              .filter((p) => Number(p.outstanding || 0) > 0)
              .map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2">
                  <span className="text-[12.5px] text-foreground">{p.name}</span>
                  <span className="font-mono text-[11.5px] text-accent">{naira(p.outstanding)}</span>
                </li>
              ))}
          </ul>
        </section>
      </div>

      <div className="mt-6 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="label-eyebrow">Sales &amp; follow-up</p>
          <h2 className="mt-0.5 font-display text-[19px] leading-tight text-foreground">Pipeline and follow-up</h2>
        </div>
        <p className="text-[11px] text-muted-foreground">Current snapshot, not date-filtered</p>
      </div>
      <div className="mt-3 grid items-start gap-5 lg:grid-cols-2">
        <StageAging />
        <FollowUpCompliance />
      </div>

      <section className="mt-5 rounded-2xl border border-border/70 bg-card">
        <div className="flex items-center justify-between border-b border-border/70 px-5 py-4">
          <div>
            <h2 className="font-display text-[19px] leading-tight text-foreground">Accounts receivable</h2>
            <p className="text-[11.5px] text-muted-foreground">{openJobs.length} jobs with a balance</p>
          </div>
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                "accounts-receivable.csv",
                openJobs.map((j) => ({
                  job: j.job_number,
                  client: j.client_name,
                  product: j.product,
                  due: j.due_date || "",
                  value: j.total_value,
                  paid: j.amount_paid,
                  balance: j.balance,
                })),
              )
            }
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 text-[12px] text-muted-foreground hover:bg-secondary hover:text-foreground sm:min-h-0"
          >
            <Download className="h-4 w-4" /> CSV
          </button>
        </div>
        {/* Phones stack each open invoice rather than scroll a five-column table. */}
        <ul className="divide-y divide-border/70 sm:hidden">
          {openJobs.map((j) => (
            <li key={j.id} className="px-5 py-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-foreground">{j.client_name}</p>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-muted-foreground">
                    {j.job_number} · promised {shortDate(j.due_date)}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-mono text-[12.5px] font-semibold text-accent">{naira(j.balance)}</p>
                  <p className="text-[10.5px] text-muted-foreground">of {naira(j.total_value)}</p>
                </div>
              </div>
            </li>
          ))}
          {openJobs.length === 0 && (
            <li className="px-5 py-10 text-center text-[12.5px] text-muted-foreground">Every invoice is settled.</li>
          )}
        </ul>
        <div className="hidden sm:block">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-5 text-[9px] uppercase tracking-[0.12em]">Job</TableHead>
                <TableHead className="text-[9px] uppercase tracking-[0.12em]">Client</TableHead>
                <TableHead className="text-[9px] uppercase tracking-[0.12em]">Promised</TableHead>
                <TableHead className="text-right text-[9px] uppercase tracking-[0.12em]">Value</TableHead>
                <TableHead className="pr-5 text-right text-[9px] uppercase tracking-[0.12em]">Outstanding</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {openJobs.map((j) => (
                <TableRow key={j.id}>
                  <TableCell className="pl-5 font-mono text-[11px]">{j.job_number}</TableCell>
                  <TableCell className="text-[12.5px]">{j.client_name}</TableCell>
                  <TableCell className="text-[11px] text-muted-foreground">{shortDate(j.due_date)}</TableCell>
                  <TableCell className="text-right font-mono text-[11.5px]">{naira(j.total_value)}</TableCell>
                  <TableCell className="pr-5 text-right font-mono text-[11.5px] text-accent">{naira(j.balance)}</TableCell>
                </TableRow>
              ))}
              {openJobs.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-[12.5px] text-muted-foreground">
                    Every invoice is settled.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </section>
    </div>
  );
}