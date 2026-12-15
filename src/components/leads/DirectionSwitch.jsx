import { cn } from "@/lib/utils";

const ORDER = ["sheet_to_app", "two_way", "app_to_sheet"];

const LABELS = {
  sheet_to_app: "Sheet to app",
  two_way: "Two-way",
  app_to_sheet: "App to sheet",
};

const SHORT = {
  sheet_to_app: "Sheet",
  two_way: "2-way",
  app_to_sheet: "App",
};

export default function DirectionSwitch({ value = "sheet_to_app", onChange, disabled = false }) {
  const index = Math.max(0, ORDER.indexOf(value));
  return (
    <div
      role="radiogroup"
      aria-label="Sync direction"
      className={cn(
        "relative inline-flex h-9 w-[186px] items-center rounded-full border border-ink bg-secondary p-0.5",
        disabled && "opacity-60",
      )}
    >
      <span
        className="absolute inset-y-0.5 left-0.5 w-[calc(33.333%_-_2px)] rounded-full border border-ink bg-gold shadow-block transition-transform duration-200 ease-out"
        style={{ transform: `translateX(${index * 100}%)` }}
        aria-hidden="true"
      />
      {ORDER.map((item) => (
        <button
          key={item}
          type="button"
          role="radio"
          aria-checked={item === value}
          aria-label={LABELS[item]}
          onClick={() => onChange?.(item)}
          disabled={disabled}
          className={cn(
            "relative z-10 h-full flex-1 rounded-full px-1 text-[10px] font-semibold uppercase tracking-[0.06em] transition-colors",
            item === value ? "text-gold-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {SHORT[item]}
        </button>
      ))}
    </div>
  );
}