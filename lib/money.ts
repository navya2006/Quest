/* The sums behind the Money page. */
import { diffDays } from "./date";
import type { DateKey, MoneyEntry, SavingsPot } from "./types";

const paise = (n: number) => Math.round(n * 100) / 100;

export const rupees = (n: number) => `${n < 0 ? "−" : ""}₹${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export function monthSummary(entries: MoneyEntry[], savePercent: number) {
  const sum = (t: MoneyEntry["type"]) => paise(entries.filter((m) => m.type === t).reduce((a, m) => a + m.amount, 0));
  const income = sum("Income");
  const spent = sum("Expense");
  const saved = sum("Saving");
  const withdrawn = sum("Withdrawal");
  const left = paise(income - spent - saved + withdrawn);
  const target = Math.round((income * savePercent) / 100);
  const toSave = Math.max(0, paise(target - saved));
  /** How much of that there is actually money for. */
  const canMove = Math.max(0, Math.min(toSave, left));
  /** What can be spent without eating into the savings target. */
  const spendable = Math.max(0, paise(left - toSave));
  return { income, spent, saved, withdrawn, left, target, toSave, canMove, spendable };
}

/** What the savings pot holds: everything moved in, less everything taken out. */
export function savingsBalance(entries: MoneyEntry[]) {
  const { saved, withdrawn } = monthSummary(entries, 0);
  return paise(saved - withdrawn);
}

/** How one savings goal is doing, and what to put in each week to reach it in time. */
export function potStatus(pot: SavingsPot, entries: MoneyEntry[], today: DateKey) {
  const have = savingsBalance(entries.filter((m) => m.pot === pot.id));
  const short = Math.max(0, paise(pot.target - have));
  const daysLeft = diffDays(today, pot.due);
  /** Once the date has passed there is no weekly pace left to suggest. */
  const weekly = daysLeft < 0 ? 0 : Math.ceil(short / Math.max(1, Math.ceil(daysLeft / 7)));
  return { have, short, daysLeft, weekly };
}
