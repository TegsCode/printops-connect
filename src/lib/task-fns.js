import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { can, isAdmin } from "@/lib/permissions";

const rows = (res) => (Array.isArray(res) ? res : res?.items || []);
const today = () => new Date().toISOString().slice(0, 10);
const deny = (message) => Object.assign(new Error(message), { status: 403 });

const STATUS = ["todo", "in_progress", "waiting", "done", "cancelled"];
const PRIORITY = ["low", "normal", "high", "urgent"];
const ORIGIN = ["manual", "follow_up", "project", "system"];
const CATEGORY = ["sales", "marketing", "operations", "finance", "admin", "other"];
const RECURRENCE = ["none", "daily", "weekly", "biweekly", "monthly"];
const PROJECT_STATUS = ["planning", "active", "on_hold", "completed", "cancelled"];

const STATUS_LABEL = {
  todo: "To do",
  in_progress: "In progress",
  waiting: "Waiting",
  done: "Done",
  cancelled: "Cancelled",
};

const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

const log = (service, user, { action, entity_type, entity_id, summary }) =>
  service.entities.ActivityLog.create({
    actor_name: user?.full_name || "Team member",
    actor_email: user?.email || "",
    action,
    entity_type,
    entity_id: entity_id || "",
    summary,
  });

// Who may work on a task: the person it is assigned to, whoever created it, an admin.
const canWorkTask = (task, user) =>
  isAdmin(user) || same(task.assignee_email, user.email) || same(task.created_by_email, user.email);

const ownsProject = (project, user) =>
  isAdmin(user) || same(project.owner_email, user.email) || same(project.created_by_email, user.email);

const inProject = (project, user) =>
  ownsProject(project, user) || (project.contributor_emails || []).some((email) => same(email, user.email));

async function resolvePerson(service, { assignee_id, assignee_email, assignee_name }) {
  if (assignee_id) {
    const found = rows(await service.entities.User.filter({ id: assignee_id }))[0];
    if (found) return { assignee_id: found.id, assignee_name: found.full_name || "", assignee_email: found.email || "" };
  }
  if (assignee_email) {
    const found = rows(await service.entities.User.filter({ email: assignee_email }))[0];
    if (found) return { assignee_id: found.id, assignee_name: found.full_name || "", assignee_email: found.email || "" };
  }
  return { assignee_id: "", assignee_name: assignee_name || "", assignee_email: assignee_email || "" };
}

async function resolveLinks(service, data) {
  const links = {
    client_id: data.client_id || "",
    client_name: data.client_name || "",
    lead_id: data.lead_id || "",
    lead_name: data.lead_name || "",
    job_id: data.job_id || "",
    job_number: data.job_number || "",
    project_id: data.project_id || "",
    project_name: data.project_name || "",
  };
  if (links.client_id && !links.client_name) {
    const client = rows(await service.entities.Client.filter({ id: links.client_id }))[0];
    if (client) links.client_name = client.business_name || client.name || "";
  }
  if (links.lead_id && !links.lead_name) {
    const lead = rows(await service.entities.Lead.filter({ id: links.lead_id }))[0];
    if (lead) links.lead_name = lead.business_name || lead.name || "";
  }
  if (links.job_id) {
    const job = rows(await service.entities.Job.filter({ id: links.job_id }))[0];
    if (job) {
      links.job_number = job.job_number || "";
      if (!links.client_id) {
        links.client_id = job.client_id || "";
        links.client_name = job.client_name || "";
      }
    }
  }
  if (links.project_id) {
    const project = rows(await service.entities.Project.filter({ id: links.project_id }))[0];
    if (project) links.project_name = project.name || "";
  }
  return links;
}

// Daily, weekly and monthly work schedules its own next occurrence.
function nextDue(dateStr, recurrence) {
  const date = new Date(`${dateStr || today()}T00:00:00Z`);
  const days = { daily: 1, weekly: 7, biweekly: 14 }[recurrence];
  if (days) date.setUTCDate(date.getUTCDate() + days);
  else if (recurrence === "monthly") date.setUTCMonth(date.getUTCMonth() + 1);
  else return "";
  return date.toISOString().slice(0, 10);
}

