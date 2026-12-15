import { createFileRoute } from "@tanstack/react-router";
import { secrets } from "base44:runtime";
import { verifyCaller } from "@/lib/auth-middleware";
import { syncSheets } from "@/lib/sheetSync.server";

// The sheet's automatic trigger calls this with the shared secret. It names
// its own connection so only that sheet is pulled.
const verify = async ({ request }) => {
  const expected = secrets.get("LEAD_INTAKE_SECRET");
  if (!expected) return null;
  const given = request.headers.get("x-intake-secret") || "";
  return given && given === expected ? { source: "google_sheet" } : null;
};

export const Route = createFileRoute("/api/public-routes/sheet-sync")({
  server: {
    middleware: [verifyCaller(verify)],
    handlers: {
      POST: async ({ request, context }) => {
        const body = await request.json().catch(() => ({}));
        const connectionId = String(body?.connection_id || "").slice(0, 60);
        const result = await syncSheets(context.getBase44().asServiceRole, connectionId);
        return Response.json({ ok: true, ...result });
      },
    },
  },
});