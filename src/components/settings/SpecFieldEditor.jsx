import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import FieldSelect from "@/components/ui/field-select";

export default function SpecFieldEditor({ fields, onChange }) {
  const update = (index, patch) =>
    onChange(fields.map((field, i) => (i === index ? { ...field, ...patch } : field)));

  return (
    <div className="space-y-2">
      {fields.map((field, index) => (
        <div key={index} className="rounded-lg border border-border/70 p-2">
          <div className="flex items-center gap-1.5">
            <Input
              value={field.label}
              onChange={(event) => update(index, { label: event.target.value })}
              placeholder="Field label, e.g. Size"
              className="h-8 flex-1"
            />
            <FieldSelect
              value={field.type}
              onValueChange={(next) => update(index, { type: next })}
              size="sm"
              className="w-[108px] shrink-0"
              options={[
                { value: "text", label: "Text" },
                { value: "select", label: "Choice list" },
              ]}
            />
            <button
              type="button"
              onClick={() => onChange(fields.filter((_, i) => i !== index))}
              aria-label="Remove field"
              className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
          {field.type === "select" && (
            <Input
              value={field.options}
              onChange={(event) => update(index, { options: event.target.value })}
              placeholder="Choices, comma separated: A4, A5, A6"
              className="mt-2 h-8"
            />
          )}
        </div>
      ))}

      {fields.length === 0 && (
        <p className="text-[11px] text-muted-foreground">
          No spec fields yet. Add the details the shop captures for this product.
        </p>
      )}

      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => onChange([...fields, { label: "", type: "text", options: "" }])}
      >
        <Plus className="mr-1 h-3.5 w-3.5" />
        Add spec field
      </Button>
    </div>
  );
}