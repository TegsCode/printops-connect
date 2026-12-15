import Mark from "@/components/onboarding/Mark";
import { cn } from "@/lib/utils";

const TONES = {
  accent: "border-accent/35 bg-accent/10 text-accent",
  success: "border-success/35 bg-success/10 text-success",
  warning: "border-warning/35 bg-warning/10 text-warning",
  danger: "border-destructive/35 bg-destructive/10 text-destructive",
  muted: "border-ink bg-secondary text-muted-foreground",
  primary: "border-foreground/25 bg-foreground/5 text-foreground",
};

function Pill({ children, tone = "muted" }) {
  return (
    <span className={cn("inline-block rounded-full border px-2 py-[2px] text-[9.5px] font-semibold leading-tight", TONES[tone] || TONES.muted)}>
      {children}
    </span>
  );
}

function Box({ title, children }) {
  return (
    <div className="rounded-md border border-ink bg-card">
      {title ? (
        <p className="border-b border-ink px-2.5 py-1.5 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
          {title}
        </p>
      ) : null}
      <div className="p-2 sm:p-2.5">{children}</div>
    </div>
  );
}

function Cell({ value }) {
  if (value && typeof value === "object") return <Pill tone={value.tone}>{value.pill}</Pill>;
  return <span className="text-[11px] text-foreground">{value}</span>;
}

