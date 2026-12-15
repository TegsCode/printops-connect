import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { can } from "@/lib/permissions";
import { rankMatches, normalize } from "@/lib/clientGraph";

const rows = (res) => (Array.isArray(res) ? res : res?.items || []);
const round = (n) => Math.round(Number(n || 0) * 100) / 100;

const line = (account, debit = 0, credit = 0) => ({
  account_id: account?.id,
  account_code: account?.code,
  account_name: account?.name,
  debit: round(debit),
  credit: round(credit),
});

async function accountsMap(base44) {
  const list = rows(await base44.entities.Account.list("-created_date", 200));
  const map = {};
  list.forEach((a) => {
    map[a.code] = a;
  });
  return map;
}

async function postEntry(base44, { date, description, reference, source, source_id, lines, user }) {
  const total_debit = round(lines.reduce((s, l) => s + Number(l.debit || 0), 0));
  const total_credit = round(lines.reduce((s, l) => s + Number(l.credit || 0), 0));
  if (!lines.length || Math.abs(total_debit - total_credit) > 0.01) {
    throw new Error("This entry does not balance, so it was not posted.");
  }
  const count = await base44.entities.JournalEntry.count({});
  return base44.entities.JournalEntry.create({
    entry_number: `JE-${1000 + count + 1}`,
    date,
    description,
    reference: reference || "",
    source: source || "manual",
    source_id: source_id || "",
    lines,
    total_debit,
    total_credit,
    created_by_name: user?.full_name || user?.email || "",
  });
}

async function logActivity(base44, user, { action, entity_type, entity_id, summary }) {
  return base44.entities.ActivityLog.create({
    actor_name: user?.full_name || "Team member",
    actor_email: user?.email || "",
    action,
    entity_type,
    entity_id: entity_id || "",
    summary,
  });
}

const DEFAULT_STAGES = ["Design", "Plate making", "Printing", "Finishing", "Quality control", "Ready"];

async function resolveWorkflow(base44, workflowId, product, category) {
  if (workflowId) {
    const found = rows(await base44.entities.WorkflowTemplate.filter({ id: workflowId }))[0];
    if (found) return found;
  }
  const all = rows(await base44.entities.WorkflowTemplate.list("-created_date", 100));
  return (
    all.find((w) => normalize(w.product) === normalize(product)) ||
    all.find((w) => normalize(w.product) === normalize(category)) ||
    null
  );
}

/* ---------------------------------------------------------------- clients */

export const suggestClients = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      name: z.string().max(200).optional(),
      phone: z.string().max(40).optional(),
      email: z.string().max(200).optional(),
      address: z.string().max(300).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const probe = { name: data.name || "", phone: data.phone || "", email: data.email || "", address: data.address || "" };
    if (!normalize(probe.name) && !probe.phone) return { profiles: [], mentions: [] };

    const [clientList, mentionList] = await Promise.all([
      base44.entities.Client.list("-created_date", 400),
      base44.entities.ClientMention.filter({ status: "unresolved" }, { limit: 200 }),
    ]);

    const profiles = rankMatches(probe, rows(clientList), 5).map(({ client, score }) => ({
      id: client.id,
      name: client.name,
      business_name: client.business_name || "",
      label: client.business_name || client.name,
      client_type: client.client_type || "business",
      phone: client.phone || "",
      email: client.email || "",
      address: client.address || "",
      job_count: client.job_count || 0,
      total_paid: client.total_paid || 0,
      outstanding: client.outstanding || 0,
      score: Math.round(score * 100),
    }));

    const mentions = rankMatches(probe, rows(mentionList).map((m) => ({ ...m, name: m.raw_name, business_name: m.raw_name })), 4)
      .filter(({ client }) => !profiles.some((p) => normalize(p.label) === normalize(client.raw_name)))
      .map(({ client, score }) => ({
        id: client.id,
        raw_name: client.raw_name,
        phone: client.phone || "",
        times_seen: client.times_seen || 1,
        score: Math.round(score * 100),
      }));

    return { profiles, mentions };
  });

