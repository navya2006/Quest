/**
 * Every change to your data is a pure function: old state in, new state out.
 * XP lives in `ledger` under a key that names exactly what earned it, so ticking the same
 * thing twice can never pay twice and unticking removes exactly what was added.
 */
import { FROM_SAVINGS, potBalance } from "./money";
import { addDays, diffDays } from "./date";
import { metricValue } from "./goals";
import { walletXp } from "./game";
import {
  DIFFICULTY_XP,
  type CalItem,
  type Category,
  type Course,
  type DateKey,
  type Exercise,
  type Goal,
  type JournalEntry,
  type MoneyEntry,
  type SavingsPot,
  type ClubEntry,
  type Review,
  type Reward,
  type Ritual,
  type State,
  type VisionCard,
  type XpEntry, type Note } from "./types";

export const BACKFILL_DAYS = 7;
export const XP = { milestone: 50, goal: 200, progress: 10, journal: 10, exercise: 15, money: 5, review: 20, water: 10 };

export const uid = (prefix = "id"): string => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/** Today and the previous week can still be logged; the future cannot. */
export const canLog = (date: DateKey, today: DateKey): boolean => date <= today && diffDays(date, today) <= BACKFILL_DAYS;

const award = (s: State, key: string, entry: XpEntry): State =>
  s.ledger[key] ? s : { ...s, ledger: { ...s.ledger, [key]: entry } };

const revoke = (s: State, key: string): State => {
  if (!s.ledger[key] || s.ledger[key].locked) return s;
  const ledger = { ...s.ledger };
  delete ledger[key];
  return { ...s, ledger };
};

const upsert = <T extends { id: string }>(list: T[], item: T): T[] =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

const without = <T extends { id: string }>(list: T[], id: string): T[] => list.filter((x) => x.id !== id);

/* ---------- rituals ---------- */

const syncRitualXp = (s: State, id: string, date: DateKey): State => {
  const r = s.rituals.find((x) => x.id === id);
  if (!r) return s;
  const key = `ritual:${id}:${date}`;
  const done = (s.ritualLog[date]?.[id]?.count ?? 0) >= r.target;
  return done ? award(s, key, { date, xp: DIFFICULTY_XP[r.difficulty], stat: r.stat, label: r.title }) : revoke(s, key);
};

export const setRitualCount = (s: State, date: DateKey, id: string, count: number, today: DateKey): State => {
  const r = s.rituals.find((x) => x.id === id);
  if (!r || !canLog(date, today)) return s;
  const next = Math.max(0, Math.min(r.target * 20, Math.round(count)));
  const day = { ...(s.ritualLog[date] ?? {}), [id]: { count: next } };
  return syncRitualXp({ ...s, ritualLog: { ...s.ritualLog, [date]: day } }, id, date);
};

export const setRitualSkipped = (s: State, date: DateKey, id: string, skipped: boolean, today: DateKey): State => {
  if (!canLog(date, today)) return s;
  const prev = s.ritualLog[date]?.[id] ?? { count: 0 };
  const day = { ...(s.ritualLog[date] ?? {}), [id]: { count: prev.count, skipped } };
  return { ...s, ritualLog: { ...s.ritualLog, [date]: day } };
};

export const saveRitual = (s: State, r: Ritual, today: DateKey): State => {
  const clean: Ritual = {
    ...r,
    title: r.title.trim(),
    target: Math.max(1, Math.min(1000, Math.round(r.target) || 1)),
    days: [...new Set(r.days)].sort(),
  };
  if (!clean.title || !clean.days.length) return s;
  const next = { ...s, rituals: upsert(s.rituals, clean) };
  return next.ritualLog[today]?.[clean.id] ? syncRitualXp(next, clean.id, today) : next;
};

/** Archiving keeps history and XP; the ritual just stops being scheduled. */
export const archiveRitual = (s: State, id: string, today: DateKey): State => ({
  ...s,
  rituals: s.rituals.map((r) => (r.id === id ? { ...r, archivedOn: today } : r)),
});

