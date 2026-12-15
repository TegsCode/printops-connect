const MEDIA_LABELS = {
  image: "Photo",
  album: "Album",
  album_item: "Photo",
  video: "Video",
  audio: "Voice note",
  ptt: "Voice note",
  document: "Document",
  sticker: "Sticker",
  location: "Location",
  contact: "Contact",
};

export function toDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const numeric = Number(value);
  if (Number.isFinite(numeric) && numeric > 0) {
    const ms = numeric < 1_000_000_000_000 ? numeric * 1000 : numeric;
    return new Date(ms);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function liveIso(value) {
  const date = toDate(value);
  return date ? date.toISOString() : "";
}

export function chatStamp(value) {
  const date = toDate(value);
  if (!date) return "";
  const now = new Date();
  const sameDay = date.toDateString() === now.toDateString();
  return sameDay
    ? date.toLocaleTimeString("en-NG", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Africa/Lagos",
      })
    : date.toLocaleDateString("en-NG", {
        day: "2-digit",
        month: "short",
        timeZone: "Africa/Lagos",
      });
}

export function chatTitle(chat) {
  const name = chat?.name || "";
  if (chat?.is_group && /^\+?\d+$/.test(name)) return "Group chat";
  return name || chat?.chat_id || "Conversation";
}

export function isGroupChat(chat) {
  return Boolean(chat?.is_group) || String(chat?.chat_id || "").endsWith("@g.us");
}

export function mediaLabel(kind) {
  return MEDIA_LABELS[kind] || "Attachment";
}

export function toLiveMessage(message, chat) {
  const outbound = Boolean(message?.from_me);
  const kind = message?.kind || (message?.has_media ? "media" : "text");
  const text = String(message?.text || "").trim();
  const fallbackAuthor = chat?.is_group ? "Group member" : chat?.name || "Customer";
  return {
    id:
      message?.id ||
      `${message?.at || ""}-${outbound ? "out" : "in"}-${text.slice(0, 24)}`,
    direction: outbound ? "outbound" : "inbound",
    author_name: message?.author || (outbound ? "You" : fallbackAuthor),
    body: text || (message?.has_media ? mediaLabel(kind) : "Message"),
    created_date: liveIso(message?.at),
    kind,
    has_media: Boolean(message?.has_media),
    status: outbound ? "sent" : "",
    pending: Boolean(message?.pending),
    live: true,
  };
}