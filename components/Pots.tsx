"use client";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import * as A from "../lib/actions";
import { addDays, fmt } from "../lib/date";
import { potStatus, rupees } from "../lib/money";
import { useStore } from "../lib/store";
import type { SavingsPot } from "../lib/types";
import { Bar, Confirm, Field, Modal } from "./ui";

/** Separate savings goals, each with an amount and a date to reach it by. */
export default function Pots() {
  const { state, today, run } = useStore();
  const [edit, setEdit] = useState<SavingsPot | "new" | null>(null);
  const weekly = state.pots.reduce((a, p) => a + potStatus(p, state.money, today).weekly, 0);

  return (
    <section className="panel plan">
      <div className="panel-head">
        <h2>Saving for</h2>
        <button className="btn small" onClick={() => setEdit("new")}><Plus size={14} /> New goal</button>
      </div>
      {!state.pots.length && <p className="muted small">A present, a date, a trip: give each one an amount and a date, and see how much to put in each week.</p>}
      {state.pots.length > 1 && weekly > 0 && <p style={{ marginBottom: 12 }}>To stay on track for all of them, put in about <b>{rupees(weekly)}</b> this week.</p>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 270px), 1fr))", gap: 12 }}>
        {[...state.pots].sort((a, b) => a.due.localeCompare(b.due)).map((p) => <Pot key={p.id} pot={p} onEdit={() => setEdit(p)} />)}
      </div>
      {edit && <PotForm pot={edit === "new" ? undefined : edit} onClose={() => setEdit(null)} onSave={(p) => run((s) => A.savePot(s, p))} />}
    </section>
  );
}

function Pot({ pot, onEdit }: { pot: SavingsPot; onEdit: () => void }) {
  const { state, today, run } = useStore();
  const [amount, setAmount] = useState("");
  const [ask, setAsk] = useState<"buy" | "delete" | null>(null);
  const s = potStatus(pot, state.money, today);
  const value = Number(amount);
  const move = (type: "Saving" | "Withdrawal") => {
    run((st) => A.addMoney(st, { id: A.uid("m"), date: today, title: pot.name, amount: value, type, category: "", pot: pot.id }, today));
    setAmount("");
  };

  return (
    <div className="pot" style={{ border: "1px solid var(--line)", borderRadius: "var(--radius)", padding: 14, display: "grid", gap: 10, alignContent: "start" }}>
      <div className="row between" style={{ flexWrap: "nowrap" }}>
        <b className="grow" style={{ overflowWrap: "anywhere" }}>{pot.name}</b>
        <span className="row" style={{ gap: 0, flexWrap: "nowrap" }}>
          <button className="iconbtn" aria-label={`Edit ${pot.name}`} onClick={onEdit}><Pencil size={14} /></button>
          <button className="iconbtn" aria-label={`Delete ${pot.name}`} onClick={() => setAsk("delete")}><Trash2 size={14} /></button>
        </span>
      </div>
      <div className="small muted"><b className="num" style={{ fontSize: 20, color: "var(--ink)" }}>{rupees(s.have)}</b> of {rupees(pot.target)} by {fmt(pot.due, { day: "numeric", month: "short", year: "numeric" })}</div>
      <Bar value={s.have / pot.target} label={`Saved for ${pot.name}`} />
      <div className="small">
        {s.short === 0 ? "Fully saved. Ready when you are."
          : s.daysLeft < 0 ? `The date has passed, ${rupees(s.short)} short. Edit it to pick a new one.`
          : s.daysLeft <= 7 ? `${rupees(s.short)} to go, ${s.daysLeft === 0 ? "due today" : `${s.daysLeft} day${s.daysLeft === 1 ? "" : "s"} left`}.`
          : `About ${rupees(s.weekly)} a week gets you there. ${s.daysLeft} days left.`}
      </div>
      <div className="row">
        <input type="number" min={0} step="any" className="grow" style={{ width: 90 }} aria-label={`Amount for ${pot.name}`} placeholder="₹ amount" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <button className="btn small primary" disabled={!(value > 0)} onClick={() => move("Saving")}>Put in</button>
        <button className="btn small" disabled={!(value > 0) || value > s.have} onClick={() => move("Withdrawal")}>Take out</button>
      </div>
      {value > s.have && s.have > 0 && <div className="small muted">You can take out up to {rupees(s.have)}.</div>}
      {s.have > 0 && <button className="btn small" onClick={() => setAsk("buy")}>I spent it</button>}
      {ask === "buy" && <Confirm title={`Spent the money for ${pot.name}?`} body={`This records ${rupees(s.have)} as taken from savings and spent, and closes this goal. If it cost more, add the extra as Spent.`} action="Record it" onClose={() => setAsk(null)} onConfirm={() => run((st) => A.spendPot(st, pot.id, today))} />}
      {ask === "delete" && <Confirm title={`Delete ${pot.name}?`} body="Any money in it stays in your savings. It is just no longer set aside for this." action="Delete" onClose={() => setAsk(null)} onConfirm={() => run((st) => A.removePot(st, pot.id))} />}
    </div>
  );
}

function PotForm({ pot, onSave, onClose }: { pot?: SavingsPot; onSave: (p: SavingsPot) => void; onClose: () => void }) {
  const { today } = useStore();
  const [name, setName] = useState(pot?.name ?? "");
  const [target, setTarget] = useState(pot ? String(pot.target) : "");
  const [due, setDue] = useState(pot?.due ?? addDays(today, 30));
  return (
    <Modal title={pot ? "Edit savings goal" : "New savings goal"} onClose={onClose}>
      <form className="form" onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim() || !(Number(target) > 0) || !due) return;
        onSave({ id: pot?.id ?? A.uid("p"), name: name.trim(), target: Number(target), due });
        onClose();
      }}>
        <Field label="Saving for"><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Birthday present" /></Field>
        <div className="form-row">
          <Field label="Amount needed (₹)"><input required type="number" min={1} step="any" value={target} onChange={(e) => setTarget(e.target.value)} /></Field>
          <Field label="Save it by"><input required type="date" min={pot ? undefined : today} value={due} onChange={(e) => setDue(e.target.value)} /></Field>
        </div>
        <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn primary">{pot ? "Save changes" : "Add goal"}</button></div>
      </form>
    </Modal>
  );
}
