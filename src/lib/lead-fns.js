import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { can, isAdmin } from "@/lib/permissions";
import { pushLeadToSheet } from "@/lib/sheetSync.server";

const rows = (res) => (Array.isArray(res) ? res : res?.items || []);
const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
const deny = (message) => Object.assign(new Error(message), { status: 403 });
const round = (n) => Math.round(Number(n || 0) * 100) / 100;
const today = () => new Date().toISOString().slice(0, 10);
const clean = (obj) => Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== undefined));

const log = (service, user, { action, entity_type, entity_id, summary }) =>
  service.entities.ActivityLog.create({
    actor_name: user?.full_name || "Team member",
    actor_email: user?.email || "",
    action,
    entity_type,
    entity_id: entity_id || "",
    summary,
  });

const canWorkLead = (lead, user) =>
  isAdmin(user) ||
  !lead.owner_email ||
  same(lead.owner_email, user.email) ||
  same(lead.created_by_email, user.email);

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

async function resolveSource(service, sourceId) {
  if (!sourceId) return { source_id: "", source_name: "", source_channel: "", campaign: "" };
  const source = rows(await service.entities.LeadSource.filter({ id: sourceId }))[0];
  if (!source) return { source_id: "", source_name: "", source_channel: "", campaign: "" };
  return {
    source_id: source.id,
    source_name: source.name || "",
    source_channel: source.channel || "",
    campaign: source.campaign || "",
  };
}

const LeadInput = z.object({
  id: z.string().optional(),
  business_name: z.string().max(200).optional(),
  name: z.string().max(200).optional(),
  phone: z.string().max(40).optional(),
  alt_phone: z.string().max(40).optional(),
  email: z.string().max(200).optional(),
  address: z.string().max(300).optional(),
  city: z.string().max(120).optional(),
  shop_location: z.string().max(200).optional(),
  business_category: z.enum(["individual", "business"]).optional(),
  industry: z.string().max(120).optional(),
  products: z.array(z.string().max(80)).max(12).optional(),
  source_id: z.string().max(60).optional(),
  owner_id: z.string().max(60).optional(),
  owner_email: z.string().max(200).optional(),
  owner_name: z.string().max(120).optional(),
  assigned_marketer: z.string().max(120).optional(),
  status: z.enum(["new", "working", "qualified", "converted", "lost", "dormant"]).optional(),
  priority: z.enum(["normal", "high", "urgent"]).optional(),
  estimated_value: z.number().min(0).max(1_000_000_000).optional(),
  estimated_quantity: z.number().min(0).max(10_000_000).optional(),
  budget_known: z.boolean().optional(),
  decision_maker: z.string().max(160).optional(),
  timeline: z.string().max(120).optional(),
  quotation_given: z.boolean().optional(),
  next_action: z.string().max(200).optional(),
  next_action_date: z.string().max(40).optional(),
  re_engage_on: z.string().max(40).optional(),
  lost_reason: z.string().max(300).optional(),
  notes: z.string().max(4000).optional(),
  tags: z.array(z.string().max(40)).max(12).optional(),
  client_id: z.string().max(60).optional(),
});

/* ------------------------------------------------------- shared CRM config */

// Pipelines and sources are configuration. Staff read them through this call,
// so the records themselves stay admin-only.
export const listCrmConfig = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const service = context.getBase44().asServiceRole;
    const [pipelines, sources] = await Promise.all([
      service.entities.Pipeline.list("created_date", 100),
      service.entities.LeadSource.list("created_date", 200),
    ]);
    return {
      pipelines: rows(pipelines).filter((p) => p.active !== false),
      sources: rows(sources),
    };
  });

/* ------------------------------------------------------------------- leads */

export const saveLead = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(LeadInput)
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;
    const user = context.user;
    const { id, ...fields } = data;

    const business = (fields.business_name || "").trim();
    const contact = (fields.name || "").trim();

    const payload = clean(fields);
    if (payload.estimated_value !== undefined) payload.estimated_value = round(payload.estimated_value);

    if (id) {
      const existing = rows(await service.entities.Lead.filter({ id }))[0];
      if (!existing) throw new Error("That lead no longer exists.");
      if (!canWorkLead(existing, user)) throw deny("Only its owner or an admin can change this lead.");
      if (!business && !contact && !existing.business_name && !existing.name) {
        throw new Error("Add a business name or a contact person.");
      }

      const source = payload.source_id !== undefined ? await resolveSource(service, payload.source_id) : {};
      const owner =
        payload.owner_email !== undefined || payload.owner_id !== undefined
          ? await resolveOwner(service, payload, user)
          : {};
      const updated = await service.entities.Lead.update(id, {
        ...payload,
        ...source,
        ...owner,
        last_activity: today(),
        ...(payload.status === "lost" && !payload.lost_reason ? { lost_reason: existing.lost_reason || "" } : {}),
      });
      await log(service, user, {
        action: "lead_updated",
        entity_type: "Lead",
        entity_id: id,
        summary: `Updated ${updated.business_name || updated.name}`,
      });
      await pushLeadToSheet(service, updated);
      return updated;
    }

    if (!business && !contact) throw new Error("Add a business name or a contact person.");
    const source = await resolveSource(service, payload.source_id);
    const owner = await resolveOwner(service, payload, user);
    const created = await service.entities.Lead.create({
      ...payload,
      ...source,
      ...owner,
      status: payload.status || "new",
      priority: payload.priority || "normal",
      business_category: payload.business_category || "business",
      created_by_name: user?.full_name || "",
      created_by_email: user?.email || "",
      last_activity: today(),
    });
    await log(service, user, {
      action: "lead_created",
      entity_type: "Lead",
      entity_id: created.id,
      summary: `New lead ${created.business_name || created.name}${created.source_name ? ` from ${created.source_name}` : ""}`,
    });
    await pushLeadToSheet(service, created);
    return created;
  });