export const restoreRitual = (s: State, id: string): State => ({
  ...s,
  rituals: s.rituals.map((r) => (r.id === id ? { ...r, archivedOn: undefined } : r)),
});

/* ---------- calendar ---------- */

/** You can finish an assignment early; you cannot attend next week's class today. */
export const canTick = (item: CalItem, date: DateKey, today: DateKey): boolean =>
  date <= today || item.categoryId === "assignment" || item.categoryId === "personal";

export const toggleItemDone = (s: State, itemId: string, date: DateKey, today: DateKey): State => {
  const item = s.calendar.find((x) => x.id === itemId);
  if (!item) return s;
  const key = `cal:${itemId}:${date}`;
  const done = { ...item.done };
  if (done[date]) {
    delete done[date];
    return revoke({ ...s, calendar: upsert(s.calendar, { ...item, done }) }, key);
  }
  if (!canTick(item, date, today)) return s;
  done[date] = today;
  const cat = s.categories.find((c) => c.id === item.categoryId) ?? s.categories[0];
  const next = { ...s, calendar: upsert(s.calendar, { ...item, done, inProgress: undefined }) };
  return award(next, key, { date: today, xp: cat.xp, stat: cat.stat, label: item.title });
};

export const saveItem = (s: State, item: CalItem): State => {
  const clean: CalItem = { ...item, title: item.title.trim() };
  if (!clean.title || !clean.date) return s;
  if (clean.repeatUntil && clean.repeatUntil <= clean.date) delete clean.repeatUntil;
  let ledger = s.ledger;
  // A one-off item that moves to a new date keeps its tick (and cannot be paid twice).
  const doneDates = Object.keys(clean.done).sort();
  if (!clean.repeatUntil && doneDates.length && !(doneDates.length === 1 && doneDates[0] === clean.date)) {
    const from = clean.done[clean.date] ? clean.date : doneDates[doneDates.length - 1];
    const oldKey = `cal:${clean.id}:${from}`;
    const newKey = `cal:${clean.id}:${clean.date}`;
    clean.done = { [clean.date]: clean.done[from] };
    if (ledger[oldKey] && oldKey !== newKey) {
      ledger = { ...ledger, [newKey]: ledger[oldKey] };
      delete ledger[oldKey];
    }
  }
  return { ...s, ledger, calendar: upsert(s.calendar, clean) };
};

/** Removes one occurrence of a repeating item, or the whole item. XP already earned stays. */
export const deleteItem = (s: State, id: string, onlyDate?: DateKey): State => {
  if (!onlyDate) return { ...s, calendar: without(s.calendar, id) };
  return {
    ...s,
    calendar: s.calendar.map((x) => (x.id === id ? { ...x, skippedDates: [...new Set([...x.skippedDates, onlyDate])] } : x)),
  };
};

export const setInProgress = (s: State, id: string, inProgress: boolean): State => ({
  ...s,
  calendar: s.calendar.map((x) => (x.id === id ? { ...x, inProgress } : x)),
});

/* ---------- goals ---------- */

export const saveGoal = (s: State, goal: Goal): State => {
  const clean = { ...goal, title: goal.title.trim(), milestones: goal.milestones.filter((m) => m.title.trim()) };
  if (!clean.title) return s;
  if (clean.targetDate < clean.startDate) clean.targetDate = clean.startDate;
  return { ...s, goals: upsert(s.goals, clean) };
};

export const deleteGoal = (s: State, id: string): State => ({
  ...s,
  goals: without(s.goals, id),
  rituals: s.rituals.map((r) => (r.goalId === id ? { ...r, goalId: undefined } : r)),
});

const patchGoal = (s: State, id: string, fn: (g: Goal) => Goal): State => ({
  ...s,
  goals: s.goals.map((g) => (g.id === id ? fn(g) : g)),
});