export const promoteMention = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ mention_id: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const user = context.user;
    const mention = rows(await base44.entities.ClientMention.filter({ id: data.mention_id }))[0];
    if (!mention) throw new Error("That entry no longer exists.");

    const client = await base44.entities.Client.create({
      name: mention.raw_name,
      business_name: mention.raw_name,
      client_type: "business",
      phone: mention.phone || "",
      email: mention.email || "",
      address: mention.address || "",
      aliases: [mention.raw_name],
      mention_count: mention.times_seen || 1,
      status: "active",
      last_activity: new Date().toISOString().slice(0, 10),
    });

    const siblings = rows(await base44.entities.ClientMention.filter({ status: "unresolved" })).filter(
      (m) => normalize(m.raw_name) === normalize(mention.raw_name),
    );
    await Promise.all(
      siblings.map((m) =>
        base44.entities.ClientMention.update(m.id, { client_id: client.id, status: "promoted" }),
      ),
    );
    await logActivity(base44, user, {
      action: "client_created",
      entity_type: "Client",
      entity_id: client.id,
      summary: `Profile created for ${client.business_name}`,
    });
    return client;
  });

export const linkMention = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ mention_id: z.string(), client_id: z.string() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const user = context.user;
    const mention = rows(await base44.entities.ClientMention.filter({ id: data.mention_id }))[0];
    if (!mention) throw new Error("That entry no longer exists.");
    const client = rows(await base44.entities.Client.filter({ id: data.client_id }))[0];
    if (!client) throw new Error("That client profile no longer exists.");

    const aliases = Array.from(new Set([...(client.aliases || []), mention.raw_name]));
    const updated = await base44.entities.Client.update(client.id, {
      aliases,
      mention_count: (client.mention_count || 1) + 1,
      ...(mention.phone && !client.phone ? { phone: mention.phone } : {}),
      ...(mention.email && !client.email ? { email: mention.email } : {}),
      ...(mention.address && !client.address ? { address: mention.address } : {}),
    });
    await base44.entities.ClientMention.update(mention.id, {
      client_id: client.id,
      status: "linked",
      last_seen: new Date().toISOString().slice(0, 10),
    });
    await logActivity(base44, user, {
      action: "mention_linked",
      entity_type: "ClientMention",
      entity_id: mention.id,
      summary: `${mention.raw_name} linked to ${client.business_name || client.name}`,
    });
    return updated;
  });

export const logTypedName = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ name: z.string().min(2).max(200), phone: z.string().max(40).optional() }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const stamp = new Date().toISOString().slice(0, 10);
    const existing = rows(await base44.entities.ClientMention.filter({ raw_name: data.name }))[0];
    if (existing) {
      return base44.entities.ClientMention.update(existing.id, {
        times_seen: (existing.times_seen || 1) + 1,
        last_seen: stamp,
      });
    }
    return base44.entities.ClientMention.create({
      raw_name: data.name,
      phone: data.phone || "",
      source: "job",
      status: "unresolved",
      times_seen: 1,
      last_seen: stamp,
    });
  });

export const saveClient = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().optional(),
      name: z.string().min(1).max(200),
      business_name: z.string().max(200).optional(),
      client_type: z.enum(["business", "individual"]).optional(),
      phone: z.string().max(40).optional(),
      alt_phone: z.string().max(40).optional(),
      email: z.string().max(200).optional(),
      address: z.string().max(300).optional(),
      city: z.string().max(120).optional(),
      notes: z.string().max(4000).optional(),
      tags: z.array(z.string().max(40)).max(12).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const user = context.user;
    const { id, ...fields } = data;
    if (id && context.user.role !== "admin" && !can(context.user, "clients.edit")) {
      throw Object.assign(new Error("You do not have permission to edit client profiles."), { status: 403 });
    }
    if (id) {
      const updated = await base44.entities.Client.update(id, fields);
      await logActivity(base44, user, {
        action: "client_updated",
        entity_type: "Client",
        entity_id: id,
        summary: `Updated ${fields.business_name || fields.name}`,
      });
      return updated;
    }
    const created = await base44.entities.Client.create({
      ...fields,
      aliases: [fields.business_name || fields.name],
      mention_count: 1,
      status: "active",
      last_activity: new Date().toISOString().slice(0, 10),
    });
    await logActivity(base44, user, {
      action: "client_created",
      entity_type: "Client",
      entity_id: created.id,
      summary: `New client ${created.business_name || created.name}`,
    });
    return created;
  });

