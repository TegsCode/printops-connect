import { redirect } from "@tanstack/react-router";

// Area access: these are the tabs a staff member only sees when granted.
export const AREAS = [
  { key: "accounting", label: "Accounting", hint: "Payments, expenses, ledger and accounts" },
  { key: "vendors", label: "Vendors & suppliers", hint: "Who the shop owes, and what for" },
  { key: "reports", label: "Reports", hint: "Profit, sales and money reports" },
  { key: "assistant", label: "Assistant", hint: "Ask questions about the shop's records" },
  { key: "settings", label: "Settings", hint: "Catalogue, workflows, accounts and team" },
];

// Advanced access: specific things a staff member may do inside the app.
export const ACTIONS = [
  { key: "stages.move_any", label: "Move any production stage", hint: "Otherwise only stages assigned to them" },
  { key: "approvals.review", label: "Approve or reject completed work", hint: "Clear work staff have marked done" },
  { key: "clients.edit", label: "Edit client profiles", hint: "Staff can add clients, but not change them" },
  { key: "catalog.manage", label: "Edit products & workflows", hint: "The shop's catalogue and stage lists" },
  { key: "accounts.manage", label: "Manage the chart of accounts", hint: "Add or change ledger accounts" },
  { key: "journal.post", label: "Post manual journal entries", hint: "Direct double-entry corrections" },
  { key: "team.manage", label: "Manage the team", hint: "Invite staff and set their permissions" },
  { key: "team.promote", label: "Promote or demote admins", hint: "Only the founding admins have this by default" },
];

export const ALL_GRANTS = [...AREAS, ...ACTIONS].map((g) => g.key);

export const isAdmin = (user) => user?.role === "admin";
export const isPermanentAdmin = (user) => Boolean(user?.permanent_admin);
export const userGrants = (user) => user?.permissions?.grants || [];

export const can = (user, key) => {
  if (!user) return false;
  const granted = userGrants(user).includes(key);
  // Promoting admins is the one thing a promoted admin does not get for free.
  if (key === "team.promote") return isPermanentAdmin(user) || granted;
  return isAdmin(user) || granted;
};

export const canPromote = (user) => can(user, "team.promote");

const same = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

// A stage belongs to a staff member when the admin assigned it to them.
export const isMyStage = (stage, user) =>
  Boolean(user) && (same(stage?.assignee_email, user.email) || same(stage?.assignee, user.full_name));

export const stageIsOpen = (stage) =>
  ["pending", "in_progress", "on_hold", "awaiting_materials", "outsourced"].includes(stage?.status);

// Spread into a route's options: only an admin or a granted staff member gets in.
export const requireGrant = (key) => ({
  beforeLoad: ({ context }) => {
    if (!can(context.user, key)) throw redirect({ to: "/" });
  },
});