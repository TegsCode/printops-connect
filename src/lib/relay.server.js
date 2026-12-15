import { secrets } from "base44:runtime";

const RELAY_URL = "https://relay-puregold.base44.app/functions/agent";

export async function callRelay(tool, args = {}, timeoutMs = 8000) {
  const key = secrets.get("RELAY_API_KEY");
  if (!key) {
    throw Object.assign(new Error("Relay is not connected. Add the Relay API key in Secrets."), {
      status: 503,
    });
  }

  let response;
  try {
    response = await fetch(RELAY_URL, {
      method: "POST",
      headers: {
        "X-Api-Key": key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ tool, arguments: args }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      throw Object.assign(new Error("Relay did not answer in time."), { status: 504 });
    }
    throw error;
  }

  const text = await response.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }

  if (!response.ok || body?.ok === false) {
    const message = body?.error || body?.message || `Relay answered ${response.status}.`;
    throw Object.assign(new Error(message), { status: response.status });
  }

  return body?.result ?? null;
}