/* ------------------------------------------------------------------ tasks */

export const saveTask = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().optional(),
      title: z.string().min(2).max(200),
      description: z.string().max(4000).optional(),
      category: z.enum(CATEGORY).optional(),
      origin: z.enum(ORIGIN).optional(),
      priority: z.enum(PRIORITY).optional(),
      due_date: z.string().max(40).optional(),
      start_date: z.string().max(40).optional(),
      assignee_id: z.string().max(60).optional(),
      assignee_name: z.string().max(120).optional(),
      assignee_email: z.string().max(200).optional(),
      client_id: z.string().max(60).optional(),
      client_name: z.string().max(200).optional(),
      lead_id: z.string().max(60).optional(),
      lead_name: z.string().max(200).optional(),
      job_id: z.string().max(60).optional(),
      job_number: z.string().max(60).optional(),
      project_id: z.string().max(60).optional(),
      project_name: z.string().max(200).optional(),
      parent_task_id: z.string().max(60).optional(),
      depends_on: z.array(z.string().max(60)).max(10).optional(),
      recurrence: z.enum(RECURRENCE).optional(),
      recurrence_until: z.string().max(40).optional(),
      notes: z.string().max(4000).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;
    const user = context.user;
    const assignee = await resolvePerson(service, data);
    const links = await resolveLinks(service, data);

    // Everyone on the project can see the work in it, not just the assignee.
    const members = new Set([assignee.assignee_email, user.email].filter(Boolean));
    if (links.project_id) {
      const project = rows(await service.entities.Project.filter({ id: links.project_id }))[0];
      if (project) {
        [project.owner_email, project.created_by_email, ...(project.contributor_emails || [])]
          .filter(Boolean)
          .forEach((email) => members.add(email));
      }
    }

    const base = {
      title: data.title.trim(),
      description: data.description || "",
      category: data.category || "operations",
      priority: data.priority || "normal",
      due_date: data.due_date || "",
      start_date: data.start_date || "",
      ...assignee,
      ...links,
      member_emails: [...members],
      parent_task_id: data.parent_task_id || "",
      depends_on: data.depends_on || [],
      recurrence: data.recurrence || "none",
      recurrence_until: data.recurrence_until || "",
      notes: data.notes || "",
    };

    if (data.id) {
      const existing = rows(await service.entities.Task.filter({ id: data.id }))[0];
      if (!existing) throw new Error("That task no longer exists.");
      if (!canWorkTask(existing, user)) throw deny("You cannot change this task.");

      const updated = await service.entities.Task.update(existing.id, {
        ...base,
        // A due-date move is a request an admin approves, never a silent edit.
        due_date: existing.due_date || "",
        origin: data.origin || existing.origin || "manual",
      });

      // Ownership moves are kept in the task's history.
      if (!same(existing.assignee_email, assignee.assignee_email)) {
        await log(service, user, {
          action: "task_reassigned",
          entity_type: "Task",
          entity_id: existing.id,
          summary: `${base.title} → ${assignee.assignee_name || "Unassigned"}${
            existing.assignee_name ? ` (was ${existing.assignee_name})` : ""
          }`,
        });
      } else {
        await log(service, user, {
          action: "task_updated",
          entity_type: "Task",
          entity_id: existing.id,
          summary: base.title,
        });
      }
      return updated;
    }

    const created = await service.entities.Task.create({
      ...base,
      origin: data.origin || "manual",
      status: "todo",
      completed_on: "",
      outcome: "",
      created_by_name: user.full_name || "",
      created_by_email: user.email || "",
    });
    await log(service, user, {
      action: "task_created",
      entity_type: "Task",
      entity_id: created.id,
      summary: `${created.title}${created.assignee_name ? ` · ${created.assignee_name}` : ""}`,
    });
    return created;
  });

