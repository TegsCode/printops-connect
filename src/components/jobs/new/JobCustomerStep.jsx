import ClientPicker from "@/components/crm/ClientPicker";

export default function JobCustomerStep({ client, onChange, errors }) {
  return (
    <div>
      <h2 className="font-display text-[20px] leading-tight text-foreground">Who is it for</h2>
      <p className="mb-4 text-[11.5px] text-muted-foreground">
        Start typing a name and pick from what is already on file, or add a new customer as you go.
      </p>
      <ClientPicker value={client} onChange={onChange} errors={errors} />
    </div>
  );
}