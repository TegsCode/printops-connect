import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { withCommas, parseAmount } from "@/lib/format";
import { rankMatches } from "@/lib/clientGraph";
import { listCrmConfig, saveLead } from "@/lib/lead-fns";
import { listTeamDirectory } from "@/lib/team-fns";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import FieldSelect from "@/components/ui/field-select";

const CATEGORY = [
  { value: "business", label: "Business" },
  { value: "individual", label: "Individual" },
];

const STATUS = [
  { value: "new", label: "New" },
  { value: "working", label: "Working" },
  { value: "qualified", label: "Qualified" },
  { value: "converted", label: "Converted" },
  { value: "lost", label: "Lost" },
  { value: "dormant", label: "Dormant" },
];

const PRIORITY = [
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

const splitList = (value) =>
  String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 12);

const blank = (lead, user) => ({
  business_name: lead?.business_name || "",
  name: lead?.name || "",
  phone: lead?.phone || "",
  alt_phone: lead?.alt_phone || "",
  email: lead?.email || "",
  address: lead?.address || "",
  city: lead?.city || "",
  shop_location: lead?.shop_location || "",
  business_category: lead?.business_category || "business",
  industry: lead?.industry || "",
  products: (lead?.products || []).join(", "),
  source_id: lead?.source_id || "",
  owner_email: lead?.owner_email || user?.email || "",
  assigned_marketer: lead?.assigned_marketer || "",
  status: lead?.status || "new",
  priority: lead?.priority || "normal",
  estimated_value: lead?.estimated_value ? withCommas(lead.estimated_value) : "",
  estimated_quantity: lead?.estimated_quantity ? String(lead.estimated_quantity) : "",
  budget_known: Boolean(lead?.budget_known),
  decision_maker: lead?.decision_maker || "",
  timeline: lead?.timeline || "",
  quotation_given: Boolean(lead?.quotation_given),
  next_action: lead?.next_action || "",
  next_action_date: lead?.next_action_date || "",
  re_engage_on: lead?.re_engage_on || "",
  lost_reason: lead?.lost_reason || "",
  notes: lead?.notes || "",
  tags: (lead?.tags || []).join(", "),
});