export const setTaskStatus = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string(),
      status: z.enum(STATUS),
      outcome: z.string().max(2000).optional(),
      next_contact_date: z.string().max(40).optional(),
      next_contact_text: z.string().max(200).optional(),
      advance_stage: z.boolean().optional(),
      next_stage_owner_id: z.string().max(60).optional(),
      next_stage_owner_name: z.string().max(120).optional(),
      next_stage_owner_email: z.string().max(200).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;
    const user = context.user;
    const task = rows(await service.entities.Task.filter({ id: data.id }))[0];
    if (!task) throw new Error("That task no longer exists.");
    if (!canWorkTask(task, user)) throw deny("You cannot change this task.");

    if (task.opportunity_id && task.approval_status === "pending" && data.status !== "done") {
      throw new Error("This task is waiting for approval. It cannot change until an admin clears it.");
    }

    // A pipeline task is not done when its owner finishes it: it goes to an
    // admin, and only the approval moves the stage and rolls the contacts.
    if (task.opportunity_id && data.status === "done" && task.approval_status !== "approved") {
      if (task.approval_status === "pending") throw new Error("This task is already waiting for approval.");
      const reason = String(data.outcome ?? task.outcome ?? "").trim();
      const nextContactDate = String(data.next_contact_date ?? "").trim();
      if (!nextContactDate) throw new Error("Choose the next contact date before sending this task for approval.");
      const nextContactText = String(data.next_contact_text ?? "").trim();
      if (!nextContactText) throw new Error("Say what the next contact should be before sending this task for approval.");
      const advanceStage = data.advance_stage !== false;
      const submitted = await service.entities.Task.update(task.id, {
        status: "waiting",
        approval_status: "pending",
        submitted_by: user.full_name || user.email || "",
        submitted_by_email: user.email || "",
        submitted_on: today(),
        outcome: reason,
        next_contact_date: nextContactDate,
        next_contact_text: nextContactText,
        advance_stage: advanceStage,
        next_stage_owner_id: advanceStage ? data.next_stage_owner_id || "" : "",
        next_stage_owner_name: advanceStage ? data.next_stage_owner_name || "" : "",
        next_stage_owner_email: advanceStage ? data.next_stage_owner_email || "" : "",
        completed_on: "",
        reviewed_by: "",
        reviewed_on: "",
        review_note: "",
      });
      await log(service, user, {
        action: "task_submitted",
        entity_type: "Task",
        entity_id: task.id,
        summary: `${task.title} marked done, waiting for approval`,
      });
      return { task: submitted, next: null, approval_pending: true };
    }

    const patch = { status: data.status };
    if (data.status === "done") {
      patch.completed_on = today();
      patch.outcome = data.outcome ?? task.outcome ?? "";
    }
    if (data.status === "todo") {
      patch.completed_on = "";
      patch.outcome = "";
    }
    if (data.status === "in_progress" && !task.start_date) patch.start_date = today();

    const updated = await service.entities.Task.update(task.id, patch);
    await log(service, user, {
      action: "task_status",
      entity_type: "Task",
      entity_id: task.id,
      summary: `${task.title} → ${STATUS_LABEL[data.status] || data.status}`,
    });

    // Finishing a repeating task puts its next occurrence on the board.
    let next = null;
    if (data.status === "done" && task.recurrence && task.recurrence !== "none") {
      const due = nextDue(task.due_date || today(), task.recurrence);
      if (due && (!task.recurrence_until || due <= task.recurrence_until)) {
        next = await service.entities.Task.create({
          title: task.title,
          description: task.description || "",
          origin: task.origin || "manual",
          category: task.category || "operations",
          status: "todo",
          priority: task.priority || "normal",
          due_date: due,
          start_date: "",
          completed_on: "",
          assignee_id: task.assignee_id || "",
          assignee_name: task.assignee_name || "",
          assignee_email: task.assignee_email || "",
          created_by_name: task.created_by_name || "",
          created_by_email: task.created_by_email || "",
          member_emails: task.member_emails || [],
          client_id: task.client_id || "",
          client_name: task.client_name || "",
          lead_id: task.lead_id || "",
          lead_name: task.lead_name || "",
          job_id: task.job_id || "",
          job_number: task.job_number || "",
          project_id: task.project_id || "",
          project_name: task.project_name || "",
          parent_task_id: "",
          depends_on: [],
          recurrence: task.recurrence,
          recurrence_until: task.recurrence_until || "",
          outcome: "",
          notes: task.notes || "",
        });
      }
    }

    return { task: updated, next: next ? { id: next.id, due_date: next.due_date } : null };
  });

