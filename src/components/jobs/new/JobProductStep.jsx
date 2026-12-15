import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import FieldSelect from "@/components/ui/field-select";
import { withCommas } from "@/lib/format";

export default function JobProductStep({
  products,
  productId,
  onProduct,
  selected,
  specs,
  setSpecs,
  quantity,
  setQuantity,
  unitPrice,
  setUnitPrice,
  errors,
}) {
  const changeQuantity = (raw) => setQuantity(raw.replace(/[^\d]/g, ""));
  const settleQuantity = () => setQuantity(String(Math.max(1, Number(quantity) || 1)));
  const changePrice = (raw) => setUnitPrice(raw.replace(/[^\d.]/g, ""));

  return (
    <div>
      <h2 className="font-display text-[20px] leading-tight text-foreground">What are we producing</h2>
      <p className="mb-4 text-[11.5px] text-muted-foreground">
        Pick the product or service, then fill in its details.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <FieldSelect
          className="sm:col-span-2"
          htmlFor="product"
          label="Product"
          value={productId}
          onValueChange={onProduct}
          placeholder="Choose a product…"
          error={errors.product}
          options={products.map((p) => ({
            value: p.id,
            label: p.category ? `${p.name} · ${p.category}` : p.name,
          }))}
        />

        {(selected?.spec_fields || []).map((field) => (
          <div key={field.label}>
            {field.type === "select" ? (
              <FieldSelect
                label={field.label}
                value={specs[field.label] || ""}
                onValueChange={(next) => setSpecs({ ...specs, [field.label]: next })}
                placeholder="Select…"
                options={(field.options || []).map((o) => ({ value: o, label: o }))}
              />
            ) : (
              <>
                <Label className="text-[11.5px] text-muted-foreground">{field.label}</Label>
                <Input
                  value={specs[field.label] || ""}
                  onChange={(e) => setSpecs({ ...specs, [field.label]: e.target.value })}
                  className="mt-1.5 h-10"
                  placeholder={field.label}
                />
              </>
            )}
          </div>
        ))}

        <div>
          <Label htmlFor="qty" className="text-[11.5px] text-muted-foreground">
            Quantity
          </Label>
          <Input
            id="qty"
            type="text"
            inputMode="numeric"
            value={withCommas(quantity)}
            onChange={(e) => changeQuantity(e.target.value)}
            onBlur={settleQuantity}
            className="mt-1.5 h-10 font-mono"
          />
          {errors.quantity ? (
            <p className="mt-1 text-[11px] text-destructive">{errors.quantity}</p>
          ) : (
            <p className="mt-1 text-[11px] text-muted-foreground">At least 1.</p>
          )}
        </div>

        <div>
          <Label htmlFor="price" className="text-[11.5px] text-muted-foreground">
            Unit price
          </Label>
          <Input
            id="price"
            type="text"
            inputMode="decimal"
            value={withCommas(unitPrice)}
            onChange={(e) => changePrice(e.target.value)}
            className="mt-1.5 h-10 font-mono"
            placeholder="0"
          />
          {errors.unitPrice ? <p className="mt-1 text-[11px] text-destructive">{errors.unitPrice}</p> : null}
        </div>
      </div>
    </div>
  );
}