import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { isAdmin } from "@/lib/permissions";
import { callRelay } from "@/lib/relay.server";
import { isGroupChat, toDate } from "@/lib/relayLive";

const rows = (res) => (Array.isArray(res) ? res : res?.items || []);
const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();
const deny = (message) => Object.assign(new Error(message), { status: 403 });
const unique = (list) => Array.from(new Set(list.filter(Boolean)));
const digits = (value) => String(value || "").replace(/\D/g, "");
const tail = (value) => digits(value).slice(-10);
const phoneTails = (record) =>
  [record.phone, record.alt_phone]
    .flatMap((value) => String(value || "").split(/[,;/]+/))
    .map(tail)
    .filter(Boolean);

const log = (service, user, { action, entity_type, entity_id, summary }) =>
  service.entities.ActivityLog.create({
    actor_name: user?.full_name || "Team member",
    actor_email: user?.email || "",
    action,
    entity_type,
    entity_id: entity_id || "",
    summary,
  });

const canReadThread = (thread, user) =>
  isAdmin(user) ||
  same(thread.created_by_email, user.email) ||
  same(thread.assignee_email, user.email) ||
  (thread.participant_emails || []).some((email) => same(email, user.email));

async function resolveAssignee(service, data) {
  if (data.assignee_id) {
    const found = rows(await service.entities.User.filter({ id: data.assignee_id }))[0];
    if (found) return { assignee_id: found.id, assignee_name: found.full_name || "", assignee_email: found.email || "" };
  }
  if (data.assignee_email) {
    const found = rows(await service.entities.User.filter({ email: data.assignee_email }))[0];
    if (found) return { assignee_id: found.id, assignee_name: found.full_name || "", assignee_email: found.email || "" };
    return { assignee_id: "", assignee_name: data.assignee_name || "", assignee_email: data.assignee_email };
  }
  return null;
}

const preview = (body) => String(body || "").replace(/\s+/g, " ").trim().slice(0, 140);

export const createRelayThread = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      subject: z.string().min(1).max(200),
      channel: z.enum(["email", "whatsapp", "instagram", "phone", "walk_in"]),
      client_id: z.string().max(60).optional(),
      client_name: z.string().max(200).optional(),
      contact_name: z.string().max(160).optional(),
      contact_phone: z.string().max(40).optional(),
      contact_email: z.string().max(200).optional(),
      priority: z.enum(["normal", "urgent"]),
      assignee_id: z.string().max(60).optional(),
      assignee_email: z.string().max(200).optional(),
      assignee_name: z.string().max(120).optional(),
      job_id: z.string().max(60).optional(),
      message: z.string().max(4000).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;
    const user = context.user;

    let client_name = data.client_name || "";
    let contact_name = data.contact_name || "";
    if (data.client_id) {
      const client = rows(await service.entities.Client.filter({ id: data.client_id }))[0];
      if (client) {
        client_name = client.business_name || client.name;
        contact_name = contact_name || client.name || "";
      }
    }

    const job = data.job_id ? rows(await service.entities.Job.filter({ id: data.job_id }))[0] : null;
    const assignee = (await resolveAssignee(service, data)) || {
      assignee_id: user?.id || "",
      assignee_name: user?.full_name || "",
      assignee_email: user?.email || "",
    };
    const participants = unique([user.email, assignee.assignee_email]);

    const thread = await service.entities.RelayThread.create({
      subject: data.subject,
      channel: data.channel,
      status: "open",
      priority: data.priority,
      client_id: data.client_id || "",
      client_name,
      contact_name: contact_name || client_name,
      contact_phone: data.contact_phone || "",
      contact_email: data.contact_email || "",
      ...assignee,
      created_by_email: user.email || "",
      participant_emails: participants,
      job_id: job?.id || "",
      job_number: job?.job_number || "",
      last_message_at: data.message ? new Date().toISOString() : "",
      last_message_preview: data.message ? preview(data.message) : "",
      last_direction: "inbound",
    });

    if (data.message) {
      await service.entities.RelayMessage.create({
        thread_id: thread.id,
        body: data.message,
        direction: "inbound",
        channel: data.channel,
        author_name: contact_name || client_name || "Customer",
        author_email: "",
        participant_emails: participants,
      });
    }

    await log(service, user, {
      action: "relay_thread_opened",
      entity_type: "RelayThread",
      entity_id: thread.id,
      summary: `${thread.subject}${client_name ? ` · ${client_name}` : ""}`,
    });

    return thread;
  });

