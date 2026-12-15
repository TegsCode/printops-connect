import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { can, isAdmin } from "@/lib/permissions";

const rows = (res) => (Array.isArray(res) ? res : res?.items || []);
const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
const deny = (message) => Object.assign(new Error(message), { status: 403 });
const round = (n) => Math.round(Number(n || 0) * 100) / 100;
const today = () => new Date().toISOString().slice(0, 10);
const isClosedStage = (name) => ["won", "lost"].includes(String(name || "").toLowerCase());

const label = (value = "") =>
  String(value)
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const log = (service, user, { action, entity_type, entity_id, summary }) =>
  service.entities.ActivityLog.create({
    actor_name: user?.full_name || "Team member",
    actor_email: user?.email || "",
    action,
    entity_type,
    entity_id: entity_id || "",
    summary,
  });

const canWorkOpportunity = (opportunity, user) =>
  isAdmin(user) ||
  same(opportunity.owner_email, user.email) ||
  same(opportunity.stage_owner_email, user.email) ||
  same(opportunity.created_by_email, user.email);

const canWorkTask = (task, user) =>
  isAdmin(user) || same(task.assignee_email, user.email) || same(task.created_by_email, user.email);

async function resolveOwner(service, data, user) {
  if (data.owner_email !== undefined && !data.owner_email) {
    return { owner_id: "", owner_name: "", owner_email: "" };
  }
  if (data.owner_id) {
    const found = rows(await service.entities.User.filter({ id: data.owner_id }))[0];
    if (found) return { owner_id: found.id, owner_name: found.full_name || "", owner_email: found.email || "" };
  }
  if (data.owner_email) {
    const found = rows(await service.entities.User.filter({ email: data.owner_email }))[0];
    if (found) return { owner_id: found.id, owner_name: found.full_name || "", owner_email: found.email || "" };
    return { owner_id: "", owner_name: data.owner_name || "", owner_email: data.owner_email };
  }
  return {
    owner_id: user?.id || "",
    owner_name: user?.full_name || "",
    owner_email: user?.email || "",
  };
}

async function resolvePipeline(service, data) {
  if (!data.pipeline_id) {
    return { pipeline_id: "", pipeline_name: data.pipeline_name || "", stages: [] };
  }
  const pipeline = rows(await service.entities.Pipeline.filter({ id: data.pipeline_id }))[0];
  if (!pipeline) {
    return { pipeline_id: "", pipeline_name: data.pipeline_name || "", stages: [] };
  }
  return { pipeline_id: pipeline.id, pipeline_name: pipeline.name || "", stages: pipeline.stages || [] };
}

// The people responsible for a stage are set on the pipeline. A stage can
// have one or more, and the person moving the lead can choose which one takes it.
const stageOwners = (stage) => {
  const owners = (stage?.owners || []).filter((owner) => owner?.email);
  if (owners.length) return owners;
  return stage?.owner_email ? [{ email: stage.owner_email, name: stage.owner_name || "" }] : [];
};

async function resolveStageOwner(service, stages, stageName, preferredEmail = "") {
  const stage = (stages || []).find((item) => same(item.name, stageName));
  const owners = stageOwners(stage);
  const chosen = owners.find((owner) => same(owner.email, preferredEmail)) || owners[0];
  if (!chosen) return null;
  const found = rows(await service.entities.User.filter({ email: chosen.email }))[0];
  return {
    stage_owner_id: found?.id || "",
    stage_owner_name: found?.full_name || chosen.name || "",
    stage_owner_email: chosen.email,
  };
}

// An admin can hand the next stage to anyone on the team, even someone who is
// not one of the people set in charge of that stage in the pipeline settings.
async function resolvePerson(service, email, stageOwnerList = []) {
  const chosen = String(email || "").trim();
  if (!chosen) return null;
  const inStage = (stageOwnerList || []).find((owner) => same(owner.email, chosen));
  const found = rows(await service.entities.User.filter({ email: chosen }))[0];
  if (found) {
    return {
      stage_owner_id: found.id,
      stage_owner_name: found.full_name || inStage?.name || "",
      stage_owner_email: found.email,
    };
  }
  if (inStage) {
    return { stage_owner_id: "", stage_owner_name: inStage.name || "", stage_owner_email: inStage.email };
  }
  return null;
}

