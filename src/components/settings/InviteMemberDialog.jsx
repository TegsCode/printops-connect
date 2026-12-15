import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import FieldSelect from "@/components/ui/field-select";
import { inviteTeamMember } from "@/lib/team-fns";

export default function InviteMemberDialog({ open, onOpenChange, onInvited, canPromote }) {
  const invite = useServerFn(inviteTeamMember);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("user");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.trim()) {
      toast.error("An email address is needed.");
      return;
    }
    setBusy(true);
    try {
      await invite({ data: { email: email.trim(), role } });
      toast.success(`Invite sent to ${email.trim()}.`);
      setEmail("");
      setRole("user");
      onOpenChange(false);
      onInvited();
    } catch (error) {
      toast.error(error?.message || "That invite did not go out.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-[22px]">Invite someone</DialogTitle>
          <DialogDescription>They join as staff with no extra permissions until you grant them.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label htmlFor="invite-email">Email address</Label>
            <Input
              id="invite-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@shop.com"
              className="mt-1.5 h-10"
            />
          </div>
          <div>
            <FieldSelect
              htmlFor="invite-role"
              label="Access level"
              value={role}
              onValueChange={setRole}
              options={[
                { value: "user", label: "Staff" },
                ...(canPromote ? [{ value: "admin", label: "Admin" }] : []),
              ]}
            />
          </div>
        </div>
        <DialogFooter className="mt-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={busy} className="bg-accent text-accent-foreground hover:bg-accent/90">
            {busy && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            Send invite
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}