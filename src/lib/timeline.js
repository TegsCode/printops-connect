import { toDate } from "@/lib/relayLive";

export const TIMELINE_FILTERS = [
  { key: "all", label: "All" },
  { key: "message", label: "Messages" },
  { key: "call", label: "Calls" },
  { key: "note", label: "Notes" },
  { key: "task", label: "Tasks" },
  { key: "pipeline", label: "Pipeline" },
  { key: "payment", label: "Money", clientsOnly: true },
  { key: "job", label: "Jobs", clientsOnly: true },
];

const TASK_STATUS = {
  todo: "To do",
  in_progress: "In progress",
  waiting: "Waiting",
  done: "Done",
  cancelled: "Cancelled",
};

const PAYMENT_METHOD = {
  bank_transfer: "Bank transfer",
  cash: "Cash",
  pos: "POS",
  cheque: "Cheque",
  other: "Other",
};

const iso = (value) => {
  const date = toDate(value);
  return date ? date.toISOString() : "";
};

export function buildTimelineEntries({
  customerType = "client",
  customer = null,
  jobs = [],
  payments = [],
  tasks = [],
  messages = [],
  interactions = [],
  opportunities = [],
}) {
  const entries = [];

  if (customer) {
    if (customer.notes) {
      entries.push({
        id: "profile-note",
        type: "note",
        at: "",
        hasTime: false,
        title: "Profile note",
        detail: customer.notes,
        meta: "Saved on the profile",
      });
    }
    entries.push({
      id: "profile-created",
      type: "pipeline",
      at: iso(customer.created_date),
      hasTime: true,
      title: customerType === "lead" ? "Lead created" : "Client added",
      meta:
        customerType === "lead"
          ? [customer.source_name, customer.owner_name].filter(Boolean).join(" · ")
          : customer.client_type === "individual"
            ? "Individual"
            : "Business",
    });
  }

  opportunities.forEach((opportunity) => {
    entries.push({
      id: `opportunity-${opportunity.id}`,
      type: "pipeline",
      at: iso(opportunity.stage_since || opportunity.created_date),
      hasTime: false,
      title: `Stage: ${opportunity.stage || "New"}`,
      meta: [opportunity.pipeline_name, opportunity.owner_name, opportunity.next_step]
        .filter(Boolean)
        .join(" · "),
      amount: Number(opportunity.value || 0),
    });
  });

  interactions.forEach((item) => {
    const call = item.action === "call";
    entries.push({
      id: `interaction-${item.id}`,
      type: call ? "call" : "note",
      at: iso(item.created_date),
      hasTime: true,
      title: call ? item.summary || "Call logged" : "Note",
      detail: item.detail || (call ? "" : item.summary || ""),
      meta: `Logged by ${item.actor_name || "Team member"}`,
    });
  });

  tasks.forEach((task) => {
    entries.push({
      id: `task-${task.id}`,
      type: "task",
      at: iso(task.created_date),
      hasTime: true,
      title: task.title,
      meta: [
        "Task",
        TASK_STATUS[task.status] || task.status,
        task.approval_status === "pending"
          ? "waiting for approval"
          : task.approval_status === "approved"
            ? "approved"
            : "",
      ]
        .filter(Boolean)
        .join(" · "),
      link: { to: "/tasks/$taskId", params: { taskId: task.id } },
    });

    if (task.reviewed_on && ["approved", "rejected"].includes(task.approval_status)) {
      entries.push({
        id: `approval-${task.id}`,
        type: "task",
        at: iso(task.reviewed_on),
        hasTime: false,
        title: task.approval_status === "approved" ? "Follow-up approved" : "Follow-up sent back",
        meta: [task.reviewed_by, task.title].filter(Boolean).join(" · "),
        detail: task.review_note || "",
        link: { to: "/tasks/$taskId", params: { taskId: task.id } },
      });
    }

    if (task.reschedule_reviewed_on && ["approved", "rejected"].includes(task.reschedule_status)) {
      entries.push({
        id: `reschedule-${task.id}`,
        type: "task",
        at: iso(task.reschedule_reviewed_on),
        hasTime: false,
        title:
          task.reschedule_status === "approved" ? "New due date approved" : "New due date sent back",
        meta: [task.reschedule_reviewed_by, task.title].filter(Boolean).join(" · "),
        detail: task.reschedule_note || "",
        link: { to: "/tasks/$taskId", params: { taskId: task.id } },
      });
    }
  });

  payments.forEach((payment) => {
    entries.push({
      id: `payment-${payment.id}`,
      type: "payment",
      at: iso(payment.date_received),
      hasTime: false,
      title: "Payment received",
      meta: [
        payment.payment_number,
        PAYMENT_METHOD[payment.method] || payment.method,
        payment.job_number,
      ]
        .filter(Boolean)
        .join(" · "),
      amount: Number(payment.amount || 0),
      detail: payment.evidence_uri ? "Receipt attached" : "",
      link: { to: "/accounting/payments" },
    });
  });

  jobs.forEach((job) => {
    entries.push({
      id: `job-${job.id}`,
      type: "job",
      at: iso(job.date_received || job.created_date),
      hasTime: false,
      title: `${job.job_number} · ${job.product}`,
      meta: [job.current_stage || job.status, job.quantity ? `${job.quantity} pcs` : ""]
        .filter(Boolean)
        .join(" · "),
      amount: Number(job.total_value || 0),
      link: { to: "/jobs/$jobId", params: { jobId: job.id } },
    });

    (job.stages || []).forEach((stage, index) => {
      if (!stage?.completed_on) return;
      entries.push({
        id: `job-${job.id}-stage-${index}`,
        type: "job",
        at: iso(stage.completed_on),
        hasTime: false,
        title: `${job.job_number} · ${stage.name || "Stage"} done`,
        meta: [stage.assignee, stage.vendor_name].filter(Boolean).join(" · "),
        link: { to: "/jobs/$jobId", params: { jobId: job.id } },
      });
    });
  });

  messages.forEach((message) => {
    entries.push({
      id: `message-${message.id}`,
      type: "message",
      at: iso(message.created_date),
      hasTime: true,
      title: message.body,
      meta: message.direction === "outbound" ? "You replied" : "Customer wrote",
      link: {
        to: "/relay/$threadId",
        params: { threadId: message.chat_id },
        search: { account: message.account_id, name: message.chat_name || "" },
      },
    });
  });

  const stamp = (entry) => toDate(entry.at)?.getTime() || 0;
  return entries.sort((a, b) => stamp(b) - stamp(a));
}

const dayKey = (value) => {
  const date = toDate(value);
  if (!date) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
};

export function groupTimeline(entries) {
  const today = dayKey(new Date());
  const yesterday = dayKey(new Date(Date.now() - 86_400_000));
  const groups = [];

  entries.forEach((entry) => {
    const key = dayKey(entry.at);
    let group = groups.find((item) => item.key === key);
    if (!group) {
      group = {
        key,
        label:
          key === today
            ? "Today"
            : key === yesterday
              ? "Yesterday"
              : key
                ? new Intl.DateTimeFormat("en-NG", {
                    timeZone: "Africa/Lagos",
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  }).format(new Date(`${key}T12:00:00`))
                : "Undated",
        items: [],
      };
      groups.push(group);
    }
    group.items.push(entry);
  });

  return groups;
}

export function timelineTime(value) {
  const date = toDate(value);
  if (!date) return "";
  return date.toLocaleTimeString("en-NG", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  });
}