import { createFileRoute } from "@tanstack/react-router";
import { secrets } from "base44:runtime";
import { verifyCaller } from "@/lib/auth-middleware";
import { upsertLeadFromSheet } from "@/lib/leadIntake";

// The sheet's script proves itself with the shared secret, so no app login is
// needed and nobody else can push leads in.
const verify = async ({ request }) => {
  const expected = secrets.get("LEAD_INTAKE_SECRET");
  if (!expected) return null;
  const given = request.headers.get("x-intake-secret") || "";
  return given && given === expected ? { source: "google_sheet" } : null;
};

export const Route = createFileRoute("/api/public-routes/lead-intake")({
  server: {
    middleware: [verifyCaller(verify)],
    handlers: {
      POST: async ({ request, context }) => {
        const text = await request.text();
        if (!text || text.length > 100_000) {
          return Response.json({ error: "That row is empty or too large." }, { status: 413 });
        }

        let body;
        try {
          body = JSON.parse(text);
        } catch {
          return Response.json({ error: "Send the row as JSON." }, { status: 400 });
        }

        const result = await upsertLeadFromSheet(context.getBase44().asServiceRole, body);
        if (result.skipped) {
          return Response.json(
            { error: "A business name, contact name, phone number or email is required." },
            { status: 400 },
          );
        }

        return Response.json({
          ok: true,
          lead_id: result.lead_id,
          created: result.created,
          updated: result.updated,
        });
      },
    },
  },
});