import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { saveLeadSource } from "@/lib/lead-fns";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import FieldSelect from "@/components/ui/field-select";

export const CHANNELS = [
  { value: "advertising", label: "Advertising" },
  { value: "field_marketing", label: "Field marketing" },
  { value: "cold_calling", label: "Cold calling" },
  { value: "referral", label: "Referral" },
  { value: "walk_in", label: "Walk-in" },
  { value: "organic", label: "Organic" },
  { value: "direct", label: "Direct" },
  { value: "other", label: "Other" },
];

export default function SourceDialog({ open, onOpenChange, source, onSaved }) {
  const queryClient = useQueryClient();
  const save = useServerFn(saveLeadSource);
  const [form, setForm] = useState({ name: "", channel: "advertising", campaign: "", description: "", active: true });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setForm({
      name: source?.name || "",
      channel: source?.channel || "advertising",
      campaign: source?.campaign || "",
      description: source?.description || "",
      active: source?.active !== false,
    });
    setError("");
  }, [open, source?.id]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Give the source a name.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const saved = await save({
        data: {
          id: source?.id,
          name: form.name.trim(),
          channel: form.channel,
          campaign: form.campaign.trim(),
          description: form.description.trim(),
          active: form.active,
        },
      });
      toast.success(source ? "Source updated." : "Source added.");
      await queryClient.invalidateQueries();
      onSaved?.(saved);
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || "That did not go through.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="font-heading text-[19px]">{source ? "Edit source" : "New source"}</DialogTitle>
          <DialogDescription>
            A source is where leads come from: an ad, a field campaign, a referral or a calling list.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label htmlFor="source-name" className="text-[11.5px] text-muted-foreground">
              Name
            </Label>
            <Input
              id="source-name"
              value={form.name}
              onChange={(event) => set("name", event.target.value)}
              placeholder="Packaging Ads"
              className="mt-1.5"
              autoFocus
            />
          </div>
          <FieldSelect
            label="Channel"
            value={form.channel}
            onValueChange={(value) => set("channel", value)}
            options={CHANNELS}
          />
          <div>
            <Label htmlFor="source-campaign" className="text-[11.5px] text-muted-foreground">
              Campaign
            </Label>
            <Input
              id="source-campaign"
              value={form.campaign}
              onChange={(event) => set("campaign", event.target.value)}
              placeholder="Packaging recommendation and quotation"
              className="mt-1.5"
            />
          </div>
          <div>
            <Label htmlFor="source-description" className="text-[11.5px] text-muted-foreground">
              Description
            </Label>
            <Textarea
              id="source-description"
              value={form.description}
              onChange={(event) => set("description", event.target.value)}
              placeholder="Optional"
              className="mt-1.5 min-h-[64px] text-[12.5px]"
            />
          </div>
          <label className="flex items-center justify-between rounded-md border border-ink px-3 py-2.5 text-[12.5px]">
            <span>
              Active
              <span className="block text-[10.5px] text-muted-foreground">Inactive sources stay on old leads.</span>
            </span>
            <Switch checked={form.active} onCheckedChange={(value) => set("active", value)} />
          </label>

          {error && <p className="text-[11.5px] text-destructive">{error}</p>}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="w-full sm:w-auto">
              {saving && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
              {source ? "Save source" : "Add source"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}