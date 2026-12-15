// Maps a row from any Google Sheet into a lead, whatever its columns are called,
// and upserts it. Pure functions plus the caller's service client, so the public
// intake route and the manual sheet sync share one behaviour.

const normalizeKey = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const ALIASES = {
  pressledger_id: ["pressledger id", "press ledger id", "lead id", "record id"],
  business_name: [
    "business name",
    "business",
    "company",
    "company name",
    "organisation",
    "organization",
    "customer name",
    "customer",
    "client name",
    "client",
    "shop name",
    "shop",
    "firm",
    "customers name",
    "clients name",
    "name of customer",
    "name of business",
    "name of client",
    "name of company",
    "name of the customer",
    "name of the business",
    "name of the client",
    "name of the company",
    "business name of customer",
  ],
  name: [
    "contact person",
    "contact name",
    "contact",
    "person",
    "name",
    "full name",
    "owner name",
    "customer full name",
    "contact persons name",
  ],
  phone: [
    "phone",
    "phone number",
    "mobile",
    "mobile number",
    "telephone",
    "tel",
    "whatsapp",
    "whatsapp number",
    "number",
    "phone no",
    "gsm",
    "gsm number",
    "phone number 1",
    "contact number",
  ],
  alt_phone: ["alt phone", "alternate phone", "second phone", "other phone"],
  email: ["email", "e mail", "email address", "mail", "email id", "mail id", "e mail id"],
  address: ["address", "shop address", "location"],
  city: ["city", "town", "area", "state"],
  shop_location: ["market", "shop location", "landmark", "stall"],
  business_category: ["business category", "category", "customer type", "type", "client type"],
  industry: ["industry", "sector", "business type"],
  products: ["products", "product", "interested in", "items", "products of interest", "what they buy"],
  estimated_value: ["value", "estimated value", "budget", "amount", "deal value", "potential value"],
  estimated_quantity: ["quantity", "qty", "units", "copies"],
  notes: ["notes", "note", "comment", "comments", "remarks", "message", "additional info", "description"],
  source_name: ["source", "channel", "lead source", "source name", "platform"],
  campaign: ["campaign", "campaign name", "ad campaign"],
  owner_email: ["owner email", "owner", "assigned to", "staff email", "sales rep email"],
  assigned_marketer: ["marketer", "field marketer", "assigned marketer", "rep"],
  next_action: ["next action", "next step", "follow up", "follow up action"],
  next_action_date: ["next action date", "follow up date", "next step date"],
  decision_maker: ["decision maker", "contact role", "who decides"],
  timeline: ["timeline", "when", "buying timeline"],
  status: ["status", "lead status", "stage"],
  priority: ["priority", "urgency"],
};

const toNumber = (value) => {
  const cleaned = String(value ?? "").replace(/[^\d.]/g, "");
  const number = Number(cleaned);
  return Number.isFinite(number) ? number : 0;
};

const toDate = (value) => {
  if (!value) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const text = String(value).trim();
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (dmy) {
    const [, day, month, rawYear] = dmy;
    const year = rawYear.length === 2 ? `20${rawYear}` : rawYear;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? "" : parsed.toISOString().slice(0, 10);
};

const toList = (value) =>
  String(value ?? "")
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 12);

const channelOf = (source = "") => {
  const text = String(source).toLowerCase();
  if (text.includes("field") || text.includes("visit")) return "field_marketing";
  if (text.includes("cold") || text.includes("call")) return "cold_calling";
  if (text.includes("refer")) return "referral";
  if (text.includes("walk")) return "walk_in";
  if (text.includes("ads") || text.includes("advert") || text.includes("instagram") || text.includes("facebook"))
    return "advertising";
  if (text.includes("website") || text.includes("google")) return "organic";
  if (text.includes("repeat")) return "direct";
  return "other";
};