export const postRelayMessage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      thread_id: z.string(),
      body: z.string().min(1).max(4000),
      direction: z.enum(["inbound", "outbound", "note"]),
    }),
  )
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;
    const user = context.user;
    const thread = rows(await service.entities.RelayThread.filter({ id: data.thread_id }))[0];
    if (!thread) throw new Error("That conversation no longer exists.");
    if (!canReadThread(thread, user)) throw deny("You are not on this conversation.");

    const participants = unique([...(thread.participant_emails || []), user.email]);

    const message = await service.entities.RelayMessage.create({
      thread_id: thread.id,
      body: data.body,
      direction: data.direction,
      channel: thread.channel,
      author_name:
        data.direction === "inbound"
          ? thread.contact_name || thread.client_name || "Customer"
          : user.full_name || user.email || "Team member",
      author_email: data.direction === "inbound" ? "" : user.email || "",
      participant_emails: participants,
    });

    await service.entities.RelayThread.update(thread.id, {
      participant_emails: participants,
      last_message_at: new Date().toISOString(),
      last_message_preview: preview(data.body),
      last_direction: data.direction,
      status: data.direction === "inbound" ? "open" : data.direction === "outbound" ? "waiting" : thread.status,
    });

    return message;
  });

export const updateRelayThread = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string(),
      status: z.enum(["open", "waiting", "closed"]).optional(),
      priority: z.enum(["normal", "urgent"]).optional(),
      assignee_id: z.string().max(60).optional(),
      assignee_email: z.string().max(200).optional(),
      assignee_name: z.string().max(120).optional(),
      client_id: z.string().max(60).optional(),
      job_id: z.string().max(60).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;
    const user = context.user;
    const thread = rows(await service.entities.RelayThread.filter({ id: data.id }))[0];
    if (!thread) throw new Error("That conversation no longer exists.");
    if (!canReadThread(thread, user)) throw deny("You are not on this conversation.");

    const patch = {};
    if (data.status !== undefined) patch.status = data.status;
    if (data.priority !== undefined) patch.priority = data.priority;

    if (data.assignee_id !== undefined || data.assignee_email !== undefined) {
      if (!data.assignee_id && !data.assignee_email) {
        patch.assignee_id = "";
        patch.assignee_name = "";
        patch.assignee_email = "";
      } else {
        const assignee = await resolveAssignee(service, data);
        if (assignee) {
          patch.assignee_id = assignee.assignee_id;
          patch.assignee_name = assignee.assignee_name;
          patch.assignee_email = assignee.assignee_email;
          patch.participant_emails = unique([...(thread.participant_emails || []), assignee.assignee_email]);
        }
      }
    }

    if (data.client_id !== undefined) {
      if (data.client_id) {
        const client = rows(await service.entities.Client.filter({ id: data.client_id }))[0];
        patch.client_id = data.client_id;
        patch.client_name = client ? client.business_name || client.name : thread.client_name || "";
      } else {
        patch.client_id = "";
        patch.client_name = "";
      }
    }

    if (data.job_id !== undefined) {
      const job = data.job_id ? rows(await service.entities.Job.filter({ id: data.job_id }))[0] : null;
      patch.job_id = job?.id || "";
      patch.job_number = job?.job_number || "";
    }

    const updated = await service.entities.RelayThread.update(thread.id, patch);

    if (patch.status && patch.status !== thread.status) {
      await log(service, user, {
        action: "relay_status_changed",
        entity_type: "RelayThread",
        entity_id: thread.id,
        summary: `${thread.subject} → ${patch.status}`,
      });
    }
    if (patch.assignee_email && !same(patch.assignee_email, thread.assignee_email)) {
      await log(service, user, {
        action: "relay_assigned",
        entity_type: "RelayThread",
        entity_id: thread.id,
        summary: `${thread.subject} handed to ${patch.assignee_name || patch.assignee_email}`,
      });
    }

    return updated;
  });

/* ------------------------------------------------------------ live relay */