// Every pipeline process carries one live task for the person who owns it.
// The task is what shows up in their My tasks, and what they finish before
// an admin approves the stage.
async function syncPipelineTask(service, { opportunity, pipeline, stageName, user, mode }) {
  if (!opportunity?.id || !stageName || isClosedStage(stageName)) return null;
  const stages = pipeline?.stages || [];
  const stage = stages.find((item) => same(item.name, stageName));
  const stageOwner = await resolveStageOwner(service, stages, stageName);
  const assignee = {
    assignee_id: opportunity.owner_id || stageOwner?.stage_owner_id || "",
    assignee_name: opportunity.owner_name || stageOwner?.stage_owner_name || "",
    assignee_email: opportunity.owner_email || stageOwner?.stage_owner_email || "",
  };
  if (!assignee.assignee_email && user?.email) {
    assignee.assignee_id = user.id || "";
    assignee.assignee_name = user.full_name || "";
    assignee.assignee_email = user.email || "";
  }
  const pipelineName = pipeline?.name || pipeline?.pipeline_name || "Pipeline";
  const title = `${stage?.task?.trim() || `${pipelineName} · ${stageName}`} — ${
    opportunity.title || "Pipeline process"
  }`.slice(0, 200);
  const description = [
    `Pipeline: ${pipelineName} · ${stageName}`,
    stage?.task ? `What happens here: ${stage.task}` : "",
    opportunity.next_step
      ? `Next contact: ${opportunity.next_step}${opportunity.next_step_date ? ` (${opportunity.next_step_date})` : ""}`
      : "",
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 4000);
  const members = [...new Set([assignee.assignee_email, opportunity.owner_email, user?.email].filter(Boolean))];
  const fields = {
    title,
    description,
    due_date: opportunity.next_step_date || today(),
    ...assignee,
    member_emails: members,
    client_id: opportunity.client_id || "",
    client_name: opportunity.client_name || opportunity.lead_name || opportunity.title || "",
    pipeline_stage: stageName,
    opportunity_id: opportunity.id,
  };
  const live = rows(await service.entities.Task.filter({ opportunity_id: opportunity.id }, { limit: 50 }));
  const existing = live
    .filter((item) => !["done", "cancelled"].includes(item.status))
    .filter((item) => !item.pipeline_stage || same(item.pipeline_stage, stageName))[0];
  const alreadyDone = live.some((item) => item.status === "done" && same(item.pipeline_stage, stageName));
  if (!existing && alreadyDone && mode !== "create") return null;

  if (existing) {
    const patch =
      mode === "assign"
        ? { ...assignee, member_emails: members }
        : mode === "create"
          ? {
              ...fields,
              status: "todo",
              approval_status: "none",
              outcome: "",
              submitted_by: "",
              submitted_by_email: "",
              submitted_on: "",
              reviewed_by: "",
              reviewed_on: "",
              review_note: "",
              advance_stage: true,
              next_stage_owner_id: "",
              next_stage_owner_name: "",
              next_stage_owner_email: "",
            }
          : fields;
    return service.entities.Task.update(existing.id, patch);
  }

  return service.entities.Task.create({
    ...fields,
    origin: "follow_up",
    category: "sales",
    status: "todo",
    priority: "normal",
    start_date: "",
    completed_on: "",
    created_by_name: user?.full_name || "",
    created_by_email: user?.email || "",
    job_id: "",
    job_number: "",
    project_id: "",
    project_name: "",
    parent_task_id: "",
    depends_on: [],
    recurrence: "none",
    recurrence_until: "",
    outcome: "",
    notes: "",
    approval_status: "none",
    submitted_by: "",
    submitted_by_email: "",
    submitted_on: "",
    reviewed_by: "",
    reviewed_on: "",
    review_note: "",
    advance_stage: true,
    next_stage_owner_id: "",
    next_stage_owner_name: "",
    next_stage_owner_email: "",
  });
}

const PipelineProcessInput = z.object({
  id: z.string().optional(),
  lead_id: z.string().max(60).optional(),
  client_id: z.string().max(60).optional(),
  pipeline_id: z.string().min(1).max(60),
  stage: z.string().max(80).optional(),
  owner_email: z.string().max(200).optional(),
  owner_name: z.string().max(120).optional(),
  last_contact: z.string().max(400).optional(),
  last_contact_date: z.string().max(40).optional(),
  next_step: z.string().max(200).optional(),
  next_step_date: z.string().max(40).optional(),
  notes: z.string().max(2000).optional(),
});

