import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { listTeamDirectory } from "@/lib/team-fns";
import { saveTask } from "@/lib/task-fns";
import { useAuth } from "@/lib/AuthContext";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import FieldSelect from "@/components/ui/field-select";

const ORIGINS = [
  { value: "manual", label: "General task" },
  { value: "follow_up", label: "Customer follow-up" },
  { value: "project", label: "Project work" },
];

const CATEGORIES = [
  { value: "sales", label: "Sales" },
  { value: "marketing", label: "Marketing" },
  { value: "operations", label: "Operations" },
  { value: "finance", label: "Finance" },
  { value: "admin", label: "Admin" },
  { value: "other", label: "Other" },
];

const PRIORITIES = [
  { value: "low", label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "urgent", label: "Urgent" },
];

const REPEATS = [
  { value: "none", label: "Does not repeat" },
  { value: "daily", label: "Every day" },
  { value: "weekly", label: "Every week" },
  { value: "biweekly", label: "Every two weeks" },
  { value: "monthly", label: "Every month" },
];

const blank = (defaults, user) => ({
  title: defaults.title || "",
  description: defaults.description || "",
  origin: defaults.origin || "manual",
  category: defaults.category || "operations",
  priority: "normal",
  due_date: "",
  start_date: "",
  assignee_email: user?.email || "",
  client_id: defaults.client_id || "",
  lead_id: defaults.lead_id || "",
  job_id: defaults.job_id || "",
  project_id: defaults.project_id || "",
  recurrence: "none",
  recurrence_until: "",
  depends_on: [],
});

const fromTask = (task) => ({
  title: task.title || "",
  description: task.description || "",
  origin: task.origin || "manual",
  category: task.category || "operations",
  priority: task.priority || "normal",
  due_date: task.due_date || "",
  start_date: task.start_date || "",
  assignee_email: task.assignee_email || "",
  client_id: task.client_id || "",
  lead_id: task.lead_id || "",
  job_id: task.job_id || "",
  project_id: task.project_id || "",
  recurrence: task.recurrence || "none",
  recurrence_until: task.recurrence_until || "",
  depends_on: task.depends_on || [],
});

