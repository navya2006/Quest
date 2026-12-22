"use client";
import { Check, LockKeyhole, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import * as A from "../../lib/actions";
import { CHAPTERS } from "../../lib/content";
import { fmt, isKey } from "../../lib/date";
import { arcEnd, arcInfo, chapterThreshold, levelFor, pastArcSummary, statXp, totalXp, walletXp } from "../../lib/game";
import { useStore } from "../../lib/store";
import { DIFFICULTY_XP, STATS, type Ritual } from "../../lib/types";
import TrailMap from "../../components/TrailMap";
import { ritualArt } from "../../lib/art";
import { STAT_COLOR } from "../../components/common";
import { newRitual, RitualForm } from "../../components/forms";
import { Bar, Confirm, Field, Modal } from "../../components/ui";

function NewArc({ onClose }: { onClose: () => void }) {
  const { state, today, run } = useStore();
  const [start, setStart] = useState(today);
  const [pace, setPace] = useState(String(state.arc.pace));
  return (
    <Modal title="Start a new arc" onClose={onClose}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); if (!isKey(start) || !(Number(pace) > 0)) return; run((s) => A.startNewArc(s, start, Number(pace), today)); onClose(); }}>
        <p className="muted">The climb restarts at chapter 1. Your level, attributes, goals, rituals and history all stay.</p>
        <div className="form-row">
          <Field label="Day 1"><input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="Daily XP pace"><input type="number" min={10} max={1000} value={pace} onChange={(e) => setPace(e.target.value)} /></Field>
        </div>
        <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn primary">Start arc</button></div>
      </form>
    </Modal>
  );
}

function Rewards() {
  const { state, today, run } = useStore();
  const [title, setTitle] = useState("");
  const [cost, setCost] = useState("");
  const [remove, setRemove] = useState<string | null>(null);
  const wallet = walletXp(state);
  return (
    <section className="panel">
      <img className="panel-art" src="/art/jar.webp" alt="" />
      <div className="panel-head"><h2>Rewards</h2><span className="chip num">{wallet.toLocaleString("en-IN")} XP to spend</span></div>
      <p className="small muted">Spending XP here never lowers your level or chapter.</p>
      {state.rewards.map((r) => (
        <div className="item" key={r.id}>
          <div className="grow"><div className="title">{r.title}</div><div className="small muted num">{r.cost} XP</div></div>
          <button className="btn small" disabled={wallet < r.cost} onClick={() => run((s) => A.redeem(s, r.id, today))}>Redeem</button>
          <button className="iconbtn" aria-label={`Delete reward ${r.title}`} onClick={() => setRemove(r.id)}><Trash2 size={15} /></button>
        </div>
      ))}
      <form className="row" style={{ marginTop: 10, flexWrap: "nowrap" }} onSubmit={(e) => {
        e.preventDefault();
        if (!title.trim() || !(Number(cost) > 0)) return;
        run((s) => A.saveReward(s, { id: A.uid("rw"), title: title.trim(), cost: Math.round(Number(cost)) }));
        setTitle(""); setCost("");
      }}>
        <input aria-label="Reward name" placeholder="New reward" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input aria-label="Reward cost in XP" placeholder="XP" type="number" min={1} style={{ width: 90, flex: "none" }} value={cost} onChange={(e) => setCost(e.target.value)} />
        <button className="btn" aria-label="Add reward"><Plus size={16} /></button>
      </form>
      {state.redemptions.length > 0 && (
        <>
          <h3 style={{ marginTop: 16 }}>Claimed</h3>
          {state.redemptions.slice(-5).reverse().map((r) => (
            <div className="item" key={r.id}>
              <div className="grow"><div className="title">{r.title}</div><div className="small muted">{fmt(r.date)}, {r.cost} XP</div></div>
              <button className="btn small" onClick={() => run((s) => A.undoRedemption(s, r.id))}>Undo</button>
            </div>
          ))}
        </>
      )}
      {remove && <Confirm title="Delete reward?" body="It disappears from the shelf. Anything you already claimed stays in the list." action="Delete" onClose={() => setRemove(null)} onConfirm={() => run((s) => A.deleteReward(s, remove))} />}
    </section>
  );
}

