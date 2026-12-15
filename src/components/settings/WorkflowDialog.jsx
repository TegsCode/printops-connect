import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import FieldSelect from "@/components/ui/field-select";

const blank = { name: "", product: "", stages: "" };

export default function WorkflowDialog({ open, onOpenChange, workflow, products, onSaved }) {
  const [form, setForm] = useState(blank);
  const [vendorOff, setVendorOff] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setVendorOff(
      workflow
        ? (workflow.stages || []).filter((stage) => stage.vendor_allowed === false).map((stage) => stage.name)
        : [],
    );
    setForm(
      workflow
        ? {
            name: workflow.name || "",
            product: workflow.product || "",
            stages: (workflow.stages || [])
              .map((stage) => stage.name)
              .filter(Boolean)
              .join(", "),
          }
        : blank,
    );
  }, [open, workflow]);

  const stageNames = form.stages
    .split(",")
    .map((stage) => stage.trim())
    .filter(Boolean);

  const toggleVendor = (name, allowed) =>
    setVendorOff((current) =>
      allowed ? current.filter((entry) => entry !== name) : Array.from(new Set([...current, name])),
    );

  const save = async () => {
    const stages = stageNames.map((name) => {
      const existing = (workflow?.stages || []).find((stage) => stage.name === name) || {};
      return { ...existing, name, vendor_allowed: !vendorOff.includes(name) };
    });

    if (!form.name.trim()) {
      toast.error("Give the workflow a name.");
      return;
    }
    if (stages.length === 0) {
      toast.error("List at least one stage, separated by commas.");
      return;
    }

    setSaving(true);
    try {
      const payload = { name: form.name.trim(), product: form.product.trim(), stages };
      if (workflow?.id) {
        await base44.entities.WorkflowTemplate.update(workflow.id, payload);
      } else {
        await base44.entities.WorkflowTemplate.create(payload);
      }
      toast.success(workflow?.id ? "Workflow updated." : "Workflow saved.");
      onSaved?.();
      onOpenChange(false);
    } catch (error) {
      toast.error(error?.message || "That workflow could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-[20px]">
            {workflow?.id ? "Edit workflow" : "New workflow"}
          </DialogTitle>
          <DialogDescription className="text-[12px]">
            Stages run in the order listed. New jobs for this product pick the workflow up automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <Label htmlFor="workflow-name" className="text-[11.5px] text-muted-foreground">
              Name
            </Label>
            <Input
              id="workflow-name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              className="mt-1.5 h-9"
            />
          </div>

          <FieldSelect
            htmlFor="workflow-product"
            label="Product"
            value={form.product}
            onValueChange={(next) => setForm({ ...form, product: next })}
            size="md"
            emptyOption="Any product"
            options={products.map((product) => ({ value: product.name, label: product.name }))}
          />

          <div>
            <Label htmlFor="workflow-stages" className="text-[11.5px] text-muted-foreground">
              Stages
            </Label>
            <Input
              id="workflow-stages"
              value={form.stages}
              onChange={(event) => setForm({ ...form, stages: event.target.value })}
              placeholder="Design, Print, Cut, Finish"
              className="mt-1.5 h-9"
            />
            <p className="mt-1.5 text-[10.5px] text-muted-foreground">Separate each stage with a comma.</p>
          </div>

          {stageNames.length > 0 && (
            <div>
              <p className="label-eyebrow">Vendor linking</p>
              <p className="mt-1 text-[10.5px] text-muted-foreground">
                Ticked stages can take a vendor on a workflow expense. Untick the ones done in-house.
              </p>
              <div className="mt-2 space-y-1.5">
                {stageNames.map((name) => (
                  <div
                    key={name}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-secondary/40 px-2.5 py-1.5"
                  >
                    <Label htmlFor={`vendor-${name}`} className="text-[12px] font-normal text-foreground">
                      {name}
                    </Label>
                    <Checkbox
                      id={`vendor-${name}`}
                      checked={!vendorOff.includes(name)}
                      onCheckedChange={(checked) => toggleVendor(name, Boolean(checked))}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            {workflow?.id ? "Save changes" : "Add workflow"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}