import { describe, expect, it } from "vitest";
import * as A from "../lib/actions";
import { itemDates, occurrences, overdue } from "../lib/calendar";
import { CHAPTERS } from "../lib/content";
import { addDays, addMonths, diffDays, monthGrid, toKey, fromKey, weekday, weekStart } from "../lib/date";
import { activeStreak, arcInfo, arcXp, pastArcSummary, chapterThreshold, levelFloor, levelFor, streak, suggestPace, totalXp, walletXp, statXp, consistency } from "../lib/game";
import { goalPace, goalProgress, metricValue } from "../lib/goals";
import { neededFor, standing } from "../lib/grades";
import { fromLegacy } from "../lib/legacy";
import { emptyState, looksLikeBackup, normalize } from "../lib/state";
import { load, STORAGE_KEY } from "../lib/storage";
import { linksIn, searchNotes } from "../lib/notes";
import { dayDetails } from "../lib/day";
import type { CalItem, Goal, Ritual, State } from "../lib/types";

const TODAY = "2027-03-10"; // a Wednesday
const ritual = (p: Partial<Ritual> = {}): Ritual => ({ id: "r1", title: "Read", slot: "anytime", days: [0, 1, 2, 3, 4, 5, 6], difficulty: "easy", stat: "Wisdom", target: 1, unit: "", createdOn: "2027-01-01", ...p });
const goal = (p: Partial<Goal> = {}): Goal => ({ id: "g1", title: "Solve 300", why: "", stat: "Intelligence", startDate: "2027-01-01", targetDate: "2027-12-31", status: "active", milestones: [], ...p });
const item = (p: Partial<CalItem> = {}): CalItem => ({ id: "c1", title: "Lab 1", categoryId: "assignment", date: TODAY, time: "", endTime: "", notes: "", skippedDates: [], done: {}, ...p });
const base = (): State => ({ ...emptyState(TODAY), arc: { number: 1, startDate: "2027-03-01", pace: 50 } });

describe("dates", () => {
  it("keeps the local day (the old app shifted it in India)", () => {
    expect(toKey(new Date(2027, 0, 15))).toBe("2027-01-15");
    expect(toKey(new Date(2027, 0, 1, 0, 30))).toBe("2027-01-01");
    expect(toKey(fromKey("2027-12-31"))).toBe("2027-12-31");
  });
  it("does arithmetic across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(diffDays("2027-01-01", "2027-03-07")).toBe(65);
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-01");
    expect(weekday("2027-03-10")).toBe(2);
    expect(weekStart("2027-03-14")).toBe("2027-03-08");
    const g = monthGrid("2027-03-10");
    expect(g).toHaveLength(42);
    expect(g[0]).toBe("2027-03-01");
  });
});

