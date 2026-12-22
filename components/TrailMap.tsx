"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { art } from "../lib/art";
import { ARC_DAYS, CHAPTERS } from "../lib/content";

/* The winding path as it is painted in trail.webp (1792 x 768). */
const PATH: Array<[number, number]> = [
  [352, 758], [270, 708], [228, 668], [262, 634], [350, 610], [450, 590], [492, 570], [476, 550], [420, 534], [386, 521], [404, 508], [470, 498],
  [560, 492], [642, 484], [698, 469], [684, 455], [628, 441], [642, 428], [720, 418], [830, 404], [920, 390], [958, 375], [934, 361], [897, 349],
  [920, 338], [1000, 325], [1080, 311], [1117, 299], [1094, 289], [1070, 281], [1092, 271], [1162, 260], [1132, 246], [1152, 240], [1228, 234],
  [1280, 224], [1250, 214], [1206, 196], [1226, 185], [1288, 171], [1268, 151], [1300, 140], [1336, 124], [1307, 106], [1320, 90], [1338, 74],
];

const LENGTHS = PATH.reduce<number[]>((acc, p, i) => {
  acc.push(i === 0 ? 0 : acc[i - 1] + Math.hypot(p[0] - PATH[i - 1][0], p[1] - PATH[i - 1][1]));
  return acc;
}, []);
const TOTAL = LENGTHS[LENGTHS.length - 1];

const at = (f: number): [number, number] => {
  const want = Math.max(0, Math.min(1, f)) * TOTAL;
  let i = LENGTHS.findIndex((l) => l >= want);
  if (i <= 0) i = 1;
  const t = (want - LENGTHS[i - 1]) / (LENGTHS[i] - LENGTHS[i - 1] || 1);
  return [PATH[i - 1][0] + (PATH[i][0] - PATH[i - 1][0]) * t, PATH[i - 1][1] + (PATH[i][1] - PATH[i - 1][1]) * t];
};

/** The road narrows with distance, so markers shrink as they climb. */
const depth = (y: number) => 0.55 + 0.6 * Math.max(0, Math.min(1, (y - 80) / 620));

export default function TrailMap({ progress, reached, initial, avatar, children }: { progress: number; reached: number; initial: string; avatar?: string; children?: ReactNode }) {
  const p = Math.max(0, Math.min(1, progress));
  const here = at(p);
  const walked = PATH.filter((_, i) => LENGTHS[i] <= p * TOTAL);
  walked.push(here);
  const d = walked.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");

  // On narrow screens the painting is drawn small, so the markers are enlarged to stay readable.
  const ref = useRef<SVGSVGElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const svg = ref.current!;
    const measure = () => setZoom(Math.max(1, Math.min(2.6, 900 / (svg.clientWidth || 900))));
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(svg);
    return () => watch.disconnect();
  }, []);

  return (
    <section className="trail">
      <svg ref={ref} viewBox="0 0 1792 768" role="img" aria-label={`Your climb: ${Math.round(p * 100)}% of the way to the summit, ${reached} of ${CHAPTERS.length} chapters reached`}>
        <image href={art("trail")} width="1792" height="768" />
        <path d={d} fill="none" stroke="#ff5d8f" strokeWidth={9} strokeOpacity={0.9} strokeLinecap="round" strokeLinejoin="round" />
        {CHAPTERS.map((c, i) => {
          const [x, y] = at((c.day - 1) / ARC_DAYS);
          const lit = i < reached;
          const s = depth(y) * zoom;
          return (
            <g key={c.id} transform={`translate(${x} ${y}) scale(${s})`}>
              <title>{`Chapter ${c.id}: ${c.title}`}</title>
              <circle r="19" fill={lit ? "#ffcf5a" : "#2b2460"} stroke="#fff" strokeWidth="3.5" />
              <text textAnchor="middle" y="7" fontSize="20" fontWeight="800" fill={lit ? "#2b2460" : "#fff"}>{c.id}</text>
            </g>
          );
        })}
        <g transform={`translate(${here[0]} ${here[1]}) scale(${depth(here[1]) * zoom})`}>
          <path d="M0 -4 L-20 -34 A36 36 0 1 1 20 -34 Z" fill="#fff" />
          <clipPath id="traveller-face"><circle cy="-62" r="31" /></clipPath>
          {avatar
            ? <image href={avatar} x="-31" y="-93" width="62" height="62" preserveAspectRatio="xMidYMid slice" clipPath="url(#traveller-face)" />
            : <><circle cy="-62" r="31" fill="#d6456a" /><text textAnchor="middle" y="-50" fontSize="34" fontWeight="800" fill="#fff">{initial}</text></>}
        </g>
      </svg>
      {children && <div className="trail-text">{children}</div>}
    </section>
  );
}
