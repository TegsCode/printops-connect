import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: "h-8 rounded-md px-2 text-[11.5px]",
  md: "h-9 rounded-md px-2.5 text-[12.5px]",
  lg: "h-10 rounded-md px-3 text-[13px]",
};

/**
 * The app's own dropdown: a labelled trigger styled like the text inputs,
 * so forms never fall back to the browser's native select menu.
 */
export default function FieldSelect({
  label,
  htmlFor,
  value,
  onValueChange,
  placeholder = "Select…",
  options = [],
  className,
  error,
  hint,
  disabled,
  emptyOption,
  size = "lg",
}) {
  const items = emptyOption ? [{ value: "__empty__", label: emptyOption }, ...options] : options;
  const current = value || (emptyOption ? "__empty__" : "");
  return (
    <div className={className}>
      {label && (
        <Label htmlFor={htmlFor} className="text-[11.5px] text-muted-foreground">
          {label}
        </Label>
      )}
      <Select
        value={current}
        onValueChange={(next) => onValueChange(next === "__empty__" ? "" : next)}
        disabled={disabled}
      >
        <SelectTrigger
          id={htmlFor}
          className={cn(
            "w-full bg-background shadow-none focus:ring-1",
            label && "mt-1.5",
            SIZES[size] || SIZES.lg,
            error && "border-destructive",
          )}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent className="max-h-[320px]">
          {items.map((option) => (
            <SelectItem key={option.value} value={option.value} className="text-[13px]">
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error ? (
        <p className="mt-1 text-[11px] text-destructive">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}