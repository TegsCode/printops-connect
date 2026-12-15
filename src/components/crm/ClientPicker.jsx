import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { suggestClients } from "@/lib/server-fns";
import ClientBubble from "@/components/crm/ClientBubble";
import FieldSelect from "@/components/ui/field-select";
import { checkEmail, checkPhone, normalizePhone } from "@/lib/validation";
import { initials, naira } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Type a business or customer name and the picker looks for anything similar
 * that is already on file — complete or half-typed, or spelled differently.
 * A name that matches nothing becomes a new profile when the form is saved.
 */
export default function ClientPicker({ value, onChange, errors = {} }) {
  const [query, setQuery] = useState(value?.business_name || value?.name || "");
  const [open, setOpen] = useState(false);
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);
  const [matches, setMatches] = useState({ profiles: [] });
  const suggest = useServerFn(suggestClients);
  const linked = Boolean(value?.client_id);

  useEffect(() => {
    if (linked) return undefined;
    const q = query.trim();
    if (q.length < 2) {
      setMatches({ profiles: [] });
      setOpen(false);
      return undefined;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await suggest({ data: { name: q, phone: value?.phone || "" } });
        if (!cancelled) {
          setMatches(res);
          setOpen(true);
        }
      } catch {
        if (!cancelled) setMatches({ profiles: [] });
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 260);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, value?.phone, linked, suggest]);

  // Keep the name box in step with a profile that arrived pre-filled.
  useEffect(() => {
    if (value?.client_id) return;
    const name = value?.business_name || value?.name || "";
    setQuery((q) => (q === name ? q : name));
  }, [value?.client_id, value?.business_name, value?.name]);

  const set = (patch) => onChange({ ...value, ...patch });
  const phoneIssue = errors.phone || (touched.phone ? checkPhone(value?.phone) : "");
  const emailIssue = errors.email || (touched.email ? checkEmail(value?.email) : "");

  const choose = (p) =>
    onChange({
      client_id: p.id,
      name: p.name,
      business_name: p.business_name || p.name,
      client_type: p.client_type || "business",
      phone: p.phone || "",
      email: p.email || "",
      address: p.address || "",
    });

  if (linked) {
    return (
      <div>
        <ClientBubble
          client={value}
          onClear={() =>
            onChange({
              client_id: "",
              name: value.name || "",
              business_name: value.business_name || "",
              client_type: value.client_type || "business",
              phone: value.phone || "",
              email: value.email || "",
              address: value.address || "",
            })
          }
        />
        <p className="mt-1.5 text-[11px] text-muted-foreground">
          Linked to an existing profile, so this work lands on their history and totals.
        </p>
      </div>
    );
  }

  const hasResults = matches.profiles.length > 0;

  return (
    <div>
      <Label htmlFor="client-name" className="text-[11.5px] font-medium text-foreground">
        Business or customer name
      </Label>
      <div className="relative mt-1.5">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id="client-name"
          data-tour="client-name"
          value={query}
          autoComplete="off"
          placeholder="Start typing a name…"
          className="h-11 pl-9 pr-9"
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            onChange({
              ...value,
              client_id: "",
              name: e.target.value,
              business_name: e.target.value,
            });
            setOpen(true);
          }}
        />
        {loading && <Loader2 className="absolute right-3 top-3.5 h-4 w-4 animate-spin text-muted-foreground" />}
      </div>
      {errors.name ? <p className="mt-1 text-[11px] text-destructive">{errors.name}</p> : null}

      {open && query.trim().length >= 2 && (
        <div className="mt-2 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_18px_40px_-30px_rgba(24,24,27,0.55)]">
          {matches.profiles.length > 0 && (
            <div>
              <p className="border-b border-border/70 bg-secondary/60 px-3 py-1.5 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Existing profiles
              </p>
              {matches.profiles.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => choose(p)}
                  className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-secondary"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-foreground text-[11px] font-semibold text-background">
                    {initials(p.label)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12.5px] font-medium text-foreground">{p.label}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {p.phone || "No phone"} · {p.job_count} jobs · {naira(p.outstanding)} owed
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-accent/10 px-1.5 py-0.5 font-mono text-[9.5px] text-accent">
                    {p.score}%
                  </span>
                </button>
              ))}
            </div>
          )}

          {!hasResults && !loading && (
            <p className="px-3 py-2.5 text-[11.5px] text-muted-foreground">
              Nothing similar on file. A new profile is created for this name when you save.
            </p>
          )}
        </div>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="client-phone" className="text-[11.5px] text-muted-foreground">
            Phone
          </Label>
          <Input
            id="client-phone"
            value={value?.phone || ""}
            onChange={(e) => set({ phone: e.target.value })}
            onBlur={() => {
              setTouched((t) => ({ ...t, phone: true }));
              const digits = normalizePhone(value?.phone || "");
              if (digits && !checkPhone(digits)) set({ phone: digits });
            }}
            className={cn("mt-1.5 h-10", phoneIssue && "border-destructive")}
            placeholder="0803 000 0000"
            inputMode="tel"
          />
          {phoneIssue ? <p className="mt-1 text-[11px] text-destructive">{phoneIssue}</p> : null}
        </div>
        <div>
          <Label htmlFor="client-email" className="text-[11.5px] text-muted-foreground">
            Email
          </Label>
          <Input
            id="client-email"
            type="email"
            value={value?.email || ""}
            onChange={(e) => set({ email: e.target.value })}
            onBlur={() => setTouched((t) => ({ ...t, email: true }))}
            className={cn("mt-1.5 h-10", emailIssue && "border-destructive")}
            placeholder="name@business.com"
          />
          {emailIssue ? <p className="mt-1 text-[11px] text-destructive">{emailIssue}</p> : null}
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="client-address" className="text-[11.5px] text-muted-foreground">
            Address
          </Label>
          <Input
            id="client-address"
            value={value?.address || ""}
            onChange={(e) => set({ address: e.target.value })}
            className="mt-1.5 h-10"
            placeholder="Street, area, city"
          />
        </div>
        <FieldSelect
          className="sm:col-span-2"
          htmlFor="client-type"
          label="Customer type"
          value={value?.client_type || "business"}
          onValueChange={(next) => set({ client_type: next })}
          options={[
            { value: "business", label: "Business" },
            { value: "individual", label: "Individual" },
          ]}
        />
      </div>
    </div>
  );
}