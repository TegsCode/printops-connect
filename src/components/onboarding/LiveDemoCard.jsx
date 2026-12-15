import { MonitorPlay, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTour } from "@/components/tour/TourContext";

const COVERS = [
  "The dashboard, top to bottom",
  "Booking a job, step by step",
  "A job's stages, approvals and redo",
  "My tasks, and what Mark done does",
  "Clients, profiles and the customer web",
  "Production, vendors and approvals",
  "Payments, expenses and the ledger",
  "Reports, the assistant and settings",
];

export default function LiveDemoCard() {
  const tour = useTour();

  return (
    <section className="overflow-hidden rounded-block border border-panel bg-panel text-panel-foreground">
      <div className="grid gap-6 p-6 sm:grid-cols-[1.4fr_1fr] sm:items-center sm:p-8">
        <div>
          <p className="inline-flex items-center gap-1.5 rounded-pill border border-panel-foreground/20 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-panel-foreground/70">
            <MonitorPlay className="h-3 w-3" /> Live demo
          </p>
          <h2 className="mt-3 font-display text-[24px] font-semibold leading-tight text-panel-foreground sm:text-[27px]">
            Walk the whole shop, on the real screens
          </h2>
          <p className="mt-2 max-w-[52ch] text-[13px] leading-relaxed text-panel-foreground/70">
            It goes tab by tab, and on every screen it works down the page: it points at one thing, waits for you to
            click it, then explains what it does in a line or two. Nothing is saved along the way, so a new staff member
            can practise without touching a single record.
          </p>
          <p className="mt-2 max-w-[52ch] text-[12px] leading-relaxed text-panel-foreground/50">
            A new team member gets this by itself the first time they sign in. Anyone can replay it from here.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button variant="accent" size="lg" onClick={tour.start} className="inline-flex w-full gap-2 sm:w-auto">
              <Play className="h-4 w-4" /> Start the live demo
            </Button>
            <p className="hidden text-[11.5px] text-panel-foreground/55 lg:block">
              One screen at a time · press Esc to leave at any point
            </p>
            <p className="text-[11.5px] leading-relaxed text-panel-foreground/60 lg:hidden">
              One screen at a time · tap the X to leave at any point
            </p>
          </div>
        </div>

        <ul className="space-y-1.5 rounded-block border border-panel-foreground/15 p-4">
          {COVERS.map((line) => (
            <li key={line} className="flex items-start gap-2 text-[12px] leading-snug text-panel-foreground/80">
              <span className="mt-[6px] h-1 w-1 shrink-0 rounded-full bg-accent" />
              {line}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}