// Many things in flight at once. Slots are used again, so nothing is thrown away while a game runs,
// and hits are swept along the whole way of a step, so nothing is too fast to hit a thin wall.
import { topAt, type Platform } from './platforms';

export interface Shot {
  live: boolean;
  /** What the game calls it. This file doesn't look at this, nor at `side` and `dmg`. */
  kind: string;
  side: number;
  dmg: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Radius. */
  r: number;
  /** Pull downwards, for what is thrown. */
  g: number;
  /** Seconds left. */
  t: number;
  /** How many more it goes through. */
  pierce: number;
  /** Whom it has hit already. */
  hit: number[];
  /** Who sent it off, if the game wants to know. */
  by?: number;
}

export const newShot = (): Shot => ({ live: false, kind: '', side: 0, dmg: 0, x: 0, y: 0, vx: 0, vy: 0, r: 0, g: 0, t: 0, pierce: 0, hit: [] });

/** Sets off a shot in a slot that is free. With `most` in the air already it takes the place of the oldest. */
export function fire(all: Shot[], how: Partial<Shot>, most = 200): Shot {
  let s = all.find((q) => !q.live);
  if (!s) {
    if (all.length < most) all.push((s = newShot()));
    else s = all.reduce((a, b) => (b.t < a.t ? b : a));
  }
  const hit = s.hit;
  hit.length = 0;
  return Object.assign(s, { kind: '', side: 0, dmg: 0, vx: 0, vy: 0, r: 4, g: 0, t: 2, pierce: 0 }, how, { live: true, hit });
}

/** Flies on for a step. `flown` is told where each one came from, and decides what it hits. */
export function stepShots(all: Shot[], dt: number, flown: (s: Shot, x0: number, y0: number) => void): void {
  for (const s of all) {
    if (!s.live) continue;
    const { x, y } = s;
    s.vy += s.g * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.t -= dt;
    if (s.t <= 0) s.live = false;
    flown(s, x, y);
  }
}

/** How far along the way from (x0, y0) to (x1, y1) something of radius `r` meets a box, 0 to 1, or -1. */
export function sweep(x0: number, y0: number, x1: number, y1: number, r: number, x: number, y: number, w: number, h: number): number {
  let from = 0;
  let to = 1;
  for (const [a, d, lo, hi] of [[x0, x1 - x0, x - r, x + w + r], [y0, y1 - y0, y - r, y + h + r]]) {
    if (Math.abs(d) < 1e-9) { if (a < lo || a > hi) return -1; continue; }
    const p = (lo - a) / d;
    const q = (hi - a) / d;
    from = Math.max(from, Math.min(p, q));
    to = Math.min(to, Math.max(p, q));
    if (from > to) return -1;
  }
  return from;
}

/** The first block or, for what falls, ledge in the way, as a share of the way. -1 if there is none. */
export function sweepGround(all: Platform[], x0: number, y0: number, x1: number, y1: number, r: number, ledges = false): number {
  let best = -1;
  for (const p of all) {
    let k = -1;
    if (p.h !== undefined) {
      const top = Math.min(topAt(p, x0), topAt(p, x1));
      k = sweep(x0, y0, x1, y1, r, p.x, top, p.w, p.h + p.y - top);
    } else if (ledges && y1 > y0) {
      const top = topAt(p, x1);
      if (y0 <= top && y1 + r >= top && x1 >= p.x && x1 <= p.x + p.w) k = Math.max(0, Math.min(1, (top - r - y0) / (y1 - y0)));
    }
    if (k >= 0 && (best < 0 || k < best)) best = k;
  }
  return best;
}
