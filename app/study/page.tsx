"use client";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import * as A from "../../lib/actions";
import { courseArt } from "../../lib/art";
import { itemDates } from "../../lib/calendar";
import { fmt } from "../../lib/date";
import { neededFor, standing } from "../../lib/grades";
import { useStore } from "../../lib/store";
import type { CalItem, Component, Course } from "../../lib/types";
import Banner from "../../components/Banner";
import { ItemForm, newItem } from "../../components/forms";
import { ArtPicker, Confirm, Field, Modal, Seg } from "../../components/ui";

const DEADLINES = ["assignment", "exam", "hackathon"];

function CourseForm({ initial, index, onSaved, onClose }: { initial: Course; index: number; onSaved: (id: string) => void; onClose: () => void }) {
  const { run } = useStore();
  const [c, setC] = useState(initial);
  const [error, setError] = useState("");
  return (
    <Modal title="Course" onClose={onClose}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); if (!c.code.trim() && !c.name.trim()) return setError("Enter a course code or name."); run((s) => A.saveCourse(s, c)); onSaved(c.id); onClose(); }}>
        <div className="form-row">
          <Field label="Code"><input value={c.code} onChange={(e) => setC({ ...c, code: e.target.value })} placeholder="CSD311" /></Field>
          <Field label="Name"><input value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} placeholder="Artificial Intelligence" /></Field>
        </div>
        <ArtPicker label="Cover picture" value={c.image} auto={courseArt({}, index)} onChange={(image) => setC((x) => ({ ...x, image }))} />
        {error && <p style={{ color: "var(--bad)" }}>{error}</p>}
        <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn primary">Save course</button></div>
      </form>
    </Modal>
  );
}

const number = (v: string, fallback: number | null) => (v === "" ? fallback : Math.max(0, Number(v)));

