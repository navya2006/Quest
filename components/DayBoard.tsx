"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import * as A from "../lib/actions";
import { addDays, addMonths, fmt, monthGrid, weekday, WEEKDAYS } from "../lib/date";
import { dayDetails } from "../lib/day";
import { useStore } from "../lib/store";
import type { DateKey, JournalEntry, State } from "../lib/types";
import Cup, { MOOD_NAME } from "./Cup";
import { CheckIn, MOOD_COLOR } from "./common";
import { Modal, Seg } from "./ui";

const label = (state: State, d: DateKey) => {
  const j = state.journal[d];
  return `${fmt(d, { weekday: "long", day: "numeric", month: "long" })}${j ? `, ${MOOD_NAME[j.mood]}` : ", nothing checked in"}`;
};

export function DayModal({ date, onClose }: { date: DateKey; onClose: () => void }) {
  const { state, today, run } = useStore();
  const d = dayDetails(state, date);
  // Closing the window keeps what was typed, even without pressing Save.
  const draft = useRef<JournalEntry | null>(null);
  const close = () => {
    const entry = draft.current;
    if (entry) run((s) => A.saveJournal(s, date, entry, today));
    onClose();
  };
  const list = (title: string, items: string[]) =>
    items.length > 0 && (
      <div>
        <h3>{title}</h3>
        <ul className="did">{items.map((t, i) => <li key={i}>{t}</li>)}</ul>
      </div>
    );
  return (
    <Modal title={fmt(date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} wide onClose={close}>
      <div className="day-pop">
        <CheckIn key={date} date={date} onDraft={(entry) => { draft.current = entry; }} />
        <div className="stack day-did">
          {list("Rituals done", d.rituals)}
          {list("Finished from the calendar", d.finished)}
          {list("Movement", d.movement.map((e) => `${e.activity}, ${e.minutes} min`))}
          {d.xp > 0 && <p><b className="num">+{d.xp} XP</b> earned that day.</p>}
          {!d.rituals.length && !d.finished.length && !d.movement.length && !d.xp && <p className="muted">No rituals or calendar items ticked on this day.</p>}
        </div>
      </div>
    </Modal>
  );
}

/** The last seven days as a row of cups. */
export function WeekCups() {
  const { state, today } = useStore();
  const [open, setOpen] = useState<DateKey | null>(null);
  return (
    <div className="weekcups">
      {Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((d) => (
        <button type="button" key={d} className={`weekcup ${d === today ? "now" : ""}`} onClick={() => setOpen(d)} aria-label={label(state, d)}>
          <Cup mood={state.journal[d]?.mood ?? 0} empty={!state.journal[d]} />
          <span>{WEEKDAYS[weekday(d)].slice(0, 2)}</span>
        </button>
      ))}
      {open && <DayModal date={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

export default function DayBoard() {
  const { state, today } = useStore();
  const [view, setView] = useState<"month" | "year" | "entries">("month");
  const [month, setMonth] = useState(today);
  const [open, setOpen] = useState<DateKey | null>(null);
  const [shown, setShown] = useState(24);

  const year = month.slice(0, 4);
  const prefix = view === "year" ? year : month.slice(0, 7);
  const inRange = Object.entries(state.journal).filter(([d]) => view === "entries" || d.startsWith(prefix));
  const counts = [0, 0, 0, 0, 0, 0];
  for (const [, j] of inRange) counts[j.mood]++;
  const top = [1, 2, 3, 4, 5].reduce((a, b) => (counts[b] > counts[a] ? b : a), 1);
  const entries = Object.entries(state.journal).sort(([a], [b]) => b.localeCompare(a));
  const step = (n: number) => setMonth(addMonths(month, view === "year" ? 12 * n : n));

  return (
    <section className="panel">
      <div className="panel-head">
        {view !== "entries" ? (
          <div className="row">
            <button className="iconbtn" aria-label={view === "year" ? "Previous year" : "Previous month"} onClick={() => step(-1)}><ChevronLeft size={18} /></button>
            <h2>{view === "year" ? year : fmt(month, { month: "long", year: "numeric" })}</h2>
            <button className="iconbtn" aria-label={view === "year" ? "Next year" : "Next month"} disabled={prefix >= today.slice(0, prefix.length)} onClick={() => step(1)}><ChevronRight size={18} /></button>
          </div>
        ) : <h2>Every check-in</h2>}
        <Seg label="Board view" value={view} onChange={setView} options={[["month", "Month"], ["year", "Year"], ["entries", "Entries"]]} />
      </div>
      <p className="small muted" style={{ marginBottom: 12 }}>
        {inRange.length ? `${inRange.length} ${inRange.length === 1 ? "day" : "days"} checked in${counts[top] ? `, mostly ${MOOD_NAME[top]}` : ""}. Open any day to read or change it.` : "Nothing checked in here yet. Open any day to start."}
      </p>

      {view === "month" && (
        <div className="cupboard">
          {WEEKDAYS.map((d) => <span key={d} className="small muted dow">{d}</span>)}
          {monthGrid(month).map((d) => {
            if (d.slice(0, 7) !== month.slice(0, 7)) return <span key={d} />;
            const j = state.journal[d];
            const words = j?.gratitude.trim() || j?.note.trim();
            return (
              <button type="button" key={d} className={`cupday ${d === today ? "now" : ""}`} disabled={d > today} onClick={() => setOpen(d)} aria-label={label(state, d)}>
                <b className="num">{Number(d.slice(8))}</b>
                <Cup mood={j?.mood ?? 0} empty={!j} />
                {words && <span className="cupwords">{words}</span>}
              </button>
            );
          })}
        </div>
      )}

      {view === "year" && (
        <div className="yearboard">
          {Array.from({ length: 12 }, (_, m) => {
            const mm = `${year}-${String(m + 1).padStart(2, "0")}`;
            const length = new Date(Number(year), m + 1, 0).getDate();
            return (
              <div className="yearrow" key={mm}>
                <span className="small muted">{fmt(`${mm}-01`, { month: "short" })}</span>
                {Array.from({ length: 31 }, (_, i) => {
                  if (i >= length) return <span key={i} />;
                  const d = `${mm}-${String(i + 1).padStart(2, "0")}`;
                  const j = state.journal[d];
                  return <button type="button" key={i} disabled={d > today} onClick={() => setOpen(d)} aria-label={label(state, d)} title={label(state, d)}
                    style={{ background: j ? (j.mood ? MOOD_COLOR[j.mood] : "var(--muted)") : undefined }} />;
                })}
              </div>
            );
          })}
        </div>
      )}

      {view === "entries" && (
        <>
          <div className="cards">
            {entries.slice(0, shown).map(([d, j]) => (
              <button type="button" className="entry" key={d} onClick={() => setOpen(d)} aria-label={label(state, d)}>
                <span className="row" style={{ flexWrap: "nowrap" }}>
                  <Cup mood={j.mood} />
                  <span><b>{fmt(d, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</b><span className="small muted" style={{ display: "block" }}>{MOOD_NAME[j.mood]}</span></span>
                </span>
                {j.note.trim() && <span className="entry-note">{j.note}</span>}
                {j.gratitude.trim() && <span className="entry-good">{j.gratitude}</span>}
              </button>
            ))}
          </div>
          {entries.length > shown && <button className="btn" style={{ marginTop: 12 }} onClick={() => setShown(shown + 24)}>Show older</button>}
        </>
      )}

      {view !== "entries" && (
        <div className="row small muted" style={{ marginTop: 14 }}>
          {[1, 2, 3, 4, 5].map((m) => <span key={m} className="row" style={{ gap: 5 }}><span className="dot" style={{ ["--c" as string]: MOOD_COLOR[m] }} />{MOOD_NAME[m]} <b className="num">{counts[m]}</b></span>)}
        </div>
      )}
      {open && <DayModal date={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
