import { GOAL_COLOR } from "./content";
import { addDays, diffDays } from "./date";
import type { CalItem, DateKey, State } from "./types";

export interface Occurrence {
  key: string;
  date: DateKey;
  title: string;
  time: string;
  endTime: string;
  color: string;
  categoryId: string;
  categoryName: string;
  done: boolean;
  source: { type: "item"; item: CalItem } | { type: "milestone"; goalId: string; milestoneId: string } | { type: "goal"; goalId: string };
}

export const GOAL_CATEGORY = "goals";

/** Dates on which a (possibly weekly) item falls inside [from, to]. */
export const itemDates = (item: CalItem, from: DateKey, to: DateKey): DateKey[] => {
  if (!item.repeatUntil) return item.date >= from && item.date <= to ? [item.date] : [];
  const end = item.repeatUntil < to ? item.repeatUntil : to;
  let d = item.date;
  if (d < from) d = addDays(d, Math.ceil(diffDays(d, from) / 7) * 7);
  const out: DateKey[] = [];
  for (; d <= end; d = addDays(d, 7)) if (!item.skippedDates.includes(d)) out.push(d);
  return out;
};

/** Everything on the one calendar: your items, goal deadlines and milestone due dates. */
export const occurrences = (s: State, from: DateKey, to: DateKey): Occurrence[] => {
  const cats = new Map(s.categories.map((c) => [c.id, c]));
  const out: Occurrence[] = [];
  for (const item of s.calendar) {
    const c = cats.get(item.categoryId) ?? s.categories[0];
    const course = s.courses.find((x) => x.id === item.courseId);
    for (const date of itemDates(item, from, to)) {
      out.push({
        key: `${item.id}@${date}`,
        date,
        title: course ? `${course.code}: ${item.title}` : item.title,
        time: item.time,
        endTime: item.endTime,
        color: c.color,
        categoryId: c.id,
        categoryName: c.name,
        done: !!item.done[date],
        source: { type: "item", item },
      });
    }
  }
  const goalBase = { time: "", endTime: "", color: GOAL_COLOR, categoryId: GOAL_CATEGORY, categoryName: "Goal" };
  for (const g of s.goals) {
    if (g.status === "paused") continue;
    if (g.targetDate >= from && g.targetDate <= to)
      out.push({ ...goalBase, key: `goal:${g.id}`, date: g.targetDate, title: `Goal due: ${g.title}`, done: g.status === "done", source: { type: "goal", goalId: g.id } });
    for (const m of g.milestones) {
      if (m.due && m.due >= from && m.due <= to)
        out.push({ ...goalBase, key: `ms:${m.id}`, date: m.due, title: m.title, done: !!m.doneOn, source: { type: "milestone", goalId: g.id, milestoneId: m.id } });
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.time || "99").localeCompare(b.time || "99") || a.title.localeCompare(b.title));
};

/** Unfinished assignments and exams-style deadlines from the last 30 days. */
export const overdue = (s: State, today: DateKey): Occurrence[] =>
  occurrences(s, addDays(today, -30), addDays(today, -1)).filter(
    (o) => !o.done && (o.categoryId === "assignment" || o.source.type === "milestone"),
  );
