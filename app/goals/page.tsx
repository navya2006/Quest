"use client";
import { Check, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import * as A from "../../lib/actions";
import { fmt } from "../../lib/date";
import { goalPace, metricValue, type Pace } from "../../lib/goals";
import { useStore } from "../../lib/store";
import type { Goal, Ritual } from "../../lib/types";
import { STAT_COLOR } from "../../components/common";
import { GoalForm, newGoal, newRitual, RitualForm } from "../../components/forms";
import { Bar, Confirm, Modal, Seg } from "../../components/ui";
import Banner from "../../components/Banner";
import { goalArt } from "../../lib/art";

const PACE_TEXT: Record<Pace, string> = {
  done: "Complete", paused: "Paused", upcoming: "Not started", overdue: "Past the finish date", behind: "Behind", "on track": "On track", ahead: "Ahead", unmeasured: "Nothing to measure yet",
};

function GoalCard({ g, open, setOpen, onEdit, onRitual }: { g: Goal; open: boolean; setOpen: (open: boolean) => void; onEdit: () => void; onRitual: (r: Ritual) => void }) {
  const { state, today, run } = useStore();
  const [amount, setAmount] = useState("");
  const [confirm, setConfirm] = useState<"delete" | "complete" | null>(null);
  const p = goalPace(state, g, today);
  const value = metricValue(state, g);
  const linked = state.rituals.filter((r) => r.goalId === g.id && !r.archivedOn);
  const bad = p.label === "behind" || p.label === "overdue";
  const bonus = A.earnsGoalBonus(state, g);

  const status = <span className={`pace ${bad ? "bad" : p.label === "ahead" || p.label === "done" ? "good" : ""}`}>{PACE_TEXT[p.label]}</span>;
  const facts = (
    <div className="small muted row">
      <span>{p.label === "upcoming" ? `starts ${fmt(g.startDate)}` : `due ${fmt(g.targetDate, { day: "numeric", month: "short", year: "numeric" })}`}</span>
      {g.metric && <span className="num">{value} of {g.metric.target} {g.metric.unit}</span>}
      {p.perWeek !== null && <span className="num">needs {p.perWeek} a week</span>}
    </div>
  );
  const bar = <Bar value={p.progress} marker={g.status === "active" ? p.expected : undefined} label={g.title} />;

  return (
    <>
      <button className="poster" aria-haspopup="dialog" aria-label={`Open ${g.title}`} onClick={() => setOpen(true)} style={{ ["--c" as string]: STAT_COLOR[g.stat] }}>
        <span className="poster-art"><img src={goalArt(g)} alt="" />{status}<b className="poster-pct num">{Math.round(p.progress * 100)}%</b></span>
        <span className="poster-body">
          <span className="poster-title">{g.title}</span>
          {facts}
          {bar}
        </span>
      </button>
      {open && (
        <Modal title={g.title} wide cover={goalArt(g)} onClose={() => setOpen(false)}>
        <div className="stack">
          <div className="row between">{status}<b className="display num" style={{ fontSize: 24 }}>{Math.round(p.progress * 100)}%</b></div>
          {facts}
          {bar}
          {g.why && <p className="muted">{g.why}</p>}
          {g.metric && g.status === "active" && today < g.startDate && (
            <p className="small" style={{ color: "var(--gold)" }}>Ritual ticks start counting on {fmt(g.startDate, { day: "numeric", month: "long", year: "numeric" })}. To count them from today, adjust the goal and change its start date.</p>
          )}
          {g.status === "active" && p.expected > 0 && p.expected < 1 && <p className="small muted">The mark on the bar is where an even pace would put you today ({Math.round(p.expected * 100)}%).{bad ? " If the plan no longer fits, adjust the goal: move the date or change the number." : ""}</p>}

          {g.metric && (
            <div>
              <h3>Log progress</h3>
              <form className="row" style={{ margin: "8px 0", flexWrap: "nowrap" }} onSubmit={(e) => { e.preventDefault(); const n = Number(amount); if (!n) return; run((s) => A.logProgress(s, g.id, n, today)); setAmount(""); }}>
                <input type="number" step="any" aria-label={`Amount of ${g.metric.unit || "progress"}`} placeholder={`How many ${g.metric.unit || ""}`} value={amount} onChange={(e) => setAmount(e.target.value)} />
                <button className="btn primary">Add</button>
              </form>
              {g.metric.entries.slice(-4).reverse().map((e) => (
                <div className="item" key={e.id}>
                  <span className="grow small num">{fmt(e.date)}: {e.amount > 0 ? "+" : ""}{e.amount} {g.metric!.unit}</span>
                  <button className="iconbtn" aria-label="Remove this entry" onClick={() => run((s) => A.removeProgress(s, g.id, e.id))}><Trash2 size={14} /></button>
                </div>
              ))}
            </div>
          )}

          {g.milestones.length > 0 && (
            <div>
              <h3>Milestones</h3>
              {g.milestones.map((m) => (
                <div className={`item ${m.doneOn ? "done" : ""}`} key={m.id}>
                  <button className={`tick small ${m.doneOn ? "on" : ""}`} aria-pressed={!!m.doneOn} aria-label={`${m.doneOn ? "Untick" : "Mark done"}: ${m.title}`} onClick={() => run((s) => A.toggleMilestone(s, g.id, m.id, today))}>{m.doneOn && <Check size={14} />}</button>
                  <span className="grow title">{m.title}</span>
                  <span className="small muted">{m.doneOn ? `done ${fmt(m.doneOn)}` : m.due ? `due ${fmt(m.due)}` : "+50 XP"}</span>
                </div>
              ))}
            </div>
          )}

          <div>
            <div className="row between"><h3>Rituals that feed this</h3><button className="btn small" onClick={() => onRitual(newRitual(today, { goalId: g.id, stat: g.stat }))}><Plus size={14} />Add ritual</button></div>
            {linked.map((r) => (
              <div className="item" key={r.id}><span className="grow title">{r.title}</span><button className="btn small" onClick={() => onRitual(r)}>Edit</button></div>
            ))}
            {!linked.length && <p className="small muted" style={{ marginTop: 6 }}>A daily or weekly ritual is how a year-long goal gets done.</p>}
          </div>

          <div className="row">
            <button className="btn" onClick={onEdit}>Adjust goal</button>
            {g.status === "done"
              ? <button className="btn" onClick={() => run((s) => A.setGoalStatus(s, g.id, "active", today))}>Reopen</button>
              : <>
                  <button className="btn" onClick={() => run((s) => A.setGoalStatus(s, g.id, g.status === "paused" ? "active" : "paused", today))}>{g.status === "paused" ? "Resume" : "Pause"}</button>
                  <button className="btn primary" onClick={() => setConfirm("complete")}>Mark complete</button>
                </>}
            <button className="btn danger" onClick={() => setConfirm("delete")}>Delete</button>
          </div>
        </div>
        </Modal>
      )}
      {confirm === "delete" && <Confirm title="Delete this goal?" body="The goal and its milestones are removed. Linked rituals stay, and so does the XP you earned." action="Delete goal" onClose={() => setConfirm(null)} onConfirm={() => run((s) => A.deleteGoal(s, g.id))} />}
      {confirm === "complete" && <Confirm title="Mark this goal complete?" body={bonus ? "Everything on it is finished, so this earns a 200 XP bonus." : "The 200 XP bonus is only paid when the target number and every milestone are finished. You can still close it without the bonus."} action="Mark complete" onClose={() => setConfirm(null)} onConfirm={() => run((s) => A.setGoalStatus(s, g.id, "done", today))} />}
    </>
  );
}

export default function GoalsPage() {
  const { state, today } = useStore();
  const [filter, setFilter] = useState<Goal["status"]>("active");
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<Goal | null>(null);
  const [ritual, setRitual] = useState<Ritual | null>(null);
  const shown = state.goals.filter((g) => g.status === filter).sort((a, b) => a.targetDate.localeCompare(b.targetDate));
  const count = (s: Goal["status"]) => state.goals.filter((g) => g.status === s).length;

  return (
    <>
      <Banner page="goals" title="2027 goals" subtitle="Give each goal a finish date and something to count or tick. You can change any of it as the year changes.">
        <button className="btn primary" onClick={() => setEditing(newGoal(today))}><Plus size={16} />New goal</button>
      </Banner>
      <div style={{ marginBottom: 14 }}>
        <Seg label="Goal status" value={filter} onChange={setFilter} options={[["active", `Active ${count("active")}`], ["paused", `Paused ${count("paused")}`], ["done", `Complete ${count("done")}`]]} />
      </div>
      <div className="cards">
        {shown.map((g) => <GoalCard key={g.id} g={g} open={open === g.id} setOpen={(o) => setOpen(o ? g.id : null)} onEdit={() => setEditing(g)} onRitual={setRitual} />)}
      </div>
      <div>
        {!shown.length && (
          <div className="empty">
            {filter === "active" ? "No active goals. Name one thing you want to be true by the end of 2027." : filter === "paused" ? "Nothing paused." : "Nothing completed yet."}
            {filter === "active" && <button className="btn primary" onClick={() => setEditing(newGoal(today))}>Create a goal</button>}
          </div>
        )}
      </div>
      {editing && <GoalForm initial={editing} onClose={() => { setOpen(editing.id); setEditing(null); }} />}
      {ritual && <RitualForm initial={ritual} onClose={() => setRitual(null)} />}
    </>
  );
}
