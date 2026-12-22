import { describe, expect, it } from "vitest";
import { onlyIn } from "../lib/cloud/diff";
import { createSync, sameData, type Api, type Choice, type Status } from "../lib/cloud/sync";
import { emptyState, normalize } from "../lib/state";
import type { State } from "../lib/types";

const named = (name: string, onboarded = true): State => {
  const s = emptyState("2026-12-23");
  return { ...s, profile: { ...s.profile, name, onboarded } };
};

/** A stand-in for the database with the same "only if you are up to date" rule. */
function server() {
  const db = { row: null as null | { data: string; revision: number }, down: false, loseReply: false, saves: 0 };
  const api: Api = {
    async fetch() {
      if (db.down) throw new TypeError("network");
      return db.row ? { data: JSON.parse(db.row.data), revision: db.row.revision } : null;
    },
    async save(data, base) {
      if (db.down) throw new TypeError("network");
      if ((db.row?.revision ?? 0) !== base) return null;
      db.row = { data: JSON.stringify(data), revision: base + 1 };
      db.saves++;
      if (db.loseReply) { db.loseReply = false; throw new TypeError("network"); }
      return db.row.revision;
    },
  };
  return { db, api, name: () => (db.row ? (JSON.parse(db.row.data) as State).profile.name : null) };
}

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};

function device(api: Api, storage = memory(), local: State | null = null) {
  const seen = { state: null as State | null, status: "loading" as Status, choice: null as Choice | null };
  const sync = createSync({
    api, storage, key: "k", delay: 1e6, retry: 1e6, deviceState: () => local,
    onState: (s) => { seen.state = s; }, onStatus: (s) => { seen.status = s; }, onChoice: (c) => { seen.choice = c; },
  });
  const rename = (name: string) => sync.change({ ...seen.state!, profile: { ...seen.state!.profile, name, onboarded: true } });
  return { sync, seen, storage, rename, name: () => seen.state?.profile.name };
}

describe("account sync", () => {
  it("a new account starts empty and saves the first change", async () => {
    const s = server(), a = device(s.api);
    await a.sync.start();
    expect([a.seen.status, a.name(), s.db.row]).toEqual(["saved", "", null]);
    a.rename("Asha");
    expect(await a.sync.flush()).toBe(true);
    expect(s.name()).toBe("Asha");
  });

  it("carries changes from one device to another", async () => {
    const s = server(), phone = device(s.api), laptop = device(s.api);
    await phone.sync.start(); await laptop.sync.start();
    phone.rename("one"); await phone.sync.flush();
    await laptop.sync.pull();
    expect(laptop.name()).toBe("one");
    laptop.rename("two"); await laptop.sync.flush();
    await phone.sync.pull();
    expect(phone.name()).toBe("two");
    expect(phone.seen.choice).toBeNull();
  });

  it("keeps offline changes, even across a restart, and sends them later", async () => {
    const s = server(), a = device(s.api);
    await a.sync.start(); a.rename("first"); await a.sync.flush();
    s.db.down = true;
    a.rename("written offline");
    expect(await a.sync.flush()).toBe(false);
    expect(a.seen.status).toBe("offline");
    a.sync.stop();
    const again = device(s.api, a.storage);
    await again.sync.start();
    expect(again.name()).toBe("written offline");
    s.db.down = false;
    expect(await again.sync.flush()).toBe(true);
    expect(s.name()).toBe("written offline");
  });

  it("asks before either side overwrites the other, and keeps the loser", async () => {
    const s = server(), phone = device(s.api), laptop = device(s.api);
    await phone.sync.start(); phone.rename("base"); await phone.sync.flush();
    await laptop.sync.start();
    s.db.down = true; laptop.rename("laptop edit"); await laptop.sync.flush(); s.db.down = false;
    phone.rename("phone edit"); await phone.sync.flush();
    await laptop.sync.flush();
    expect(laptop.seen.choice?.kind).toBe("conflict");
    expect(s.name()).toBe("phone edit");
    await laptop.sync.resolve("mine");
    expect(s.name()).toBe("laptop edit");
    expect(JSON.parse(laptop.storage.getItem("k:other-copy")!).profile.name).toBe("phone edit");
  });

  it("does not call it a conflict when the save arrived but the reply was lost", async () => {
    const s = server(), a = device(s.api);
    await a.sync.start(); a.rename("base"); await a.sync.flush();
    s.db.loseReply = true;
    a.rename("sent once");
    await a.sync.flush();
    await a.sync.flush();
    expect([a.seen.choice, a.seen.status, s.db.row!.revision]).toEqual([null, "saved", 2]);
  });

  it("sends edits made while a save was on its way", async () => {
    const s = server();
    let release = () => {};
    const slow: Api = { fetch: s.api.fetch, save: async (d, b) => { if (b === 1) await new Promise<void>((r) => { release = r; }); return s.api.save(d, b); } };
    const a = device(slow);
    await a.sync.start(); a.rename("1"); await a.sync.flush();
    a.rename("2");
    const sending = a.sync.flush();
    await Promise.resolve();
    a.rename("3");
    release();
    await sending;
    expect([s.name(), a.seen.choice]).toEqual(["3", null]);
  });

  it("offers to bring this browser's data into an empty account", async () => {
    const s = server(), a = device(s.api, memory(), named("from before"));
    await a.sync.start();
    expect([a.seen.choice?.kind, a.seen.state, s.db.row]).toEqual(["browser", null, null]);
    await a.sync.resolve("mine");
    expect(s.name()).toBe("from before");
  });

  it("never replaces account data with browser data without being told", async () => {
    const s = server(), first = device(s.api);
    await first.sync.start(); first.rename("account"); await first.sync.flush();
    const a = device(s.api, memory(), named("old browser"));
    await a.sync.start();
    expect(a.seen.choice?.theirs?.profile.name).toBe("account");
    await a.sync.resolve("theirs");
    expect([a.name(), s.name()]).toEqual(["account", "account"]);
    const reopened = device(s.api, a.storage, named("old browser"));
    await reopened.sync.start();
    expect(reopened.seen.choice).toBeNull();
  });

  it("compares contents, not the order the database returns keys in", () => {
    const a = normalize(named("x"));
    const reversed = JSON.parse(JSON.stringify(a, (_k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).reverse()) : v)));
    expect(sameData(a, reversed)).toBe(true);
    expect(sameData(a, named("y"))).toBe(false);
  });

  it("says what differs between two copies", () => {
    const a = normalize(named("x"));
    const b = normalize({ ...a, notes: [{ id: "n1", title: "", body: "phone only", updatedOn: "2026-12-23" }] });
    expect(onlyIn(b, a)).toEqual(["Note: phone only"]);
    expect(onlyIn(a, b)).toEqual([]);
  });
});
