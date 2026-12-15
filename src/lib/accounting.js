// Pure double-entry helpers: every report on screen is derived from posted
// journal entries, never from a running total stored somewhere else.

export const normalSide = (type) => (type === "asset" || type === "expense" ? "debit" : "credit");

export const buildBalances = (accounts = [], entries = []) =>
  accounts.map((account) => {
    let debit = 0;
    let credit = 0;
    entries.forEach((entry) => {
      (entry.lines || []).forEach((l) => {
        if (l.account_code !== account.code) return;
        debit += Number(l.debit || 0);
        credit += Number(l.credit || 0);
      });
    });
    const opening = Number(account.opening_balance || 0);
    const movement = normalSide(account.account_type) === "debit" ? debit - credit : credit - debit;
    return { ...account, debit, credit, balance: movement + opening };
  });

export const byType = (balances = [], type) => balances.filter((a) => a.account_type === type);

export const sum = (rows = []) => rows.reduce((total, row) => total + Number(row.balance || 0), 0);

export const cashPosition = (balances = []) =>
  balances.filter((a) => a.is_cash_account).map((a) => ({ code: a.code, name: a.name, balance: a.balance }));

const COST_OF_SALES = ["5010", "5020"];

export const profitAndLoss = (balances = []) => {
  const income = byType(balances, "income");
  const expense = byType(balances, "expense");
  const revenue = sum(income);
  const costRows = expense.filter((a) => COST_OF_SALES.includes(a.code));
  const opexRows = expense.filter((a) => !COST_OF_SALES.includes(a.code));
  const costOfSales = sum(costRows);
  const grossProfit = revenue - costOfSales;
  const opex = sum(opexRows);
  return {
    revenue,
    income,
    costOfSales,
    costRows,
    grossProfit,
    opex,
    opexRows,
    netProfit: grossProfit - opex,
  };
};

export const trialBalance = (balances = []) => {
  const debit = balances.reduce((t, a) => t + Math.max(0, a.balance), 0);
  const credit = balances.reduce((t, a) => t + Math.max(0, -a.balance), 0);
  return { rows: balances, debit, credit, balanced: Math.abs(debit - credit) < 0.01 };
};

export const balanceSheet = (balances = []) => {
  const pl = profitAndLoss(balances);
  const assets = sum(byType(balances, "asset"));
  const liabilities = sum(byType(balances, "liability"));
  const equity = sum(byType(balances, "equity")) + pl.netProfit;
  return {
    assets,
    assetRows: byType(balances, "asset"),
    liabilities,
    liabilityRows: byType(balances, "liability"),
    equity,
    equityRows: byType(balances, "equity"),
    netProfit: pl.netProfit,
    balanced: Math.abs(assets - (liabilities + equity)) < 0.5,
  };
};

export const withinRange = (date, from, to) => {
  if (!date) return false;
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
};

export const toCsv = (rows = []) => {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const escape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  return [headers.join(","), ...rows.map((r) => headers.map((h) => escape(r[h])).join(","))].join("\n");
};

export const downloadCsv = (filename, rows) => {
  const blob = new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};