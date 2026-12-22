"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { todayKey } from "../date";
import { load, STORAGE_KEY } from "../storage";
import { browserClient } from "../supabase/client";
import type { State } from "../types";
import { supabaseApi } from "./api";
import { createSync, type Choice, type Status } from "./sync";

export interface Account {
  email: string;
  status: Status;
  /** Sends anything unsaved first. Asks before leaving unsent changes behind. */
  signOut: () => Promise<void>;
  changePassword: (password: string) => Promise<string | null>;
}

/** Whatever was made in this browser before there was an account. Reading it changes nothing of value. */
const deviceState = (): State | null => {
  try {
    if (!localStorage.getItem(STORAGE_KEY) && !localStorage.getItem("life-rpg-v07") && !localStorage.getItem("life-rpg-v05")) return null;
    const { state } = load(localStorage, todayKey());
    return state.profile.onboarded ? state : null;
  } catch {
    return null;
  }
};

export function useCloudData() {
  const [state, setState] = useState<State | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [choice, setChoice] = useState<Choice | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const engine = useRef<ReturnType<typeof createSync> | null>(null);
  const latest = useRef<State | null>(null);
  const cacheKey = useRef("");

  useEffect(() => {
    let cancelled = false;
    const db = browserClient();
    const cleanups: Array<() => void> = [];

    (async () => {
      const { data } = await db.auth.getSession();
      if (cancelled) return;
      const user = data.session?.user;
      if (!user) {
        setStatus("signed-out");
        return;
      }
      setEmail(user.email ?? "");
      cacheKey.current = `${STORAGE_KEY}:account:${user.id}`;
      const sync = createSync({
        api: supabaseApi(db, user.id),
        storage: localStorage,
        key: cacheKey.current,
        deviceState,
        onState: (s) => { latest.current = s; setState(s); },
        onStatus: setStatus,
        onChoice: setChoice,
        onWarning: setNotice,
      });
      engine.current = sync;

      const look = () => { if (document.visibilityState === "visible") void sync.pull(); };
      const otherTab = (e: StorageEvent) => { if (e.key === cacheKey.current && e.newValue) sync.external(); };
      window.addEventListener("focus", look);
      window.addEventListener("online", look);
      window.addEventListener("storage", otherTab);
      document.addEventListener("visibilitychange", look);
      // If another tab signs out or switches account, start again rather than mix the two.
      const { data: auth } = db.auth.onAuthStateChange((event, session) => {
        if (event === "SIGNED_OUT" || (session && session.user.id !== user.id)) {
          sync.stop();
          window.location.reload();
        }
      });
      cleanups.push(() => {
        sync.stop();
        auth.subscription.unsubscribe();
        window.removeEventListener("focus", look);
        window.removeEventListener("online", look);
        window.removeEventListener("storage", otherTab);
        document.removeEventListener("visibilitychange", look);
      });
      void sync.start();
    })().catch(() => setStatus("offline"));

    return () => {
      cancelled = true;
      cleanups.forEach((f) => f());
    };
  }, []);

  const run = useCallback((fn: (s: State) => State) => {
    const before = latest.current;
    if (!before) return;
    const next = fn(before);
    if (next !== before) engine.current?.change(next);
  }, []);

  const signOut = useCallback(async () => {
    const saved = await engine.current?.flush();
    if (!saved && !window.confirm("Some changes have not reached your account yet. They will stay in this browser and be sent when you sign in again. Sign out anyway?")) return;
    engine.current?.stop();
    // Once the account has everything, leave no copy behind on this computer.
    if (saved) {
      localStorage.removeItem(cacheKey.current);
      localStorage.removeItem(`${cacheKey.current}:other-copy`);
    }
    await browserClient().auth.signOut({ scope: "local" });
    window.location.assign("/login");
  }, []);

  const changePassword = useCallback(async (password: string) => {
    const { error } = await browserClient().auth.updateUser({ password });
    return error ? error.message : null;
  }, []);

  const resolve = useCallback((keep: "mine" | "theirs") => void engine.current?.resolve(keep), []);
  const account: Account = { email, status, signOut, changePassword };
  return { state, run, notice, setNotice, account, choice, status, resolve };
}
