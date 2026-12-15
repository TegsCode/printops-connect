import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { layoutGraph } from "@/lib/clientGraph";
import { initials, compactNaira } from "@/lib/format";
import { ArrowUpRight, X } from "lucide-react";

const VIEW_W = 760;

export default function CustomerConstellation({ nodes = [], links = [], height = 420, compact = false }) {
  const placed = useMemo(() => layoutGraph(nodes, links, VIEW_W, height), [nodes, links, height]);
  const [activeId, setActiveId] = useState(null);
  const active = placed.find((n) => n.id === activeId) || null;

  if (!placed.length) {
    return (
      <div
        className="flex items-center justify-center rounded-2xl border border-dashed border-white/15 text-xs text-white/45"
        style={{ height }}
      >
        No customers on the web yet.
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl bg-panel">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(5,150,105,0.18),transparent_62%)]" />
      <svg viewBox={`0 0 ${VIEW_W} ${height}`} className="relative block w-full" style={{ height }}>
        {links.map((l, i) => {
          const a = placed.find((n) => n.id === l.source);
          const b = placed.find((n) => n.id === l.target);
          if (!a || !b) return null;
          return (
            <line
              key={`l-${i}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke="rgba(245,239,228,0.26)"
              strokeWidth={0.5 + (l.strength || 0.4) * 1.5}
              strokeLinecap="round"
            />
          );
        })}
        {placed.map((n) => {
          const r = compact ? 9 : 11 + Math.min(7, Math.log2(1 + (n.weight || 1)) * 2);
          const isActive = n.id === activeId;
          return (
            <g
              key={n.id}
              transform={`translate(${n.x},${n.y})`}
              className="cursor-pointer"
              onMouseEnter={() => setActiveId(n.id)}
              onClick={() => setActiveId(isActive ? null : n.id)}
            >
              {isActive && <circle r={r + 7} fill="rgba(5,150,105,0.24)" />}
              <circle r={r} fill={isActive ? "#059669" : "#FAFAFA"} opacity={isActive ? 1 : 0.94} />
              {!compact && (
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={r < 12 ? 7 : 8.5}
                  fontFamily="Inter, sans-serif"
                  fontWeight="600"
                  fill={isActive ? "#fff" : "#1a1d24"}
                  className="pointer-events-none select-none"
                >
                  {initials(n.label).slice(0, 2)}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {active && (
        <div
          className="absolute z-10 w-56 -translate-x-1/2 -translate-y-full rounded-2xl border border-white/12 bg-[#1b1e26] p-3.5 text-white shadow-2xl"
          style={{ left: `${(active.x / VIEW_W) * 100}%`, top: `${(active.y / height) * 100}%`, marginTop: -14 }}
        >
          <button
            type="button"
            onClick={() => setActiveId(null)}
            className="absolute right-2 top-2 text-white/40 transition-colors hover:text-white"
            aria-label="Close"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-[11px] font-semibold">
              {initials(active.label)}
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-base leading-tight">{active.label}</p>
              <p className="truncate text-[11px] text-white/50">{active.phone || "No phone on file"}</p>
            </div>
          </div>
          <dl className="mt-3 grid grid-cols-3 gap-1 border-t border-white/10 pt-2.5 text-center">
            <div>
              <dt className="text-[9px] uppercase tracking-[0.1em] text-white/40">Jobs</dt>
              <dd className="font-mono text-xs">{active.jobs || 0}</dd>
            </div>
            <div>
              <dt className="text-[9px] uppercase tracking-[0.1em] text-white/40">Paid</dt>
              <dd className="font-mono text-xs">{compactNaira(active.total)}</dd>
            </div>
            <div>
              <dt className="text-[9px] uppercase tracking-[0.1em] text-white/40">Owed</dt>
              <dd className="font-mono text-xs text-[#6ee7b7]">{compactNaira(active.outstanding)}</dd>
            </div>
          </dl>
          {active.to && (
            <Link
              to={active.to}
              className="mt-3 flex items-center justify-between rounded-lg bg-white/8 px-2.5 py-1.5 text-[11px] font-medium text-white/85 transition-colors hover:bg-white/14"
            >
              Open profile
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}