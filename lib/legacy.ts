/**
 * Brings over what your previous version saved in this browser
 * ("life-rpg-v07" and "life-rpg-v05"). The old keys are read, never changed or deleted.
 */
import { addDays, isKey, toKey } from "./date";
import { emptyState } from "./state";
import { STATS, type CalItem, type DateKey, type Goal, type Ritual, type State, type Stat } from "./types";

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const arr = (v: unknown): Any[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === "object") : []);

const KIND_TO_CATEGORY: Record<string, string> = {
  class: "class",
  deadline: "assignment",
  assignment: "assignment",
  exam: "exam",
  hackathon: "hackathon",
  "study block": "study",
  "focus block": "study",
  event: "event",
  workout: "workout",
};

/** The five quests the old dashboard created for everyone; only carried over if you actually used them. */
const SEED_TASKS = ["lc", "move", "skin", "water", "journal"];
const SEED_GOALS = ["Become consistent with DSA", "Protect my GPA", "Build a personal AI project"];
const CANNED_PLAN_FIRST = "Week 1 · Build the baseline";

const dateFromText = (text: unknown, fallback: DateKey): DateKey => {
  if (isKey(text)) return text;
  if (typeof text !== "string" || !/\d{4}/.test(text)) return fallback;
  const d = new Date(text);
  return Number.isNaN(d.getTime()) ? fallback : toKey(d);
};

