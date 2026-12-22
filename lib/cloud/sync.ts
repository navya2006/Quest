/* Keeps one person's data in step between this browser and their account.
   No Supabase or React in here, so every rule can be tested on its own. */
import { todayKey } from "../date";
import { emptyState, normalize } from "../state";
import type { State } from "../types";

export interface Remote { data: unknown; revision: number }

export interface Api {
  /** The saved row, or null if this account has never saved. */
  fetch(): Promise<Remote | null>;
  /** Resolves to the new revision, or null if someone else saved first. */
  save(data: State, baseRevision: number): Promise<number | null>;
}

export type Status = "loading" | "saved" | "saving" | "offline" | "signed-out" | "error";

/** Two different copies exist and only the person can say which to keep. */
export interface Choice {
  kind: "browser" | "conflict";
  mine: State;
  theirs: State | null;
  revision: number;
}

interface Cache { data: State; revision: number; dirty: boolean }

export interface Options {
  api: Api;
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem">;
  /** Where this account's copy is cached in the browser. */
  key: string;
  /** Data made in this browser before there was an account, if any. */
  deviceState: () => State | null;
  onState: (s: State) => void;
  onStatus: (s: Status) => void;
  onChoice: (c: Choice | null) => void;
  onWarning?: (message: string) => void;
  delay?: number;
  retry?: number;
}

/* The database reorders keys, so compare contents, not text. */
const canonical = (v: unknown): string => {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object") {
    return `{${Object.entries(v).filter(([, x]) => x !== undefined).sort(([a], [b]) => a.localeCompare(b))
      .map(([k, x]) => `${JSON.stringify(k)}:${canonical(x)}`).join(",")}}`;
  }
  return JSON.stringify(v) ?? "null";
};
export const sameData = (a: State, b: State) => canonical(normalize(a)) === canonical(normalize(b));

const problem = (e: unknown): Status => {
  const { code, status } = (e ?? {}) as { code?: string; status?: number };
  if (status === 401 || code === "PGRST301" || code === "PGRST303") return "signed-out";
  // A database error code means the server answered and refused; anything else is the network.
  return code ? "error" : "offline";
};

export function createSync(o: Options) {
  let state: State | null = null;
  let revision = 0;
  let dirty = false;
  let ready = false; // true once this copy has been checked against the account
  let choice: Choice | null = null;
  let running: Promise<void> | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  const askedKey = `${o.key}:asked`;

  const readCache = (): Cache | null => {
    try {
      const c = JSON.parse(o.storage.getItem(o.key) ?? "null") as Cache | null;
      return c && c.data ? { data: normalize(c.data), revision: Number(c.revision) || 0, dirty: !!c.dirty } : null;
    } catch {
      return null;
    }
  };

  const writeCache = () => {
    if (!state || stopped) return;
    try {
      o.storage.setItem(o.key, JSON.stringify({ data: state, revision, dirty }));
    } catch {
      o.onWarning?.("This browser's storage is full, so changes are only safe once they reach your account.");
    }
  };

  const show = (next: State) => {
    state = next;
    o.onState(next);
  };

  const later = (ms: number) => {
    clearTimeout(timer);
    if (!stopped) timer = setTimeout(() => void sync(), ms);
  };

  const ask = (c: Choice) => {
    choice = c;
    o.onChoice(c);
  };

  /** Decide what to do with the account's copy. */
  const reconcile = (remote: Remote | null) => {
    const theirs = remote ? normalize(remote.data) : null;

    if (!state) {
      const device = o.storage.getItem(askedKey) ? null : o.deviceState();
      if (device && (!theirs || !sameData(device, theirs))) {
        ask({ kind: "browser", mine: device, theirs, revision: remote?.revision ?? 0 });
        return;
      }
      revision = remote?.revision ?? 0;
      dirty = false;
      show(theirs ?? emptyState(todayKey()));
    } else if (!remote) {
      // Nothing in the account: send what we have, unless it is an untouched start.
      revision = 0;
      dirty = state.profile.onboarded;
    } else if (remote.revision === revision) {
      /* nobody else has saved; anything unsaved here goes up next */
    } else if (sameData(theirs!, state)) {
      revision = remote.revision;
      dirty = false;
    } else if (!dirty) {
      revision = remote.revision;
      show(theirs!);
    } else {
      ask({ kind: "conflict", mine: state, theirs, revision: remote.revision });
      return;
    }
    ready = true;
    writeCache();
  };

  const loop = async () => {
    try {
      while (!choice && !stopped) {
        if (!ready) {
          const remote = await o.api.fetch();
          if (stopped) return;
          reconcile(remote);
        } else if (dirty && state) {
          // Another tab may have saved since; build on its revision rather than clashing with it.
          revision = Math.max(revision, readCache()?.revision ?? 0);
          const sent = state;
          o.onStatus("saving");
          const next = await o.api.save(sent, revision);
          if (stopped) return;
          if (next === null) ready = false;
          else {
            revision = next;
            if (state === sent) dirty = false;
            writeCache();
          }
        } else break;
      }
      if (!choice && !stopped) o.onStatus("saved");
    } catch (e) {
      if (stopped) return;
      ready = false; // the save may or may not have arrived, so look before trying again
      const status = problem(e);
      o.onStatus(status);
      if (status === "offline") later(o.retry ?? 15_000);
    }
  };

  /** One conversation with the server at a time. */
  const sync = (): Promise<void> => {
    if (!running) running = loop().finally(() => { running = null; });
    return running;
  };

  return {
    /** Show the cached copy at once, then check it against the account. */
    start() {
      const cache = readCache();
      if (cache) {
        revision = cache.revision;
        dirty = cache.dirty;
        show(cache.data);
      }
      o.onStatus("loading");
      return sync();
    },
    /** The person changed something. */
    change(next: State) {
      if (choice || stopped) return;
      state = next;
      dirty = true;
      writeCache();
      o.onState(next);
      o.onStatus("saving");
      later(o.delay ?? 1200);
    },
    /** Look for changes made on another device. */
    pull() {
      if (choice) return Promise.resolve();
      if (!dirty && !running) ready = false;
      return sync();
    },
    /** Send anything unsent now. True if the account is up to date. */
    async flush() {
      clearTimeout(timer);
      await sync();
      return ready && !dirty && !choice;
    },
    async resolve(keep: "mine" | "theirs") {
      const c = choice;
      if (!c) return;
      const kept = keep === "mine" ? c.mine : c.theirs ?? emptyState(todayKey());
      const other = keep === "mine" ? c.theirs : c.mine;
      // The copy not chosen is set aside in this browser rather than thrown away.
      if (other) try { o.storage.setItem(`${o.key}:other-copy`, JSON.stringify(other)); } catch { /* no room */ }
      try { o.storage.setItem(askedKey, "1"); } catch { /* no room */ }
      choice = null;
      revision = c.revision;
      dirty = keep === "mine";
      ready = true;
      show(kept);
      writeCache();
      o.onChoice(null);
      await sync();
    },
    /** Another tab of this browser changed the cached copy. */
    external() {
      const cache = readCache();
      if (!cache || choice || stopped) return;
      revision = cache.revision;
      dirty = cache.dirty;
      show(cache.data);
      // Leave the saving to that tab; step in only if it has not managed it after a while.
      if (dirty) later(8000);
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
