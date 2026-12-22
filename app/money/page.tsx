"use client";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { useState } from "react";
import * as A from "../../lib/actions";
import { addMonths, fmt } from "../../lib/date";
import { useStore } from "../../lib/store";
import type { MoneyEntry } from "../../lib/types";
import { Confirm, Field } from "../../components/ui";
import Banner from "../../components/Banner";

const rupees = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function MoneyPage() {
  const { state, today, run } = useStore();
  const [month, setMonth] = useState(today);
  const [f, setF] = useState({ title: "", amount: "", type: "Expense" as MoneyEntry["type"], category: "", date: today });
  const [remove, setRemove] = useState<string | null>(null);
  const list = state.money.filter((m) => m.date.slice(0, 7) === month.slice(0, 7)).sort((a, b) => b.date.localeCompare(a.date));
  const sum = (t: MoneyEntry["type"]) => list.filter((m) => m.type === t).reduce((a, m) => a + m.amount, 0);

  return (
    <>
      <Banner page="money" title="Money" subtitle="Write down what comes in, goes out and gets saved." />
      <div className="row" style={{ marginBottom: 12 }}>
        <button className="iconbtn" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft size={18} /></button>
        <h2 style={{ minWidth: 170, textAlign: "center" }}>{fmt(month, { month: "long", year: "numeric" })}</h2>
        <button className="iconbtn" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}><ChevronRight size={18} /></button>
      </div>
      <div className="tiles">
        {(["Income", "Expense", "Saving"] as const).map((t) => <div className="panel tile" key={t}><b className="display num">{rupees(sum(t))}</b><span className="small muted">{t === "Saving" ? "Saved" : t === "Expense" ? "Spent" : "Came in"}</span></div>)}
      </div>
      <div className="cols">
        <section className="panel">
          <h2 style={{ marginBottom: 8 }}>Entries</h2>
          {list.map((m) => (
            <div className="item" key={m.id}>
              <div className="grow"><div className="title">{m.title}</div><div className="small muted">{[fmt(m.date), m.type, m.category].filter(Boolean).join(", ")}</div></div>
              <b className="num">{rupees(m.amount)}</b>
              <button className="iconbtn" aria-label={`Delete ${m.title}`} onClick={() => setRemove(m.id)}><Trash2 size={14} /></button>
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
              <Field label="Type"><select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as MoneyEntry["type"] })}><option>Expense</option><option>Income</option><option>Saving</option></select></Field>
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
