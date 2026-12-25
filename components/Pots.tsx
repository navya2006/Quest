"use client";
import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import * as A from "../lib/actions";
import { addDays, fmt } from "../lib/date";
import { potBalance, potStatus, rupees, savingsBalance, type MonthSummary } from "../lib/money";
import { useStore } from "../lib/store";
import type { SavingsPot } from "../lib/types";
import { Bar, Field, Modal, Seg } from "./ui";

type Open = { kind: "add" | "use"; pot?: SavingsPot } | { kind: "goal"; pot?: SavingsPot };

/** Everything about savings: this month's target, the general pot, and one card per goal. */
export default function Savings({ month, current }: { month: MonthSummary; current: boolean }) {
  const { state, today, run } = useStore();
  const [open, setOpen] = useState<Open | null>(null);
  const general = potBalance(state.money);
  const close = () => setOpen(null);
  const markSaved = () =>
    run((s) => A.addMoney(s, { id: A.uid("m"), date: today, title: "Moved to savings", amount: month.canMove, type: "Saving", category: "" }, today));

  return (
    <section className="panel plan">
      <div className="panel-head">
        <h2>Savings</h2>
        <button className="btn small" onClick={() => setOpen({ kind: "goal" })}><Plus size={14} /> New goal</button>
      </div>

      <div className="row between" style={{ marginBottom: 16 }}>
        <span>
          {month.income === 0 ? (current ? "Add money that comes in to get a savings target." : "No money came in that month.")
            : month.toSave === 0 ? <>This month&apos;s <b>{rupees(month.target)}</b> target is met.</>
            : !current ? <><b>{rupees(month.toSave)}</b> short of the {rupees(month.target)} target.</>
            : month.canMove === 0 ? <>Nothing left to put toward the {rupees(month.target)} target.</>
            : <>Put <b>{rupees(month.canMove)}</b> into savings this month.</>}
          {current && month.canMove > 0 && <button className="btn small primary" style={{ marginLeft: 10 }} onClick={markSaved}>Done, I moved it</button>}
        </span>
        <label className="row small muted" style={{ gap: 6 }}>Target
          <input type="number" aria-label="Percent to save" min={0} max={100} value={state.savePercent || ""} placeholder="0" style={{ width: 62 }}
            onChange={(e) => run((s) => ({ ...s, savePercent: Math.min(100, Math.max(0, Math.round(Number(e.target.value) || 0))) }))} />
          %
        </label>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 240px), 1fr))", gap: 12 }}>
        <Card name="General savings" have={general} onAdd={() => setOpen({ kind: "add" })} onUse={() => setOpen({ kind: "use" })}>
          <div className="small muted">Not set aside for anything yet.</div>
        </Card>
        {[...state.pots].sort((a, b) => a.due.localeCompare(b.due)).map((p) => {
          const s = potStatus(p, state.money, today);
          const date = fmt(p.due);
          return (
            <Card key={p.id} name={p.name} have={s.have} of={p.target} onEdit={() => setOpen({ kind: "goal", pot: p })} onAdd={() => setOpen({ kind: "add", pot: p })} onUse={() => setOpen({ kind: "use", pot: p })}>
              <Bar value={s.have / p.target} label={`Saved for ${p.name}`} />
              <div className="small muted">
                {s.short === 0 ? "Fully saved."
                  : s.daysLeft < 0 ? `${date} has passed, ${rupees(s.short)} short.`
                  : s.daysLeft <= 7 ? `${rupees(s.short)} to go by ${date}.`
                  : `${rupees(s.weekly)} a week until ${date}.`}
              </div>
            </Card>
          );
        })}
      </div>

      {open?.kind === "goal" && <GoalForm pot={open.pot} onClose={close} />}
      {open?.kind === "add" && <AddMoney pot={open.pot} onClose={close} />}
      {open?.kind === "use" && <UseMoney pot={open.pot} onClose={close} />}
    </section>
  );
}