async function findProcess(service, { lead_id, client_id }) {
  if (lead_id) {
    const found = rows(await service.entities.Opportunity.filter({ lead_id }, { limit: 1 }))[0];
    if (found) return found;
  }
  if (client_id) {
    return rows(await service.entities.Opportunity.filter({ client_id }, { limit: 1 }))[0] || null;
  }
  return null;
}

const canWorkLead = (lead, user) =>
  isAdmin(user) ||
  !lead.owner_email ||
  same(lead.owner_email, user.email) ||
  same(lead.created_by_email, user.email);

// A lead or client joins one pipeline process. There is no separate deal:
// the process carries the stage, the next contact and who owns it.
export const savePipelineProcess = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(PipelineProcessInput)
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;
    const user = context.user;
    if (!data.lead_id && !data.client_id) throw new Error("Connect a lead or a client to the pipeline.");

    const lead = data.lead_id ? rows(await service.entities.Lead.filter({ id: data.lead_id }))[0] : null;
    if (data.lead_id && !lead) throw new Error("That lead no longer exists.");
    if (lead && !canWorkLead(lead, user)) {
      throw deny("Only its owner or an admin can connect this lead to a pipeline.");
    }

    const clientId = data.client_id || lead?.client_id || "";
    const client = clientId ? rows(await service.entities.Client.filter({ id: clientId }))[0] : null;
    if (data.client_id && !client) throw new Error("That client no longer exists.");

    const pipeline = rows(await service.entities.Pipeline.filter({ id: data.pipeline_id }))[0];
    if (!pipeline) throw new Error("That pipeline no longer exists.");
    const stages = pipeline.stages || [];
    const stage = data.stage || stages[0]?.name || "new";
    const stageOwner = await resolveStageOwner(service, stages, stage);

    const existing = data.id
      ? rows(await service.entities.Opportunity.filter({ id: data.id }))[0]
      : await findProcess(service, { lead_id: data.lead_id, client_id: clientId });
    if (existing && !canWorkOpportunity(existing, user)) {
      throw deny("Only its owner or an admin can change this pipeline.");
    }
    const stageChanged = !existing || !same(existing.stage, stage) || existing.pipeline_id !== pipeline.id;

    const ownerEmail =
      data.owner_email !== undefined
        ? data.owner_email
        : existing?.owner_email || lead?.owner_email || user?.email || "";
    const owner = await resolveOwner(
      service,
      { owner_email: ownerEmail, owner_name: data.owner_name || lead?.owner_name || "" },
      user,
    );

    const title =
      lead?.business_name || lead?.name || client?.business_name || client?.name || pipeline.name || "Pipeline process";
    const source = lead
      ? { source_id: lead.source_id || "", source_name: lead.source_name || "", campaign: lead.campaign || "" }
      : {};
    const payload = {
      title,
      lead_id: lead?.id || "",
      lead_name: lead ? lead.business_name || lead.name || "" : "",
      client_id: client?.id || "",
      client_name: client ? client.business_name || client.name || "" : "",
      pipeline_id: pipeline.id,
      pipeline_name: pipeline.name || "",
      stage,
      ...(stageChanged ? { stage_since: today() } : {}),
      owner_id: owner.owner_id,
      owner_name: owner.owner_name,
      owner_email: owner.owner_email,
      ...(stageOwner || { stage_owner_id: "", stage_owner_name: "", stage_owner_email: "" }),
      ...source,
      last_contact: data.last_contact ?? existing?.last_contact ?? "",
      last_contact_date: data.last_contact_date ?? existing?.last_contact_date ?? "",
      next_step: data.next_step ?? lead?.next_action ?? existing?.next_step ?? "",
      next_step_date: data.next_step_date ?? lead?.next_action_date ?? existing?.next_step_date ?? "",
      notes: data.notes ?? existing?.notes ?? "",
      lost_reason: stage === "lost" ? existing?.lost_reason || "" : "",
    };

    if (existing) {
      const ownerChanged = !same(existing.owner_email, owner.owner_email);
      const owner_history = ownerChanged
        ? [
            ...(existing.owner_history || []),
            {
              from: existing.owner_email || "",
              to: owner.owner_email || "",
              by: user?.email || "",
              at: new Date().toISOString(),
              reason: "Reassigned",
            },
          ]
        : existing.owner_history || [];
      const updated = await service.entities.Opportunity.update(existing.id, { ...payload, owner_history });
      await syncPipelineTask(service, { opportunity: updated, pipeline, stageName: stage, user, mode: "save" });
      await log(service, user, {
        action: "pipeline_updated",
        entity_type: "Opportunity",
        entity_id: updated.id,
        summary: `${updated.title} · ${label(updated.stage)}`,
      });
      return updated;
    }

    const created = await service.entities.Opportunity.create({
      ...payload,
      owner_history: [],
      created_by_email: user?.email || "",
    });
    await syncPipelineTask(service, { opportunity: created, pipeline, stageName: stage, user, mode: "save" });
    await log(service, user, {
      action: "pipeline_connected",
      entity_type: "Opportunity",
      entity_id: created.id,
      summary: `${created.title} · ${pipeline.name} · ${label(created.stage)}`,
    });
    return created;
  });

