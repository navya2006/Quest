/** Home workouts, no equipment. Each type climbs ten steps of its own; a session is cut to the time you have. */
import { addExercise, removeExercise, removeProgress, saveRitual, setRitualCount, uid } from "./actions";
import { addDays, weekStart } from "./date";
import { STEP_MINUTES, type DateKey, type Ritual, type State, type WorkoutKind, type WorkoutSession } from "./types";

export const SESSIONS_PER_STEP = 3;
export const STEPS = STEP_MINUTES.length;
export const TIMES = [10, 15, 20, 30, 45];

interface Move { name: string; how: string; count: number; unit: "reps" | "each leg" | "each side" | "seconds" }
export interface PlayStep { title: string; count: string; how: string; seconds?: number; /** timed, but waits for you to get into position */ wait?: boolean }
export interface Session { kind: WorkoutKind; step: number; minutes: number; rounds: number; rest: number; moves: Move[]; steps: PlayStep[]; seconds: number }

/** name, how to do it, first step it appears on, last step, done once on each side */
type Timed = [name: string, how: string, from?: number, until?: number, sides?: boolean];

const DANCE: Timed[] = [
  ["Step touch", "Step side to side and swing your arms. Put on a song you like."],
  ["Hip circles", "Hands on hips, draw big slow circles, then switch direction."],
  ["Grapevine", "Step to the side, cross behind, step again, tap. Then come back."],
  ["Arm waves", "Bounce lightly and let a wave travel from one hand to the other."],
  ["Box step", "Step forward, across, back and home, drawing a square."],
  ["V step", "Step wide and forward with each foot, then back together.", 3],
  ["Kick and clap", "Kick one leg forward at a time and clap in front of you.", 5],
  ["Quarter turns", "Small hop into a quarter turn, then back. Step it if you prefer.", 7],
  ["Your own combo", "Chain your three favourite moves together.", 9],
];
const AEROBICS: Timed[] = [
  ["March on the spot", "Lift your feet and pump your arms."],
  ["Step touch and reach", "Step side to side, reaching both arms up."],
  ["Knee lifts", "Bring one knee up at a time to meet your hands."],
  ["Heel digs", "Tap alternate heels in front and curl your arms."],
  ["Step jacks", "Step one foot out as your arms go up, then swap.", 3, 6],
  ["Jumping jacks", "Jump feet wide as your arms go up. Land softly.", 7],
  ["Skater steps", "Step wide from side to side, one foot sweeping behind.", 5],
  ["High knees", "Jog with your knees coming up to hip height.", 8],
];
const YOGA: Timed[] = [
  ["Mountain breathing", "Stand tall. Breathe in as your arms rise, out as they fall."],
  ["Cat and cow", "On hands and knees, round your back, then let it dip."],
  ["Downward dog", "Hands and feet down, hips high. Bend your knees if you need to.", 2],
  ["Low lunge", "Back knee down, hips sinking forward, chest lifted.", 1, 10, true],
  ["Warrior two", "Wide stance, front knee bent, arms stretched out both ways.", 3, 10, true],
  ["Tree pose", "Balance on one leg, other foot on your calf or ankle.", 5, 10, true],
  ["Chair pose", "Sit back as if into a chair, arms forward or up.", 7],
  ["Boat pose", "Sit, lean back a little and lift your feet. Bend your knees.", 9],
  ["Cobra", "Lie on your front and lift your chest gently with your hands."],
  ["Child's pose", "Sit back on your heels and stretch your arms forward."],
  ["Seated forward fold", "Legs out, fold forward from the hips. No forcing."],
];
const HIIT: Timed[] = [
  ["Step jacks", "Step one foot out as your arms go up, then swap.", 1, 4],
  ["Jumping jacks", "Jump feet wide as your arms go up. Land softly.", 5],
  ["Fast squats", "Sit back and stand up at a steady, quick pace."],
  ["Table climbers", "Hands on a sturdy table, drive your knees in one at a time.", 1, 4],
  ["Mountain climbers", "In a push-up position, drive your knees in one at a time.", 5],
  ["High knees", "March or jog with your knees high."],
  ["Skater steps", "Step or hop wide from side to side.", 3],
  ["Step-back burpees", "Squat, hands down, step back to a plank, step in, stand.", 5],
  ["Squat jumps", "Squat, then a small jump. Land softly.", 8],
];
const CORE: Timed[] = [
  ["Dead bug", "On your back, lower the opposite arm and leg while your lower back stays down."],
  ["Glute bridge", "On your back, knees bent. Lift your hips, squeeze, lower slowly."],
  ["Bird dog", "On hands and knees, reach the opposite arm and leg out, then swap."],
  ["Knee plank", "Elbows under shoulders, knees down, a straight line from knees to head.", 1, 4],
  ["Plank", "Elbows under shoulders, body straight from head to heels.", 5],
  ["Heel taps", "On your back, knees bent, reach for one heel and then the other.", 3],
  ["Side plank", "On one forearm, lift your hips. Knees down is fine.", 4, 10, true],
  ["Leg raises", "On your back, lower your legs slowly. Bend them if your back lifts.", 6],
  ["Bicycle crunches", "Elbow towards the opposite knee, slowly.", 8],
];