export const listRelayLines = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async () => {
    const result = await callRelay("list_accounts");
    return Array.isArray(result) ? result : [];
  });

export const listRelayChats = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(
    z.object({
      account_id: z.string().min(1).max(80),
      limit: z.number().min(1).max(100).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const result = await callRelay("get_chats", {
      account_id: data.account_id,
      limit: data.limit || 60,
    });
    return Array.isArray(result) ? result : [];
  });

export const listRelayMessages = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(
    z.object({
      chat_id: z.string().min(1).max(120),
      account_id: z.string().min(1).max(80),
      limit: z.number().min(1).max(200).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const result = await callRelay("get_messages", {
      chat_id: data.chat_id,
      account_id: data.account_id,
      limit: data.limit || 100,
    });
    return Array.isArray(result) ? result : [];
  });

export const listRelayContacts = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(
    z.object({
      account_id: z.string().min(1).max(80),
      search: z.string().max(120).optional(),
    }),
  )
  .handler(async ({ data }) => {
    const result = await callRelay("list_contacts", {
      account_id: data.account_id,
      ...(data.search ? { search: data.search } : {}),
    });
    return Array.isArray(result) ? result : [];
  });

export const getRelayGroup = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(
    z.object({
      jid: z.string().min(1).max(120),
      account_id: z.string().min(1).max(80),
    }),
  )
  .handler(async ({ data }) => {
    return callRelay("get_group_info", {
      jid: data.jid,
      account_id: data.account_id,
    });
  });

// Sends a reply out on the connected WhatsApp line.
export const sendRelayMessage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      to: z.string().max(40).optional(),
      chat_id: z.string().max(120).optional(),
      text: z.string().min(1).max(4000),
    }),
  )
  .handler(async ({ data }) => {
    const text = data.text.trim();
    if (!text) throw new Error("Write the message first.");

    const args = { text };
    if (data.chat_id) {
      args.chat_id = data.chat_id;
    } else {
      const phone = digits(data.to);
      if (!phone) throw new Error("That phone number is not valid.");
      // Local Nigerian numbers go out with their country code.
      args.to = phone.length === 11 && phone.startsWith("0") ? `234${phone.slice(1)}` : phone;
    }

    // Send on the line that is actually connected, not a session still starting.
    try {
      const accounts = rows(await callRelay("list_accounts"));
      const live = accounts.find((account) => account.status === "connected");
      const accountId = live?.account_id || live?.id || "";
      if (accountId) args.account_id = accountId;
    } catch {
      // Sending still works when the line list cannot be read.
    }

    const result = await callRelay("send_message", args, 20000);
    if (!result?.sent) throw new Error("Relay did not send that message.");
    return {
      sent: true,
      message_id: result.message_id || "",
      to: result.to || args.to || "",
      account: result.account || "",
    };
  });

// WhatsApp numbers that are not on a lead or client yet.
export const listUnmatchedChats = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const service = context.getBase44().asServiceRole;
    const [leads, clients] = await Promise.all([
      service.entities.Lead.list("-created_date", 500),
      service.entities.Client.list("-created_date", 500),
    ]);

    const known = new Set();
    [...rows(leads), ...rows(clients)].forEach((record) =>
      phoneTails(record).forEach((phone) => known.add(phone)),
    );

    let accounts = [];
    try {
      accounts = rows(await callRelay("list_accounts"));
    } catch (error) {
      return { chats: [], error: error.message || "Relay did not answer." };
    }

    const live = accounts.filter((account) => account.status === "connected");
    if (!live.length) {
      return { chats: [], error: "The WhatsApp line is not connected right now." };
    }

    // The shop's own number is not a customer.
    live.forEach((account) => {
      const own = tail(account.phone);
      if (own) known.add(own);
    });

    const chats = [];
    const seen = new Set();

    for (const account of live.slice(0, 1)) {
      const accountId = account.id || account.account_id;
      if (!accountId) continue;

      let list = [];
      try {
        list = rows(await callRelay("get_chats", { account_id: accountId, limit: 100 }));
      } catch {
        continue;
      }

      list.forEach((chat) => {
        if (isGroupChat(chat)) return;
        if (!String(chat.chat_id || "").endsWith("@c.us")) return;
        const chatTail = tail(chat.chat_id);
        if (!chatTail || known.has(chatTail) || seen.has(chat.chat_id)) return;
        seen.add(chat.chat_id);
        chats.push({
          chat_id: chat.chat_id,
          account_id: accountId,
          name: chat.name || "",
          phone: digits(chat.chat_id).replace(/^234/, "0"),
          last_message: chat.last_message || "",
          last_activity: chat.last_activity || "",
        });
      });
    }

    chats.sort(
      (a, b) => (toDate(b.last_activity)?.getTime() || 0) - (toDate(a.last_activity)?.getTime() || 0),
    );
    return { chats: chats.slice(0, 60), error: "" };
  });

