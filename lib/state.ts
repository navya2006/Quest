/** Default state, and a strict cleaner so a damaged or hand-edited backup can never crash the app. */
import { isPinPicture } from "./pinterest";
import { DEFAULT_CATEGORIES } from "./content";
import { isKey, todayKey } from "./date";
import { SLOTS, STATS, type DateKey, type Difficulty, type State, type Stat, NOTE_COLORS, STEP_MINUTES, WORKOUT_KINDS, type Level, type Workout } from "./types";

export const emptyState = (today: DateKey = todayKey()): State => ({
  version: 1,
  profile: { name: "", theme: "dawn", onboarded: false },
  arc: { number: 1, startDate: today, pace: 60 },
  pastArcs: [],
  rituals: [],
  ritualLog: {},
  goals: [],
  categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
  calendar: [],
  courses: [],
  journal: {},
  exercise: [],
  money: [],
  pots: [],
  club: [],
  workout: { levels: {}, sessions: [] },
  water: {},
  vision: [],
  rewards: [
    { id: "rw-cafe", title: "A café date or solo treat", cost: 500 },
    { id: "rw-book", title: "Buy a book or a small gift", cost: 1200 },
    { id: "rw-slow", title: "A guilt-free slow day", cost: 2000 },
  ],
  redemptions: [],
  reviews: {},
  ledger: {},
  covers: {},
  savePercent: 20,
  notes: [],
});

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (v && typeof v === "object" && !Array.isArray(v) ? (v as Rec) : {});
const list = (v: unknown): Rec[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);
const str = (v: unknown, d = ""): string => (typeof v === "string" ? v : d);
const num = (v: unknown, d = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : d);
const key = (v: unknown, d: DateKey): DateKey => (isKey(v) ? v : d);
const opt = <T>(v: T | undefined | null | ""): T | undefined => (v ? v : undefined);
const oneOf = <T extends string>(v: unknown, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d);

const level = (v: unknown): Level => ({
  step: Math.min(STEP_MINUTES.length, Math.max(1, Math.round(num(rec(v).step, 1)))),
  wins: Math.min(3, Math.max(0, Math.round(num(rec(v).wins)))),
});

/** Also reads the first version's shape, which had only strength and one session a day. */
function workout(v: unknown, today: DateKey): Workout {
  const w = rec(v);
  const levels: Workout["levels"] = {};
  if (w.step !== undefined) levels.strength = level(w);
  for (const k of WORKOUT_KINDS) if (rec(w.levels)[k]) levels[k] = level(rec(w.levels)[k]);

  const old = Object.entries(rec(w.log))
    .filter(([d]) => isKey(d))
    .map(([d, x]) => ({ ...rec(x), id: `w-${d}`, date: d, kind: "strength", minutes: STEP_MINUTES[level(x).step - 1], before: x }));
  const sessions = [...old, ...list(w.sessions)].map((x: Rec) => ({
    id: str(x.id),
    date: key(x.date, today),
    kind: oneOf(x.kind, WORKOUT_KINDS, "strength"),
    minutes: Math.max(1, num(x.minutes, 10)),
    step: level(x).step,
    exerciseId: str(x.exerciseId),
    before: x.before ? level(x.before) : undefined,
    ticked: x.ticked === true || undefined,
    goalId: opt(str(x.goalId)),
    goalEntry: opt(str(x.goalEntry)),
  }));
  return { levels, sessions, ritualId: opt(str(w.ritualId)), goalId: opt(str(w.goalId)) };
}
const stat = (v: unknown, d: Stat = "Discipline") => oneOf(v, STATS, d);
const image = (v: unknown) => (typeof v === "string" && (v.startsWith("data:image/") || /^\/art\/[a-z]+\.webp$/.test(v)) ? v : undefined);
const color = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : "#d28e05");
const id = (v: unknown, i: number) => str(v) || `restored-${i}`;