export const mergeClients = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      keep_id: z.string(),
      merge_ids: z.array(z.string().max(60)).min(1).max(20),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const user = context.user;
    if (context.user.role !== "admin") {
      throw Object.assign(new Error("Only an admin can merge client profiles."), { status: 403 });
    }

    const ids = Array.from(new Set([data.keep_id, ...data.merge_ids]));
    const found = rows(await base44.entities.Client.filter({ id: { $in: ids } }));
    const keep = found.find((c) => c.id === data.keep_id);
    if (!keep) throw new Error("That profile no longer exists.");
    const drop = found.filter((c) => c.id !== keep.id);
    if (!drop.length) throw new Error("There is nothing to merge into this profile.");

    const keepName = keep.business_name || keep.name;
    const aliases = new Set([...(keep.aliases || []), keep.name, keep.business_name].filter(Boolean));
    drop.forEach((client) => {
      [client.name, client.business_name, ...(client.aliases || [])].filter(Boolean).forEach((alias) => aliases.add(alias));
    });

    // Nothing typed on the other profiles is thrown away: every phone number,
    // email, address, tag and note moves onto the profile being kept.
    const phones = [];
    const collectPhones = (client) => {
      [client.phone, client.alt_phone]
        .filter(Boolean)
        .forEach((value) =>
          String(value)
            .split(/[,;]/)
            .forEach((part) => {
              const phone = part.trim();
              if (phone && !phones.includes(phone)) phones.push(phone);
            }),
        );
    };
    collectPhones(keep);
    drop.forEach(collectPhones);
    const firstPhone = keep.phone || phones[0] || "";
    const extraPhones = phones.filter((phone) => phone !== firstPhone).join(", ");
    const email = keep.email || drop.find((client) => client.email)?.email || "";
    const address = keep.address || drop.find((client) => client.address)?.address || "";
    const city = keep.city || drop.find((client) => client.city)?.city || "";
    const tags = Array.from(new Set([...(keep.tags || []), ...drop.flatMap((client) => client.tags || [])]));
    const notes = [keep.notes, ...drop.map((client) => client.notes)].filter(Boolean).join("\n").slice(0, 4000);
    const lastActivity =
      [keep, ...drop]
        .map((client) => client.last_activity)
        .filter(Boolean)
        .sort()
        .pop() || new Date().toISOString().slice(0, 10);
    const mentionCount = [keep, ...drop].reduce((sum, client) => sum + Number(client.mention_count || 1), 0);

    const dropIds = drop.map((c) => c.id);
    await base44.entities.Job.updateMany(
      { client_id: { $in: dropIds } },
      { $set: { client_id: keep.id, client_name: keepName } },
    );
    await base44.entities.Payment.updateMany(
      { client_id: { $in: dropIds } },
      { $set: { client_id: keep.id, client_name: keepName } },
    );
    await base44.entities.ClientMention.updateMany(
      { client_id: { $in: dropIds } },
      { $set: { client_id: keep.id, status: "linked" } },
    );

    const [jobPage, paymentPage] = await Promise.all([
      base44.entities.Job.filter({ client_id: keep.id }, { limit: 500 }),
      base44.entities.Payment.filter({ client_id: keep.id }, { limit: 500 }),
    ]);
    const jobs = rows(jobPage);
    const payments = rows(paymentPage);

    const updated = await base44.entities.Client.update(keep.id, {
      aliases: [...aliases],
      phone: firstPhone,
      alt_phone: extraPhones,
      email,
      address,
      city,
      tags,
      notes,
      mention_count: mentionCount,
      job_count: jobs.length,
      total_billed: round(jobs.reduce((s, j) => s + Number(j.total_value || 0), 0)),
      total_paid: round(payments.reduce((s, p) => s + Number(p.amount || 0), 0)),
      outstanding: round(jobs.reduce((s, j) => s + Number(j.balance || 0), 0)),
      last_activity: lastActivity,
    });

    await base44.entities.Client.deleteMany({ id: { $in: dropIds } });

    await logActivity(base44, user, {
      action: "clients_merged",
      entity_type: "Client",
      entity_id: keep.id,
      summary: `${drop.map((c) => c.business_name || c.name).join(", ")} merged into ${keepName}`,
    });

    return updated;
  });

// A set the shop said is not the same customer is remembered, so it is never
// suggested again.
export const dismissMerge = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      client_ids: z.array(z.string().max(60)).min(2).max(20),
      client_names: z.string().max(600).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    if (context.user.role !== "admin") {
      throw Object.assign(new Error("Only an admin can dismiss a merge suggestion."), { status: 403 });
    }
    return context.getBase44().entities.MergeDismissal.create({
      client_ids: Array.from(new Set(data.client_ids)).sort(),
      client_names: data.client_names || "",
      dismissed_by: context.user?.full_name || context.user?.email || "",
    });
  });

