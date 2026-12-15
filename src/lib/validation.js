// Nigerian mobile numbers: 11 digits starting 070/071/080/081/090/091.
const NIGERIAN_MOBILE = /^0(7[01]|8[01]|9[01])\d{8}$/;

/** Strip spaces and a +234 country code so a number can be checked. */
export const normalizePhone = (raw = "") => {
  const cleaned = String(raw).replace(/[^\d+]/g, "");
  if (cleaned.startsWith("+234")) return `0${cleaned.slice(4)}`;
  if (cleaned.startsWith("234")) return `0${cleaned.slice(3)}`;
  return cleaned.replace(/\+/g, "");
};

/** Empty string means valid (the field is optional). */
export const checkPhone = (raw = "") => {
  const value = String(raw || "").trim();
  if (!value) return "";
  if (!NIGERIAN_MOBILE.test(normalizePhone(value))) {
    return "Use an 11-digit Nigerian number starting 070, 080, 081, 090 or 091.";
  }
  return "";
};

export const checkEmail = (raw = "") => {
  const value = String(raw || "").trim();
  if (!value) return "";
  if (!value.includes("@") || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
    return "Enter an email address with an @ and a domain, like name@business.com.";
  }
  return "";
};