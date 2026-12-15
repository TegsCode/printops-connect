export const naira = (value, opts = {}) => {
  const n = Number(value || 0);
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: opts.decimals ?? 0,
    minimumFractionDigits: 0,
  }).format(n);
};

export const compactNaira = (value) => {
  const n = Number(value || 0);
  if (Math.abs(n) >= 1_000_000) return `₦${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 1)}m`;
  if (Math.abs(n) >= 1_000) return `₦${(n / 1_000).toFixed(n % 1_000 === 0 ? 0 : 1)}k`;
  return naira(n);
};

export const num = (value) => new Intl.NumberFormat("en-NG").format(Number(value || 0));

// Amounts are typed with their thousands separators already in place; the
// plain number is read back with parseAmount before anything is sent.
export const withCommas = (value) => {
  const cleaned = String(value ?? "").replace(/[^\d.]/g, "");
  if (!cleaned) return "";
  const [whole, ...rest] = cleaned.split(".");
  const grouped = whole.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return rest.length ? `${grouped}.${rest.join("").slice(0, 2)}` : grouped;
};

export const parseAmount = (value) => Number(String(value ?? "").replace(/,/g, "")) || 0;

export const shortDate = (value) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-NG", { day: "2-digit", month: "short", year: "numeric", timeZone: "Africa/Lagos" });
};

export const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();