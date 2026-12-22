import { ARC_DAYS, CHAPTERS } from "./content";
import { addDays, diffDays, weekday } from "./date";
import { DIFFICULTY_XP, STATS, type DateKey, type PastArc, type Ritual, type State, type Stat } from "./types";

/* ---------- XP ---------- */

export const totalXp = (s: State): number => Object.values(s.ledger).reduce((a, e) => a + e.xp, 0);

export const spentXp = (s: State): number => s.redemptions.reduce((a, r) => a + r.cost, 0);

/** Spending on rewards never lowers your level: it only comes out of the wallet. */
export const walletXp = (s: State): number => totalXp(s) - spentXp(s);

export const statXp = (s: State): Record<Stat, number> => {
  const out = Object.fromEntries(STATS.map((k) => [k, 0])) as Record<Stat, number>;
  for (const e of Object.values(s.ledger)) out[e.stat] += e.xp;
  return out;
};

export const xpByDay = (s: State): Record<DateKey, number> => {
  const out: Record<DateKey, number> = {};
  for (const e of Object.values(s.ledger)) if (!e.locked) out[e.date] = (out[e.date] ?? 0) + e.xp;
  return out;
};

/** Total XP needed to reach a level (level 1 = 0). Each level costs 40 more than the last. */
export const levelFloor = (level: number): number => 100 * (level - 1) + 20 * (level - 1) * (level - 2);

export const levelFor = (xp: number) => {
  let level = 1;
  while (levelFloor(level + 1) <= xp) level++;
  const floor = levelFloor(level);
  const next = levelFloor(level + 1);
  return { level, into: xp - floor, need: next - floor };
};

/* ---------- Arc & chapters ---------- */

export const arcEnd = (s: State): DateKey => addDays(s.arc.startDate, ARC_DAYS - 1);

/**
 * XP that counts towards this arc: everything from its first day onwards.
 * It keeps counting after day 66 so you can finish the last chapters at your own pace.
 */
export const arcXp = (s: State): number =>
  Object.values(s.ledger).reduce((a, e) => (!e.locked && e.date >= s.arc.startDate ? a + e.xp : a), 0);

export const chapterThreshold = (pace: number, index: number): number => pace * (CHAPTERS[index].day - 1);

export const arcInfo = (s: State, today: DateKey) => {
  const xp = arcXp(s);
  const pace = s.arc.pace;
  let index = 0;
  while (index + 1 < CHAPTERS.length && xp >= chapterThreshold(pace, index + 1)) index++;
  const elapsed = diffDays(s.arc.startDate, today) + 1; // day 1 = start date
  const goalXp = pace * ARC_DAYS;
  const next = index + 1 < CHAPTERS.length ? chapterThreshold(pace, index + 1) : goalXp;
  return {
    xp,
    index,
    chapter: CHAPTERS[index],
    day: Math.max(0, Math.min(ARC_DAYS, elapsed)),
    daysUntilStart: Math.max(0, 1 - elapsed),
    over: elapsed > ARC_DAYS,
    complete: xp >= goalXp,
    nextXp: next,
    toNext: Math.max(0, next - xp),
    goalXp,
    progress: goalXp > 0 ? Math.min(1, xp / goalXp) : 0,
  };
};

export const pastArcSummary = (s: State, a: PastArc) => {
  const xp = Object.values(s.ledger).reduce((n, e) => (!e.locked && e.date >= a.startDate && e.date <= a.endDate ? n + e.xp : n), 0);
  let chapter = 0;
  while (chapter + 1 < CHAPTERS.length && xp >= chapterThreshold(a.pace, chapter + 1)) chapter++;
  return { xp, chapter: CHAPTERS[chapter].id };
};

export const suggestPace = (rituals: Array<Pick<Ritual, "difficulty" | "days">>): number => {
  const daily = rituals.reduce((a, r) => a + (DIFFICULTY_XP[r.difficulty] * r.days.length) / 7, 0);
  // the floor stops three tiny rituals plus one assignment from finishing whole chapters
  return Math.max(40, Math.min(300, Math.round((daily * 0.8) / 5) * 5));
};

/* ---------- Rituals ---------- */

export const isScheduled = (r: Ritual, date: DateKey): boolean =>
  date >= r.createdOn && (!r.archivedOn || date < r.archivedOn) && r.days.includes(weekday(date));

export type RitualStatus = "todo" | "done" | "skipped";

export const ritualDay = (s: State, date: DateKey, id: string) => s.ritualLog[date]?.[id] ?? { count: 0 };

export const ritualStatus = (s: State, r: Ritual, date: DateKey): RitualStatus => {
  const d = ritualDay(s, date, r.id);
  if (d.count >= r.target) return "done";
  return d.skipped ? "skipped" : "todo";
};

/** Rituals to show for a day: scheduled ones, plus any that have activity that day. */
export const ritualsOn = (s: State, date: DateKey): Ritual[] =>
  s.rituals.filter((r) => isScheduled(r, date) || (s.ritualLog[date]?.[r.id]?.count ?? 0) > 0);

/**
 * Consecutive scheduled days completed. Skipped days neither add nor break,
 * and today not being done yet does not break it either.
 */
export const streak = (s: State, r: Ritual, today: DateKey): number => {
  const logged = Object.keys(s.ritualLog).filter((d) => s.ritualLog[d][r.id]);
  const first = logged.reduce((a, d) => (d < a ? d : a), r.createdOn);
  let n = 0;
  for (let d = today; d >= first; d = addDays(d, -1)) {
    const st = ritualStatus(s, r, d);
    if (st === "done") n++;
    else if (st === "skipped" || !r.days.includes(weekday(d)) || d === today) continue;
    else break;
  }
  return n;
};

export const consistency = (s: State, r: Ritual, today: DateKey, window = 30) => {
  let due = 0;
  let done = 0;
  for (let i = 0; i < window; i++) {
    const d = addDays(today, -i);
    if (!isScheduled(r, d)) continue;
    const st = ritualStatus(s, r, d);
    if (st === "skipped" || (d === today && st !== "done")) continue;
    due++;
    if (st === "done") done++;
  }
  return { due, done, rate: due ? done / due : null };
};

/** Days in a row (ending today or yesterday) on which you earned any XP. */
export const activeStreak = (s: State, today: DateKey): number => {
  const by = xpByDay(s);
  let d = by[today] > 0 ? today : addDays(today, -1);
  let n = 0;
  while (by[d] > 0) {
    n++;
    d = addDays(d, -1);
  }
  return n;
};
