"use client";
import { Plus } from "lucide-react";
import { useState } from "react";
import * as A from "../../lib/actions";
import { useStore } from "../../lib/store";
import type { VisionCard } from "../../lib/types";
import { Confirm, Field, ImagePicker, Modal } from "../../components/ui";
import Banner from "../../components/Banner";
import { art } from "../../lib/art";

export default function VisionPage() {
  const { state, run } = useStore();
  const [editing, setEditing] = useState<VisionCard | null>(null);
  const [remove, setRemove] = useState<string | null>(null);
  const blank = (): VisionCard => ({ id: A.uid("v"), title: "", description: "" });
  const exists = editing && state.vision.some((v) => v.id === editing.id);
  return (
    <>
      <Banner page="vision" title="2027 vision" subtitle="Pictures and words for how you want your days to feel.">
        <button className="btn primary" onClick={() => setEditing(blank())}><Plus size={16} />Add card</button>
      </Banner>
      <div className="cards">
        {state.vision.map((v, i) => (
          <article className="panel" key={v.id}>
            <img className="vision-img" src={v.image ?? art((["summit", "morning", "dawn", "desk", "run", "journal"] as const)[i % 6])} alt="" />
            <h2>{v.title}</h2>
            <p className="muted" style={{ marginTop: 6, whiteSpace: "pre-wrap" }}>{v.description}</p>
            <div className="row" style={{ marginTop: 12 }}><button className="btn small" onClick={() => setEditing(v)}>Edit</button><button className="btn small danger" onClick={() => setRemove(v.id)}>Delete</button></div>
          </article>
        ))}
      </div>
      {!state.vision.length && <div className="empty"><img className="empty-art" src={art("polaroids")} alt="" />Your board is empty. Add the first thing you can picture about your 2027.</div>}
      {editing && (
        <Modal title={exists ? "Edit card" : "Add card"} onClose={() => setEditing(null)}>
          <form className="form" onSubmit={(e) => { e.preventDefault(); if (!editing.title.trim()) return; run((s) => A.saveVision(s, editing)); setEditing(null); }}>
            <Field label="Title"><input required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} placeholder="Calm, focused mornings" /></Field>
            <Field label="Description"><textarea value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></Field>
            <ImagePicker label="Your picture (optional)" value={editing.image} max={800} onChange={(image) => setEditing((x) => x && { ...x, image })} />
            <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn primary">Save card</button></div>
          </form>
        </Modal>
      )}
      {remove && <Confirm title="Delete this card?" body="The card and its picture are removed." action="Delete" onClose={() => setRemove(null)} onConfirm={() => run((s) => A.deleteVision(s, remove))} />}
    </>
  );
}
