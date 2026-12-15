import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const PAD = 6;
const WAIT = 4000;

// A spotlight is drawn around whatever the step points at, and the card sits
// beside it. The overlay never blocks clicks, so the highlighted control is
// really clicked, not simulated.
export default function TourOverlay({ step, index, total, onNext, onBack, onStop }) {
  const [rect, setRect] = useState(null);
  // Nothing to point at (an empty section, a screen still loading): the card
  // centres itself and waits for Next, so no step is ever skipped silently.
  const [missing, setMissing] = useState(false);
  const targetRef = useRef(null);
  const handlerRef = useRef(null);
  // The measuring loop must not re-run every time the provider re-renders, so
  // it reads the latest handler from a ref instead.
  const nextRef = useRef(onNext);
  useEffect(() => {
    nextRef.current = onNext;
  }, [onNext]);

  useEffect(() => {
    setRect(null);
    setMissing(false);
    targetRef.current = null;
    if (step.rail !== undefined) {
      window.dispatchEvent(new CustomEvent("pressledger:rail", { detail: step.rail }));
    }
  }, [step]);

  useEffect(() => {
    if (!step.target) return undefined;
    let frame = 0;
    let stopped = false;
    const started = performance.now();

    const measure = () => {
      if (stopped) return;
      const element = document.querySelector(step.target);
      const box = element?.getBoundingClientRect();
      const visible = box && box.width > 0 && box.height > 0;

      if (visible) {
        if (targetRef.current !== element) {
          targetRef.current = element;
          element.scrollIntoView({ block: "center", inline: "nearest", behavior: "smooth" });
          if (step.advance) {
            handlerRef.current = () => nextRef.current();
            element.addEventListener(step.advance === "input" ? "input" : "click", handlerRef.current, { once: true });
          }
        }
        setRect((previous) => {
          const next = { top: box.top, left: box.left, width: box.width, height: box.height };
          if (
            previous &&
            Math.abs(previous.top - next.top) < 0.6 &&
            Math.abs(previous.left - next.left) < 0.6 &&
            Math.abs(previous.width - next.width) < 0.6 &&
            Math.abs(previous.height - next.height) < 0.6
          ) {
            return previous;
          }
          return next;
        });
      } else if (performance.now() - started > WAIT) {
        // Nothing to point at: explain the section anyway, and let them press Next.
        setMissing(true);
        return;
      }

      frame = requestAnimationFrame(measure);
    };

    frame = requestAnimationFrame(measure);

    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
      const element = targetRef.current;
      if (element && handlerRef.current) {
        element.removeEventListener("click", handlerRef.current);
        element.removeEventListener("input", handlerRef.current);
        handlerRef.current = null;
      }
    };
  }, [step]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onStop();
      if (event.key === "Enter" && !step.advance && !step.target) onNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, onNext, onStop]);

  const style = useMemo(() => {
    if (!rect) return undefined;
    const viewport = window.innerWidth;
    const height = window.innerHeight;
    const width = Math.min(352, viewport - 24);
    const clampLeft = (value) => Math.min(Math.max(12, value), Math.max(12, viewport - width - 12));

    // A tall target (the menu rail, a whole workflow panel) gets the card beside
    // it, since above and below have no room.
    if (rect.height > height * 0.55) {
      const beside = rect.left + rect.width + 12;
      if (beside + width <= viewport - 12) {
        return { top: Math.max(12, Math.min(rect.top, height - 280)), left: beside, width };
      }
      // On a phone the card sits above the bottom bar, never over it.
      return { bottom: viewport < 1024 ? 88 : 16, left: clampLeft(rect.left), width };
    }

    const below = rect.top + rect.height + 250 < height;
    return below
      ? { top: rect.top + rect.height + PAD + 8, left: clampLeft(rect.left), width }
      : { top: rect.top - PAD - 8, left: clampLeft(rect.left), width, transform: "translateY(-100%)" };
  }, [rect]);

  const last = index + 1 >= total;

  return (
    <div className="pointer-events-none fixed inset-0 z-[90]">
      {rect ? (
        <div
          className="absolute rounded-xl ring-2 ring-accent transition-[top,left,width,height] duration-200 ease-out"
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            boxShadow: "0 0 0 9999px hsl(var(--panel) / 0.72)",
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-panel/75" />
      )}

      <div
        className={cn(
          "pointer-events-auto animate-pop-in rounded-2xl border border-ink bg-card p-4 shadow-block-lg",
          !rect && "absolute left-1/2 top-1/2 w-[min(360px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2",
        )}
        style={rect ? { position: "absolute", ...style } : undefined}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="label-eyebrow">
            Live demo · {index + 1}/{total}
          </p>
          <button
            type="button"
            onClick={onStop}
            className="flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            aria-label="End the demo"
          >
            <X className="h-3.5 w-3.5" strokeWidth={2.2} />
          </button>
        </div>

        <h3 className="mt-2 font-display text-[17px] font-semibold leading-snug text-foreground">{step.title}</h3>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted-foreground">{step.body}</p>

        {step.advance && !missing && (
          <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-[0.08em] text-accent">
            <ArrowRight className="h-3 w-3" /> Do it on screen to continue
          </p>
        )}
        {step.advance && missing && (
          <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
            Nothing here to click yet — press Next
          </p>
        )}

        <div className="mt-3.5 flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={onBack} disabled={index === 0}>
            Back
          </Button>
          <Button size="sm" onClick={onNext}>
            {last ? "Finish" : "Next"}
          </Button>
        </div>

        <div className="mt-3 h-1 overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full rounded-full bg-accent transition-all duration-300"
            style={{ width: `${((index + 1) / total) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}