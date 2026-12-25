"use client";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { useState } from "react";
import * as A from "../../lib/actions";
import { addMonths, fmt } from "../../lib/date";
import { useStore } from "../../lib/store";
import type { MoneyEntry } from "../../lib/types";
import { monthSummary, rupees, savingsBalance } from "../../lib/money";
import { Bar, Confirm, Field } from "../../components/ui";
import Banner from "../../components/Banner";
import Pots from "../../components/Pots";

const KIND: Record<MoneyEntry["type"], string> = { Expense: "Spent", Income: "Came in", Saving: "Moved to savings", Withdrawal: "Took from savings" };

export default function MoneyPage() {
  const { state, today, run } = useStore();
  const [month, setMonth] = useState(today);
  const [f, setF] = useState({ title: "", amount: "", type: "Expense" as MoneyEntry["type"], category: "", date: today });
  const [remove, setRemove] = useState<string | null>(null);
  const list = state.money.filter((m) => m.date.slice(0, 7) === month.slice(0, 7)).sort((a, b) => b.date.localeCompare(a.date));
  const m = monthSummary(list, state.savePercent);
  const current = month.slice(0, 7) === today.slice(0, 7);
  const inSavings = savingsBalance(state.money);
  const markSaved = () =>
    run((s) => A.addMoney(s, { id: A.uid("m"), date: today, title: "Moved to savings", amount: m.canMove, type: "Saving", category: "" }, today));

  return (
    <>
      <Banner page="money" title="Money" subtitle="See what is left, and how much of it to put away." />
      <div className="row" style={{ marginBottom: 12 }}>
        <button className="iconbtn" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft size={18} /></button>
        <h2 style={{ minWidth: 170, textAlign: "center" }}>{fmt(month, { month: "long", year: "numeric" })}</h2>
        <button className="iconbtn" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}><ChevronRight size={18} /></button>
      </div>
      <div className="tiles">
        {([["Came in", m.income], ["Spent", m.spent], ["Moved to savings", m.saved], ...(m.withdrawn ? [["Took from savings", m.withdrawn] as const] : []), ["Left this month", m.left]] as const).map(([name, value]) => (
          <div className={`panel tile ${name === "Left this month" ? (value < 0 ? "short" : "left") : ""}`} key={name}><b className="display num">{rupees(value)}</b><span className="small muted">{name}</span></div>
        ))}
      </div>

      <section className="panel plan">
        <div className="panel-head">
          <h2>Savings plan</h2>
          <label className="row small">Save
            <input type="number" aria-label="Percent to save" min={0} max={100} value={state.savePercent || ""} placeholder="0"
              onChange={(e) => run((s) => ({ ...s, savePercent: Math.min(100, Math.max(0, Math.round(Number(e.target.value) || 0))) }))} />
            % of money that comes in
          </label>
        </div>
        {m.income === 0 ? (
          <p>Add the money that came in {current ? "this month" : "that month"} (type <b>Came in</b>) and you will see how much to save.</p>
        ) : (
          <>
            <p className="plan-line">
              {m.toSave === 0 ? <>Savings target of <b>{rupees(m.target)}</b> met.</>
                : !current ? <>You were <b>{rupees(m.toSave)}</b> short of the {rupees(m.target)} target.</>
                : m.canMove === 0 ? <>Nothing is left to put aside this month. The target was {rupees(m.target)}.</>
                : <>Put <b>{rupees(m.canMove)}</b> into savings.</>}
              {current && m.toSave > 0 && m.canMove > 0 && m.canMove < m.toSave && <> That is all that is left, {rupees(m.toSave - m.canMove)} under your {rupees(m.target)} target.</>}
              {current && m.spendable > 0 && <> {m.toSave > 0 ? "Then you have" : "You have"} <b>{rupees(m.spendable)}</b> to spend.</>}
            </p>
            {m.left < 0 && <p className="small short-note">You are {rupees(-m.left)} over: more went out than came in.</p>}
            <Bar value={m.target ? m.saved / m.target : 0} label="Saved towards this month's target" />
            {current && m.canMove > 0 && <button className="btn primary" style={{ marginTop: 12 }} onClick={markSaved}>I have moved {rupees(m.canMove)} to savings</button>}
          </>
        )}
        <p className="small muted" style={{ marginTop: 12 }}>
          Left = came in − spent − moved to savings + taken from savings. The app does not touch your bank: transfer the money yourself, then record it here. In savings now: <b>{rupees(inSavings)}</b>.
          {inSavings < 0 && <> You have taken out more than you have recorded putting in.</>}
        </p>
      </section>

      <Pots />

      <div className="cols">
        <section className="panel">
          <h2 style={{ marginBottom: 8 }}>Entries</h2>
          {list.map((e) => (
            <div className="item" key={e.id}>
              <div className="grow"><div className="title">{e.title}</div><div className="small muted">{[fmt(e.date), KIND[e.type], e.category].filter(Boolean).join(", ")}</div></div>
              <b className="num">{rupees(e.amount)}</b>
              <button className="iconbtn" aria-label={`Delete ${e.title}`} onClick={() => setRemove(e.id)}><Trash2 size={14} /></button>
            </div>
          ))}
          {!list.length && <p className="muted small">Nothing logged this month.</p>}
        </section>
        <section className="panel">
          <h2 style={{ marginBottom: 12 }}>Add an entry</h2>
          <form className="form" onSubmit={(e) => {
            e.preventDefault();
            if (!f.title.trim() || !(Number(f.amount) > 0) || !f.date || f.date > today) return;
            run((s) => A.addMoney(s, { id: A.uid("m"), date: f.date, title: f.title.trim(), amount: Number(f.amount), type: f.type, category: f.category.trim() }, today));
            setMonth(f.date);
            setF({ ...f, title: "", amount: "" });
          }}>
            <Field label="What"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Lunch, stipend, savings" /></Field>
            <div className="form-row">
              <Field label="Amount (₹)"><input type="number" min={0} step="any" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
              <Field label="Type"><select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as MoneyEntry["type"] })}>{(["Expense", "Income", "Saving", "Withdrawal"] as const).map((t) => <option key={t} value={t}>{KIND[t]}</option>)}</select></Field>
            </div>
            <div className="form-row">
              <Field label="Category"><input value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} placeholder="Food" /></Field>
              <Field label="Date"><input type="date" max={today} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
            </div>
            <div className="row between"><span className="small muted">+5 XP once a day</span><button className="btn primary">Add entry</button></div>
          </form>
        </section>
      </div>
      {remove && <Confirm title="Delete this entry?" body="It is removed from your money log." action="Delete" onClose={() => setRemove(null)} onConfirm={() => run((s) => A.removeMoney(s, remove))} />}
    </>
  );
}
