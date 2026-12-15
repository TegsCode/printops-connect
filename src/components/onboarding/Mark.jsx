import { cn } from "@/lib/utils";

// The red highlight drawn over a mock screen: a box (or a circle for round
// things like avatars and badges) with the callout's number pinned to it.
export default function Mark({ n, shape = "box", className, children }) {
  return (
    <div className={cn("relative", className)}>
      <div
        className={cn(
          "ring-2 ring-destructive ring-offset-2 ring-offset-card",
          shape === "circle" ? "rounded-full" : "rounded-md",
        )}
      >
        {children}
      </div>
      <span className="absolute -right-2.5 -top-2.5 z-10 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-destructive px-1 font-mono text-[10px] font-bold leading-none text-destructive-foreground">
        {n}
      </span>
    </div>
  );
}