const PIN_KEY = "approval_pin";

async function pinValue(service) {
  const found = rows(await service.entities.Setting.filter({ key: PIN_KEY }))[0];
  return found?.value || "";
}

// The contact that was due becomes the previous contact, the old one is
// logged, and the next contact is set from what the admin approved.
function contactFields(opportunity, { nextStep, nextContactDate }) {
  const previousStep = opportunity.next_step || "";
  const previousDate = opportunity.next_step_date || "";
  const contact_log = [...(opportunity.contact_log || [])];
  if ((previousStep || previousDate) && (opportunity.last_contact || opportunity.last_contact_date)) {
    contact_log.push({
      note: opportunity.last_contact || "",
      date: opportunity.last_contact_date || "",
      stage: opportunity.stage || "",
      logged_at: new Date().toISOString(),
    });
  }
  return {
    ...(previousStep || previousDate
      ? { last_contact: previousStep, last_contact_date: previousDate }
      : {}),
    next_step: nextStep || "",
    next_step_date: nextContactDate || "",
    contact_log,
  };
}

async function advancePipeline(service, { opportunity, stage, user, note, nextStep, nextContactDate, assignee }) {
  const pipeline = await resolvePipeline(service, { pipeline_id: opportunity.pipeline_id });
  const stages = pipeline.stages || [];
  const currentIndex = stages.findIndex((item) => same(item.name, opportunity.stage));
  const targetIndex = stages.findIndex((item) => same(item.name, stage));
  const closed = isClosedStage(stage);
  if (stages.length && targetIndex < 0) throw new Error("That stage is not part of this pipeline.");
  if (!pipeline.flexible && currentIndex >= 0 && !closed && targetIndex !== currentIndex + 1) {
    throw new Error("This pipeline runs in order. Move it to the next stage.");
  }

  const stageOwner = assignee
    ? {
        stage_owner_id: assignee.owner_id || "",
        stage_owner_name: assignee.owner_name || "",
        stage_owner_email: assignee.owner_email || "",
      }
    : await resolveStageOwner(service, stages, stage);
  const ownerChanged = Boolean(assignee?.owner_email && !same(assignee.owner_email, opportunity.owner_email));
  const owner_history = ownerChanged
    ? [
        ...(opportunity.owner_history || []),
        {
          from: opportunity.owner_email || "",
          to: assignee.owner_email || "",
          by: user?.email || "",
          at: new Date().toISOString(),
          reason: "Stage moved",
        },
      ]
    : opportunity.owner_history || [];
  const updated = await service.entities.Opportunity.update(opportunity.id, {
    stage,
    stage_since: today(),
    lost_reason: String(stage || "").toLowerCase() === "lost" ? note || "" : "",
    ...contactFields(opportunity, { nextStep, nextContactDate }),
    ...(assignee
      ? {
          owner_id: assignee.owner_id || "",
          owner_name: assignee.owner_name || "",
          owner_email: assignee.owner_email || "",
          owner_history,
        }
      : {}),
    ...(stageOwner || { stage_owner_id: "", stage_owner_name: "", stage_owner_email: "" }),
  });
  await log(service, user, {
    action: "pipeline_moved",
    entity_type: "Opportunity",
    entity_id: opportunity.id,
    summary: `${opportunity.title} → ${label(stage)}${note ? ` · ${note}` : ""}`,
  });
  return updated;
}

