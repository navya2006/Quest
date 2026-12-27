"use client";
import { Check, Play } from "lucide-react";
import { useState } from "react";
import Banner from "../../components/Banner";
import { Field } from "../../components/ui";
import WorkoutPlayer, { primeSound } from "../../components/WorkoutPlayer";
import { useStore } from "../../lib/store";
import { countLabel, finishWorkout, planFor, session, SESSIONS_PER_STEP, setStep, setWorkoutGoal, STEPS, thisWeek, undoWorkout } from "../../lib/workout";

export default function WorkoutPage() {
  const { state, today, run } = useStore();
  const w = state.workout;
  const done = w.log[today];
  const plan = planFor(done ? done.step : w.step);
  /** Kept here so closing the pop-up does not lose your place. */
  const [at, setAt] = useState(0);
  const [steps, setSteps] = useState(() => session(plan));
  const [playing, setPlaying] = useState(false);
  const goals = state.goals.filter((g) => g.metric && g.status === "active");
  const goal = goals.find((g) => g.id === w.goalId);
  const doubled = goal && state.rituals.some((r) => r.goalId === goal.id && !r.archivedOn);

  const start = () => {
    primeSound();
    if (at === 0) setSteps(session(plan));
    setPlaying(true);
  };
  const finish = (tough: boolean) => {
    run((s) => finishWorkout(s, tough, today));
    setPlaying(false);
    setAt(0);
  };

  return (
    <>
      <Banner page="workout" title="Workout" subtitle="Start small. Add a little every few sessions." />
      <div className="cols">
        <section className="panel">
          <div className="panel-head">
            <h2>{done ? "Done for today" : "Today"}</h2>
            <span className="small muted">Step {plan.step} of {STEPS}, about {plan.minutes} minutes</span>
          </div>
          {plan.moves.map((m) => (
            <div className="item" key={m.name}><span className="grow">{m.name}</span><b className="num">{countLabel(m)}</b></div>
          ))}
          <p className="small muted" style={{ margin: "10px 0 14px" }}>{plan.rounds} rounds, with a warm up, a brisk march and a cool down. No equipment.</p>
          {done ? (
            <div className="row between">
              <span className="row"><Check size={18} /> {w.step > done.step ? `You moved up to step ${w.step}.` : "Nicely done. Rest up."}</span>
              <button className="btn small" onClick={() => run((s) => undoWorkout(s, today))}>Undo</button>
            </div>
          ) : (
            <div className="row">
              <button className="btn primary" onClick={start}><Play size={15} /> {at > 0 ? "Resume" : "Start"}</button>
              <button className="btn" onClick={() => finish(false)}>I did it without the guide</button>
            </div>
          )}
        </section>

        <section className="panel">
          <h2 style={{ marginBottom: 10 }}>Your climb</h2>
          <div aria-label={`Step ${w.step} of ${STEPS}`} role="img" style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 110 }}>
            {Array.from({ length: STEPS }, (_, i) => {
              const p = planFor(i + 1);
              return <div key={i} title={`Step ${p.step}: ${p.minutes} minutes, ${p.moves[0].count} squats`} style={{ flex: 1, height: `${(p.minutes / 30) * 100}%`, borderRadius: 6, background: i < w.step ? "var(--grad)" : "var(--panel2)", outline: i + 1 === w.step ? "2px solid var(--ink)" : "none" }} />;
            })}
          </div>
          <div className="row between small muted"><span>10 min</span><span>30 min</span></div>
          <p style={{ margin: "12px 0" }}>
            {w.step < STEPS ? <><b>{Math.max(0, SESSIONS_PER_STEP - w.wins)}</b> more good session{SESSIONS_PER_STEP - w.wins === 1 ? "" : "s"} to step {w.step + 1}.</> : "You are at the top step."}
            {" "}<span className="muted">{thisWeek(state, today)} of 3 this week.</span>
          </p>
          <div className="row">
            <button className="btn small" disabled={w.step === 1 || at > 0} onClick={() => run((s) => setStep(s, w.step - 1))}>Make it easier</button>
            <button className="btn small" disabled={w.step === STEPS || at > 0} onClick={() => run((s) => setStep(s, w.step + 1))}>Make it harder</button>
          </div>
          {goals.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <Field label="Count each session towards">
                <select value={goal?.id ?? ""} onChange={(e) => run((s) => setWorkoutGoal(s, e.target.value || undefined))}>
                  <option value="">No goal</option>
                  {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
                </select>
              </Field>
              {goal && today < goal.startDate && <p className="small muted">This goal has not started yet, so sessions count from its start date.</p>}
              {doubled && <p className="small muted">A ritual also counts towards this goal, so one workout could count twice.</p>}
            </div>
          )}
          <p className="small muted" style={{ marginTop: 14 }}>Go three days a week with a rest day between. Stop if you feel sharp pain, chest pain or dizziness.</p>
        </section>
      </div>
      {playing && <WorkoutPlayer steps={steps} at={at} onMove={setAt} onFinish={finish} onClose={() => setPlaying(false)} />}
    </>
  );
}
