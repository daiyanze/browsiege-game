// The pages one can fight on, and how to get about on them. A map is only data: walls that stop
// people, foes and bullets, and places on the floor that slow, carry along or burn.
import { H, HZ, W } from './data';
import { hyp } from '../../../shared/content/hyp';

export interface Rect { x: number; y: number; w: number; h: number }
/** Carries whoever stands on it this way, in pixels a second. */
export interface Belt extends Rect { vx: number; vy: number }
/** Burns now and then. `at` is where in the round of all traps its turn comes, from 0 to 1. */
export interface Trap extends Rect { at: number }
export interface Level { walls: Rect[]; slow: Rect[]; belts: Belt[]; traps: Trap[] }

const box = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const belt = (x: number, y: number, w: number, h: number, vx: number, vy: number): Belt => ({ x, y, w, h, vx, vy });
const trap = (x: number, y: number, at: number, w = 110, h = 110): Trap => ({ x, y, w, h, at });
/** The fifth and the tenth are for bosses, with room in the middle. */
export const LEVELS: Level[] = [
  // Front page: four walls to hide behind.
  { walls: [box(200, 165, 170, 42), box(730, 165, 170, 42), box(200, 560, 170, 42), box(730, 560, 170, 42)], slow: [], belts: [], traps: [] },
  // Article: long lines, in at one side and out at the other.
  { walls: [box(150, 140, 330, 38), box(620, 245, 330, 38), box(150, 360, 230, 38), box(720, 390, 230, 38), box(150, 495, 330, 38), box(620, 600, 330, 38)], slow: [], belts: [], traps: [] },
  // Shop: two belts at the sides, and mud on the way to them.
  {
    walls: [box(300, 110, 42, 170), box(758, 110, 42, 170), box(300, 490, 42, 170), box(758, 490, 42, 170), box(460, 95, 180, 40), box(460, 635, 180, 40)],
    slow: [box(200, 325, 160, 120), box(740, 325, 160, 120)],
    belts: [belt(50, 70, 110, 620, 0, -85), belt(940, 70, 110, 620, 0, 85)],
    traps: [],
  },
  // Album: many small ones.
  { walls: [200, 430, 610, 840].flatMap((x) => [box(x, 150, 60, 60), box(x, 560, 60, 60)]).concat(box(200, 355, 60, 60), box(840, 355, 60, 60)), slow: [], belts: [], traps: [trap(495, 60, 0), trap(495, 610, 0.5)] },
  // Comments: a boss.
  { walls: [box(230, 140, 46, 130), box(824, 140, 46, 130), box(230, 500, 46, 130), box(824, 500, 46, 130)], slow: [box(440, 70, 220, 90), box(440, 610, 220, 90)], belts: [], traps: [] },
  // Advertisements: corners that are traps for the careless, and a floor that burns in the middle.
  {
    walls: [
      box(170, 140, 180, 40), box(170, 180, 40, 110), box(750, 140, 180, 40), box(890, 180, 40, 110),
      box(170, 590, 180, 40), box(170, 480, 40, 110), box(750, 590, 180, 40), box(890, 480, 40, 110),
      box(440, 150, 50, 50), box(610, 150, 50, 50), box(440, 570, 50, 50), box(610, 570, 50, 50),
    ],
    slow: [box(230, 335, 110, 100), box(760, 335, 110, 100)],
    belts: [belt(370, 50, 360, 70, 85, 0), belt(370, 650, 360, 70, -85, 0)],
    traps: [trap(390, 240, 0), trap(600, 240, 0.5), trap(390, 420, 0.5), trap(600, 420, 0)],
  },
  // Video: long belts above and below, and hot seats at the sides.
  {
    walls: [box(330, 295, 42, 170), box(728, 295, 42, 170), box(450, 190, 200, 40), box(450, 530, 200, 40), box(150, 180, 100, 42), box(850, 540, 100, 42)],
    slow: [],
    belts: [belt(60, 60, 980, 80, 95, 0), belt(60, 620, 980, 80, -95, 0)],
    traps: [trap(150, 325, 0), trap(840, 325, 0.5)],
  },
  // Street map: steps from every corner.
  {
    walls: [box(180, 140, 110, 48), box(320, 230, 90, 48), box(810, 140, 110, 48), box(690, 230, 90, 48), box(180, 570, 110, 48), box(320, 480, 90, 48), box(810, 570, 110, 48), box(690, 480, 90, 48)],
    slow: [box(470, 60, 160, 110), box(470, 590, 160, 110), box(110, 325, 130, 110), box(860, 325, 130, 110)],
    belts: [], traps: [trap(495, 235, 0, 110, 90), trap(495, 435, 0.5, 110, 90)],
  },
  // Settings: everything at once.
  {
    walls: [box(395, 215, 110, 40), box(595, 215, 110, 40), box(395, 505, 110, 40), box(595, 505, 110, 40), box(110, 350, 60, 60), box(930, 350, 60, 60)],
    slow: [box(480, 330, 140, 100)],
    belts: [belt(230, 60, 100, 640, 0, 100), belt(770, 60, 100, 640, 0, -100)],
    traps: [trap(395, 70, 0), trap(595, 70, 0.33), trap(395, 580, 0.66), trap(595, 580, 0)],
  },
  // Search: another boss, and corners that burn.
  { walls: [box(490, 80, 120, 46), box(490, 634, 120, 46), box(110, 320, 46, 120), box(944, 320, 46, 120)], slow: [], belts: [], traps: [trap(230, 140, 0), trap(760, 140, 0.25), trap(230, 510, 0.75), trap(760, 510, 0.5)] },
];
const NONE: Level = { walls: [], slow: [], belts: [], traps: [] };
/** Which map a level of a run has. After ten they come again, turned over. */
export const mapOf = (stage: number): number => (stage % LEVELS.length) + 100 * (Math.floor(stage / LEVELS.length) % 3);
const made = new Map<number, Level>();
/** Below nought is the bare page, above a hundred they are mirrored: left to right, then top to bottom. */
export function levelOf(n: number): Level {
  if (n < 0) return NONE;
  let out = made.get(n);
  if (out) return out;
  const l = LEVELS[n % 100];
  const turn = Math.floor(n / 100);
  const over = <T extends Rect>(r: T): T => (turn === 1 ? { ...r, x: W - r.x - r.w } : turn === 2 ? { ...r, y: H - r.y - r.h } : { ...r });
  const sway = (b: Belt): Belt => ({ ...over(b), vx: turn === 1 ? -b.vx : b.vx, vy: turn === 2 ? -b.vy : b.vy });
  made.set(n, (out = { walls: l.walls.map(over), slow: l.slow.map(over), belts: l.belts.map(sway), traps: l.traps.map(over) }));
  return out;
}