async function approvalPin(service) {
  const found = rows(await service.entities.Setting.filter({ key: "approval_pin" }))[0];
  return found?.value || "";
}

// A due-date move is a request: the date stays put until an admin approves it.
export const requestTaskReschedule = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string(),
      proposed_due_date: z.string().max(40),
      reason: z.string().min(3).max(1000),
    }),
  )
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;
    const user = context.user;
    const task = rows(await service.entities.Task.filter({ id: data.id }))[0];
    if (!task) throw new Error("That task no longer exists.");
    if (!canWorkTask(task, user)) throw deny("You cannot change this task.");
    if (task.reschedule_status === "pending") {
      throw new Error("A date change is already waiting for approval.");
    }
    if (same(data.proposed_due_date, task.due_date)) {
      throw new Error("Choose a different date.");
    }

    const updated = await service.entities.Task.update(task.id, {
      reschedule_status: "pending",
      proposed_due_date: data.proposed_due_date || "",
      reschedule_reason: data.reason.trim(),
      reschedule_submitted_by: user.full_name || user.email || "",
      reschedule_submitted_by_email: user.email || "",
      reschedule_submitted_on: today(),
      reschedule_reviewed_by: "",
      reschedule_reviewed_on: "",
      reschedule_note: "",
    });
    await log(service, user, {
      action: "task_reschedule_requested",
      entity_type: "Task",
      entity_id: task.id,
      summary: `${task.title} · move to ${data.proposed_due_date || "no date"}`,
    });
    return updated;
  });

export const approveTaskReschedule = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string(), pin: z.string().max(8), note: z.string().max(600).optional() }))
  .handler(async ({ data, context }) => {
    const user = context.user;
    if (!can(user, "approvals.review")) throw deny("You cannot approve work.");
    const service = context.getBase44().asServiceRole;
    const expected = await approvalPin(service);
    if (!expected) throw new Error("Set the approval PIN in Settings before approving work.");
    if (String(data.pin) !== expected) throw new Error("That PIN is not right.");

    const task = rows(await service.entities.Task.filter({ id: data.id }))[0];
    if (!task) throw new Error("That task no longer exists.");
    if (task.reschedule_status !== "pending") {
      throw new Error("This task has no date change waiting for approval.");
    }

    const proposed = task.proposed_due_date || "";
    const updated = await service.entities.Task.update(task.id, {
      due_date: proposed,
      reschedule_status: "approved",
      reschedule_reviewed_by: user.full_name || user.email || "",
      reschedule_reviewed_on: today(),
      reschedule_note: data.note || "",
    });

    // The current pipeline task carries the process's next contact date.
    if (task.opportunity_id && task.pipeline_stage) {
      const opportunity = rows(await service.entities.Opportunity.filter({ id: task.opportunity_id }))[0];
      if (opportunity && same(opportunity.stage, task.pipeline_stage)) {
        await service.entities.Opportunity.update(opportunity.id, { next_step_date: proposed });
      }
    }

    await log(service, user, {
      action: "task_reschedule_approved",
      entity_type: "Task",
      entity_id: task.id,
      summary: `${task.title} · moved to ${proposed || "no date"}`,
    });
    return updated;
  });

