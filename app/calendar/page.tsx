"use client";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useState } from "react";
import { GOAL_CATEGORY, occurrences, type Occurrence } from "../../lib/calendar";
import { GOAL_COLOR } from "../../lib/content";
import { addDays, addMonths, fmt, monthGrid, WEEKDAYS, weekStart } from "../../lib/date";
import { useStore } from "../../lib/store";
import { OccurrenceRow } from "../../components/common";
import { ItemForm, newItem } from "../../components/forms";
import { Seg } from "../../components/ui";
import Banner from "../../components/Banner";

type View = "month" | "week" | "agenda";

export default function CalendarPage() {
  const { state, today } = useStore();
  const [view, setView] = useState<View>("month");
  const [selected, setSelected] = useState(today);
  const [hidden, setHidden] = useState<string[]>([]);
  const [adding, setAdding] = useState<string | null>(null);

  const grid = monthGrid(selected);
  const week = Array.from({ length: 7 }, (_, i) => addDays(weekStart(selected), i));
  const [from, to] = view === "month" ? [grid[0], grid[41]] : view === "week" ? [week[0], week[6]] : [selected, addDays(selected, 59)];
  const all = occurrences(state, from, to).filter((o) => !hidden.includes(o.categoryId));
  const byDay = all.reduce<Record<string, Occurrence[]>>((a, o) => { (a[o.date] ??= []).push(o); return a; }, {});
  const step = (n: number) => setSelected(view === "month" ? addMonths(selected, n) : addDays(selected, n * (view === "week" ? 7 : 60)));
  const title = view === "month" ? fmt(selected, { month: "long", year: "numeric" }) : view === "week" ? `${fmt(week[0])} to ${fmt(week[6])}` : `From ${fmt(selected)}`;
  const legend = [...state.categories.map((c) => ({ id: c.id, name: c.name, color: c.color })), { id: GOAL_CATEGORY, name: "Goals", color: GOAL_COLOR }];

  const cell = (d: string, limit: number) => {
    const list = byDay[d] ?? [];
    const out = view === "month" && d.slice(0, 7) !== selected.slice(0, 7);
    return (
      <button key={d} className={`cell ${out ? "out" : ""} ${d === selected ? "sel" : ""} ${d === today ? "today" : ""}`} onClick={() => setSelected(d)} aria-pressed={d === selected}
        aria-label={`${fmt(d, { weekday: "long", day: "numeric", month: "long" })}, ${list.length} ${list.length === 1 ? "item" : "items"}`}>
        <span className="d">{Number(d.slice(8))}</span>
        <span className="evs" style={view === "month" ? undefined : { display: "grid", gap: 3 }}>
          {list.slice(0, limit).map((o) => <span key={o.key} className={`ev ${o.done ? "done" : ""}`} style={{ ["--c" as string]: o.color, display: "block" }}>{o.time && view === "week" ? `${o.time} ` : ""}{o.title}</span>)}
          {list.length > limit && <span className="small muted more">+{list.length - limit} more</span>}
        </span>
      </button>
    );
  };

  return (
    <>
      <Banner page="calendar" title="Calendar" subtitle="Classes, assignments, exams, events and goal dates in one place, coloured by type.">
        <button className="btn primary" onClick={() => setAdding(selected)}><Plus size={16} />Add to calendar</button>
      </Banner>
      <div className="row between" style={{ marginBottom: 12 }}>
        <div className="row">
          <button className="iconbtn" aria-label="Earlier" onClick={() => step(-1)}><ChevronLeft size={18} /></button>
          <h2 style={{ minWidth: 190, textAlign: "center" }}>{title}</h2>
          <button className="iconbtn" aria-label="Later" onClick={() => step(1)}><ChevronRight size={18} /></button>
          <button className="btn small" onClick={() => setSelected(today)}>Today</button>
        </div>
        <Seg label="Calendar view" value={view} onChange={setView} options={[["month", "Month"], ["week", "Week"], ["agenda", "Agenda"]]} />
      </div>
      <div className="row" style={{ marginBottom: 12 }} role="group" aria-label="Show or hide types">
        {legend.map((c) => (
          <button key={c.id} className="chip" aria-pressed={!hidden.includes(c.id)} onClick={() => setHidden(hidden.includes(c.id) ? hidden.filter((x) => x !== c.id) : [...hidden, c.id])}>
            <span className="dot" style={{ ["--c" as string]: c.color }} />{c.name}
          </button>
        ))}
      </div>

      {view === "month" && (
        <div className="month">
          {WEEKDAYS.map((d) => <div key={d} className="dow">{d}</div>)}
          {grid.map((d) => cell(d, 3))}
        </div>
      )}
      {view === "week" && <div className="week">{week.map((d) => <div key={d} style={{ display: "grid", gridTemplateRows: "auto 1fr", gap: 4, minWidth: 0 }}><span className="small muted">{fmt(d, { weekday: "short" })}</span>{cell(d, 12)}</div>)}</div>}

      {view !== "agenda" && (
        <section className="panel" style={{ marginTop: 16 }}>
          <div className="panel-head">
            <h2>{fmt(selected, { weekday: "long", day: "numeric", month: "long" })}</h2>
            <button className="btn small" onClick={() => setAdding(selected)}><Plus size={14} />Add on this day</button>
          </div>
          {(byDay[selected] ?? []).map((o) => <OccurrenceRow key={o.key} o={o} />)}
          {!byDay[selected] && <p className="muted small">Nothing on this day.</p>}
        </section>
      )}
      {view === "agenda" && (
        <section className="panel">
          {Object.entries(byDay).map(([d, list]) => (
            <div key={d} style={{ marginBottom: 14 }}>
              <h3>{d === today ? "Today, " : ""}{fmt(d, { weekday: "long", day: "numeric", month: "long" })}</h3>
              {list.map((o) => <OccurrenceRow key={o.key} o={o} />)}
            </div>
          ))}
          {!all.length && <div className="empty">Nothing in these 60 days.<button className="btn primary" onClick={() => setAdding(selected)}>Add something</button></div>}
        </section>
      )}
      {adding && <ItemForm initial={newItem(adding)} onClose={() => setAdding(null)} />}
    </>
  );
}
