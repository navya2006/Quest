/* The sums behind the Money page. */
import { diffDays } from "./date";
import type { ClubEntry, DateKey, MoneyEntry, SavingsPot } from "./types";

const paise = (n: number) => Math.round(n * 100) / 100;

export const rupees = (n: number) => `${n < 0 ? "−" : ""}₹${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** Marks money that left savings because it was spent, as opposed to going back to spending money. */
export const FROM_SAVINGS = "Savings goal";

export type MonthSummary = ReturnType<typeof monthSummary>;

export function monthSummary(entries: MoneyEntry[], savePercent: number) {
  const sum = (t: MoneyEntry["type"]) => paise(entries.filter((m) => m.type === t).reduce((a, m) => a + m.amount, 0));
  const income = sum("Income");
  const spent = sum("Expense");
  const saved = sum("Saving");
  const withdrawn = sum("Withdrawal");
  const left = paise(income - spent - saved + withdrawn);
  const target = Math.round((income * savePercent) / 100);
  // Money taken back no longer counts as saved. Spending what you saved for does not undo the saving.
  const takenBack = paise(entries.filter((m) => m.type === "Withdrawal" && m.category !== FROM_SAVINGS).reduce((a, m) => a + m.amount, 0));
  const kept = Math.max(0, paise(saved - takenBack));
  const toSave = Math.max(0, paise(target - kept));
  /** How much of that there is actually money for. */
  const canMove = Math.max(0, Math.min(toSave, left));
  /** What can be spent without eating into the savings target. */
  const spendable = Math.max(0, paise(left - toSave));
  return { income, spent, saved, withdrawn, kept, left, target, toSave, canMove, spendable };
}

/** What the savings pot holds: everything moved in, less everything taken out. */
export function savingsBalance(entries: MoneyEntry[]) {
  const { saved, withdrawn } = monthSummary(entries, 0);
  return paise(saved - withdrawn);
}

/** What is in one goal, or in general savings when no goal is given. */
export const potBalance = (entries: MoneyEntry[], pot?: string) => savingsBalance(entries.filter((m) => m.pot === pot));

/** How one savings goal is doing, and what to put in each week to reach it in time. */
export function potStatus(pot: SavingsPot, entries: MoneyEntry[], today: DateKey) {
  const have = potBalance(entries, pot.id);
  const short = Math.max(0, paise(pot.target - have));
  const daysLeft = diffDays(today, pot.due);
  /** Once the date has passed there is no weekly pace left to suggest. */
  const weekly = daysLeft < 0 ? 0 : Math.ceil(short / Math.max(1, Math.ceil(daysLeft / 7)));
  return { have, short, daysLeft, weekly };
}

export function clubSummary(entries: ClubEntry[]) {
  const sum = (t: ClubEntry["type"]) => paise(entries.filter((e) => e.type === t).reduce((a, e) => a + e.amount, 0));
  const received = sum("in");
  const spent = sum("out");
  return { received, spent, holding: paise(received - spent) };
}
