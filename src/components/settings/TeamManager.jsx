import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Plus, ShieldCheck, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { canPromote } from "@/lib/permissions";
import { listTeam } from "@/lib/team-fns";
import { getApprovalPinStatus } from "@/lib/stage-fns";
import TeamMemberDialog from "@/components/settings/TeamMemberDialog";
import InviteMemberDialog from "@/components/settings/InviteMemberDialog";
import ApprovalPinDialog from "@/components/settings/ApprovalPinDialog";

export default function TeamManager() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const loadTeam = useServerFn(listTeam);
  const loadPin = useServerFn(getApprovalPinStatus);
  const [member, setMember] = useState(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);

  const { data: team = [], isLoading } = useQuery({ queryKey: ["team"], queryFn: () => loadTeam() });
  const { data: pinStatus } = useQuery({ queryKey: ["approval-pin"], queryFn: () => loadPin() });

  const refresh = () => queryClient.invalidateQueries();
  const promote = canPromote(user);

  return (
    <section className="rounded-2xl border border-border/70 bg-card p-5 lg:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[19px] leading-tight text-foreground">Team</h2>
          <p className="max-w-md text-[11.5px] text-muted-foreground">
            Anyone who joins is staff: they see the shop's work, but only the tabs and actions you grant.
          </p>
        </div>
        <Button size="sm" onClick={() => setInviteOpen(true)}>
          <Plus className="mr-1.5 h-3.5 w-3.5" /> Invite staff
        </Button>
      </div>

      {isLoading ? (
        <p className="mt-4 flex items-center gap-2 text-[12px] text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading the team…
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border/60">
          {team.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-medium text-foreground">
                  {u.full_name || u.email}
                  {u.id === user?.id && <span className="ml-1.5 text-[10.5px] text-muted-foreground">(you)</span>}
                </p>
                <p className="truncate text-[10.5px] text-muted-foreground">
                  {u.email}
                  {u.staff_title ? ` · ${u.staff_title}` : ""}
                  {u.grants?.length ? ` · ${u.grants.length} extra permission${u.grants.length === 1 ? "" : "s"}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-secondary px-2 py-[2px] text-[10px] capitalize text-foreground">
                  {u.role === "admin" ? (u.permanent_admin ? "Founding admin" : "Admin") : "Staff"}
                </span>
                <button
                  type="button"
                  onClick={() => setMember(u)}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-md px-2 text-[12px] text-muted-foreground hover:bg-secondary hover:text-foreground sm:min-h-0 sm:py-1 sm:text-[11px]"
                >
                  <UserCog className="h-3.5 w-3.5" /> Manage
                </button>
              </div>
            </li>
          ))}
          {team.length === 0 && <li className="py-4 text-[12px] text-muted-foreground">No team members yet.</li>}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-secondary/40 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-accent" strokeWidth={1.8} />
          <div>
            <p className="text-[12px] font-medium text-foreground">Approval PIN</p>
            <p className="text-[10.5px] text-muted-foreground">
              {pinStatus?.set ? "Set. An admin types it to clear finished work." : "Not set — finished work cannot be approved yet."}
            </p>
          </div>
        </div>
        <Button size="sm" variant="outline" onClick={() => setPinOpen(true)}>
          {pinStatus?.set ? "Change PIN" : "Set PIN"}
        </Button>
      </div>

      <TeamMemberDialog
        member={member}
        open={Boolean(member)}
        onOpenChange={(next) => !next && setMember(null)}
        onSaved={refresh}
        canPromote={promote}
      />
      <InviteMemberDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onInvited={refresh}
        canPromote={promote}
      />
      <ApprovalPinDialog
        open={pinOpen}
        onOpenChange={setPinOpen}
        onSaved={refresh}
        isSet={Boolean(pinStatus?.set)}
      />
    </section>
  );
}