describe("XP can't be farmed", () => {
  it("pays once per ritual per day and takes it back on untick", () => {
    let s = A.saveRitual(base(), ritual(), TODAY);
    for (let i = 0; i < 5; i++) {
      s = A.setRitualCount(s, TODAY, "r1", 1, TODAY);
      s = A.setRitualCount(s, TODAY, "r1", 0, TODAY);
    }
    expect(totalXp(s)).toBe(0);
    s = A.setRitualCount(s, TODAY, "r1", 1, TODAY);
    s = A.setRitualCount(s, TODAY, "r1", 1, TODAY);
    expect(totalXp(s)).toBe(10);
    expect(statXp(s).Wisdom).toBe(10);
  });
  it("pays a counted ritual only when the target is reached", () => {
    let s = A.saveRitual(base(), ritual({ target: 3 }), TODAY);
    s = A.setRitualCount(s, TODAY, "r1", 2, TODAY);
    expect(totalXp(s)).toBe(0);
    s = A.setRitualCount(s, TODAY, "r1", 3, TODAY);
    expect(totalXp(s)).toBe(10);
    s = A.setRitualCount(s, TODAY, "r1", 9, TODAY);
    expect(totalXp(s)).toBe(10);
  });
  it("refuses the future and anything older than a week", () => {
    const s = A.saveRitual(base(), ritual(), TODAY);
    expect(totalXp(A.setRitualCount(s, addDays(TODAY, 1), "r1", 1, TODAY))).toBe(0);
    expect(totalXp(A.setRitualCount(s, addDays(TODAY, -8), "r1", 1, TODAY))).toBe(0);
    expect(totalXp(A.setRitualCount(s, addDays(TODAY, -7), "r1", 1, TODAY))).toBe(10);
  });
  it("keeps earned XP when a ritual is stopped, and re-checks today when its target changes", () => {
    let s = A.saveRitual(base(), ritual(), TODAY);
    s = A.setRitualCount(s, TODAY, "r1", 1, TODAY);
    expect(totalXp(A.archiveRitual(s, "r1", TODAY))).toBe(10);
    s = A.saveRitual(s, ritual({ target: 5 }), TODAY);
    expect(totalXp(s)).toBe(0);
  });
  it("cannot attend a future class, can finish an assignment early", () => {
    let s = A.saveItem(base(), item({ id: "cls", categoryId: "class", date: addDays(TODAY, 3) }));
    s = A.saveItem(s, item({ date: addDays(TODAY, 3) }));
    s = A.toggleItemDone(s, "cls", addDays(TODAY, 3), TODAY);
    expect(totalXp(s)).toBe(0);
    s = A.toggleItemDone(s, "c1", addDays(TODAY, 3), TODAY);
    expect(totalXp(s)).toBe(30);
    s = A.toggleItemDone(s, "c1", addDays(TODAY, 3), TODAY);
    expect(totalXp(s)).toBe(0);
  });
  it("does not pay twice when a finished item is moved to another date", () => {
    let s = A.saveItem(base(), item());
    s = A.toggleItemDone(s, "c1", TODAY, TODAY);
    s = A.saveItem(s, { ...s.calendar[0], date: addDays(TODAY, 2) });
    expect(s.calendar[0].done[addDays(TODAY, 2)]).toBe(TODAY);
    expect(totalXp(s)).toBe(30);
    s = A.toggleItemDone(s, "c1", addDays(TODAY, 2), TODAY);
    expect(totalXp(s)).toBe(0);
  });
  it("pays once a day for journal, movement and money, and removes it with the last entry", () => {
    let s = base();
    s = A.saveJournal(s, TODAY, { mood: 4, note: "", gratitude: "" }, TODAY);
    s = A.saveJournal(s, TODAY, { mood: 5, note: "x", gratitude: "y" }, TODAY);
    expect(totalXp(s)).toBe(10);
    s = A.saveJournal(s, TODAY, { mood: 0, note: " ", gratitude: "" }, TODAY);
    expect(totalXp(s)).toBe(0);
    s = A.addExercise(s, { id: "a", date: TODAY, activity: "walk", minutes: 10, intensity: "Light" }, TODAY);
    s = A.addExercise(s, { id: "b", date: TODAY, activity: "run", minutes: 10, intensity: "Light" }, TODAY);
    expect(totalXp(s)).toBe(15);
    s = A.removeExercise(s, "a");
    expect(totalXp(s)).toBe(15);
    s = A.removeExercise(s, "b");
    expect(totalXp(s)).toBe(0);
    s = A.addMoney(s, { id: "m", date: TODAY, title: "tea", amount: 20, type: "Expense", category: "" }, TODAY);
    expect(totalXp(s)).toBe(5);
    expect(totalXp(A.removeMoney(s, "m"))).toBe(0);
  });
  it("spends rewards from a wallet without lowering level", () => {
    let s = base();
    s.ledger = { x: { date: TODAY, xp: 600, stat: "Discipline", label: "" } };
    s = A.redeem(s, "rw-cafe", TODAY);
    expect(walletXp(s)).toBe(100);
    expect(totalXp(s)).toBe(600);
    expect(A.redeem(s, "rw-cafe", TODAY)).toBe(s);
  });
});

