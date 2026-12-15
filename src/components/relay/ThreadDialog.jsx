import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { createRelayThread } from "@/lib/relay-fns";
import { useAuth } from "@/lib/AuthContext";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import FieldSelect from "@/components/ui/field-select";
import { CHANNELS } from "@/components/relay/ThreadRow";

const PRIORITIES = [
  { value: "normal", label: "Normal" },
  { value: "urgent", label: "Urgent" },
];

const blank = (user) => ({
  subject: "",
  channel: "whatsapp",
  client_id: "",
  contact_name: "",
  contact_phone: "",
  contact_email: "",
  priority: "normal",
  assignee_email: user?.email || "",
  message: "",
});

export default function ThreadDialog({ open, onOpenChange, clients = [], team = [], defaults = {} }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const create = useServerFn(createRelayThread);
  const [form, setForm] = useState(() => blank(user));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setForm({ ...blank(user), ...defaults });
      setError("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const clientOptions = useMemo(
    () => clients.map((client) => ({ value: client.id, label: client.business_name || client.name })),
    [clients],
  );
  const teamOptions = useMemo(
    () => team.map((member) => ({ value: member.email, label: member.full_name || member.email })),
    [team],
  );

  const submit = async (event) => {
    event.preventDefault();
    if (!form.subject.trim()) {
      setError("Give the conversation a short subject.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const thread = await create({ data: { ...form, subject: form.subject.trim() } });
      toast.success("Conversation opened.");
      await queryClient.invalidateQueries();
      onOpenChange(false);
      navigate({ to: "/relay/$threadId", params: { threadId: thread.id } });
    } catch (err) {
      setError(err?.message || "That did not go through.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-[540px]">
        <DialogHeader>
          <DialogTitle className="font-heading text-[19px]">New conversation</DialogTitle>
          <DialogDescription>
            Log a customer enquiry and hand it to whoever should answer it.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <Label htmlFor="relay-subject" className="text-[11.5px] text-muted-foreground">
              What it is about
            </Label>
            <Input
              id="relay-subject"
              value={form.subject}
              onChange={(event) => set("subject", event.target.value)}
              placeholder="Asking if the banners will be ready Friday"
              className="mt-1.5"
              autoFocus
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <FieldSelect
              label="Came in by"
              value={form.channel}
              onValueChange={(value) => set("channel", value)}
              options={CHANNELS.map(({ value, label }) => ({ value, label }))}
            />
            <FieldSelect
              label="Client"
              value={form.client_id}
              onValueChange={(value) => set("client_id", value)}
              options={clientOptions}
              emptyOption="Not a known client"
            />
            <div>
              <Label htmlFor="relay-contact" className="text-[11.5px] text-muted-foreground">
                Who is asking
              </Label>
              <Input
                id="relay-contact"
                value={form.contact_name}
                onChange={(event) => set("contact_name", event.target.value)}
                placeholder="Name, if it is not the client"
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="relay-phone" className="text-[11.5px] text-muted-foreground">
                Phone
              </Label>
              <Input
                id="relay-phone"
                value={form.contact_phone}
                onChange={(event) => set("contact_phone", event.target.value)}
                placeholder="0803 000 0000"
                className="mt-1.5"
              />
            </div>
            <FieldSelect
              label="Hand it to"
              value={form.assignee_email}
              onValueChange={(value) => set("assignee_email", value)}
              options={teamOptions}
            />
            <FieldSelect
              label="Priority"
              value={form.priority}
              onValueChange={(value) => set("priority", value)}
              options={PRIORITIES}
            />
          </div>

          <div>
            <Label htmlFor="relay-first" className="text-[11.5px] text-muted-foreground">
              What they said
            </Label>
            <Textarea
              id="relay-first"
              value={form.message}
              onChange={(event) => set("message", event.target.value)}
              placeholder="Paste or summarise the message. You can leave this and add it later."
              className="mt-1.5 min-h-[90px] text-[12.5px]"
            />
          </div>

          {error && <p className="text-[11.5px] text-destructive">{error}</p>}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="w-full sm:w-auto">
              {saving && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
              Open conversation
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}