/**
 * Packs cards into a solid rectangle, like a mood board: no holes and a flat bottom edge.
 * Everything is in grid cells: `cols` columns across, and short rows going down.
 */
export interface Piece {
  id: string;
  /** Wanted width in columns. */
  w: number;
  /** The height in rows that shows the card uncropped at a given width. */
  rows: (w: number) => number;
  /** The fewest rows it can be, so that words are never cut off. */
  min?: (w: number) => number;
}
export interface Tile { id: string; x: number; y: number; w: number; h: number }
export interface Collage { tiles: Tile[]; height: number; score: number }

const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** The first stretch of neighbouring columns that are lowest. */
const lowest = (heights: number[]) => {
  const y = Math.min(...heights);
  const a = heights.indexOf(y);
  let b = a;
  while (b < heights.length && heights[b] === y) b++;
  return { y, a, b };
};

/** Fills the lowest gap with what is already placed: stretch the cards above it, or else widen the one beside it. */
const close = (heights: number[], tiles: Tile[]) => {
  const { y, a, b } = lowest(heights);
  const next = Math.min(heights[a - 1] ?? Infinity, heights[b] ?? Infinity);
  const above = tiles.filter((t) => t.y + t.h === y && t.x >= a && t.x + t.w <= b);
  if (above.length && next < Infinity) {
    for (const t of above) {
      t.h += next - y;
      heights.fill(next, t.x, t.x + t.w);
    }
    return;
  }
  const beside = tiles.find((t) => t.y === y && (t.x + t.w === a || t.x === b))!;
  if (beside.x === b) beside.x = a;
  beside.w += b - a;
  heights.fill(beside.y + beside.h, a, b);
};

/** One way of dealing the cards: the order they go down in and how much each is stretched or squashed. */
interface Deal { order: number[]; nudge: number[]; shrink: boolean }

function lay(pieces: Piece[], cols: number, deal: Deal): Collage {
  const queue = deal.order.map((n) => ({ ...pieces[n], n, w: Math.min(pieces[n].w, cols) }));
  const heights: number[] = Array(cols).fill(0);
  const tiles: Tile[] = [];
  let score = 0;

  while (queue.length) {
    const { y, a, b } = lowest(heights);
    let i = queue.findIndex((p, at) => at < 6 && p.w <= b - a);
    if (i < 0) {
      if (!deal.shrink) { close(heights, tiles); continue; }
      i = 0;
    }
    const [p] = queue.splice(i, 1);
    const w = Math.min(p.w, b - a);
    const h = Math.max(p.min?.(w) ?? 2, p.rows(w) + deal.nudge[p.n]);
    tiles.push({ id: p.id, x: a, y, w, h });
    heights.fill(y + h, a, a + w);
    // Newest first is nice to keep, but matters much less than how the board looks.
    score += 0.002 * Math.abs(tiles.length - 1 - p.n);
  }
  while (Math.min(...heights) < Math.max(...heights)) close(heights, tiles);

  const byId = new Map(pieces.map((p) => [p.id, p]));
  for (const t of tiles) {
    const p = byId.get(t.id)!;
    // Squared, so that many small crops beat one big one. Changing a chosen size costs more still.
    score += 4 * Math.log(t.h / p.rows(t.w)) ** 2 + 1.2 * Math.abs(t.w - Math.min(p.w, cols));
  }
  return { tiles, height: heights[0], score };
}

/** Keeps reshuffling the best arrangement found so far. The same cards always give the same board. */
export function collage(pieces: Piece[], cols: number, tries = 2500): Collage {
  if (!pieces.length) return { tiles: [], height: 0, score: 0 };
  const random = seeded(7);
  const pick = (n: number) => Math.floor(random() * n);
  const n = pieces.length;
  let deal: Deal = { order: pieces.map((_, i) => i), nudge: Array(n).fill(0), shrink: false };
  let best = lay(pieces, cols, deal);
  for (let t = 1; t < tries; t++) {
    const next: Deal = { order: [...deal.order], nudge: [...deal.nudge], shrink: deal.shrink };
    for (let k = pick(3); k >= 0; k--) {
      const move = random();
      if (move < 0.3) {
        const [x, y] = [pick(n), pick(n)];
        [next.order[x], next.order[y]] = [next.order[y], next.order[x]];
      } else if (move < 0.45) next.order.splice(pick(n), 0, ...next.order.splice(pick(n), 1));
      else if (move < 0.97) {
        const c = pick(n);
        next.nudge[c] = Math.max(-4, Math.min(6, next.nudge[c] + (random() < 0.5 ? -1 : 1) * (1 + pick(2))));
      } else next.shrink = !next.shrink;
    }
    const tried = lay(pieces, cols, next);
    if (tried.score <= best.score) [deal, best] = [next, tried];
  }
  return best;
}