/* One column per step. */
const WORK = [20, 25, 25, 30, 30, 35, 35, 40, 40, 45];
const EASE = [20, 20, 20, 15, 15, 15, 15, 10, 10, 10];
const HARD = [20, 20, 25, 25, 30, 30, 35, 35, 40, 40];
const HARD_REST = [40, 35, 35, 30, 30, 25, 25, 25, 20, 20];
const HOLD = [20, 25, 25, 30, 30, 35, 40, 45, 50, 60];
/* Strength counts reps; 0 means the move has not been introduced yet. */
const SQUATS = [3, 6, 8, 10, 12, 14, 15, 16, 18, 20];
const PUSH = [3, 5, 8, 5, 6, 8, 6, 8, 10, 12];
const BRIDGE = [6, 8, 10, 10, 12, 12, 14, 15, 16, 18];
const LUNGE = [0, 0, 3, 4, 5, 6, 6, 8, 8, 10];
const DEADBUG = [3, 4, 5, 6, 6, 8, 8, 8, 10, 10];
const PLANK = [0, 0, 0, 10, 15, 20, 20, 25, 30, 30];
const STRENGTH_REST = [20, 20, 20, 25, 30, 30, 30, 20, 20, 25];

function strength(i: number): Move[] {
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
  return moves.filter((m) => m.count > 0);
}

const timed = (list: Timed[], step: number, seconds: number): Move[] =>
  list.filter(([, , from = 1, until = 10]) => step >= from && step <= until)
    .map(([name, how, , , sides]) => ({ name, how, count: seconds, unit: sides ? "each side" : "seconds" }));

interface Kind { name: string; rounds: number; rest: (i: number) => number; moves: (i: number) => Move[]; finish: [string, string]; /** counts reps rather than seconds */ reps?: boolean }

export const KIND: Record<WorkoutKind, Kind> = {
  strength: { name: "Strength", rounds: 5, reps: true, rest: (i) => STRENGTH_REST[i], moves: strength, finish: ["Brisk march", "March on the spot or walk fast. You should still be able to talk."] },
  dance: { name: "Dance", rounds: 8, rest: (i) => EASE[i], moves: (i) => timed(DANCE, i + 1, WORK[i]), finish: ["Free dance", "Music up. Move any way you like."] },
  aerobics: { name: "Aerobics", rounds: 8, rest: (i) => EASE[i], moves: (i) => timed(AEROBICS, i + 1, WORK[i]), finish: ["Brisk march", "March on the spot or walk fast."] },
  yoga: { name: "Yoga", rounds: 8, rest: () => 10, moves: (i) => timed(YOGA, i + 1, HOLD[i]), finish: ["Lie still", "Lie on your back, close your eyes and breathe slowly."] },
  hiit: { name: "HIIT", rounds: 5, rest: (i) => HARD_REST[i], moves: (i) => timed(HIIT, i + 1, HARD[i]), finish: ["Easy walk", "Walk about and let your breathing settle."] },
  core: { name: "Core", rounds: 5, rest: (i) => EASE[i], moves: (i) => timed(CORE, i + 1, WORK[i]), finish: ["Easy walk", "Walk about and shake out your arms and legs."] },
};

