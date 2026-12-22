"use client";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import * as A from "../lib/actions";
import { itemDates } from "../lib/calendar";
import { addDays, fmt, WEEKDAYS } from "../lib/date";
import { useStore } from "../lib/store";
import { DIFFICULTY_XP, SLOTS, STATS, type CalItem, type DateKey, type Difficulty, type Goal, type Ritual, type Slot, type Stat } from "../lib/types";
import { ArtPicker, Confirm, Field, Modal } from "./ui";
import { goalArt, ritualArt } from "../lib/art";
import { CHAPTERS } from "../lib/content";
import { arcInfo } from "../lib/game";

export const SLOT_NAME: Record<Slot, string> = { morning: "Morning", afternoon: "Afternoon", evening: "Evening", anytime: "Any time" };
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

export const newRitual = (today: DateKey, patch: Partial<Ritual> = {}): Ritual => ({
  id: A.uid("r"), title: "", slot: "anytime", days: EVERY_DAY, difficulty: "easy", stat: "Discipline", target: 1, unit: "", createdOn: today, ...patch,
});

export function RitualForm({ initial, onClose }: { initial: Ritual; onClose: () => void }) {
  const { state, today, run } = useStore();
  const [r, setR] = useState(initial);
  const [error, setError] = useState("");
  const exists = state.rituals.some((x) => x.id === r.id);
  const goals = state.goals.filter((g) => g.status !== "done" || g.id === r.goalId);
  const linked = state.goals.find((g) => g.id === r.goalId);
  const reached = arcInfo(state, today).index + 1;
  const chapters = CHAPTERS.filter((c) => c.id <= reached || c.id === r.chapter);

  return (
    <Modal title={exists ? "Edit ritual" : "New ritual"} onClose={onClose}>
      <form className="form" onSubmit={(e) => {
        e.preventDefault();
        if (!r.title.trim()) return setError("Give it a name.");
        if (!r.days.length) return setError("Pick at least one day.");
        run((s) => A.saveRitual(s, r, today));
        onClose();
      }}>
        <Field label="Name"><input value={r.title} onChange={(e) => setR({ ...r, title: e.target.value })} placeholder="Read 20 pages" /></Field>
        <div className="form-row">
          <Field label="Time of day">
            <select value={r.slot} onChange={(e) => setR({ ...r, slot: e.target.value as Slot })}>
              {SLOTS.map((s) => <option key={s} value={s}>{SLOT_NAME[s]}</option>)}
            </select>
          </Field>
          <Field label="Effort">
            <select value={r.difficulty} onChange={(e) => setR({ ...r, difficulty: e.target.value as Difficulty })}>
              {(Object.keys(DIFFICULTY_XP) as Difficulty[]).map((d) => <option key={d} value={d}>{d[0].toUpperCase() + d.slice(1)} (+{DIFFICULTY_XP[d]} XP)</option>)}
            </select>
          </Field>
          <Field label="Grows">
            <select value={r.stat} onChange={(e) => setR({ ...r, stat: e.target.value as Stat })}>
              {STATS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
        </div>
        <div className="field">
          Repeats on
          <div className="row">
            {WEEKDAYS.map((d, i) => (
              <button type="button" key={d} className="chip" aria-pressed={r.days.includes(i)} onClick={() => setR({ ...r, days: r.days.includes(i) ? r.days.filter((x) => x !== i) : [...r.days, i] })}>{d}</button>
            ))}
          </div>
        </div>
        <div className="form-row">
          <Field label="Times per day"><input type="number" min={1} max={1000} value={r.target || ""} onChange={(e) => setR({ ...r, target: Number(e.target.value) })} /></Field>
          <Field label="Unit (optional)"><input value={r.unit} onChange={(e) => setR({ ...r, unit: e.target.value })} placeholder="pages" /></Field>
        </div>
        <Field label="Listed in My arc under">
          <select value={r.chapter ?? ""} onChange={(e) => setR({ ...r, chapter: e.target.value ? Number(e.target.value) : undefined })}>
            <option value="">No chapter</option>
            {chapters.map((c) => <option key={c.id} value={c.id}>Chapter {c.id}: {c.title}</option>)}
          </select>
        </Field>
        <Field label="Counts towards goal">
          <select value={r.goalId ?? ""} onChange={(e) => setR({ ...r, goalId: e.target.value || undefined })}>
            <option value="">No goal</option>
            {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
        </Field>
        {linked?.metric && <p className="small muted">Every count here adds 1 to “{linked.title}” ({linked.metric.unit || "units"}).</p>}
        <ArtPicker label="Picture" value={r.image} auto={ritualArt({ title: r.title, stat: r.stat })} onChange={(image) => setR((x) => ({ ...x, image }))} />
        {error && <p style={{ color: "var(--bad)" }}>{error}</p>}
        <div className="row between">
          {exists && !r.archivedOn
            ? <button type="button" className="btn danger" onClick={() => { run((s) => A.archiveRitual(s, r.id, today)); onClose(); }}>Stop this ritual</button>
            : <span />}
          <button className="btn primary">Save ritual</button>
        </div>
        {exists && <p className="small muted">Stopping keeps its history and XP. You can bring it back from Progress.</p>}
      </form>
    </Modal>
  );
}

export const newGoal = (today: DateKey): Goal => {
  const start = today < "2027-01-01" ? "2027-01-01" : today;
  const end = `${start.slice(0, 4)}-12-31`;
  return { id: A.uid("g"), title: "", why: "", stat: "Intelligence", startDate: start, targetDate: end, status: "active", milestones: [] };
};

export function GoalForm({ initial, onClose }: { initial: Goal; onClose: () => void }) {
  const { state, run } = useStore();
  const [g, setG] = useState(initial);
  const [counted, setCounted] = useState(!!initial.metric);
  const [target, setTarget] = useState(initial.metric?.target ? String(initial.metric.target) : "");
  const [unit, setUnit] = useState(initial.metric?.unit ?? "");
  const [error, setError] = useState("");
  const exists = state.goals.some((x) => x.id === g.id);
  const addStep = () => setG({ ...g, milestones: [...g.milestones, { id: A.uid("m"), title: "" }] });
  const patchStep = (id: string, patch: { title?: string; due?: string }) => setG({ ...g, milestones: g.milestones.map((m) => (m.id === id ? { ...m, ...patch } : m)) });

  return (
    <Modal title={exists ? "Adjust goal" : "New goal"} onClose={onClose}>
      <form className="form" onSubmit={(e) => {
        e.preventDefault();
        if (!g.title.trim()) return setError("Name the goal.");
        if (counted && !(Number(target) > 0)) return setError("Enter the number you want to reach, or untick the box.");
        if (!g.startDate || !g.targetDate) return setError("Both dates are needed.");
        if (g.targetDate < g.startDate) return setError("The finish date is before the start date.");
        const metric = counted ? { target: Number(target), unit: unit.trim(), entries: initial.metric?.entries ?? [] } : undefined;
        run((s) => A.saveGoal(s, { ...g, metric, milestones: g.milestones.map((m) => ({ ...m, due: m.due || undefined })) }));
        onClose();
      }}>
        <Field label="Goal"><input value={g.title} onChange={(e) => setG({ ...g, title: e.target.value })} placeholder="Solve 300 DSA problems" /></Field>
        <Field label="Why it matters"><textarea value={g.why} onChange={(e) => setG({ ...g, why: e.target.value })} placeholder="What changes for you if this happens?" /></Field>
        <div className="form-row">
          <Field label="Grows"><select value={g.stat} onChange={(e) => setG({ ...g, stat: e.target.value as Stat })}>{STATS.map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Start"><input type="date" value={g.startDate} onChange={(e) => setG({ ...g, startDate: e.target.value })} /></Field>
          <Field label="Finish by"><input type="date" value={g.targetDate} onChange={(e) => setG({ ...g, targetDate: e.target.value })} /></Field>
        </div>
        <label className="row"><input type="checkbox" checked={counted} onChange={(e) => setCounted(e.target.checked)} /> This goal counts a number</label>
        {counted && (
          <div className="form-row">
            <Field label="Target number"><input type="number" min={1} step="any" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="300" /></Field>
            <Field label="Unit"><input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="problems" /></Field>
          </div>
        )}
        {!counted && !!initial.metric?.entries.length && <p className="small" style={{ color: "var(--gold)" }}>Saving without a number removes the progress you logged for it.</p>}
        <div className="field">
          Milestones
          {g.milestones.map((m, i) => (
            <div className="row" key={m.id} style={{ flexWrap: "nowrap" }}>
              <input aria-label={`Milestone ${i + 1}`} value={m.title} onChange={(e) => patchStep(m.id, { title: e.target.value })} placeholder={`Milestone ${i + 1}`}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addStep(); } }} autoFocus={!m.title && i === g.milestones.length - 1 && i >= initial.milestones.length} />
              <input type="date" aria-label={`Milestone ${i + 1} due date`} value={m.due ?? ""} onChange={(e) => patchStep(m.id, { due: e.target.value })} style={{ width: 150, flex: "none" }} />
              <button type="button" className="iconbtn" aria-label={`Remove milestone ${i + 1}`} onClick={() => setG({ ...g, milestones: g.milestones.filter((x) => x.id !== m.id) })}><Trash2 size={15} /></button>
            </div>
          ))}
          <div><button type="button" className="btn small" onClick={addStep}><Plus size={14} /> Add milestone</button></div>
        </div>
        <ArtPicker label="Cover picture" value={g.image} auto={goalArt({ title: g.title, stat: g.stat })} onChange={(image) => setG((x) => ({ ...x, image }))} />
        {error && <p style={{ color: "var(--bad)" }}>{error}</p>}
        <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn primary">Save goal</button></div>
      </form>
    </Modal>
  );
}