export default function ArcPage() {
  const { state, today, run } = useStore();
  const [newArc, setNewArc] = useState(false);
  const [ritual, setRitual] = useState<Ritual | null>(null);
  const arc = arcInfo(state, today);
  const lv = levelFor(totalXp(state));
  const stats = statXp(state);
  const have = new Set(state.rituals.filter((r) => !r.archivedOn).map((r) => r.title.toLowerCase()));

  return (
    <>
      <TrailMap progress={arc.progress} reached={arc.index + 1} initial={(state.profile.name || "P")[0].toUpperCase()} avatar={state.profile.avatar}>
        <div>
          <h1>{arc.chapter.character}</h1>
          <p>Arc {state.arc.number}, {fmt(state.arc.startDate)} to {fmt(arcEnd(state), { day: "numeric", month: "short", year: "numeric" })}. Chapters unlock with the XP you earn inside the arc.</p>
        </div>
        <button className="btn" onClick={() => setNewArc(true)}>Start a new arc</button>
      </TrailMap>

      <div className="cols">
        <section className="panel">
          <div className="panel-head"><h2>Chapters</h2><span className="small muted num">{arc.xp} of {arc.goalXp} XP</span></div>
          {CHAPTERS.map((c, i) => {
            const open = i <= arc.index;
            const need = chapterThreshold(state.arc.pace, i);
            const next = i === arc.index + 1;
            const suggested = new Set(c.suggestions.map((s) => s.title.toLowerCase()));
            const own = state.rituals.filter((r) => !r.archivedOn && r.chapter === c.id && !suggested.has(r.title.toLowerCase()));
            return (
              <details key={`${c.id}-${i === arc.index}`} open={i === arc.index} style={{ borderTop: i ? "1px solid var(--line)" : 0, padding: "11px 0" }}>
                <summary style={{ cursor: "pointer" }}>
                  <span style={{ display: "inline-flex", gap: 9, alignItems: "center" }}>
                    {open ? <Check size={16} color="var(--accent)" /> : <LockKeyhole size={15} color="var(--muted)" />}
                    <b style={{ color: open ? undefined : "var(--muted)" }}>Chapter {c.id}: {c.title}</b>
                  </span>
                  <div className="small muted num" style={{ marginLeft: 25 }}>{open ? (i === arc.index ? "You are here" : "Complete") : `Unlocks at ${need} XP`}</div>
                </summary>
                <div style={{ marginLeft: 25, marginTop: 6 }}>
                  <p className="small">{c.subtitle}</p>
                  {next && <div style={{ margin: "8px 0" }}><Bar value={(arc.xp - chapterThreshold(state.arc.pace, i - 1)) / (need - chapterThreshold(state.arc.pace, i - 1))} label={`Progress to chapter ${c.id}`} /></div>}
                  {open ? c.suggestions.map((s) => (
                    <div className="item" key={s.title}>
                      <img className="thumb" src={ritualArt({ title: s.title, stat: s.stat })} alt="" loading="lazy" />
                      <div className="grow"><div className="title">{s.title}</div><div className="small muted">{s.detail} +{DIFFICULTY_XP[s.difficulty]} XP</div></div>
                      {have.has(s.title.toLowerCase())
                        ? <span className="small muted">Added</span>
                        : <button className="btn small" aria-label={`Add ${s.title}`} onClick={() => run((st) => A.saveRitual(st, newRitual(today, { title: s.title, slot: s.slot, stat: s.stat, difficulty: s.difficulty }), today))}><Plus size={14} />Add</button>}
                    </div>
                  )) : <p className="small muted">Its rituals appear when you get there.</p>}
                  {own.map((r) => (
                    <div className="item" key={r.id}>
                      <img className="thumb" src={ritualArt(r)} alt="" loading="lazy" />
                      <div className="grow"><div className="title">{r.title}</div><div className="small muted">Your own. +{DIFFICULTY_XP[r.difficulty]} XP</div></div>
                      <button className="btn small" aria-label={`Edit ${r.title}`} onClick={() => setRitual(r)}>Edit</button>
                    </div>
                  ))}
                  {open && <button className="btn small" style={{ marginTop: 8 }} onClick={() => setRitual(newRitual(today, { chapter: c.id }))}><Plus size={14} />Add your own ritual</button>}
                </div>
              </details>
            );
          })}
        </section>

        <div className="stack">
          <section className="panel">
            <div className="panel-head"><h2>Level {lv.level}</h2><span className="small muted num">{totalXp(state).toLocaleString("en-IN")} XP all time</span></div>
            <Bar value={lv.into / lv.need} label={`Progress to level ${lv.level + 1}`} />
            <p className="small muted num" style={{ margin: "6px 0 12px" }}>{lv.need - lv.into} XP to level {lv.level + 1}</p>
            {STATS.map((k) => {
              const l = levelFor(stats[k]);
              return (
                <div key={k} style={{ marginTop: 10, ["--accent" as string]: STAT_COLOR[k] }}>
                  <div className="row between small"><span>{k}</span><span className="num muted">level {l.level}, {stats[k]} XP</span></div>
                  <Bar value={l.into / l.need} label={k} />
                </div>
              );
            })}
          </section>
          <Rewards />
          {state.pastArcs.length > 0 && (
            <section className="panel">
              <h2 style={{ marginBottom: 8 }}>Past arcs</h2>
              {state.pastArcs.slice().reverse().map((a) => {
                const sum = pastArcSummary(state, a);
                return (
                  <div className="item" key={a.number}>
                    <div className="grow"><div className="title">Arc {a.number}: reached chapter {sum.chapter}</div><div className="small muted num">{fmt(a.startDate)} to {fmt(a.endDate)}, {sum.xp} XP</div></div>
                  </div>
                );
              })}
            </section>
          )}
        </div>
      </div>
      {newArc && <NewArc onClose={() => setNewArc(false)} />}
      {ritual && <RitualForm initial={ritual} onClose={() => setRitual(null)} />}
    </>
  );
}
