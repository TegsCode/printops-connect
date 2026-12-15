import { useEffect, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import MockScreen from "@/components/onboarding/MockScreen";
import { cn } from "@/lib/utils";

// An animated walkthrough: the same mock screen moving through the steps of a
// flow, with a caption underneath, the way a screen recording would play.
export default function FlowPlayer({ title, frames }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const frame = frames[index];

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setIndex((current) => (current + 1) % frames.length), frame.duration || 3600);
    return () => clearTimeout(timer);
  }, [index, playing, frames, frame.duration]);

  const restart = () => {
    setIndex(0);
    setPlaying(true);
  };

  return (
    <div className="rounded-block border border-ink bg-card">
      <div className="flex flex-wrap items-center gap-2 border-b border-ink px-3 py-2">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Demo</span>
        </span>
        <p className="text-[11.5px] font-medium text-foreground">{title}</p>
        <div className="ml-auto flex items-center gap-1">
          <span className="mr-1 font-mono text-[10px] text-muted-foreground">
            {index + 1}/{frames.length}
          </span>
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause demo" : "Play demo"}
            className="flex h-6 w-6 items-center justify-center rounded border border-ink text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={restart}
            aria-label="Replay demo"
            className="flex h-6 w-6 items-center justify-center rounded border border-ink text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div className="bg-secondary/40 p-2.5 sm:p-3">
        <MockScreen screen={frame.screen} />
      </div>

      <div className="border-t border-ink px-3 py-2.5">
        <p key={index} className="animate-pop-in text-[12px] leading-relaxed text-foreground">
          {frame.caption}
        </p>
        <div className="mt-2 flex items-center gap-1.5">
          {frames.map((f, i) => (
            <button
              key={f.caption}
              type="button"
              onClick={() => {
                setIndex(i);
                setPlaying(false);
              }}
              aria-label={`Step ${i + 1}`}
              className={cn("h-1.5 flex-1 rounded-full transition-colors", i <= index ? "bg-accent" : "bg-ink")}
            />
          ))}
        </div>
      </div>
    </div>
  );
}