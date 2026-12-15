import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { filterAll, todayISO } from "@/lib/data";
import { recordExpense } from "@/lib/server-fns";
import { parseAmount, withCommas } from "@/lib/format";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import FieldSelect from "@/components/ui/field-select";
import { ArrowLeft, Loader2 } from "lucide-react";

const CATEGORIES = [
  { value: "materials", label: "Paper & materials" },
  { value: "outsourced", label: "Workflow expense" },
  { value: "transport", label: "Transport & logistics" },
  { value: "admin", label: "Administrative" },
  { value: "other", label: "Other" },
];

const METHODS = [
  { value: "cash", label: "Cash" },
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "pos", label: "POS" },
  { value: "cheque", label: "Cheque" },
  { value: "credit", label: "On credit" },
  { value: "other", label: "Other" },
];

export default function RecordExpenseDialog({ open, onOpenChange, presetJobId = "" }) {
  const queryClient = useQueryClient();
  const submit = useServerFn(recordExpense);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    amount: "",
    amount_paid: "",
    paid: true,
    date_incurred: todayISO(),
    category: "materials",
    purpose: "",
    stage_name: "",
    party_id: "",
    link_vendor: false,
    job_id: presetJobId,
    payment_method: "cash",
    account_code: "1010",
  });

  // Opening from a job always starts on that job.
  useEffect(() => {
    if (!open || !presetJobId) return;
    setForm((current) => ({ ...current, job_id: presetJobId }));
  }, [open, presetJobId]);

  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  const { data: parties = [] } = useQuery({
    queryKey: ["parties"],
    queryFn: () => filterAll(base44.entities.Party, {}, 200),
  });
  const { data: jobs = [] } = useQuery({
    queryKey: ["jobs-lite"],
    queryFn: () => filterAll(base44.entities.Job, {}, 400),
  });
  const { data: accounts = [] } = useQuery({
    queryKey: ["accounts"],
    queryFn: () => filterAll(base44.entities.Account, {}, 100),
  });

  const selectedJob = jobs.find((j) => j.id === form.job_id);
  const isOutsourced = form.category === "outsourced";
  // A stage that is already done cannot take a new cost.
  const openStages = (selectedJob?.stages || []).filter((stage) => stage.status !== "completed");

  // Materials are always bought from someone; transport and admin never are.
  // A workflow cost follows the stage's own setting, and anything else is
  // opt-in with a checkbox.
  const selectedStage = openStages.find((stage) => stage.name === form.stage_name);
  const neverVendor = ["transport", "admin"].includes(form.category);
  const alwaysVendor = form.category === "materials";
  const stageAllowsVendor = !selectedStage || selectedStage.vendor_allowed !== false;
  const optionalVendor = !alwaysVendor && !isOutsourced && !neverVendor;
  const showVendor =
    !neverVendor &&
    (alwaysVendor || (isOutsourced && stageAllowsVendor) || (optionalVendor && form.link_vendor));

  const next = () => {
    if (parseAmount(form.amount) < 1) {
      toast.error("Enter how much the expense was for.");
      return;
    }
    setStep(1);
  };

  const save = async () => {
    if (parseAmount(form.amount) < 1) {
      setStep(0);
      toast.error("Enter how much the expense was for.");
      return;
    }
    setSaving(true);
    try {
      await submit({
        data: {
          amount: parseAmount(form.amount),
          amount_paid: form.paid ? parseAmount(form.amount_paid || form.amount) : 0,
          paid: form.paid,
          date_incurred: form.date_incurred,
          category: form.category,
          purpose: isOutsourced ? undefined : form.purpose || undefined,
          stage_name: isOutsourced ? form.stage_name || undefined : undefined,
          party_id: showVendor ? form.party_id || undefined : undefined,
          job_id: form.job_id || undefined,
          payment_method: form.payment_method,
          account_code: form.account_code,
        },
      });
      toast.success("Expense recorded and posted to the ledger.");
      await queryClient.invalidateQueries();
      setForm({ ...form, amount: "", amount_paid: "", purpose: "", stage_name: "", party_id: "", link_vendor: false });
      onOpenChange(false);
    } catch (error) {
      toast.error(error?.message || "That expense could not be recorded.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Record an expense</DialogTitle>
          <DialogDescription className="text-[12.5px]">
            {step === 0
              ? "Step 1 of 2 · what the money went on."
              : "Step 2 of 2 · where it is booked and how it was paid."}
          </DialogDescription>
        </DialogHeader>

        {step === 0 ? (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-[11.5px] text-muted-foreground">Amount</Label>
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
                <Label className="text-[11.5px] text-muted-foreground">Date incurred</Label>
                <Input
                  type="date"
                  value={form.date_incurred}
                  onChange={(e) => setForm({ ...form, date_incurred: e.target.value })}
                  className="mt-1.5 h-10"
                />
              </div>
            </div>

            <FieldSelect
              htmlFor="expense-category"
              label="Category"
              value={form.category}
              onValueChange={(next) =>
                setForm({ ...form, category: next, party_id: "", link_vendor: false })
              }
              options={CATEGORIES}
            />

            {isOutsourced ? (
              <FieldSelect
                htmlFor="expense-stage"
                label="Workflow stage"
                value={form.stage_name}
                onValueChange={(next) => setForm({ ...form, stage_name: next })}
                options={openStages.map((stage) => ({ value: stage.name, label: stage.name }))}
                placeholder={!selectedJob ? "Choose a job first" : openStages.length ? "Not tied to a stage" : "All stages completed"}
                disabled={!selectedJob || openStages.length === 0}
                hint={
                  selectedJob
                    ? `The cost is added to that stage of ${selectedJob.job_number}.`
                    : "Pick a job in the next step to link this to one of its stages."
                }
              />
            ) : (
              <div>
                <Label className="text-[11.5px] text-muted-foreground">What was it for</Label>
                <Input
                  value={form.purpose}
                  onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                  className="mt-1.5 h-10"
                  placeholder="e.g. 2 reams of 80gsm bond for JB-1042"
                />
              </div>
            )}

            {optionalVendor && (
              <div
                role="checkbox"
                aria-checked={form.link_vendor}
                tabIndex={0}
                onClick={() =>
                  setForm((current) => ({ ...current, link_vendor: !current.link_vendor, party_id: "" }))
                }
                onKeyDown={(event) => {
                  if (event.key === " " || event.key === "Enter") {
                    event.preventDefault();
                    setForm((current) => ({ ...current, link_vendor: !current.link_vendor, party_id: "" }));
                  }
                }}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-secondary/40 p-3 transition-colors hover:border-ink-soft"
              >
                <div>
                  <p className="text-[12.5px] font-medium text-foreground">
                    Bought from a vendor or supplier
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {form.link_vendor
                      ? "Pick who it was in the next step."
                      : "Leave it unticked for an in-house cost."}
                  </p>
                </div>
                <Checkbox
                  checked={form.link_vendor}
                  tabIndex={-1}
                  className="pointer-events-none"
                />
              </div>
            )}

            {isOutsourced && selectedStage && !stageAllowsVendor && (
              <p className="text-[11px] text-muted-foreground">
                {selectedStage.name} is set up as in-house work, so no vendor is attached to it.
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <FieldSelect
                htmlFor="expense-job"
                label="Job (optional)"
                value={form.job_id}
                onValueChange={(next) => setForm({ ...form, job_id: next, stage_name: "" })}
                options={jobs.map((j) => ({ value: j.id, label: `${j.job_number} · ${j.product}` }))}
                emptyOption="General business expense"
                disabled={Boolean(presetJobId)}
                hint={presetJobId ? "Recorded against this job." : undefined}
              />
              {showVendor && (
                <FieldSelect
                  htmlFor="expense-party"
                  label="Vendor or supplier"
                  value={form.party_id}
                  onValueChange={(next) => setForm({ ...form, party_id: next })}
                  options={parties.map((p) => ({ value: p.id, label: p.name }))}
                  emptyOption="Not linked"
                />
              )}
            </div>

            <div className="rounded-xl border border-border bg-secondary/40 p-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[12.5px] font-medium text-foreground">Paid already</p>
                  <p className="text-[11px] text-muted-foreground">
                    {form.paid ? "Money has left the business." : "Creates a payable until you settle it."}
                  </p>
                </div>
                <Switch checked={form.paid} onCheckedChange={(v) => setForm({ ...form, paid: v })} />
              </div>
              {form.paid && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <Label className="text-[11px] text-muted-foreground">Amount paid</Label>
                    <Input
                      type="text"
                      inputMode="decimal"
                      value={form.amount_paid}
                      onChange={(e) => setForm({ ...form, amount_paid: withCommas(e.target.value) })}
                      className="mt-1.5 h-10 font-mono"
                      placeholder={form.amount || "0"}
                    />
                  </div>
                  <FieldSelect
                    htmlFor="expense-account"
                    label="Paid from"
                    value={form.account_code}
                    onValueChange={(next) => setForm({ ...form, account_code: next })}
                    options={accounts
                      .filter((a) => a.is_cash_account)
                      .map((a) => ({ value: a.code, label: `${a.code} · ${a.name}` }))}
                  />
                </div>
              )}
            </div>

            <FieldSelect
              htmlFor="expense-method"
              label="Payment method"
              value={form.payment_method}
              onValueChange={(next) => setForm({ ...form, payment_method: next })}
              options={METHODS}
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
              Record expense
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}