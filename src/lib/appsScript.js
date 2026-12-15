// The Apps Script a shop pastes into its Google Sheet. It is the bridge in both
// directions: each sheet chooses whether it sends changes to the app, receives
// changes from the app, or both. The script enforces the chosen direction.
export const buildIntakeScript = (apiUrl, connectionId = "", direction = "sheet_to_app") =>
  String.raw`/**
 * PressLedger two-way sheet link.
 * 1. Extensions > Apps Script: replace everything here with this file.
 * 2. Put your intake secret in SECRET (the same value set in the app).
 * 3. Run setup() once and approve the permissions it asks for.
 * 4. Deploy > Manage deployments > edit > Version: New version > Deploy.
 *    Execute as: Me. Who has access: Anyone.
 * 5. Paste the /exec web address once in PressLedger's Google Sheet connection.
 * After that: new form rows and sheet edits reach the app, and app changes
 * update the sheet. Nothing else needs pasting.
 */
const APP_URL = "${apiUrl}";
const SYNC_URL = "${apiUrl.replace("/lead-intake", "/sheet-sync")}";
const CONNECTION_ID = "${connectionId}";
const DIRECTION = "${direction}";
const SECRET = "PASTE_YOUR_INTAKE_SECRET_HERE";
const ID_HEADER = "PressLedger ID";

function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const props = PropertiesService.getScriptProperties();
  props.setProperty("SHEET_ID", ss.getId());
  props.setProperty("SHEET_NAME", ss.getActiveSheet().getName());
  const tabs = leadSheets();
  if (DIRECTION !== "sheet_to_app") {
    if (tabs.length) {
      tabs.forEach(function (candidate) {
        ensureIdColumn(candidate);
      });
    } else {
      ensureIdColumn(ss.getActiveSheet());
    }
  }
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    const handler = trigger.getHandlerFunction();
    if (["onFormSubmit", "onEdit", "handleFormSubmit", "handleEdit", "autoSync"].indexOf(handler) >= 0) {
      ScriptApp.deleteTrigger(trigger);
    }
  });
  ScriptApp.newTrigger("handleFormSubmit").forSpreadsheet(ss).onFormSubmit().create();
  ScriptApp.newTrigger("handleEdit").forSpreadsheet(ss).onEdit().create();
  ScriptApp.newTrigger("autoSync").timeBased().everyMinutes(15).create();
  SpreadsheetApp.getUi().alert(
    "PressLedger is connected to " + (tabs.length || 1) + " tab(s).\n\nAutomatic sync runs every 15 minutes.\n\nNext: Deploy > Manage deployments > edit > Version: New version > Deploy.\nExecute as: Me. Who has access: Anyone.\nThen paste the /exec address in PressLedger once."
  );
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu("PressLedger")
    .addItem("Sync all rows to app", "sendAllRows")
    .addItem("Push this row to app", "sendActiveRow")
    .addItem("Set up triggers", "setup")
    .addToUi();
}

function doGet(e) {
  const denied = guard(e);
  if (denied) return json(denied);
  const tabs = leadSheets();
  if (!tabs.length) {
    const fallback = sheet();
    if (!fallback) return json({ ok: false, error: "Run setup() in the sheet first." });
    tabs.push(fallback);
  }
  const rows = [];
  let total = 0;
  tabs.forEach(function (sh) {
    const header = headerRow(sh);
    const headers = headersOf(sh);
    const start = header + 1;
    const last = sh.getLastRow();
    if (last < start) return;
    const idIndex = idColumn(headers);
    const values = sh.getRange(start, 1, last - start + 1, headers.length).getValues();
    values.forEach(function (row, index) {
      const fields = {};
      let filled = false;
      headers.forEach(function (headerCell, column) {
        if (headerCell && isIdHeader(headerCell)) return;
        const value = row[column];
        if (value === "" || value === null || value === undefined) return;
        filled = true;
        const key = headerCell || "Column " + (column + 1);
        fields[key] = value instanceof Date ? formatDate(value) : String(value);
      });
      if (!filled) return;
      total += 1;
      if (rows.length >= 2000) return;
      rows.push({
        sheet: sh.getName(),
        row: start + index,
        lead_id: idIndex >= 0 ? String(row[idIndex] || "") : "",
        fields: fields,
      });
    });
  });
  return json({
    ok: true,
    sheet: tabs[0] ? tabs[0].getName() : "",
    sheets: tabs.map(function (sh) { return sh.getName(); }),
    headers: tabs[0] ? headersOf(tabs[0]) : [],
    rows: rows,
    total: total,
    truncated: total > rows.length,
  });
}

function doPost(e) {
  let body = {};
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
  } catch (error) {
    return json({ ok: false, error: "Send JSON." });
  }
  if (DIRECTION === "sheet_to_app") {
    return json({ ok: false, error: "This sheet only sends changes to the app." });
  }
  const denied = guard(e, body);
  if (denied) return json(denied);
  const sh = sheet();
  if (!sh) return json({ ok: false, error: "Run setup() in the sheet first." });
  if (body.action === "link") return json(linkRows(sh, body.links || []));
  if (body.action === "upsert") return json(upsertLead(sh, body));
  return json({ ok: false, error: "Unknown action." });
}

function handleFormSubmit(event) {
  if (!event || !event.range) return;
  const sh = event.range.getSheet();
  const headers = headersOf(sh);
  const values = event.values || event.range.getValues()[0];
  sendRow(sh, event.range.getRow(), headers, values);
}

function handleEdit(event) {
  if (!event || !event.range) return;
  const sh = event.range.getSheet();
  if (!looksLikeLeadSheet(sh)) return;
  const header = headerRow(sh);
  const headers = headersOf(sh);
  const idIndex = idColumn(headers);
  if (idIndex >= 0 && event.range.getColumn() === idIndex + 1) return;
  const start = event.range.getRow();
  const count = event.range.getNumRows();
  for (let row = start; row < start + count; row += 1) {
    if (row <= header) continue;
    const values = sh.getRange(row, 1, 1, headers.length).getValues()[0];
    if (!values.join("").trim()) continue;
    sendRow(sh, row, headers, values);
  }
}

function sendActiveRow() {
  const sh = SpreadsheetApp.getActiveSheet();
  const row = sh.getActiveCell().getRow();
  if (row <= headerRow(sh)) {
    SpreadsheetApp.getUi().alert("Select a data row first.");
    return;
  }
  const headers = headersOf(sh);
  const values = sh.getRange(row, 1, 1, headers.length).getValues()[0];
  const result = sendRow(sh, row, headers, values);
  SpreadsheetApp.getUi().alert(
    result.ok ? (result.duplicate || result.updated ? "Updated in the app." : "Sent to the app.") : result.error
  );
}

function sendAllRows() {
  const tabs = leadSheets();
  if (!tabs.length) {
    SpreadsheetApp.getUi().alert("No tab with lead columns was found.");
    return;
  }
  const started = Date.now();
  let sent = 0;
  let updated = 0;
  let failed = 0;
  for (let t = 0; t < tabs.length; t += 1) {
    const sh = tabs[t];
    const header = headerRow(sh);
    const headers = headersOf(sh);
    const start = header + 1;
    const last = sh.getLastRow();
    if (last < start) continue;
    const values = sh.getRange(start, 1, last - start + 1, headers.length).getValues();
    for (let i = 0; i < values.length; i += 1) {
      if (Date.now() - started > 270000) {
        SpreadsheetApp.getUi().alert(
          "Stopped on " + sh.getName() + " at row " + (start + i) + " to stay inside Google's limit. Run it again to continue."
        );
        return;
      }
      if (!values[i].join("").trim()) continue;
      const result = sendRow(sh, start + i, headers, values[i]);
      if (!result.ok) failed += 1;
      else if (result.created) sent += 1;
      else updated += 1;
    }
  }
  SpreadsheetApp.getUi().alert(sent + " added, " + updated + " updated, " + failed + " failed.");
}

function autoSync() {
  if (DIRECTION === "app_to_sheet") return;
  if (SECRET === "PASTE_YOUR_INTAKE_SECRET_HERE") return;
  try {
    UrlFetchApp.fetch(SYNC_URL, {
      method: "post",
      contentType: "application/json",
      headers: { "x-intake-secret": SECRET },
      payload: JSON.stringify({ connection_id: CONNECTION_ID }),
      muteHttpExceptions: true,
    });
  } catch (error) {}
}

function sendRow(sh, rowNumber, headers, values) {
  if (DIRECTION === "app_to_sheet") {
    return { ok: true, skipped: "This sheet only receives changes from the app." };
  }
  if (SECRET === "PASTE_YOUR_INTAKE_SECRET_HERE") {
    return { ok: false, error: "Add your intake secret first." };
  }
  const fields = {};
  headers.forEach(function (header, index) {
    if (header && isIdHeader(header)) return;
    const value = values[index];
    if (value === "" || value === null || value === undefined) return;
    const key = header || "Column " + (index + 1);
    fields[key] = value instanceof Date ? formatDate(value) : String(value);
  });
  const idIndex = idColumn(headers);
  const payload = {
    connection_id: CONNECTION_ID,
    sheet: sh.getName(),
    row: rowNumber,
    lead_id: idIndex >= 0 ? String(values[idIndex] || "") : "",
    submitted_at: new Date().toISOString(),
    fields: fields,
  };
  const response = UrlFetchApp.fetch(APP_URL, {
    method: "post",
    contentType: "application/json",
    headers: { "x-intake-secret": SECRET },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  });
  const code = response.getResponseCode();
  let body = {};
  try {
    body = JSON.parse(response.getContentText());
  } catch (error) {}
  if (code < 200 || code >= 300) {
    return { ok: false, error: body.error || "HTTP " + code };
  }
  if (DIRECTION === "two_way" && body.lead_id && idIndex >= 0 && String(values[idIndex] || "") !== String(body.lead_id)) {
    sh.getRange(rowNumber, idIndex + 1).setValue(body.lead_id);
  }
  return {
    ok: true,
    lead_id: body.lead_id,
    created: Boolean(body.created),
    updated: Boolean(body.updated),
    duplicate: Boolean(body.duplicate),
  };
}

function upsertLead(defaultSheet, body) {
  const lead = body.lead || {};
  const leadId = String(body.lead_id || lead.id || "");
  const tabs = leadSheets();
  const all = tabs.length ? tabs : defaultSheet ? [defaultSheet] : [];
  if (!all.length) return { ok: false, error: "Run setup() in the sheet first." };

  let firstRow = 0;
  let matched = false;
  if (leadId) {
    all.forEach(function (candidate) {
      const headers = headersOf(candidate);
      const idIndex = idColumn(headers);
      if (idIndex < 0) return;
      const row = findRowById(candidate, idIndex, leadId);
      if (!row) return;
      writeLeadRow(candidate, headers, row, lead, leadId);
      if (!firstRow) firstRow = row;
      matched = true;
    });
  }
  if (matched) return { ok: true, row: firstRow, created: false, updated: true };

  const named = lead.sheet_name ? spreadsheet().getSheetByName(lead.sheet_name) : null;
  const sh = named && looksLikeLeadSheet(named) ? named : defaultSheet || all[0];
  const headers = headersOf(sh);
  const row = findRow(sh, headers, lead);
  if (row) {
    writeLeadRow(sh, headers, row, lead, leadId);
    return { ok: true, row: row, created: false, updated: true };
  }
  const next = Math.max(sh.getLastRow() + 1, 2);
  const rowValues = headers.map(function (header) {
    if (isIdHeader(header)) return leadId;
    return valueFor(header, lead);
  });
  if (headers.length) sh.getRange(next, 1, 1, headers.length).setValues([rowValues]);
  return { ok: true, row: next, created: true, updated: false };
}

function findRow(sh, headers, lead) {
  const start = headerRow(sh) + 1;
  const last = sh.getLastRow();
  if (last < start) return 0;
  const values = sh.getRange(start, 1, last - start + 1, headers.length).getValues();
  const idIndex = idColumn(headers);
  const phone = digits(lead.phone || lead.alt_phone);
  const email = String(lead.email || "").trim().toLowerCase();
  const name = normalize(lead.business_name || lead.name);
  for (let i = 0; i < values.length; i += 1) {
    const row = values[i];
    if (idIndex >= 0 && String(row[idIndex] || "")) continue;
    let rowPhone = "";
    let rowEmail = "";
    let rowName = "";
    headers.forEach(function (header, column) {
      const key = normalize(header);
      const value = String(row[column] || "").trim();
      if (!value) return;
      if (PHONE_KEYS.indexOf(key) >= 0 && !rowPhone) rowPhone = digits(value);
      if (EMAIL_KEYS.indexOf(key) >= 0 && !rowEmail) rowEmail = value.toLowerCase();
      if (NAME_KEYS.indexOf(key) >= 0 && !rowName) rowName = normalize(value);
    });
    if (phone.length >= 7 && rowPhone.length >= 7 && rowPhone.slice(-9) === phone.slice(-9)) return start + i;
    if (email && rowEmail === email) return start + i;
    if (name && rowName === name) return start + i;
  }
  return 0;
}

function findRowById(sh, idIndex, leadId) {
  const start = headerRow(sh) + 1;
  const last = sh.getLastRow();
  if (last < start) return 0;
  const ids = sh.getRange(start, idIndex + 1, last - start + 1, 1).getValues();
  for (let i = 0; i < ids.length; i += 1) {
    if (String(ids[i][0] || "") === leadId) return start + i;
  }
  return 0;
}

function writeLeadRow(sh, headers, row, lead, leadId) {
  headers.forEach(function (header, column) {
    if (!header || isIdHeader(header)) return;
    const value = valueFor(header, lead);
    if (value !== "" && value !== null && value !== undefined) {
      sh.getRange(row, column + 1).setValue(value);
    }
  });
  const idIndex = idColumn(headers);
  if (idIndex >= 0 && leadId) sh.getRange(row, idIndex + 1).setValue(leadId);
}

function linkRows(defaultSheet, links) {
  const ss = spreadsheet();
  if (!ss) return { ok: false };
  const groups = {};
  links.forEach(function (link) {
    const name = link.sheet || (defaultSheet ? defaultSheet.getName() : "");
    if (!name) return;
    (groups[name] = groups[name] || []).push(link);
  });
  let linked = 0;
  Object.keys(groups).forEach(function (name) {
    const sh = ss.getSheetByName(name);
    if (!sh) return;
    ensureIdColumn(sh);
    const headers = headersOf(sh);
    const idIndex = idColumn(headers);
    if (idIndex < 0) return;
    const start = headerRow(sh) + 1;
    const last = sh.getLastRow();
    if (last < start) return;
    const range = sh.getRange(start, idIndex + 1, last - start + 1, 1);
    const values = range.getValues();
    groups[name].forEach(function (link) {
      const row = Number(link.row);
      if (row < start || row - start >= values.length || !link.lead_id) return;
      values[row - start][0] = link.lead_id;
      linked += 1;
    });
    range.setValues(values);
  });
  return { ok: true, linked: linked };
}

function ensureIdColumn(sh) {
  const headers = headersOf(sh);
  if (idColumn(headers) >= 0) return;
  const column = Math.max(sh.getLastColumn(), 1) + 1;
  sh.getRange(headerRow(sh), column).setValue(ID_HEADER);
}

function headersOf(sh) {
  const row = headerRow(sh);
  return sh.getRange(row, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0].map(String);
}

// Tabs often carry a title row above the real headers. The header row is the
// first row with the most name, phone, email or business columns.
function headerRow(sh) {
  const last = Math.min(sh.getLastRow(), 15);
  if (last < 1) return 1;
  const values = sh.getRange(1, 1, last, Math.max(sh.getLastColumn(), 1)).getValues();
  let best = 0;
  let score = 0;
  values.forEach(function (row, index) {
    let rowScore = 0;
    row.forEach(function (cell) {
      const field = HEADER_FIELDS[normalize(cell)];
      if (field === "business_name" || field === "name" || field === "phone" || field === "email") rowScore += 1;
    });
    if (rowScore > score) {
      score = rowScore;
      best = index;
    }
  });
  return score >= 1 ? best + 1 : 1;
}

function idColumn(headers) {
  for (let i = 0; i < headers.length; i += 1) {
    if (isIdHeader(headers[i])) return i;
  }
  return -1;
}

function isIdHeader(header) {
  return normalize(header) === "pressledger id";
}

function spreadsheet() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty("SHEET_ID");
  if (!id) return SpreadsheetApp.getActiveSpreadsheet();
  return SpreadsheetApp.openById(id);
}

function sheet() {
  const ss = spreadsheet();
  if (!ss) return null;
  const name = PropertiesService.getScriptProperties().getProperty("SHEET_NAME");
  const stored = name ? ss.getSheetByName(name) : null;
  if (stored && looksLikeLeadSheet(stored)) return stored;
  const tabs = leadSheets();
  return tabs[0] || stored || ss.getSheets()[0];
}

function leadSheets() {
  const ss = spreadsheet();
  if (!ss) return [];
  return ss.getSheets().filter(function (candidate) {
    return looksLikeLeadSheet(candidate);
  });
}

function looksLikeLeadSheet(sh) {
  const headers = headersOf(sh);
  return headers.some(function (header) {
    const field = HEADER_FIELDS[normalize(header)];
    return field === "phone" || field === "email" || field === "business_name";
  });
}

function guard(e, body) {
  if (SECRET === "PASTE_YOUR_INTAKE_SECRET_HERE") {
    return { ok: false, error: "Add the intake secret to the script." };
  }
  const given = (e && e.parameter && e.parameter.secret) || (body && body.secret) || "";
  if (given !== SECRET) return { ok: false, error: "Unauthorized" };
  return null;
}

function json(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}

function formatDate(value) {
  return Utilities.formatDate(value, Session.getScriptTimeZone(), "yyyy-MM-dd");
}

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function digits(value) {
  return String(value || "").replace(/\D/g, "");
}

const PHONE_KEYS = ["phone", "phone number", "mobile", "mobile number", "telephone", "tel", "whatsapp", "whatsapp number", "number", "phone no", "gsm", "gsm number", "phone number 1", "contact number"];
const EMAIL_KEYS = ["email", "e mail", "email address", "mail", "email id", "mail id", "e mail id"];
const NAME_KEYS = ["business name", "business", "company", "company name", "customer name", "customer", "client name", "client", "shop name", "shop", "firm", "contact person", "contact name", "contact", "name", "full name", "owner name", "customers name", "clients name", "name of customer", "name of business", "name of client", "name of company", "name of the customer", "name of the business", "name of the client", "name of the company", "customer full name", "contact persons name"];

const HEADER_FIELDS = {
  "business name": "business_name",
  "business": "business_name",
  "company": "business_name",
  "company name": "business_name",
  "customer name": "business_name",
  "customer": "business_name",
  "client name": "business_name",
  "client": "business_name",
  "shop name": "business_name",
  "shop": "business_name",
  "firm": "business_name",
  "customers name": "business_name",
  "clients name": "business_name",
  "name of customer": "business_name",
  "name of business": "business_name",
  "name of client": "business_name",
  "name of company": "business_name",
  "name of the customer": "business_name",
  "name of the business": "business_name",
  "name of the client": "business_name",
  "name of the company": "business_name",
  "business name of customer": "business_name",
  "contact person": "name",
  "contact name": "name",
  "contact": "name",
  "name": "name",
  "full name": "name",
  "owner name": "name",
  "customer full name": "name",
  "contact persons name": "name",
  "phone": "phone",
  "phone number": "phone",
  "mobile": "phone",
  "mobile number": "phone",
  "telephone": "phone",
  "tel": "phone",
  "whatsapp": "phone",
  "whatsapp number": "phone",
  "number": "phone",
  "phone no": "phone",
  "gsm": "phone",
  "gsm number": "phone",
  "phone number 1": "phone",
  "contact number": "phone",
  "alt phone": "alt_phone",
  "alternate phone": "alt_phone",
  "second phone": "alt_phone",
  "other phone": "alt_phone",
  "email": "email",
  "e mail": "email",
  "email address": "email",
  "mail": "email",
  "email id": "email",
  "mail id": "email",
  "e mail id": "email",
  "address": "address",
  "shop address": "address",
  "location": "address",
  "city": "city",
  "town": "city",
  "area": "city",
  "state": "city",
  "market": "shop_location",
  "shop location": "shop_location",
  "landmark": "shop_location",
  "stall": "shop_location",
  "business category": "business_category",
  "category": "business_category",
  "customer type": "business_category",
  "type": "business_category",
  "client type": "business_category",
  "customer category": "business_category",
  "industry": "industry",
  "sector": "industry",
  "business type": "industry",
  "products": "products",
  "product": "products",
  "interested in": "products",
  "items": "products",
  "products of interest": "products",
  "product interest": "products",
  "value": "estimated_value",
  "estimated value": "estimated_value",
  "budget": "estimated_value",
  "amount": "estimated_value",
  "deal value": "estimated_value",
  "quantity": "estimated_quantity",
  "qty": "estimated_quantity",
  "units": "estimated_quantity",
  "copies": "estimated_quantity",
  "notes": "notes",
  "note": "notes",
  "comment": "notes",
  "remarks": "notes",
  "message": "notes",
  "description": "notes",
  "additional information": "notes",
  "source": "source_name",
  "channel": "source_name",
  "lead source": "source_name",
  "source name": "source_name",
  "platform": "source_name",
  "source of lead": "source_name",
  "campaign": "campaign",
  "campaign name": "campaign",
  "owner email": "owner_email",
  "owner": "owner_email",
  "assigned to": "owner_email",
  "staff email": "owner_email",
  "sales rep email": "owner_email",
  "marketer": "assigned_marketer",
  "field marketer": "assigned_marketer",
  "assigned marketer": "assigned_marketer",
  "rep": "assigned_marketer",
  "next action": "next_action",
  "next step": "next_action",
  "follow up": "next_action",
  "follow up action": "next_action",
  "next action date": "next_action_date",
  "follow up date": "next_action_date",
  "next step date": "next_action_date",
  "decision maker": "decision_maker",
  "contact role": "decision_maker",
  "who decides": "decision_maker",
  "timeline": "timeline",
  "when": "timeline",
  "buying timeline": "timeline",
  "status": "status",
  "lead status": "status",
  "priority": "priority",
  "urgency": "priority",
};

function valueFor(header, lead) {
  const key = normalize(header);
  if (key === "pressledger id") return lead.id || "";
  const field = HEADER_FIELDS[key];
  if (!field) return "";
  const value = lead[field];
  if (value === null || value === undefined) return "";
  if (Array.isArray(value)) return value.join(", ");
  return value;
}`;