/* ------------------------------------------------------------------- jobs */

export const createJob = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      client: z.object({
        id: z.string().optional(),
        name: z.string().min(1).max(200),
        business_name: z.string().max(200).optional(),
        client_type: z.enum(["business", "individual"]).optional(),
        phone: z.string().max(40).optional(),
        email: z.string().max(200).optional(),
        address: z.string().max(300).optional(),
      }),
      job: z.object({
        category: z.string().max(120).optional(),
        product: z.string().min(1).max(200),
        spec_summary: z.string().max(500).optional(),
        quantity: z.number().min(1).max(10_000_000),
        unit_price: z.number().min(0).max(1_000_000_000),
        due_date: z.string().max(40).optional(),
        priority: z.enum(["normal", "rush"]).optional(),
        notes: z.string().max(4000).optional(),
        workflow_id: z.string().optional(),
        order_ref: z.string().max(60).optional(),
        assigned_staff: z.array(z.string().max(120)).max(10).optional(),
      }),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const user = context.user;
    const today = new Date().toISOString().slice(0, 10);

    let client = data.client.id
      ? rows(await base44.entities.Client.filter({ id: data.client.id }))[0]
      : null;

    if (!client) {
      client = await base44.entities.Client.create({
        name: data.client.name,
        business_name: data.client.business_name || data.client.name,
        client_type: data.client.client_type || "business",
        phone: data.client.phone || "",
        email: data.client.email || "",
        address: data.client.address || "",
        aliases: [data.client.business_name || data.client.name],
        mention_count: 1,
        status: "active",
        last_activity: today,
      });
    }

    // A name typed differently from the profile it was matched to becomes an
    // alias, so next time it is recognised straight away.
    const typedName = data.client.business_name || data.client.name;
    if (client && typedName && normalize(typedName) !== normalize(client.business_name || client.name)) {
      const aliases = Array.from(new Set([...(client.aliases || []), typedName]));
      await base44.entities.Client.update(client.id, {
        aliases,
        mention_count: (client.mention_count || 1) + 1,
      });
    }

    const workflow = await resolveWorkflow(base44, data.job.workflow_id, data.job.product, data.job.category);
    const workflowStages = (workflow?.stages || []).filter((s) => s.name);
    // Every stage can take a vendor unless the workflow unticked it in Settings.
    const stages = workflowStages.length
      ? workflowStages.map((s) => ({ name: s.name, vendor_allowed: s.vendor_allowed !== false }))
      : DEFAULT_STAGES.map((name) => ({ name, vendor_allowed: true }));

    const jobCount = await base44.entities.Job.count({});
    const job = await base44.entities.Job.create({
      job_number: `JB-${1000 + jobCount + 1}`,
      order_ref: data.job.order_ref || "",
      client_id: client.id,
      client_name: client.business_name || client.name,
      date_received: today,
      category: data.job.category || "",
      product: data.job.product,
      spec_summary: data.job.spec_summary || "",
      quantity: data.job.quantity,
      unit_price: data.job.unit_price,
      total_value: round(data.job.quantity * data.job.unit_price),
      amount_invoiced: round(data.job.quantity * data.job.unit_price),
      amount_paid: 0,
      balance: round(data.job.quantity * data.job.unit_price),
      direct_costs: 0,
      due_date: data.job.due_date || "",
      status: "received",
      current_stage: stages[0].name,
      workflow_name: workflow?.name || "Standard",
      stages: stages.map(({ name, vendor_allowed }) => ({
        name,
        vendor_allowed,
        status: "pending",
        assignee: "",
        vendor_name: "",
        cost: 0,
        started_on: "",
        completed_on: "",
        notes: "",
      })),
      assigned_staff: data.job.assigned_staff || [],
      priority: data.job.priority || "normal",
      notes: data.job.notes || "",
      attachments: [],
      created_by_name: user?.full_name || user?.email || "",
    });

    const accounts = await accountsMap(base44);
    if (accounts["1100"] && accounts["4010"]) {
      await postEntry(base44, {
        date: today,
        description: `Invoice ${job.job_number} — ${client.business_name || client.name}`,
        reference: job.job_number,
        source: "invoice",
        source_id: job.id,
        lines: [line(accounts["1100"], job.total_value, 0), line(accounts["4010"], 0, job.total_value)],
        user,
      });
    }

    await base44.entities.Client.update(client.id, {
      job_count: (client.job_count || 0) + 1,
      total_billed: round((client.total_billed || 0) + job.total_value),
      outstanding: round((client.outstanding || 0) + job.total_value),
      last_activity: today,
    });

    await logActivity(base44, user, {
      action: "job_created",
      entity_type: "Job",
      entity_id: job.id,
      summary: `${job.job_number} · ${job.product} for ${job.client_name}`,
    });

    return job;
  });

