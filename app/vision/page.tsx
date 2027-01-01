"use client";
import { ImagePlus, Minus, Pencil, Plus, StickyNote, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import * as A from "../../lib/actions";
import { collage, type Piece } from "../../lib/collage";
import { isPinPicture, linksIn } from "../../lib/pinterest";
import { useStore } from "../../lib/store";
import { NOTE_COLORS, type VisionCard } from "../../lib/types";
import { Confirm, Field, ImagePicker, Modal, shrink } from "../../components/ui";
import Banner from "../../components/Banner";
import { art } from "../../lib/art";

const INK = "#2a2140";
const GAP = 8;
const SIZES = ["Small", "Medium", "Large"] as const;
const blank = (patch: Partial<VisionCard> = {}): VisionCard => ({ id: A.uid("v"), title: "", description: "", ...patch });

/** Fetches a Pin's picture through our server and returns a copy that is saved with the card. */
async function copyPin(link: string): Promise<string> {
  const res = await fetch(`/api/pin?url=${encodeURIComponent(link)}`);
  const type = res.headers.get("content-type") ?? "";
  if (res.ok && type.startsWith("image/")) return shrink(await res.blob(), 800);
  const why = type.includes("json") ? ((await res.json()) as { error?: string }).error : undefined;
  throw new Error(why ?? "Reload the page and try again.");
}

/** A card with nothing left on it: its picture was dropped. */
const isEmpty = (v: VisionCard) => !v.image && !v.color && !v.title && !v.description;

/** The picture on a card. Titled cards made before notes had colours keep the painting they were shown with. */
const pictureOf = (v: VisionCard) => v.image ?? (v.color || isEmpty(v) ? undefined : art("summit"));

export default function VisionPage() {
  const { state, run } = useStore();
  const [editing, setEditing] = useState<VisionCard | null>(null);
  const [adding, setAdding] = useState(false);
  const [remove, setRemove] = useState<string | null>(null);
  const [clearing, setClearing] = useState(false);
  const lost = state.vision.filter(isEmpty);
  const exists = editing && state.vision.some((v) => v.id === editing.id);
  const filled = editing && (editing.title.trim() || editing.description.trim() || editing.image);

  // Cards added before pictures were copied only hold a Pinterest link. Give each its own copy, once.
  const tried = useRef(new Set<string>());
  useEffect(() => {
    for (const { id, image } of state.vision) {
      if (!isPinPicture(image) || tried.current.has(id)) continue;
      tried.current.add(id);
      copyPin(image)
        .then((copy) => run((s) => {
          const card = s.vision.find((v) => v.id === id && v.image === image);
          return card ? A.saveVision(s, { ...card, image: copy }) : s;
        }))
        .catch(() => { /* the link stays, and this is tried again next visit */ });
    }
  }, [state.vision, run]);

  return (
    <>
      <Banner page="vision" title="2027 vision" subtitle="Pictures and words for the life you are calling in.">
        <button className="btn primary" onClick={() => setAdding(true)}><ImagePlus size={16} />Add pictures</button>
        <button className="btn" style={{ background: "rgba(255,250,247,.92)", color: INK }} onClick={() => setEditing(blank({ color: NOTE_COLORS[0][1] }))}><StickyNote size={16} />Add note</button>
      </Banner>

      {lost.length > 0 && (
        <div className="row" role="status" style={{ justifyContent: "space-between", marginBottom: 12 }}>
          <span>{lost.length === 1 ? "1 card has lost its picture." : `${lost.length} cards have lost their pictures.`} Paste the links again to get them back.</span>
          <button className="btn small" onClick={() => setClearing(true)}>Remove empty cards</button>
        </div>
      )}
      {clearing && <Confirm title="Remove empty cards?" body="Only cards with no picture and no words are removed." action="Remove" onClose={() => setClearing(false)} onConfirm={() => run((s) => s.vision.filter(isEmpty).reduce((next, v) => A.deleteVision(next, v.id), s))} />}

      <Board cards={state.vision} onEdit={setEditing} onDelete={setRemove} onResize={(v, size) => run((s) => A.saveVision(s, { ...v, size }))} />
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
            <div className="field">
              Size
              <div className="row" role="group" aria-label="Size">
                {SIZES.map((name, i) => (
                  <button key={name} type="button" className={`btn small ${(editing.size ?? 1) === i + 1 ? "primary" : ""}`} aria-pressed={(editing.size ?? 1) === i + 1} onClick={() => setEditing({ ...editing, size: i + 1 })}>{name}</button>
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

/** Rows a card's words need at a given width, so that notes are never cut off. */
const wordRows = (v: VisionCard, width: number, unit: number) => {
  const perLine = Math.max(8, Math.floor((width - 28) / 8));
  const lines = (text: string) => (text ? text.split("\n").reduce((n, line) => n + Math.max(1, Math.ceil(line.length / perLine)), 0) : 0);
  return Math.ceil((lines(v.title) * 26 + lines(v.description) * 22 + 48 + GAP) / unit);
};

function Board({ cards, onEdit, onDelete, onResize }: { cards: VisionCard[]; onEdit: (v: VisionCard) => void; onDelete: (id: string) => void; onResize: (v: VisionCard, size: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [shapes, setShapes] = useState<Record<string, number>>({});

  useEffect(() => {
    const el = box.current!;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const layout = useMemo(() => {
    if (!width || !cards.length) return null;
    const newest = [...cards].reverse();
    const most = Math.min(6, Math.max(3, Math.round(width / 190)));
    const wanted = newest.reduce((n, v) => n + (v.size ?? 1), 0);
    // A nearly empty board stays narrow instead of blowing one picture up to fill the page.
    const options = wanted < most ? [wanted] : [most, most - 1, most - 2].filter((n) => n >= 3);
    let chosen: (ReturnType<typeof collage> & { cell: number; unit: number; cols: number; cost: number }) | null = null;
    for (const cols of options) {
      const across = wanted < most ? most : cols;
      const cell = (width - GAP * (across - 1)) / across;
      const unit = cell / 4;
      const pieces: Piece[] = newest.map((v) => {
        const src = pictureOf(v);
        const note = !src;
        // On a narrow screen a note gets two columns so that it can be read.
        const w = Math.max(v.size ?? 1, note && cell < 150 ? 2 : 1);
        const across = (n: number) => n * cell + (n - 1) * GAP;
        const min = (n: number) => Math.max(2, v.title || v.description ? wordRows(v, across(n), unit) : 0);
        const rows = (n: number) => Math.max(min(n), Math.round((across(n) * (src ? shapes[src] ?? 1.25 : 0.8) + GAP) / unit));
        return { id: v.id, w, rows, min };
      });
      const next = collage(pieces, cols);
      const cost = next.score / newest.length + 0.08 * (most - cols);
      if (!chosen || cost < chosen.cost) chosen = { ...next, cell, unit, cols, cost };
    }
    return chosen;
  }, [cards, width, shapes]);

  return (
    <div ref={box} className="vision-board" style={{ position: "relative", height: layout ? layout.height * layout.unit - GAP : 0 }}>
      <style>{`
        .vision-tools { opacity: 0; pointer-events: none; transition: opacity .15s; }
        .vision-card:hover .vision-tools, .vision-card:focus-within .vision-tools { opacity: 1; pointer-events: auto; }
        .vision-card:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
      `}</style>
      {layout && cards.map((v) => {
        const t = layout.tiles.find((x) => x.id === v.id);
        if (!t) return null;
        return (
          <Card key={v.id} card={v} onEdit={() => onEdit(v)} onDelete={() => onDelete(v.id)} onResize={(size) => onResize(v, size)}
            onShape={(src, ratio) => setShapes((s) => (s[src] === ratio ? s : { ...s, [src]: ratio }))}
            place={{ left: t.x * (layout.cell + GAP), top: t.y * layout.unit, width: t.w * layout.cell + (t.w - 1) * GAP, height: t.h * layout.unit - GAP }} />
        );
      })}
    </div>
  );
}

function Card({ card, place, onEdit, onDelete, onResize, onShape }: {
  card: VisionCard;
  place: { left: number; top: number; width: number; height: number };
  onEdit: () => void;
  onDelete: () => void;
  onResize: (size: number) => void;
  onShape: (src: string, ratio: number) => void;
}) {
  const [broken, setBroken] = useState<string>();
  const image = pictureOf(card);
  const words = card.title || card.description;
  const name = card.title || (card.image ? "picture" : "note");
  const size = card.size ?? 1;
  const tool = { width: 28, height: 28, background: "rgba(255,255,255,.92)", color: INK } as const;
  const text = (
    <>
      {card.title && <h2 style={{ color: "inherit" }}>{card.title}</h2>}
      {card.description && <p style={{ marginTop: card.title ? 4 : 0, whiteSpace: "pre-wrap" }}>{card.description}</p>}
    </>
  );

  return (
    <article className="vision-card" tabIndex={0} aria-label={name} style={{ position: "absolute", ...place, borderRadius: 12, overflow: "hidden", background: card.color ?? "var(--panel2)", color: card.color ? INK : undefined }}>
      {image && broken !== image && (
        <img src={image} alt={card.title} referrerPolicy="no-referrer" onError={() => setBroken(image)}
          onLoad={(e) => { const i = e.currentTarget; if (i.naturalWidth) onShape(image, Math.min(2, Math.max(0.5, i.naturalHeight / i.naturalWidth))); }}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
      )}
      {image && broken === image && <p className="small" style={{ padding: "44px 12px" }}>This picture could not be loaded.</p>}
      {words && image && <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "100%", overflow: "auto", padding: "28px 14px 12px", color: "#fff", background: "linear-gradient(to top, rgba(22,12,38,.88), rgba(22,12,38,.6) 60%, transparent)", overflowWrap: "anywhere" }}>{text}</div>}
      {!words && !image && !card.color && <p className="small" style={{ height: "100%", display: "grid", placeItems: "center", textAlign: "center", padding: 12 }}>Picture missing</p>}
      {words && !image && <div style={{ height: "100%", overflow: "auto", display: "flex", flexDirection: "column", justifyContent: "safe center", textAlign: "center", padding: "24px 14px", overflowWrap: "anywhere" }}>{text}</div>}
      <div className="vision-tools row" style={{ position: "absolute", top: 6, right: 6, left: 6, gap: 4, justifyContent: "flex-end" }}>
        <button className="iconbtn" style={{ ...tool, opacity: size === 1 ? 0.45 : 1 }} disabled={size === 1} aria-label={`Smaller ${name}`} title="Smaller" onClick={() => onResize(size - 1)}><Minus size={14} /></button>
        <button className="iconbtn" style={{ ...tool, opacity: size === 3 ? 0.45 : 1 }} disabled={size === 3} aria-label={`Bigger ${name}`} title="Bigger" onClick={() => onResize(size + 1)}><Plus size={14} /></button>
        <button className="iconbtn" style={tool} aria-label={`Edit ${name}`} title="Edit" onClick={onEdit}><Pencil size={14} /></button>
        <button className="iconbtn" style={tool} aria-label={`Delete ${name}`} title="Delete" onClick={onDelete}><Trash2 size={14} /></button>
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
        add(await copyPin(link));
      } catch (e) {
        // fetch itself fails with a TypeError; anything else already explains itself.
        failed.push([link, e instanceof TypeError || !(e instanceof Error) ? "Could not reach the app. Reload the page and try again." : e.message]);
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