// The next stage and its people are read live from the pipeline, so the person
// sending the task and the admin approving it both choose from current settings.
export const getPipelineTaskStageOptions = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ task_id: z.string() }))
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;
    const user = context.user;
    const task = rows(await service.entities.Task.filter({ id: data.task_id }))[0];
    if (!task) throw new Error("That task no longer exists.");
    if (!canWorkTask(task, user)) throw deny("You cannot view this task.");
    if (!task.opportunity_id) {
      return { current_stage: "", next_stage: "", owners: [], saved_advance: true, saved_owner_email: "" };
    }
    const opportunity = rows(await service.entities.Opportunity.filter({ id: task.opportunity_id }))[0];
    if (!opportunity) {
      return {
        current_stage: "",
        next_stage: "",
        owners: [],
        saved_advance: task.advance_stage !== false,
        saved_owner_email: task.next_stage_owner_email || "",
      };
    }
    const pipeline = await resolvePipeline(service, { pipeline_id: opportunity.pipeline_id });
    const stages = pipeline.stages || [];
    const currentIndex = stages.findIndex((item) => same(item.name, opportunity.stage));
    const next = currentIndex >= 0 ? stages[currentIndex + 1] : null;
    return {
      current_stage: opportunity.stage,
      next_stage: next?.name || "",
      owners: stageOwners(next).map((owner) => ({ email: owner.email, name: owner.name || "" })),
      saved_advance: task.advance_stage !== false,
      saved_owner_email: task.next_stage_owner_email || "",
    };
  });

// The assignee finishes the task; an admin clears it; only then does the
// process move and the contact log roll forward.
export const approvePipelineTask = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      task_id: z.string(),
      pin: z.string().max(8),
      note: z.string().max(600).optional(),
      next_contact_date: z.string().max(40).optional(),
      advance_stage: z.boolean().optional(),
      next_stage_owner_id: z.string().max(60).optional(),
      next_stage_owner_name: z.string().max(120).optional(),
      next_stage_owner_email: z.string().max(200).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const user = context.user;
    if (!can(user, "approvals.review")) throw deny("You cannot approve work.");
    const service = context.getBase44().asServiceRole;
    const expected = await pinValue(service);
    if (!expected) throw new Error("Set the approval PIN in Settings before approving work.");
    if (String(data.pin) !== expected) throw new Error("That PIN is not right.");

    const task = rows(await service.entities.Task.filter({ id: data.task_id }))[0];
    if (!task) throw new Error("That task no longer exists.");
    if (task.approval_status !== "pending") throw new Error("This task is not waiting for approval.");

    let opportunity = task.opportunity_id
      ? rows(await service.entities.Opportunity.filter({ id: task.opportunity_id }))[0]
      : null;
    const pipeline = opportunity ? await resolvePipeline(service, { pipeline_id: opportunity.pipeline_id }) : null;
    const stages = pipeline?.stages || [];
    const currentIndex = opportunity ? stages.findIndex((item) => same(item.name, opportunity.stage)) : -1;
    const next = opportunity && currentIndex >= 0 ? stages[currentIndex + 1] : null;
    const nextContactDate = String(data.next_contact_date ?? task.next_contact_date ?? "").trim();
    if (opportunity && !nextContactDate) {
      throw new Error("Choose the next contact date before approving.");
    }
    const nextContactText = String(task.next_contact_text ?? "").trim();
    const nextStepText = nextContactText || next?.task?.trim() || next?.name || "Follow up";
    const shouldAdvance = data.advance_stage !== undefined ? data.advance_stage : task.advance_stage !== false;
    const moving = Boolean(opportunity && shouldAdvance && next?.name);
    const owners = next ? stageOwners(next) : [];
    const requestedEmail = String(data.next_stage_owner_email ?? task.next_stage_owner_email ?? "").trim();
    const requestedPerson = moving && requestedEmail ? await resolvePerson(service, requestedEmail, owners) : null;
    const chosenEmail = moving
      ? requestedPerson
        ? requestedEmail
        : owners.length === 1
          ? owners[0].email
          : ""
      : "";
    const chosenOwner = chosenEmail ? await resolvePerson(service, chosenEmail, owners) : null;
    const assignee = chosenOwner
      ? {
          owner_id: chosenOwner.stage_owner_id,
          owner_name: chosenOwner.stage_owner_name,
          owner_email: chosenOwner.stage_owner_email,
        }
      : null;

    if (moving) {
      opportunity = await advancePipeline(service, {
        opportunity,
        stage: next.name,
        user,
        note: data.note || "",
        nextStep: nextStepText,
        nextContactDate,
        assignee,
      });
    } else if (opportunity) {
      opportunity = await service.entities.Opportunity.update(
        opportunity.id,
        contactFields(opportunity, { nextStep: nextContactText || "Follow up", nextContactDate }),
      );
    }

    const updatedTask = await service.entities.Task.update(task.id, {
      status: "done",
      completed_on: today(),
      approval_status: "approved",
      outcome: task.outcome || data.note || "",
      next_contact_date: nextContactDate,
      advance_stage: moving,
      next_stage_owner_id: assignee?.owner_id || "",
      next_stage_owner_name: assignee?.owner_name || "",
      next_stage_owner_email: assignee?.owner_email || "",
      reviewed_by: user.full_name || user.email || "",
      reviewed_on: today(),
      review_note: data.note || "",
    });

    if (opportunity) {
      const taskStage = moving ? next.name : opportunity.stage;
      if (!isClosedStage(taskStage)) {
        await syncPipelineTask(service, {
          opportunity,
          pipeline,
          stageName: taskStage,
          user,
          mode: "create",
        });
      }
    }

    await log(service, user, {
      action: "pipeline_task_approved",
      entity_type: "Task",
      entity_id: task.id,
      summary: `${task.title} approved${moving ? ` · moved to ${label(next.name)}` : " · stage kept"}`,
    });
    return {
      task: updatedTask,
      opportunity,
      moved: moving,
      moved_to: moving ? next.name : "",
      assigned_to: assignee?.owner_name || assignee?.owner_email || "",
    };
  });

