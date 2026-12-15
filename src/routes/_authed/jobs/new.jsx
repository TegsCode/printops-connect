import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { naira } from "@/lib/format";
import { checkEmail, checkPhone } from "@/lib/validation";
import { createJob } from "@/lib/server-fns";
import PageHeader from "@/components/PageHeader";
import JobCustomerStep from "@/components/jobs/new/JobCustomerStep";
import JobProductStep from "@/components/jobs/new/JobProductStep";
import JobScheduleStep from "@/components/jobs/new/JobScheduleStep";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/jobs/new")({
  validateSearch: (search) => ({
    clientId: typeof search.clientId === "string" ? search.clientId : undefined,
  }),
  head: () => ({ meta: [{ title: "New job — PressLedger" }] }),
  component: NewJobPage,
});

const STEPS = [
  { title: "Customer", hint: "Who the work is for" },
  { title: "Product", hint: "What we are producing" },
  { title: "Schedule", hint: "Dates, workflow, notes" },
];

const emptyClient = {
  client_id: "",
  name: "",
  business_name: "",
  client_type: "business",
  phone: "",
  email: "",
  address: "",
};

function NewJobPage() {
  const navigate = useNavigate();
  const submit = useServerFn(createJob);
  const { clientId } = Route.useSearch();

  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [client, setClient] = useState(emptyClient);
  const [productId, setProductId] = useState("");
  const [specs, setSpecs] = useState({});
  const [quantity, setQuantity] = useState("1");
  const [unitPrice, setUnitPrice] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("normal");
  const [notes, setNotes] = useState("");
  const [workflowId, setWorkflowId] = useState("");

  const { data: products = [] } = useQuery({
    queryKey: ["products"],
    queryFn: () => filterAll(base44.entities.ProductTemplate, {}, 100),
  });
  const { data: workflows = [] } = useQuery({
    queryKey: ["workflows"],
    queryFn: () => filterAll(base44.entities.WorkflowTemplate, {}, 100),
  });
  const { data: preset = [] } = useQuery({
    queryKey: ["client-preset", clientId],
    queryFn: () => filterAll(base44.entities.Client, { id: clientId }, 1),
    enabled: Boolean(clientId),
  });

  // Arriving from a client profile fills the customer in and keeps the link,
  // so nothing about that client has to be typed again.
  useEffect(() => {
    const found = preset[0];
    if (!found || client.client_id === found.id) return;
    setClient({
      client_id: found.id,
      name: found.name || "",
      business_name: found.business_name || found.name || "",
      client_type: found.client_type || "business",
      phone: found.phone || "",
      email: found.email || "",
      address: found.address || "",
    });
  }, [preset, client.client_id]);

  const selected = products.find((p) => p.id === productId);
  const workflow = workflows.find((w) => w.id === workflowId);
  const specSummary = Object.entries(specs)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join(" · ");
  const total = Number(quantity || 0) * Number(unitPrice || 0);

  const chooseProduct = (id) => {
    setProductId(id);
    setSpecs({});
    const next = products.find((p) => p.id === id);
    if (next?.default_unit_price) setUnitPrice(String(next.default_unit_price));
    if (next?.workflow_id) setWorkflowId(next.workflow_id);
  };

  const collect = (index) => {
    const found = {};
    if (index === 0) {
      if (!client.business_name && !client.name) found.name = "Enter the customer's name.";
      // A profile already on file is trusted; only typed-in details are checked.
      if (!client.client_id) {
        const emailIssue = checkEmail(client.email);
        if (emailIssue) found.email = emailIssue;
        const phoneIssue = checkPhone(client.phone);
        if (phoneIssue) found.phone = phoneIssue;
      }
    }
    if (index === 1) {
      if (!selected) found.product = "Choose the product or service being produced.";
      if (!Number(quantity) || Number(quantity) < 1) found.quantity = "Quantity must be at least 1.";
      if (!Number(unitPrice)) found.unitPrice = "Enter the unit price.";
    }
    return found;
  };

  const validate = (index) => {
    const found = collect(index);
    setErrors(found);
    return Object.keys(found).length === 0;
  };

  const next = () => {
    if (!validate(step)) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const back = () => {
    setErrors({});
    setStep((s) => Math.max(s - 1, 0));
  };

  const save = async () => {
    const customerIssues = collect(0);
    const productIssues = collect(1);
    const problems = { ...customerIssues, ...productIssues };
    setErrors(problems);
    if (Object.keys(problems).length) {
      setStep(Object.keys(customerIssues).length ? 0 : 1);
      return;
    }
    setSaving(true);
    try {
      const job = await submit({
        data: {
          client: {
            id: client.client_id || undefined,
            name: client.name || client.business_name,
            business_name: client.business_name || client.name,
            client_type: client.client_type || "business",
            phone: client.phone || undefined,
            email: client.email || undefined,
            address: client.address || undefined,
          },
          job: {
            category: selected.category || "",
            product: selected.name,
            spec_summary: specSummary,
            quantity: Number(quantity),
            unit_price: Number(unitPrice),
            due_date: dueDate || undefined,
            priority,
            notes: notes || undefined,
            workflow_id: workflowId || selected.workflow_id || undefined,
          },
        },
      });
      toast.success(`${job.job_number} created.`);
      navigate({ to: "/jobs/$jobId", params: { jobId: job.id } });
    } catch (error) {
      toast.error(error?.message || "The job could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const last = step === STEPS.length - 1;

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader title="New job" lead="Three short steps: the customer, the product, then the schedule." />

      <ol
        data-tour="job-steps"
        className="-mx-5 mt-6 flex gap-2 overflow-x-auto px-5 pb-1 [&::-webkit-scrollbar]:hidden sm:mx-0 sm:flex-wrap sm:items-center sm:px-0 sm:pb-0"
      >
        {STEPS.map((item, index) => {
          const done = index < step;
          const active = index === step;
          return (
            <li key={item.title} className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => index <= step && setStep(index)}
                disabled={index > step}
                className={cn(
                  "flex items-center gap-2 rounded-md border px-3.5 py-2 text-[12px] font-bold transition-all sm:py-1.5",
                  active && "border-primary bg-primary text-primary-foreground",
                  done && "border-ink bg-card text-foreground shadow-block-xs hover:bg-secondary",
                  !active && !done && "border-ink/30 text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex h-5 w-5 items-center justify-center rounded-full border font-mono text-[10px] font-bold",
                    active && "border-primary-foreground bg-primary-foreground text-primary",
                    done && "border-ink bg-foreground text-background",
                    !active && !done && "border-ink/40 text-muted-foreground",
                  )}
                >
                  {done ? <Check className="h-3 w-3" /> : index + 1}
                </span>
                {item.title}
              </button>
              {index < STEPS.length - 1 && <span className="hidden h-1 w-7 rounded-md bg-ink/25 sm:block" />}
            </li>
          );
        })}
      </ol>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <section data-tour="job-step" className="card-block p-5">
            {step === 0 && <JobCustomerStep client={client} onChange={setClient} errors={errors} />}
            {step === 1 && (
              <JobProductStep
                products={products}
                productId={productId}
                onProduct={chooseProduct}
                selected={selected}
                specs={specs}
                setSpecs={setSpecs}
                quantity={quantity}
                setQuantity={setQuantity}
                unitPrice={unitPrice}
                setUnitPrice={setUnitPrice}
                errors={errors}
              />
            )}
            {step === 2 && (
              <JobScheduleStep
                dueDate={dueDate}
                setDueDate={setDueDate}
                priority={priority}
                setPriority={setPriority}
                workflowId={workflowId}
                setWorkflowId={setWorkflowId}
                workflows={workflows}
                notes={notes}
                setNotes={setNotes}
              />
            )}
          </section>

          {/* On a phone the next step stays right under the thumb. */}
          <div className="sticky bottom-[68px] z-20 -mx-5 mt-4 flex items-center gap-2 border-t border-ink bg-background/95 px-5 py-3 backdrop-blur sm:static sm:mx-0 sm:justify-between sm:border-0 sm:bg-transparent sm:px-0 sm:py-0 sm:backdrop-blur-none">
            <Button
              variant="ghost"
              onClick={back}
              disabled={step === 0 || saving}
              className="h-11 shrink-0 px-3 text-[12.5px] sm:h-9"
            >
              <ArrowLeft className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Back</span>
            </Button>
            <p className="hidden flex-1 text-[11px] text-muted-foreground sm:block">
              Step {step + 1} of {STEPS.length} · {STEPS[step].hint}
            </p>
            {last ? (
              <Button
                onClick={save}
                disabled={saving}
                className="h-11 flex-1 bg-accent px-6 text-accent-foreground hover:bg-accent/90 sm:flex-none"
              >
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save job
              </Button>
            ) : (
              <Button
                onClick={next}
                className="h-11 flex-1 bg-foreground px-6 text-background hover:bg-foreground/90 sm:flex-none"
              >
                Continue
                <ArrowRight className="ml-2 h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>

        <aside data-tour="job-summary" className="space-y-4 lg:sticky lg:top-6 lg:self-start">
          <section className="card-panel p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-panel-foreground/50">Job value</p>
            <p className="mt-2 font-heading text-[clamp(15px,4.8vw,26px)] font-semibold leading-none tabular-nums">{naira(total)}</p>
            <p className="mt-2 text-[11.5px] text-panel-foreground/60">
              {Number(quantity || 0).toLocaleString("en-NG")} × {naira(unitPrice)}
            </p>
            {(client.business_name || client.name) && (
              <p className="mt-4 border-t border-panel-foreground/15 pt-3 text-[11.5px] font-bold text-panel-foreground/80">
                {client.business_name || client.name}
              </p>
            )}
            {selected && <p className="mt-1 text-[11.5px] text-panel-foreground/80">{selected.name}</p>}
            {specSummary && <p className="mt-1 text-[11.5px] text-panel-foreground/60">{specSummary}</p>}
          </section>

          <section className="card-block p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Workflow</p>
            <ol className="mt-3 space-y-2">
              {(workflow?.stages?.length ? workflow.stages : []).map((s, i) => (
                <li key={`${s.name}-${i}`} className="flex items-center gap-2.5 text-[12px] text-foreground">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full border border-border font-mono text-[9.5px] text-muted-foreground">
                    {i + 1}
                  </span>
                  {s.name}
                </li>
              ))}
              {!workflow?.stages?.length && (
                <li className="text-[12px] text-muted-foreground">
                  The product's default stages are applied when you save.
                </li>
              )}
            </ol>
          </section>

          <p className="text-center text-[11px] text-muted-foreground">
            Saving posts the invoice to receivables automatically.
          </p>
        </aside>
      </div>
    </div>
  );
}