/** Seconds from one time a trap burns to the next, how long it warns before, and how long it burns. */
export const TRAP = { every: 6, warn: 1.4, burn: 0.8, dmg: 13, foe: 34 };
/** How far a trap has got: nothing, a warning from 0 to 1, or burning. */
export function trapAt(t: Trap, tick: number): { warn: number; on: boolean } {
  const u = (tick / HZ + t.at * TRAP.every) % TRAP.every;
  const from = TRAP.every - TRAP.burn;
  return { on: u >= from, warn: u >= from ? 1 : Math.max(0, (u - from + TRAP.warn) / TRAP.warn) };
}

type Point = { x: number; y: number };
export const within = (r: Rect, p: Point, by = 0): boolean => p.x > r.x - by && p.x < r.x + r.w + by && p.y > r.y - by && p.y < r.y + r.h + by;
/** Moves a round body out of the walls. */
export function pushOut(walls: Rect[], p: Point, r: number): void {
  for (const w of walls) {
    if (!within(w, p, r)) continue;
    const nx = Math.max(w.x, Math.min(w.x + w.w, p.x));
    const ny = Math.max(w.y, Math.min(w.y + w.h, p.y));
    const [dx, dy] = [p.x - nx, p.y - ny];
    const d = hyp(dx, dy);
    if (d >= r) continue;
    if (d > 0) { p.x = nx + (dx / d) * r; p.y = ny + (dy / d) * r; continue; }
    // In the middle of it: out by the nearest side.
    const out = [p.x - w.x, w.x + w.w - p.x, p.y - w.y, w.y + w.h - p.y];
    const n = out.indexOf(Math.min(...out));
    if (n === 0) p.x = w.x - r; else if (n === 1) p.x = w.x + w.w + r; else if (n === 2) p.y = w.y - r; else p.y = w.y + w.h + r;
  }
}
/** Whether a straight line between two places meets no wall. */
export function clear(walls: Rect[], a: Point, b: Point, by = 0): boolean {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  for (const w of walls) {
    let from = 0;
    let to = 1;
    for (const [o, d, lo, hi] of [[a.x, dx, w.x - by, w.x + w.w + by], [a.y, dy, w.y - by, w.y + w.h + by]]) {
      if (Math.abs(d) < 1e-6) { if (o <= lo || o >= hi) from = 2; continue; }
      const [p, q] = [(lo - o) / d, (hi - o) / d];
      from = Math.max(from, Math.min(p, q));
      to = Math.min(to, Math.max(p, q));
    }
    if (from < to) return false;
  }
  return true;
}

