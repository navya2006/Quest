import type { Note } from "./types";

/** Pinned first, then most recently changed. Equal dates keep their saved order (newest first). */
export const searchNotes = (notes: Note[], query: string): Note[] => {
  const q = query.trim().toLowerCase();
  return notes
    .filter((n) => !q || `${n.title}\n${n.body}`.toLowerCase().includes(q))
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || b.updatedOn.localeCompare(a.updatedOn));
};

/** Web addresses written in a note, so they can be opened. Only http and https count. */
export const linksIn = (text: string): string[] => [
  ...new Set((text.match(/https?:\/\/[^\s<>"']+/g) ?? []).map((l) => l.replace(/[.,;:!?)\]]+$/, ""))),
];