export function mapSheetRow(payload) {
  const raw = payload?.fields && typeof payload.fields === "object" ? payload.fields : payload || {};
  const values = {};
  Object.entries(raw).forEach(([key, value]) => {
    if (value === null || value === undefined) return;
    if (String(value).trim() === "") return;
    values[normalizeKey(key)] = value;
  });

  const pick = (field) => {
    for (const alias of ALIASES[field] || []) {
      const value = values[normalizeKey(alias)];
      if (value !== undefined) return value;
    }
    // Headers such as "Client's Phone" or "E-mail Address" still count.
    if (field === "phone") {
      const key = Object.keys(values).find((candidate) => {
        const words = candidate.split(" ");
        return ["phone", "mobile", "whatsapp", "gsm", "tel", "telephone"].some((word) => words.includes(word));
      });
      if (key) return values[key];
    }
    if (field === "email") {
      const key = Object.keys(values).find((candidate) => {
        const words = candidate.split(" ");
        return words.includes("email") || words.includes("mail");
      });
      if (key) return values[key];
    }
    return "";
  };

  const sourceName = String(pick("source_name") || "").trim();
  const categoryRaw = String(pick("business_category") || "").trim();
  const category = categoryRaw.toLowerCase();
  const businessName = String(pick("business_name") || "").trim();
  const contactName = String(pick("name") || "").trim();
  return {
    pressledger_id: String(pick("pressledger_id") || "").trim(),
    business_name: businessName,
    name: contactName,
    phone: String(pick("phone") || "").trim(),
    alt_phone: String(pick("alt_phone") || "").trim(),
    email: String(pick("email") || "").trim(),
    address: String(pick("address") || "").trim(),
    city: String(pick("city") || "").trim(),
    shop_location: String(pick("shop_location") || "").trim(),
    business_category: category.includes("individual") || category.includes("person") ? "individual" : "business",
    category_present: Boolean(categoryRaw),
    industry: String(pick("industry") || "").trim(),
    products: toList(pick("products")),
    estimated_value: toNumber(pick("estimated_value")),
    estimated_quantity: toNumber(pick("estimated_quantity")),
    notes: String(pick("notes") || "").trim(),
    source_name: sourceName,
    source_channel: channelOf(sourceName),
    campaign: String(pick("campaign") || "").trim(),
    owner_email: String(pick("owner_email") || "").trim(),
    assigned_marketer: String(pick("assigned_marketer") || "").trim(),
    next_action: String(pick("next_action") || "").trim(),
    next_action_date: toDate(pick("next_action_date")),
    decision_maker: String(pick("decision_maker") || "").trim(),
    timeline: String(pick("timeline") || "").trim(),
    status: String(pick("status") || "").trim().toLowerCase(),
    priority: String(pick("priority") || "").trim().toLowerCase(),
  };
}

const rows = (res) => (Array.isArray(res) ? res : res?.items || []);
const digits = (value) => String(value || "").replace(/\D/g, "");
const normalize = (value) =>
  String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const today = () => new Date().toISOString().slice(0, 10);

const VALID_STATUS = ["new", "working", "qualified", "converted", "lost", "dormant"];
const VALID_PRIORITY = ["normal", "high", "urgent"];

const leadMatcher = (phone, email, business) => (lead) => {
  const leadPhone = digits(lead.phone || lead.alt_phone);
  const leadEmail = String(lead.email || "").trim().toLowerCase();
  const leadName = normalize(lead.business_name || lead.name);
  if (phone.length >= 7 && leadPhone.length >= 7 && leadPhone.slice(-9) === phone.slice(-9)) return true;
  // A different number is a different lead, even when the name looks the same.
  if (phone.length >= 7) return false;
  if (email && leadEmail === email) return true;
  return Boolean(business && leadName === business);
};

