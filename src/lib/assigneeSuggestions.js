const key = (email) => String(email || "").trim().toLowerCase();

/**
 * One or two people worth assigning this process to, based on who owns the
 * stage, who owns the lead, who has held it before and who has run earlier
 * processes for the same client.
 */
export function suggestAssignees({ process, currentStage, lead, opportunities = [], team = [] } = {}) {
  const current = key(process?.owner_email);
  const seen = new Set();
  const suggestions = [];

  const nameFor = (email, fallback) => {
    if (fallback) return fallback;
    const member = team.find((item) => key(item.email) === key(email));
    return member?.full_name || member?.email || email;
  };

  const add = (email, name, reason) => {
    const normalized = key(email);
    if (!normalized || normalized === current || seen.has(normalized)) return;
    seen.add(normalized);
    suggestions.push({ email, name: nameFor(email, name), reason });
  };

  if (currentStage?.owner_email) {
    add(currentStage.owner_email, currentStage.owner_name, "Stage owner");
  } else if (process?.stage_owner_email) {
    add(process.stage_owner_email, process.stage_owner_name, "Stage owner");
  }
  if (lead?.owner_email) add(lead.owner_email, lead.owner_name, "Lead owner");
  [...(process?.owner_history || [])]
    .reverse()
    .forEach((entry) => add(entry.to, "", "Previously assigned"));
  opportunities
    .filter((item) => item.id !== process?.id)
    .forEach((item) => add(item.owner_email, item.owner_name, "Past process"));

  return suggestions.slice(0, 2);
}