import { Fragment } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export default function PipelineProgress({ stages = [], current, onSelect, canSelect }) {
  const currentIndex = stages.findIndex((stage) => stage.name === current);
  if (!stages.length) return null;

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
      {stages.map((stage, index) => {
        const active = index === currentIndex;
        const done = currentIndex >= 0 && index < currentIndex;
        const selectable = Boolean(onSelect) && (canSelect ? canSelect(stage, index) : true);
        const className = cn(
          "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition-colors",
          active
            ? "border-accent bg-accent text-accent-foreground"
            : done
              ? "border-success/30 bg-success/10 text-success"
              : "border-ink bg-card text-muted-foreground",
          selectable && !active && "hover:border-ink-soft hover:text-foreground",
          !selectable && !active && "opacity-60",
        );

        return (
          <Fragment key={stage.name}>
            {index > 0 && <span className="h-px w-4 shrink-0 border-t border-dashed border-ink-soft" />}
            {onSelect ? (
              <button
                type="button"
                onClick={() => selectable && onSelect(stage)}
                disabled={!selectable}
                title={stage.task || stage.name}
                className={className}
              >
                {done && <Check className="h-3 w-3" />}
                {stage.name}
              </button>
            ) : (
              <span title={stage.task || stage.name} className={className}>
                {done && <Check className="h-3 w-3" />}
                {stage.name}
              </span>
            )}
          </Fragment>
        );
      })}
    </div>
  );
}