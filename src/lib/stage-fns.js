import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { can, isAdmin, isMyStage } from "@/lib/permissions";

const rows = (res) => (Array.isArray(res) ? res : res?.items || []);
const today = () => new Date().toISOString().slice(0, 10);
const deny = (message) => Object.assign(new Error(message), { status: 403 });
const PIN_KEY = "approval_pin";

const jobView = (job) => ({
  id: job.id,
  job_number: job.job_number,
  product: job.product,
  client_name: job.client_name,
  client_id: job.client_id,
  due_date: job.due_date || "",
  priority: job.priority || "normal",
  status: job.status,
  current_stage: job.current_stage || "",
  workflow_name: job.workflow_name || "",
  notes: job.notes || "",
});

// Everything on this person's plate: the stages an admin gave them.
export const listMyWork = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const jobs = rows(await context.getBase44().asServiceRole.entities.Job.list("-created_date", 300));
    return jobs
      .map((job) => {
        const mine = (job.stages || [])
          .map((stage, index) => ({ ...stage, index }))
          .filter((stage) => isMyStage(stage, context.user));
        return mine.length ? { ...jobView(job), stages: mine } : null;
      })
      .filter(Boolean);
  });

// A stage is finished by one click; an admin then clears it.
export const submitStage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ job_id: z.string(), index: z.number().min(0).max(60) }))
  .handler(async ({ data, context }) => {
    const user = context.user;
    const service = context.getBase44().asServiceRole;
    const job = rows(await service.entities.Job.filter({ id: data.job_id }))[0];
    if (!job) throw new Error("Job not found.");
    const stages = [...(job.stages || [])];
    const stage = { ...(stages[data.index] || {}) };
    if (!stage.name) throw new Error("That stage no longer exists.");
    if (!isAdmin(user) && !isMyStage(stage, user) && !can(user, "stages.move_any")) {
      throw deny("This stage is not assigned to you.");
    }
    if (stage.status === "awaiting_approval") throw new Error("This stage is already waiting for approval.");
    if (stage.status === "completed") throw new Error("This stage is already done.");

    stage.status = "awaiting_approval";
    stage.started_on = stage.started_on || today();
    stage.submitted_by = user.full_name || user.email || "Staff";
    stage.submitted_by_email = user.email || "";
    stage.submitted_on = today();
    stages[data.index] = stage;

    await service.entities.Job.update(job.id, {
      stages,
      status: "awaiting_approval",
      current_stage: stage.name,
    });
    await service.entities.ActivityLog.create({
      actor_name: user.full_name || "Staff",
      actor_email: user.email || "",
      action: "stage_submitted",
      entity_type: "Job",
      entity_id: job.id,
      summary: `${job.job_number} · ${stage.name} marked done, waiting for approval`,
    });
    return { ok: true };
  });

async function pinValue(service) {
  const found = rows(await service.entities.Setting.filter({ key: PIN_KEY }))[0];
  return found?.value || "";
}

export const getApprovalPinStatus = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    if (!isAdmin(context.user)) throw deny("Only an admin can see the approval PIN.");
    return { set: Boolean(await pinValue(context.getBase44().asServiceRole)) };
  });

export const saveApprovalPin = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      pin: z.string().regex(/^\d{4}$/, "Use four digits."),
      current_pin: z.string().max(8).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) throw deny("Only an admin can set the approval PIN.");
    const service = context.getBase44().asServiceRole;
    const found = rows(await service.entities.Setting.filter({ key: PIN_KEY }))[0];
    // Changing an existing PIN needs the one already in use.
    if (found?.value && String(data.current_pin || "") !== String(found.value)) {
      throw new Error("The current PIN is not right.");
    }
    if (found) await service.entities.Setting.update(found.id, { value: data.pin });
    else await service.entities.Setting.create({ key: PIN_KEY, value: data.pin });
    return { ok: true };
  });

export const approveStage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({ job_id: z.string(), index: z.number().min(0).max(60), pin: z.string().max(8), note: z.string().max(600).optional() }),
  )
  .handler(async ({ data, context }) => {
    const user = context.user;
    if (!can(user, "approvals.review")) throw deny("You cannot approve work.");
    const service = context.getBase44().asServiceRole;
    const expected = await pinValue(service);
    if (!expected) throw new Error("Set the approval PIN in Settings before approving work.");
    if (String(data.pin) !== expected) throw new Error("That PIN is not right.");

    const job = rows(await service.entities.Job.filter({ id: data.job_id }))[0];
    if (!job) throw new Error("Job not found.");
    const stages = [...(job.stages || [])];
    const stage = { ...(stages[data.index] || {}) };
    stage.status = "completed";
    stage.started_on = stage.started_on || today();
    stage.completed_on = today();
    stage.review_note = data.note || "";
    stage.reviewed_by = user.full_name || user.email || "Admin";
    stage.reviewed_on = today();
    stages[data.index] = stage;

    // The next stage starts the moment this one is cleared.
    const nextIndex = stages.findIndex((s) => s.status !== "completed");
    if (nextIndex >= 0 && stages[nextIndex].status === "pending") {
      stages[nextIndex] = { ...stages[nextIndex], status: "in_progress", started_on: stages[nextIndex].started_on || today() };
    }
    const allDone = stages.every((s) => s.status === "completed");

    await service.entities.Job.update(job.id, {
      stages,
      status: allDone ? "ready" : "in_production",
      current_stage: allDone ? "Completed" : stages[nextIndex]?.name || stage.name,
      delivery_status: allDone ? "ready_for_collection" : job.delivery_status,
    });
    await service.entities.ActivityLog.create({
      actor_name: user.full_name || "Admin",
      actor_email: user.email || "",
      action: "stage_approved",
      entity_type: "Job",
      entity_id: job.id,
      summary: `${job.job_number} · ${stage.name} approved`,
    });
    return { ok: true };
  });

export const rejectStage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ job_id: z.string(), index: z.number().min(0).max(60), note: z.string().max(600).optional() }))
  .handler(async ({ data, context }) => {
    const user = context.user;
    if (!can(user, "approvals.review")) throw deny("You cannot reject work.");
    const service = context.getBase44().asServiceRole;
    const job = rows(await service.entities.Job.filter({ id: data.job_id }))[0];
    if (!job) throw new Error("Job not found.");
    const stages = [...(job.stages || [])];
    const stage = { ...(stages[data.index] || {}) };
    stage.status = "in_progress";
    stage.completed_on = "";
    stage.review_note = data.note || "";
    stage.reviewed_by = user.full_name || user.email || "Admin";
    stage.reviewed_on = today();
    stages[data.index] = stage;

    await service.entities.Job.update(job.id, { stages, status: "in_production", current_stage: stage.name });
    await service.entities.ActivityLog.create({
      actor_name: user.full_name || "Admin",
      actor_email: user.email || "",
      action: "stage_rejected",
      entity_type: "Job",
      entity_id: job.id,
      summary: `${job.job_number} · ${stage.name} sent back${data.note ? ` — ${data.note}` : ""}`,
    });
    return { ok: true };
  });