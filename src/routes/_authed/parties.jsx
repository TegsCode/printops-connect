import { createFileRoute } from "@tanstack/react-router";
import { requireGrant } from "@/lib/permissions";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { naira } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import FieldSelect from "@/components/ui/field-select";
import { checkPhone } from "@/lib/validation";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/parties")({
  ...requireGrant("vendors"),
  head: () => ({ meta: [{ title: "Vendors & suppliers — PressLedger" }] }),
  component: PartiesPage,
});

const TYPE_LABEL = { vendor: "Vendor", supplier: "Supplier", both: "Vendor & supplier" };

function PartiesPage() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("all");
  const [form, setForm] = useState({
    name: "",
    party_type: "vendor",
    contact_person: "",
    phone: "",
    services: "",
  });

  const { data: parties = [], isLoading } = useQuery({
    queryKey: ["parties"],
    queryFn: () => filterAll(base44.entities.Party, {}, 200),
  });

  const visible = parties.filter((p) => tab === "all" || p.party_type === tab || p.party_type === "both");
  const owed = parties.reduce((s, p) => s + Number(p.outstanding || 0), 0);

  const save = async () => {
    if (!form.name.trim()) {
      toast.error("A name is needed.");
      return;
    }
    const phoneIssue = checkPhone(form.phone);
    if (phoneIssue) {
      toast.error(phoneIssue);
      return;
    }
    setSaving(true);
    try {
      await base44.entities.Party.create({
        name: form.name.trim(),
        party_type: form.party_type,
        contact_person: form.contact_person,
        phone: form.phone,
        services: form.services
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      toast.success("Added to the register.");
      await queryClient.invalidateQueries();
      setOpen(false);
      setForm({ name: "", party_type: "vendor", contact_person: "", phone: "", services: "" });
    } catch (error) {
      toast.error(error?.message || "That could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        title="Vendors & suppliers"
        lead="Outsourcing partners and material suppliers, with what has been billed and what is still owed."
        action={
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-primary bg-primary px-3.5 py-2 text-[12.5px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <Plus className="h-4 w-4" /> Add vendor or supplier
          </button>
        }
      />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5">
          {[
            { key: "all", label: "Everyone" },
            { key: "vendor", label: "Vendors" },
            { key: "supplier", label: "Suppliers" },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "rounded-md border px-3.5 py-1.5 text-[11.5px] font-bold transition-all",
                tab === t.key
                  ? "border-ink bg-foreground text-background shadow-block-xs"
                  : "border-ink/30 bg-card text-muted-foreground hover:border-ink hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        <p className="text-[11.5px] text-muted-foreground">
          Owed to them <span className="font-mono text-accent">{naira(owed)}</span>
        </p>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {isLoading && <p className="text-[13px] text-muted-foreground">Loading…</p>}
        {!isLoading && visible.length === 0 && (
          <div className="col-span-full rounded-block border border-dashed border-ink/40 bg-card/50 py-14 text-center">
            <p className="text-[13px] text-muted-foreground">Nobody on the register yet.</p>
          </div>
        )}
        {visible.map((p) => (
          <article key={p.id} className="card-block press-block p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[13.5px] font-semibold text-foreground">{p.name}</p>
                <p className="truncate text-[11.5px] text-muted-foreground">
                  {p.contact_person || p.phone || "No contact"}
                </p>
              </div>
              <span className="shrink-0 rounded-md border border-ink bg-secondary px-2 py-[1px] text-[9px] font-semibold uppercase tracking-wide text-foreground">
                {TYPE_LABEL[p.party_type] || "Vendor"}
              </span>
            </div>
            {(p.services || []).length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {p.services.slice(0, 4).map((s) => (
                  <span key={s} className="rounded-md border border-ink/25 bg-secondary px-2 py-[1px] text-[9.5px] font-medium text-muted-foreground">
                    {s}
                  </span>
                ))}
              </div>
            )}
            <dl className="mt-3 grid grid-cols-3 gap-1 border-t border-ink/15 pt-3 text-center">
              <div>
                <dt className="text-[9px] uppercase tracking-[0.1em] text-muted-foreground">Billed</dt>
                <dd className="font-mono text-[11.5px]">{naira(p.total_billed)}</dd>
              </div>
              <div>
                <dt className="text-[9px] uppercase tracking-[0.1em] text-muted-foreground">Paid</dt>
                <dd className="font-mono text-[11.5px]">{naira(p.total_paid)}</dd>
              </div>
              <div>
                <dt className="text-[9px] uppercase tracking-[0.1em] text-muted-foreground">Owed</dt>
                <dd className={cn("font-mono text-[11.5px]", Number(p.outstanding) ? "text-accent" : "text-foreground")}>
                  {naira(p.outstanding)}
                </dd>
              </div>
            </dl>
          </article>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Add a vendor or supplier</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-[11.5px] text-muted-foreground">Name</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="mt-1.5 h-10"
                placeholder="Business name"
              />
            </div>
            <div>
              <Label className="text-[11.5px] text-muted-foreground">Type</Label>
              <FieldSelect
                className="mt-1.5"
                value={form.party_type}
                onValueChange={(next) => setForm({ ...form, party_type: next })}
                options={[
                  { value: "vendor", label: "Vendor (production service)" },
                  { value: "supplier", label: "Supplier (materials)" },
                  { value: "both", label: "Both" },
                ]}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-[11.5px] text-muted-foreground">Contact person</Label>
                <Input
                  value={form.contact_person}
                  onChange={(e) => setForm({ ...form, contact_person: e.target.value })}
                  className="mt-1.5 h-10"
                />
              </div>
              <div>
                <Label className="text-[11.5px] text-muted-foreground">Phone</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="mt-1.5 h-10"
                />
              </div>
            </div>
            <div>
              <Label className="text-[11.5px] text-muted-foreground">Services or materials</Label>
              <Input
                value={form.services}
                onChange={(e) => setForm({ ...form, services: e.target.value })}
                className="mt-1.5 h-10"
                placeholder="Lamination, cutting, 80gsm bond"
              />
            </div>
          </div>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}