describe("chapters and levels", () => {
  it("unlocks chapters from XP, matching the old day schedule at exactly the daily pace", () => {
    const s = base();
    expect(arcInfo(s, TODAY).chapter.id).toBe(1);
    s.ledger = { x: { date: TODAY, xp: chapterThreshold(50, 1) - 1, stat: "Discipline", label: "" } };
    expect(arcInfo(s, TODAY).chapter.id).toBe(1);
    s.ledger.x.xp += 1;
    expect(arcInfo(s, TODAY).chapter.id).toBe(2);
    s.ledger.x.xp = 50 * 63;
    expect(arcInfo(s, TODAY).chapter.id).toBe(CHAPTERS.length);
    s.ledger.x.xp = 50 * 66;
    expect(arcInfo(s, TODAY).complete).toBe(true);
    expect(arcInfo(s, TODAY).progress).toBe(1);
  });
  it("counts only XP earned inside the arc", () => {
    const s = base();
    s.ledger = {
      before: { date: "2027-02-28", xp: 500, stat: "Discipline", label: "" },
      inside: { date: "2027-03-01", xp: 40, stat: "Discipline", label: "" },
      imported: { date: "2027-03-02", xp: 900, stat: "Discipline", label: "", locked: true },
    };
    expect(arcXp(s)).toBe(40);
    expect(totalXp(s)).toBe(1440);
  });
  it("shows days to go before the start date and caps at 66", () => {
    const s = base();
    s.arc.startDate = "2027-03-15";
    expect(arcInfo(s, TODAY)).toMatchObject({ day: 0, daysUntilStart: 5, over: false });
    s.arc.startDate = TODAY;
    expect(arcInfo(s, TODAY)).toMatchObject({ day: 1, daysUntilStart: 0 });
    s.arc.startDate = "2026-01-01";
    expect(arcInfo(s, TODAY)).toMatchObject({ day: 66, over: true });
  });
  it("archives the arc when a new one starts", () => {
    const s = base();
    s.ledger = { a: { date: "2027-03-02", xp: 80, stat: "Discipline", label: "" } };
    const n = A.startNewArc(s, TODAY, 70, TODAY);
    expect(n.arc).toEqual({ number: 2, startDate: TODAY, pace: 70 });
    expect(n.pastArcs).toEqual([{ number: 1, startDate: "2027-03-01", endDate: "2027-03-09", pace: 50 }]);
    expect(pastArcSummary(n, n.pastArcs[0])).toEqual({ xp: 80, chapter: 1 });
    expect(totalXp(n)).toBe(80);
  });
  it("has a level curve with no gaps", () => {
    for (let l = 1; l < 60; l++) {
      expect(levelFor(levelFloor(l)).level).toBe(l);
      expect(levelFor(levelFloor(l + 1) - 1).level).toBe(l);
    }
  });
  it("suggests a sensible pace", () => {
    expect(suggestPace([])).toBe(40);
    expect(suggestPace(Array(5).fill({ difficulty: "medium", days: [0, 1, 2, 3, 4, 5, 6] }))).toBe(80);
  });
});

describe("streaks", () => {
  it("ignores skipped days, unscheduled days and an unfinished today", () => {
    let s = A.saveRitual(base(), ritual({ days: [0, 1, 2, 3, 4] }), TODAY);
    for (const d of ["2027-03-04", "2027-03-05", "2027-03-09"]) s = A.setRitualCount(s, d, "r1", 1, TODAY);
    s = A.setRitualSkipped(s, "2027-03-08", "r1", true, TODAY);
    expect(streak(s, s.rituals[0], TODAY)).toBe(3);
    s = A.setRitualCount(s, TODAY, "r1", 1, TODAY);
    expect(streak(s, s.rituals[0], TODAY)).toBe(4);
    expect(activeStreak(s, TODAY)).toBe(2);
  });
  it("breaks on a missed day", () => {
    let s = A.saveRitual(base(), ritual(), TODAY);
    s = A.setRitualCount(s, addDays(TODAY, -2), "r1", 1, TODAY);
    expect(streak(s, s.rituals[0], TODAY)).toBe(0);
    expect(consistency(s, { ...s.rituals[0], createdOn: addDays(TODAY, -3) }, TODAY)).toMatchObject({ due: 3, done: 1 });
  });
});

