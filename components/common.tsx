"use client";
import { Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import * as A from "../lib/actions";
import type { Occurrence } from "../lib/calendar";
import { fmt } from "../lib/date";
import { useStore } from "../lib/store";
import type { DateKey, Stat, JournalEntry } from "../lib/types";
import { ItemForm } from "./forms";
import { Field } from "./ui";

export const STAT_COLOR: Record<Stat, string> = {
  Discipline: "#f59440", Intelligence: "#5b9bf5", Vitality: "#3fbd7e", Radiance: "#ea74a9", Wisdom: "#9d86ec", Wealth: "#d5a42c",
};

export function OccurrenceRow({ o, showDate }: { o: Occurrence; showDate?: boolean }) {
  const { state, today, run } = useStore();
  const [editing, setEditing] = useState(false);
  const src = o.source;
  const item = src.type === "item" ? state.calendar.find((x) => x.id === src.item.id) : undefined;
  const tickable = src.type === "milestone" || (item && (o.done || A.canTick(item, o.date, today)));
  const toggle = () => {
    if (src.type === "item") run((s) => A.toggleItemDone(s, src.item.id, o.date, today));
    if (src.type === "milestone") run((s) => A.toggleMilestone(s, src.goalId, src.milestoneId, today));
  };
  const meta = [showDate ? fmt(o.date, { weekday: "short", day: "numeric", month: "short" }) : "", o.time && (o.endTime ? `${o.time} to ${o.endTime}` : o.time), o.categoryName].filter(Boolean);
  return (
    <div className={`item ${o.done ? "done" : ""}`}>
      <span className="swatch" style={{ ["--c" as string]: o.color }} />
      {src.type !== "goal" && (
        <button className={`tick small ${o.done ? "on" : ""}`} disabled={!tickable} onClick={toggle} aria-pressed={o.done}
          aria-label={`${o.done ? "Untick" : "Mark done"}: ${o.title}`} title={tickable ? undefined : "You can tick this on the day"}>
          {o.done && <Check size={14} />}
        </button>
      )}
      <div className="grow">
        <div className="title">{o.title}</div>
        <div className="small muted row">{meta.map((m, i) => <span key={i}>{m}</span>)}</div>
      </div>
      {item ? <button className="btn small" onClick={() => setEditing(true)} aria-label={`Edit ${o.title}`}>Edit</button> : <Link className="btn small" href="/goals">Goal</Link>}
      {editing && item && <ItemForm initial={item} occurrence={o.date} onClose={() => setEditing(false)} />}
    </div>
  );
}

const MOODS = ["Rough", "Low", "Okay", "Good", "Great"];
export const MOOD_COLOR = ["transparent", "#ef8079", "#f0a867", "#e9d26a", "#9bd385", "#5fc7b8"];

/** One check-in per day. Mount with key={date} so it reloads when the day changes. */
export function CheckIn({ date, onDraft }: { date: DateKey; onDraft?: (entry: JournalEntry) => void }) {
  const { state, today, run } = useStore();
  const saved = state.journal[date];
  const [entry, setState] = useState(saved ?? { mood: 0, note: "", gratitude: "" });
  const setEntry = (next: JournalEntry) => { setState(next); onDraft?.(next); };
  const dirty = JSON.stringify(entry) !== JSON.stringify(saved ?? { mood: 0, note: "", gratitude: "" });
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); run((s) => A.saveJournal(s, date, entry, today)); }}>
      <div className="field">
        Mood
        <div className="row">
          {MOODS.map((m, i) => (
            <button type="button" key={m} className="chip" aria-pressed={entry.mood === i + 1} style={{ opacity: 1, textDecoration: "none", boxShadow: entry.mood === i + 1 ? `inset 0 0 0 2px ${MOOD_COLOR[i + 1]}` : undefined }}
              onClick={() => setEntry({ ...entry, mood: entry.mood === i + 1 ? 0 : i + 1 })}>
              <span className="dot" style={{ ["--c" as string]: MOOD_COLOR[i + 1] }} />{m}
            </button>
          ))}
        </div>
      </div>
      <Field label="What happened"><textarea value={entry.note} onChange={(e) => setEntry({ ...entry, note: e.target.value })} placeholder="A win, a worry, a note to future you" /></Field>
      <Field label="One good thing (goes in your gratitude jar)"><input value={entry.gratitude} onChange={(e) => setEntry({ ...entry, gratitude: e.target.value })} /></Field>
      <div className="row between">
        <span className="small muted">{!dirty && saved ? "Saved" : A.canLog(date, today) ? "+10 XP for checking in" : "Older days save without XP"}</span>
        <button className="btn primary" disabled={!dirty}>Save check-in</button>
      </div>
    </form>
  );
}