export const fromLegacy = (rawNew: string | null, rawOld: string | null, today: DateKey): State | null => {
  const parse = (raw: string | null): Any | null => {
    try {
      const v = raw ? JSON.parse(raw) : null;
      return v && typeof v === "object" ? v : null;
    } catch {
      return null;
    }
  };
  const v07 = parse(rawNew);
  const v05 = parse(rawOld);
  if (!v07 && !v05) return null;

  const s = emptyState(today);
  const yesterday = addDays(today, -1);

  /* rituals from both old task systems, merged by name */
  const byTitle = new Map<string, Ritual>();
  const idMap = new Map<string, string>();
  const addRitual = (oldId: string, title: unknown, stat: Stat, difficulty: Ritual["difficulty"], target = 1) => {
    if (typeof title !== "string" || !title.trim()) return;
    const k = title.trim().toLowerCase();
    let r = byTitle.get(k);
    if (!r) {
      r = { id: `old-${byTitle.size}-${oldId}`, title: title.trim(), slot: "anytime", days: [0, 1, 2, 3, 4, 5, 6], difficulty, stat, target: Math.max(1, Number(target) || 1), unit: "", createdOn: today };
      byTitle.set(k, r);
      s.rituals.push(r);
    }
    idMap.set(oldId, r.id);
  };
  const diff = (xp: unknown): Ritual["difficulty"] => (Number(xp) >= 30 ? "hard" : Number(xp) >= 20 ? "medium" : Number(xp) >= 10 ? "easy" : "tiny");
  const asStat = (v: unknown, d: Stat = "Discipline"): Stat => (STATS.includes(v as Stat) ? (v as Stat) : d);

  for (const r of arr(v07?.routines)) if (r.active !== false) addRitual(String(r.id), r.title, asStat(r.category), diff(r.xp));

  const history = arr(v05?.history);
  for (const t of arr(v05?.tasks)) {
    const id = String(t.id);
    if (SEED_TASKS.includes(id) && !history.some((h) => h.taskId === id)) continue;
    const stat: Stat = t.category === "Projects & Skills" ? "Intelligence" : t.category === "Finance" ? "Wealth" : t.category === "Wellness" ? "Vitality" : "Discipline";
    addRitual(id, t.title, stat, diff(t.xp), t.target);
  }

  /* which days each was done */
  const mark = (date: unknown, oldId: string, count: number) => {
    const rid = idMap.get(oldId);
    if (!rid || !isKey(date)) return;
    const r = s.rituals.find((x) => x.id === rid)!;
    const day = (s.ritualLog[date] ??= {});
    day[rid] = { count: (day[rid]?.count ?? 0) + count };
    if (date < r.createdOn) r.createdOn = date;
    // zero-XP locked entry: the XP is already inside the imported total
    if (day[rid].count >= r.target) s.ledger[`ritual:${rid}:${date}`] = { date, xp: 0, stat: r.stat, label: r.title, locked: true };
  };
  for (const log of Array.isArray(v07?.routineLogs) ? v07!.routineLogs : []) {
    const [date, id] = String(log).split("|");
    const r = s.rituals.find((x) => x.id === idMap.get(id));
    mark(date, id, r?.target ?? 1);
  }
  for (const h of history) mark(h.date, String(h.taskId), Number(h.count) || 1);

  /* goals */
  for (const g of arr(v05?.goals)) {
    if (!g.title) continue;
    const canned = arr(g.plan)[0]?.label === CANNED_PLAN_FIRST;
    if (SEED_GOALS.includes(g.title) && !canned) continue; // untouched sample goals
    const stat: Stat = g.area === "Academics" || g.area === "Projects & Skills" ? "Intelligence" : g.area === "Wellness" ? "Vitality" : g.area === "Finance" ? "Wealth" : g.area === "Self-care" ? "Radiance" : "Discipline";
    const items: string[] = canned
      ? [] // the old app gave every goal the same push-up plan, so it is not carried over
      : arr(g.plan).flatMap((w) => (Array.isArray(w.items) ? w.items : []));
    const goal: Goal = {
      id: `old-goal-${g.id}`,
      title: String(g.title),
      why: typeof g.desc === "string" && g.desc !== "A goal broken into manageable milestones." ? g.desc : "",
      stat,
      startDate: today,
      targetDate: dateFromText(g.deadline, "2027-12-31"),
      status: "active",
      milestones: items.map((t, i) => ({ id: `old-ms-${g.id}-${i}`, title: String(t).replace(/^✓ /, ""), doneOn: String(t).startsWith("✓ ") ? today : undefined })),
    };
    s.goals.push(goal);
  }

  /* calendar: the two old calendars become one */
  const addItem = (e: Any, i: number, from: string) => {
    if (!e.title || !isKey(e.date)) return;
    const item: CalItem = {
      id: `old-${from}-${i}`,
      title: String(e.title),
      categoryId: KIND_TO_CATEGORY[String(e.kind).toLowerCase()] ?? "personal",
      date: e.date,
      time: typeof e.time === "string" ? e.time : "",
      endTime: "",
      notes: typeof e.notes === "string" ? e.notes : "",
      skippedDates: [],
      done: e.done ? { [e.date]: e.date } : {},
    };
    s.calendar.push(item);
    if (e.done) s.ledger[`cal:${item.id}:${e.date}`] = { date: e.date, xp: 0, stat: "Discipline", label: item.title, locked: true };
  };
  arr(v07?.calendar).forEach((e, i) => addItem(e, i, "cal"));
  arr(v05?.events).forEach((e, i) => addItem(e, i, "event"));

  /* grades become courses; weights were never recorded, so they start at 0 */
  for (const g of arr(v07?.grades)) {
    const code = String(g.course || "Course");
    let c = s.courses.find((x) => x.code === code);
    if (!c) {
      c = { id: `old-course-${s.courses.length}`, code, name: "", components: [] };
      s.courses.push(c);
    }
    c.components.push({ id: `old-grade-${g.id}`, name: String(g.assessment || "Assessment"), weight: 0, score: Number(g.score) || 0, total: Number(g.total) || 100 });
  }

  for (const j of arr(v07?.journal)) {
    if (!isKey(j.date)) continue;
    const prev = s.journal[j.date];
    s.journal[j.date] = { mood: Number(j.mood) || prev?.mood || 0, note: [prev?.note, j.note].filter(Boolean).join("\n"), gratitude: "" };
    s.ledger[`journal:${j.date}`] = { date: j.date, xp: 0, stat: "Wisdom", label: "Daily check-in", locked: true };
  }
  s.exercise = arr(v07?.exercise).filter((e) => isKey(e.date)).map((e, i) => ({ id: `old-ex-${i}`, date: e.date, activity: String(e.activity), minutes: Number(e.minutes) || 0, intensity: String(e.intensity) }));
  s.money = arr(v07?.money).filter((m) => isKey(m.date)).map((m, i) => ({ id: `old-money-${i}`, date: m.date, title: String(m.title), amount: Number(m.amount) || 0, type: m.type === "Income" || m.type === "Saving" ? m.type : "Expense", category: String(m.category || "") }));
  s.vision = arr(v07?.vision).map((v, i) => ({ id: `old-vision-${i}`, title: String(v.title), description: String(v.description || "") }));

  /*
   * XP. The old dashboard added task XP to both stores, so v07 already contains it.
   * Rewards were paid out of v07.xp, so add them back and record them as redemptions.
   */
  const claimed = new Set<string>(Array.isArray(v07?.claimed) ? v07!.claimed : []);
  for (const r of arr(v07?.rewards)) {
    if (claimed.has(r.id)) s.redemptions.push({ id: `old-rd-${r.id}`, title: String(r.title), cost: Number(r.cost) || 0, date: yesterday });
  }
  const spent = s.redemptions.reduce((a, r) => a + r.cost, 0);
  const total = Math.max(0, v07 ? (Number(v07.xp) || 0) + spent : Number(v05?.xp) || 0);
  let left = total;
  for (const stat of STATS) {
    const xp = Math.min(left, Math.max(0, Number(v07?.stats?.[stat]) || 0));
    if (xp > 0) s.ledger[`imported:${stat}`] = { date: yesterday, xp, stat, label: "Imported from your old version", locked: true };
    left -= xp;
  }
  if (left > 0) s.ledger["imported:other"] = { date: yesterday, xp: left, stat: "Discipline", label: "Imported from your old version", locked: true };

  return s;
};
