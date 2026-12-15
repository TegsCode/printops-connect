import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { linkChatToCustomer } from "@/lib/relay-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function CreateCustomerDialog({ open, onOpenChange, chat, onCreated }) {
  const create = useServerFn(linkChatToCustomer);
  const navigate = useNavigate();
  const [type, setType] = useState("lead");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const chatName = String(chat.name || "");
    setName(/^\+?\d+$/.test(chatName) ? "" : chatName);
    setPhone(chat.phone || "");
    setError("");
    setSaving(false);
    // Only reset when the dialog opens or the chat changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, chat.chat_id]);

  const submit = async () => {
    const displayName = name.trim() || phone;
    if (!displayName) {
      setError("Give this contact a name.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const result = await create({
        data: {
          chat_id: chat.chat_id,
          phone,
          name: displayName,
          target_type: type,
          create: true,
        },
      });
      toast.success(`${type === "lead" ? "Lead" : "Client"} created.`);
      onCreated?.();
      onOpenChange(false);
      if (result?.id) {
        navigate(
          type === "lead"
            ? { to: "/leads/$leadId", params: { leadId: result.id } }
            : { to: "/clients/$clientId", params: { clientId: result.id } },
        );
      }
    } catch (err) {
      setError(err?.message || "That profile could not be created.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[460px]">
        <DialogHeader>
          <DialogTitle className="font-heading text-[18px]">Create a profile</DialogTitle>
          <DialogDescription>
            This conversation is not on any lead or client yet. Create one from the number.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div>
            <Label className="text-[11.5px] text-muted-foreground">Make it a</Label>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {[
                { value: "lead", label: "Lead" },
                { value: "client", label: "Client" },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setType(option.value)}
                  className={`rounded-pill border px-3 py-2 text-[12px] font-semibold transition-colors ${
                    type === option.value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-ink bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label htmlFor="create-name" className="text-[11.5px] text-muted-foreground">
              Name
            </Label>
            <Input
              id="create-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1.5"
              placeholder="Business or contact name"
              autoFocus
            />
          </div>

          <div>
            <Label htmlFor="create-phone" className="text-[11.5px] text-muted-foreground">
              Phone
            </Label>
            <Input
              id="create-phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              className="mt-1.5"
              inputMode="tel"
            />
          </div>

          {error && <p className="text-[12px] text-destructive">{error}</p>}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="button" onClick={submit} disabled={saving}>
              {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              Create {type === "lead" ? "lead" : "client"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}