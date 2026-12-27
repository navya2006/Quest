"use client";
import { GlassWater } from "lucide-react";
import * as A from "../lib/actions";
import { useStore } from "../lib/store";

export const GLASSES = 7;

/** Tap a glass to fill up to it; tap the last full one to take it back. */
export default function Water() {
  const { state, today, run } = useStore();
  const n = state.water[today] ?? 0;
  return (
    <section className="panel water">
      <div className="panel-head">
        <h2>Water</h2>
        <span className="small muted">{n >= GLASSES ? `All ${GLASSES} glasses done` : `${n} of ${GLASSES} glasses`}</span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${GLASSES}, 1fr)`, gap: 6 }}>
        {Array.from({ length: GLASSES }, (_, i) => (
          <button key={i} type="button" className={`btn ${i < n ? "primary" : ""}`} style={{ padding: "12px 0", justifyContent: "center", minWidth: 0 }} aria-pressed={i < n} aria-label={`Glass ${i + 1}`}
            onClick={() => run((s) => A.setWater(s, today, n === i + 1 ? i : i + 1, today))}>
            <GlassWater size={20} aria-hidden />
          </button>
        ))}
      </div>
    </section>
  );
}
