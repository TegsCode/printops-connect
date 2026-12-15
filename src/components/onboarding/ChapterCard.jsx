import { Check, Lock } from "lucide-react";
import MockScreen from "@/components/onboarding/MockScreen";
import FlowPlayer from "@/components/onboarding/FlowPlayer";
import { cn } from "@/lib/utils";

function Note({ n, text }) {
  return (
    <li className="flex gap-2">
      <span className="mt-[1px] flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-destructive px-1 font-mono text-[9.5px] font-bold leading-none text-destructive-foreground">
        {n}
      </span>
      <p className="text-[12px] leading-relaxed text-muted-foreground">{text}</p>
    </li>
  );
}

function RoleList({ label, items, tone }) {
  return (
    <div className={cn("rounded-block border p-3.5", tone === "admin" ? "border-ink bg-secondary/40" : "border-ink bg-card")}>
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
      <ul className="mt-2 space-y-1.5">
        {items.map((item) => (
          <li key={item} className="flex gap-2 text-[12.5px] leading-relaxed text-foreground">
            <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-accent" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ChapterCard({ chapter, role, done, onToggle }) {
  const asStaff = role === "staff";
  const screen = asStaff && chapter.staffScreen ? chapter.staffScreen : chapter.screen;
  const notes = asStaff && chapter.staffNotes ? chapter.staffNotes : chapter.notes;

  return (
    <section id={chapter.id} className="card-block scroll-mt-6 overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink px-4 py-4 sm:px-5">
        <div className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-ink bg-secondary font-mono text-[11px] font-bold text-foreground">
            {String(chapter.num).padStart(2, "0")}
          </span>
          <div>
            <h2 className="font-heading text-[17px] font-semibold leading-tight tracking-tight text-foreground">
              {chapter.title}
            </h2>
            <p className="mt-1 max-w-[70ch] text-[12.5px] leading-relaxed text-muted-foreground">{chapter.lead}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onToggle(chapter.id)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors",
            done
              ? "border-success/40 bg-success/10 text-success"
              : "border-ink text-muted-foreground hover:bg-secondary hover:text-foreground",
          )}
        >
          <Check className="h-3 w-3" />
          {done ? "Done" : "Mark read"}
        </button>
      </div>

      <div className="space-y-4 px-4 py-4 sm:px-5">
        <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
          <MockScreen screen={screen} />
          {notes?.length ? (
            <div>
              <p className="label-eyebrow">What the red marks point at</p>
              <ul className="mt-2 space-y-2">
                {notes.map((note) => (
                  <Note key={note.n} n={note.n} text={note.text} />
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        {chapter.demo ? <FlowPlayer title={chapter.demo.title} frames={chapter.demo.frames} /> : null}

        <div className={cn("grid gap-3", role === "both" ? "md:grid-cols-2" : "")}>
          {role !== "staff" ? <RoleList label="As an admin" items={chapter.admin} tone="admin" /> : null}
          {role !== "admin" ? <RoleList label="As a staff member" items={chapter.staff} tone="staff" /> : null}
        </div>

        {chapter.gate ? (
          <p className="flex items-start gap-1.5 text-[11.5px] leading-relaxed text-muted-foreground">
            <Lock className="mt-[2px] h-3 w-3 shrink-0" />
            <span>{chapter.gate}</span>
          </p>
        ) : null}
      </div>
    </section>
  );
}