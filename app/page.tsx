"use client";
import { Check, ChevronLeft, ChevronRight, Flame, Minus, Pencil, Plus, SkipForward, Sun, Sunrise, Moon, Clock, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import * as A from "../lib/actions";
import { occurrences, overdue } from "../lib/calendar";
import { addDays, fmt } from "../lib/date";
import { activeStreak, arcInfo, ritualDay, ritualsOn, ritualStatus, streak, type RitualStatus } from "../lib/game";
import { goalPace } from "../lib/goals";
import { useStore } from "../lib/store";
import { DIFFICULTY_XP, SLOTS, type Ritual, type Slot } from "../lib/types";
import Banner from "../components/Banner";
import { WeekCups } from "../components/DayBoard";
import { goalArt, ritualArt } from "../lib/art";
import { CheckIn, OccurrenceRow, STAT_COLOR } from "../components/common";
import { ItemForm, newItem, newRitual, RitualForm, SLOT_NAME } from "../components/forms";
import { Bar, Seg } from "../components/ui";

const SLOT_ICON: Record<Slot, typeof Sun> = { morning: Sunrise, afternoon: Sun, evening: Moon, anytime: Clock };

function RitualRow({ r, date, onEdit }: { r: Ritual; date: string; onEdit: () => void }) {
  const { state, today, run } = useStore();
  const { count, skipped } = { skipped: false, ...ritualDay(state, date, r.id) };
  const done = count >= r.target;
  const chain = streak(state, r, today);
  const set = (n: number) => run((s) => A.setRitualCount(s, date, r.id, n, today));
  return (
    <article className={`ritual ${done ? "done" : ""}`} style={{ ["--c" as string]: STAT_COLOR[r.stat] }}>
      <div className="ritual-art">
        <img src={ritualArt(r)} alt="" />
        <span className="ritual-xp">+{DIFFICULTY_XP[r.difficulty]} XP</span>
        <button className={`tick big ${done ? "on" : ""}`} aria-pressed={done} aria-label={`${done ? "Undo" : "Complete"}: ${r.title}`} onClick={() => set(done ? 0 : r.target)}>
          <Check size={20} />
        </button>
      </div>
      <div className="ritual-body">
        <div className="ritual-name">{r.title}</div>
        <div className="ritual-meta">
          <span><i className="dot" />{r.stat}</span>
          {chain > 0 && <span title={`${chain} day streak`}><Flame size={13} />{chain}</span>}
        </div>
        <div className="ritual-tools">
          {r.target > 1 && (
            <div className="counter">
              <button className="iconbtn" aria-label={`One less: ${r.title}`} disabled={count <= 0} onClick={() => set(count - 1)}><Minus size={15} /></button>
              <b className="num small">{count}/{r.target}{r.unit ? ` ${r.unit}` : ""}</b>
              <button className="iconbtn" aria-label={`One more: ${r.title}`} onClick={() => set(count + 1)}><Plus size={15} /></button>
            </div>
          )}
          <span className="grow" />
          {!done && (
            <button className="iconbtn" aria-label={`${skipped ? "Undo skip" : "Skip today"}: ${r.title}`} title={skipped ? "Undo skip" : "Skip today (keeps your streak)"}
              onClick={() => run((s) => A.setRitualSkipped(s, date, r.id, !skipped, today))}>
              {skipped ? <Undo2 size={15} /> : <SkipForward size={15} />}
            </button>
          )}
          <button className="iconbtn" aria-label={`Edit: ${r.title}`} onClick={onEdit}><Pencil size={15} /></button>
        </div>
      </div>
    </article>
  );
}

export default function TodayPage() {
  const { state, today } = useStore();
  const [offset, setOffset] = useState(0);
  const [tab, setTab] = useState<RitualStatus>("todo");
  const [editing, setEditing] = useState<Ritual | null>(null);
  const [adding, setAdding] = useState(false);

  const date = addDays(today, offset);
  const arc = arcInfo(state, today);
  const list = ritualsOn(state, date);
  const by = (s: RitualStatus) => list.filter((r) => ritualStatus(state, r, date) === s);
  const shown = by(tab);
  const schedule = occurrences(state, date, date);
  const late = offset === 0 ? overdue(state, today) : [];
  const goals = state.goals
    .filter((g) => g.status === "active")
    .map((g) => ({ g, p: goalPace(state, g, today) }))
    .sort((a, b) => (a.p.label === "behind" || a.p.label === "overdue" ? 0 : 1) - (b.p.label === "behind" || b.p.label === "overdue" ? 0 : 1) || a.p.daysLeft - b.p.daysLeft)
    .slice(0, 4);
  const days = activeStreak(state, today);
  const dayText = arc.daysUntilStart > 0 ? `${arc.daysUntilStart} ${arc.daysUntilStart === 1 ? "day" : "days"} to go` : arc.over ? "Past day 66" : `Day ${arc.day} of 66`;

  return (
    <>
      <Banner page="today" tall title={dayText} subtitle={`Chapter ${arc.chapter.id}: ${arc.chapter.title}. ${arc.daysUntilStart > 0 ? `Your arc starts ${fmt(state.arc.startDate)}.` : arc.chapter.subtitle}`}>
        <div className="arc-strip">
          <div className="row between small">
            <b className="num">{arc.xp.toLocaleString("en-IN")} arc XP</b>
            <span>
              {arc.complete ? "Summit reached" : arc.index < 9 ? `${arc.toNext} XP to chapter ${arc.index + 2}` : `${arc.toNext} XP to the summit`}
              {days > 1 ? `, ${days} days in a row` : ""}
            </span>
          </div>
          <Bar value={arc.progress} label="Arc progress to the summit" />
          {(arc.over || arc.complete) && <p className="small">This arc has run its course. <Link href="/arc" style={{ textDecoration: "underline" }}>Start the next one</Link> when you are ready.</p>}
        </div>
      </Banner>

      <div className="cols">
        <div className="stack">
          <section className="panel">
            <div className="panel-head">
              <div className="row">
                <button className="iconbtn" aria-label="Previous day" disabled={offset <= -A.BACKFILL_DAYS} onClick={() => setOffset(offset - 1)}><ChevronLeft size={18} /></button>
                <h2>{offset === 0 ? "Today" : offset === -1 ? "Yesterday" : fmt(date, { weekday: "long" })}, {fmt(date)}</h2>
                <button className="iconbtn" aria-label="Next day" disabled={offset >= 0} onClick={() => setOffset(offset + 1)}><ChevronRight size={18} /></button>
              </div>
              <button className="btn primary" onClick={() => setAdding(true)}><Plus size={16} />Add ritual</button>
            </div>
            <Seg label="Ritual status" value={tab} onChange={setTab} options={[["todo", `To do ${by("todo").length}`], ["done", `Done ${by("done").length}`], ["skipped", `Skipped ${by("skipped").length}`]]} />
            {SLOTS.map((slot) => {
              const inSlot = shown.filter((r) => r.slot === slot);
              if (!inSlot.length) return null;
              const Icon = SLOT_ICON[slot];
              return (
                <div key={slot}>
                  <div className="slot-title"><Icon size={17} />{SLOT_NAME[slot]}</div>
                  <div className="ritual-grid">{inSlot.map((r) => <RitualRow key={r.id} r={r} date={date} onEdit={() => setEditing(r)} />)}</div>
                </div>
              );
            })}
            {!shown.length && (
              <div className="empty" style={{ marginTop: 14 }}>
                {!list.length ? "No rituals for this day. Add one to start earning XP." : tab === "todo" ? "Nothing left to do. Well done." : tab === "done" ? "Nothing ticked yet." : "Nothing skipped."}
              </div>
            )}
          </section>
        </div>

        <div className="stack">
          <section className="panel">
            <div className="panel-head"><h2>Schedule</h2><AddItemButton date={date} /></div>
            {late.length > 0 && <><p className="small" style={{ color: "var(--bad)" }}>Overdue</p>{late.map((o) => <OccurrenceRow key={o.key} o={o} showDate />)}<p className="small muted" style={{ marginTop: 8 }}>{offset === 0 ? "Today" : fmt(date)}</p></>}
            {schedule.map((o) => <OccurrenceRow key={o.key} o={o} />)}
            {!schedule.length && <p className="muted small">Nothing on the calendar for this day.</p>}
          </section>

          <section className="panel">
            <div className="panel-head"><h2>Check-in</h2><Link className="btn small" href="/journal">All days</Link></div>
            <WeekCups />
            <CheckIn key={date} date={date} />
          </section>

          <section className="panel">
            <div className="panel-head"><h2>Goals</h2><Link className="btn small" href="/goals">All goals</Link></div>
            {goals.map(({ g, p }) => (
              <div className="item" key={g.id}>
                <img className="thumb" src={goalArt(g)} alt="" />
                <div className="grow">
                  <div className="row between"><span className="title">{g.title}</span><b className="small num">{Math.round(p.progress * 100)}%</b></div>
                  <Bar value={p.progress} marker={p.expected} label={g.title} />
                  <div className="small muted" style={{ marginTop: 4, color: p.label === "behind" || p.label === "overdue" ? "var(--bad)" : undefined }}>
                    {p.label === "upcoming" ? `Starts ${fmt(g.startDate)}` : p.label === "unmeasured" ? "Add milestones to track it" : p.label[0].toUpperCase() + p.label.slice(1)}
                    {p.perWeek ? `, ${p.perWeek} ${g.metric?.unit} a week` : ""}
                  </div>
                </div>
              </div>
            ))}
            {!goals.length && <div className="empty">No goals yet.<Link className="btn primary" href="/goals">Create your first 2027 goal</Link></div>}
          </section>
        </div>
      </div>

      {adding && <RitualForm initial={newRitual(today)} onClose={() => setAdding(false)} />}
      {editing && <RitualForm initial={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function AddItemButton({ date }: { date: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn small" onClick={() => setOpen(true)}><Plus size={14} />Add</button>
      {open && <ItemForm initial={newItem(date)} onClose={() => setOpen(false)} />}
    </>
  );
}
