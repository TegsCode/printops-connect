import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { initials } from "@/lib/format";

export default function LinkMentionDialog({ open, onOpenChange, clients, onPick, busy }) {
  const [term, setTerm] = useState("");

  const results = useMemo(() => {
    const q = term.trim().toLowerCase();
    const list = clients || [];
    if (!q) return list.slice(0, 30);
    return list
      .filter((c) => `${c.business_name || ""} ${c.name || ""} ${c.phone || ""} ${c.email || ""}`.toLowerCase().includes(q))
      .slice(0, 30);
  }, [clients, term]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-[22px] font-normal">Link to an existing profile</DialogTitle>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search name, phone, email"
            className="h-10 pl-9"
          />
        </div>
        <div className="max-h-[320px] overflow-y-auto rounded-xl border border-border">
          {results.length === 0 && (
            <p className="px-3 py-6 text-center text-[12px] text-muted-foreground">No profile matches that.</p>
          )}
          {results.map((c) => (
            <button
              key={c.id}
              type="button"
              disabled={busy}
              onClick={() => onPick(c)}
              className="flex w-full items-center gap-2.5 border-b border-border/60 px-3 py-2.5 text-left transition-colors last:border-0 hover:bg-secondary disabled:opacity-60"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-foreground text-[10.5px] font-semibold text-background">
                {initials(c.business_name || c.name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12.5px] font-medium text-foreground">{c.business_name || c.name}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{c.phone || c.email || "No contact yet"}</span>
              </span>
            </button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}