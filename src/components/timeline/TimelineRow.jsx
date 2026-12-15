import { Link } from "@tanstack/react-router";
import {
  Banknote,
  Briefcase,
  CheckSquare,
  GitBranch,
  MessageSquare,
  Phone,
  StickyNote,
} from "lucide-react";
import { naira } from "@/lib/format";
import { timelineTime } from "@/lib/timeline";
import { cn } from "@/lib/utils";

const ICONS = {
  message: MessageSquare,
  call: Phone,
  note: StickyNote,
  task: CheckSquare,
  pipeline: GitBranch,
  payment: Banknote,
  job: Briefcase,
};

const TONES = {
  message: "bg-success/12 text-success",
  call: "bg-info/12 text-info",
  note: "bg-warning/12 text-warning",
  task: "bg-special/12 text-special",
  pipeline: "bg-special/12 text-special",
  payment: "bg-gold/20 text-gold-foreground",
  job: "bg-secondary text-foreground",
};

export default function TimelineRow({ entry }) {
  const Icon = ICONS[entry.type] || MessageSquare;

  const content = (
    <>
      <span
        className={cn(
          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
          TONES[entry.type],
        )}
      >
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block text-[12.5px] font-medium leading-snug text-foreground">
          {entry.title}
        </span>
        {entry.detail && (
          <span className="mt-0.5 line-clamp-2 block text-[11.5px] leading-snug text-foreground/75">
            {entry.detail}
          </span>
        )}
        {entry.meta && (
          <span className="mt-0.5 block truncate text-[10.5px] text-muted-foreground">
            {entry.meta}
          </span>
        )}
      </span>
      <span className="shrink-0 text-right">
        {entry.amount > 0 && (
          <span className="block font-mono text-[11.5px] font-semibold text-foreground">
            {naira(entry.amount)}
          </span>
        )}
        {entry.hasTime && entry.at && (
          <span className="block text-[10px] text-muted-foreground">
            {timelineTime(entry.at)}
          </span>
        )}
      </span>
    </>
  );

  if (!entry.link) {
    return <li className="flex gap-3 px-4 py-3">{content}</li>;
  }

  return (
    <li>
      <Link
        to={entry.link.to}
        params={entry.link.params}
        search={entry.link.search}
        className="flex gap-3 px-4 py-3 transition-colors hover:bg-secondary/60"
      >
        {content}
      </Link>
    </li>
  );
}