import { useEffect, useMemo, useState } from "react";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { linkChatToCustomer } from "@/lib/relay-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const digits = (value) => String(value || "").replace(/\D/g, "");

export default function LinkChatDialog({ open, onOpenChange, chat, onLinked }) {
  const link = useServerFn(linkChatToCustomer);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setSearch(chat.phone || "");
    setBusyId("");
    setError("");
    // Only reset when the dialog opens or the chat changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, chat.chat_id]);

  const { data: leads = [] } = useQuery({
    queryKey: ["leads"],
    queryFn: () => filterAll(base44.entities.Lead, {}, 500),
    enabled: open,
  });
  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: () => filterAll(base44.entities.Client, {}, 500),
    enabled: open,
  });

  const records = useMemo(
    () => [
      ...leads.map((lead) => ({
        type: "lead",
        id: lead.id,
        name: lead.business_name || lead.name || "Lead",
        phone: lead.phone || "",
      })),
      ...clients.map((client) => ({
        type: "client",
        id: client.id,
        name: client.business_name || client.name || "Client",
        phone: client.phone || "",
      })),
    ],
    [leads, clients],
  );

  const matches = useMemo(() => {
    const term = search.trim().toLowerCase();
    const phone = digits(term);
    return records
      .filter((record) =>
        term
          ? record.name.toLowerCase().includes(term) ||
            (phone && digits(record.phone).includes(phone))
          : true,
      )
      .slice(0, 12);
  }, [records, search]);

  const choose = async (record) => {
    setBusyId(record.id);
    setError("");
    try {
      await link({
        data: {
          chat_id: chat.chat_id,
          phone: chat.phone,
          name: chat.name,
          target_type: record.type,
          target_id: record.id,
        },
      });
      toast.success(`Linked to ${record.name}.`);
      onLinked?.();
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || "That link did not save.");
    } finally {
      setBusyId("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="font-heading text-[18px]">Link this conversation</DialogTitle>
          <DialogDescription>
            Choose the lead or client this number belongs to.
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="pl-9"
            placeholder="Search by name or phone"
            autoFocus
          />
        </div>

        <div className="max-h-[320px] overflow-y-auto rounded-block border border-ink">
          {matches.length === 0 ? (
            <p className="px-4 py-8 text-center text-[12px] text-muted-foreground">
              No lead or client matches that.
            </p>
          ) : (
            <ul className="divide-y divide-border/60">
              {matches.map((record) => (
                <li key={`${record.type}-${record.id}`}>
                  <button
                    type="button"
                    onClick={() => choose(record)}
                    disabled={Boolean(busyId)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-secondary/60 disabled:opacity-60"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-medium text-foreground">
                        {record.name}
                      </span>
                      <span className="block truncate text-[10.5px] text-muted-foreground">
                        {record.type === "lead" ? "Lead" : "Client"}
                        {record.phone ? ` · ${record.phone}` : ""}
                      </span>
                    </span>
                    {busyId === record.id && (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {error && <p className="text-[12px] text-destructive">{error}</p>}

        <div className="flex justify-end">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}