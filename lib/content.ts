import type { Category, Difficulty, Slot, Stat } from "./types";

export interface Suggestion {
  title: string;
  detail: string;
  stat: Stat;
  difficulty: Difficulty;
  slot: Slot;
}

export interface Chapter {
  id: number;
  title: string;
  character: string;
  subtitle: string;
  /** the day you would reach it if you earn exactly your daily pace */
  day: number;
  suggestions: Suggestion[];
}

const s = (title: string, detail: string, stat: Stat, difficulty: Difficulty, slot: Slot): Suggestion => ({
  title,
  detail,
  stat,
  difficulty,
  slot,
});

/** The ten chapters from your original 66-day journey, now unlocked by XP instead of check-ins. */
export const CHAPTERS: Chapter[] = [
  { id: 1, title: "The Gentle Start", character: "The Beginner", subtitle: "Make mornings feel safe and doable.", day: 1, suggestions: [
    s("Open the curtains", "Let light in. No perfect wake-up time required.", "Discipline", "tiny", "morning"),
    s("Drink a glass of water", "A simple first act of care.", "Vitality", "tiny", "morning"),
    s("Make your bed", "Or straighten one corner.", "Discipline", "tiny", "morning"),
  ] },
  { id: 2, title: "Keep a Promise", character: "The Promise Keeper", subtitle: "Add gentle care, not a whole new life.", day: 7, suggestions: [
    s("Move gently for 3 minutes", "Stretch or walk in a way that feels good.", "Vitality", "tiny", "morning"),
    s("Simple skincare + SPF", "Cleanse, moisturise, SPF.", "Radiance", "tiny", "morning"),
    s("One sentence about today", "A thought, feeling or tiny win.", "Wisdom", "tiny", "evening"),
  ] },
  { id: 3, title: "Create a Rhythm", character: "The Rhythm Builder", subtitle: "Make space for one intentional focus block.", day: 14, suggestions: [
    s("Choose tomorrow's one priority", "One thing that would make tomorrow feel meaningful.", "Wisdom", "easy", "evening"),
    s("10 minutes of focused study", "Stopping after ten is allowed.", "Intelligence", "easy", "afternoon"),
    s("Short outdoor break", "Fresh air counts.", "Vitality", "tiny", "afternoon"),
  ] },
  { id: 4, title: "Care for Your Energy", character: "The Energy Guardian", subtitle: "Recovery becomes part of the plan.", day: 21, suggestions: [
    s("Wind-down cue", "A realistic signal that your day is ending.", "Vitality", "easy", "evening"),
    s("One mindful meal break", "Sit down and eat without rushing.", "Wisdom", "tiny", "afternoon"),
    s("5-minute area reset", "Desk, bag, bedside table or one shelf.", "Discipline", "easy", "evening"),
  ] },
  { id: 5, title: "Make Space to Grow", character: "The Curious Self", subtitle: "Add curiosity and self-care.", day: 28, suggestions: [
    s("One personal-care ritual", "Hair care, skincare or a restful shower.", "Radiance", "easy", "evening"),
    s("Read or learn for 10 minutes", "A book, lecture or tutorial.", "Intelligence", "easy", "evening"),
    s("Notice what gave you energy", "One thing to repeat, one to reduce.", "Wisdom", "easy", "evening"),
  ] },
  { id: 6, title: "Build Focus", character: "The Focused Mind", subtitle: "Practise doing one thing at a time.", day: 35, suggestions: [
    s("15-minute deep-work block", "One task, notifications away.", "Intelligence", "easy", "afternoon"),
    s("One DSA or project step", "One problem, concept or commit.", "Intelligence", "easy", "afternoon"),
    s("Phone away for one focus block", "Let the room help you.", "Discipline", "easy", "afternoon"),
  ] },
  { id: 7, title: "Strengthen Your Foundations", character: "The Foundation Builder", subtitle: "Build systems that make progress easier.", day: 42, suggestions: [
    s("Review a course or skill roadmap", "Pick the next concrete step.", "Intelligence", "easy", "afternoon"),
    s("Move for 20 minutes", "A recovery walk counts.", "Vitality", "easy", "anytime"),
    s("Prepare one thing for tomorrow", "Bag, outfit, notes or workspace.", "Discipline", "easy", "evening"),
  ] },
  { id: 8, title: "Become More Independent", character: "The Independent Self", subtitle: "Take ownership of your time and choices.", day: 49, suggestions: [
    s("Plan the week", "Priorities, rest and real commitments.", "Wisdom", "easy", "anytime"),
    s("One meaningful project task", "Make a small thing real.", "Intelligence", "medium", "afternoon"),
    s("Remove one distraction", "A boundary, focus mode or clear desk.", "Discipline", "easy", "anytime"),
  ] },
  { id: 9, title: "Integrate Your New Self", character: "The Integrated Self", subtitle: "Keep what works. Release what doesn't.", day: 56, suggestions: [
    s("Review and adjust your habits", "Keep, shrink, pause or replace.", "Wisdom", "easy", "anytime"),
    s("Journal about what has changed", "Look for quiet changes.", "Wisdom", "easy", "evening"),
    s("Choose one habit for next month", "One intentional addition.", "Discipline", "easy", "anytime"),
  ] },
  { id: 10, title: "Carry It Forward", character: "The Becoming", subtitle: "Turn the reset into a life you can keep living.", day: 64, suggestions: [
    s("Write to future you", "What did you learn about how you want to live?", "Wisdom", "medium", "evening"),
    s("Celebrate a real win", "A reward, rest, or time with someone you love.", "Radiance", "easy", "anytime"),
    s("Set your next 30-day intention", "A direction and one first step.", "Discipline", "medium", "anytime"),
  ] },
];

export const ARC_DAYS = 66;

export const DEFAULT_CATEGORIES: Category[] = [
  { id: "class", name: "Class", color: "#338ced", xp: 5, stat: "Intelligence" },
  { id: "assignment", name: "Assignment", color: "#e76624", xp: 30, stat: "Intelligence" },
  { id: "exam", name: "Exam / quiz", color: "#eb6263", xp: 50, stat: "Intelligence" },
  { id: "hackathon", name: "Hackathon", color: "#9887ef", xp: 60, stat: "Intelligence" },
  { id: "study", name: "Study block", color: "#00a888", xp: 15, stat: "Intelligence" },
  { id: "event", name: "Event", color: "#e24d8b", xp: 5, stat: "Radiance" },
  { id: "workout", name: "Workout", color: "#0aac23", xp: 15, stat: "Vitality" },
  { id: "personal", name: "Personal", color: "#d28e05", xp: 10, stat: "Discipline" },
];

/** Colour of goal deadlines and milestones on the calendar. */
export const GOAL_COLOR = "#8a93a6";

export const STARTER_EXTRAS: Array<Suggestion & { target?: number; unit?: string }> = [
  s("Move my body", "Any movement you enjoy.", "Vitality", "medium", "anytime"),
  { ...s("DSA practice", "Count each problem you solve.", "Intelligence", "hard", "afternoon"), target: 2, unit: "problems" },
  s("Journal / reflection", "A few honest lines.", "Wisdom", "easy", "evening"),
  s("Morning skincare + SPF", "Cleanse, moisturise, SPF.", "Radiance", "easy", "morning"),
];