export const updateJobStage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      job_id: z.string(),
      index: z.number().min(0).max(60),
      status: z.enum(["pending", "in_progress", "awaiting_approval", "awaiting_materials", "outsourced", "completed", "redo", "on_hold"]),
      assignee: z.string().max(120).optional(),
      assignee_email: z.string().max(200).optional(),
      vendor_name: z.string().max(160).optional(),
      cost: z.number().min(0).optional(),
      notes: z.string().max(1000).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    if (context.user.role !== "admin") {
      throw Object.assign(new Error("Only an admin can change a stage directly."), { status: 403 });
    }
    const job = rows(await base44.entities.Job.filter({ id: data.job_id }))[0];
    if (!job) throw new Error("Job not found.");
    const stages = [...(job.stages || [])];
    const stage = { ...(stages[data.index] || { name: "Stage" }) };
    const today = new Date().toISOString().slice(0, 10);

    // "redo" reopens a finished stage so its work can be done again.
    stage.status = data.status === "redo" ? "in_progress" : data.status;
    if (data.status === "redo") stage.completed_on = "";
    if (data.assignee !== undefined) stage.assignee = data.assignee;
    if (data.assignee_email !== undefined) stage.assignee_email = data.assignee_email;
    if (data.vendor_name !== undefined) stage.vendor_name = data.vendor_name;
    if (data.cost !== undefined) stage.cost = data.cost;
    if (data.notes !== undefined) stage.notes = data.notes;
    if (data.status === "in_progress" && !stage.started_on) stage.started_on = today;
    if (data.status === "completed") {
      stage.started_on = stage.started_on || today;
      stage.completed_on = today;
    }
    stages[data.index] = stage;

    // Finishing a stage starts the next one, so nobody has to set it by hand.
    if (data.status === "completed") {
      const following = stages.findIndex((s) => s.status !== "completed");
      if (following >= 0 && stages[following].status === "pending") {
        stages[following] = {
          ...stages[following],
          status: "in_progress",
          started_on: stages[following].started_on || today,
        };
      }
    }

    const nextOpen = stages.find((s) => s.status !== "completed");
    const allDone = stages.every((s) => s.status === "completed");
    const waitingApproval = stages.some((s) => s.status === "awaiting_approval");

    await base44.entities.Job.update(job.id, {
      stages,
      current_stage: allDone ? "Completed" : nextOpen?.name || job.current_stage,
      status: allDone ? "ready" : waitingApproval ? "awaiting_approval" : "in_production",
      delivery_status: allDone ? "ready_for_collection" : job.delivery_status,
    });

    await logActivity(base44, context.user, {
      action: "stage_updated",
      entity_type: "Job",
      entity_id: job.id,
      summary: `${job.job_number} · ${stage.name} → ${data.status.replace(/_/g, " ")}`,
    });
    return { ok: true };
  });

/* --------------------------------------------------------------- payments */

