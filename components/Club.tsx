"use client";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import * as A from "../lib/actions";
import { fmt } from "../lib/date";
import { clubSummary, rupees } from "../lib/money";
import { useStore } from "../lib/store";
import type { ClubEntry } from "../lib/types";
import { Confirm, Field, Seg } from "./ui";

/** Money held for the club. It is kept apart from your own and carries over from month to month. */
export default function Club() {
  const { state, today, run } = useStore();
  const [filter, setFilter] = useState<"all" | ClubEntry["type"]>("all");
  const [f, setF] = useState({ type: "in" as ClubEntry["type"], who: "", purpose: "", amount: "", date: today });
  const [remove, setRemove] = useState<string | null>(null);
  const c = clubSummary(state.club);
  const list = state.club.filter((e) => filter === "all" || e.type === filter).sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <div className="tiles">
        {([["Received", c.received], ["Spent", c.spent], [c.holding < 0 ? "The club owes you" : "Club money with you", Math.abs(c.holding)]] as const).map(([name, value], i) => (
          <div className={`panel tile ${i === 2 ? "left" : ""}`} key={name}><b className="display num">{rupees(value)}</b><span className="small muted">{name}</span></div>
        ))}
      </div>
      <div className="cols">
        <section className="panel">
          <div className="panel-head">
            <h2>Club entries</h2>
            <Seg label="Show" value={filter} onChange={setFilter} options={[["all", "All"], ["in", "Received"], ["out", "Spent"]]} />
          </div>
          {list.map((e) => (
            <div className="item" key={e.id}>
              <div className="grow"><div className="title">{e.who}</div><div className="small muted">{[fmt(e.date, { day: "numeric", month: "short", year: "numeric" }), e.type === "in" ? "Received" : "Spent", e.purpose].filter(Boolean).join(", ")}</div></div>
              <b className="num">{e.type === "in" ? "+" : "−"}{rupees(e.amount)}</b>
              <button className="iconbtn" aria-label={`Delete ${e.who}`} onClick={() => setRemove(e.id)}><Trash2 size={14} /></button>
            </div>
          ))}
          {!list.length && <p className="muted small">{state.club.length ? "Nothing matches." : "Add your first sponsorship or donation."}</p>}
        </section>
        <section className="panel">
          <h2 style={{ marginBottom: 12 }}>Add club money</h2>
          <form className="form" onSubmit={(e) => {
            e.preventDefault();
            if (!f.who.trim() || !(Number(f.amount) > 0) || !f.date || f.date > today) return;
            run((s) => A.addClub(s, { id: A.uid("c"), date: f.date, type: f.type, who: f.who.trim(), purpose: f.purpose.trim(), amount: Number(f.amount) }, today));
            setF({ ...f, who: "", purpose: "", amount: "" });
          }}>
            <Seg label="Club entry type" value={f.type} onChange={(type) => setF({ ...f, type })} options={[["in", "Received"], ["out", "Spent"]]} />
            <Field label={f.type === "in" ? "From" : "Paid to"}><input value={f.who} onChange={(e) => setF({ ...f, who: e.target.value })} placeholder={f.type === "in" ? "Sponsor or donor" : "Vendor or person"} /></Field>
            <Field label="What for (optional)"><input value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })} placeholder="Event, posters, prizes" /></Field>
            <div className="form-row">
              <Field label="Amount (₹)"><input type="number" min={0} step="any" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
              <Field label="Date"><input type="date" max={today} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
            </div>
            <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn primary">Add entry</button></div>
          </form>
        </section>
      </div>
      {remove && <Confirm title="Delete this club entry?" body="It is removed from the club's records here." action="Delete" onClose={() => setRemove(null)} onConfirm={() => run((s) => A.removeClub(s, remove))} />}
    </>
  );
}
