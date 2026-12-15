import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import FieldSelect from "@/components/ui/field-select";

export default function JobScheduleStep({
  dueDate,
  setDueDate,
  priority,
  setPriority,
  workflowId,
  setWorkflowId,
  workflows,
  notes,
  setNotes,
}) {
  return (
    <div>
      <h2 className="font-display text-[20px] leading-tight text-foreground">Schedule and notes</h2>
      <p className="mb-4 text-[11.5px] text-muted-foreground">
        When it is promised, how urgent it is, and which production stages it follows.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="due" className="text-[11.5px] text-muted-foreground">
            Promised date
          </Label>
          <Input id="due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="mt-1.5 h-10" />
        </div>

        <FieldSelect
          htmlFor="priority"
          label="Priority"
          value={priority}
          onValueChange={setPriority}
          options={[
            { value: "normal", label: "Normal" },
            { value: "rush", label: "Rush" },
          ]}
        />

        <FieldSelect
          className="sm:col-span-2"
          htmlFor="workflow"
          label="Production workflow"
          value={workflowId}
          onValueChange={setWorkflowId}
          emptyOption="Automatic for this product"
          options={workflows.map((w) => ({ value: w.id, label: w.name }))}
        />

        <div className="sm:col-span-2">
          <Label htmlFor="notes" className="text-[11.5px] text-muted-foreground">
            Notes for the floor
          </Label>
          <Textarea
            id="notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1.5 min-h-[88px] text-[12.5px]"
            placeholder="Anything the team should know"
          />
        </div>
      </div>
    </div>
  );
}