export const recordPayment = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      client_id: z.string(),
      job_id: z.string().optional(),
      amount: z.number().min(1).max(1_000_000_000),
      date_received: z.string().max(40),
      method: z.enum(["bank_transfer", "cash", "pos", "cheque", "other"]),
      account_id: z.string(),
      reference: z.string().max(160).optional(),
      notes: z.string().max(1000).optional(),
      evidence_uri: z.string().max(400).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const user = context.user;
    const [accounts, clientRows] = await Promise.all([
      accountsMap(base44),
      base44.entities.Client.filter({ id: data.client_id }),
    ]);
    const client = rows(clientRows)[0];
    if (!client) throw new Error("Client not found.");
    const cash = accounts[data.account_id] || accounts["1010"] || accounts["1020"];
    if (!cash) throw new Error("Add a cash or bank account in Settings before recording payments.");

    const job = data.job_id ? rows(await base44.entities.Job.filter({ id: data.job_id }))[0] : null;
    const count = await base44.entities.Payment.count({});

    const payment = await base44.entities.Payment.create({
      payment_number: `PM-${1000 + count + 1}`,
      date_received: data.date_received,
      amount: round(data.amount),
      method: data.method,
      client_id: client.id,
      client_name: client.business_name || client.name,
      job_id: job?.id || "",
      job_number: job?.job_number || "",
      account_id: cash.id,
      account_name: cash.name,
      reference: data.reference || "",
      evidence_uri: data.evidence_uri || "",
      notes: data.notes || "",
      recorded_by: user?.full_name || user?.email || "",
    });

    // The job named on the payment is cleared first; whatever is left spreads
    // across the client's other open jobs, biggest balance first.
    const openJobs = rows(await base44.entities.Job.filter({ client_id: client.id }, { limit: 300 }))
      .filter((j) => Number(j.balance || 0) > 0 && j.status !== "cancelled")
      .sort((a, b) => Number(b.balance || 0) - Number(a.balance || 0));

    let left = round(data.amount);
    const updates = [];
    const apply = (target) => {
      const applied = round(Math.min(left, Number(target.balance || 0)));
      if (applied <= 0) return;
      updates.push({
        id: target.id,
        amount_paid: round(Number(target.amount_paid || 0) + applied),
        amount_invoiced: target.amount_invoiced || target.total_value || 0,
        balance: round(Number(target.balance || 0) - applied),
      });
      left = round(left - applied);
    };
    if (job && Number(job.balance || 0) > 0) apply(job);
    for (const openJob of openJobs) {
      if (left <= 0) break;
      if (job && openJob.id === job.id) continue;
      apply(openJob);
    }
    if (updates.length) await base44.entities.Job.bulkUpdate(updates);

    const [clientJobs, clientPayments] = await Promise.all([
      base44.entities.Job.filter({ client_id: client.id }, { limit: 300 }),
      base44.entities.Payment.filter({ client_id: client.id }, { limit: 400 }),
    ]);
    await base44.entities.Client.update(client.id, {
      total_paid: round(rows(clientPayments).reduce((s, p) => s + Number(p.amount || 0), 0)),
      outstanding: round(rows(clientJobs).reduce((s, j) => s + Number(j.balance || 0), 0)),
      last_activity: data.date_received,
    });

    await postEntry(base44, {
      date: data.date_received,
      description: `Payment ${payment.payment_number} from ${payment.client_name}${job ? ` for ${job.job_number}` : ""}`,
      reference: data.reference || payment.payment_number,
      source: "payment",
      source_id: payment.id,
      user,
      lines: [line(cash, data.amount, 0), line(accounts["1100"], 0, data.amount)],
    });

    await logActivity(base44, user, {
      action: "payment_recorded",
      entity_type: "Payment",
      entity_id: payment.id,
      summary: `${payment.payment_number} · ₦${Math.round(data.amount).toLocaleString("en-NG")} from ${payment.client_name}`,
    });

    return payment;
  });

/* --------------------------------------------------------------- expenses */

const EXPENSE_ACCOUNT = {
  materials: "5010",
  outsourced: "5020",
  transport: "5030",
  staff: "5040",
  rent: "5050",
  utilities: "5060",
  maintenance: "5070",
  admin: "5080",
  other: "5090",
};

