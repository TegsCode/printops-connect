import Block from "@/components/onboarding/MockBlocks";
import Mark from "@/components/onboarding/Mark";
import { cn } from "@/lib/utils";

// A still of a real screen: the same blocks the app is built from, small
// enough to sit in a walkthrough and still readable.
export default function MockScreen({ screen }) {
  return (
    <div className="overflow-hidden rounded-block border border-ink bg-card shadow-block">
      <div className="flex items-center gap-2 border-b border-ink px-3 py-2">
        <span className="flex gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-ink-soft" />
          <span className="h-1.5 w-1.5 rounded-full bg-ink-soft" />
          <span className="h-1.5 w-1.5 rounded-full bg-ink-soft" />
        </span>
        <p className="truncate font-mono text-[9.5px] text-muted-foreground">{screen.path}</p>
        <span className="ml-auto shrink-0 rounded-full border border-ink bg-secondary px-2 py-[1px] text-[8.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          {screen.role || "Everyone"}
        </span>
      </div>

      <div className="bg-secondary/40 p-2.5 sm:p-3.5">
        {screen.nav ? (
          <div className="flex gap-3">
            <div className="hidden w-[124px] shrink-0 sm:block">
              <div className="rounded-md border border-ink bg-card p-1.5">
                <div className={cn("mb-1.5 flex items-center gap-1.5 px-1")}>
                  <span className="flex h-5 w-5 items-center justify-center rounded bg-primary font-heading text-[9px] font-semibold text-primary-foreground">
                    P
                  </span>
                  <span className="text-[10px] font-semibold text-foreground">PressLedger</span>
                </div>
                {screen.nav.map((item) => {
                  const row = (
                    <div
                      className={cn(
                        "mb-0.5 flex items-center gap-1.5 rounded px-1.5 py-1 text-[10px]",
                        item.active ? "bg-secondary font-semibold text-foreground" : "text-muted-foreground",
                      )}
                    >
                      <span className={cn("h-1.5 w-1.5 rounded-full", item.active ? "bg-accent" : "bg-ink-soft")} />
                      <span className="truncate">{item.label}</span>
                    </div>
                  );
                  return item.mark ? (
                    <Mark key={item.label} n={item.mark.n} shape={item.mark.shape} className="mb-0.5">
                      {row}
                    </Mark>
                  ) : (
                    <div key={item.label}>{row}</div>
                  );
                })}
              </div>
              {screen.navMark ? (
                <Mark n={screen.navMark.n} shape={screen.navMark.shape} className="mt-2">
                  <p className="rounded border border-dashed border-ink px-1.5 py-1 text-[8.5px] leading-tight text-muted-foreground">
                    {screen.navNote || "Hidden until you reach the left edge"}
                  </p>
                </Mark>
              ) : null}
            </div>
            <div className="min-w-0 flex-1 space-y-2.5">
              {/* A phone has no room for the rail, so the menu becomes a row of
                  chips: the marks still land on something you can read. */}
              <div className="flex flex-wrap gap-x-2 gap-y-1.5 pt-1 sm:hidden">
                {screen.nav.map((item) => {
                  const chip = (
                    <span
                      className={cn(
                        "flex items-center gap-1 rounded border border-ink px-1.5 py-0.5 text-[9px]",
                        item.active ? "bg-secondary font-semibold text-foreground" : "bg-card text-muted-foreground",
                      )}
                    >
                      <span className={cn("h-1 w-1 rounded-full", item.active ? "bg-accent" : "bg-ink-soft")} />
                      {item.label}
                    </span>
                  );
                  return item.mark ? (
                    <Mark key={item.label} n={item.mark.n} shape={item.mark.shape}>
                      {chip}
                    </Mark>
                  ) : (
                    <div key={item.label}>{chip}</div>
                  );
                })}
              </div>

              {screen.body.map((b, i) => (
                <Block key={i} b={b} />
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {screen.body.map((b, i) => (
              <Block key={i} b={b} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}