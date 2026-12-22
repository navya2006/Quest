import type { State } from "../types";

const short = (s: string) => (s.length > 40 ? `${s.slice(0, 40)}…` : s);

/** What copy `a` has that copy `b` lacks or holds differently, in words, to help choose between them. */
export const onlyIn = (a: State, b: State): string[] => {
  const out: string[] = [];
  const list = <T extends { id: string }>(kind: string, x: T[], y: T[], name: (t: T) => string) => {
    const other = new Map(y.map((t) => [t.id, JSON.stringify(t)]));
    for (const t of x) if (other.get(t.id) !== JSON.stringify(t)) out.push(`${kind}: ${short(name(t) || "untitled")}`);
  };
  const days = <T>(kind: string, x: Record<string, T>, y: Record<string, T>) => {
    for (const d of Object.keys(x).sort().reverse()) if (JSON.stringify(x[d]) !== JSON.stringify(y[d])) out.push(`${kind} on ${d}`);
  };
  list("Note", a.notes, b.notes, (n) => n.title || n.body);
  days("Check-in", a.journal, b.journal);
  days("Ritual ticks", a.ritualLog, b.ritualLog);
  list("Ritual", a.rituals, b.rituals, (r) => r.title);
  list("Goal", a.goals, b.goals, (g) => g.title);
  list("Calendar item", a.calendar, b.calendar, (i) => i.title);
  list("Course", a.courses, b.courses, (c) => c.name);
  return out;
};