const buildPatch = (mapped, body, existing, owner) => {
  const patch = {};
  [
    "business_name",
    "name",
    "phone",
    "alt_phone",
    "email",
    "address",
    "city",
    "shop_location",
    "industry",
    "campaign",
    "assigned_marketer",
    "next_action",
    "next_action_date",
    "decision_maker",
    "timeline",
  ].forEach((key) => {
    if (mapped[key]) patch[key] = mapped[key];
  });
  // A lead with no business name takes the contact name instead.
  if (
    !patch.business_name &&
    mapped.name &&
    existing &&
    (!existing.business_name || existing.business_name === "Untitled")
  ) {
    patch.business_name = mapped.name;
  }
  if (mapped.products.length) patch.products = mapped.products;
  if (mapped.notes) patch.notes = mapped.notes;
  if (mapped.source_name) {
    patch.source_name = mapped.source_name;
    patch.source_channel = mapped.source_channel;
  }
  if (mapped.estimated_value) patch.estimated_value = mapped.estimated_value;
  if (mapped.estimated_quantity) patch.estimated_quantity = mapped.estimated_quantity;
  if (mapped.category_present) patch.business_category = mapped.business_category;
  if (VALID_STATUS.includes(mapped.status)) patch.status = mapped.status;
  if (VALID_PRIORITY.includes(mapped.priority)) patch.priority = mapped.priority;
  const connectionId = String(body?.connection_id || "").trim();
  if (connectionId && existing && !existing.sheet_connection_id) patch.sheet_connection_id = connectionId;
  if (body?.sheet && existing && !existing.sheet_name) patch.sheet_name = String(body.sheet).slice(0, 80);
  return { ...patch, ...owner, last_activity: today() };
};

const buildNewLead = (mapped, body, owner, client) => {
  const sheet = String(body?.sheet || "").slice(0, 80);
  const rowNumber = Number(body?.row || 0);
  const origin = sheet ? `Imported from ${sheet}${rowNumber ? ` row ${rowNumber}` : ""}` : "";
  return {
    business_name: mapped.business_name || mapped.name || "Untitled",
    name: mapped.name || "",
    phone: mapped.phone || "",
    alt_phone: mapped.alt_phone || "",
    email: mapped.email || "",
    address: mapped.address || "",
    city: mapped.city || "",
    shop_location: mapped.shop_location || "",
    business_category: mapped.business_category,
    industry: mapped.industry || "",
    products: mapped.products,
    estimated_value: mapped.estimated_value,
    estimated_quantity: mapped.estimated_quantity,
    source_name: mapped.source_name || "Google Sheet",
    source_channel: mapped.source_channel,
    campaign: mapped.campaign || "",
    ...owner,
    assigned_marketer: mapped.assigned_marketer || "",
    status: VALID_STATUS.includes(mapped.status) ? mapped.status : "new",
    priority: VALID_PRIORITY.includes(mapped.priority) ? mapped.priority : "normal",
    decision_maker: mapped.decision_maker || "",
    timeline: mapped.timeline || "",
    next_action: mapped.next_action || "",
    next_action_date: mapped.next_action_date || "",
    notes: [mapped.notes, origin].filter(Boolean).join("\n").slice(0, 4000),
    tags: [],
    client_id: client?.id || "",
    sheet_connection_id: String(body?.connection_id || "").trim(),
    sheet_name: sheet,
    last_activity: today(),
    created_by_name: "Google Sheet",
    created_by_email: "",
  };
};

