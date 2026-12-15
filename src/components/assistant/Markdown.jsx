import React from "react";
import RecordCard from "@/components/assistant/RecordCard";

const INLINE = /(\*\*[^*]+\*\*|\*[^*\n]+\*|~~[^~]+~~|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;

function inlineNodes(text, key) {
  const parts = String(text ?? "").split(INLINE).filter((part) => part !== "");
  return parts.map((part, index) => {
    const k = `${key}-${index}`;
    if (/^\*\*[^*]+\*\*$/.test(part)) {
      return (
        <strong key={k} className="font-semibold text-foreground">
          {inlineNodes(part.slice(2, -2), k)}
        </strong>
      );
    }
    if (/^\*[^*\n]+\*$/.test(part)) {
      return (
        <em key={k} className="italic">
          {inlineNodes(part.slice(1, -1), k)}
        </em>
      );
    }
    if (/^~~[^~]+~~$/.test(part)) {
      return (
        <del key={k} className="text-muted-foreground line-through">
          {inlineNodes(part.slice(2, -2), k)}
        </del>
      );
    }
    if (/^`[^`]+`$/.test(part)) {
      return (
        <code key={k} className="rounded bg-secondary px-1 py-[1px] font-mono text-[11.5px] text-foreground">
          {part.slice(1, -1)}
        </code>
      );
    }
    const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) {
      return (
        <a
          key={k}
          href={link[2]}
          target="_blank"
          rel="noreferrer"
          className="text-accent underline underline-offset-2"
        >
          {link[1]}
        </a>
      );
    }
    return <React.Fragment key={k}>{part}</React.Fragment>;
  });
}

const safeJson = (raw) => {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

const parseRow = (line) =>
  line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());

const isDivider = (line) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(line);
const isHeading = (line) => /^#{1,6}\s+/.test(line);
const isQuote = (line) => /^\s*>\s?/.test(line);
const isBullet = (line) => /^\s*[-*+]\s+/.test(line);
const isNumbered = (line) => /^\s*\d+[.)]\s+/.test(line);
const isRule = (line) => /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line);
const isFence = (line) => /^```/.test(line);

const startsBlock = (line) =>
  isFence(line) || isHeading(line) || isQuote(line) || isBullet(line) || isNumbered(line) || isRule(line);

function CodeBlock({ raw }) {
  return (
    <pre className="overflow-x-auto rounded-lg border border-ink bg-secondary/60 p-2.5 font-mono text-[11.5px] leading-relaxed text-foreground">
      {raw}
    </pre>
  );
}

function CardGrid({ items }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {items.map((item, index) => (
        <RecordCard key={index} data={item} />
      ))}
    </div>
  );
}

export default function Markdown({ children }) {
  const lines = String(children ?? "").replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    const fence = line.match(/^```([\w-]*)\s*$/);
    if (fence) {
      const lang = (fence[1] || "").toLowerCase();
      const body = [];
      i += 1;
      while (i < lines.length && !isFence(lines[i])) {
        body.push(lines[i]);
        i += 1;
      }
      i += 1;
      const raw = body.join("\n");
      const parsed = lang === "card" || lang === "cards" ? safeJson(raw) : null;
      if (parsed) {
        blocks.push(<CardGrid key={key++} items={Array.isArray(parsed) ? parsed : [parsed]} />);
      } else {
        blocks.push(<CodeBlock key={key++} raw={raw} />);
      }
      continue;
    }

    if (isRule(line)) {
      blocks.push(<hr key={key++} className="border-0 border-t border-ink" />);
      i += 1;
      continue;
    }

    if (isHeading(line)) {
      const match = line.match(/^(#{1,6})\s+(.*)$/);
      const level = match[1].length;
      const text = match[2];
      blocks.push(
        <p
          key={key++}
          className={
            level <= 2
              ? "text-[13.5px] font-semibold leading-snug text-foreground"
              : "text-[10.5px] font-semibold uppercase tracking-[0.1em] text-muted-foreground"
          }
        >
          {inlineNodes(text, `h${key}`)}
        </p>,
      );
      i += 1;
      continue;
    }

    if (line.includes("|") && i + 1 < lines.length && isDivider(lines[i + 1])) {
      const head = parseRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        rows.push(parseRow(lines[i]));
        i += 1;
      }
      blocks.push(
        <div key={key++} className="overflow-x-auto rounded-lg border border-ink">
          <table className="w-full border-collapse text-left text-[12px]">
            <thead className="bg-secondary/60">
              <tr>
                {head.map((cell, index) => (
                  <th
                    key={index}
                    className="whitespace-nowrap px-2.5 py-1.5 font-semibold text-foreground/80"
                  >
                    {inlineNodes(cell, `th${key}-${index}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-ink">
              {rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {head.map((_, cellIndex) => (
                    <td
                      key={cellIndex}
                      className="px-2.5 py-1.5 align-top text-foreground/90"
                    >
                      {inlineNodes(row[cellIndex] ?? "", `td${key}-${rowIndex}-${cellIndex}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    if (isQuote(line)) {
      const body = [];
      while (i < lines.length && isQuote(lines[i])) {
        body.push(lines[i].replace(/^\s*>\s?/, ""));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={key++}
          className="border-l border-ink-soft pl-3 text-[12.5px] leading-relaxed text-muted-foreground"
        >
          {inlineNodes(body.join(" "), `q${key}`)}
        </blockquote>,
      );
      continue;
    }

    if (isBullet(line) || isNumbered(line)) {
      const ordered = isNumbered(line);
      const pattern = ordered ? /^\s*\d+[.)]\s+/ : /^\s*[-*+]\s+/;
      const items = [];
      while (i < lines.length && pattern.test(lines[i])) {
        items.push(lines[i].replace(pattern, ""));
        i += 1;
      }
      const ListTag = ordered ? "ol" : "ul";
      blocks.push(
        <ListTag
          key={key++}
          className={
            ordered
              ? "ml-4 list-decimal space-y-0.5 text-[13px] leading-relaxed"
              : "ml-4 list-disc space-y-0.5 text-[13px] leading-relaxed"
          }
        >
          {items.map((item, index) => (
            <li key={index}>{inlineNodes(item, `li${key}-${index}`)}</li>
          ))}
        </ListTag>,
      );
      continue;
    }

    const paragraph = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !startsBlock(lines[i]) &&
      !(lines[i].includes("|") && i + 1 < lines.length && isDivider(lines[i + 1]))
    ) {
      paragraph.push(lines[i]);
      i += 1;
    }
    if (paragraph.length === 0) {
      i += 1;
      continue;
    }
    blocks.push(
      <p key={key++} className="whitespace-pre-wrap text-[13px] leading-relaxed">
        {inlineNodes(paragraph.join(" "), `p${key}`)}
      </p>,
    );
  }

  return <div className="space-y-2">{blocks}</div>;
}