import { ChevronDown, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export default function StageOwnersPicker({ owners = [], team = [], onChange }) {
  const selected = new Set(owners.map((owner) => owner.email));
  const people = [
    ...team.map((member) => ({ email: member.email, name: member.full_name || member.email })),
    ...owners
      .filter((owner) => !team.some((member) => member.email === owner.email))
      .map((owner) => ({ email: owner.email, name: owner.name || owner.email })),
  ];
  const label =
    owners.length === 0
      ? "No one set"
      : owners.length === 1
        ? owners[0].name || owners[0].email
        : `${owners.length} people`;

  const toggle = (member) => {
    const next = selected.has(member.email)
      ? owners.filter((owner) => owner.email !== member.email)
      : [...owners, { email: member.email, name: member.name || member.email }];
    onChange(next);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 w-full justify-between px-2 text-[12px] font-normal"
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <Users className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{label}</span>
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-2" align="start">
        <p className="px-1.5 pb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          People in charge
        </p>
        <div className="max-h-56 space-y-0.5 overflow-y-auto">
          {people.map((member) => (
            <div
              key={member.email}
              className="flex items-center gap-2 rounded-md px-1.5 py-1.5 hover:bg-secondary"
            >
              <Checkbox checked={selected.has(member.email)} onCheckedChange={() => toggle(member)} />
              <button
                type="button"
                onClick={() => toggle(member)}
                className="min-w-0 flex-1 truncate text-left text-[12px] text-foreground"
              >
                {member.name}
              </button>
            </div>
          ))}
          {people.length === 0 && (
            <p className="px-1.5 py-2 text-[11.5px] text-muted-foreground">No team members yet.</p>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}