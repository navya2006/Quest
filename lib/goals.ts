import { diffDays } from "./date";
import type { DateKey, Goal, State } from "./types";

/** Counted amount = what you logged by hand + counts from rituals linked to the goal. */
export const metricValue = (s: State, g: Goal): number => {
  if (!g.metric) return 0;
  let sum = g.metric.entries.reduce((a, e) => a + e.amount, 0);
  const linked = new Set(s.rituals.filter((r) => r.goalId === g.id).map((r) => r.id));
  if (linked.size) {
    for (const [date, day] of Object.entries(s.ritualLog)) {
      if (date < g.startDate) continue;
      for (const [id, v] of Object.entries(day)) if (linked.has(id)) sum += v.count;
    }
  }
  return Math.max(0, Math.round(sum * 100) / 100);
};

/**
 * 0..1. A goal that counts a number is measured by that number; its milestones are checkpoints
 * along the way. Without a number, milestones are the measure.
 */
export const goalProgress = (s: State, g: Goal): number => {
  if (g.status === "done") return 1;
  const open = g.milestones.some((m) => !m.doneOn);
  if (g.metric && g.metric.target > 0) {
    const counted = Math.min(1, metricValue(s, g) / g.metric.target);
    return counted >= 1 && open ? 0.99 : counted;
  }
  return g.milestones.length ? g.milestones.filter((m) => m.doneOn).length / g.milestones.length : 0;
};

export type Pace = "done" | "paused" | "upcoming" | "overdue" | "behind" | "on track" | "ahead" | "unmeasured";

export const goalPace = (s: State, g: Goal, today: DateKey) => {
  const progress = goalProgress(s, g);
  const span = Math.max(1, diffDays(g.startDate, g.targetDate));
  const expected = Math.max(0, Math.min(1, diffDays(g.startDate, today) / span));
  const daysLeft = diffDays(today, g.targetDate);
  let label: Pace;
  if (g.status === "done") label = "done";
  else if (g.status === "paused") label = "paused";
  else if (!g.metric && !g.milestones.length) label = "unmeasured";
  else if (progress >= 1) label = "ahead";
  else if (daysLeft < 0) label = "overdue";
  else if (today < g.startDate) label = "upcoming";
  else if (progress >= expected + 0.05) label = "ahead";
  else if (progress >= expected - 0.1) label = "on track";
  else label = "behind";

  let perWeek: number | null = null;
  if (g.metric && g.status === "active") {
    const remaining = g.metric.target - metricValue(s, g);
    const from = today < g.startDate ? g.startDate : today;
    const weeks = Math.max(1, (diffDays(from, g.targetDate) + 1) / 7);
    if (remaining > 0 && daysLeft >= 0) perWeek = Math.ceil((remaining / weeks) * 10) / 10;
  }
  return { progress, expected, daysLeft, label, perWeek };
};
