"use client";
import { Check, Play } from "lucide-react";
import { useState } from "react";
import Banner from "../../components/Banner";
import { Field } from "../../components/ui";
import Water from "../../components/Water";
import WorkoutPlayer, { primeSound } from "../../components/WorkoutPlayer";
import { useStore } from "../../lib/store";
import { STEP_MINUTES, WORKOUT_KINDS, type WorkoutKind } from "../../lib/types";
import { finishWorkout, KIND, levelOf, movementRitual, moveLabel, session, SESSIONS_PER_STEP, setStep, setWorkoutGoal, STEPS, thisWeek, TIMES, undoWorkout, usualMinutes } from "../../lib/workout";

export default function WorkoutPage() {
  const { state, today, run } = useStore();
  const [kind, setKind] = useState<WorkoutKind>(() => state.workout.sessions.at(-1)?.kind ?? "strength");
  const [time, setTime] = useState<number | null>(null);
  const level = levelOf(state, kind);
  const usual = usualMinutes(state, kind);
  const minutes = time ?? usual;
  const plan = session(kind, level.step, minutes);
  /** The session in progress is kept here, so closing the pop-up does not lose your place. */
  const [live, setLive] = useState<ReturnType<typeof session> | null>(null);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);

  const todays = state.workout.sessions.filter((x) => x.date === today);
  const ritual = movementRitual(state);
  const goalId = ritual ? ritual.goalId : state.workout.goalId;
  const goals = state.goals.filter((g) => g.status === "active" || g.id === goalId);
  const goal = goals.find((g) => g.id === goalId);
  const doubled = goal?.metric && state.rituals.some((r) => r.goalId === goal.id && r.id !== ritual?.id && !r.archivedOn);
  const busy = live !== null;

  const reset = () => { setLive(null); setAt(0); setPlaying(false); };
  const start = () => {
    primeSound();
    if (!live) setLive(plan);
    setPlaying(true);
  };
  const finish = (s: { kind: WorkoutKind; minutes: number }, tough: boolean) => {
    run((st) => finishWorkout(st, { kind: s.kind, minutes: s.minutes, tough }, today));
    reset();
  };

  return (
    <>
      <Banner page="workout" title="Workout" subtitle="Pick what you feel like and how long you have." />

      <div className="row" role="group" aria-label="Workout type" style={{ marginBottom: 14 }}>
        {WORKOUT_KINDS.map((k) => (
          <button key={k} type="button" className={`btn small ${k === kind ? "primary" : ""}`} aria-pressed={k === kind} disabled={busy && k !== kind} onClick={() => setKind(k)}>{KIND[k].name}</button>
        ))}
      </div>

      <div className="cols">
        <div style={{ display: "grid", gap: 18, alignContent: "start", minWidth: 0 }}>
          <section className="panel">
            <div className="panel-head">
              <h2>{KIND[kind].name}</h2>
              <span className="small muted">Step {level.step} of {STEPS}</span>
            </div>
            <div className="row" role="group" aria-label="Time you have" style={{ marginBottom: 12 }}>
              <span className="small muted">Time today</span>
              {[usual, ...TIMES.filter((t) => t !== usual)].map((t) => (
                <button key={t} type="button" className={`btn small ${t === minutes ? "primary" : ""}`} aria-pressed={t === minutes} disabled={busy && t !== minutes} onClick={() => setTime(t)}>{t === usual ? `Usual, ${t}` : t} min</button>
              ))}
            </div>
            {plan.moves.map((m) => (
              <div className="item" key={m.name}><span className="grow">{m.name}</span><b className="num">{moveLabel(plan, m)}</b></div>
            ))}
            <p className="small muted" style={{ margin: "10px 0 14px" }}>{plan.rounds} round{plan.rounds === 1 ? "" : "s"} with a warm up and cool down, about {Math.round(plan.seconds / 60)} minutes.</p>
            <div className="row">
              <button className="btn primary" onClick={start}><Play size={15} /> {busy ? "Resume" : "Start guide"}</button>
              <button className="btn" onClick={() => finish(plan, false)}>I did it without the guide</button>
              {busy && <button className="btn small" onClick={reset}>Start over</button>}
            </div>
            {todays.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <b className="small">Done today</b>
                {todays.map((x) => (
                  <div className="item done-session" key={x.id}>
                    <Check size={16} />
                    <span className="grow">{KIND[x.kind].name}, {x.minutes} min</span>
                    <button className="btn small" onClick={() => run((s) => undoWorkout(s, x.id, today))}>Undo</button>
                  </div>
                ))}
              </div>
            )}
          </section>
          <Water />
        </div>

        <section className="panel" style={{ alignSelf: "start" }}>
          <h2 style={{ marginBottom: 10 }}>Your {KIND[kind].name.toLowerCase()} climb</h2>
          <div aria-label={`Step ${level.step} of ${STEPS}`} role="img" style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 90 }}>
            {STEP_MINUTES.map((m, i) => (
              <div key={i} title={`Step ${i + 1}: usually ${m} minutes`} style={{ flex: 1, height: `${(m / 30) * 100}%`, borderRadius: 6, background: i < level.step ? "var(--grad)" : "var(--panel2)", outline: i + 1 === level.step ? "2px solid var(--ink)" : "none" }} />
            ))}
          </div>
          <p style={{ margin: "12px 0" }}>
            {level.step < STEPS ? <><b>{Math.max(0, SESSIONS_PER_STEP - level.wins)}</b> more good day{SESSIONS_PER_STEP - level.wins === 1 ? "" : "s"} to step {level.step + 1}.</> : "You are at the top step."}
            {" "}<span className="muted">You moved on {thisWeek(state, today)} day{thisWeek(state, today) === 1 ? "" : "s"} this week.</span>
          </p>
          <div className="row">
            <button className="btn small" disabled={level.step === 1 || busy} onClick={() => run((s) => setStep(s, kind, level.step - 1))}>Make it easier</button>
            <button className="btn small" disabled={level.step === STEPS || busy} onClick={() => run((s) => setStep(s, kind, level.step + 1))}>Make it harder</button>
          </div>
          <div style={{ marginTop: 16 }}>
            <Field label="Daily “Move today” ritual counts towards">
              <select value={goal?.id ?? ""} onChange={(e) => run((s) => setWorkoutGoal(s, e.target.value || undefined, today))}>
                <option value="">No goal</option>
                {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
              </select>
            </Field>
            <p className="small muted">{ritual?.archivedOn ? "You stopped this ritual, so it no longer ticks itself." : "Any workout ticks it once a day."}</p>
            {goal && !goal.metric && <p className="small muted">This goal does not count a number. Turn that on in the goal to see workouts add up.</p>}
            {goal?.metric && today < goal.startDate && <p className="small muted">This goal has not started yet, so days count from its start date.</p>}
            {doubled && <p className="small muted">Another ritual also counts towards this goal, so one workout could count twice.</p>}
          </div>
          <p className="small muted" style={{ marginTop: 14 }}>Take a rest day when you are sore. Stop if you feel sharp pain, chest pain or dizziness.</p>
        </section>
      </div>
      {playing && live && <WorkoutPlayer steps={live.steps} at={at} onMove={setAt} onFinish={(tough) => finish(live, tough)} onClose={() => setPlaying(false)} />}
    </>
  );
}
