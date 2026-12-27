/** A home routine, no equipment, that grows from 10 minutes to 30 as sessions are completed. */
import { addExercise, logProgress, removeExercise, removeProgress, uid } from "./actions";
import { addDays, weekStart } from "./date";
import type { DateKey, State } from "./types";

export const SESSIONS_PER_STEP = 3;

interface Move { name: string; how: string; count: number; unit: "reps" | "each leg" | "each side" | "seconds" }
export interface Plan { step: number; minutes: number; rounds: number; rest: number; warm: number; cool: number; moves: Move[] }
export interface PlayStep { title: string; count: string; how: string; seconds?: number; /** timed, but waits for you to get into position */ wait?: boolean }

/* One column per step. 0 means the move has not been introduced yet. */
const MINUTES = [10, 12, 14, 16, 18, 20, 22, 25, 27, 30];
const ROUNDS = [2, 2, 2, 2, 2, 2, 2, 3, 3, 3];
const REST = [20, 20, 20, 25, 30, 30, 30, 20, 20, 25];
const WARM = [120, 150, 150, 120, 120, 150, 180, 120, 150, 150];
const COOL = [60, 90, 90, 90, 90, 90, 120, 90, 90, 90];
const SQUATS = [3, 6, 8, 10, 12, 14, 15, 16, 18, 20];
const PUSH = [3, 5, 8, 5, 6, 8, 6, 8, 10, 12];
const BRIDGE = [6, 8, 10, 10, 12, 12, 14, 15, 16, 18];
const LUNGE = [0, 0, 3, 4, 5, 6, 6, 8, 8, 10];
const DEADBUG = [3, 4, 5, 6, 6, 8, 8, 8, 10, 10];
const PLANK = [0, 0, 0, 10, 15, 20, 20, 25, 30, 30];

export const STEPS = MINUTES.length;

export function planFor(step: number): Plan {
  const i = Math.max(1, Math.min(STEPS, step)) - 1;
  const push = i < 3
    ? { name: "Wall push-ups", how: "Hands on a wall, body straight. Bring your chest towards it and push back." }
    : i < 6
      ? { name: "Table push-ups", how: "Hands on a sturdy table or bed frame, body straight." }
      : { name: "Knee push-ups", how: "Knees down, a straight line from knees to head." };
  const moves: Move[] = [
    { name: "Squats", how: "Feet shoulder width apart. Sit back, chest up, stand. A chair behind you helps.", count: SQUATS[i], unit: "reps" },
    { ...push, count: PUSH[i], unit: "reps" },
    { name: "Glute bridges", how: "On your back, knees bent. Lift your hips, squeeze, lower slowly.", count: BRIDGE[i], unit: "reps" },
    { name: "Reverse lunges", how: "Step back, bend both knees, stand up. Hold a wall if you wobble.", count: LUNGE[i], unit: "each leg" },
    { name: "Dead bug", how: "On your back, lower the opposite arm and leg while your lower back stays down.", count: DEADBUG[i], unit: "each side" },
    { name: "Plank", how: "Elbows under shoulders, body straight. Knees down is fine.", count: PLANK[i], unit: "seconds" },
  ];
  return { step: i + 1, minutes: MINUTES[i], rounds: ROUNDS[i], rest: REST[i], warm: WARM[i], cool: COOL[i], moves: moves.filter((m) => m.count > 0) };
}

/** Rough time for one set: three seconds a rep, plus ten to get into position. */
const setSeconds = (m: Move) => (m.unit === "seconds" ? m.count : m.count * 3 * (m.unit === "reps" ? 1 : 2)) + 10;

export const countLabel = (m: Move) => (m.unit === "seconds" ? `${m.count} sec` : m.unit === "reps" ? `${m.count} reps` : `${m.count} ${m.unit}`);

/** The whole session in order. The march at the end fills whatever is left of the session length. */
export function session(plan: Plan): PlayStep[] {
  const circuit = plan.moves.reduce((a, m) => a + setSeconds(m) + plan.rest, 0) * plan.rounds;
  const march = Math.max(60, plan.minutes * 60 - plan.warm - plan.cool - circuit);
  const out: PlayStep[] = [{ title: "Warm up", count: "", how: "March on the spot, circle your arms and hips, loosen your ankles.", seconds: plan.warm }];
  for (let r = 1; r <= plan.rounds; r++) {
    for (const m of plan.moves) {
      out.push({ title: m.name, count: `${countLabel(m)}, round ${r} of ${plan.rounds}`, how: m.how, ...(m.unit === "seconds" ? { seconds: m.count, wait: true } : {}) });
      out.push({ title: "Rest", count: "", how: "Breathe. Have some water if you like.", seconds: plan.rest });
    }
  }
  out.push({ title: "Brisk march", count: "", how: "March on the spot or walk fast. You should still be able to talk.", seconds: march });
  out.push({ title: "Cool down", count: "", how: "Walk slowly, then stretch your thighs, chest and hips.", seconds: plan.cool });
  return out;
}

export const thisWeek = (s: State, today: DateKey) =>
  Array.from({ length: 7 }, (_, i) => addDays(weekStart(today), i)).filter((d) => s.workout.log[d]).length;

/**
 * Records today's session once: in the movement log, towards a chosen goal, and towards the next step.
 * A session marked tough is recorded but does not push you up.
 */
export const finishWorkout = (s: State, tough: boolean, today: DateKey): State => {
  const w = s.workout;
  if (w.log[today]) return s;
  const plan = planFor(w.step);
  const exerciseId = uid("e");
  let next = addExercise(s, { id: exerciseId, date: today, activity: `Workout, step ${plan.step}`, minutes: plan.minutes, intensity: tough ? "Intense" : "Moderate" }, today);

  const goal = next.goals.find((g) => g.id === w.goalId && g.status === "active" && g.metric);
  // A goal that has not started yet does not count early sessions.
  if (goal && today >= goal.startDate) next = logProgress(next, goal.id, 1, today);
  const goalEntry = goal && today >= goal.startDate ? next.goals.find((g) => g.id === goal.id)?.metric?.entries.at(-1)?.id : undefined;

  let { step, wins } = w;
  if (!tough) wins += 1;
  if (wins >= SESSIONS_PER_STEP && step < STEPS) { step += 1; wins = 0; }
  wins = Math.min(wins, SESSIONS_PER_STEP);

  const record = { step: plan.step, wins: w.wins, exerciseId, goalId: goalEntry ? goal!.id : undefined, goalEntry };
  return { ...next, workout: { ...w, step, wins, log: { ...w.log, [today]: record } } };
};

export const undoWorkout = (s: State, today: DateKey): State => {
  const record = s.workout.log[today];
  if (!record) return s;
  let next = removeExercise(s, record.exerciseId);
  if (record.goalId && record.goalEntry) next = removeProgress(next, record.goalId, record.goalEntry);
  const log = { ...next.workout.log };
  delete log[today];
  return { ...next, workout: { ...next.workout, step: record.step, wins: record.wins, log } };
};

export const setStep = (s: State, step: number): State => ({ ...s, workout: { ...s.workout, step: Math.max(1, Math.min(STEPS, step)), wins: 0 } });
export const setWorkoutGoal = (s: State, goalId?: string): State => ({ ...s, workout: { ...s.workout, goalId } });