export const toggleMilestone = (s: State, goalId: string, milestoneId: string, today: DateKey): State => {
  const g = s.goals.find((x) => x.id === goalId);
  const m = g?.milestones.find((x) => x.id === milestoneId);
  if (!g || !m) return s;
  const key = `milestone:${milestoneId}`;
  const doneOn = m.doneOn ? undefined : today;
  const next = patchGoal(s, goalId, (x) => ({ ...x, milestones: x.milestones.map((y) => (y.id === milestoneId ? { ...y, doneOn } : y)) }));
  return doneOn ? award(next, key, { date: today, xp: XP.milestone, stat: g.stat, label: m.title }) : revoke(next, key);
};

export const logProgress = (s: State, goalId: string, amount: number, today: DateKey): State => {
  const g = s.goals.find((x) => x.id === goalId);
  if (!g?.metric || !Number.isFinite(amount) || amount === 0) return s;
  const entry = { id: uid("p"), date: today, amount };
  const next = patchGoal(s, goalId, (x) => ({ ...x, metric: { ...x.metric!, entries: [...x.metric!.entries, entry] } }));
  return amount > 0
    ? award(next, `progress:${goalId}:${today}`, { date: today, xp: XP.progress, stat: g.stat, label: `Progress: ${g.title}` })
    : next;
};

export const removeProgress = (s: State, goalId: string, entryId: string): State => {
  const g = s.goals.find((x) => x.id === goalId);
  const entry = g?.metric?.entries.find((e) => e.id === entryId);
  if (!g?.metric || !entry) return s;
  const entries = g.metric.entries.filter((e) => e.id !== entryId);
  const next = patchGoal(s, goalId, (x) => ({ ...x, metric: { ...x.metric!, entries } }));
  const stillLogged = entries.some((e) => e.date === entry.date && e.amount > 0);
  return stillLogged ? next : revoke(next, `progress:${goalId}:${entry.date}`);
};

/** The completion bonus is only paid when the number and milestones are actually finished. */
export const earnsGoalBonus = (s: State, g: Goal): boolean => {
  const measured = (g.metric && g.metric.target > 0) || g.milestones.length > 0;
  if (!measured) return false;
  const numberDone = !g.metric || g.metric.target <= 0 || metricValue(s, g) >= g.metric.target;
  return numberDone && g.milestones.every((m) => m.doneOn);
};

export const setGoalStatus = (s: State, goalId: string, status: Goal["status"], today: DateKey): State => {
  const g = s.goals.find((x) => x.id === goalId);
  if (!g) return s;
  const key = `goal:${goalId}`;
  const next = patchGoal(s, goalId, (x) => ({ ...x, status }));
  if (status !== "done") return revoke(next, key);
  return earnsGoalBonus(s, g) ? award(next, key, { date: today, xp: XP.goal, stat: g.stat, label: `Goal complete: ${g.title}` }) : next;
};

/* ---------- journal, movement, money, reviews ---------- */

export const saveJournal = (s: State, date: DateKey, entry: JournalEntry, today: DateKey): State => {
  if (date > today) return s;
  const filled = entry.mood > 0 || !!entry.note.trim() || !!entry.gratitude.trim();
  const journal = { ...s.journal };
  if (filled) journal[date] = entry;
  else delete journal[date];
  const next = { ...s, journal };
  const key = `journal:${date}`;
  if (!filled) return revoke(next, key);
  return canLog(date, today) ? award(next, key, { date, xp: XP.journal, stat: "Wisdom", label: "Daily check-in" }) : next;
};

export const addExercise = (s: State, e: Exercise, today: DateKey): State => {
  if (!e.activity.trim() || !(e.minutes > 0) || e.date > today) return s;
  const next = { ...s, exercise: [...s.exercise, e] };
  return canLog(e.date, today) ? award(next, `exercise:${e.date}`, { date: e.date, xp: XP.exercise, stat: "Vitality", label: "Movement" }) : next;
};

export const removeExercise = (s: State, id: string): State => {
  const e = s.exercise.find((x) => x.id === id);
  if (!e) return s;
  const next = { ...s, exercise: without(s.exercise, id) };
  return next.exercise.some((x) => x.date === e.date) ? next : revoke(next, `exercise:${e.date}`);
};

