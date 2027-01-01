"use client";
import { X } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { art, ART } from "../lib/art";

/* Open dialogs, newest last. Only the top one answers to Escape and Tab. */
const stack: HTMLElement[] = [];

export function Modal({ title, onClose, children, cover, wide }: { title: string; onClose: () => void; children: ReactNode; cover?: string; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const box = ref.current!;
    stack.push(box);
    document.body.style.overflow = "hidden";
    const focusables = () => Array.from(box.querySelectorAll<HTMLElement>("input, select, textarea, summary, button:not([disabled]), a[href]"));
    // Dialogs that are mostly a form start in the first field; reading dialogs start on the close button.
    ((!wide && box.querySelector<HTMLElement>("input:not([type=file]), textarea, select")) || focusables()[0])?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (stack[stack.length - 1] !== box) return;
      if (e.key === "Escape") close.current();
      if (e.key !== "Tab") return;
      const all = focusables();
      const first = all[0];
      const last = all[all.length - 1];
      const outside = !box.contains(document.activeElement);
      if (e.shiftKey && (outside || document.activeElement === first)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (outside || document.activeElement === last)) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      stack.splice(stack.indexOf(box), 1);
      if (!stack.length) document.body.style.overflow = "";
      previous?.focus();
    };
  }, [wide]);

  return createPortal(
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${wide ? "wide" : ""}`} role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref}>
        {cover && <img className="modal-cover" src={cover} alt="" />}
        <div className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="iconbtn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function Confirm({ title, body, action, onConfirm, onClose }: { title: string; body: string; action: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p>{body}</p>
      <div className="row" style={{ marginTop: 18, justifyContent: "flex-end" }}>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn danger" onClick={() => { onConfirm(); onClose(); }}>{action}</button>
      </div>
    </Modal>
  );
}

export function Bar({ value, marker, label }: { value: number; marker?: number; label: string }) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  return (
    <div className="bar" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
      <span style={{ width: `${pct}%` }} />
      {marker !== undefined && marker > 0 && marker < 1 && <i style={{ left: `${marker * 100}%` }} title="Where you should be today" />}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field">{label}{children}</label>;
}

export function Seg<T extends string | number>({ value, options, onChange, label }: { value: T; options: Array<[T, string]>; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

/** Shrinks a picture before saving, because browser storage is only a few megabytes. */
export const shrink = (file: Blob, max: number): Promise<string> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.78));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("not an image")); };
    img.src = url;
  });

export function ImagePicker({ label, value, max = 640, onChange }: { label: string; value?: string; max?: number; onChange: (v: string | undefined) => void }) {
  const [error, setError] = useState("");
  return (
    <div className="field">
      {label}
      <div className="row">
        <input
          type="file"
          accept="image/*"
          aria-label={label}
          className="grow"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try { setError(""); onChange(await shrink(file, max)); }
            catch { setError("That file could not be read as a picture. Try a JPG or PNG."); }
          }}
        />
        {value && <button type="button" className="btn small" onClick={() => onChange(undefined)}>Remove picture</button>}
      </div>
      {error && <span style={{ color: "var(--bad)" }}>{error}</span>}
    </div>
  );
}

/** Pick one of the built-in paintings or upload your own. */
export function ArtPicker({ label, value, auto, onChange }: { label: string; value?: string; auto: string; onChange: (v: string | undefined) => void }) {
  return (
    <div className="field">
      {label}
      <div className="art-strip" role="group" aria-label={label}>
        <button type="button" className="art-choice" aria-pressed={!value} onClick={() => onChange(undefined)}><img src={auto} alt="" /><span>Auto</span></button>
        {ART.map((name) => (
          <button type="button" key={name} className="art-choice" aria-pressed={value === art(name)} aria-label={`Picture: ${name}`} onClick={() => onChange(art(name))}>
            <img src={art(name)} alt="" loading="lazy" />
          </button>
        ))}
      </div>
      <ImagePicker label="Or upload your own" value={value?.startsWith("data:") ? value : undefined} max={800} onChange={onChange} />
    </div>
  );
}
