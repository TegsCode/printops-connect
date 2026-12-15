import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import FieldSelect from "@/components/ui/field-select";
import { saveTeamMember } from "@/lib/team-fns";
import { ACTIONS, AREAS } from "@/lib/permissions";
import { cn } from "@/lib/utils";

function GrantList({ items, grants, onToggle }) {
  return (
    <div className="divide-y divide-border/60 rounded-xl border border-border/70">
      {items.map((item) => (
        <label key={item.key} className="flex cursor-pointer items-start gap-2.5 px-3 py-2.5">
          <input
            type="checkbox"
            checked={grants.includes(item.key)}
            onChange={() => onToggle(item.key)}
            className="mt-0.5 h-3.5 w-3.5 accent-[hsl(var(--accent))]"
          />
          <span className="min-w-0">
            <span className="block text-[12.5px] text-foreground">{item.label}</span>
            <span className="block text-[10.5px] text-muted-foreground">{item.hint}</span>
          </span>
        </label>
      ))}
    </div>
  );
}

export default function TeamMemberDialog({ member, open, onOpenChange, onSaved, canPromote }) {
  const save = useServerFn(saveTeamMember);
  const [tab, setTab] = useState("basic");
  const [title, setTitle] = useState("");
  const [role, setRole] = useState("user");
  const [grants, setGrants] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !member) return;
    setTab("basic");
    setTitle(member.staff_title || "");
    setRole(member.role || "user");
    setGrants(member.grants || []);
  }, [open, member]);

  const toggle = (key) =>
    setGrants((current) => (current.includes(key) ? current.filter((k) => k !== key) : [...current, key]));

  const submit = async () => {
    setBusy(true);
    try {
      await save({ data: { user_id: member.id, role, staff_title: title, grants } });
      toast.success(`${member.full_name || member.email} updated.`);
      onOpenChange(false);
      onSaved();
    } catch (error) {
      toast.error(error?.message || "That change did not save.");
    } finally {
      setBusy(false);
    }
  };

  if (!member) return null;
  const lockedRole = !canPromote || member.permanent_admin;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-[22px]">{member.full_name || member.email}</DialogTitle>
          <DialogDescription>{member.email}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="staff-title">Role at the shop</Label>
            <Input
              id="staff-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Press operator"
              className="mt-1.5 h-9"
            />
          </div>
          <div>
            <FieldSelect
              htmlFor="staff-role"
              label="Access level"
              value={role}
              onValueChange={setRole}
              disabled={lockedRole}
              size="md"
              options={[
                { value: "user", label: "Staff" },
                { value: "admin", label: "Admin" },
              ]}
            />
            {member.permanent_admin ? (
              <p className="mt-1 text-[10.5px] text-muted-foreground">Founding admin — cannot be demoted.</p>
            ) : !canPromote ? (
              <p className="mt-1 text-[10.5px] text-muted-foreground">Only a founding admin can change access level.</p>
            ) : null}
          </div>
        </div>

        <div className="mt-1 flex gap-1 rounded-lg bg-secondary p-1">
          {[
            { key: "basic", label: "Basic permissions" },
            { key: "advanced", label: "Advanced permissions" },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={cn(
                "flex-1 rounded-md px-2 py-1.5 text-[12px] font-medium transition-colors",
                tab === t.key ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "basic" ? (
          <div>
            <p className="mb-2 text-[11px] text-muted-foreground">
              Tabs this person can open. Everyone can see jobs, production, clients and the customer web.
            </p>
            <GrantList items={AREAS} grants={grants} onToggle={toggle} />
          </div>
        ) : (
          <div>
            <p className="mb-2 text-[11px] text-muted-foreground">
              Specific things this person may do. Anything left unticked is off limits.
            </p>
            <GrantList items={ACTIONS} grants={grants} onToggle={toggle} />
          </div>
        )}

        <DialogFooter className="mt-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy} className="bg-accent text-accent-foreground hover:bg-accent/90">
            {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            Save permissions
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}