export default function TaskDialog({ open, onOpenChange, task = null, defaults = {} }) {
  const queryClient = useQueryClient();
  const save = useServerFn(saveTask);
  const loadDirectory = useServerFn(listTeamDirectory);
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(blank(defaults, user));
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    setForm(task ? fromTask(task) : blank(defaults, user));
    // The defaults only matter when a new task opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task?.id]);

  const { data: team = [] } = useQuery({
    queryKey: ["team-directory"],
    queryFn: () => loadDirectory(),
    enabled: open,
  });
  const { data: clients = [] } = useQuery({
    queryKey: ["clients"],
    queryFn: () => filterAll(base44.entities.Client, {}, 500),
    enabled: open,
  });
  const { data: leads = [] } = useQuery({
    queryKey: ["leads"],
    queryFn: () => filterAll(base44.entities.Lead, {}, 500),
    enabled: open,
  });
  const { data: jobs = [] } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => filterAll(base44.entities.Job, {}, 500),
    enabled: open,
  });
  const { data: projects = [] } = useQuery({
    queryKey: ["projects"],
    queryFn: () => filterAll(base44.entities.Project, {}, 200),
    enabled: open,
  });
  const { data: allTasks = [] } = useQuery({
    queryKey: ["tasks"],
    queryFn: () => filterAll(base44.entities.Task, {}, 500),
    enabled: open,
  });

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const teamOptions = useMemo(
    () => team.map((member) => ({ value: member.email, label: member.full_name || member.email })),
    [team],
  );
  const clientOptions = useMemo(
    () => clients.map((client) => ({ value: client.id, label: client.business_name || client.name })),
    [clients],
  );
  const leadOptions = useMemo(
    () => leads.map((lead) => ({ value: lead.id, label: lead.business_name || lead.name })),
    [leads],
  );
  const jobOptions = useMemo(
    () =>
      jobs
        .filter((job) => !["delivered", "cancelled"].includes(job.status))
        .map((job) => ({ value: job.id, label: `${job.job_number} · ${job.client_name}` })),
    [jobs],
  );
  const projectOptions = useMemo(
    () =>
      projects
        .filter((project) => !["completed", "cancelled"].includes(project.status) || project.id === form.project_id)
        .map((project) => ({ value: project.id, label: project.name })),
    [projects, form.project_id],
  );

  // Only work in the same project can hold a task back.
  const dependencyOptions = useMemo(
    () =>
      allTasks.filter(
        (candidate) =>
          candidate.project_id &&
          candidate.project_id === form.project_id &&
          candidate.id !== task?.id &&
          !["done", "cancelled"].includes(candidate.status),
      ),
    [allTasks, form.project_id, task?.id],
  );

  const submit = async (event) => {
    event.preventDefault();
    if (!form.title.trim()) {
      setError("Give the task a title.");
      return;
    }
    setSaving(true);
    setError("");
    const member = team.find((person) => person.email === form.assignee_email);
    const selectedLead = leads.find((lead) => lead.id === form.lead_id);
    try {
      await save({
        data: {
          id: task?.id,
          title: form.title.trim(),
          description: form.description,
          origin: form.project_id ? "project" : form.origin,
          category: form.category,
          priority: form.priority,
          due_date: form.due_date,
          start_date: form.start_date,
          assignee_id: member?.id || "",
          assignee_name: member?.full_name || "",
          assignee_email: member?.email || "",
          client_id: form.client_id,
          lead_id: form.lead_id,
          lead_name: selectedLead?.business_name || selectedLead?.name || "",
          job_id: form.job_id,
          project_id: form.project_id,
          depends_on: form.depends_on,
          recurrence: form.recurrence,
          recurrence_until: form.recurrence_until,
        },
      });
      toast.success(task ? "Task updated." : "Task added.");
      await queryClient.invalidateQueries();
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || "That did not go through.");
    } finally {
      setSaving(false);
    }
  };

  const toggleDependency = (id) =>
    setForm((current) => ({
      ...current,
      depends_on: current.depends_on.includes(id)
        ? current.depends_on.filter((value) => value !== id)
        : [...current.depends_on, id],
    }));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="font-heading text-[19px]">{task ? "Edit task" : "New task"}</DialogTitle>
          <DialogDescription>
            One thing to do, who owns it, and when it is due. Link it to the customer or job it belongs to.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label htmlFor="task-title" className="text-[11.5px] text-muted-foreground">
              What needs doing
            </Label>
            <Input
              id="task-title"
              value={form.title}
              onChange={(event) => set("title", event.target.value)}
              placeholder="Call ABC Packaging about the quotation"
              className="mt-1.5"
              autoFocus
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FieldSelect
              label="Kind of task"
              value={form.origin}
              onValueChange={(value) => set("origin", value)}
              options={ORIGINS}
            />
            <FieldSelect
              label="Category"
              value={form.category}
              onValueChange={(value) => set("category", value)}
              options={CATEGORIES}
            />
            <FieldSelect
              label="Priority"
              value={form.priority}
              onValueChange={(value) => set("priority", value)}
              options={PRIORITIES}
            />
            <div>
              <Label htmlFor="task-due" className="text-[11.5px] text-muted-foreground">
                Due date
              </Label>
              <Input
                id="task-due"
                type="date"
                value={form.due_date}
                onChange={(event) => set("due_date", event.target.value)}
                className="mt-1.5"
                disabled={Boolean(task?.id)}
              />
              {task?.id && (
                <p className="mt-1 text-[10.5px] text-muted-foreground">
                  To move this date, use the task's date control and give a reason. An admin approves it.
                </p>
              )}
            </div>
            <FieldSelect
              label="Who owns it"
              value={form.assignee_email}
              onValueChange={(value) => set("assignee_email", value)}
              options={teamOptions}
              emptyOption="Unassigned"
            />
            <FieldSelect
              label="Project"
              value={form.project_id}
              onValueChange={(value) => set("project_id", value)}
              options={projectOptions}
              emptyOption="Not in a project"
            />
            <FieldSelect
              label="Client"
              value={form.client_id}
              onValueChange={(value) => set("client_id", value)}
              options={clientOptions}
              emptyOption="No client"
            />
            <FieldSelect
              label="Lead"
              value={form.lead_id}
              onValueChange={(value) => set("lead_id", value)}
              options={leadOptions}
              emptyOption="No lead"
            />
            <FieldSelect
              label="Job"
              value={form.job_id}
              onValueChange={(value) => {
                const job = jobs.find((item) => item.id === value);
                setForm((current) => ({
                  ...current,
                  job_id: value,
                  client_id: value && job?.client_id ? job.client_id : current.client_id,
                }));
              }}
              options={jobOptions}
              emptyOption="No job"
            />
          </div>

          <div>
            <Label htmlFor="task-description" className="text-[11.5px] text-muted-foreground">
              Details (optional)
            </Label>
            <Textarea
              id="task-description"
              value={form.description}
              onChange={(event) => set("description", event.target.value)}
              rows={3}
              className="mt-1.5"
              placeholder="What is needed, who to speak to, anything to remember."
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FieldSelect
              label="Repeats"
              value={form.recurrence}
              onValueChange={(value) => set("recurrence", value)}
              options={REPEATS}
            />
            {form.recurrence !== "none" && (
              <div>
                <Label htmlFor="task-repeat-until" className="text-[11.5px] text-muted-foreground">
                  Repeat until (optional)
                </Label>
                <Input
                  id="task-repeat-until"
                  type="date"
                  value={form.recurrence_until}
                  onChange={(event) => set("recurrence_until", event.target.value)}
                  className="mt-1.5"
                />
              </div>
            )}
          </div>

          {dependencyOptions.length > 0 && (
            <div className="rounded-md border border-ink bg-secondary/40 p-3">
              <p className="text-[11px] font-semibold text-foreground/80">Wait for these first (optional)</p>
              <div className="mt-2 max-h-32 space-y-1.5 overflow-y-auto">
                {dependencyOptions.map((candidate) => (
                  <label
                    key={candidate.id}
                    className="flex min-h-[36px] cursor-pointer items-center gap-2 text-[12.5px] text-foreground"
                  >
                    <Checkbox
                      checked={form.depends_on.includes(candidate.id)}
                      onCheckedChange={() => toggleDependency(candidate.id)}
                    />
                    <span className="truncate">{candidate.title}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {error && <p className="text-[12px] text-destructive">{error}</p>}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="sm:w-auto">
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="sm:w-auto">
              {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {task ? "Save changes" : "Add task"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}