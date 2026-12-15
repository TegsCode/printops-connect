import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { listAll } from "@/lib/data";
import { shortDate } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export default function FuturePlans() {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState("");

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ["future-plans"],
    queryFn: () => listAll(base44.entities.FuturePlan, "-created_date", 50),
  });

  const addPlan = async (event) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    setSaving(true);
    try {
      await base44.entities.FuturePlan.create({ title: cleanTitle, notes: notes.trim() });
      setTitle("");
      setNotes("");
      await queryClient.invalidateQueries({ queryKey: ["future-plans"] });
      toast.success("Added to future plans.");
    } catch (error) {
      toast.error(error?.message || "That plan could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const removePlan = async (plan) => {
    setRemovingId(plan.id);
    try {
      await base44.entities.FuturePlan.delete(plan.id);
      await queryClient.invalidateQueries({ queryKey: ["future-plans"] });
      toast.success("Plan removed.");
    } catch (error) {
      toast.error(error?.message || "That plan could not be removed.");
    } finally {
      setRemovingId("");
    }
  };

  return (
    <section className="rounded-2xl border border-border/70 bg-card p-5">
      <form onSubmit={addPlan} className="space-y-2">
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="What do we want to change?"
          maxLength={160}
        />
        <Textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="A little context so we don't start from scratch"
          className="min-h-[64px] text-[12.5px]"
          maxLength={1200}
        />
        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={saving || !title.trim()}>
            {saving ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Plus className="mr-2 h-3.5 w-3.5" />}
            Add plan
          </Button>
        </div>
      </form>

      <ul className="mt-4 divide-y divide-border/60">
        {isLoading && <li className="py-4 text-[12px] text-muted-foreground">Loading plans…</li>}
        {!isLoading && plans.length === 0 && (
          <li className="py-4 text-[12px] text-muted-foreground">Nothing on the list yet.</li>
        )}
        {plans.map((plan) => (
          <li key={plan.id} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="text-[12.5px] font-medium text-foreground">{plan.title}</p>
              {plan.notes && (
                <p className="mt-0.5 whitespace-pre-wrap text-[11.5px] leading-relaxed text-muted-foreground">
                  {plan.notes}
                </p>
              )}
              <p className="mt-1 text-[10px] text-muted-foreground">Added {shortDate(plan.created_date)}</p>
            </div>
            <button
              type="button"
              onClick={() => removePlan(plan)}
              disabled={removingId === plan.id}
              title="Remove plan"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-destructive disabled:opacity-50"
            >
              {removingId === plan.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}