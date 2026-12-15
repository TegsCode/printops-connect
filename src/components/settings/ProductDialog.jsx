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
import SpecFieldEditor from "@/components/settings/SpecFieldEditor";

const blank = { name: "", category: "", price: "", spec_fields: [] };

const toEditorField = (field) => ({
  label: field.label || "",
  type: field.type === "select" ? "select" : "text",
  options: (field.options || []).join(", "),
});

export default function ProductDialog({ open, onOpenChange, product, onSaved }) {
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      product
        ? {
            name: product.name || "",
            category: product.category || "",
            price: product.default_unit_price ? String(product.default_unit_price) : "",
            spec_fields: (product.spec_fields || []).map(toEditorField),
          }
        : blank,
    );
  }, [open, product]);

  const save = async () => {
    if (!form.name.trim()) {
      toast.error("Give the product a name.");
      return;
    }
    const cleaned = String(form.price ?? "").replace(/[^0-9.]/g, "");
    const price = cleaned ? Number(cleaned) : 0;
    if (!Number.isFinite(price)) {
      toast.error("Unit price must be a number, like 2500.");
      return;
    }
    const spec_fields = form.spec_fields
      .filter((field) => field.label.trim())
      .map((field) => ({
        label: field.label.trim(),
        type: field.type,
        ...(field.type === "select"
          ? { options: field.options.split(",").map((o) => o.trim()).filter(Boolean) }
          : {}),
      }));

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category.trim(),
        default_unit_price: price,
        spec_fields,
      };
      if (product?.id) {
        await base44.entities.ProductTemplate.update(product.id, payload);
      } else {
        await base44.entities.ProductTemplate.create(payload);
      }
      toast.success(product?.id ? "Product updated." : "Product added to the catalogue.");
      onSaved?.();
      onOpenChange(false);
    } catch (error) {
      toast.error(error?.message || "That product could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-[20px]">
            {product?.id ? "Edit product" : "New product"}
          </DialogTitle>
          <DialogDescription className="text-[12px]">
            The price fills in on a new job, and these spec fields become the details captured for it.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <Label htmlFor="product-name" className="text-[11.5px] text-muted-foreground">
              Name
            </Label>
            <Input
              id="product-name"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              className="mt-1.5 h-9"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="product-category" className="text-[11.5px] text-muted-foreground">
                Category
              </Label>
              <Input
                id="product-category"
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
                className="mt-1.5 h-9"
              />
            </div>
            <div>
              <Label htmlFor="product-price" className="text-[11.5px] text-muted-foreground">
                Unit price
              </Label>
              <Input
                id="product-price"
                value={form.price}
                onChange={(event) => setForm({ ...form, price: event.target.value })}
                className="mt-1.5 h-9 font-mono"
                placeholder="0"
              />
            </div>
          </div>

          <div>
            <p className="text-[11.5px] text-muted-foreground">Spec fields</p>
            <div className="mt-1.5">
              <SpecFieldEditor
                fields={form.spec_fields}
                onChange={(spec_fields) => setForm({ ...form, spec_fields })}
              />
            </div>
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            {product?.id ? "Save changes" : "Add product"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}