export const rejectTaskReschedule = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string(), note: z.string().max(600).optional() }))
  .handler(async ({ data, context }) => {
    const user = context.user;
    if (!can(user, "approvals.review")) throw deny("You cannot review work.");
    const service = context.getBase44().asServiceRole;
    const task = rows(await service.entities.Task.filter({ id: data.id }))[0];
    if (!task) throw new Error("That task no longer exists.");
    if (task.reschedule_status !== "pending") {
      throw new Error("This task has no date change waiting for approval.");
    }

    const updated = await service.entities.Task.update(task.id, {
      reschedule_status: "rejected",
      reschedule_reviewed_by: user.full_name || user.email || "",
      reschedule_reviewed_on: today(),
      reschedule_note: data.note || "",
    });
    await log(service, user, {
      action: "task_reschedule_rejected",
      entity_type: "Task",
      entity_id: task.id,
      summary: `${task.title} · date change sent back`,
    });
    return updated;
  });

export const reassignTask = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string(),
      assignee_id: z.string().max(60).optional(),
      assignee_name: z.string().max(120).optional(),
      assignee_email: z.string().max(200).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;
    const user = context.user;
    const task = rows(await service.entities.Task.filter({ id: data.id }))[0];
    if (!task) throw new Error("That task no longer exists.");
    if (!isAdmin(user) && !same(task.created_by_email, user.email)) {
      throw deny("Only the person who created this task, or an admin, can reassign it.");
    }

    const person = await resolvePerson(service, data);
    const updated = await service.entities.Task.update(task.id, person);
    await log(service, user, {
      action: "task_reassigned",
      entity_type: "Task",
      entity_id: task.id,
      summary: `${task.title} → ${person.assignee_name || "Unassigned"}${
        task.assignee_name ? ` (was ${task.assignee_name})` : ""
      }`,
    });
    return updated;
  });

export const deleteTask = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;
    const user = context.user;
    const task = rows(await service.entities.Task.filter({ id: data.id }))[0];
    if (!task) throw new Error("That task no longer exists.");
    if (!isAdmin(user) && !same(task.created_by_email, user.email)) {
      throw deny("Only the person who created this task, or an admin, can delete it.");
    }
    await service.entities.Task.delete(task.id);
    await service.entities.WorkComment.deleteMany({ task_id: task.id });
    await log(service, user, {
      action: "task_deleted",
      entity_type: "Task",
      entity_id: task.id,
      summary: task.title,
    });
    return { ok: true };
  });

/* --------------------------------------------------------------- projects */