export const normalize = (raw: unknown, today: DateKey = todayKey()): State => {
  const r = rec(raw);
  const base = emptyState(today);
  const p = rec(r.profile);
  const a = rec(r.arc);

  const categories = list(r.categories).map((c, i) => ({
    id: id(c.id, i),
    name: str(c.name, "Untitled"),
    color: color(c.color),
    xp: Math.max(0, num(c.xp, 5)),
    stat: stat(c.stat),
  }));
  for (const d of base.categories) if (!categories.some((c) => c.id === d.id) && (d.id === "personal" || d.id === "assignment" || !categories.length)) categories.push(d);

  const ritualLog: State["ritualLog"] = {};
  for (const [date, day] of Object.entries(rec(r.ritualLog))) {
    if (!isKey(date)) continue;
    ritualLog[date] = {};
    for (const [rid, v] of Object.entries(rec(day))) ritualLog[date][rid] = { count: Math.max(0, num(rec(v).count)), skipped: rec(v).skipped === true || undefined };
  }

  const journal: State["journal"] = {};
  for (const [date, v] of Object.entries(rec(r.journal))) {
    if (!isKey(date)) continue;
    const j = rec(v);
    journal[date] = { mood: Math.max(0, Math.min(5, Math.round(num(j.mood)))), note: str(j.note), gratitude: str(j.gratitude) };
  }

  const reviews: State["reviews"] = {};
  for (const [week, v] of Object.entries(rec(r.reviews))) {
    if (!isKey(week)) continue;
    const x = rec(v);
    reviews[week] = { wins: str(x.wins), hard: str(x.hard), change: str(x.change), savedOn: key(x.savedOn, week) };
  }

  const ledger: State["ledger"] = {};
  for (const [k, v] of Object.entries(rec(r.ledger))) {
    const e = rec(v);
    if (!isKey(e.date)) continue;
    ledger[k] = { date: e.date, xp: num(e.xp), stat: stat(e.stat), label: str(e.label), locked: e.locked === true || undefined };
  }

  return {
    version: 1,
    profile: {
      name: str(p.name),
      theme: oneOf(p.theme, ["night", "dawn", "rose"] as const, "dawn"),
      avatar: image(p.avatar),
      onboarded: p.onboarded === true,
    },
    arc: { number: Math.max(1, num(a.number, 1)), startDate: key(a.startDate, today), pace: Math.max(10, num(a.pace, 60)) },
    pastArcs: list(r.pastArcs).map((x) => ({
      number: num(x.number, 1),
      startDate: key(x.startDate, today),
      endDate: key(x.endDate, today),
      pace: Math.max(10, num(x.pace, 60)),
    })),
    rituals: list(r.rituals)
      .filter((x) => str(x.title))
      .map((x, i) => ({
        id: id(x.id, i),
        title: str(x.title),
        slot: oneOf(x.slot, SLOTS, "anytime"),
        days: (Array.isArray(x.days) ? x.days : [0, 1, 2, 3, 4, 5, 6]).filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6),
        difficulty: oneOf<Difficulty>(x.difficulty, ["tiny", "easy", "medium", "hard"], "easy"),
        stat: stat(x.stat),
        target: Math.max(1, Math.round(num(x.target, 1))),
        unit: str(x.unit),
        goalId: opt(str(x.goalId)),
        chapter: Number.isInteger(x.chapter) && (x.chapter as number) >= 1 && (x.chapter as number) <= 10 ? (x.chapter as number) : undefined,
        image: image(x.image),
        createdOn: key(x.createdOn, today),
        archivedOn: isKey(x.archivedOn) ? x.archivedOn : undefined,
      })),
    ritualLog,
    goals: list(r.goals)
      .filter((g) => str(g.title))
      .map((g, i) => {
        const m = rec(g.metric);
        return {
          id: id(g.id, i),
          title: str(g.title),
          why: str(g.why),
          stat: stat(g.stat),
          startDate: key(g.startDate, today),
          targetDate: key(g.targetDate, "2027-12-31"),
          status: oneOf(g.status, ["active", "paused", "done"] as const, "active"),
          metric: num(m.target) > 0
            ? {
                target: num(m.target),
                unit: str(m.unit),
                entries: list(m.entries).map((e, j) => ({ id: id(e.id, j), date: key(e.date, today), amount: num(e.amount) })),
              }
            : undefined,
          image: image(g.image),
          milestones: list(g.milestones).map((x, j) => ({
            id: str(x.id) || `restored-${i}-${j}`,
            title: str(x.title),
            due: isKey(x.due) ? x.due : undefined,
            doneOn: isKey(x.doneOn) ? x.doneOn : undefined,
          })),
        };
      }),
    categories,
    calendar: list(r.calendar)
      .filter((x) => str(x.title) && isKey(x.date))
      .map((x, i) => {
        const done: Record<string, string> = {};
        for (const [d, on] of Object.entries(rec(x.done))) if (isKey(d) && isKey(on)) done[d] = on;
        return {
          id: id(x.id, i),
          title: str(x.title),
          categoryId: categories.some((c) => c.id === x.categoryId) ? str(x.categoryId) : "personal",
          date: str(x.date),
          time: str(x.time),
          endTime: str(x.endTime),
          courseId: opt(str(x.courseId)),
          notes: str(x.notes),
          repeatUntil: isKey(x.repeatUntil) ? x.repeatUntil : undefined,
          skippedDates: (Array.isArray(x.skippedDates) ? x.skippedDates : []).filter(isKey),
          done,
          inProgress: x.inProgress === true || undefined,
        };
      }),
    courses: list(r.courses).map((c, i) => ({
      id: id(c.id, i),
      code: str(c.code),
      name: str(c.name),
      image: image(c.image),
      components: list(c.components).map((x, j) => ({
        id: id(x.id, j),
        name: str(x.name),
        weight: Math.max(0, num(x.weight)),
        score: typeof x.score === "number" && Number.isFinite(x.score) ? x.score : null,
        total: Math.max(0, num(x.total, 100)),
      })),
    })),
    journal,
    exercise: list(r.exercise).map((e, i) => ({ id: id(e.id, i), date: key(e.date, today), activity: str(e.activity), minutes: num(e.minutes), intensity: str(e.intensity) })),
    money: list(r.money).map((m, i) => ({
      id: id(m.id, i),
      date: key(m.date, today),
      title: str(m.title),
      amount: num(m.amount),
      type: oneOf(m.type, ["Expense", "Income", "Saving", "Withdrawal"] as const, "Expense"),
      category: str(m.category),
      pot: opt(str(m.pot)),
    })),
    pots: list(r.pots)
      .map((x, i) => ({ id: id(x.id, i), name: str(x.name), target: Math.max(0, num(x.target)), due: key(x.due, today) }))
      .filter((x) => x.name && x.target > 0),
    club: list(r.club)
      .map((x, i) => ({ id: id(x.id, i), date: key(x.date, today), type: oneOf(x.type, ["in", "out"] as const, "in"), who: str(x.who), purpose: str(x.purpose), amount: num(x.amount) }))
      .filter((x) => x.amount > 0),
    workout: workout(r.workout, today),
    water: Object.fromEntries(Object.entries(rec(r.water)).filter(([d, n]) => isKey(d) && num(n) > 0).map(([d, n]) => [d, Math.min(20, Math.round(num(n)))])),
    vision: list(r.vision).map((v, i) => ({ id: id(v.id, i), title: str(v.title), description: str(v.description), image: image(v.image) ?? (isPinPicture(v.image) ? v.image : undefined), color: NOTE_COLORS.find(([, hex]) => hex === v.color)?.[1], size: v.size === 1 || v.size === 2 || v.size === 3 ? v.size : undefined })),
    rewards: Array.isArray(r.rewards) ? list(r.rewards).map((x, i) => ({ id: id(x.id, i), title: str(x.title), cost: Math.max(1, num(x.cost, 100)) })) : base.rewards,
    redemptions: list(r.redemptions).map((x, i) => ({ id: id(x.id, i), title: str(x.title), cost: num(x.cost), date: key(x.date, today) })),
    reviews,
    ledger,
    notes: list(r.notes)
      .map((n, i) => ({ id: id(n.id, i), title: str(n.title), body: str(n.body), image: image(n.image), pinned: n.pinned === true || undefined, updatedOn: key(n.updatedOn, today) }))
      .filter((n) => n.title || n.body || n.image),
    savePercent: Number.isFinite(r.savePercent) ? Math.min(100, Math.max(0, Math.round(r.savePercent as number))) : 20,
    covers: Object.fromEntries(Object.entries(rec(r.covers)).flatMap(([k, v]) => (image(v) ? [[k, image(v)!]] : []))),
  };
};

export const looksLikeBackup = (v: unknown): boolean => {
  const r = rec(v);
  return r.version === 1 && Array.isArray(r.rituals) && !!r.ledger && typeof r.ledger === "object";
};