describe("goals", () => {
  it("adds linked ritual counts to the number, from the start date", () => {
    let s = A.saveGoal(base(), goal({ metric: { target: 10, unit: "problems", entries: [] } }));
    s = A.saveRitual(s, ritual({ target: 2, goalId: "g1" }), TODAY);
    s = A.setRitualCount(s, TODAY, "r1", 2, TODAY);
    s = A.logProgress(s, "g1", 3, TODAY);
    expect(metricValue(s, s.goals[0])).toBe(5);
    expect(goalProgress(s, s.goals[0])).toBe(0.5);
    expect(totalXp(s)).toBe(20);
    s = A.removeProgress(s, "g1", s.goals[0].metric!.entries[0].id);
    expect(totalXp(s)).toBe(10);
  });
  it("measures a counted goal by its number, not by ticked milestones", () => {
    const g = goal({ metric: { target: 300, unit: "p", entries: [{ id: "e", date: TODAY, amount: 13 }] }, milestones: [{ id: "m", title: "a", doneOn: TODAY }] });
    expect(goalProgress({ ...base(), goals: [g] }, g)).toBeCloseTo(13 / 300);
    const full = goal({ metric: { target: 10, unit: "p", entries: [{ id: "e", date: TODAY, amount: 10 }] }, milestones: [{ id: "m", title: "a" }] });
    expect(goalProgress({ ...base(), goals: [full] }, full)).toBe(0.99);
  });
  it("judges pace against the dates", () => {
    const s = base();
    const g = goal({ metric: { target: 100, unit: "x", entries: [{ id: "e", date: TODAY, amount: 5 }] } });
    expect(goalPace({ ...s, goals: [g] }, g, "2027-07-01").label).toBe("behind");
    expect(goalPace({ ...s, goals: [g] }, g, "2027-01-01").label).toBe("ahead");
    expect(goalPace({ ...s, goals: [g] }, g, "2028-01-02").label).toBe("overdue");
    expect(goalPace({ ...s, goals: [g] }, g, "2026-12-22").label).toBe("upcoming");
    expect(goalPace({ ...s, goals: [g] }, g, "2027-12-25").perWeek).toBe(95);
  });
  it("pays the completion bonus only for finished work, once", () => {
    let s = A.saveGoal(base(), goal({ milestones: [{ id: "m1", title: "a" }] }));
    s = A.setGoalStatus(s, "g1", "done", TODAY);
    expect(totalXp(s)).toBe(0);
    s = A.setGoalStatus(s, "g1", "active", TODAY);
    s = A.toggleMilestone(s, "g1", "m1", TODAY);
    s = A.setGoalStatus(s, "g1", "done", TODAY);
    s = A.setGoalStatus(s, "g1", "done", TODAY);
    expect(totalXp(s)).toBe(250);
    s = A.setGoalStatus(s, "g1", "active", TODAY);
    expect(totalXp(s)).toBe(50);
  });
  it("unlinks rituals when a goal is deleted", () => {
    let s = A.saveGoal(base(), goal());
    s = A.saveRitual(s, ritual({ goalId: "g1" }), TODAY);
    s = A.deleteGoal(s, "g1");
    expect(s.rituals[0].goalId).toBeUndefined();
  });
});

describe("calendar", () => {
  it("repeats weekly inside the window and honours removed dates", () => {
    const i = item({ date: "2027-03-01", repeatUntil: "2027-03-29", skippedDates: ["2027-03-15"] });
    expect(itemDates(i, "2027-03-08", "2027-04-30")).toEqual(["2027-03-08", "2027-03-22", "2027-03-29"]);
    expect(itemDates(i, "2027-02-01", "2027-02-28")).toEqual([]);
  });
  it("merges goal dates and milestones, sorted by date and time", () => {
    let s = A.saveGoal(base(), goal({ targetDate: "2027-03-12", milestones: [{ id: "m1", title: "Half way", due: "2027-03-11" }] }));
    s = A.saveItem(s, item({ time: "14:00" }));
    s = A.saveItem(s, item({ id: "c2", title: "Early", time: "09:00" }));
    expect(occurrences(s, TODAY, "2027-03-31").map((o) => o.title)).toEqual(["Early", "Lab 1", "Half way", "Goal due: Solve 300"]);
    expect(overdue(s, "2027-03-13").map((o) => o.title).sort()).toEqual(["Early", "Half way", "Lab 1"]);
  });
  it("removes one occurrence or the series, and falls back to Personal when a type is deleted", () => {
    let s = A.saveItem(base(), item({ categoryId: "study", repeatUntil: "2027-04-07" }));
    expect(occurrences(A.deleteItem(s, "c1", "2027-03-17"), TODAY, "2027-03-24").map((o) => o.date)).toEqual([TODAY, "2027-03-24"]);
    expect(A.deleteItem(s, "c1").calendar).toHaveLength(0);
    s = A.deleteCategory(s, "study");
    expect(s.calendar[0].categoryId).toBe("personal");
    expect(A.deleteCategory(s, "assignment")).toBe(s);
  });
});

