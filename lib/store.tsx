"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { todayKey } from "./date";
import { load, STORAGE_KEY } from "./storage";
import { normalize } from "./state";
import type { DateKey, State } from "./types";

interface Store {
  state: State;
  today: DateKey;
  /** Apply a pure action from lib/actions. */
  run: (fn: (s: State) => State) => void;
  notice: string | null;
  dismissNotice: () => void;
}

const Ctx = createContext<Store | null>(null);

export const useStore = (): Store => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useStore must be used inside StoreProvider");
  return v;
};

/** Stays correct when the app is left open past midnight. */
const useToday = (): DateKey => {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    const tick = () => setToday(todayKey());
    const t = window.setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
    };
  }, []);
  return today;
};

export function StoreProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const today = useToday();
  const [state, setState] = useState<State | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const written = useRef<string | null>(null);

  useEffect(() => {
    try {
      const loaded = load(window.localStorage, todayKey());
      setState(loaded.state);
      setNotice((n) => n ?? loaded.notice);
    } catch {
      setState(normalize(null));
      setNotice("This browser is blocking storage, so nothing you do will be saved.");
    }
    const sync = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        written.current = e.newValue;
        setState(normalize(JSON.parse(e.newValue)));
      } catch {
        /* ignore a half-written value from another tab */
      }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  // Nothing is written until something has been loaded, so defaults can never overwrite your data.
  useEffect(() => {
    if (!state) return;
    const json = JSON.stringify(state);
    if (json === written.current) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, json);
      written.current = json;
    } catch {
      setNotice("Could not save: browser storage is full. Export a backup in Settings, then remove a few images.");
    }
  }, [state]);

  useEffect(() => {
    if (state) document.documentElement.dataset.theme = state.profile.theme;
  }, [state]);

  const run = useCallback((fn: (s: State) => State) => setState((s) => (s ? fn(s) : s)), []);
  const dismissNotice = useCallback(() => setNotice(null), []);

  if (!state) return <>{fallback}</>;
  return <Ctx.Provider value={{ state, today, run, notice, dismissNotice }}>{children}</Ctx.Provider>;
}