// Links a live WhatsApp chat to a lead or client, or creates one for it.
export const linkChatToCustomer = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      chat_id: z.string().min(1).max(120),
      phone: z.string().max(40).optional(),
      name: z.string().max(200).optional(),
      target_type: z.enum(["lead", "client"]),
      target_id: z.string().max(60).optional(),
      create: z.boolean().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const service = context.getBase44().asServiceRole;
    const user = context.user;
    const chatPhone = String(data.phone || "").trim() || digits(data.chat_id).replace(/^234/, "0");
    const displayName = String(data.name || "").trim() || chatPhone;
    const today = new Date().toISOString().slice(0, 10);

    if (data.create) {
      if (data.target_type === "client") {
        const client = await context.getBase44().entities.Client.create({
          name: displayName,
          business_name: displayName,
          client_type: "business",
          phone: chatPhone,
          aliases: [displayName],
          mention_count: 1,
          status: "active",
          last_activity: today,
        });
        await log(service, user, {
          action: "client_created",
          entity_type: "Client",
          entity_id: client.id,
          summary: `${displayName} created from WhatsApp`,
        });
        return { type: "client", id: client.id, name: displayName };
      }

      const lead = await context.getBase44().entities.Lead.create({
        name: displayName,
        business_name: displayName,
        phone: chatPhone,
        business_category: "business",
        status: "new",
        source_name: "WhatsApp",
        source_channel: "WhatsApp",
        owner_id: user.id || "",
        owner_name: user.full_name || "",
        owner_email: user.email || "",
        created_by_name: user.full_name || "",
        created_by_email: user.email || "",
        last_activity: today,
      });
      await log(service, user, {
        action: "lead_created",
        entity_type: "Lead",
        entity_id: lead.id,
        summary: `${displayName} created from WhatsApp`,
      });
      return { type: "lead", id: lead.id, name: displayName };
    }

    if (!data.target_id) throw new Error("Choose who this conversation belongs to.");

    if (data.target_type === "client") {
      const client = rows(await service.entities.Client.filter({ id: data.target_id }))[0];
      if (!client) throw new Error("That client no longer exists.");
      const already = phoneTails(client).includes(tail(chatPhone));
      const phones = [client.phone, client.alt_phone].filter(Boolean);
      const aliases = unique([...(client.aliases || []), displayName]);
      const updated = await context.getBase44().entities.Client.update(client.id, {
        ...(already ? {} : { alt_phone: [...phones, chatPhone].join(", ") }),
        aliases,
      });
      await log(service, user, {
        action: "relay_linked",
        entity_type: "Client",
        entity_id: client.id,
        summary: `${displayName} linked to ${client.business_name || client.name}`,
      });
      return { type: "client", id: updated.id, name: updated.business_name || updated.name };
    }

    const lead = rows(await service.entities.Lead.filter({ id: data.target_id }))[0];
    if (!lead) throw new Error("That lead no longer exists.");
    if (!isAdmin(user) && lead.owner_email && !same(lead.owner_email, user.email)) {
      throw deny("That lead belongs to someone else.");
    }
    const already = phoneTails(lead).includes(tail(chatPhone));
    const updated = await context.getBase44().entities.Lead.update(lead.id, {
      ...(already ? {} : { alt_phone: [lead.alt_phone, chatPhone].filter(Boolean).join(", ") }),
    });
    await log(service, user, {
      action: "relay_linked",
      entity_type: "Lead",
      entity_id: lead.id,
      summary: `${displayName} linked to ${lead.business_name || lead.name}`,
    });
    return { type: "lead", id: updated.id, name: updated.business_name || updated.name };
  });