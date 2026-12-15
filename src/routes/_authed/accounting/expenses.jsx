import { createFileRoute } from "@tanstack/react-router";
import { requireGrant } from "@/lib/permissions";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Plus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { naira, shortDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import RecordExpenseDialog from "@/components/accounting/RecordExpenseDialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/_authed/accounting/expenses")({
  ...requireGrant("accounting"),
  head: () => ({ meta: [{ title: "Expenses — PressLedger" }] }),
  component: ExpensesPage,
});

const CATEGORY_LABEL = {
  materials: "Paper & materials",
  outsourced: "Workflow expense",
  transport: "Transport",
  staff: "Staff costs",
  rent: "Rent",
  utilities: "Utilities",
  maintenance: "Maintenance",
  admin: "Administrative",
  other: "Other",
};

function ExpensesPage() {
  const [open, setOpen] = useState(false);
  const { data: expenses = [], isLoading } = useQuery({
    queryKey: ["expenses"],
    queryFn: () => filterAll(base44.entities.Expense, {}, 400),
  });

  const total = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const unpaid = expenses.reduce((s, e) => s + Math.max(0, Number(e.amount || 0) - Number(e.amount_paid || 0)), 0);

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        title="Expenses"
        lead="Costs are recorded when incurred. Paying later settles the payable without counting the cost twice."
        action={
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-primary bg-primary px-3.5 py-2 text-[12.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" /> Record expense
          </button>
        }
      />

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-block border border-ink bg-panel px-5 py-4 text-panel-foreground shadow-block">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-panel-foreground/50">Total incurred</p>
          <p className="mt-1.5 font-display text-[clamp(15px,4.8vw,26px)] tracking-[-0.01em] tabular-nums font-semibold leading-none">{naira(total)}</p>
        </div>
        <div className="card-block px-5 py-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Still unpaid</p>
          <p className="mt-1.5 font-display text-[clamp(15px,4.8vw,26px)] tracking-[-0.01em] tabular-nums font-semibold leading-none text-foreground">{naira(unpaid)}</p>
        </div>
        <div className="card-block px-5 py-4">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Entries</p>
          <p className="mt-1.5 font-display text-[clamp(15px,4.8vw,26px)] tracking-[-0.01em] tabular-nums font-semibold leading-none text-foreground">{expenses.length}</p>
        </div>
      </div>

      {isLoading && (
        <div className="mt-4 card-block px-5 py-10 text-center text-[12.5px] text-muted-foreground">Loading expenses…</div>
      )}
      {!isLoading && expenses.length === 0 && (
        <div className="mt-4 card-block px-5 py-12 text-center">
          <p className="text-[13px] font-medium text-foreground">No expenses recorded yet.</p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Record paper, an outsourced stage or an overhead, and it posts to the ledger.
          </p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-primary bg-primary px-4 text-[13px] font-semibold text-primary-foreground active:scale-[0.985]"
          >
            <Plus className="h-4 w-4" /> Record expense
          </button>
        </div>
      )}

      {!isLoading && expenses.length > 0 && (
        <>
          {/* On a phone each cost is a card: what it was for, how much, and what is owed. */}
          <ul className="mt-4 space-y-2 sm:hidden">
            {expenses.map((e) => {
              const owed = Math.max(0, Number(e.amount || 0) - Number(e.amount_paid || 0));
              return (
                <li key={e.id} className="card-block p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[13px] font-semibold text-foreground">
                        {e.purpose || CATEGORY_LABEL[e.category]}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                        {CATEGORY_LABEL[e.category] || e.category}
                        {e.party_name ? ` · ${e.party_name}` : ""}
                      </p>
                    </div>
                    <p className="shrink-0 font-mono text-[13px] font-semibold tabular-nums text-foreground">
                      {naira(e.amount)}
                    </p>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p className="truncate text-[11px] text-muted-foreground">
                      {e.expense_number} · {shortDate(e.date_incurred)}
                      {e.job_number ? ` · ${e.job_number}` : ""}
                    </p>
                    <span
                      className={`shrink-0 rounded-md border border-ink px-2 py-[1px] text-[9.5px] font-semibold uppercase tracking-wide ${
                        owed > 0 ? "bg-warning/15 text-warning" : "bg-success/15 text-success"
                      }`}
                    >
                      {owed > 0 ? `${naira(owed)} unpaid` : "Paid"}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 hidden overflow-hidden card-block sm:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5 text-[9px] uppercase tracking-[0.12em]">Ref</TableHead>
                  <TableHead className="text-[9px] uppercase tracking-[0.12em]">What for</TableHead>
                  <TableHead className="text-[9px] uppercase tracking-[0.12em]">Job</TableHead>
                  <TableHead className="text-[9px] uppercase tracking-[0.12em]">Date</TableHead>
                  <TableHead className="text-[9px] uppercase tracking-[0.12em]">Status</TableHead>
                  <TableHead className="pr-5 text-right text-[9px] uppercase tracking-[0.12em]">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.map((e) => {
                  const owed = Math.max(0, Number(e.amount || 0) - Number(e.amount_paid || 0));
                  return (
                    <TableRow key={e.id}>
                      <TableCell className="pl-5 font-mono text-[11px]">{e.expense_number}</TableCell>
                      <TableCell>
                        <p className="text-[12.5px] font-medium text-foreground">{e.purpose || CATEGORY_LABEL[e.category]}</p>
                        <p className="text-[10.5px] text-muted-foreground">
                          {CATEGORY_LABEL[e.category] || e.category}
                          {e.stage_name ? ` · ${e.stage_name}` : ""}
                          {e.party_name ? ` · ${e.party_name}` : ""}
                        </p>
                      </TableCell>
                      <TableCell className="font-mono text-[11px] text-muted-foreground">{e.job_number || "Overhead"}</TableCell>
                      <TableCell className="text-[11px] text-muted-foreground">{shortDate(e.date_incurred)}</TableCell>
                      <TableCell>
                        <span
                          className={`rounded-md border border-ink px-2 py-[1px] text-[9.5px] font-semibold uppercase tracking-wide ${
                            owed > 0 ? "bg-warning/15 text-warning" : "bg-success/15 text-success"
                          }`}
                        >
                          {owed > 0 ? `${naira(owed)} unpaid` : "Paid"}
                        </span>
                      </TableCell>
                      <TableCell className="pr-5 text-right font-mono text-[11.5px]">{naira(e.amount)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      <RecordExpenseDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}