export const newItem = (date: DateKey, categoryId = "assignment"): CalItem => ({
  id: A.uid("c"), title: "", categoryId, date, time: "", endTime: "", notes: "", skippedDates: [], done: {},
});

export function ItemForm({ initial, occurrence, onClose }: { initial: CalItem; occurrence?: DateKey; onClose: () => void }) {
  const { state, run } = useStore();
  const [item, setItem] = useState(initial);
  const [repeats, setRepeats] = useState(!!initial.repeatUntil);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState(false);
  const exists = state.calendar.some((x) => x.id === item.id);
  const wasRepeating = !!initial.repeatUntil && itemDates(initial, initial.date, initial.repeatUntil).length > 1;

  if (confirm)
    return <Confirm title="Delete this item?" body={`“${initial.title}” will be removed from the calendar. XP you already earned from it stays.`} action="Delete" onClose={() => setConfirm(false)} onConfirm={() => { run((s) => A.deleteItem(s, item.id)); onClose(); }} />;

  return (
    <Modal title={exists ? "Edit calendar item" : "Add to calendar"} onClose={onClose}>
      <form className="form" onSubmit={(e) => {
        e.preventDefault();
        if (!item.title.trim()) return setError("Give it a name.");
        if (!item.date) return setError("Pick a date.");
        if (repeats && (!item.repeatUntil || item.repeatUntil <= item.date)) return setError("Choose a last date after the first one.");
        run((s) => A.saveItem(s, { ...item, repeatUntil: repeats ? item.repeatUntil : undefined }));
        onClose();
      }}>
        <Field label="Name"><input value={item.title} onChange={(e) => setItem({ ...item, title: e.target.value })} placeholder="Lab assignment 1" /></Field>
        <div className="field">
          Type (sets the colour)
          <div className="row">
            {state.categories.map((c) => (
              <button type="button" key={c.id} className="chip" aria-pressed={item.categoryId === c.id} onClick={() => setItem({ ...item, categoryId: c.id })} style={{ textDecoration: "none", opacity: 1, borderColor: item.categoryId === c.id ? c.color : undefined, boxShadow: item.categoryId === c.id ? `inset 0 0 0 1px ${c.color}` : undefined }}>
                <span className="dot" style={{ ["--c" as string]: c.color }} />{c.name}
              </button>
            ))}
          </div>
        </div>
        <div className="form-row">
          <Field label="Date"><input type="date" value={item.date} onChange={(e) => setItem({ ...item, date: e.target.value })} /></Field>
          <Field label="Starts"><input type="time" value={item.time} onChange={(e) => setItem({ ...item, time: e.target.value })} /></Field>
          <Field label="Ends"><input type="time" value={item.endTime} onChange={(e) => setItem({ ...item, endTime: e.target.value })} /></Field>
        </div>
        {state.courses.length > 0 && (
          <Field label="Course">
            <select value={item.courseId ?? ""} onChange={(e) => setItem({ ...item, courseId: e.target.value || undefined })}>
              <option value="">None</option>
              {state.courses.map((c) => <option key={c.id} value={c.id}>{[c.code, c.name].filter(Boolean).join(" ")}</option>)}
            </select>
          </Field>
        )}
        {exists && wasRepeating && <p className="small muted">Changes here apply to every week of this series.</p>}
        <label className="row"><input type="checkbox" checked={repeats} onChange={(e) => { setRepeats(e.target.checked); if (e.target.checked && !item.repeatUntil && item.date) setItem({ ...item, repeatUntil: addDays(item.date, 7 * 15) }); }} /> Repeats every week</label>
        {repeats && <Field label="Last date"><input type="date" value={item.repeatUntil ?? ""} onChange={(e) => setItem({ ...item, repeatUntil: e.target.value })} /></Field>}
        <Field label="Notes"><textarea value={item.notes} onChange={(e) => setItem({ ...item, notes: e.target.value })} placeholder="Room, link, what to submit" /></Field>
        {error && <p style={{ color: "var(--bad)" }}>{error}</p>}
        <div className="row between">
          <div className="row">
            {exists && <button type="button" className="btn danger" onClick={() => setConfirm(true)}>{wasRepeating ? "Delete series" : "Delete"}</button>}
            {exists && wasRepeating && occurrence && <button type="button" className="btn" onClick={() => { run((s) => A.deleteItem(s, item.id, occurrence)); onClose(); }}>Remove only {fmt(occurrence)}</button>}
          </div>
          <button className="btn primary">Save</button>
        </div>
      </form>
    </Modal>
  );
}
