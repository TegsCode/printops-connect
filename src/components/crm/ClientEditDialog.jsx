import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { saveClient } from "@/lib/server-fns";
import { checkEmail, checkPhone } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const EMPTY = {
  business_name: "",
  name: "",
  client_type: "business",
  phone: "",
  alt_phone: "",
  email: "",
  address: "",
  city: "",
  tags: "",
};

export default function ClientEditDialog({ open, onOpenChange, client }) {
  const submit = useServerFn(saveClient);
  const queryClient = useQueryClient();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(EMPTY);

  useEffect(() => {
    if (!open || !client) return;
    setForm({
      business_name: client.business_name || "",
      name: client.name || "",
      client_type: client.client_type || "business",
      phone: client.phone || "",
      alt_phone: client.alt_phone || "",
      email: client.email || "",
      address: client.address || "",
      city: client.city || "",
      tags: (client.tags || []).join(", "),
    });
  }, [open, client]);

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  const save = async () => {
    if (!form.business_name && !form.name) {
      toast.error("Enter the customer's name first.");
      return;
    }
    const phoneIssue = checkPhone(form.phone);
    if (phoneIssue) {
      toast.error(phoneIssue);
      return;
    }
    const emailIssue = checkEmail(form.email);
    if (emailIssue) {
      toast.error(emailIssue);
      return;
    }
    setSaving(true);
    try {
      await submit({
        data: {
          id: client.id,
          name: form.name || form.business_name,
          business_name: form.business_name || form.name,
          client_type: form.client_type,
          phone: form.phone || undefined,
          alt_phone: form.alt_phone || undefined,
          email: form.email || undefined,
          address: form.address || undefined,
          city: form.city || undefined,
          tags: form.tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 12),
        },
      });
      await queryClient.invalidateQueries();
      toast.success("Profile updated.");
      onOpenChange(false);
    } catch (error) {
      toast.error(error?.message || "The profile could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-[22px] font-normal">Edit profile</DialogTitle>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label className="text-[11.5px] text-muted-foreground">Business or customer name</Label>
            <Input value={form.business_name} onChange={set("business_name")} className="mt-1.5 h-10" />
          </div>
          <div>
            <Label className="text-[11.5px] text-muted-foreground">Contact person</Label>
            <Input value={form.name} onChange={set("name")} className="mt-1.5 h-10" />
          </div>
          <div>
            <Label className="text-[11.5px] text-muted-foreground">Customer type</Label>
            <Select
              value={form.client_type}
              onValueChange={(value) => setForm((current) => ({ ...current, client_type: value }))}
            >
              <SelectTrigger className="mt-1.5 h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="business">Business</SelectItem>
                <SelectItem value="individual">Individual</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-[11.5px] text-muted-foreground">Phone</Label>
            <Input value={form.phone} onChange={set("phone")} className="mt-1.5 h-10" />
          </div>
          <div>
            <Label className="text-[11.5px] text-muted-foreground">Other phone</Label>
            <Input value={form.alt_phone} onChange={set("alt_phone")} className="mt-1.5 h-10" />
          </div>
          <div className="sm:col-span-2">
            <Label className="text-[11.5px] text-muted-foreground">Email</Label>
            <Input value={form.email} onChange={set("email")} className="mt-1.5 h-10" />
          </div>
          <div className="sm:col-span-2">
            <Label className="text-[11.5px] text-muted-foreground">Address</Label>
            <Input value={form.address} onChange={set("address")} className="mt-1.5 h-10" />
          </div>
          <div>
            <Label className="text-[11.5px] text-muted-foreground">City</Label>
            <Input value={form.city} onChange={set("city")} className="mt-1.5 h-10" />
          </div>
          <div>
            <Label className="text-[11.5px] text-muted-foreground">Tags</Label>
            <Input value={form.tags} onChange={set("tags")} placeholder="school, bulk orders" className="mt-1.5 h-10" />
          </div>
        </div>

        <div className="mt-1 flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving} className="bg-accent text-accent-foreground hover:bg-accent/90">
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save changes
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}