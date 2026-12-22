import { resetXp } from "./actions";
import { fromLegacy } from "./legacy";
import { emptyState, normalize } from "./state";
import type { DateKey, State } from "./types";

export const STORAGE_KEY = "life-rpg-2027";

export interface Loaded {
  state: State;
  notice: string | null;
}

/** Keeps the data as it was just before the one-time XP reset, in case it is ever wanted back. */
export const BEFORE_RESET_KEY = `${STORAGE_KEY}:before-xp-reset`;
/* Kept apart from the data, so restoring an older backup can never set off the reset again. */
export const RESET_DONE_KEY = `${STORAGE_KEY}:xp-reset-done`;

/** The redesign starts everyone at 0 XP and in the new look, exactly once per browser. */
const startFresh = (storage: Storage, state: State, today: DateKey): State => {
  if (storage.getItem(RESET_DONE_KEY)) return state;
  const fresh: State = { ...resetXp(state), profile: { ...state.profile, theme: "dawn" } };
  try {
    storage.setItem(BEFORE_RESET_KEY, JSON.stringify(state));
  } catch {
    /* storage full: the reset still happens, there is just no spare copy */
  }
  try {
    // Save first, then mark as done, so a failed save is simply tried again next time.
    storage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    storage.setItem(RESET_DONE_KEY, today);
  } catch {
    /* the app warns about full storage when it next tries to save */
  }
  return fresh;
};

export const load = (storage: Storage, today: DateKey): Loaded => {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      const saved = normalize(JSON.parse(raw), today);
      const state = startFresh(storage, saved, today);
      return { state, notice: state === saved ? null : "New look, and your XP is back to 0. Everything else is as you left it." };
    } catch {
      // Keep the unreadable copy before anything can write over it.
      storage.setItem(`${STORAGE_KEY}:damaged-${Date.now()}`, raw);
      return { state: emptyState(today), notice: "Your saved data could not be read. A copy was kept in this browser and you can restore a backup in Settings." };
    }
  }
  const migrated = fromLegacy(storage.getItem("life-rpg-v07"), storage.getItem("life-rpg-v05"), today);
  if (migrated) {
    const state = startFresh(storage, normalize(migrated, today), today);
    return { state, notice: "Your data from the previous version was imported, starting at 0 XP. The old copy is untouched." };
  }
  // A brand new start has nothing to reset.
  storage.setItem(RESET_DONE_KEY, today);
  return { state: emptyState(today), notice: null };
};
