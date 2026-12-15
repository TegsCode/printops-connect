import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from "lucide-react";
import { savePipeline } from "@/lib/lead-fns";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import StageOwnersPicker from "@/components/leads/StageOwnersPicker";

const blankStage = () => ({ name: "", owners: [], task: "" });

export default function PipelineDialog({ open, onOpenChange, pipeline, team = [], onSaved }) {
  const queryClient = useQueryClient();
  const save = useServerFn(savePipeline);
  const [form, setForm] = useState({ name: "", description: "", flexible: false, stages: [blankStage()] });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setForm({
      name: pipeline?.name || "",
      description: pipeline?.description || "",
      flexible: Boolean(pipeline?.flexible),
      stages:
        pipeline?.stages?.length > 0
          ? pipeline.stages.map((stage) => ({
              name: stage.name || "",
              owners: (stage.owners?.length
                ? stage.owners
                : stage.owner_email
                  ? [{ email: stage.owner_email, name: stage.owner_name || "" }]
                  : []
              ).filter((owner) => owner.email),
              task: stage.task || "",
            }))
          : [blankStage(), blankStage()],
    });
    setError("");
  }, [open, pipeline?.id]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const setStage = (index, key, value) =>
    setForm((current) => ({
      ...current,
      stages: current.stages.map((stage, i) => (i === index ? { ...stage, [key]: value } : stage)),
    }));

  const addStage = () => setForm((current) => ({ ...current, stages: [...current.stages, blankStage()] }));
  const removeStage = (index) =>
    setForm((current) => ({ ...current, stages: current.stages.filter((_, i) => i !== index) }));
  const moveStage = (index, direction) =>
    setForm((current) => {
      const stages = [...current.stages];
      const target = index + direction;
      if (target < 0 || target >= stages.length) return current;
      [stages[index], stages[target]] = [stages[target], stages[index]];
      return { ...current, stages };
    });

  const submit = async (event) => {
    event.preventDefault();
    const stages = form.stages
      .map((stage) => {
        const owners = (stage.owners || []).filter((owner) => owner.email);
        return {
          name: stage.name.trim(),
          owners,
          owner_email: owners[0]?.email || "",
          owner_name: owners[0]?.name || "",
          task: stage.task.trim(),
        };
      })
      .filter((stage) => stage.name);
    if (!form.name.trim()) {
      setError("Give the pipeline a name.");
      return;
    }
    if (stages.length < 2) {
      setError("A pipeline needs at least two stages.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const saved = await save({
        data: {
          id: pipeline?.id,
          name: form.name.trim(),
          description: form.description.trim(),
          flexible: form.flexible,
          stages,
        },
      });
      toast.success(pipeline ? "Pipeline updated." : "Pipeline added.");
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
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-[620px]">
        <DialogHeader>
          <DialogTitle className="font-heading text-[19px]">{pipeline ? "Edit pipeline" : "New pipeline"}</DialogTitle>
          <DialogDescription>
            Stages run in order. Pick one or more people in charge of each stage; whoever moves a lead there can choose which one takes it.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label htmlFor="pipeline-name" className="text-[11.5px] text-muted-foreground">
              Name
            </Label>
            <Input
              id="pipeline-name"
              value={form.name}
              onChange={(event) => set("name", event.target.value)}
              placeholder="Packaging"
              className="mt-1.5"
              autoFocus
            />
          </div>
          <div>
            <Label htmlFor="pipeline-description" className="text-[11.5px] text-muted-foreground">
              What it is for
            </Label>
            <Input
              id="pipeline-description"
              value={form.description}
              onChange={(event) => set("description", event.target.value)}
              placeholder="New packaging enquiries and repeat orders"
              className="mt-1.5"
            />
          </div>
          <label className="flex items-center justify-between rounded-md border border-ink px-3 py-2.5 text-[12.5px]">
            <span>
              Flexible stages
              <span className="block text-[10.5px] text-muted-foreground">
                Lets a lead jump to any stage, as field marketing needs.
              </span>
            </span>
            <Switch checked={form.flexible} onCheckedChange={(value) => set("flexible", value)} />
          </label>

          <div className="border-t border-ink pt-3">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-foreground/70">Stages</p>
              <Button type="button" variant="outline" size="sm" onClick={addStage}>
                <Plus className="mr-1.5 h-3.5 w-3.5" /> Add stage
              </Button>
            </div>
            <div className="mt-2.5 space-y-2">
              {form.stages.map((stage, index) => (
                <div key={index} className="rounded-md border border-ink p-2.5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary font-mono text-[10.5px] font-semibold text-foreground">
                      {index + 1}
                    </span>
                    <Input
                      value={stage.name}
                      onChange={(event) => setStage(index, "name", event.target.value)}
                      placeholder="Stage name"
                      className="h-9 flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => moveStage(index, -1)}
                      disabled={index === 0}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary disabled:opacity-30"
                      aria-label="Move stage up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveStage(index, 1)}
                      disabled={index === form.stages.length - 1}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary disabled:opacity-30"
                      aria-label="Move stage down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeStage(index)}
                      disabled={form.stages.length <= 2}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-30"
                      aria-label="Remove stage"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <StageOwnersPicker
                      owners={stage.owners || []}
                      team={team}
                      onChange={(owners) => setStage(index, "owners", owners)}
                    />
                    <Input
                      value={stage.task}
                      onChange={(event) => setStage(index, "task", event.target.value)}
                      placeholder="What must happen here"
                      className="h-8 text-[12px]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {error && <p className="text-[11.5px] text-destructive">{error}</p>}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="w-full sm:w-auto">
              {saving && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
              {pipeline ? "Save pipeline" : "Add pipeline"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}