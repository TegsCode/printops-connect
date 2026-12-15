import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { can } from "@/lib/permissions";
import { listSheetConnections, syncSheets } from "@/lib/sheetSync.server";

const deny = (message) => Object.assign(new Error(message), { status: 403 });
const URL_PATTERN = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/;

export const getSheetConnections = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    if (!can(context.user, "settings")) throw deny("Only an admin can see the sheet connections.");
    const connections = await listSheetConnections(context.getBase44().asServiceRole);
    return { connections };
  });

export const saveSheetConnection = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      id: z.string().optional(),
      name: z.string().min(1).max(120),
      url: z.string().min(10).max(400),
      sync_direction: z.enum(["sheet_to_app", "app_to_sheet", "two_way"]).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    if (!can(context.user, "settings")) throw deny("Only an admin can connect a sheet.");
    const url = data.url.trim();
    if (!URL_PATTERN.test(url)) throw new Error("Paste the /exec web app address from Apps Script.");
    const service = context.getBase44().asServiceRole;
    if (data.id) {
      return service.entities.SheetConnection.update(data.id, {
        name: data.name.trim(),
        url,
        ...(data.sync_direction ? { sync_direction: data.sync_direction } : {}),
      });
    }
    return service.entities.SheetConnection.create({
      name: data.name.trim(),
      url,
      active: true,
      sync_direction: data.sync_direction || "sheet_to_app",
      last_sync: "",
    });
  });

export const deleteSheetConnection = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    if (!can(context.user, "settings")) throw deny("Only an admin can remove a sheet.");
    await context.getBase44().asServiceRole.entities.SheetConnection.delete(data.id);
    return { ok: true };
  });

export const syncSheetLeads = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    if (!can(context.user, "settings")) throw deny("Only an admin can sync the sheets.");
    return syncSheets(context.getBase44().asServiceRole);
  });