// Creates the lead, or updates the one this row already belongs to. A row is
// matched by PressLedger ID first, then phone, email or business name, so a
// sheet edit lands on the same lead instead of making a second one.
export async function upsertLeadFromSheet(service, body, cache, clientCache) {
  const mapped = mapSheetRow(body);
  const leadId = String(body?.pressledger_id || body?.lead_id || mapped.pressledger_id || "").trim();
  if (!mapped.business_name && !mapped.name && !mapped.phone && !mapped.email) {
    return { skipped: true, reason: "No business name, contact name, phone or email." };
  }

  const phone = digits(mapped.phone || mapped.alt_phone);
  const email = mapped.email.toLowerCase();
  const business = normalize(mapped.business_name || mapped.name);
  const matches = leadMatcher(phone, email, business);

  let existing = null;
  if (leadId) {
    if (cache) existing = cache.find((lead) => lead.id === leadId) || null;
    else existing = rows(await service.entities.Lead.filter({ id: leadId }))[0] || null;
  }
  if (!existing && cache) existing = cache.find(matches) || null;
  if (!existing && !cache) {
    const leads = rows(await service.entities.Lead.list("-created_date", 500));
    existing = leads.find(matches) || null;
  }

  let owner = {};
  if (mapped.owner_email) {
    const found = rows(await service.entities.User.filter({ email: mapped.owner_email }))[0];
    if (found) owner = { owner_id: found.id, owner_name: found.full_name || "", owner_email: found.email || "" };
  }

  if (existing) {
    const patch = buildPatch(mapped, body, existing, owner);
    const updated = await service.entities.Lead.update(existing.id, patch);
    if (cache) {
      const index = cache.findIndex((lead) => lead.id === existing.id);
      if (index >= 0) cache[index] = updated;
      else cache.push(updated);
    }
    return { lead_id: existing.id, created: false, updated: true, lead: updated };
  }

  let client = null;
  if (phone.length >= 7) {
    const clients = clientCache || rows(await service.entities.Client.list("-created_date", 500));
    client =
      clients.find((item) => {
        const clientPhone = digits(item.phone || item.alt_phone);
        return clientPhone.length >= 7 && clientPhone.slice(-9) === phone.slice(-9);
      }) || null;
  }

  const lead = await service.entities.Lead.create(buildNewLead(mapped, body, owner, client));
  const sheet = String(body?.sheet || "").slice(0, 80);

  await service.entities.ActivityLog.create({
    actor_name: "Google Sheet",
    actor_email: "",
    action: "lead_imported",
    entity_type: "Lead",
    entity_id: lead.id,
    summary: `Imported ${lead.business_name || lead.name || lead.email || lead.phone} from ${sheet || "the sheet"}`,
  });

  if (cache) cache.push(lead);
  return { lead_id: lead.id, created: true, updated: false, lead };
}

// Applies a whole sheet pull in one pass: every new lead is created in one
// bulk call and every change is written in one bulk call, so a sync never
// runs out of rate limit halfway through a sheet.
export async function batchUpsertLeads(service, entries, cache, clientCache, users = {}) {
  const existingLeads = cache || [];
  const clients = clientCache || [];
  const pending = [];
  const updates = new Map();
  const links = [];
  let created = 0;
  let updated = 0;
  let skipped = 0;

  entries.forEach((entry) => {
    const mapped = mapSheetRow(entry);
    if (!mapped.business_name && !mapped.name && !mapped.phone && !mapped.email) {
      skipped += 1;
      return;
    }

    const phone = digits(mapped.phone || mapped.alt_phone);
    const email = mapped.email.toLowerCase();
    const business = normalize(mapped.business_name || mapped.name);
    const matches = leadMatcher(phone, email, business);
    const leadId = String(entry?.pressledger_id || entry?.lead_id || mapped.pressledger_id || "").trim();
    const ownerUser = mapped.owner_email ? users[String(mapped.owner_email).trim().toLowerCase()] : null;
    const owner = ownerUser
      ? { owner_id: ownerUser.id, owner_name: ownerUser.full_name || "", owner_email: ownerUser.email || "" }
      : {};

    let existing = leadId ? existingLeads.find((lead) => lead.id === leadId) : null;
    if (!existing) existing = existingLeads.find(matches) || null;
    if (existing) {
      const patch = buildPatch(mapped, entry, existing, owner);
      const queued = updates.get(existing.id) || {};
      updates.set(existing.id, { ...queued, ...patch, id: existing.id });
      Object.assign(existing, patch);
      updated += 1;
      links.push({ row: entry.row, lead_id: existing.id });
      return;
    }

    const pendingMatch = pending.find(matches) || null;
    if (pendingMatch) {
      Object.assign(pendingMatch, buildPatch(mapped, entry, pendingMatch, owner));
      updated += 1;
      links.push({ row: entry.row, tempId: pendingMatch._tempId });
      return;
    }

    const client =
      phone.length >= 7
        ? clients.find((item) => {
            const clientPhone = digits(item.phone || item.alt_phone);
            return clientPhone.length >= 7 && clientPhone.slice(-9) === phone.slice(-9);
          }) || null
        : null;
    const lead = { ...buildNewLead(mapped, entry, owner, client), _tempId: `new-${pending.length}` };
    pending.push(lead);
    created += 1;
    links.push({ row: entry.row, tempId: lead._tempId });
  });

  if (pending.length) {
    const createdRecords = rows(await service.entities.Lead.bulkCreate(pending.map(({ _tempId, ...lead }) => lead)));
    const idByTemp = new Map();
    pending.forEach((lead, index) => {
      const record = createdRecords[index];
      if (!record) return;
      idByTemp.set(lead._tempId, record.id);
      existingLeads.push(record);
    });
    links.forEach((link) => {
      if (!link.tempId) return;
      const id = idByTemp.get(link.tempId);
      if (id) link.lead_id = id;
      delete link.tempId;
    });
  }

  const queuedUpdates = [...updates.values()];
  if (queuedUpdates.length) await service.entities.Lead.bulkUpdate(queuedUpdates);

  return { created, updated, skipped, links: links.filter((link) => link.lead_id) };
}

