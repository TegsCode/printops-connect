import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { rankMatches } from "@/lib/clientGraph";
import { convertLead } from "@/lib/lead-fns";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import FieldSelect from "@/components/ui/field-select";

export default function ConvertLeadDialog({ lead, open, onOpenChange, onConverted }) {
  const queryClient = useQueryClient();
  const convert = useServerFn(convertLead);
  const [clientId, setClientId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setClientId("");
      setError("");
    }
  }, [open, lead?.id]);

  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: () => filterAll(base44.entities.Client, {}, 400),
    enabled: open,
  });

  const matches = useMemo(() => {
    if (!lead) return [];
    return rankMatches(
      {
        name: lead.business_name || lead.name,
        business_name: lead.business_name,
        phone: lead.phone,
        email: lead.email,
        address: lead.address,
      },
      clients,
      5,
    );
  }, [lead, clients]);

  const options = matches.map(({ client }) => ({
    value: client.id,
    label: `${client.business_name || client.name}${client.phone ? ` · ${client.phone}` : ""}`,
  }));

  const submit = async () => {
    if (!lead) return;
    setSaving(true);
    setError("");
    try {
      const result = await convert({ data: { lead_id: lead.id, client_id: clientId || undefined } });
      toast.success(`${result.client.business_name || result.client.name} is now a client.`);
      await queryClient.invalidateQueries();
      onConverted?.(result.client);
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || "That did not go through.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle className="font-heading text-[19px]">Turn this lead into a client</DialogTitle>
          <DialogDescription>
            The lead keeps its source, notes and history. Its pipeline processes move across to the client profile.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-md border border-ink bg-secondary/40 px-3 py-2.5">
            <p className="text-[13px] font-semibold text-foreground">{lead?.business_name || lead?.name}</p>
            <p className="text-[11.5px] text-muted-foreground">
              {[lead?.name, lead?.phone, lead?.email].filter(Boolean).join(" · ")}
            </p>
          </div>

          {options.length > 0 && (
            <FieldSelect
              label="Is this an existing client?"
              value={clientId}
              onValueChange={setClientId}
              options={options}
              emptyOption="No, create a new client profile"
              hint="Pick a match to attach the lead to that profile instead of making a second one."
            />
          )}

          {error && <p className="text-[11.5px] text-destructive">{error}</p>}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button onClick={submit} disabled={saving} className="w-full sm:w-auto">
              {saving && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
              {clientId ? "Link to this client" : "Create the client"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}