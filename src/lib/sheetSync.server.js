import { secrets } from "base44:runtime";
import { batchUpsertLeads, mapSheetRow, mergeDuplicateLeads } from "@/lib/leadIntake";

const rows = (res) => (Array.isArray(res) ? res : res?.items || []);
const secret = () => secrets.get("LEAD_INTAKE_SECRET") || "";
const PULLS = ["sheet_to_app", "two_way"];
const directionOf = (connection) => connection?.sync_direction || "sheet_to_app";

export async function listSheetConnections(service) {
  const records = rows(await service.entities.SheetConnection.list("created_date", 100));
  if (records.length) return records;
  const legacy = rows(await service.entities.Setting.filter({ key: "sheet_web_app_url" }))[0]?.value || "";
  if (!legacy) return [];
  const created = await service.entities.SheetConnection.create({
    name: "Google Sheet",
    url: legacy,
    active: true,
    sync_direction: "sheet_to_app",
    last_sync: "",
  });
  return [created];
}

export async function getSheetConnection(service, id) {
  const connections = await listSheetConnections(service);
  if (id) return connections.find((item) => item.id === id) || null;
  return (
    connections.find((item) => item.active !== false && directionOf(item) !== "sheet_to_app") ||
    connections.find((item) => item.active !== false) ||
    connections[0] ||
    null
  );
}

// Reads every row through the sheet's own web app. The secret travels in the
// query string because Apps Script reads it from e.parameter on both verbs.
export async function fetchSheetRows(service, connection) {
  const url = connection?.url;
  if (!url) throw new Error("Connect your Google Sheet first.");
  const key = secret();
  if (!key) throw new Error("The intake secret is not set.");

  let response;
  try {
    response = await fetch(`${url}?secret=${encodeURIComponent(key)}`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new Error("The sheet did not answer in time. Try again.");
  }
  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("The sheet did not answer. Redeploy the web app with access Anyone.");
  }
  if (!data.ok) throw new Error(data.error || "The sheet refused the request.");
  return data;
}

async function postToSheet(connection, payload) {
  const key = secret();
  if (!key) return { ok: false };
  let response;
  try {
    response = await fetch(connection.url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-intake-secret": key },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    return { ok: false };
  }
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return { ok: false };
  }
}

export async function linkSheetRows(service, connection, links) {
  if (!links.length) return { ok: true, linked: 0 };
  return postToSheet(connection, { action: "link", links });
}

// Writes one lead to its sheet, only when that sheet is set to receive
// changes. A sheet set to send changes to the app is never written to.
export async function pushLeadToSheet(service, lead) {
  if (!lead || !lead.id) return { ok: false };
  const connection = await getSheetConnection(service, lead.sheet_connection_id);
  if (!connection || connection.active === false) return { ok: false };
  if (directionOf(connection) === "sheet_to_app") return { ok: false };

  return postToSheet(connection, {
    action: "upsert",
    lead: {
      id: lead.id,
      business_name: lead.business_name || "",
      name: lead.name || "",
      phone: lead.phone || "",
      alt_phone: lead.alt_phone || "",
      email: lead.email || "",
      address: lead.address || "",
      city: lead.city || "",
      shop_location: lead.shop_location || "",
      business_category: lead.business_category || "",
      industry: lead.industry || "",
      products: lead.products || [],
      source_name: lead.source_name || "",
      campaign: lead.campaign || "",
      owner_name: lead.owner_name || "",
      owner_email: lead.owner_email || "",
      status: lead.status || "",
      priority: lead.priority || "",
      estimated_value: lead.estimated_value || 0,
      estimated_quantity: lead.estimated_quantity || 0,
      next_action: lead.next_action || "",
      next_action_date: lead.next_action_date || "",
      notes: lead.notes || "",
      sheet_name: lead.sheet_name || "",
    },
  });
}

