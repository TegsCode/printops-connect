import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { callRelay } from "@/lib/relay.server";
import { isGroupChat, toLiveMessage } from "@/lib/relayLive";

const rows = (res) => (Array.isArray(res) ? res : res?.items || []);
const digits = (value) => String(value || "").replace(/\D/g, "");
const tail = (value) => digits(value).slice(-10);

const phoneTails = (record) =>
  [record.phone, record.alt_phone]
    .flatMap((value) => String(value || "").split(/[,;/]+/))
    .map(tail)
    .filter(Boolean);

// The customer's WhatsApp conversation, matched to the profile by phone number.
export const getCustomerRelayMessages = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      customer_type: z.enum(["client", "lead"]),
      customer_id: z.string().min(1).max(60),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const record =
      data.customer_type === "client"
        ? rows(await base44.entities.Client.filter({ id: data.customer_id }))[0]
        : rows(await base44.entities.Lead.filter({ id: data.customer_id }))[0];
    if (!record) return { messages: [], error: "" };

    const phones = phoneTails(record);
    if (!phones.length) return { messages: [], error: "" };

    let accounts = [];
    try {
      accounts = rows(await callRelay("list_accounts"));
    } catch (error) {
      return {
        messages: [],
        error: error.message || "WhatsApp messages are unavailable right now.",
      };
    }
    if (!accounts.length) {
      return { messages: [], error: "No WhatsApp line is connected yet." };
    }

    const live = accounts.filter((account) => account.status === "connected");
    if (!live.length) {
      return { messages: [], error: "The WhatsApp line is not connected right now." };
    }

    const messages = [];
    const seen = new Set();

    for (const account of live.slice(0, 1)) {
      const accountId = account.id || account.account_id;
      if (!accountId) continue;

      let chats = [];
      try {
        chats = rows(await callRelay("get_chats", { account_id: accountId, limit: 100 }));
      } catch {
        continue;
      }

      const matches = chats.filter(
        (chat) => !isGroupChat(chat) && phones.includes(tail(chat.chat_id)),
      );

      for (const chat of matches.slice(0, 2)) {
        let list = [];
        try {
          list = rows(
            await callRelay("get_messages", {
              chat_id: chat.chat_id,
              account_id: accountId,
              limit: 80,
            }),
          );
        } catch {
          continue;
        }

        list.forEach((item) => {
          const mapped = toLiveMessage(item, chat);
          if (seen.has(mapped.id)) return;
          seen.add(mapped.id);
          messages.push({
            ...mapped,
            chat_id: chat.chat_id,
            account_id: accountId,
            chat_name: chat.name || "",
          });
        });
      }
    }

    messages.sort((a, b) => String(a.created_date).localeCompare(String(b.created_date)));
    return { messages: messages.slice(-120), error: "" };
  });