describe("grades", () => {
  it("computes standing and the score still needed", () => {
    const c = [
      { id: "1", name: "Mid", weight: 20, score: 40, total: 50 },
      { id: "2", name: "End", weight: 35, score: null, total: 100 },
      { id: "3", name: "Rest", weight: 45, score: null, total: 100 },
    ];
    expect(standing(c)).toMatchObject({ secured: 16, average: 80, totalWeight: 100 });
    expect(neededFor(80, c)).toBeCloseTo(80);
    expect(standing([{ id: "1", name: "q", weight: 0, score: 9, total: 10 }]).average).toBe(90);
    expect(standing([]).average).toBeNull();
  });
});

describe("saved data", () => {
  const memory = (init: Record<string, string> = {}) => {
    const m = new Map(Object.entries(init));
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), clear: () => m.clear(), key: () => null, get length() { return m.size; }, map: m } as unknown as Storage & { map: Map<string, string> };
  };
  it("round-trips without loss", () => {
    let s = A.saveRitual(base(), ritual({ goalId: "g1" }), TODAY);
    s = A.saveGoal(s, goal({ metric: { target: 5, unit: "x", entries: [] }, milestones: [{ id: "m", title: "t", due: TODAY }] }));
    s = A.saveItem(s, item({ repeatUntil: "2027-05-01" }));
    s = A.toggleItemDone(s, "c1", TODAY, TODAY);
    s = A.setRitualCount(s, TODAY, "r1", 1, TODAY);
    const back = normalize(JSON.parse(JSON.stringify(s)), TODAY);
    expect(JSON.parse(JSON.stringify(back))).toEqual(JSON.parse(JSON.stringify(s)));
  });
  it("survives junk", () => {
    for (const junk of [null, 5, "x", [], { rituals: [null, 3, { title: "" }], goals: "no", ledger: { a: { date: "bad" } }, calendar: [{ title: "x" }], profile: { avatar: "javascript:alert(1)" } }]) {
      const s = normalize(junk, TODAY);
      expect(s.rituals).toEqual([]);
      expect(s.calendar).toEqual([]);
      expect(totalXp(s)).toBe(0);
      expect(s.profile.avatar).toBeUndefined();
    }
    expect(looksLikeBackup({})).toBe(false);
    expect(looksLikeBackup(emptyState())).toBe(true);
  });
  it("keeps a copy of unreadable data instead of overwriting it", () => {
    const st = memory({ [STORAGE_KEY]: "{broken" });
    expect(load(st, TODAY).notice).toMatch(/could not be read/);
    expect([...st.map.keys()].some((k) => k.startsWith(`${STORAGE_KEY}:damaged-`))).toBe(true);
  });
  it("imports the previous version without double-counting XP or touching the old keys", () => {
    const v07 = JSON.stringify({
      routines: [{ id: "r2", title: "Move my body", category: "Vitality", xp: 20, active: true }],
      routineLogs: ["2027-03-08|r2"],
      calendar: [{ id: "1", title: "Hack", date: "2027-04-01", time: "10:00", kind: "Hackathon", notes: "", done: false }],
      grades: [{ id: "g", course: "CSD311", assessment: "Midsem", score: 40, total: 50, date: TODAY }],
      rewards: [{ id: "rw1", title: "Cafe", cost: 120 }], claimed: ["rw1"],
      xp: 200, stats: { Vitality: 150, Intelligence: 50 }, journal: [{ date: "2027-03-01", mood: 4, note: "hi" }], money: [], vision: [], exercise: [], reset66: {},
    });
    const v05 = JSON.stringify({
      tasks: [{ id: "lc", title: "Solve LeetCode problems", category: "Projects & Skills", xp: 30, target: 2 }, { id: "task-1", title: "Sketch", category: "Personal", xp: 10, target: 1 }],
      history: [], xp: 90,
      events: [{ id: "e1", title: "Quiz", date: "2027-03-20", time: "09:00", kind: "Deadline" }],
      goals: [{ id: 13, title: "Build a personal AI project", steps: ["a"] }, { id: 99, title: "Read 24 books", area: "Personal", deadline: "Apr 20, 2027", plan: [{ label: "Week 1 · Build the baseline", items: ["10 push-ups"] }] }],
    });
    const st = memory({ "life-rpg-v07": v07, "life-rpg-v05": v05 });
    const loaded = load(st, TODAY);
    expect(loaded.notice).toMatch(/imported/);
    expect([totalXp(loaded.state), walletXp(loaded.state)]).toEqual([0, 0]); // everyone starts at zero
    // the conversion underneath still carries the history over faithfully
    const s = normalize(fromLegacy(v07, v05, TODAY), TODAY);
    expect(s.rituals.map((r) => r.title).sort()).toEqual(["Move my body", "Sketch"]);
    expect(s.calendar.map((c) => [c.title, c.categoryId])).toEqual([["Hack", "hackathon"], ["Quiz", "assignment"]]);
    expect(s.goals).toHaveLength(1);
    expect(s.goals[0]).toMatchObject({ title: "Read 24 books", targetDate: "2027-04-20", milestones: [] });
    expect(totalXp(s)).toBe(320);
    expect(walletXp(s)).toBe(200);
    expect(s.courses[0].components[0]).toMatchObject({ score: 40, total: 50, weight: 0 });
    // an imported tick cannot be turned into extra XP
    let t = A.setRitualCount(s, "2027-03-08", s.rituals[0].id, 0, TODAY);
    t = A.setRitualCount(t, "2027-03-08", s.rituals[0].id, 1, TODAY);
    expect(totalXp(t)).toBe(320);
    expect(st.map.get("life-rpg-v07")).toBe(v07);
    expect(st.map.get("life-rpg-v05")).toBe(v05);
  });
  it("resets XP once, keeps everything else and a copy of what was there", () => {
    let before = base();
    before.profile = { ...before.profile, theme: "night", onboarded: true };
    before.rituals = [ritual()];
    before.calendar = [item()];
    before = A.setRitualCount(before, TODAY, "r1", 1, TODAY);
    before = A.toggleItemDone(before, "c1", TODAY, TODAY);
    before.redemptions = [{ id: "x", title: "Cafe", cost: 5, date: TODAY }];
    const old = JSON.parse(JSON.stringify({ ...before, covers: undefined }));
    const st = memory({ [STORAGE_KEY]: JSON.stringify(old) });

    const first = load(st, TODAY);
    expect(first.notice).toMatch(/XP is back to 0/);
    expect(totalXp(first.state)).toBe(0);
    expect(walletXp(first.state)).toBe(0);
    expect(first.state.profile.theme).toBe("dawn");
    expect(first.state.rituals).toHaveLength(1);
    expect(first.state.ritualLog[TODAY].r1.count).toBe(1);
    expect(first.state.calendar[0].done[TODAY]).toBe(TODAY);
    expect(Object.keys(JSON.parse(st.map.get(`${STORAGE_KEY}:before-xp-reset`)!).ledger)).toHaveLength(2);

    // XP earned afterwards survives the next visit
    const earned = A.setRitualCount(A.setRitualCount(first.state, TODAY, "r1", 0, TODAY), TODAY, "r1", 1, TODAY);
    expect(totalXp(earned)).toBe(10);
    st.map.set(STORAGE_KEY, JSON.stringify(earned));
    const second = load(st, TODAY);
    expect(second.notice).toBeNull();
    expect(totalXp(second.state)).toBe(10);

    // restoring a backup made before the redesign keeps its XP
    st.map.set(STORAGE_KEY, JSON.stringify(old));
    expect(totalXp(load(st, TODAY).state)).toBe(40);
  });
  it("accepts built-in and uploaded pictures and nothing else", () => {
    const s = normalize({ covers: { today: "/art/run.webp", study: "https://evil.example/x.png", money: "data:image/jpeg;base64,AA" }, rituals: [{ id: "a", title: "A", image: "javascript:alert(1)" }, { id: "b", title: "B", image: "/art/desk.webp" }] }, TODAY);
    expect(s.covers).toEqual({ today: "/art/run.webp", money: "data:image/jpeg;base64,AA" });
    expect(s.rituals.map((r) => r.image)).toEqual([undefined, "/art/desk.webp"]);
  });
  it("remembers which chapter a ritual is listed under, and drops nonsense", () => {
    const s = normalize({ rituals: [{ id: "a", title: "A", chapter: 1 }, { id: "b", title: "B", chapter: 99 }, { id: "c", title: "C", chapter: "2" }] }, TODAY);
    expect(s.rituals.map((r) => r.chapter)).toEqual([1, undefined, undefined]);
  });
  it("starts clean when there is nothing to import", () => {
    expect(fromLegacy(null, null, TODAY)).toBeNull();
    expect(fromLegacy("{bad", null, TODAY)).toBeNull();
  });
});

