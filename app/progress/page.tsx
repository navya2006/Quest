"use client";
import { useState } from "react";
import * as A from "../../lib/actions";
import { addDays, fmt, weekStart } from "../../lib/date";
import { activeStreak, consistency, isScheduled, levelFor, ritualStatus, streak, totalXp, xpByDay } from "../../lib/game";
import { useStore } from "../../lib/store";
import type { DateKey } from "../../lib/types";
import XpChart from "../../components/XpChart";
import { Field, Seg } from "../../components/ui";
import Banner from "../../components/Banner";

function ReviewForm({ week }: { week: DateKey }) {
  const { state, today, run } = useStore();
  const saved = state.reviews[week];
  const blank = { wins: "", hard: "", change: "", savedOn: today };
  const [r, setR] = useState(saved ?? blank);
  const dirty = JSON.stringify(r) !== JSON.stringify(saved ?? blank);
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); run((s) => A.saveReview(s, week, { ...r, savedOn: today }, today)); setR({ ...r, savedOn: today }); }}>
      <Field label="What went well"><textarea value={r.wins} onChange={(e) => setR({ ...r, wins: e.target.value })} /></Field>
      <Field label="What got in the way"><textarea value={r.hard} onChange={(e) => setR({ ...r, hard: e.target.value })} /></Field>
      <Field label="What you will change next week"><textarea value={r.change} onChange={(e) => setR({ ...r, change: e.target.value })} /></Field>
      <div className="row between">
        <span className="small muted">{!dirty && saved ? "Saved" : saved ? "Unsaved changes" : "+20 XP"}</span>
        <button className="btn primary" disabled={!dirty || !(r.wins.trim() || r.hard.trim() || r.change.trim())}>Save review</button>
      </div>
    </form>
  );
}

export default function ProgressPage() {
  const { state, today, run } = useStore();
  const [range, setRange] = useState<14 | 30 | 66>(30);
  const [table, setTable] = useState(false);
  const [which, setWhich] = useState<0 | -7>(0);
  const by = xpByDay(state);
  const data = Array.from({ length: range }, (_, i) => { const date = addDays(today, i - range + 1); return { date, xp: by[date] ?? 0 }; });
  const active = state.rituals.filter((r) => !r.archivedOn);
  const stopped = state.rituals.filter((r) => r.archivedOn);
  const rates = active.map((r) => consistency(state, r, today));
  const due = rates.reduce((a, c) => a + c.due, 0);
  const done = rates.reduce((a, c) => a + c.done, 0);
  const week = addDays(weekStart(today), which);
  const last30 = Array.from({ length: 30 }, (_, i) => addDays(today, i - 29));
  const past = Object.entries(state.reviews).sort(([a], [b]) => b.localeCompare(a));

  const tiles: Array<[string, string]> = [
    [totalXp(state).toLocaleString("en-IN"), "XP all time"],
    [String(levelFor(totalXp(state)).level), "Level"],
    [String(activeStreak(state, today)), "Days in a row with XP"],
    [due ? `${Math.round((done / due) * 100)}%` : "No data", "Rituals kept, last 30 days"],
  ];

  return (
    <>
      <Banner page="progress" title="Progress" subtitle="What you have actually done, and what to adjust next." />
      <div className="tiles">{tiles.map(([v, l]) => <div className="panel tile" key={l}><b className="display num">{v}</b><span className="small muted">{l}</span></div>)}</div>
      <div className="stack">
        <section className="panel">
          <div className="panel-head">
            <h2>XP per day</h2>
            <div className="row">
              <Seg label="Range" value={range} onChange={setRange} options={[[14, "14 days"], [30, "30 days"], [66, "66 days"]]} />
              <button className="btn small" aria-pressed={table} onClick={() => setTable(!table)}>{table ? "Show chart" : "Show table"}</button>
            </div>
          </div>
          {table ? (
            <div className="table-wrap" style={{ maxHeight: 260, overflow: "auto" }}>
              <table><thead><tr><th>Day</th><th>XP</th></tr></thead><tbody>{data.slice().reverse().map((d) => <tr key={d.date}><td>{fmt(d.date)}</td><td className="num">{d.xp}</td></tr>)}</tbody></table>
            </div>
          ) : <XpChart data={data} pace={state.arc.pace} />}
        </section>

        <section className="panel">
          <h2 style={{ marginBottom: 8 }}>Ritual consistency</h2>
          {active.length ? (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Ritual</th><th>Streak</th><th>Kept</th><th>Recent days</th></tr></thead>
                <tbody>
                  {active.map((r, i) => (
                    <tr key={r.id}>
                      <td>{r.title}</td>
                      <td className="num">{streak(state, r, today)}</td>
                      <td className="num">{rates[i].rate === null ? "New" : `${Math.round(rates[i].rate! * 100)}%`}</td>
                      <td>
                        <div className="heat" role="img" aria-label={`${rates[i].done} of ${rates[i].due} days kept`}>
                          {last30.map((d) => {
                            const st = ritualStatus(state, r, d);
                            const cls = st === "done" ? "done" : !isScheduled(r, d) || d === today ? "" : st === "skipped" ? "skip" : "miss";
                            return <i key={d} className={cls} title={`${fmt(d)}: ${st === "done" ? "done" : cls === "skip" ? "skipped" : cls === "miss" ? "missed" : "not due"}`} />;
                          })}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="muted">No rituals yet.</p>}
          <p className="small muted" style={{ marginTop: 8 }}>Tall coloured marks are days kept. If a ritual stays under half, make it smaller or move it to another time of day.</p>
          {stopped.length > 0 && (
            <details style={{ marginTop: 12 }}>
              <summary style={{ cursor: "pointer" }}>Stopped rituals ({stopped.length})</summary>
              {stopped.map((r) => <div className="item" key={r.id}><span className="grow">{r.title}</span><button className="btn small" onClick={() => run((s) => A.restoreRitual(s, r.id))}>Bring back</button></div>)}
            </details>
          )}
        </section>

        <div className="grid2">
          <section className="panel">
            <div className="panel-head"><h2>Weekly review</h2><Seg label="Which week" value={which} onChange={setWhich} options={[[0, "This week"], [-7, "Last week"]]} /></div>
            <p className="small muted" style={{ marginBottom: 12 }}>Week of {fmt(week)}</p>
            <ReviewForm key={week} week={week} />
          </section>
          <section className="panel">
            <h2 style={{ marginBottom: 8 }}>Past reviews</h2>
            {past.map(([w, r]) => (
              <details key={w} style={{ padding: "8px 0", borderTop: "1px solid var(--line)" }}>
                <summary style={{ cursor: "pointer" }}>Week of {fmt(w)}</summary>
                {([["Went well", r.wins], ["In the way", r.hard], ["Change", r.change]] as const).map(([k, v]) => v && <p key={k} className="small" style={{ marginTop: 6, whiteSpace: "pre-wrap" }}><b>{k}:</b> {v}</p>)}
              </details>
            ))}
            {!past.length && <p className="muted small">Your reviews collect here.</p>}
          </section>
        </div>
      </div>
    </>
  );
}
