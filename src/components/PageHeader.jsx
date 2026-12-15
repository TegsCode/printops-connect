export default function PageHeader({ title, lead, action, eyebrow }) {
  return (
    <div
      data-tour="page-head"
      className="flex flex-col gap-3 border-b border-ink pb-4 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-4"
    >
      <div className="min-w-0">
        {eyebrow && <p className="label-eyebrow">{eyebrow}</p>}
        <h1 className="mt-1 font-heading text-[22px] font-semibold leading-tight tracking-[-0.015em] text-foreground sm:text-[25px]">
          {title}
        </h1>
        {lead && <p className="mt-1.5 max-w-[62ch] text-[13px] leading-relaxed text-muted-foreground">{lead}</p>}
      </div>
      {/* On a phone the main action becomes a full-width button under the title,
          so it is the easiest thing on the screen to reach. */}
      {action && (
        <div className="w-full shrink-0 [&_a]:min-h-[44px] [&_a]:w-full [&_button]:min-h-[44px] [&_button]:w-full [&>div]:w-full sm:w-auto sm:[&_a]:min-h-0 sm:[&_a]:w-auto sm:[&_button]:min-h-0 sm:[&_button]:w-auto sm:[&>div]:w-auto">
          {action}
        </div>
      )}
    </div>
  );
}