const CELL = 25;
const COLS = Math.ceil(W / CELL);
const ROWS = Math.ceil(H / CELL);
const NEXT = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
/** Ways round the walls: for each goal, how far every place is from it. Worked out when first asked for. */
export class Ways {
  private cost: Uint8Array;
  private known = new Map<number, Float32Array>();
  constructor(readonly walls: Rect[]) {
    this.cost = Uint8Array.from({ length: COLS * ROWS }, (_, i) => {
      const p = this.mid(i);
      // Close to a wall is no place for the big ones, so ways keep off a little where they can.
      return walls.some((w) => within(w, p, 13)) ? 0 : walls.some((w) => within(w, p, 26)) ? 3 : 1;
    });
  }
  private mid(i: number): Point { return { x: (i % COLS + 0.5) * CELL, y: (Math.floor(i / COLS) + 0.5) * CELL }; }
  private cell(p: Point): number { return Math.max(0, Math.min(COLS - 1, Math.floor(p.x / CELL))) + COLS * Math.max(0, Math.min(ROWS - 1, Math.floor(p.y / CELL))); }
  private near(i: number, fn: (j: number, step: number) => void): void {
    const [x, y] = [i % COLS, Math.floor(i / COLS)];
    for (const [dx, dy] of NEXT) if (x + dx >= 0 && x + dx < COLS && y + dy >= 0 && y + dy < ROWS) {
      // Not across the corner of a wall.
      if (dx && dy && (!this.cost[i + dx] || !this.cost[i + dy * COLS])) continue;
      fn(i + dx + dy * COLS, dx && dy ? 1.42 : 1);
    }
  }
  private from(goal: number): Float32Array {
    let far = this.known.get(goal);
    if (far) return far;
    if (this.known.size > 300) this.known.clear();
    far = new Float32Array(COLS * ROWS).fill(Infinity);
    far[goal] = 0;
    let edge = [goal];
    while (edge.length) {
      const next: number[] = [];
      for (const i of edge) this.near(i, (j, step) => {
        if (!this.cost[j]) return;
        const d = far![i] + step * this.cost[j];
        if (d < far![j] - 1e-4) { far![j] = d; next.push(j); }
      });
      edge = next;
    }
    this.known.set(goal, far);
    return far;
  }
  /** Which way to walk to get there: a direction one long, or nought when there. */
  to(a: Point, b: Point): [number, number] {
    let at = b;
    if (this.walls.length && !clear(this.walls, a, b, 16)) {
      const far = this.from(this.cell(b));
      let i = this.cell(a);
      // Look some way ahead, and cut across to the last place one can see.
      for (let n = 0; n < 8; n++) {
        let best = i;
        this.near(i, (j) => { if (far[j] < far[best]) best = j; });
        if (best === i) break;
        i = best;
        const p = this.mid(i);
        if (n && !clear(this.walls, a, p, 15)) break;
        at = p;
      }
    }
    const d = hyp(at.x - a.x, at.y - a.y);
    return d < 1 ? [0, 0] : [(at.x - a.x) / d, (at.y - a.y) / d];
  }
}