export const saveProject = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().optional(),
      name: z.string().min(2).max(160),
      description: z.string().max(4000).optional(),
      status: z.enum(PROJECT_STATUS).optional(),
      owner_id: z.string().max(60).optional(),
      owner_name: z.string().max(120).optional(),
      owner_email: z.string().max(200).optional(),
      contributor_names: z.array(z.string().max(120)).max(20).optional(),
      contributor_emails: z.array(z.string().max(200)).max(20).optional(),
      start_date: z.string().max(40).optional(),
      target_date: z.string().max(40).optional(),
      client_id: z.string().max(60).optional(),
      client_name: z.string().max(200).optional(),
      job_id: z.string().max(60).optional(),
      job_number: z.string().max(60).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;
    const user = context.user;
    const owner = data.owner_id || data.owner_email
      ? await resolvePerson(service, { assignee_id: data.owner_id, assignee_email: data.owner_email })
      : { assignee_id: user.id, assignee_name: user.full_name || "", assignee_email: user.email || "" };

    const links = await resolveLinks(service, data);
    const base = {
      name: data.name.trim(),
      description: data.description || "",
      status: data.status || "active",
      owner_id: owner.assignee_id || "",
      owner_name: owner.assignee_name || "",
      owner_email: owner.assignee_email || "",
      contributor_names: data.contributor_names || [],
      contributor_emails: data.contributor_emails || [],
      start_date: data.start_date || "",
      target_date: data.target_date || "",
      client_id: links.client_id,
      client_name: links.client_name,
      job_id: links.job_id,
      job_number: links.job_number,
    };

    if (data.id) {
      const existing = rows(await service.entities.Project.filter({ id: data.id }))[0];
      if (!existing) throw new Error("That project no longer exists.");
      if (!inProject(existing, user)) throw deny("You cannot change this project.");
      const completed_on =
        base.status === "completed" ? existing.completed_on || today() : existing.completed_on || "";
      const updated = await service.entities.Project.update(existing.id, { ...base, completed_on });
      // Adding or removing a contributor opens or closes the project's tasks.
      await service.entities.Task.updateMany(
        { project_id: existing.id },
        {
          $set: {
            member_emails: [
              ...new Set(
                [base.owner_email, base.created_by_email || existing.created_by_email, ...(base.contributor_emails || [])].filter(
                  Boolean,
                ),
              ),
            ],
          },
        },
      );
      await log(service, user, {
        action: "project_updated",
        entity_type: "Project",
        entity_id: existing.id,
        summary: base.name,
      });
      return updated;
    }

    const created = await service.entities.Project.create({
      ...base,
      created_by_email: user.email || "",
      completed_on: "",
    });
    await log(service, user, {
      action: "project_created",
      entity_type: "Project",
      entity_id: created.id,
      summary: created.name,
    });
    return created;
  });

export const deleteProject = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;
    const user = context.user;
    const project = rows(await service.entities.Project.filter({ id: data.id }))[0];
    if (!project) throw new Error("That project no longer exists.");
    if (!ownsProject(project, user)) throw deny("Only the project owner or an admin can delete it.");

    // The work stays; it simply stops pointing at a project that is gone.
    await service.entities.Task.updateMany(
      { project_id: project.id },
      { $set: { project_id: "", project_name: "" } },
    );
    await service.entities.WorkComment.deleteMany({ project_id: project.id });
    await service.entities.Project.delete(project.id);
    await log(service, user, {
      action: "project_deleted",
      entity_type: "Project",
      entity_id: project.id,
      summary: project.name,
    });
    return { ok: true };
  });

/* --------------------------------------------------------------- updates */

export const addWorkComment = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      task_id: z.string().max(60).optional(),
      project_id: z.string().max(60).optional(),
      body: z.string().min(1).max(4000),
    }),
  )
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;
    const user = context.user;
    if (!data.task_id && !data.project_id) throw new Error("Say which task or project this update belongs to.");

    const participants = new Set([user.email || ""]);
    let summary = "";

    if (data.task_id) {
      const task = rows(await service.entities.Task.filter({ id: data.task_id }))[0];
      if (!task) throw new Error("That task no longer exists.");
      if (!canWorkTask(task, user)) throw deny("You cannot comment on this task.");
      [task.assignee_email, task.created_by_email].filter(Boolean).forEach((email) => participants.add(email));
      summary = `Update on ${task.title}`;
    }
    if (data.project_id) {
      const project = rows(await service.entities.Project.filter({ id: data.project_id }))[0];
      if (!project) throw new Error("That project no longer exists.");
      if (!inProject(project, user)) throw deny("You cannot comment on this project.");
      [project.owner_email, project.created_by_email, ...(project.contributor_emails || [])]
        .filter(Boolean)
        .forEach((email) => participants.add(email));
      summary = summary || `Update on ${project.name}`;
    }

    const comment = await service.entities.WorkComment.create({
      task_id: data.task_id || "",
      project_id: data.project_id || "",
      body: data.body.trim(),
      author_name: user.full_name || user.email || "Team member",
      author_email: user.email || "",
      participant_emails: [...participants],
    });

    await log(service, user, {
      action: "work_comment",
      entity_type: data.task_id ? "Task" : "Project",
      entity_id: data.task_id || data.project_id,
      summary,
    });
    return comment;
  });