// Leads that share a phone number, an email or a name are the same person, so
// the sync keeps one and folds the rest in instead of leaving duplicates.
export async function mergeDuplicateLeads(service, cache) {
  const leads = (cache || []).filter((lead) => lead && lead.id);
  const used = new Set();
  const groups = [];

  const identity = (lead) => ({
    phone: digits(lead.phone || lead.alt_phone),
    email: String(lead.email || "").trim().toLowerCase(),
    name: normalize(lead.business_name || lead.name),
  });

  for (let i = 0; i < leads.length; i += 1) {
    if (used.has(leads[i].id)) continue;
    const group = [leads[i]];
    used.add(leads[i].id);
    const a = identity(leads[i]);
    for (let j = i + 1; j < leads.length; j += 1) {
      if (used.has(leads[j].id)) continue;
      const b = identity(leads[j]);
      const samePhone =
        a.phone.length >= 7 && b.phone.length >= 7 && a.phone.slice(-9) === b.phone.slice(-9);
      const sameEmail = Boolean(a.email && b.email && a.email === b.email);
      // Names alone merge only when neither has a number; two different
      // numbers with the same name are two different leads.
      const sameName = Boolean(a.name && b.name && a.name === b.name && !a.phone && !b.phone);
      if (!samePhone && !sameEmail && !sameName) continue;
      // Two different client profiles are different customers, even when a
      // number or a name looks the same.
      if (leads[i].client_id && leads[j].client_id && leads[i].client_id !== leads[j].client_id) continue;
      group.push(leads[j]);
      used.add(leads[j].id);
    }
    if (group.length > 1) groups.push(group);
  }

  let merged = 0;
  const keepPatches = [];
  const keepByDrop = new Map();
  const allDropIds = [];

  for (const group of groups) {
    const keep = [...group].sort((x, y) => {
      const xClient = x.client_id ? 1 : 0;
      const yClient = y.client_id ? 1 : 0;
      if (xClient !== yClient) return yClient - xClient;
      return String(x.created_date || "").localeCompare(String(y.created_date || ""));
    })[0];
    const drop = group.filter((lead) => lead.id !== keep.id);
    if (!drop.length) continue;

    const first = (field) => {
      if (field === "business_name") {
        if (keep.business_name && keep.business_name !== "Untitled") return keep.business_name;
        const found = drop.find((lead) => lead.business_name && lead.business_name !== "Untitled");
        return found ? found.business_name : keep.business_name || "";
      }
      if (keep[field]) return keep[field];
      const found = drop.find((lead) => lead[field]);
      return found ? found[field] : "";
    };
    const patch = {};
    [
      "business_name",
      "name",
      "phone",
      "alt_phone",
      "email",
      "address",
      "city",
      "shop_location",
      "industry",
      "source_name",
      "source_channel",
      "campaign",
      "owner_id",
      "owner_name",
      "owner_email",
      "assigned_marketer",
      "decision_maker",
      "timeline",
      "next_action",
      "next_action_date",
      "re_engage_on",
      "lost_reason",
      "client_id",
      "converted_on",
      "sheet_connection_id",
      "sheet_name",
    ].forEach((field) => {
      const value = first(field);
      if (value) patch[field] = value;
    });

    const products = Array.from(new Set([...(keep.products || []), ...drop.flatMap((lead) => lead.products || [])]));
    if (products.length) patch.products = products;
    const tags = Array.from(new Set([...(keep.tags || []), ...drop.flatMap((lead) => lead.tags || [])]));
    if (tags.length) patch.tags = tags;
    const notes = [keep.notes, ...drop.map((lead) => lead.notes)].filter(Boolean).join("\n").slice(0, 4000);
    if (notes) patch.notes = notes;
    const value = Math.max(Number(keep.estimated_value || 0), ...drop.map((lead) => Number(lead.estimated_value || 0)));
    if (value > Number(keep.estimated_value || 0)) patch.estimated_value = value;
    const quantity = Math.max(
      Number(keep.estimated_quantity || 0),
      ...drop.map((lead) => Number(lead.estimated_quantity || 0)),
    );
    if (quantity > Number(keep.estimated_quantity || 0)) patch.estimated_quantity = quantity;
    const last = [keep, ...drop].map((lead) => lead.last_activity).filter(Boolean).sort().pop();
    if (last) patch.last_activity = last;

    const updated = { ...keep, ...patch };
    if (Object.keys(patch).length) keepPatches.push({ id: keep.id, ...patch });
    const keepName = patch.business_name || updated.business_name || updated.name || "";
    drop.forEach((lead) => {
      allDropIds.push(lead.id);
      keepByDrop.set(lead.id, { keepId: keep.id, keepName });
    });

    if (cache) {
      const index = cache.findIndex((lead) => lead.id === keep.id);
      if (index >= 0) cache[index] = updated;
      const removed = new Set(drop.map((lead) => lead.id));
      for (let i = cache.length - 1; i >= 0; i -= 1) {
        if (removed.has(cache[i].id)) cache.splice(i, 1);
      }
    }
    merged += drop.length;
  }

  if (keepPatches.length) {
    for (let i = 0; i < keepPatches.length; i += 500) {
      await service.entities.Lead.bulkUpdate(keepPatches.slice(i, i + 500));
    }
  }
  if (allDropIds.length) {
    const opportunities = rows(
      await service.entities.Opportunity.filter({ lead_id: { $in: allDropIds } }, { limit: 500 }),
    );
    const opportunityUpdates = opportunities
      .map((opportunity) => {
        const target = keepByDrop.get(opportunity.lead_id);
        return target ? { id: opportunity.id, lead_id: target.keepId, lead_name: target.keepName } : null;
      })
      .filter(Boolean);
    if (opportunityUpdates.length) {
      for (let i = 0; i < opportunityUpdates.length; i += 500) {
        await service.entities.Opportunity.bulkUpdate(opportunityUpdates.slice(i, i + 500));
      }
    }
    for (let i = 0; i < allDropIds.length; i += 500) {
      await service.entities.Lead.deleteMany({ id: { $in: allDropIds.slice(i, i + 500) } });
    }
  }

  return merged;
}