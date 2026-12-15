import { createFileRoute } from "@tanstack/react-router";
import { requireGrant } from "@/lib/permissions";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Plus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { naira, shortDate } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import RecordPaymentDialog from "@/components/accounting/RecordPaymentDialog";
import ReceiptLink from "@/components/accounting/ReceiptLink";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/_authed/accounting/payments")({
  ...requireGrant("accounting"),
  head: () => ({ meta: [{ title: "Payments — PressLedger" }] }),
  component: PaymentsPage,
});

const METHOD_LABEL = {
  bank_transfer: "Bank transfer",
  cash: "Cash",
  pos: "POS",
  cheque: "Cheque",
  other: "Other",
};

function PaymentsPage() {
  const [open, setOpen] = useState(false);
  const { data: payments = [], isLoading } = useQuery({
    queryKey: ["payments"],
    queryFn: () => filterAll(base44.entities.Payment, {}, 400),
  });

  const total = payments.reduce((s, p) => s + Number(p.amount || 0), 0);

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        title="Payments received"
        lead="Every naira that came in, which job it settled, and where it landed."
        action={
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-primary bg-primary px-3.5 py-2 text-[12.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" /> Record payment
          </button>
        }
      />

      <div className="mt-6 flex flex-wrap items-baseline gap-3 rounded-block border border-ink bg-panel px-5 py-4 text-panel-foreground shadow-block">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-panel-foreground/50">Total received</p>
        <p className="font-display text-[clamp(15px,4.8vw,26px)] tracking-[-0.01em] tabular-nums font-semibold leading-none">{naira(total)}</p>
        <p className="text-[11.5px] text-panel-foreground/60">{payments.length} entries</p>
      </div>

      {isLoading && (
        <div className="mt-4 card-block px-5 py-10 text-center text-[12.5px] text-muted-foreground">Loading payments…</div>
      )}
      {!isLoading && payments.length === 0 && (
        <div className="mt-4 card-block px-5 py-12 text-center">
          <p className="text-[13px] font-medium text-foreground">No payments recorded yet.</p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            Record the first one and it posts to the ledger straight away.
          </p>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-4 inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-primary bg-primary px-4 text-[13px] font-semibold text-primary-foreground active:scale-[0.985]"
          >
            <Plus className="h-4 w-4" /> Record payment
          </button>
        </div>
      )}

      {!isLoading && payments.length > 0 && (
        <>
          {/* On a phone each payment is a card: who paid, how much, and the rest. */}
          <ul className="mt-4 space-y-2 sm:hidden">
            {payments.map((p) => (
              <li key={p.id} className="card-block p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-semibold text-foreground">{p.client_name || "—"}</p>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {p.payment_number} · {shortDate(p.date_received)}
                    </p>
                  </div>
                  <p className="shrink-0 font-mono text-[13px] font-semibold tabular-nums text-foreground">
                    {naira(p.amount)}
                  </p>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="truncate text-[11px] text-muted-foreground">
                    {p.job_number ? `Job ${p.job_number}` : "On account"} ·{" "}
                    {p.account_name || METHOD_LABEL[p.method] || "—"}
                  </p>
                  {p.evidence_uri ? (
                    <ReceiptLink fileUri={p.evidence_uri} label={`${p.payment_number} · ${p.client_name}`} />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-4 hidden overflow-hidden card-block sm:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="pl-5 text-[9px] uppercase tracking-[0.12em]">Ref</TableHead>
                  <TableHead className="text-[9px] uppercase tracking-[0.12em]">Client</TableHead>
                  <TableHead className="text-[9px] uppercase tracking-[0.12em]">Job</TableHead>
                  <TableHead className="text-[9px] uppercase tracking-[0.12em]">Into</TableHead>
                  <TableHead className="text-[9px] uppercase tracking-[0.12em]">Date</TableHead>
                  <TableHead className="text-right text-[9px] uppercase tracking-[0.12em]">Amount</TableHead>
                  <TableHead className="w-9 pr-5">
                    <span className="sr-only">Receipt</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="pl-5 font-mono text-[11px]">{p.payment_number}</TableCell>
                    <TableCell className="text-[12.5px] font-medium text-foreground">{p.client_name || "—"}</TableCell>
                    <TableCell className="font-mono text-[11px] text-muted-foreground">{p.job_number || "On account"}</TableCell>
                    <TableCell className="text-[11px] text-muted-foreground">
                      {p.account_name || METHOD_LABEL[p.method] || "—"}
                    </TableCell>
                    <TableCell className="text-[11px] text-muted-foreground">{shortDate(p.date_received)}</TableCell>
                    <TableCell className="text-right font-mono text-[11.5px]">{naira(p.amount)}</TableCell>
                    <TableCell className="w-9 pr-5 text-right">
                      {p.evidence_uri ? (
                        <ReceiptLink
                          fileUri={p.evidence_uri}
                          label={`${p.payment_number} · ${p.client_name}`}
                        />
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      <RecordPaymentDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}