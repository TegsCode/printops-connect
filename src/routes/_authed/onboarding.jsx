import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Lock, ShieldCheck, Users } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import ChapterCard from "@/components/onboarding/ChapterCard";
import LiveDemoCard from "@/components/onboarding/LiveDemoCard";
import { CHAPTERS, GROUPS } from "@/components/onboarding/content/index";
import { useAuth } from "@/lib/AuthContext";
import { cn } from "@/lib/utils";

const STORE = "pressledger-onboarding-read";

export const Route = createFileRoute("/_authed/onboarding")({
  head: () => ({ meta: [{ title: "Onboarding — PressLedger" }] }),
  component: OnboardingPage,
});

const ROLES = [
  { key: "both", label: "Both views", icon: Users },
  { key: "admin", label: "Admin", icon: ShieldCheck },
  { key: "staff", label: "Staff", icon: Users },
];

const LOCKED_TABS = "Approvals, Accounting, Vendors, Reports, Assistant and Settings";

function OnboardingPage() {
  const { user } = useAuth();
  const [role, setRole] = useState(null);
  const [read, setRead] = useState([]);

  // Progress lives in this browser only: it is a reading aid, not a record.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE);
      if (raw) setRead(JSON.parse(raw) || []);
    } catch {
      // A browser that blocks storage simply starts at zero.
    }
  }, []);

  // A staff member opens straight onto their own version of the app.
  useEffect(() => {
    if (!user || role !== null) return;
    setRole(user.role === "admin" ? "both" : "staff");
  }, [user, role]);

  const view = role || "both";
  // Staff never get these tabs unless someone grants them, so the guide leaves
  // them out instead of describing screens they cannot open.
  const visible = view === "staff" ? CHAPTERS.filter((chapter) => !chapter.requires) : CHAPTERS;
  const visibleIds = visible.map((chapter) => chapter.id);

  const toggle = (id) => {
    setRead((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      try {
        localStorage.setItem(STORE, JSON.stringify(next));
      } catch {
        // Reading progress is not worth failing over.
      }
      return next;
    });
  };

  const readCount = read.filter((id) => visibleIds.includes(id)).length;
  const percent = visible.length ? Math.round((readCount / visible.length) * 100) : 0;

  return (
    <div className="mx-auto max-w-[1280px] overflow-x-clip px-4 pb-16 pt-6 sm:px-6 sm:pt-7 lg:px-10 lg:pt-9">
      <PageHeader
        eyebrow="Read once, then keep it as the reference"
        title="Team onboarding"
        lead="Every tab in the app, in the order you meet it: what it is for, what an admin does there, what a staff member does there, and what the red marks on each screen point at."
      />

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {ROLES.map((option) => {
            const Icon = option.icon;
            const active = view === option.key;
            return (
              <button
                key={option.key}
                type="button"
                onClick={() => setRole(option.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-[12px] font-medium transition-colors",
                  active
                    ? "border-foreground bg-foreground text-background"
                    : "border-ink text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {option.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="h-1.5 w-28 overflow-hidden rounded-full bg-ink">
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${percent}%` }} />
          </div>
          <p className="font-mono text-[11px] text-muted-foreground">
            {readCount}/{visible.length} read
          </p>
        </div>
      </div>

      {view === "staff" ? (
        <div className="mt-4 flex items-start gap-2 rounded-block border border-ink bg-secondary/50 px-3.5 py-2.5">
          <Lock className="mt-[2px] h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <p className="text-[11.5px] leading-relaxed text-muted-foreground">
            This is the staff view, so it leaves out {LOCKED_TABS} — a staff member does not see those tabs
            unless an admin grants them. Screens that look different for staff (the dashboard, a job page,
            Production) are shown as staff see them. If someone is granted one of those areas, read its chapter
            under Both views.
          </p>
        </div>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[212px_1fr]">
        <aside className="hidden lg:sticky lg:top-6 lg:block lg:self-start">
          <div className="card-block p-3">
            <p className="label-eyebrow px-1 pb-2">Chapters</p>
            <div className="space-y-3">
              {GROUPS.map((group) => {
                const ids = group.ids.filter((id) => visibleIds.includes(id));
                if (!ids.length) return null;
                return (
                  <div key={group.label}>
                    <p className="px-1 pb-1 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-muted-foreground/70">
                      {group.label}
                    </p>
                    <ul className="space-y-0.5">
                      {ids.map((id) => {
                        const chapter = visible.find((c) => c.id === id);
                        if (!chapter) return null;
                        const done = read.includes(id);
                        return (
                          <li key={id}>
                            <a
                              href={`#${id}`}
                              className="flex items-start gap-2 rounded px-1.5 py-1 text-[11.5px] leading-snug text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                            >
                              <span className="mt-[1px] font-mono text-[9.5px] text-muted-foreground/70">
                                {String(visibleIds.indexOf(id) + 1).padStart(2, "0")}
                              </span>
                              <span className="flex-1">{chapter.title.split(":")[0]}</span>
                              {done ? <Check className="mt-[2px] h-3 w-3 shrink-0 text-success" /> : null}
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>

        <div className="space-y-5">
          {visible.map((chapter, i) => (
            <ChapterCard
              key={chapter.id}
              chapter={{ ...chapter, num: i + 1 }}
              role={view}
              done={read.includes(chapter.id)}
              onToggle={toggle}
            />
          ))}
        </div>
      </div>

      <div className="mt-8">
        <LiveDemoCard />
      </div>
    </div>
  );
}