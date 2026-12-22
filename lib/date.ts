import type { DateKey } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

/** Local calendar day. Never use toISOString() for this: it converts to UTC and shifts the day in India. */
export const toKey = (d: Date): DateKey => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const todayKey = (): DateKey => toKey(new Date());

/** Noon avoids any daylight-saving edge. */
export const fromKey = (key: DateKey): Date => {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
};

export const isKey = (v: unknown): v is DateKey =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && toKey(fromKey(v)) === v;

export const addDays = (key: DateKey, n: number): DateKey => {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
};

/** b - a in whole days */
export const diffDays = (a: DateKey, b: DateKey): number => {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
};

/** 0 = Monday … 6 = Sunday */
export const weekday = (key: DateKey): number => (fromKey(key).getDay() + 6) % 7;

export const weekStart = (key: DateKey): DateKey => addDays(key, -weekday(key));

export const monthStart = (key: DateKey): DateKey => `${key.slice(0, 7)}-01`;

export const addMonths = (key: DateKey, n: number): DateKey => {
  const d = fromKey(monthStart(key));
  d.setMonth(d.getMonth() + n);
  return toKey(d);
};

/** The six Monday-first weeks that cover a month. */
export const monthGrid = (key: DateKey): DateKey[] => {
  const start = weekStart(monthStart(key));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
};

export const fmt = (key: DateKey, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string =>
  fromKey(key).toLocaleDateString("en-GB", opts);

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
