/* The sums behind the Money page. */
import type { MoneyEntry } from "./types";

const paise = (n: number) => Math.round(n * 100) / 100;

export const rupees = (n: number) => `${n < 0 ? "−" : ""}₹${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export function monthSummary(entries: MoneyEntry[], savePercent: number) {
  const sum = (t: MoneyEntry["type"]) => paise(entries.filter((m) => m.type === t).reduce((a, m) => a + m.amount, 0));
  const income = sum("Income");
  const spent = sum("Expense");
  const saved = sum("Saving");
  const left = paise(income - spent - saved);
  const target = Math.round((income * savePercent) / 100);
  const toSave = Math.max(0, paise(target - saved));
  /** How much of that there is actually money for. */
  const canMove = Math.max(0, Math.min(toSave, left));
  /** What can be spent without eating into the savings target. */
  const spendable = Math.max(0, paise(left - toSave));
  return { income, spent, saved, left, target, toSave, canMove, spendable };
}
