export default function ProjectProgress({ done = 0, total = 0, className, showCount = true }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className={className}>
      {showCount && (
        <div className="flex items-center justify-between text-[10.5px] text-muted-foreground">
          <span>
            {done} of {total} tasks done
          </span>
          <span>{pct}%</span>
        </div>
      )}
      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}