/** Rough time for one set. Reps take three seconds each plus ten to get into position. */
const setSeconds = (m: Move, reps?: boolean) => {
  if (m.unit === "seconds") return m.count + (reps ? 10 : 0);
  if (!reps) return m.count * 2;
  return m.count * 3 * (m.unit === "reps" ? 1 : 2) + 10;
};

export const countLabel = (m: Move) => (m.unit === "seconds" ? `${m.count} sec` : m.unit === "reps" ? `${m.count} reps` : `${m.count} ${m.unit}`);
const timedLabel = (m: Move) => (m.unit === "each side" ? `${m.count} sec each side` : countLabel(m));

const five = (n: number, lo: number, hi: number) => Math.round(Math.min(hi, Math.max(lo, n)) / 5) * 5;

/**
 * The whole session for a type, step and number of minutes. The step sets how hard each set is;
 * the minutes set how many rounds there are, and a finisher takes up any time left over.
 */
export function session(kind: WorkoutKind, step: number, minutes: number): Session {
  const i = Math.max(1, Math.min(STEPS, step)) - 1;
  const k = KIND[kind];
  const rest = k.rest(i);
  const total = minutes * 60;
  const warm = five(total * 0.15, 60, 360);
  let cool = five(total * 0.1, 60, 300);
  const budget = total - warm - cool;

  const moves = [...k.moves(i)];
  const roundSeconds = () => moves.reduce((a, m) => a + setSeconds(m, k.reps) + rest, 0);
  while (moves.length > 3 && roundSeconds() > budget) moves.pop();
  const rounds = Math.max(1, Math.min(k.rounds, Math.floor(budget / roundSeconds())));
  let left = budget - rounds * roundSeconds();
  if (left < 45) { cool = Math.max(30, cool + left); left = 0; }

  const steps: PlayStep[] = [{ title: "Warm up", count: "", how: "March on the spot, circle your arms and hips, loosen your ankles.", seconds: warm }];
  for (let r = 1; r <= rounds; r++) {
    for (const m of moves) {
      const count = `round ${r} of ${rounds}`;
      if (k.reps) steps.push({ title: m.name, count: `${countLabel(m)}, ${count}`, how: m.how, ...(m.unit === "seconds" ? { seconds: m.count, wait: true } : {}) });
      else for (const side of m.unit === "each side" ? ["left", "right"] : [""]) steps.push({ title: side ? `${m.name}, ${side} side` : m.name, count, how: m.how, seconds: m.count });
      steps.push({ title: kind === "yoga" ? "Change slowly" : "Rest", count: "", how: "Breathe. Have some water if you like.", seconds: rest });
    }
  }
  if (left) steps.push({ title: k.finish[0], count: "", how: k.finish[1], seconds: left });
  steps.push({ title: "Cool down", count: "", how: "Walk slowly, then stretch your thighs, chest and hips.", seconds: cool });

  const seconds = warm + cool + left + rounds * roundSeconds();
  return { kind, step: i + 1, minutes, rounds, rest, moves: moves.map((m) => (k.reps ? m : { ...m })), steps, seconds };
}

export const moveLabel = (s: Session, m: Move) => (KIND[s.kind].reps ? countLabel(m) : timedLabel(m));

export const levelOf = (s: State, kind: WorkoutKind) => s.workout.levels[kind] ?? { step: 1, wins: 0 };
export const usualMinutes = (s: State, kind: WorkoutKind) => STEP_MINUTES[levelOf(s, kind).step - 1];

export const thisWeek = (s: State, today: DateKey) => {
  const week = new Set(Array.from({ length: 7 }, (_, i) => addDays(weekStart(today), i)));
  return new Set(s.workout.sessions.filter((x) => week.has(x.date)).map((x) => x.date)).size;
};