// Pulls every sheet set to send changes to the app, or just one when the
// sheet's automatic trigger names it. Up to 300 rows per sheet per run,
// unlinked rows first. Sheets set to app to sheet are left alone here.
export async function syncSheets(service, connectionId) {
  const connections = (await listSheetConnections(service)).filter(
    (item) => item.active !== false && (!connectionId || item.id === connectionId) && PULLS.includes(directionOf(item)),
  );
  if (!connections.length) throw new Error("No sheet is set to send changes to the app.");

  const [leadPage, clientPage] = await Promise.all([
    service.entities.Lead.list("-created_date", 1000),
    service.entities.Client.list("-created_date", 500),
  ]);
  const cache = rows(leadPage);
  const clients = rows(clientPage);
  let merged = 0;
  try {
    merged = await mergeDuplicateLeads(service, cache);
  } catch {
    // The sheet pull still runs; duplicate clean-up retries next time.
  }

  const fetched = await Promise.all(
    connections.map(async (connection) => {
      try {
        return { connection, data: await fetchSheetRows(service, connection) };
      } catch (error) {
        return { connection, error: error.message };
      }
    }),
  );

  const ownerEmails = new Set();
  fetched.forEach(({ data }) => {
    (data?.rows || []).forEach((row) => {
      const mapped = mapSheetRow({ fields: row.fields });
      const email = String(mapped.owner_email || "").trim().toLowerCase();
      if (email) ownerEmails.add(email);
    });
  });
  let users = {};
  if (ownerEmails.size) {
    const found = rows(await service.entities.User.filter({ email: { $in: [...ownerEmails] } }));
    users = Object.fromEntries(found.map((user) => [String(user.email || "").toLowerCase(), user]));
  }

  let created = 0;
  let updated = 0;
  let skipped = 0;
  let more = false;
  const summaries = [];

  for (const { connection, data, error } of fetched) {
    if (error) {
      summaries.push(`${connection.name}: ${error}`);
      continue;
    }

    const all = Array.isArray(data.rows) ? data.rows : [];
    const pending = all.filter((row) => !row.lead_id);
    const linked = all.filter((row) => row.lead_id);
    const list = [...pending, ...linked].slice(0, 300);
    const entries = list.map((row) => ({
      connection_id: connection.id,
      sheet: row.sheet || data.sheet,
      row: row.row,
      fields: row.fields,
      pressledger_id: row.lead_id,
    }));

    let result;
    try {
      result = await batchUpsertLeads(service, entries, cache, clients, users);
    } catch (batchError) {
      summaries.push(`${connection.name}: ${batchError.message}`);
      continue;
    }

    const { created: sheetCreated, updated: sheetUpdated, skipped: sheetSkipped, links } = result;

    // A two-way sheet also gets the app's IDs back, so later edits line up.
    if (directionOf(connection) === "two_way" && links.length) {
      try {
        await linkSheetRows(service, connection, links);
      } catch {
        // The leads are already in; a failed link retries on the next pull.
      }
    }

    const stamp = new Date().toISOString();
    const summary = `${stamp}|${sheetCreated} new, ${sheetUpdated} updated${sheetSkipped ? `, ${sheetSkipped} skipped` : ""}`;
    try {
      await service.entities.SheetConnection.update(connection.id, { last_sync: summary });
    } catch {
      // The leads are in; the timestamp can catch up on the next run.
    }
    if (sheetCreated || sheetUpdated) {
      try {
        await service.entities.ActivityLog.create({
          actor_name: "Google Sheet",
          actor_email: "",
          action: "sheet_synced",
          entity_type: "SheetConnection",
          entity_id: connection.id,
          summary: `${connection.name}: ${sheetCreated} new, ${sheetUpdated} updated${sheetSkipped ? `, ${sheetSkipped} skipped` : ""}`,
        });
      } catch {
        // One summary note is not worth failing a finished sync.
      }
    }

    created += sheetCreated;
    updated += sheetUpdated;
    skipped += sheetSkipped;
    const hasMore = pending.length + linked.length > list.length;
    if (hasMore) more = true;
    summaries.push(
      `${connection.name}: ${sheetCreated} new, ${sheetUpdated} updated${sheetSkipped ? `, ${sheetSkipped} skipped` : ""}${hasMore ? ", more waiting" : ""}`,
    );
  }

  return { created, updated, skipped, merged, more, summaries };
}