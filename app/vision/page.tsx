"use client";
import { ImagePlus, Pencil, StickyNote, Trash2 } from "lucide-react";
import { useState } from "react";
import * as A from "../../lib/actions";
import { linksIn } from "../../lib/pinterest";
import { useStore } from "../../lib/store";
import { NOTE_COLORS, type VisionCard } from "../../lib/types";
import { Confirm, Field, ImagePicker, Modal } from "../../components/ui";
import Banner from "../../components/Banner";
import { art } from "../../lib/art";

const INK = "#2a2140";
const blank = (patch: Partial<VisionCard> = {}): VisionCard => ({ id: A.uid("v"), title: "", description: "", ...patch });

export default function VisionPage() {
  const { state, run } = useStore();
  const [editing, setEditing] = useState<VisionCard | null>(null);
  const [adding, setAdding] = useState(false);
  const [remove, setRemove] = useState<string | null>(null);
  const exists = editing && state.vision.some((v) => v.id === editing.id);
  const filled = editing && (editing.title.trim() || editing.description.trim() || editing.image);

  return (
    <>
      <Banner page="vision" title="2027 vision" subtitle="Pictures and words for the life you are calling in.">
        <button className="btn primary" onClick={() => setAdding(true)}><ImagePlus size={16} />Add pictures</button>
        <button className="btn" style={{ background: "rgba(255,250,247,.92)", color: INK }} onClick={() => setEditing(blank({ color: NOTE_COLORS[0][1] }))}><StickyNote size={16} />Add note</button>
      </Banner>

      <div className="board" style={{ columnWidth: 240, columnGap: 14 }}>
        {[...state.vision].reverse().map((v) => (
          <Card key={v.id} card={v} onEdit={() => setEditing(v)} onDelete={() => setRemove(v.id)} />
        ))}
      </div>
      {!state.vision.length && <div className="empty"><img className="empty-art" src={art("polaroids")} alt="" />Your board is empty. Paste a Pinterest link or write yourself a note.</div>}

      {adding && <AddPictures onClose={() => setAdding(false)} />}
      {editing && (
        <Modal title={exists ? "Edit card" : "Add a note"} onClose={() => setEditing(null)}>
          <form className="form" onSubmit={(e) => { e.preventDefault(); if (!filled) return; run((s) => A.saveVision(s, editing)); setEditing(null); }}>
            <Field label="Title (optional)"><input value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></Field>
            <Field label="Note"><textarea value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} placeholder="I am..." /></Field>
            <div className="field">
              Colour
              <div className="row" role="group" aria-label="Colour">
                {NOTE_COLORS.map(([name, hex]) => (
                  <button key={hex} type="button" aria-label={name} title={name} aria-pressed={editing.color === hex} onClick={() => setEditing({ ...editing, color: hex })}
                    style={{ width: 32, height: 32, borderRadius: "50%", background: hex, border: "1px solid var(--line)", outline: editing.color === hex ? "2px solid var(--ink)" : "none", outlineOffset: 2, cursor: "pointer" }} />
                ))}
              </div>
            </div>
            <ImagePicker label="Picture (optional)" value={editing.image} max={800} onChange={(image) => setEditing((x) => x && { ...x, image })} />
            <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn primary" disabled={!filled}>Save</button></div>
          </form>
        </Modal>
      )}
      {remove && <Confirm title="Delete this card?" body="The card and its picture are removed from your board." action="Delete" onClose={() => setRemove(null)} onConfirm={() => run((s) => A.deleteVision(s, remove))} />}
    </>
  );
}

function Card({ card, onEdit, onDelete }: { card: VisionCard; onEdit: () => void; onDelete: () => void }) {
  const [broken, setBroken] = useState<string>();
  const words = card.title || card.description;
  // Cards made before notes had colours keep the painting they were shown with.
  const image = card.image ?? (card.color ? undefined : art("summit"));
  const name = card.title || (card.image ? "picture" : "note");
  const tool = { background: "rgba(255,255,255,.88)", color: INK } as const;

  return (
    <article className="vision-card" style={{ breakInside: "avoid", marginBottom: 14, position: "relative", borderRadius: "var(--radius)", overflow: "hidden", border: "1px solid var(--line)", background: card.color ?? "var(--panel)", color: card.color ? INK : undefined }}>
      {image && (broken === image
        ? <p className="small" style={{ padding: "52px 16px 16px" }}>This picture could not be loaded.</p>
        : <img src={image} alt={card.title} referrerPolicy="no-referrer" onError={() => setBroken(image)} style={{ display: "block", width: "100%", minHeight: 80 }} />)}
      {words && (
        <div style={{ padding: image ? "12px 14px" : "52px 16px 18px", overflowWrap: "anywhere" }}>
          {card.title && <h2 style={{ color: "inherit" }}>{card.title}</h2>}
          {card.description && <p style={{ marginTop: card.title ? 6 : 0, whiteSpace: "pre-wrap" }}>{card.description}</p>}
        </div>
      )}
      <div className="row" style={{ position: "absolute", top: 8, right: 8, gap: 4, flexWrap: "nowrap" }}>
        <button className="iconbtn" style={tool} aria-label={`Edit ${name}`} onClick={onEdit}><Pencil size={14} /></button>
        <button className="iconbtn" style={tool} aria-label={`Delete ${name}`} onClick={onDelete}><Trash2 size={14} /></button>
      </div>
    </article>
  );
}

function AddPictures({ onClose }: { onClose: () => void }) {
  const { run } = useStore();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const add = (image: string) => run((s) => A.saveVision(s, blank({ image })));

  const fetchAll = async () => {
    const links = linksIn(text);
    if (!links.length) return setErrors(["Paste a link that starts with https://"]);
    setBusy(true);
    setErrors([]);
    const failed: Array<[string, string]> = [];
    for (const link of links) {
      try {
        const res = await fetch(`/api/pin?url=${encodeURIComponent(link)}`);
        const data = (await res.json()) as { image?: string; error?: string };
        if (data.image) add(data.image);
        else failed.push([link, data.error ?? "That did not work."]);
      } catch {
        failed.push([link, "Could not reach the app. Reload the page and try again."]);
      }
    }
    setBusy(false);
    if (!failed.length) return onClose();
    setText(failed.map(([l]) => l).join("\n"));
    setErrors(failed.map(([l, why]) => `${l}: ${why}`));
  };

  return (
    <Modal title="Add pictures" onClose={onClose}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); void fetchAll(); }}>
        <Field label="Pinterest links"><textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={"https://pin.it/...\nOne link or several"} /></Field>
        {errors.map((x) => <p key={x} className="small" style={{ color: "var(--bad)", overflowWrap: "anywhere" }}>{x}</p>)}
        <div className="row" style={{ justifyContent: "flex-end" }}><button className="btn primary" disabled={busy || !text.trim()}>{busy ? "Fetching..." : "Add to board"}</button></div>
        <ImagePicker label="Or upload from this device" max={800} onChange={(image) => { if (image) { add(image); onClose(); } }} />
      </form>
    </Modal>
  );
}