export const recordExpense = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      amount: z.number().min(1).max(1_000_000_000),
      amount_paid: z.number().min(0).max(1_000_000_000).optional(),
      paid: z.boolean(),
      date_incurred: z.string().max(40),
      category: z.enum(["materials", "outsourced", "transport", "staff", "rent", "utilities", "maintenance", "admin", "other"]),
      purpose: z.string().max(300).optional(),
      party_id: z.string().optional(),
      job_id: z.string().optional(),
      stage_name: z.string().max(120).optional(),
      payment_method: z.enum(["bank_transfer", "cash", "pos", "cheque", "credit", "other"]),
      account_code: z.string().max(20).optional(),
      notes: z.string().max(1000).optional(),
      receipt_uri: z.string().max(400).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const user = context.user;
    const accounts = await accountsMap(base44);
    const expenseAccount = accounts[EXPENSE_ACCOUNT[data.category] || "5090"];
    if (!expenseAccount) throw new Error("Chart of accounts is missing the expense accounts.");

    const job = data.job_id ? rows(await base44.entities.Job.filter({ id: data.job_id }))[0] : null;
    const party = data.party_id ? rows(await base44.entities.Party.filter({ id: data.party_id }))[0] : null;
    const paidNow = data.paid ? round(data.amount_paid ?? data.amount) : 0;
    const cash = accounts[data.account_code] || accounts["1010"] || accounts["1020"];
    const count = await base44.entities.Expense.count({});

    const expense = await base44.entities.Expense.create({
      expense_number: `EX-${1000 + count + 1}`,
      date_incurred: data.date_incurred,
      amount: round(data.amount),
      amount_paid: paidNow,
      paid: data.paid,
      category: data.category,
      purpose: data.purpose || "",
      recipient: "",
      party_id: data.party_id || "",
      party_name: "",
      job_id: job?.id || "",
      job_number: job?.job_number || "",
      stage_name: data.stage_name || "",
      is_job_cost: Boolean(job),
      payment_method: data.payment_method,
      account_id: cash?.id || "",
      account_name: cash?.name || "",
      receipt_uri: data.receipt_uri || "",
      notes: data.notes || "",
      recorded_by: user?.full_name || user?.email || "",
    });

    const lines = [line(expenseAccount, round(data.amount), 0)];
    if (paidNow > 0) lines.push(line(cash, 0, paidNow));
    if (round(round(data.amount) - paidNow) > 0) {
      lines.push(line(accounts["2100"], 0, round(round(data.amount) - paidNow)));
    }

    await postEntry(base44, {
      date: data.date_incurred,
      description: `${expense.expense_number} · ${data.purpose || data.category}`,
      reference: expense.expense_number,
      source: "expense",
      source_id: expense.id,
      user,
      lines,
    });

    if (job) {
      // An outsourced cost can be pinned to the stage that incurred it.
      const stages = data.stage_name
        ? (job.stages || []).map((stage) =>
            stage.name === data.stage_name
              ? { ...stage, cost: round(Number(stage.cost || 0) + data.amount) }
              : stage,
          )
        : job.stages;
      await base44.entities.Job.update(job.id, {
        direct_costs: round((job.direct_costs || 0) + data.amount),
        ...(data.stage_name ? { stages } : {}),
      });
    }
    if (data.party_id) {
      const party = rows(await base44.entities.Party.filter({ id: data.party_id }))[0];
      if (party) {
        const billed = round((party.total_billed || 0) + data.amount);
        const paid = round((party.total_paid || 0) + paidNow);
        await base44.entities.Party.update(party.id, {
          total_billed: billed,
          total_paid: paid,
          outstanding: round(Math.max(0, billed - paid)),
        });
        await base44.entities.Expense.update(expense.id, { party_name: party.name, recipient: party.name });
      }
    }

    await logActivity(base44, user, {
      action: "expense_recorded",
      entity_type: "Expense",
      entity_id: expense.id,
      summary: `${expense.expense_number} · ₦${Math.round(data.amount).toLocaleString("en-NG")} ${data.category}`,
    });

    return expense;
  });

/* ------------------------------------------------------- manual journals */

export const postManualEntry = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      date: z.string().max(40),
      description: z.string().min(3).max(300),
      reference: z.string().max(160).optional(),
      lines: z
        .array(
          z.object({
            account_code: z.string().max(20),
            debit: z.number().min(0).max(1_000_000_000),
            credit: z.number().min(0).max(1_000_000_000),
          }),
        )
        .min(2)
        .max(8),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const accounts = await accountsMap(base44);
    const lines = data.lines
      .filter((l) => l.debit > 0 || l.credit > 0)
      .map((l) => {
        const account = accounts[l.account_code];
        if (!account) throw new Error(`Account ${l.account_code} is not in the chart of accounts.`);
        return line(account, l.debit, l.credit);
      });
    const entry = await postEntry(base44, {
      date: data.date,
      description: data.description,
      reference: data.reference,
      source: "manual",
      user: context.user,
      lines,
    });
    await logActivity(base44, context.user, {
      action: "journal_posted",
      entity_type: "JournalEntry",
      entity_id: entry.id,
      summary: entry.description,
    });
    return entry;
  });