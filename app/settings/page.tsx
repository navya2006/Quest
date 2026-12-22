"use client";
import { Download, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import * as A from "../../lib/actions";
import { isKey } from "../../lib/date";
import { emptyState, looksLikeBackup, normalize } from "../../lib/state";
import { useStore } from "../../lib/store";
import { THEMES } from "../../components/Onboarding";
import { Confirm, Field, ImagePicker } from "../../components/ui";
import Banner from "../../components/Banner";
import { AccountPanel } from "../../components/Cloud";

export default function SettingsPage() {
  const { state, today, run, account } = useStore();
  const [incoming, setIncoming] = useState<unknown>(null);
  const [erase, setErase] = useState(false);
  const [zero, setZero] = useState(false);
  const [message, setMessage] = useState("");
  const [pace, setPace] = useState(String(state.arc.pace));

  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `life-rpg-backup-${today}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <>
      <Banner page="settings" title="Settings" subtitle={account ? "Saved to your account and shared between your devices." : "Everything is stored in this browser only. Export a backup now and then."} />
      <div className="grid2">
        <div className="stack">
          <section className="panel form">
            <h2>You</h2>
            <Field label="Name"><input value={state.profile.name} onChange={(e) => run((s) => A.setProfile(s, { name: e.target.value }))} /></Field>
            <ImagePicker label="Profile picture" value={state.profile.avatar} max={200} onChange={(avatar) => run((s) => A.setProfile(s, { avatar }))} />
            <div className="field">
              Look
              <div className="form-row">
                {THEMES.map((t) => (
                  <button type="button" key={t.id} className="theme-card" aria-pressed={state.profile.theme === t.id} onClick={() => run((s) => A.setProfile(s, { theme: t.id }))}><i style={{ background: t.swatch }} />{t.name}</button>
                ))}
              </div>
            </div>
          </section>

          <section className="panel form">
            <h2>Current arc</h2>
            <Field label="Day 1"><input type="date" value={state.arc.startDate} onChange={(e) => isKey(e.target.value) && run((s) => A.setArc(s, { startDate: e.target.value }))} /></Field>
            <Field label="Daily XP pace">
              <input type="number" min={10} max={1000} value={pace} onChange={(e) => setPace(e.target.value)}
                onBlur={() => { const n = Number(pace); if (n > 0) { run((s) => A.setArc(s, { pace: n })); setPace(String(Math.max(10, Math.min(1000, Math.round(n))))); } else setPace(String(state.arc.pace)); }}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
            </Field>
            <p className="small muted">Changing either one recalculates which chapter you are in. To close this arc and begin another, use My arc.</p>
          </section>

          {account && <AccountPanel account={account} />}

          <section className="panel form">
            <h2>Backup</h2>
            <div className="row"><button className="btn primary" onClick={download}><Download size={16} />Export backup</button></div>
            <Field label="Restore from a backup file">
              <input type="file" accept="application/json,.json" onChange={async (e) => {
                const input = e.currentTarget;
                const file = input.files?.[0];
                if (!file) return;
                try {
                  const data = JSON.parse(await file.text());
                  if (!looksLikeBackup(data)) throw new Error("shape");
                  setMessage(""); setIncoming(data);
                } catch { setMessage("That file is not a Life RPG backup. Nothing was changed."); }
                input.value = "";
              }} />
            </Field>
            {message && <p role="status">{message}</p>}
            <div className="row">
              <button className="btn danger" onClick={() => setZero(true)}>Reset XP to 0</button>
              <button className="btn danger" onClick={() => setErase(true)}>Erase everything</button>
            </div>
          </section>
        </div>

        <section className="panel">
          <div className="panel-head">
            <h2>Calendar types</h2>
            <button className="btn small" onClick={() => run((s) => A.saveCategory(s, { id: A.uid("cat"), name: "New type", color: "#7a8ba8", xp: 10, stat: "Discipline" }))}><Plus size={14} />Add type</button>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Colour</th><th>Name</th><th>XP when done</th><th /></tr></thead>
              <tbody>
                {state.categories.map((c) => (
                  <tr key={`${c.id}:${c.name}`}>
                    <td><input type="color" aria-label={`${c.name} colour`} value={c.color} onChange={(e) => run((s) => A.saveCategory(s, { ...c, color: e.target.value }))} /></td>
                    <td><input aria-label="Type name" defaultValue={c.name} onBlur={(e) => { if (e.target.value.trim()) run((s) => A.saveCategory(s, { ...c, name: e.target.value.trim() })); else e.target.value = c.name; }} /></td>
                    <td><input aria-label={`${c.name} XP`} type="number" min={0} max={500} value={c.xp} onChange={(e) => run((s) => A.saveCategory(s, { ...c, xp: Math.max(0, Math.min(500, Number(e.target.value) || 0)) }))} /></td>
                    <td>{c.id !== "personal" && c.id !== "assignment" && <button className="iconbtn" aria-label={`Delete ${c.name}`} onClick={() => run((s) => A.deleteCategory(s, c.id))}><Trash2 size={14} /></button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted" style={{ marginTop: 8 }}>Deleting a type moves its items to Personal.</p>
        </section>
      </div>
      {incoming !== null && <Confirm title="Replace current data?" body="Everything in the app is replaced by the backup. Export the current data first if you want to keep it." action="Restore backup" onClose={() => setIncoming(null)} onConfirm={() => { run(() => normalize(incoming)); setPace(String(normalize(incoming).arc.pace)); setMessage("Backup restored."); }} />}
      {zero && <Confirm title="Reset XP to 0?" body="Level, chapter progress and claimed rewards start over. Rituals, goals, calendar, marks and journal stay as they are." action="Reset XP" onClose={() => setZero(false)} onConfirm={() => run(A.resetXp)} />}
      {erase && <Confirm title="Erase everything?" body={`All rituals, goals, calendar items, grades and XP in this app are removed${account ? " from your account, on every device" : ""}. This cannot be undone without a backup.`} action="Erase everything" onClose={() => setErase(false)} onConfirm={() => run(() => emptyState())} />}
    </>
  );
}
