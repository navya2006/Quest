"use client";
import { useState } from "react";
import * as A from "../lib/actions";
import { CHAPTERS, STARTER_EXTRAS } from "../lib/content";
import { fmt, isKey } from "../lib/date";
import { suggestPace } from "../lib/game";
import { useStore } from "../lib/store";
import type { ThemeName } from "../lib/types";
import { newRitual } from "./forms";
import { Field, Seg } from "./ui";

export const THEMES: Array<{ id: ThemeName; name: string; swatch: string }> = [
  { id: "dawn", name: "Peach morning", swatch: "linear-gradient(90deg,#fdeee6 45%,#c4376b,#c94a28)" },
  { id: "rose", name: "Pink studio", swatch: "linear-gradient(90deg,#fcebf1 45%,#f3a6c0,#a92f63)" },
  { id: "night", name: "Twilight", swatch: "linear-gradient(90deg,#171433 45%,#6b4fb8,#ff9a62)" },
];

export default function Onboarding() {
  const { state, today, run, notice } = useStore();
  const existing = state.rituals.filter((r) => !r.archivedOn);
  const have = new Set(existing.map((r) => r.title.toLowerCase()));
  const options = [...CHAPTERS[0].suggestions.map((s) => ({ ...s, target: 1, unit: "" })), ...STARTER_EXTRAS.map((s) => ({ ...s, target: s.target ?? 1, unit: s.unit ?? "" }))]
    .filter((o) => !have.has(o.title.toLowerCase()));

  const [name, setName] = useState(state.profile.name);
  const [picked, setPicked] = useState<string[]>(existing.length ? [] : CHAPTERS[0].suggestions.map((s) => s.title));
  const before2027 = today < "2027-01-01";
  const [when, setWhen] = useState<"today" | "newyear" | "custom">("today");
  const [custom, setCustom] = useState(today);
  const [paceText, setPaceText] = useState("");

  const chosen = options.filter((o) => picked.includes(o.title));
  const suggested = suggestPace([...existing, ...chosen.map((o) => ({ difficulty: o.difficulty, days: [0, 1, 2, 3, 4, 5, 6] }))]);
  const pace = Number(paceText) > 0 ? Number(paceText) : suggested;
  const start = when === "today" ? today : when === "newyear" ? "2027-01-01" : custom;

  return (
    <form className="onboard form" onSubmit={(e) => {
      e.preventDefault();
      run((s) => {
        let next = s;
        for (const o of chosen) next = A.saveRitual(next, newRitual(today, { title: o.title, slot: o.slot, stat: o.stat, difficulty: o.difficulty, target: o.target, unit: o.unit }), today);
        next = A.setArc(next, { startDate: isKey(start) ? start : today, pace });
        return A.setProfile(next, { name: name.trim(), onboarded: true });
      });
    }}>
      <img className="onboard-art" src="/art/dawn.webp" alt="" />
      <div>
        <h1>Begin your 66-day arc</h1>
        <p className="muted" style={{ marginTop: 8 }}>Start small. Every ritual, assignment and goal step earns XP, and XP carries you up through ten chapters.</p>
      </div>
      {notice && <div className="notice">{notice}</div>}
      <Field label="What should the game call you?"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" /></Field>

      <div className="field">
        Look
        <div className="form-row">
          {THEMES.map((t) => (
            <button type="button" key={t.id} className="theme-card" aria-pressed={state.profile.theme === t.id} onClick={() => run((s) => A.setProfile(s, { theme: t.id }))}>
              <i style={{ background: t.swatch }} />{t.name}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        Day 1 is
        <div><Seg label="Start date" value={when} onChange={setWhen} options={before2027 ? [["today", "Today"], ["newyear", "1 January 2027"], ["custom", "Another day"]] : [["today", "Today"], ["custom", "Another day"]]} /></div>
        {when === "custom" && <input type="date" aria-label="Start date" value={custom} onChange={(e) => setCustom(e.target.value)} />}
        {start > today && <span>You can tick rituals before {fmt(start)}. They count towards your level, and the arc starts counting on day 1.</span>}
      </div>

      {existing.length > 0 && <p>You already have {existing.length} rituals from before. Add more below if you like.</p>}
      {options.length > 0 && (
        <div className="field">
          Starting rituals
          {options.map((o) => (
            <label key={o.title} className="check-row">
              <input type="checkbox" checked={picked.includes(o.title)} onChange={() => setPicked(picked.includes(o.title) ? picked.filter((x) => x !== o.title) : [...picked, o.title])} />
              <span className="grow" style={{ color: "var(--ink)" }}>{o.title}<span className="small muted" style={{ display: "block", fontWeight: 400 }}>{o.detail}</span></span>
            </label>
          ))}
        </div>
      )}

      <Field label="Daily XP pace (sets how far apart the chapters are)">
        <input type="number" min={10} max={1000} value={paceText} placeholder={`${suggested} (suggested)`} onChange={(e) => setPaceText(e.target.value)} />
      </Field>
      <p className="small muted">At {pace} XP a day you reach chapter 10 on day 64. The summit is {(pace * 66).toLocaleString("en-IN")} XP. You can change this later.</p>
      <button className="btn primary">Begin the arc</button>
    </form>
  );
}
