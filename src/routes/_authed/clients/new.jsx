import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { saveClient } from "@/lib/server-fns";
import { checkEmail, checkPhone } from "@/lib/validation";
import PageHeader from "@/components/PageHeader";
import ClientPicker from "@/components/crm/ClientPicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authed/clients/new")({
  head: () => ({ meta: [{ title: "New client — PressLedger" }] }),
  component: NewClientPage,
});

function NewClientPage() {
  const navigate = useNavigate();
  const submit = useServerFn(saveClient);
  const [saving, setSaving] = useState(false);
  const [client, setClient] = useState({
    client_id: "",
    name: "",
    business_name: "",
    client_type: "business",
    phone: "",
    email: "",
    address: "",
  });
  const [city, setCity] = useState("");
  const [tags, setTags] = useState("");
  const [notes, setNotes] = useState("");

  const save = async () => {
    if (client.client_id) {
      navigate({ to: "/clients/$clientId", params: { clientId: client.client_id } });
      return;
    }
    if (!client.business_name && !client.name) {
      toast.error("Enter the customer's name first.");
      return;
    }
    const phoneIssue = checkPhone(client.phone);
    if (phoneIssue) {
      toast.error(phoneIssue);
      return;
    }
    const emailIssue = checkEmail(client.email);
    if (emailIssue) {
      toast.error(emailIssue);
      return;
    }
    setSaving(true);
    try {
      const created = await submit({
        data: {
          name: client.name || client.business_name,
          business_name: client.business_name || client.name,
          client_type: client.client_type || "business",
          phone: client.phone || undefined,
          email: client.email || undefined,
          address: client.address || undefined,
          city: city || undefined,
          notes: notes || undefined,
          tags: tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
            .slice(0, 12),
        },
      });
      toast.success("Client profile created.");
      navigate({ to: "/clients/$clientId", params: { clientId: created.id } });
    } catch (error) {
      toast.error(error?.message || "That client could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[860px] px-5 pb-16 pt-7 sm:px-7 lg:px-10 lg:pt-9">
      <PageHeader
        title="New client"
        lead="Before a new profile is made, the system checks every name, phone and half-finished entry you already have."
      />

      <section className="mt-7 card-block p-5">
        <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">Who are they</h2>
        <p className="mb-4 text-[11.5px] text-muted-foreground">
          If this person is already on file, pick the bubble and you land on their existing profile.
        </p>
        <ClientPicker value={client} onChange={setClient} />
      </section>

      <section className="mt-5 card-block p-5">
        <h2 className="font-display text-[19px] font-semibold leading-tight text-foreground">The rest of the file</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <Label className="text-[11.5px] text-muted-foreground">City</Label>
            <Input value={city} onChange={(e) => setCity(e.target.value)} className="mt-1.5 h-10" placeholder="Ikeja" />
          </div>
          <div>
            <Label className="text-[11.5px] text-muted-foreground">Tags</Label>
            <Input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              className="mt-1.5 h-10"
              placeholder="school, bulk orders"
            />
          </div>
          <div className="sm:col-span-2">
            <Label className="text-[11.5px] text-muted-foreground">Notes</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1.5"
              rows={4}
              placeholder="How they found you, how they like to be reached, anything worth remembering"
            />
          </div>
        </div>
      </section>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button
          onClick={save}
          disabled={saving}
          className="h-12 bg-accent px-7 text-accent-foreground hover:bg-accent/90"
        >
          {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {client.client_id ? "Open existing profile" : "Create customer profile"}
        </Button>
        <p className="text-[11.5px] text-muted-foreground">
          Names typed in job forms build the same history.
        </p>
      </div>
    </div>
  );
}