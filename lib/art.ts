/** Which built-in painting goes where. Anything you upload yourself wins over these. */
import type { Course, Goal, Ritual, Stat } from "./types";

export const ART = [
  "dawn", "desk", "morning", "run", "code", "journal", "care", "coins",
  "calc", "laptop", "tablet", "sketch", "planner", "polaroids", "jar", "summit", "water",
] as const;
export type ArtName = (typeof ART)[number];

export const art = (name: ArtName | "trail") => `/art/${name}.webp`;

const BY_STAT: Record<Stat, ArtName> = {
  Discipline: "planner", Intelligence: "desk", Vitality: "run", Radiance: "care", Wisdom: "journal", Wealth: "coins",
};

/* First match wins, so the narrower subjects come first. */
const BY_WORD: Array<[RegExp, ArtName]> = [
  [/\b(dsa|code|coding|leetcode|project|commit|build|program)/i, "code"],
  [/\b(skin|spf|hair|shower|care|groom)/i, "care"],
  [/\b(water|drink|hydrat)/i, "water"],
  [/\b(curtain|sunlight|sunrise)/i, "dawn"],
  [/\b(bed|wake|morning)/i, "morning"],
  [/\b(move|walk|run|gym|workout|stretch|yoga|sport|badminton|outdoor|fit)/i, "run"],
  [/\b(money|save|saving|budget|invest|earn|intern)/i, "coins"],
  [/\b(journal|sentence|reflect|write|gratitude|letter)/i, "journal"],
  [/\b(study|read|learn|lecture|course|cgpa|exam|book|focus|research)/i, "desk"],
  [/\b(plan|review|roadmap|priority|reset|tidy|prepare|phone|distraction)/i, "planner"],
];

const byWords = (text: string) => BY_WORD.find(([re]) => re.test(text))?.[1];

export const ritualArt = (r: Pick<Ritual, "title" | "stat" | "image">) => r.image ?? art(byWords(r.title) ?? BY_STAT[r.stat]);

export const goalArt = (g: Pick<Goal, "title" | "stat" | "image">) => g.image ?? art(byWords(g.title) ?? (g.stat === "Discipline" ? "summit" : BY_STAT[g.stat]));

const COURSE_ART: ArtName[] = ["sketch", "laptop", "tablet", "calc", "desk", "code", "journal", "planner"];
/** Covers go round in order, so neighbouring courses never look the same. */
export const courseArt = (c: Pick<Course, "image">, index: number) => c.image ?? art(COURSE_ART[Math.max(0, index) % COURSE_ART.length]);

export const PAGE_ART = {
  today: "dawn", goals: "summit", calendar: "morning", study: "desk", progress: "run",
  journal: "journal", money: "coins", vision: "polaroids", settings: "tablet", notes: "planner", workout: "run",
} as const satisfies Record<string, ArtName>;
export type PageKey = keyof typeof PAGE_ART;

/** Which part of each painting to keep when a wide header crops it. */
export const PAGE_FOCUS: Record<PageKey, string> = {
  today: "50% 30%", goals: "50% 12%", calendar: "50% 40%", study: "50% 55%", progress: "50% 35%",
  journal: "50% 62%", money: "50% 45%", vision: "50% 50%", settings: "50% 45%", notes: "50% 12%", workout: "50% 35%",
};
