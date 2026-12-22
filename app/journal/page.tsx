"use client";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { useState } from "react";
import * as A from "../../lib/actions";
import { addMonths, fmt, monthGrid, WEEKDAYS } from "../../lib/date";
import { useStore } from "../../lib/store";
import { CheckIn, MOOD_COLOR } from "../../components/common";
import { Field, Seg } from "../../components/ui";
import DayBoard from "../../components/DayBoard";
import Banner from "../../components/Banner";
import { art } from "../../lib/art";

export default function JournalPage() {
  const { state, today, run } = useStore();
  const [tab, setTab] = useState<"board" | "today">("board");
  const [date, setDate] = useState(today);
  const [jar, setJar] = useState<{ text: string; on: string } | null>(null);
  const [activity, setActivity] = useState("");
  const [minutes, setMinutes] = useState("");
  const [intensity, setIntensity] = useState("Moderate");
  const good = Object.entries(state.journal).filter(([, j]) => j.gratitude.trim());
  const pull = () => {
    const pool = good.length > 1 ? good.filter(([d]) => d !== jar?.on) : good;
    const [on, j] = pool[Math.floor(Math.random() * pool.length)];
    setJar({ on, text: j.gratitude });
  };

  return (
    <>
      <Banner page="journal" title="Journal" subtitle="A check-in a day, the good moments worth keeping, and how you have been moving." />
      <div style={{ marginBottom: 14 }}>
        <Seg label="Journal view" value={tab} onChange={setTab} options={[["board", "Day board"], ["today", "Check-in and movement"]]} />
      </div>
      {tab === "board" ? <DayBoard /> : <div className="cols">
        <div className="stack">
          <section className="panel">
            <div className="panel-head">
              <h2>{date === today ? "Today" : fmt(date, { weekday: "long", day: "numeric", month: "long" })}</h2>
              {date !== today && <button className="btn small" onClick={() => setDate(today)}>Back to today</button>}
            </div>
            <CheckIn key={date} date={date} />
          </section>
          <section className="panel">
            <h2 style={{ marginBottom: 12 }}>Movement</h2>
            <form className="form" onSubmit={(e) => {
              e.preventDefault();
              if (!activity.trim() || !(Number(minutes) > 0)) return;
              run((s) => A.addExercise(s, { id: A.uid("x"), date, activity: activity.trim(), minutes: Number(minutes), intensity }, today));
              setActivity(""); setMinutes("");
            }}>
              <div className="form-row">
                <Field label="Activity"><input value={activity} onChange={(e) => setActivity(e.target.value)} placeholder="Walk, gym, badminton" /></Field>
                <Field label="Minutes"><input type="number" min={1} value={minutes} onChange={(e) => setMinutes(e.target.value)} /></Field>
                <Field label="Intensity"><select value={intensity} onChange={(e) => setIntensity(e.target.value)}><option>Light</option><option>Moderate</option><option>Intense</option></select></Field>
              </div>
              <div className="row between"><span className="small muted">Logged on {fmt(date)}. +15 XP once a day.</span><button className="btn primary">Log movement</button></div>
            </form>
            {state.exercise.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8).map((e) => (
              <div className="item" key={e.id}>
                <div className="grow"><div className="title">{e.activity}</div><div className="small muted">{fmt(e.date)}, {e.minutes} min, {e.intensity}</div></div>
                <button className="iconbtn" aria-label={`Delete ${e.activity}`} onClick={() => run((s) => A.removeExercise(s, e.id))}><Trash2 size={14} /></button>
              </div>
            ))}
          </section>
        </div>
        <div className="stack">
          <section className="panel">
            <div className="panel-head">
              <button className="iconbtn" aria-label="Previous month" onClick={() => setDate(addMonths(date, -1))}><ChevronLeft size={18} /></button>
              <h2>{fmt(date, { month: "long", year: "numeric" })}</h2>
              <button className="iconbtn" aria-label="Next month" disabled={addMonths(date, 1) > today} onClick={() => setDate(addMonths(date, 1))}><ChevronRight size={18} /></button>
            </div>
            <div className="moods">
              {WEEKDAYS.map((d) => <span key={d} className="small muted" style={{ textAlign: "center" }}>{d[0]}</span>)}
              {monthGrid(date).map((d) => {
                if (d.slice(0, 7) !== date.slice(0, 7)) return <span key={d} />;
                const mood = state.journal[d]?.mood ?? 0;
                return (
                  <button key={d} className={`mood num ${mood ? "filled" : ""} ${d === date ? "sel" : ""}`} style={{ ["--c" as string]: mood ? MOOD_COLOR[mood] : undefined }} disabled={d > today}
                    onClick={() => setDate(d)} aria-label={`${fmt(d)}${mood ? `, mood ${mood} of 5` : ""}`}>{Number(d.slice(8))}</button>
                );
              })}
            </div>
            <div className="row small muted" style={{ marginTop: 12 }}>
              {["Rough", "Low", "Okay", "Good", "Great"].map((m, i) => <span key={m} className="row" style={{ gap: 5 }}><span className="dot" style={{ ["--c" as string]: MOOD_COLOR[i + 1] }} />{m}</span>)}
            </div>
          </section>
          <section className="panel">
            <img className="panel-art" src={art("jar")} alt="" />
            <div className="panel-head"><h2>Gratitude jar</h2><span className="small muted">{good.length} inside</span></div>
            {jar && <blockquote className="jar" style={{ margin: "0 0 12px" }}>{jar.text}<div className="small muted">{fmt(jar.on, { day: "numeric", month: "long", year: "numeric" })}</div></blockquote>}
            <button className="btn" disabled={!good.length} onClick={pull}>Pull one out</button>
            {!good.length && <p className="small muted" style={{ marginTop: 8 }}>Write one good thing in a check-in to start filling it.</p>}
          </section>
        </div>
      </div>}
    </>
  );
}