export const rejectPipelineTask = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ task_id: z.string(), note: z.string().max(600).optional() }))
  .handler(async ({ data, context }) => {
    const user = context.user;
    if (!can(user, "approvals.review")) throw deny("You cannot review work.");
    const service = context.getBase44().asServiceRole;
    const task = rows(await service.entities.Task.filter({ id: data.task_id }))[0];
    if (!task) throw new Error("That task no longer exists.");
    if (task.approval_status !== "pending") throw new Error("This task is not waiting for approval.");
    const updated = await service.entities.Task.update(task.id, {
      status: "in_progress",
      approval_status: "rejected",
      reviewed_by: user.full_name || user.email || "",
      reviewed_on: today(),
      review_note: data.note || "",
    });
    await log(service, user, {
      action: "pipeline_task_rejected",
      entity_type: "Task",
      entity_id: task.id,
      summary: `${task.title} sent back`,
    });
    return updated;
  });

export const assignPipelineOwner = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string(), owner_email: z.string().min(3).max(200) }))
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;
    const user = context.user;
    const existing = rows(await service.entities.Opportunity.filter({ id: data.id }))[0];
    if (!existing) throw new Error("That pipeline no longer exists.");
    if (!canWorkOpportunity(existing, user)) throw deny("Only its owner or an admin can assign this pipeline.");
    const owner = await resolveOwner(service, { owner_email: data.owner_email }, user);
    const owner_history = [
      ...(existing.owner_history || []),
      {
        from: existing.owner_email || "",
        to: owner.owner_email || "",
        by: user?.email || "",
        at: new Date().toISOString(),
        reason: "Recommended assignee",
      },
    ];
    const updated = await service.entities.Opportunity.update(existing.id, { ...owner, owner_history });
    const pipeline = await resolvePipeline(service, { pipeline_id: existing.pipeline_id });
    await syncPipelineTask(service, { opportunity: updated, pipeline, stageName: existing.stage, user, mode: "assign" });
    await log(service, user, {
      action: "pipeline_assigned",
      entity_type: "Opportunity",
      entity_id: updated.id,
      summary: `${updated.title} assigned to ${owner.owner_name || owner.owner_email}`,
    });
    return updated;
  });