function Marks({ course }: { course: Course }) {
  const { run } = useStore();
  const [target, setTarget] = useState("80");
  const s = standing(course.components);
  const need = neededFor(Number(target) || 0, course.components);
  const save = (components: Component[]) => run((st) => A.saveCourse(st, { ...course, components }));
  const patch = (id: string, p: Partial<Component>) => save(course.components.map((c) => (c.id === id ? { ...c, ...p } : c)));

  return (
    <div className="stack">
      {s.average !== null && (
        <div className="score">
          <b className="display num">{(s.weighted ? s.secured : s.average).toFixed(1)}{s.weighted ? "" : "%"}</b>
          <span>
            {s.weighted
              ? <>of 100 secured, averaging <b className="num">{s.average.toFixed(1)}%</b> on the {s.gradedWeight}% graded so far.</>
              : <>plain average of your scores. Add weights to see your real standing.</>}
          </span>
        </div>
      )}
      {course.components.length > 0 ? (
        <table className="grades">
          <thead><tr><th>Assessment</th><th>Weight %</th><th>Score</th><th>Out of</th><th /></tr></thead>
          <tbody>
            {course.components.map((c) => (
              <tr key={c.id}>
                <td data-label="Assessment"><input aria-label="Assessment name" value={c.name} onChange={(e) => patch(c.id, { name: e.target.value })} placeholder="Midsem" /></td>
                <td data-label="Weight %"><input aria-label={`${c.name} weight`} type="number" min={0} max={100} step="any" value={c.weight || ""} onChange={(e) => patch(c.id, { weight: number(e.target.value, 0)! })} /></td>
                <td data-label="Score"><input aria-label={`${c.name} score`} type="number" min={0} step="any" value={c.score ?? ""} onChange={(e) => patch(c.id, { score: number(e.target.value, null) })} placeholder="not yet" /></td>
                <td data-label="Out of"><input aria-label={`${c.name} out of`} type="number" min={0} step="any" value={c.total || ""} onChange={(e) => patch(c.id, { total: number(e.target.value, 0)! })} /></td>
                <td><button className="iconbtn" aria-label={`Remove ${c.name || "assessment"}`} onClick={() => save(course.components.filter((x) => x.id !== c.id))}><Trash2 size={14} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <div className="empty">No marks yet. Add each assessment with its weight, then fill in scores as they come.</div>}
      <div><button className="btn primary" onClick={() => save([...course.components, { id: A.uid("cp"), name: "", weight: 0, score: null, total: 100 }])}><Plus size={15} />Add assessment</button></div>
      {s.totalWeight > 0 && s.totalWeight !== 100 && <p className="small" style={{ color: "var(--gold)" }}>Weights add up to {s.totalWeight}%, not 100%.</p>}
      {s.weighted && s.totalWeight <= 100 && need !== null && (
        <div className="row small">
          To finish on
          <input aria-label="Target percentage" type="number" min={0} max={100} value={target} onChange={(e) => setTarget(e.target.value)} style={{ width: 76 }} />
          % {need <= 0 ? <b style={{ color: "var(--good)" }}>you are already there.</b> : need > 100 ? <b style={{ color: "var(--bad)" }}>you would need {need.toFixed(0)}% on the rest, which is out of reach.</b> : <span>you need <b>{need.toFixed(1)}%</b> on the rest.</span>}
        </div>
      )}
    </div>
  );
}

/** A calendar item with the date that matters now: the next one still open, else the last one finished. */
const withDue = (item: CalItem) => {
  const dates = item.repeatUntil ? itemDates(item, item.date, item.repeatUntil) : [item.date];
  const pending = dates.find((d) => !item.done[d]);
  const last = Object.keys(item.done).sort().pop();
  return { item, date: pending ?? last ?? item.date, finished: !pending };
};
type Row = ReturnType<typeof withDue>;

function columnsOf(rows: Row[]) {
  return [
    { name: "To do", empty: "Nothing waiting.", list: rows.filter((r) => !r.finished && !r.item.inProgress).sort((a, b) => a.date.localeCompare(b.date)) },
    { name: "In progress", empty: "Nothing started.", list: rows.filter((r) => !r.finished && r.item.inProgress).sort((a, b) => a.date.localeCompare(b.date)) },
    { name: "Done", empty: "Finished work lands here.", list: rows.filter((r) => r.finished).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8) },
  ];
}

function Board({ rows, showCourse }: { rows: Row[]; showCourse?: boolean }) {
  const { state, today, run } = useStore();
  const [editing, setEditing] = useState<CalItem | null>(null);
  return (
    <div className="board">
      {columnsOf(rows).map((col) => (
        <div key={col.name}>
          <h3>{col.name} <span className="muted small">{col.list.length}</span></h3>
          {col.list.map(({ item, date, finished }) => {
            const cat = state.categories.find((c) => c.id === item.categoryId)!;
            const course = showCourse ? state.courses.find((c) => c.id === item.courseId) : undefined;
            const late = !finished && date < today;
            return (
              <div className="ticket" key={item.id} style={{ ["--c" as string]: cat.color }}>
                <b>{item.title}</b>
                <span className="small muted">{[course?.code, cat.name].filter(Boolean).join(", ")}, <span style={{ color: late ? "var(--bad)" : undefined }}>{late ? "was due" : "due"} {fmt(date)}</span></span>
                <div className="row">
                  {finished
                    ? <button className="btn small" onClick={() => run((s) => A.toggleItemDone(s, item.id, date, today))}>Reopen</button>
                    : <>
                        <button className="btn small" onClick={() => run((s) => A.setInProgress(s, item.id, !item.inProgress))}>{item.inProgress ? "Move back" : "Start"}</button>
                        <button className="btn small" disabled={!A.canTick(item, date, today)} title={A.canTick(item, date, today) ? undefined : "You can tick this on the day"} onClick={() => run((s) => A.toggleItemDone(s, item.id, date, today))}>Done (+{cat.xp} XP)</button>
                      </>}
                  <button className="btn small" onClick={() => setEditing(item)}>Edit</button>
                </div>
              </div>
            );
          })}
          {!col.list.length && <p className="small muted">{col.empty}</p>}
        </div>
      ))}
      {editing && <ItemForm initial={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

/* Everything tagged with the course, apart from its weekly class slots. */
const rowsFor = (calendar: CalItem[], courseId: string) => calendar.filter((i) => i.courseId === courseId && i.categoryId !== "class").map(withDue);

function CourseModal({ course, index, onClose }: { course: Course; index: number; onClose: () => void }) {
  const { state, today, run } = useStore();
  const [tab, setTab] = useState<"work" | "marks">("work");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const rows = rowsFor(state.calendar, course.id);
  const open = rows.filter((r) => !r.finished).length;

  return (
    <Modal title={[course.code, course.name].filter(Boolean).join(" ")} wide cover={courseArt(course, index)} onClose={onClose}>
      <div className="stack">
        <div className="row between">
          <Seg label="Course section" value={tab} onChange={setTab} options={[["work", `Assignments ${open}`], ["marks", `Marks ${course.components.length}`]]} />
          <div className="row">
            <button className="btn small" onClick={() => setEditing(true)}><Pencil size={13} />Edit course</button>
            <button className="btn small danger" onClick={() => setConfirm(true)}>Delete</button>
          </div>
        </div>
        {tab === "work" ? (
          <>
            <div><button className="btn primary" onClick={() => setAdding(true)}><Plus size={15} />Add assignment</button></div>
            {rows.length ? <Board rows={rows} /> : <div className="empty">Nothing for this course yet. Assignments and exams you add here also show on the calendar.</div>}
          </>
        ) : <Marks course={course} />}
      </div>
      {adding && <ItemForm initial={{ ...newItem(today), courseId: course.id }} onClose={() => setAdding(false)} />}
      {editing && <CourseForm initial={course} index={index} onSaved={() => {}} onClose={() => setEditing(false)} />}
      {confirm && <Confirm title="Delete this course?" body="Its marks are removed. Calendar items for it stay, without the course tag." action="Delete course" onClose={() => setConfirm(false)} onConfirm={() => { onClose(); run((st) => A.deleteCourse(st, course.id)); }} />}
    </Modal>
  );
}

export default function StudyPage() {
  const { state, today } = useStore();
  const [view, setView] = useState<"courses" | "all">("courses");
  const [open, setOpen] = useState<string | null>(null);
  const [creating, setCreating] = useState<Course | null>(null);
  const [adding, setAdding] = useState(false);
  const index = state.courses.findIndex((c) => c.id === open);
  const all = state.calendar.filter((i) => DEADLINES.includes(i.categoryId)).map(withDue);
  const blank = (): Course => ({ id: A.uid("course"), code: "", name: "", components: [] });

  return (
    <>
      <Banner page="study" title="Study" subtitle="Open a course to see its assignments and marks.">
        <button className="btn primary" onClick={() => setCreating(blank())}><Plus size={16} />Add course</button>
      </Banner>
      <div className="row between" style={{ marginBottom: 16 }}>
        <Seg label="Study view" value={view} onChange={setView} options={[["courses", `Courses ${state.courses.length}`], ["all", `All deadlines ${all.filter((r) => !r.finished).length}`]]} />
        {view === "all" && <button className="btn" onClick={() => setAdding(true)}><Plus size={15} />Add deadline</button>}
      </div>
      {view === "courses" ? (
        state.courses.length > 0 ? (
          <div className="cards">
            {state.courses.map((c, i) => {
              const s = standing(c.components);
              const due = rowsFor(state.calendar, c.id).filter((r) => !r.finished).sort((a, b) => a.date.localeCompare(b.date));
              return (
                <button className="poster" key={c.id} aria-haspopup="dialog" onClick={() => setOpen(c.id)}>
                  <span className="poster-art">
                    <img src={courseArt(c, i)} alt="" />
                    {s.average !== null && <b className="poster-pct num">{s.average.toFixed(0)}%</b>}
                  </span>
                  <span className="poster-body">
                    <span className="poster-title">{c.code || c.name}</span>
                    {c.code && c.name && <span className="small muted">{c.name}</span>}
                    <span className="small" style={{ color: due[0] && due[0].date < today ? "var(--bad)" : "var(--muted)" }}>
                      {due.length ? `${due.length} to do, ${due[0].date < today ? "overdue since" : "next"} ${fmt(due[0].date)}` : "Nothing due"}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : <div className="empty">No courses yet. Add this semester's to keep each one's assignments and marks together.</div>
      ) : (
        all.length ? <Board rows={all} showCourse /> : <div className="empty">No assignments, exams or hackathons yet.</div>
      )}
      {index >= 0 && <CourseModal key={open} course={state.courses[index]} index={index} onClose={() => setOpen(null)} />}
      {creating && <CourseForm initial={creating} index={state.courses.length} onSaved={(id) => { setView("courses"); setOpen(id); }} onClose={() => setCreating(null)} />}
      {adding && <ItemForm initial={newItem(today)} onClose={() => setAdding(false)} />}
    </>
  );
}