function Card({ name, have, of, children, onAdd, onUse, onEdit }: { name: string; have: number; of?: number; children: React.ReactNode; onAdd: () => void; onUse: () => void; onEdit?: () => void }) {
  return (
    <div className="pot" style={{ border: "1px solid var(--line)", borderRadius: "var(--radius)", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
      <div className="row between" style={{ flexWrap: "nowrap", minHeight: 32 }}>
        <b className="grow" style={{ overflowWrap: "anywhere" }}>{name}</b>
        {onEdit && <button className="iconbtn" aria-label={`Edit ${name}`} onClick={onEdit}><Pencil size={14} /></button>}
      </div>
      <div><b className="num" style={{ fontSize: 22 }}>{rupees(have)}</b>{of !== undefined && <span className="small muted"> of {rupees(of)}</span>}</div>
      {children}
      <div className="row" style={{ marginTop: "auto" }}>
        <button className="btn small primary grow" onClick={onAdd}>Add</button>
        <button className="btn small grow" disabled={!(have > 0)} onClick={onUse}>Use</button>
      </div>
    </div>
  );
}

const money = (n: number) => (n > 0 ? String(n) : "");

function AddMoney({ pot, onClose }: { pot?: SavingsPot; onClose: () => void }) {
  const { state, today, run } = useStore();
  const general = potBalance(state.money);
  const [amount, setAmount] = useState("");
  const [from, setFrom] = useState<"spending" | "general">("spending");
  const value = Number(amount);
  const over = from === "general" && value > general;
  return (
    <Modal title={pot ? `Add to ${pot.name}` : "Add to savings"} onClose={onClose}>
      <form className="form" onSubmit={(e) => {
        e.preventDefault();
        if (!(value > 0) || over) return;
        run((s) => from === "general" && pot
          ? A.takeFromSavings(s, { amount: value, how: "move", to: pot.id }, today)
          : A.addMoney(s, { id: A.uid("m"), date: today, title: pot?.name ?? "Moved to savings", amount: value, type: "Saving", category: "", pot: pot?.id }, today));
        onClose();
      }}>
        <Field label="Amount (₹)"><input type="number" min={0} step="any" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        {pot && general > 0 && <Field label="Take it from"><select value={from} onChange={(e) => setFrom(e.target.value as "spending" | "general")}>
          <option value="spending">Spending money</option>
          <option value="general">General savings ({rupees(general)})</option>
        </select></Field>}
        {over && <span className="small muted">General savings has {rupees(general)}.</span>}
        <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn primary" disabled={!(value > 0) || over}>Add</button></div>
      </form>
    </Modal>
  );
}

function UseMoney({ pot, onClose }: { pot?: SavingsPot; onClose: () => void }) {
  const { state, today, run } = useStore();
  const have = potBalance(state.money, pot?.id);
  const others = [...(pot ? [{ id: "", name: "General savings" }] : []), ...state.pots.filter((p) => p.id !== pot?.id)];
  const [amount, setAmount] = useState(money(have));
  const [how, setHow] = useState<A.SavingsUse>("back");
  const [to, setTo] = useState(others[0]?.id ?? "");
  const value = Number(amount);
  const ok = value > 0 && value <= have;
  const options: Array<[A.SavingsUse, string]> = [["back", "Back to spending"], ["spent", "I spent it"], ...(others.length ? [["move", "Move it"] as [A.SavingsUse, string]] : [])];
  return (
    <Modal title={`Use ${pot?.name ?? "general savings"}`} onClose={onClose}>
      <form className="form" onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        run((s) => A.takeFromSavings(s, { from: pot?.id, amount: value, how, to: how === "move" ? to || undefined : undefined }, today));
        onClose();
      }}>
        <Field label="Amount (₹)"><input type="number" min={0} step="any" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
        <Seg label="What happens to it" value={how} onChange={setHow} options={options} />
        {how === "move" && <Field label="Move to"><select value={to} onChange={(e) => setTo(e.target.value)}>{others.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
        <span className="small muted">
          {!ok && value > have ? `There is ${rupees(have)} here.`
            : how === "back" ? "It becomes money you can spend this month."
            : how === "move" ? "It stays in savings, under the other name."
            : pot && value >= have ? "Recorded as spent, and this goal closes."
            : "Recorded as spent."}
        </span>
        <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn primary" disabled={!ok}>Confirm</button></div>
      </form>
    </Modal>
  );
}

function GoalForm({ pot, onClose }: { pot?: SavingsPot; onClose: () => void }) {
  const { today, run } = useStore();
  const [name, setName] = useState(pot?.name ?? "");
  const [target, setTarget] = useState(pot ? String(pot.target) : "");
  const [due, setDue] = useState(pot?.due ?? addDays(today, 30));
  const [sure, setSure] = useState(false);
  return (
    <Modal title={pot ? "Edit goal" : "New savings goal"} onClose={onClose}>
      <form className="form" onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim() || !(Number(target) > 0) || !due) return;
        run((s) => A.savePot(s, { id: pot?.id ?? A.uid("p"), name: name.trim(), target: Number(target), due }));
        onClose();
      }}>
        <Field label="Saving for"><input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Birthday present" /></Field>
        <div className="form-row">
          <Field label="Amount needed (₹)"><input required type="number" min={1} step="any" value={target} onChange={(e) => setTarget(e.target.value)} /></Field>
          <Field label="Save it by"><input required type="date" min={pot ? undefined : today} value={due} onChange={(e) => setDue(e.target.value)} /></Field>
        </div>
        {sure && <span className="small muted">Its money moves to general savings. Press delete again to confirm.</span>}
        <div className="row between">
          {pot ? <button type="button" className="btn danger" onClick={() => { if (!sure) return setSure(true); run((s) => A.removePot(s, pot.id)); onClose(); }}>Delete goal</button> : <span />}
          <button className="btn primary">{pot ? "Save changes" : "Add goal"}</button>
        </div>
      </form>
    </Modal>
  );
}