function Section({ title, hint, children }) {
  return (
    <section className="border-t border-ink pt-4 first:border-t-0 first:pt-0">
      <h2 className="text-[11px] font-bold uppercase tracking-[0.1em] text-foreground/70">{title}</h2>
      {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
      <div className="mt-3 grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

export default function LeadForm({ lead, onSaved, onCancel }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const save = useServerFn(saveLead);
  const [form, setForm] = useState(() => blank(lead, user));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setForm(blank(lead, user));
    setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead?.id]);

  const { data: config = { pipelines: [], sources: [] } } = useQuery({
    queryKey: ["crm-config"],
    queryFn: () => listCrmConfig(),
  });
  const { data: team = [] } = useQuery({
    queryKey: ["team-directory"],
    queryFn: () => listTeamDirectory(),
  });
  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: () => filterAll(base44.entities.Client, {}, 400),
  });
  const { data: leads = [] } = useQuery({
    queryKey: ["leads"],
    queryFn: () => filterAll(base44.entities.Lead, {}, 500),
  });

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const sourceOptions = useMemo(
    () =>
      (config.sources || [])
        .filter((source) => source.active !== false || source.id === lead?.source_id)
        .map((source) => ({
          value: source.id,
          label: source.campaign ? `${source.name} · ${source.campaign}` : source.name,
        })),
    [config.sources, lead?.source_id],
  );
  const teamOptions = useMemo(
    () => team.map((member) => ({ value: member.email, label: member.full_name || member.email })),
    [team],
  );

  const matches = useMemo(() => {
    const probe = {
      name: form.business_name || form.name,
      business_name: form.business_name,
      phone: form.phone,
      email: form.email,
      address: form.address,
    };
    if (!probe.name && !probe.phone) return { clients: [], leads: [] };
    return {
      clients: rankMatches(probe, clients, 3),
      leads: rankMatches(
        probe,
        leads.filter((item) => item.id !== lead?.id),
        3,
      ),
    };
  }, [form.business_name, form.name, form.phone, form.email, form.address, clients, leads, lead?.id]);

  const submit = async (event) => {
    event.preventDefault();
    if (!form.business_name.trim() && !form.name.trim()) {
      setError("Add a business name or a contact person.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const saved = await save({
        data: {
          id: lead?.id,
          business_name: form.business_name.trim(),
          name: form.name.trim(),
          phone: form.phone.trim(),
          alt_phone: form.alt_phone.trim(),
          email: form.email.trim(),
          address: form.address.trim(),
          city: form.city.trim(),
          shop_location: form.shop_location.trim(),
          business_category: form.business_category,
          industry: form.industry.trim(),
          products: splitList(form.products),
          source_id: form.source_id,
          owner_email: form.owner_email,
          assigned_marketer: form.assigned_marketer.trim(),
          status: form.status,
          priority: form.priority,
          estimated_value: parseAmount(form.estimated_value),
          estimated_quantity: Number(String(form.estimated_quantity).replace(/[^\d]/g, "")) || 0,
          budget_known: form.budget_known,
          decision_maker: form.decision_maker.trim(),
          timeline: form.timeline.trim(),
          quotation_given: form.quotation_given,
          next_action: form.next_action.trim(),
          next_action_date: form.next_action_date,
          re_engage_on: form.re_engage_on,
          lost_reason: form.status === "lost" ? form.lost_reason.trim() : "",
          notes: form.notes.trim(),
          tags: splitList(form.tags),
        },
      });
      toast.success(lead ? "Lead updated." : "Lead added.");
      await queryClient.invalidateQueries();
      onSaved?.(saved);
    } catch (err) {
      setError(err?.message || "That did not go through.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      {(matches.clients.length > 0 || matches.leads.length > 0) && (
        <div className="rounded-md border border-warning/30 bg-warning/5 p-3">
          <p className="text-[11.5px] font-semibold text-warning">This may already be on file</p>
          <div className="mt-1.5 space-y-1 text-[11.5px]">
            {matches.clients.map(({ client }) => (
              <p key={client.id}>
                Client:{" "}
                <Link
                  to="/clients/$clientId"
                  params={{ clientId: client.id }}
                  className="font-medium text-foreground underline underline-offset-2"
                >
                  {client.business_name || client.name}
                </Link>
              </p>
            ))}
            {matches.leads.map(({ client: match }) => (
              <p key={match.id}>
                Lead:{" "}
                <Link
                  to="/leads/$leadId"
                  params={{ leadId: match.id }}
                  className="font-medium text-foreground underline underline-offset-2"
                >
                  {match.business_name || match.name}
                </Link>
              </p>
            ))}
          </div>
          <p className="mt-1.5 text-[10.5px] text-muted-foreground">
            Carry on if it is a different person or a new enquiry.
          </p>
        </div>
      )}

      <Section title="Who they are" hint="A business name or a contact person is enough to start.">
        <div>
          <Label htmlFor="lead-business" className="text-[11.5px] text-muted-foreground">
            Business name
          </Label>
          <Input
            id="lead-business"
            value={form.business_name}
            onChange={(event) => set("business_name", event.target.value)}
            placeholder="Golden Gate Pharmacy"
            className="mt-1.5"
            autoFocus
          />
        </div>
        <div>
          <Label htmlFor="lead-contact" className="text-[11.5px] text-muted-foreground">
            Contact person
          </Label>
          <Input
            id="lead-contact"
            value={form.name}
            onChange={(event) => set("name", event.target.value)}
            placeholder="Ngozi Obi"
            className="mt-1.5"
          />
        </div>
        <div>
          <Label htmlFor="lead-phone" className="text-[11.5px] text-muted-foreground">
            Phone
          </Label>
          <Input
            id="lead-phone"
            value={form.phone}
            onChange={(event) => set("phone", event.target.value)}
            placeholder="0803 000 0000"
            inputMode="tel"
            className="mt-1.5"
          />
        </div>
        <div>
          <Label htmlFor="lead-alt" className="text-[11.5px] text-muted-foreground">
            Other phone
          </Label>
          <Input
            id="lead-alt"
            value={form.alt_phone}
            onChange={(event) => set("alt_phone", event.target.value)}
            placeholder="Optional"
            inputMode="tel"
            className="mt-1.5"
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="lead-email" className="text-[11.5px] text-muted-foreground">
            Email
          </Label>
          <Input
            id="lead-email"
            type="email"
            value={form.email}
            onChange={(event) => set("email", event.target.value)}
            placeholder="Optional"
            className="mt-1.5"
          />
        </div>
      </Section>

      <Section title="Where to find them">
        <div className="sm:col-span-2">
          <Label htmlFor="lead-address" className="text-[11.5px] text-muted-foreground">
            Address
          </Label>
          <Input
            id="lead-address"
            value={form.address}
            onChange={(event) => set("address", event.target.value)}
            placeholder="Street, building or shop"
            className="mt-1.5"
          />
        </div>
        <div>
          <Label htmlFor="lead-city" className="text-[11.5px] text-muted-foreground">
            City or area
          </Label>
          <Input
            id="lead-city"
            value={form.city}
            onChange={(event) => set("city", event.target.value)}
            className="mt-1.5"
          />
        </div>
        <div>
          <Label htmlFor="lead-shop" className="text-[11.5px] text-muted-foreground">
            Market or landmark
          </Label>
          <Input
            id="lead-shop"
            value={form.shop_location}
            onChange={(event) => set("shop_location", event.target.value)}
            placeholder="For field visits"
            className="mt-1.5"
          />
        </div>
      </Section>

      <Section title="What they are">
        <FieldSelect
          label="Category"
          value={form.business_category}
          onValueChange={(value) => set("business_category", value)}
          options={CATEGORY}
        />
        <div>
          <Label htmlFor="lead-industry" className="text-[11.5px] text-muted-foreground">
            Industry or sector
          </Label>
          <Input
            id="lead-industry"
            value={form.industry}
            onChange={(event) => set("industry", event.target.value)}
            placeholder="Pharmacy, school, restaurant…"
            className="mt-1.5"
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="lead-products" className="text-[11.5px] text-muted-foreground">
            Products they buy or asked about
          </Label>
          <Input
            id="lead-products"
            value={form.products}
            onChange={(event) => set("products", event.target.value)}
            placeholder="Flyers, banners, packaging boxes"
            className="mt-1.5"
          />
          <p className="mt-1 text-[10.5px] text-muted-foreground">Separate each product with a comma.</p>
        </div>
      </Section>

      <Section title="Where they came from">
        <FieldSelect
          label="Source or campaign"
          value={form.source_id}
          onValueChange={(value) => set("source_id", value)}
          options={sourceOptions}
          emptyOption="No source yet"
        />
        <FieldSelect
          label="Owner"
          value={form.owner_email}
          onValueChange={(value) => set("owner_email", value)}
          options={teamOptions}
          emptyOption="Unassigned"
        />
        <div>
          <Label htmlFor="lead-marketer" className="text-[11.5px] text-muted-foreground">
            Field marketer who brought them in
          </Label>
          <Input
            id="lead-marketer"
            value={form.assigned_marketer}
            onChange={(event) => set("assigned_marketer", event.target.value)}
            placeholder="Optional"
            className="mt-1.5"
          />
        </div>
      </Section>

      <Section title="What it is worth">
        <div>
          <Label htmlFor="lead-value" className="text-[11.5px] text-muted-foreground">
            Estimated value (₦)
          </Label>
          <Input
            id="lead-value"
            value={form.estimated_value}
            onChange={(event) => set("estimated_value", withCommas(event.target.value))}
            inputMode="numeric"
            placeholder="0"
            className="mt-1.5 font-mono"
          />
        </div>
        <div>
          <Label htmlFor="lead-qty" className="text-[11.5px] text-muted-foreground">
            Estimated quantity
          </Label>
          <Input
            id="lead-qty"
            value={form.estimated_quantity}
            onChange={(event) => set("estimated_quantity", event.target.value.replace(/[^\d]/g, ""))}
            inputMode="numeric"
            placeholder="0"
            className="mt-1.5 font-mono"
          />
        </div>
        <div>
          <Label htmlFor="lead-decider" className="text-[11.5px] text-muted-foreground">
            Who decides
          </Label>
          <Input
            id="lead-decider"
            value={form.decision_maker}
            onChange={(event) => set("decision_maker", event.target.value)}
            placeholder="Owner, manager, procurement"
            className="mt-1.5"
          />
        </div>
        <div>
          <Label htmlFor="lead-timeline" className="text-[11.5px] text-muted-foreground">
            When they expect to buy
          </Label>
          <Input
            id="lead-timeline"
            value={form.timeline}
            onChange={(event) => set("timeline", event.target.value)}
            placeholder="Before December, next month…"
            className="mt-1.5"
          />
        </div>
        <label className="flex items-center gap-2.5 rounded-md border border-ink px-3 py-2.5 text-[12.5px]">
          <Checkbox
            checked={form.budget_known}
            onCheckedChange={(value) => set("budget_known", Boolean(value))}
          />
          Budget is known
        </label>
        <label className="flex items-center gap-2.5 rounded-md border border-ink px-3 py-2.5 text-[12.5px]">
          <Checkbox
            checked={form.quotation_given}
            onCheckedChange={(value) => set("quotation_given", Boolean(value))}
          />
          Quotation already given
        </label>
      </Section>

      <Section title="What happens next">
        <FieldSelect
          label="Status"
          value={form.status}
          onValueChange={(value) => set("status", value)}
          options={STATUS}
        />
        <FieldSelect
          label="Priority"
          value={form.priority}
          onValueChange={(value) => set("priority", value)}
          options={PRIORITY}
        />
        <div className="sm:col-span-2">
          <Label htmlFor="lead-next" className="text-[11.5px] text-muted-foreground">
            Next action
          </Label>
          <Input
            id="lead-next"
            value={form.next_action}
            onChange={(event) => set("next_action", event.target.value)}
            placeholder="Call back with sample prices"
            className="mt-1.5"
          />
        </div>
        <div>
          <Label htmlFor="lead-next-date" className="text-[11.5px] text-muted-foreground">
            Next action date
          </Label>
          <Input
            id="lead-next-date"
            type="date"
            value={form.next_action_date}
            onChange={(event) => set("next_action_date", event.target.value)}
            className="mt-1.5"
          />
        </div>
        <div>
          <Label htmlFor="lead-reengage" className="text-[11.5px] text-muted-foreground">
            Revisit on
          </Label>
          <Input
            id="lead-reengage"
            type="date"
            value={form.re_engage_on}
            onChange={(event) => set("re_engage_on", event.target.value)}
            className="mt-1.5"
          />
        </div>
        {form.status === "lost" && (
          <div className="sm:col-span-2">
            <Label htmlFor="lead-lost" className="text-[11.5px] text-muted-foreground">
              Why it was lost
            </Label>
            <Input
              id="lead-lost"
              value={form.lost_reason}
              onChange={(event) => set("lost_reason", event.target.value)}
              placeholder="Price, went elsewhere, no budget…"
              className="mt-1.5"
            />
          </div>
        )}
      </Section>

      <Section title="Notes and tags">
        <div className="sm:col-span-2">
          <Label htmlFor="lead-notes" className="text-[11.5px] text-muted-foreground">
            Notes
          </Label>
          <Textarea
            id="lead-notes"
            value={form.notes}
            onChange={(event) => set("notes", event.target.value)}
            placeholder="Anything worth remembering"
            className="mt-1.5 min-h-[80px] text-[12.5px]"
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="lead-tags" className="text-[11.5px] text-muted-foreground">
            Tags
          </Label>
          <Input
            id="lead-tags"
            value={form.tags}
            onChange={(event) => set("tags", event.target.value)}
            placeholder="packaging, alaba, repeat"
            className="mt-1.5"
          />
          <p className="mt-1 text-[10.5px] text-muted-foreground">Separate each tag with a comma.</p>
        </div>
      </Section>

      {error && <p className="text-[11.5px] text-destructive">{error}</p>}

      <div className="flex flex-col-reverse gap-2 border-t border-ink pt-4 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} className="w-full sm:w-auto">
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={saving} className="w-full sm:w-auto">
          {saving && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
          {lead ? "Save lead" : "Add lead"}
        </Button>
      </div>
    </form>
  );
}