function render(b) {
  switch (b.type) {
    case "heading":
      return (
        <div>
          <p className="font-heading text-[15px] font-semibold leading-tight tracking-tight text-foreground">{b.title}</p>
          {b.sub ? <p className="mt-0.5 text-[10.5px] text-muted-foreground">{b.sub}</p> : null}
        </div>
      );

    case "stats":
      return (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {b.items.map((s) => (
            <div key={s.label} className="min-w-0 rounded-md border border-ink bg-card px-2.5 py-2">
              <p className="text-[8.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{s.label}</p>
              <p className="mt-1 break-words font-heading text-[14px] font-semibold leading-none text-foreground sm:text-[16px]">
                {s.value}
              </p>
            </div>
          ))}
        </div>
      );

    case "panel":
      return (
        <div className="rounded-md border border-panel bg-panel px-3 py-2.5 text-panel-foreground">
          <p className="text-[12px] font-semibold">{b.title}</p>
          <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {b.stats.map((s) => (
              <div key={s.label} className="min-w-0">
                <dt className="text-[8.5px] font-semibold uppercase tracking-[0.08em] text-panel-foreground/55">{s.label}</dt>
                <dd className="mt-0.5 break-words font-mono text-[11px] text-panel-foreground sm:text-[11.5px]">{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      );

    case "table":
      return (
        <Box title={b.title}>
          {/* A phone has no room for five columns, so each row becomes its own
              small card there: first cell as the title, the rest underneath. */}
          <div className="space-y-1.5 sm:hidden">
            {b.rows.map((row, i) => (
              <div key={i} className="rounded-md border border-ink/70 px-2 py-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 break-words text-[11px] font-semibold text-foreground">
                    <Cell value={row[0]} />
                  </div>
                  {row.length > 1 ? (
                    <div className="shrink-0 text-right">
                      <Cell value={row[row.length - 1]} />
                    </div>
                  ) : null}
                </div>
                {row.length > 2 ? (
                  <dl className="mt-1 space-y-0.5">
                    {row.slice(1, -1).map((cell, j) => (
                      <div key={j} className="flex items-baseline justify-between gap-2">
                        <dt className="text-[8.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                          {b.head[j + 1]}
                        </dt>
                        <dd className="min-w-0 break-words text-right">
                          <Cell value={cell} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-ink">
                  {b.head.map((h) => (
                    <th key={h} className="pb-1 pr-2 text-[8.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.rows.map((row, i) => (
                  <tr key={i} className="border-b border-ink/60 last:border-0">
                    {row.map((cell, j) => (
                      <td key={j} className="py-1.5 pr-2 align-middle">
                        <Cell value={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Box>
      );

    case "list":
      return (
        <Box title={b.title}>
          <ul className="divide-y divide-ink/60">
            {b.items.map((item) => {
              const row = (
                <div className="flex items-center justify-between gap-2 py-1.5">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-medium text-foreground">{item.title}</p>
                    {item.meta ? <p className="truncate text-[9.5px] text-muted-foreground">{item.meta}</p> : null}
                  </div>
                  {item.pill ? <Pill tone={item.tone}>{item.pill}</Pill> : null}
                </div>
              );
              return (
                <li key={item.title}>
                  {item.mark ? (
                    <Mark n={item.mark.n} shape={item.mark.shape} className="my-1.5">
                      {row}
                    </Mark>
                  ) : (
                    row
                  )}
                </li>
              );
            })}
          </ul>
        </Box>
      );

    case "form":
      return (
        <Box title={b.title}>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {b.fields.map((f) => {
              const field = (
                <div>
                  <p className="text-[8.5px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{f.label}</p>
                  <div className="mt-1 truncate rounded-md border border-input bg-background px-2 py-1.5 text-[11px] text-foreground">
                    {f.value || <span className="text-muted-foreground/70">{f.placeholder || "—"}</span>}
                  </div>
                </div>
              );
              return (
                <div key={f.label} className={f.wide ? "sm:col-span-2" : ""}>
                  {f.mark ? <Mark n={f.mark.n} shape={f.mark.shape}>{field}</Mark> : field}
                </div>
              );
            })}
          </div>
          {b.actions?.length ? (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {b.actions.map((a) => {
                const button = (
                  <span
                    className={cn(
                      "inline-block rounded-md border px-2.5 py-1 text-[10px] font-semibold",
                      a.tone === "primary"
                        ? "border-accent bg-accent text-accent-foreground"
                        : "border-ink bg-card text-foreground",
                    )}
                  >
                    {a.label}
                  </span>
                );
                return a.mark ? (
                  <Mark key={a.label} n={a.mark.n} shape={a.mark.shape}>
                    {button}
                  </Mark>
                ) : (
                  <span key={a.label}>{button}</span>
                );
              })}
            </div>
          ) : null}
        </Box>
      );

    case "stepper":
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          {b.steps.map((s, i) => (
            <div key={s.label} className="flex items-center gap-1.5">
              <span
                className={cn(
                  "flex min-w-0 items-center gap-1.5 break-words rounded-md border px-2 py-1 text-[10px] font-bold",
                  s.state === "active" && "border-primary bg-primary text-primary-foreground",
                  s.state === "done" && "border-ink bg-card text-foreground",
                  s.state === "todo" && "border-ink/40 text-muted-foreground",
                )}
              >
                <span className="flex h-4 w-4 items-center justify-center rounded-full border border-current font-mono text-[8px]">
                  {s.state === "done" ? "✓" : i + 1}
                </span>
                {s.label}
              </span>
              {i < b.steps.length - 1 ? <span className="h-1 w-4 rounded bg-ink/40" /> : null}
            </div>
          ))}
        </div>
      );

    case "chat":
      return (
        <Box title={b.title || "Assistant"}>
          <div className="space-y-2">
            {b.messages.map((m, i) => (
              <div key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                <p
                  className={cn(
                    "max-w-[86%] rounded-md px-2.5 py-1.5 text-[11px] leading-relaxed",
                    m.role === "user"
                      ? "bg-foreground text-background"
                      : "border border-ink bg-secondary text-foreground",
                  )}
                >
                  {m.text}
                </p>
              </div>
            ))}
          </div>
        </Box>
      );

    case "tiles":
      return (
        <div className={cn("grid gap-2", b.columns === 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2")}>
          {b.items.map((t) => {
            const tile = (
              <div className="min-w-0 rounded-md border border-ink bg-card px-2.5 py-2">
                <p className="break-words text-[11px] font-semibold text-foreground">{t.label}</p>
                {t.meta ? <p className="mt-0.5 text-[9.5px] leading-snug text-muted-foreground">{t.meta}</p> : null}
              </div>
            );
            return t.mark ? (
              <Mark key={t.label} n={t.mark.n} shape={t.mark.shape}>
                {tile}
              </Mark>
            ) : (
              <div key={t.label}>{tile}</div>
            );
          })}
        </div>
      );

    case "bars":
      return (
        <Box title={b.title}>
          <div className="flex items-end gap-2">
            {b.items.map((s) => (
              <div key={s.label} className="flex-1 text-center">
                <div className="mx-auto w-full rounded-t bg-accent" style={{ height: `${Math.max(8, s.value)}px` }} />
                <p className="mt-1 text-[8.5px] text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>
        </Box>
      );

    case "note":
      return (
        <p className="rounded-md border border-dashed border-ink bg-secondary/60 px-2.5 py-2 text-[10.5px] leading-relaxed text-muted-foreground">
          {b.text}
        </p>
      );

    default:
      return null;
  }
}

export default function Block({ b }) {
  const inner = render(b);
  if (!inner) return null;
  if (!b.mark) return inner;
  return (
    <Mark n={b.mark.n} shape={b.mark.shape}>
      {inner}
    </Mark>
  );
}