/** The daily "Move today" ritual, made the first time it is needed. */
export const movementRitual = (s: State) => s.rituals.find((r) => r.id === s.workout.ritualId);

const ensureRitual = (s: State, today: DateKey): State => {
  if (movementRitual(s)) return s;
  const r: Ritual = { id: uid("r"), title: "Move today", slot: "anytime", days: [0, 1, 2, 3, 4, 5, 6], difficulty: "easy", stat: "Vitality", target: 1, unit: "", createdOn: today, goalId: s.workout.goalId };
  return { ...saveRitual(s, r, today), workout: { ...s.workout, ritualId: r.id } };
};

/**
 * Logs a session in the movement log and ticks the daily ritual, which is what counts towards a goal.
 * You can log several a day; each type moves you up at most once a day, and not when it felt tough.
 */
export const finishWorkout = (s: State, done: { kind: WorkoutKind; minutes: number; tough: boolean }, today: DateKey): State => {
  const { kind, minutes, tough } = done;
  const level = levelOf(s, kind);
  const exerciseId = uid("e");
  const intensity = tough ? "Intense" : kind === "yoga" ? "Light" : "Moderate";
  let next = ensureRitual(addExercise(s, { id: exerciseId, date: today, activity: `${KIND[kind].name} workout, step ${level.step}`, minutes, intensity }, today), today);

  let ticked = false;
  const ritual = movementRitual(next);
  if (ritual && !ritual.archivedOn) {
    // An earlier version added to the goal directly. The ritual counts it now, so take that entry out.
    for (const x of next.workout.sessions.filter((v) => v.date === today && v.goalId === ritual.goalId && v.goalEntry))
      next = removeProgress(next, x.goalId!, x.goalEntry!);
    if ((next.ritualLog[today]?.[ritual.id]?.count ?? 0) < ritual.target) {
      next = setRitualCount(next, today, ritual.id, ritual.target, today);
      ticked = true;
    }
  }

  const already = s.workout.sessions.some((x) => x.date === today && x.kind === kind && x.before);
  const record: WorkoutSession = { id: uid("w"), date: today, kind, minutes, step: level.step, exerciseId, ticked: ticked || undefined };
  let up = level;
  if (!tough && !already) {
    record.before = level;
    up = level.wins + 1 >= SESSIONS_PER_STEP && level.step < STEPS ? { step: level.step + 1, wins: 0 } : { step: level.step, wins: Math.min(SESSIONS_PER_STEP, level.wins + 1) };
  }
  return { ...next, workout: { ...next.workout, levels: { ...next.workout.levels, [kind]: up }, sessions: [...next.workout.sessions, record] } };
};

/** Takes back one of today's sessions. */
export const undoWorkout = (s: State, id: string, today: DateKey): State => {
  const x = s.workout.sessions.find((v) => v.id === id);
  if (!x || x.date !== today) return s;
  let next = removeExercise(s, x.exerciseId);
  if (x.goalId && x.goalEntry) next = removeProgress(next, x.goalId, x.goalEntry);
  let sessions = next.workout.sessions.filter((v) => v.id !== id);
  const other = sessions.find((v) => v.date === today);
  if (x.ticked && other) sessions = sessions.map((v) => (v === other ? { ...v, ticked: true } : v));
  else if (x.ticked && next.workout.ritualId) next = setRitualCount(next, today, next.workout.ritualId, 0, today);
  const levels = x.before ? { ...next.workout.levels, [x.kind]: x.before } : next.workout.levels;
  return { ...next, workout: { ...next.workout, levels, sessions } };
};

export const setStep = (s: State, kind: WorkoutKind, step: number): State =>
  ({ ...s, workout: { ...s.workout, levels: { ...s.workout.levels, [kind]: { step: Math.max(1, Math.min(STEPS, step)), wins: 0 } } } });

export const setWorkoutGoal = (s: State, goalId: string | undefined, today: DateKey): State => {
  const next = ensureRitual({ ...s, workout: { ...s.workout, goalId } }, today);
  return saveRitual(next, { ...movementRitual(next)!, goalId }, today);
};
