"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { todayKey } from "./date";
import { load, STORAGE_KEY } from "./storage";
import { useCloudData, type Account } from "./cloud/useCloudData";
import { cloud } from "./supabase/config";
import { ChooseCopy, Unreachable } from "../components/Cloud";
import { normalize } from "./state";
import type { DateKey, State } from "./types";

/** Read by the little script in layout.tsx so the page does not flash the wrong colours. */
export const THEME_KEY = `${STORAGE_KEY}:theme`;

interface Store {
  state: State;
  today: DateKey;
  /** Apply a pure action from lib/actions. */
  run: (fn: (s: State) => State) => void;
  notice: string | null;
  dismissNotice: () => void;
  /** Null when the app is not connected to an account. */
  account: Account | null;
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

/** Saved in this browser only: the app as it is without an account. */
function useLocalData() {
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

  const run = useCallback((fn: (s: State) => State) => setState((s) => (s ? fn(s) : s)), []);
  return { state, run, notice, setNotice, account: null, choice: null, status: null, resolve: null };
}

const useData = cloud ? useCloudData : useLocalData;

export function StoreProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const today = useToday();
  const { state, run, notice, setNotice, account, choice, status, resolve } = useData();

  useEffect(() => {
    if (!state) return;
    document.documentElement.dataset.theme = state.profile.theme;
    try { window.localStorage.setItem(THEME_KEY, state.profile.theme); } catch { /* the colour just flashes on load */ }
  }, [state]);

  const dismissNotice = useCallback(() => setNotice(null), [setNotice]);

  if (choice && resolve) return <ChooseCopy choice={choice} onKeep={resolve} />;
  if (!state) {
    if (status === "offline" || status === "error" || status === "signed-out") return <Unreachable status={status} />;
    return <>{fallback}</>;
  }
  return <Ctx.Provider value={{ state, today, run, notice, dismissNotice, account }}>{children}</Ctx.Provider>;
}
