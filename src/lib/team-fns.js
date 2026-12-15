import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { can } from "@/lib/permissions";

const rows = (res) => (Array.isArray(res) ? res : res?.items || []);
const deny = (message) => Object.assign(new Error(message), { status: 403 });

const shape = (u) => ({
  id: u.id,
  full_name: u.full_name || "",
  email: u.email || "",
  role: u.role || "user",
  staff_title: u.staff_title || "",
  permanent_admin: Boolean(u.permanent_admin),
  grants: u.permissions?.grants || [],
});

export const listTeam = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    if (!can(context.user, "team.manage")) throw deny("Only an admin can see the team.");
    const list = rows(await context.getBase44().asServiceRole.entities.User.list("-created_date", 200));
    return list.map(shape);
  });

// Names only, for choosing who owns a production stage.
export const listTeamDirectory = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const list = rows(await context.getBase44().asServiceRole.entities.User.list("-created_date", 200));
    return list.map((u) => ({ id: u.id, full_name: u.full_name || "", email: u.email || "" }));
  });

export const saveTeamMember = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      user_id: z.string(),
      role: z.enum(["admin", "user"]).optional(),
      staff_title: z.string().max(80).optional(),
      grants: z.array(z.string().max(40)).max(40).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const actor = context.user;
    if (!can(actor, "team.manage")) throw deny("Only an admin can change permissions.");
    const service = context.getBase44().asServiceRole;
    const target = rows(await service.entities.User.filter({ id: data.user_id }))[0];
    if (!target) throw new Error("That person is not on the team.");

    const currentRole = target.role || "user";
    if (target.permanent_admin && data.role === "user") throw new Error("A founding admin cannot be demoted.");
    if (data.role && data.role !== currentRole && !can(actor, "team.promote")) {
      throw deny("Only a founding admin can promote or demote admins.");
    }

    const patch = {};
    if (data.role) patch.role = data.role;
    if (data.staff_title !== undefined) patch.staff_title = data.staff_title;
    if (data.grants) patch.permissions = { grants: data.grants };
    const updated = await service.entities.User.update(target.id, patch);

    await service.entities.ActivityLog.create({
      actor_name: actor.full_name || actor.email || "Admin",
      actor_email: actor.email || "",
      action: "team_updated",
      entity_type: "User",
      entity_id: target.id,
      summary: `${target.full_name || target.email} · ${patch.role || currentRole}`,
    });
    return shape(updated);
  });

export const inviteTeamMember = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ email: z.string().email().max(200), role: z.enum(["admin", "user"]) }))
  .handler(async ({ data, context }) => {
    if (!can(context.user, "team.manage")) throw deny("Only an admin can invite staff.");
    if (data.role === "admin" && !can(context.user, "team.promote")) {
      throw deny("Only a founding admin can invite another admin.");
    }
    await context.getBase44().asServiceRole.users.inviteUser(data.email, data.role);
    return { ok: true };
  });