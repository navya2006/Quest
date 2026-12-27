export const STATS = ["Discipline", "Intelligence", "Vitality", "Radiance", "Wisdom", "Wealth"] as const;
export type Stat = (typeof STATS)[number];

export const SLOTS = ["morning", "afternoon", "evening", "anytime"] as const;
export type Slot = (typeof SLOTS)[number];

export type Difficulty = "tiny" | "easy" | "medium" | "hard";
export const DIFFICULTY_XP: Record<Difficulty, number> = { tiny: 5, easy: 10, medium: 20, hard: 35 };

export type ThemeName = "night" | "dawn" | "rose";

/** All dates are local calendar days written as YYYY-MM-DD. */
export type DateKey = string;

export interface Ritual {
  id: string;
  title: string;
  slot: Slot;
  /** 0 = Monday … 6 = Sunday */
  days: number[];
  difficulty: Difficulty;
  stat: Stat;
  /** how many times it has to be counted to be complete (1 = simple tick) */
  target: number;
  unit: string;
  /** linked goal; if that goal counts a number, every count here adds to it */
  goalId?: string;
  /** the arc chapter it is listed under in My arc (1 to 10) */
  chapter?: number;
  /** an uploaded picture (data URL) or one of the built-in ones (/art/name.webp) */
  image?: string;
  createdOn: DateKey;
  archivedOn?: DateKey;
}

export interface RitualDay {
  count: number;
  skipped?: boolean;
}

export interface Milestone {
  id: string;
  title: string;
  due?: DateKey;
  doneOn?: DateKey;
}

export interface Goal {
  id: string;
  title: string;
  why: string;
  stat: Stat;
  startDate: DateKey;
  targetDate: DateKey;
  status: "active" | "paused" | "done";
  metric?: { target: number; unit: string; entries: { id: string; date: DateKey; amount: number }[] };
  milestones: Milestone[];
  image?: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  xp: number;
  stat: Stat;
}

export interface CalItem {
  id: string;
  title: string;
  categoryId: string;
  date: DateKey;
  time: string;
  endTime: string;
  courseId?: string;
  notes: string;
  /** weekly repetition, inclusive of `until` */
  repeatUntil?: DateKey;
  /** occurrences removed from a repeating item */
  skippedDates: DateKey[];
  /** occurrence date -> day it was ticked off */
  done: Record<DateKey, DateKey>;
  inProgress?: boolean;
}

export interface Component {
  id: string;
  name: string;
  /** percentage points of the course grade */
  weight: number;
  score: number | null;
  total: number;
}

export interface Course {
  id: string;
  code: string;
  name: string;
  image?: string;
  components: Component[];
}

export interface JournalEntry {
  mood: number; // 0 = not set, 1..5
  note: string;
  gratitude: string;
}

export interface Exercise {
  id: string;
  date: DateKey;
  activity: string;
  minutes: number;
  intensity: string;
}

export interface MoneyEntry {
  id: string;
  date: DateKey;
  title: string;
  amount: number;
  type: "Expense" | "Income" | "Saving" | "Withdrawal";
  category: string;
  /** the savings goal this money went into or came out of */
  pot?: string;
}

/** Money held on behalf of a club. Never part of your own totals. */
export interface ClubEntry {
  id: string;
  date: DateKey;
  type: "in" | "out";
  who: string;
  purpose: string;
  amount: number;
}

export const WORKOUT_KINDS = ["strength", "dance", "aerobics", "yoga", "hiit", "core"] as const;
export type WorkoutKind = (typeof WORKOUT_KINDS)[number];
/** The usual length of a session at each step. */
export const STEP_MINUTES = [10, 12, 14, 16, 18, 20, 22, 25, 27, 30];

export interface Level {
  /** how far up this type you are, from 1 */
  step: number;
  /** good days done on this step */
  wins: number;
}

export interface WorkoutSession {
  id: string;
  date: DateKey;
  kind: WorkoutKind;
  minutes: number;
  step: number;
  exerciseId: string;
  /** the level before this session, kept when it moved you on, so it can be undone */
  before?: Level;
  /** this session is the one that ticked the daily ritual */
  ticked?: boolean;
  /** only on sessions logged by the first version, which added to the goal directly */
  goalId?: string;
  goalEntry?: string;
}

export interface Workout {
  levels: Partial<Record<WorkoutKind, Level>>;
  sessions: WorkoutSession[];
  /** the "Move today" ritual that ticks itself */
  ritualId?: string;
  goalId?: string;
}

export interface SavingsPot {
  id: string;
  name: string;
  target: number;
  due: DateKey;
}

export const NOTE_COLORS = [["Butter", "#fde9a8"], ["Pink", "#f9cfe0"], ["Lavender", "#ddd0f7"], ["Mint", "#cdeedb"], ["Sky", "#cfe4fb"], ["Peach", "#ffd9c2"]] as const;

export interface VisionCard {
  id: string;
  title: string;
  description: string;
  image?: string;
  color?: string;
  /** Width on the board: 1 small (the default), 2 medium, 3 large. */
  size?: number;
}

export interface Note {
  id: string;
  title: string;
  body: string;
  image?: string;
  pinned?: boolean;
  updatedOn: DateKey;
}

export interface Reward {
  id: string;
  title: string;
  cost: number;
}

export interface Redemption {
  id: string;
  title: string;
  cost: number;
  date: DateKey;
}

export interface Review {
  wins: string;
  hard: string;
  change: string;
  savedOn: DateKey;
}

export interface XpEntry {
  date: DateKey;
  xp: number;
  stat: Stat;
  label: string;
  /** imported history: cannot be removed or re-awarded */
  locked?: boolean;
}

export interface Arc {
  number: number;
  startDate: DateKey;
  /** daily XP the chapter thresholds are built from */
  pace: number;
}

export interface PastArc {
  number: number;
  startDate: DateKey;
  endDate: DateKey;
  pace: number;
}

export interface State {
  version: 1;
  profile: { name: string; theme: ThemeName; avatar?: string; onboarded: boolean };
  arc: Arc;
  pastArcs: PastArc[];
  rituals: Ritual[];
  ritualLog: Record<DateKey, Record<string, RitualDay>>;
  goals: Goal[];
  categories: Category[];
  calendar: CalItem[];
  courses: Course[];
  journal: Record<DateKey, JournalEntry>;
  exercise: Exercise[];
  money: MoneyEntry[];
  pots: SavingsPot[];
  club: ClubEntry[];
  workout: Workout;
  /** glasses of water per day */
  water: Record<DateKey, number>;
  vision: VisionCard[];
  rewards: Reward[];
  redemptions: Redemption[];
  reviews: Record<DateKey, Review>; // keyed by the Monday of the week
  ledger: Record<string, XpEntry>;
  /** page banners you have replaced, keyed by page */
  covers: Record<string, string>;
  /** share of each month's income to put aside, 0 to 100 */
  savePercent: number;
  notes: Note[];
}
