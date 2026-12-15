import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

/** Small round switch between the light and dark palettes. */
export default function ThemeToggle({ className }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const dark = mounted && resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? "light" : "dark")}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      title={dark ? "Light mode" : "Dark mode"}
      className={cn(
        "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ink bg-card text-foreground transition-colors hover:border-ink-soft hover:bg-secondary sm:h-9 sm:w-9",
        className,
      )}
    >
      {dark ? <Sun className="h-4 w-4" strokeWidth={2.6} /> : <Moon className="h-4 w-4" strokeWidth={2.6} />}
    </button>
  );
}