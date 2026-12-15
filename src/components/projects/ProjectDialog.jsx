import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { filterAll } from "@/lib/data";
import { listTeamDirectory } from "@/lib/team-fns";
import { saveProject } from "@/lib/task-fns";
import { useAuth } from "@/lib/AuthContext";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import FieldSelect from "@/components/ui/field-select";

const STATUSES = [
  { value: "planning", label: "Planning" },
  { value: "active", label: "Active" },
  { value: "on_hold", label: "On hold" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

const blank = (user) => ({
  name: "",
  description: "",
  status: "active",
  owner_email: user?.email || "",
  contributor_emails: [],
  start_date: "",
  target_date: "",
  client_id: "",
  job_id: "",
});

const fromProject = (project) => ({
  name: project.name || "",
  description: project.description || "",
  status: project.status || "active",
  owner_email: project.owner_email || "",
  contributor_emails: project.contributor_emails || [],
  start_date: project.start_date || "",
  target_date: project.target_date || "",
  client_id: project.client_id || "",
  job_id: project.job_id || "",
});

export default function ProjectDialog({ open, onOpenChange, project = null }) {
  const queryClient = useQueryClient();
  const save = useServerFn(saveProject);
  const loadDirectory = useServerFn(listTeamDirectory);
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState(blank(user));

  useEffect(() => {
    if (!open) return;
    setError("");
    setForm(project ? fromProject(project) : blank(user));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, project?.id]);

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
  const { data: jobs = [] } = useQuery({
    queryKey: ["jobs"],
    queryFn: () => filterAll(base44.entities.Job, {}, 500),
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
  const jobOptions = useMemo(
    () =>
      jobs
        .filter((job) => !["delivered", "cancelled"].includes(job.status))
        .map((job) => ({ value: job.id, label: `${job.job_number} · ${job.client_name}` })),
    [jobs],
  );

  const toggleContributor = (email) =>
    setForm((current) => ({
      ...current,
      contributor_emails: current.contributor_emails.includes(email)
        ? current.contributor_emails.filter((value) => value !== email)
        : [...current.contributor_emails, email],
    }));

  const submit = async (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Give the project a name.");
      return;
    }
    setSaving(true);
    setError("");
    const owner = team.find((member) => member.email === form.owner_email);
    const contributors = team.filter((member) => form.contributor_emails.includes(member.email));
    try {
      await save({
        data: {
          id: project?.id,
          name: form.name.trim(),
          description: form.description,
          status: form.status,
          owner_id: owner?.id || "",
          owner_name: owner?.full_name || "",
          owner_email: owner?.email || "",
          contributor_names: contributors.map((member) => member.full_name || member.email),
          contributor_emails: contributors.map((member) => member.email),
          start_date: form.start_date,
          target_date: form.target_date,
          client_id: form.client_id,
          job_id: form.job_id,
        },
      });
      toast.success(project ? "Project updated." : "Project created.");
      await queryClient.invalidateQueries();
      onOpenChange(false);
    } catch (err) {
      setError(err?.message || "That did not go through.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle className="font-heading text-[19px]">{project ? "Edit project" : "New project"}</DialogTitle>
          <DialogDescription>
            A bigger piece of internal work, broken into tasks, with one person answerable for it.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label htmlFor="project-name" className="text-[11.5px] text-muted-foreground">
              Project name
            </Label>
            <Input
              id="project-name"
              value={form.name}
              onChange={(event) => set("name", event.target.value)}
              placeholder="Build the referral programme"
              className="mt-1.5"
              autoFocus
            />
          </div>

          <div>
            <Label htmlFor="project-description" className="text-[11.5px] text-muted-foreground">
              What it covers (optional)
            </Label>
            <Textarea
              id="project-description"
              value={form.description}
              onChange={(event) => set("description", event.target.value)}
              rows={3}
              className="mt-1.5"
              placeholder="What finishing this looks like."
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FieldSelect
              label="Status"
              value={form.status}
              onValueChange={(value) => set("status", value)}
              options={STATUSES}
            />
            <FieldSelect
              label="Project owner"
              value={form.owner_email}
              onValueChange={(value) => set("owner_email", value)}
              options={teamOptions}
            />
            <div>
              <Label htmlFor="project-start" className="text-[11.5px] text-muted-foreground">
                Starts
              </Label>
              <Input
                id="project-start"
                type="date"
                value={form.start_date}
                onChange={(event) => set("start_date", event.target.value)}
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="project-target" className="text-[11.5px] text-muted-foreground">
                Target date
              </Label>
              <Input
                id="project-target"
                type="date"
                value={form.target_date}
                onChange={(event) => set("target_date", event.target.value)}
                className="mt-1.5"
              />
            </div>
            <FieldSelect
              label="Client (optional)"
              value={form.client_id}
              onValueChange={(value) => set("client_id", value)}
              options={clientOptions}
              emptyOption="No client"
            />
            <FieldSelect
              label="Job (optional)"
              value={form.job_id}
              onValueChange={(value) => set("job_id", value)}
              options={jobOptions}
              emptyOption="No job"
            />
          </div>

          <div className="rounded-md border border-ink bg-secondary/40 p-3">
            <p className="text-[11px] font-semibold text-foreground/80">Contributors</p>
            <p className="text-[10.5px] text-muted-foreground">Everyone who can see the project and post updates.</p>
            <div className="mt-2 grid gap-1 sm:grid-cols-2">
              {team.map((member) => (
                <label
                  key={member.id}
                  className="flex min-h-[36px] cursor-pointer items-center gap-2 text-[12.5px] text-foreground"
                >
                  <Checkbox
                    checked={form.contributor_emails.includes(member.email)}
                    onCheckedChange={() => toggleContributor(member.email)}
                  />
                  <span className="truncate">{member.full_name || member.email}</span>
                </label>
              ))}
            </div>
          </div>

          {error && <p className="text-[12px] text-destructive">{error}</p>}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {project ? "Save changes" : "Create project"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}