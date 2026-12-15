import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { filterAll, todayISO } from "@/lib/data";
import { recordPayment } from "@/lib/server-fns";
import { naira, parseAmount, withCommas } from "@/lib/format";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import FieldSelect from "@/components/ui/field-select";
import ReceiptUpload from "@/components/accounting/ReceiptUpload";
import { ArrowLeft, Loader2 } from "lucide-react";

const METHODS = [
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "cash", label: "Cash" },
  { value: "pos", label: "POS" },
  { value: "cheque", label: "Cheque" },
  { value: "other", label: "Other" },
];

export default function RecordPaymentDialog({ open, onOpenChange, presetClientId = "", presetJobId = "" }) {
  const queryClient = useQueryClient();
  const submit = useServerFn(recordPayment);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    client_id: presetClientId,
    job_id: presetJobId,
    amount: "",
    date_received: todayISO(),
    method: "bank_transfer",
    account_code: "1020",
    reference: "",
    evidence_uri: "",
  });

  // Opening from a job or a client profile always starts on that record.
  useEffect(() => {
    if (!open) return;
    setStep(0);
    setForm((current) => ({
      ...current,
      client_id: presetClientId || current.client_id,
      job_id: presetJobId || (presetClientId ? "" : current.job_id),
    }));
  }, [open, presetClientId, presetJobId]);

  const { data: clients = [] } = useQuery({
    queryKey: ["clients-lite"],
    queryFn: () => filterAll(base44.entities.Client, {}, 400),
  });
  const { data: jobs = [] } = useQuery({
    queryKey: ["jobs-lite"],
    queryFn: () => filterAll(base44.entities.Job, {}, 400),
  });
  const { data: accounts = [] } = useQuery({
    queryKey: ["accounts"],
    queryFn: () => filterAll(base44.entities.Account, {}, 100),
  });

  const jobOptions = jobs.filter(
    (j) => j.id === form.job_id || !form.client_id || j.client_id === form.client_id,
  );
  const selectedClient = clients.find((c) => c.id === form.client_id);

  const next = () => {
    if (!form.client_id) {
      toast.error("Choose the client this payment came from.");
      return;
    }
    setStep(1);
  };

  const save = async () => {
    if (!form.client_id) {
      setStep(0);
      toast.error("Choose the client this payment came from.");
      return;
    }
    if (!parseAmount(form.amount)) {
      toast.error("Enter the amount received.");
      return;
    }
    setSaving(true);
    try {
      await submit({
        data: {
          client_id: form.client_id,
          job_id: form.job_id || undefined,
          amount: parseAmount(form.amount),
          date_received: form.date_received,
          method: form.method,
          account_id: form.account_code,
          reference: form.reference || undefined,
          evidence_uri: form.evidence_uri || undefined,
        },
      });
      toast.success("Payment recorded and posted to the ledger.");
      await queryClient.invalidateQueries();
      setForm({ ...form, amount: "", reference: "", evidence_uri: "" });
      onOpenChange(false);
    } catch (error) {
      toast.error(error?.message || "That payment could not be recorded.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Record a payment</DialogTitle>
          <DialogDescription className="text-[12.5px]">
            {step === 0
              ? "Step 1 of 2 · who paid, and which job it clears."
              : "Step 2 of 2 · how much arrived and where it landed."}
          </DialogDescription>
        </DialogHeader>

        {step === 0 ? (
          <div className="space-y-3">
            <FieldSelect
              htmlFor="payment-client"
              label="Client"
              value={form.client_id}
              onValueChange={(next) => setForm({ ...form, client_id: next, job_id: "" })}
              options={clients.map((c) => ({
                value: c.id,
                label: `${c.business_name || c.name}${c.outstanding ? ` — ${naira(c.outstanding)} owing` : ""}`,
              }))}
              placeholder="Select a client…"
            />

            <FieldSelect
              htmlFor="payment-job"
              label="Against which job"
              value={form.job_id}
              onValueChange={(next) => setForm({ ...form, job_id: next })}
              options={jobOptions.map((j) => ({
                value: j.id,
                label: `${j.job_number} · ${j.product} · ${naira(j.balance)} left`,
              }))}
              emptyOption="On account (not tied to a job)"
              placeholder={
                jobOptions.length === 0 && form.client_id ? "This client has no jobs yet" : "Choose a job"
              }
              hint={
                selectedClient && Number(selectedClient.outstanding)
                  ? `Anything left over clears their other open jobs, biggest balance first.`
                  : undefined
              }
            />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-[11.5px] text-muted-foreground">Amount received</Label>
                <Input
                  type="text"
                  inputMode="decimal"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: withCommas(e.target.value) })}
                  className="mt-1.5 h-10 font-mono"
                  placeholder="0"
                />
              </div>
              <div>
                <Label className="text-[11.5px] text-muted-foreground">Date received</Label>
                <Input
                  type="date"
                  value={form.date_received}
                  onChange={(e) => setForm({ ...form, date_received: e.target.value })}
                  className="mt-1.5 h-10"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <FieldSelect
                htmlFor="payment-method"
                label="Method"
                value={form.method}
                onValueChange={(next) => setForm({ ...form, method: next })}
                options={METHODS}
              />
              <FieldSelect
                htmlFor="payment-account"
                label="Money went into"
                value={form.account_code}
                onValueChange={(next) => setForm({ ...form, account_code: next })}
                options={accounts
                  .filter((a) => a.is_cash_account)
                  .map((a) => ({ value: a.code, label: `${a.code} · ${a.name}` }))}
              />
            </div>

            <div>
              <Label className="text-[11.5px] text-muted-foreground">Reference</Label>
              <Input
                value={form.reference}
                onChange={(e) => setForm({ ...form, reference: e.target.value })}
                className="mt-1.5 h-10"
                placeholder="Transfer reference or teller number"
              />
            </div>

            <ReceiptUpload
              value={form.evidence_uri}
              onChange={(uri) => setForm({ ...form, evidence_uri: uri })}
              disabled={saving}
            />
          </div>
        )}

        <div className="sticky bottom-0 -mx-5 -mb-5 mt-4 flex items-center gap-2 border-t border-ink bg-card px-5 py-3 sm:static sm:mx-0 sm:mb-0 sm:mt-5 sm:justify-between sm:border-0 sm:bg-transparent sm:px-0 sm:py-0">
          <Button
            variant="ghost"
            onClick={() => (step === 0 ? onOpenChange(false) : setStep(0))}
            disabled={saving}
            className="h-11 shrink-0 px-3 sm:h-9"
          >
            {step === 0 ? "Cancel" : (
              <>
                <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back
              </>
            )}
          </Button>
          {step === 0 ? (
            <Button
              onClick={next}
              className="h-11 flex-1 bg-accent text-accent-foreground hover:bg-accent/90 sm:h-9 sm:flex-none"
            >
              Continue
            </Button>
          ) : (
            <Button
              onClick={save}
              disabled={saving}
              className="h-11 flex-1 bg-accent text-accent-foreground hover:bg-accent/90 sm:h-9 sm:flex-none"
            >
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Record payment
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}