"use client";
import { useEffect, useRef, useState } from "react";
import { fmt } from "../lib/date";
import type { DateKey } from "../lib/types";

export default function XpChart({ data, pace }: { data: Array<{ date: DateKey; xp: number }>; pace: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(200, e.contentRect.width)));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);

  const H = 220, left = 36, bottom = 20, top = 8;
  const peak = Math.max(pace, ...data.map((d) => d.xp), 10);
  const step = Math.ceil(peak / 4 / 10) * 10;
  const max = step * 4;
  const y = (v: number) => top + (H - top - bottom) * (1 - v / max);
  const slot = (width - left) / data.length;
  const bw = Math.max(2, Math.min(28, slot - 2));
  const every = Math.ceil(data.length / Math.max(2, Math.floor(width / 90)));
  const h = hover === null ? null : data[hover];

  return (
    <div className="chart" ref={box} onPointerLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${width} ${H}`} role="img" aria-label={`XP earned per day over the last ${data.length} days`}>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <line x1={left} x2={width} y1={y(step * i)} y2={y(step * i)} stroke="var(--line)" />
            <text x={left - 6} y={y(step * i) + 4} textAnchor="end">{step * i}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = left + i * slot + (slot - bw) / 2;
          const r = Math.min(4, bw / 2, y(0) - y(d.xp));
          return (
            <g key={d.date}>
              {d.xp > 0 && <path d={`M${x} ${y(0)}V${y(d.xp) + r}Q${x} ${y(d.xp)} ${x + r} ${y(d.xp)}H${x + bw - r}Q${x + bw} ${y(d.xp)} ${x + bw} ${y(d.xp) + r}V${y(0)}Z`} fill="var(--accent)" opacity={hover === null || hover === i ? 1 : 0.55} />}
              <rect x={left + i * slot} y={top} width={slot} height={H - top - bottom} fill="transparent" tabIndex={0} aria-label={`${fmt(d.date)}: ${d.xp} XP`}
                onPointerMove={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} />
              {(data.length - 1 - i) % every === 0 && <text x={left + i * slot + slot / 2} y={H - 4} textAnchor="middle">{fmt(d.date)}</text>}
            </g>
          );
        })}
        <line x1={left} x2={width} y1={y(pace)} y2={y(pace)} stroke="var(--ink)" strokeDasharray="4 4" opacity="0.7" pointerEvents="none" />
        <text x={left + 4} y={y(pace) - 5} style={{ fill: "var(--ink)" }}>daily pace {pace}</text>
      </svg>
      {h && <div className="tip" style={{ left: Math.max(50, Math.min(width - 50, left + hover! * slot + slot / 2)), top: y(h.xp) - 6 }}><b>{h.xp} XP</b> {fmt(h.date, { weekday: "short", day: "numeric", month: "short" })}</div>}
    </div>
  );
}
