"use client";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { useState } from "react";
import * as A from "../../lib/actions";
import { addMonths, fmt } from "../../lib/date";
import { useStore } from "../../lib/store";
import type { MoneyEntry } from "../../lib/types";
import { clubSummary, monthSummary, rupees, savingsBalance } from "../../lib/money";
import { Confirm, Field, Seg } from "../../components/ui";
import Banner from "../../components/Banner";
import Savings from "../../components/Pots";
import Club from "../../components/Club";

const KIND: Record<MoneyEntry["type"], string> = { Expense: "Spent", Income: "Came in", Saving: "Moved to savings", Withdrawal: "Took from savings" };

export default function MoneyPage() {
  const { state, today, run } = useStore();
  const [month, setMonth] = useState(today);
  const [f, setF] = useState({ title: "", amount: "", type: "Expense" as MoneyEntry["type"], category: "", date: today });
  const [view, setView] = useState<"mine" | "club">("mine");
  const [filter, setFilter] = useState<"all" | "Expense" | "Income" | "saved">("all");
  const [all, setAll] = useState(false);
  const [remove, setRemove] = useState<string | null>(null);
  const list = state.money.filter((m) => m.date.slice(0, 7) === month.slice(0, 7)).sort((a, b) => b.date.localeCompare(a.date));
  const m = monthSummary(list, state.savePercent);
  const held = clubSummary(state.club).holding;
  const shown = list.filter((e) => filter === "all" || (filter === "saved" ? e.type === "Saving" || e.type === "Withdrawal" : e.type === filter));
  const total = filter === "saved" ? savingsBalance(shown) : shown.reduce((a, e) => a + e.amount, 0);
  return (
    <>
      <Banner page="money" title="Money" subtitle="See what is left, and how much of it to put away." />
      <div style={{ marginBottom: 14 }}>
        <Seg label="Whose money" value={view} onChange={setView} options={[["mine", "My money"], ["club", "Club money"]]} />
      </div>
      {view === "club" ? <Club /> : <>
      <div className="row" style={{ marginBottom: 12 }}>
        <button className="iconbtn" aria-label="Previous month" onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft size={18} /></button>
        <h2 style={{ minWidth: 170, textAlign: "center" }}>{fmt(month, { month: "long", year: "numeric" })}</h2>
        <button className="iconbtn" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}><ChevronRight size={18} /></button>
      </div>
      <div className="tiles">
        {([["Came in", m.income], ["Spent", m.spent], ["In savings now", savingsBalance(state.money)], ["Left this month", m.left]] as const).map(([name, value]) => (
          <div className={`panel tile ${name === "Left this month" ? (value < 0 ? "short" : "left") : ""}`} key={name}><b className="display num">{rupees(value)}</b><span className="small muted">{name}</span></div>
        ))}
      </div>

      {held > 0 && <p className="small muted" style={{ marginBottom: 14 }}>Your bank also holds <b>{rupees(held)}</b> of club money. It is not counted here, so leave it alone.</p>}

      <Savings month={m} current={month.slice(0, 7) === today.slice(0, 7)} />

      <div className="cols">
        <section className="panel">
          <div className="panel-head">
            <h2>Entries</h2>
            <Seg label="Show" value={filter} onChange={(v) => { setFilter(v); setAll(false); }} options={[["all", "All"], ["Expense", "Spent"], ["Income", "Came in"], ["saved", "Saved"]]} />
          </div>
          {filter !== "all" && shown.length > 0 && <p className="small muted">{filter === "saved" ? "Net saved" : "Total"} this month: <b>{rupees(total)}</b></p>}
          {(all ? shown : shown.slice(0, 6)).map((e) => (
            <div className="item" key={e.id}>
              <div className="grow"><div className="title">{e.title}</div><div className="small muted">{[fmt(e.date), e.title === KIND[e.type] ? "" : KIND[e.type], e.category === e.title ? "" : e.category].filter(Boolean).join(", ")}</div></div>
              <b className="num">{rupees(e.amount)}</b>
              <button className="iconbtn" aria-label={`Delete ${e.title}`} onClick={() => setRemove(e.id)}><Trash2 size={14} /></button>
            </div>
          ))}
          {shown.length > 6 && <button className="btn small" style={{ marginTop: 10 }} onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${shown.length}`}</button>}
          {!shown.length && <p className="muted small">{list.length ? "Nothing matches this month." : "Nothing logged this month."}</p>}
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
            <Seg label="Type" value={f.type} onChange={(type) => setF({ ...f, type })} options={[["Expense", "Spent"], ["Income", "Came in"]]} />
            <Field label="What"><input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Lunch, stipend" /></Field>
            <div className="form-row">
              <Field label="Amount (₹)"><input type="number" min={0} step="any" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
            </div>
            <div className="form-row">
              <Field label="Category"><input value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} placeholder="Food" /></Field>
              <Field label="Date"><input type="date" max={today} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
            </div>
            <div className="row between"><span className="small muted">+5 XP once a day</span><button className="btn primary">Add entry</button></div>
          </form>
        </section>
      </div>
      </>}
      {remove && <Confirm title="Delete this entry?" body="It is removed from your money log." action="Delete" onClose={() => setRemove(null)} onConfirm={() => run((s) => A.removeMoney(s, remove))} />}
    </>
  );
}
