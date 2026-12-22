"use client";
import { ExternalLink, Pin, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import * as A from "../../lib/actions";
import { fmt } from "../../lib/date";
import { linksIn, searchNotes } from "../../lib/notes";
import { useStore } from "../../lib/store";
import type { Note } from "../../lib/types";
import Banner from "../../components/Banner";
import { Confirm, Field, ImagePicker, Modal } from "../../components/ui";

function NoteModal({ initial, onClose }: { initial: Note; onClose: () => void }) {
  const { state, today, run } = useStore();
  const [note, setNote] = useState(initial);
  const [confirm, setConfirm] = useState(false);
  const exists = state.notes.some((n) => n.id === initial.id);
  const links = linksIn(note.body);

  // Closing saves, so nothing typed is ever lost by clicking outside or pressing Escape.
  const close = () => {
    if (JSON.stringify(note) !== JSON.stringify(initial)) run((s) => A.saveNote(s, note, today));
    onClose();
  };

  return (
    <Modal title={exists ? "Note" : "New note"} wide onClose={close}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); close(); }}>
        <Field label="Title (optional)"><input value={note.title} onChange={(e) => setNote({ ...note, title: e.target.value })} /></Field>
        <Field label="Note"><textarea className="note-body" value={note.body} onChange={(e) => setNote({ ...note, body: e.target.value })} placeholder="Ideas, links, lists, anything" /></Field>
        {links.length > 0 && (
          <div className="row">
            {links.map((l) => <a key={l} className="chip link" href={l} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} />{l.replace(/^https?:\/\/(www\.)?/, "").slice(0, 40)}</a>)}
          </div>
        )}
        {note.image && <img className="note-full" src={note.image} alt="" />}
        <ImagePicker label="Picture (optional)" value={note.image} max={1000} onChange={(image) => setNote((x) => ({ ...x, image }))} />
        <label className="row"><input type="checkbox" checked={!!note.pinned} onChange={(e) => setNote({ ...note, pinned: e.target.checked || undefined })} /> Keep at the top</label>
        <div className="row between">
          {exists ? <button type="button" className="btn danger" onClick={() => setConfirm(true)}><Trash2 size={14} />Delete</button> : <span />}
          <button className="btn primary">Save note</button>
        </div>
      </form>
      {confirm && <Confirm title="Delete this note?" body="The note and its picture are removed." action="Delete note" onClose={() => setConfirm(false)} onConfirm={() => { onClose(); run((s) => A.deleteNote(s, initial.id)); }} />}
    </Modal>
  );
}

export default function NotesPage() {
  const { state, today, run } = useStore();
  const [jot, setJot] = useState("");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Note | null>(null);
  const shown = searchNotes(state.notes, query);
  const blank = (): Note => ({ id: A.uid("n"), title: "", body: "", updatedOn: today });
  const saveJot = () => {
    if (!jot.trim()) return;
    run((s) => A.saveNote(s, { ...blank(), body: jot.trim() }, today));
    setJot("");
    setQuery("");
  };

  return (
    <>
      <Banner page="notes" title="Notes" subtitle="A drawer for ideas, links, lists and random things.">
        <button className="btn primary" onClick={() => setOpen(blank())}><Plus size={16} />New note</button>
      </Banner>
      <form className="panel form jot" onSubmit={(e) => { e.preventDefault(); saveJot(); }}>
        <textarea aria-label="Quick note" placeholder="Jot something down" value={jot} onChange={(e) => setJot(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); saveJot(); } }} />
        <div className="row between">
          <span className="small muted">Cmd or Ctrl + Enter saves</span>
          <button className="btn primary" disabled={!jot.trim()}>Save jot</button>
        </div>
      </form>
      {state.notes.length > 3 && <input className="note-search" type="search" aria-label="Search notes" placeholder="Search notes" value={query} onChange={(e) => setQuery(e.target.value)} />}
      <div className="notes">
        {shown.map((n) => (
          <button key={n.id} className="note" aria-haspopup="dialog" onClick={() => setOpen(n)}>
            {n.image && <img src={n.image} alt="" />}
            <span className="note-text">
              {n.pinned && <span className="note-pin"><Pin size={13} />Pinned</span>}
              {n.title && <span className="poster-title">{n.title}</span>}
              {n.body && <span className="note-preview">{n.body}</span>}
              <span className="small muted">{fmt(n.updatedOn, { day: "numeric", month: "short", year: "numeric" })}</span>
            </span>
          </button>
        ))}
      </div>
      {!shown.length && <div className="empty">{state.notes.length ? "No note matches that search." : "Nothing here yet. Jot the first thing on your mind."}</div>}
      {open && <NoteModal key={open.id} initial={open} onClose={() => setOpen(null)} />}
    </>
  );
}