/** Seven glasses earns a little XP. */
export const setWater = (s: State, date: DateKey, glasses: number, today: DateKey): State => {
  if (!canLog(date, today)) return s;
  const n = Math.max(0, Math.min(20, Math.round(glasses)));
  const water = { ...s.water, [date]: n };
  if (!n) delete water[date];
  const next = { ...s, water };
  const key = `water:${date}`;
  return n >= 7 ? award(next, key, { date, xp: XP.water, stat: "Vitality", label: "Water" }) : revoke(next, key);
};

export const addMoney = (s: State, m: MoneyEntry, today: DateKey): State => {
  if (!m.title.trim() || !(m.amount > 0) || m.date > today) return s;
  const next = { ...s, money: [...s.money, m] };
  return canLog(m.date, today) ? award(next, `money:${m.date}`, { date: m.date, xp: XP.money, stat: "Wealth", label: "Money logged" }) : next;
};

export const removeMoney = (s: State, id: string): State => {
  const m = s.money.find((x) => x.id === id);
  if (!m) return s;
  const next = { ...s, money: without(s.money, id) };
  return next.money.some((x) => x.date === m.date) ? next : revoke(next, `money:${m.date}`);
};

/** Club records earn no XP and touch none of your own money. */
export const addClub = (s: State, e: ClubEntry, today: DateKey): State =>
  !e.who.trim() || !(e.amount > 0) || e.date > today ? s : { ...s, club: [...s.club, e] };

export const removeClub = (s: State, id: string): State => ({ ...s, club: without(s.club, id) });

export const savePot = (s: State, p: SavingsPot): State => {
  if (!p.name.trim() || !(p.target > 0)) return s;
  return { ...s, pots: s.pots.some((x) => x.id === p.id) ? s.pots.map((x) => (x.id === p.id ? p : x)) : [...s.pots, p] };
};

/** Money already in a removed goal stays in general savings. */
export const removePot = (s: State, id: string): State => ({
  ...s,
  pots: without(s.pots, id),
  money: s.money.map((m) => (m.pot === id ? { ...m, pot: undefined } : m)),
});

export type SavingsUse = "back" | "spent" | "move";

/**
 * Takes money out of a goal (or general savings when `from` is empty): back to spending money,
 * recorded as spent, or across to another goal. Spending a whole goal closes it.
 */
export const takeFromSavings = (s: State, u: { from?: string; to?: string; amount: number; how: SavingsUse }, today: DateKey): State => {
  const have = potBalance(s.money, u.from);
  if (!(u.amount > 0) || u.amount > have) return s;
  const name = (id?: string) => s.pots.find((p) => p.id === id)?.name ?? "General savings";
  const entry = (type: MoneyEntry["type"], title: string, pot?: string, category = ""): MoneyEntry => ({ id: uid("m"), date: today, title, amount: u.amount, type, category, pot });

  if (u.how === "move") {
    if (u.to === u.from || (u.to && !s.pots.some((p) => p.id === u.to))) return s;
    const taken = addMoney(s, entry("Withdrawal", `Moved to ${name(u.to)}`, u.from), today);
    return addMoney(taken, entry("Saving", `Moved from ${name(u.from)}`, u.to), today);
  }
  if (u.how === "back") return addMoney(s, entry("Withdrawal", `${name(u.from)}, back to spending`, u.from), today);

  const taken = addMoney(s, entry("Withdrawal", name(u.from), u.from, FROM_SAVINGS), today);
  const spent = addMoney(taken, entry("Expense", name(u.from), undefined, FROM_SAVINGS), today);
  return u.from && u.amount >= have ? removePot(spent, u.from) : spent;
};

export const saveReview = (s: State, week: DateKey, review: Review, today: DateKey): State => {
  if (week > today || !(review.wins.trim() || review.hard.trim() || review.change.trim())) return s;
  const next = { ...s, reviews: { ...s.reviews, [week]: review } };
  return today <= addDays(week, 13)
    ? award(next, `review:${week}`, { date: today, xp: XP.review, stat: "Wisdom", label: "Weekly review" })
    : next;
};

