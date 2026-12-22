"use client";
/* Everything on screen that only exists when an account is connected. */
import { useState } from "react";
import { onlyIn } from "../lib/cloud/diff";
import type { Choice, Status } from "../lib/cloud/sync";
import type { Account } from "../lib/cloud/useCloudData";
import { totalXp } from "../lib/game";
import { useStore } from "../lib/store";
import type { State } from "../lib/types";
import { Field } from "./ui";

const STATUS: Record<Status, string> = {
  loading: "Checking your account…",
  saved: "Saved to your account",
  saving: "Saving…",
  offline: "Offline. Changes are kept in this browser and sent later.",
  "signed-out": "Signed out. Sign in again to save.",
  error: "The database refused the last save. Export a backup in Settings.",
};

/** Speaks up only when something is not yet saved. */
export function SyncBadge() {
  const { account } = useStore();
  if (!account || account.status === "saved" || account.status === "loading") return null;
  return (
    <div className="syncbadge" role="status">
      {STATUS[account.status]}
      {account.status === "signed-out" && <a href="/login">Sign in</a>}
    </div>
  );
}

export function AccountPanel({ account }: { account: Account }) {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  return (
    <section className="panel form">
      <h2>Account</h2>
      <p>Signed in as <b>{account.email}</b></p>
      <p className="small muted" role="status">{STATUS[account.status]}</p>
      <form className="form" onSubmit={async (e) => {
        e.preventDefault();
        const error = await account.changePassword(password);
        setMessage(error ?? "Password changed.");
        if (!error) setPassword("");
      }}>
        <Field label="New password"><input type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <div className="row">
          <button className="btn" disabled={password.length < 8}>Change password</button>
          <button type="button" className="btn" onClick={() => void account.signOut()}>Sign out</button>
        </div>
        {message && <p className="small" role="status">{message}</p>}
      </form>
    </section>
  );
}

const summary = (s: State) => {
  const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
  return [
    `${totalXp(s)} XP`,
    count(s.rituals.length, "ritual"),
    count(s.goals.length, "goal"),
    count(Object.keys(s.journal).length, "check-in"),
    count(s.notes.length, "note"),
  ].join(", ");
};

const download = (s: State, name: string) => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(s, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `life-rpg-backup-${name}.json`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

function Copy({ title, data, other }: { title: string; data: State | null; other: State | null }) {
  const extra = data && other ? onlyIn(data, other) : [];
  return (
    <div className="copy">
      <b>{title}</b>
      <span className="small muted">{data ? summary(data) : "Empty"}</span>
      {extra.length > 0 && (
        <ul className="small">
          {extra.slice(0, 4).map((line, i) => <li key={i}>{line}</li>)}
          {extra.length > 4 && <li>and {extra.length - 4} more</li>}
        </ul>
      )}
    </div>
  );
}

export function ChooseCopy({ choice, onKeep }: { choice: Choice; onKeep: (keep: "mine" | "theirs") => void }) {
  const first = choice.kind === "browser";
  return (
    <main className="login">
      <div className="panel form">
        <h1>{first && !choice.theirs ? "Bring your data with you?" : "Which copy do you want?"}</h1>
        <p>
          {first
            ? "This browser already has data from before you signed in."
            : "This browser and your account were both changed while apart, so they no longer match."}
        </p>
        <Copy title="This browser" data={choice.mine} other={choice.theirs} />
        <Copy title="Your account" data={choice.theirs} other={choice.mine} />
        <button className="btn primary" onClick={() => onKeep("mine")}>Use this browser&apos;s data</button>
        <button className="btn" onClick={() => onKeep("theirs")}>{choice.theirs ? "Use the account's data" : "Start fresh"}</button>
        {choice.theirs && (
          <>
            <button className="btn" onClick={() => { download(choice.mine, "this-browser"); window.setTimeout(() => download(choice.theirs!, "account"), 300); }}>Download both first</button>
            <p className="small muted">The choice replaces the other copy. Download both if you are not sure; either file can be restored in Settings.</p>
          </>
        )}
      </div>
    </main>
  );
}

export function Unreachable({ status }: { status: "offline" | "signed-out" | "error" }) {
  return (
    <main className="login">
      <div className="panel form">
        <h1>{status === "signed-out" ? "Please sign in again" : "Cannot reach your account"}</h1>
        <p>
          {status === "offline" && "Check your internet, and that your Supabase project is not paused. Nothing has been lost."}
          {status === "signed-out" && "Your login has ended."}
          {status === "error" && "The database answered with an error. Check that you ran supabase/schema.sql in your Supabase project."}
        </p>
        <button className="btn primary" onClick={() => (status === "signed-out" ? window.location.assign("/login") : window.location.reload())}>
          {status === "signed-out" ? "Sign in" : "Try again"}
        </button>
      </div>
    </main>
  );
}
