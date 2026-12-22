import type { DateKey, State } from "./types";

/** Everything recorded for one day, for the day board. */
export function dayDetails(state: State, date: DateKey) {
  const rituals = Object.entries(state.ritualLog[date] ?? {}).flatMap(([id, v]) => {
    const r = state.rituals.find((x) => x.id === id);
    return r && v.count >= r.target ? [r.title] : [];
  });
  const finished = state.calendar.filter((i) => Object.values(i.done).includes(date)).map((i) => i.title);
  const movement = state.exercise.filter((e) => e.date === date);
  const xp = Object.values(state.ledger).filter((e) => e.date === date && !e.locked).reduce((a, e) => a + e.xp, 0);
  return { rituals, finished, movement, xp };
}