/* ---------- rewards ---------- */

export const saveReward = (s: State, r: Reward): State =>
  r.title.trim() && r.cost > 0 ? { ...s, rewards: upsert(s.rewards, r) } : s;

export const deleteReward = (s: State, id: string): State => ({ ...s, rewards: without(s.rewards, id) });

export const redeem = (s: State, rewardId: string, today: DateKey): State => {
  const r = s.rewards.find((x) => x.id === rewardId);
  if (!r || walletXp(s) < r.cost) return s;
  return { ...s, redemptions: [...s.redemptions, { id: uid("rd"), title: r.title, cost: r.cost, date: today }] };
};

export const undoRedemption = (s: State, id: string): State => ({ ...s, redemptions: without(s.redemptions, id) });

/* ---------- arcs ---------- */

export const setArc = (s: State, patch: { startDate?: DateKey; pace?: number }): State => ({
  ...s,
  arc: {
    ...s.arc,
    startDate: patch.startDate || s.arc.startDate,
    pace: patch.pace ? Math.max(10, Math.min(1000, Math.round(patch.pace))) : s.arc.pace,
  },
});

/** Closes the current arc (keeping it in your history) and opens the next one. Levels carry over. */
export const startNewArc = (s: State, startDate: DateKey, pace: number, today: DateKey): State => {
  const started = s.arc.startDate < startDate && s.arc.startDate <= today;
  if (!started) return setArc(s, { startDate, pace });
  const past = { number: s.arc.number, startDate: s.arc.startDate, endDate: addDays(startDate, -1), pace: s.arc.pace };
  return { ...s, pastArcs: [...s.pastArcs, past], arc: { number: s.arc.number + 1, startDate, pace } };
};

/* ---------- courses, vision, categories, profile ---------- */

export const saveCourse = (s: State, c: Course): State =>
  c.code.trim() || c.name.trim() ? { ...s, courses: upsert(s.courses, c) } : s;

export const deleteCourse = (s: State, id: string): State => ({
  ...s,
  courses: without(s.courses, id),
  calendar: s.calendar.map((x) => (x.courseId === id ? { ...x, courseId: undefined } : x)),
});

export const saveVision = (s: State, v: VisionCard): State => (v.title.trim() || v.description.trim() || v.image ? { ...s, vision: upsert(s.vision, v) } : s);
export const deleteVision = (s: State, id: string): State => ({ ...s, vision: without(s.vision, id) });

export const saveCategory = (s: State, c: Category): State =>
  c.name.trim() ? { ...s, categories: upsert(s.categories, c) } : s;

export const deleteCategory = (s: State, id: string): State => {
  if (s.categories.length <= 1 || id === "personal" || id === "assignment") return s;
  return {
    ...s,
    categories: without(s.categories, id),
    calendar: s.calendar.map((x) => (x.categoryId === id ? { ...x, categoryId: "personal" } : x)),
  };
};

export const setProfile = (s: State, patch: Partial<State["profile"]>): State => ({ ...s, profile: { ...s.profile, ...patch } });

/**
 * Back to 0 XP and level 1. Rituals, goals, calendar, marks and journal all stay; claimed
 * rewards are cleared because the XP that paid for them is gone.
 */
export const resetXp = (s: State): State => ({ ...s, ledger: {}, redemptions: [] });

export const setCover = (s: State, page: string, image: string | undefined): State => {
  const covers = { ...s.covers };
  if (image) covers[page] = image;
  else delete covers[page];
  return { ...s, covers };
};

/** A note with nothing in it is not saved, so an emptied one keeps what it had. */
export const saveNote = (s: State, note: Note, today: DateKey): State => {
  if (!note.title.trim() && !note.body.trim() && !note.image) return s;
  const saved = { ...note, updatedOn: today };
  return { ...s, notes: [saved, ...s.notes.filter((n) => n.id !== note.id)] };
};

export const deleteNote = (s: State, id: string): State => ({ ...s, notes: s.notes.filter((n) => n.id !== id) });