describe("notes", () => {
  const note = (id: string, body: string, extra = {}) => ({ id, title: "", body, updatedOn: TODAY, ...extra });
  it("saves, edits, sorts, searches and deletes", () => {
    let s = A.saveNote(base(), note("a", "buy a lamp"), TODAY);
    s = A.saveNote(s, note("b", "idea: study app"), TODAY);
    s = A.saveNote(s, note("a", "buy a desk lamp", { pinned: true }), addDays(TODAY, 1));
    expect(searchNotes(s.notes, "").map((n) => n.id)).toEqual(["a", "b"]);
    expect(searchNotes(s.notes, "STUDY").map((n) => n.id)).toEqual(["b"]);
    expect(s.notes).toHaveLength(2);
    expect(A.saveNote(s, note("a", "  "), TODAY)).toBe(s); // emptied notes are not overwritten
    expect(A.deleteNote(s, "a").notes.map((n) => n.id)).toEqual(["b"]);
    expect(totalXp(s)).toBe(0);
  });
  it("survives a backup round trip and drops empty or unsafe content", () => {
    const s = normalize({ notes: [note("a", "hello"), note("b", ""), note("c", "x", { image: "javascript:alert(1)" })] }, TODAY);
    expect(s.notes.map((n) => [n.id, n.image])).toEqual([["a", undefined], ["c", undefined]]);
    expect(normalize(JSON.parse(JSON.stringify(s)), TODAY).notes).toEqual(s.notes);
    expect(normalize({}, TODAY).notes).toEqual([]);
  });
  it("finds only web links", () => {
    expect(linksIn("see https://example.com/a?b=1, (http://x.org) and javascript:alert(1)")).toEqual(["https://example.com/a?b=1", "http://x.org"]);
  });
});

describe("day board", () => {
  it("collects what was recorded on one day and nothing from others", () => {
    let s = A.addExercise(base(), { id: "x1", date: TODAY, activity: "Walk", minutes: 20, intensity: "Light" }, TODAY);
    s = A.addExercise(s, { id: "x2", date: addDays(TODAY, -1), activity: "Gym", minutes: 40, intensity: "Intense" }, TODAY);
    s = A.saveJournal(s, TODAY, { mood: 4, note: "fine", gratitude: "" }, TODAY);
    const d = dayDetails(s, TODAY);
    expect(d.movement.map((e) => e.activity)).toEqual(["Walk"]);
    expect(d.xp).toBe(25);
    expect(dayDetails(s, addDays(TODAY, -3))).toEqual({ rituals: [], finished: [], movement: [], xp: 0 });
  });
});