export const convertLead = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ lead_id: z.string(), client_id: z.string().max(60).optional() }))
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;
    const user = context.user;
    const lead = rows(await service.entities.Lead.filter({ id: data.lead_id }))[0];
    if (!lead) throw new Error("That lead no longer exists.");
    if (!canWorkLead(lead, user)) throw deny("Only its owner or an admin can convert this lead.");

    if (lead.client_id) {
      const existing = rows(await service.entities.Client.filter({ id: lead.client_id }))[0];
      if (existing) return { lead, client: existing };
    }

    let client = null;
    if (data.client_id) {
      client = rows(await service.entities.Client.filter({ id: data.client_id }))[0];
      if (!client) throw new Error("That client profile no longer exists.");
    } else {
      const businessName = lead.business_name || lead.name || "New client";
      client = await service.entities.Client.create({
        name: lead.name || businessName,
        business_name: businessName,
        client_type: lead.business_category === "individual" ? "individual" : "business",
        phone: lead.phone || "",
        alt_phone: lead.alt_phone || "",
        email: lead.email || "",
        address: lead.address || "",
        city: lead.city || "",
        tags: lead.tags || [],
        notes: lead.notes || "",
        aliases: Array.from(new Set([lead.business_name, lead.name].filter(Boolean))),
        mention_count: 1,
        status: "active",
        last_activity: today(),
      });
    }

    const updatedLead = await service.entities.Lead.update(lead.id, {
      client_id: client.id,
      status: "converted",
      converted_on: today(),
      last_activity: today(),
    });

    // Every pursuit this lead had now belongs to the client, with its history.
    await service.entities.Opportunity.updateMany(
      { lead_id: lead.id },
      { $set: { client_id: client.id, client_name: client.business_name || client.name } },
    );

    await log(service, user, {
      action: "lead_converted",
      entity_type: "Lead",
      entity_id: lead.id,
      summary: `${lead.business_name || lead.name} became a client`,
    });
    await pushLeadToSheet(service, updatedLead);
    return { lead: updatedLead, client };
  });

export const deleteLead = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    if (!isAdmin(context.user)) throw deny("Only an admin can delete a lead.");
    const service = context.getBase44().asServiceRole;
    const lead = rows(await service.entities.Lead.filter({ id: data.id }))[0];
    if (!lead) return { ok: true };
    await service.entities.Opportunity.updateMany(
      { lead_id: lead.id },
      { $set: { lead_id: "", lead_name: "" } },
    );
    await service.entities.Lead.delete(lead.id);
    await log(service, context.user, {
      action: "lead_deleted",
      entity_type: "Lead",
      entity_id: lead.id,
      summary: `Deleted lead ${lead.business_name || lead.name}`,
    });
    return { ok: true };
  });

/* --------------------------------------------------- sources and pipelines */

export const saveLeadSource = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().optional(),
      name: z.string().min(1).max(160),
      channel: z.enum([
        "advertising",
        "field_marketing",
        "cold_calling",
        "referral",
        "walk_in",
        "organic",
        "direct",
        "other",
      ]),
      campaign: z.string().max(160).optional(),
      description: z.string().max(500).optional(),
      active: z.boolean().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    if (!can(context.user, "settings")) throw deny("Only an admin can change lead sources.");
    const service = context.getBase44().asServiceRole;
    const { id, ...fields } = data;
    if (id) return service.entities.LeadSource.update(id, fields);
    return service.entities.LeadSource.create(fields);
  });

export const deleteLeadSource = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    if (!can(context.user, "settings")) throw deny("Only an admin can remove a lead source.");
    await context.getBase44().asServiceRole.entities.LeadSource.delete(data.id);
    return { ok: true };
  });

export const savePipeline = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().optional(),
      name: z.string().min(1).max(120),
      description: z.string().max(500).optional(),
      flexible: z.boolean().optional(),
      stages: z
        .array(
          z.object({
            name: z.string().min(1).max(80),
            owner_email: z.string().max(200).optional(),
            owner_name: z.string().max(120).optional(),
            owners: z
              .array(
                z.object({
                  email: z.string().min(3).max(200),
                  name: z.string().max(120).optional(),
                }),
              )
              .max(20)
              .optional(),
            task: z.string().max(200).optional(),
          }),
        )
        .min(2)
        .max(20),
    }),
  )
  .handler(async ({ data, context }) => {
    if (!can(context.user, "settings")) throw deny("Only an admin can change pipelines.");
    const service = context.getBase44().asServiceRole;
    const { id, ...fields } = data;
    const key =
      fields.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "pipeline";
    if (id) return service.entities.Pipeline.update(id, { ...fields, key });
    return service.entities.Pipeline.create({ ...fields, key, active: true });
  });