import { base44 } from "@/api/base44Client";

export const unwrap = (res) => (Array.isArray(res) ? res : res?.items || []);

export const listAll = async (entity, sort = "-created_date", limit = 300) =>
  (Array.isArray(entity) ? entity : await entity.list(sort, limit)) || [];

export const filterAll = async (entity, query, limit = 300) => {
  const res = await entity.filter(query, { limit });
  return Array.isArray(res) ? res : res?.items || [];
};

export const todayISO = () => new Date().toISOString().slice(0, 10);

export const accountCodes = {
  cash: "1010",
  bank: "1020",
  receivable: "1100",
  payable: "2100",
  revenue: "4010",
};

export const cashAccountOptions = (accounts = []) =>
  accounts.filter((a) => a.is_cash_account).map((a) => ({ code: a.code, label: `${a.code} · ${a.name}` }));