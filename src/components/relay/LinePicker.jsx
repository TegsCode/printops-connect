import FieldSelect from "@/components/ui/field-select";
import { cn } from "@/lib/utils";

const TONES = {
  connected: "bg-success",
  starting: "bg-warning",
  pairing: "bg-warning",
  failed: "bg-destructive",
  disconnected: "bg-muted-foreground",
};

export default function LinePicker({ accounts = [], value, onChange, loading = false }) {
  const options = accounts.map((account) => ({
    value: account.account_id,
    label: `${account.label || account.session || "WhatsApp line"} · ${account.status}`,
  }));
  const selected = accounts.find((account) => account.account_id === value);

  return (
    <div>
      <FieldSelect
        label="WhatsApp line"
        value={value}
        onValueChange={onChange}
        options={options}
        disabled={loading || accounts.length === 0}
        hint={selected ? selected.phone || selected.session || "" : "No line connected yet."}
      />
      {selected && (
        <p className="mt-1.5 flex items-center gap-1.5 text-[10.5px] text-muted-foreground">
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              TONES[selected.status] || "bg-muted-foreground",
            )}
          />
          {selected.status}
        </p>
      )}
    </div>
  );
}