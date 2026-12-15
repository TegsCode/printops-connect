import { basics } from "@/components/onboarding/content/basics";
import { work } from "@/components/onboarding/content/work";
import { money } from "@/components/onboarding/content/money";

export const CHAPTERS = [...basics, ...work, ...money];

export const GROUPS = [
  { label: "Foundations", ids: ["start", "permissions", "dashboard"] },
  { label: "The work", ids: ["jobs", "new-job", "job-detail", "tasks", "production", "approvals"] },
  { label: "Relationships", ids: ["clients"] },
  { label: "The money", ids: ["payments", "expenses", "vendors", "reports"] },
  { label: "Insight & setup", ids: ["assistant", "settings"] },
];