// Puts a tower together from a seed, and knows how one gets from each piece to the next.
import { Rng } from '../../../shared/engine';
import { BODY, FLOOR, FOOT, HEAD, HZ, MOVE, MOVING_FROM, PLANS, REST, W, type Kind, type Look, type Plan } from './data';

/** Ground one can stand on. `y` is its upper side; from below everybody passes through. */
export interface Piece { id: number; floor: number; kind: Kind; look: Look; x: number; y: number; w: number; by: number; secs: number; phase: number; spring: number; label: number }
export interface Rope { id: number; x: number; top: number; bottom: number; piece: number; look: number }
/** A way from one piece to another. By rope it ends where the rope does. */
export interface Edge { from: number; to: number; how: 'jump' | 'rope' | 'spring'; rope: number; cost: number }

/** How long a leap lasts until it comes down on something `up` higher, or -1 if it never gets there. */
export function airtime(up: number, first: number, second = 0): number {
  const g = MOVE.gravity;
  const top = (first * first + second * second) / (2 * g);
  return up > top - 12 ? -1 : (first + second) / g + Math.sqrt((2 * (top - up)) / g);
}
/** How far apart two stretches are, 0 if one is above the other. */
export const gapOf = (a: { x: number; w: number }, b: { x: number; w: number }): number => Math.max(0, b.x - a.x - a.w, a.x - b.x - b.w);
/** Whether an ordinary player gets across: only so much of the full distance counts. */
export function leaps(gap: number, up: number, spring = false, part = 0.72): boolean {
  const t = spring ? airtime(up, MOVE.spring, MOVE.again) : airtime(up, MOVE.jump, MOVE.again);
  return t > 0 && gap <= t * MOVE.run * part;
}

export class Tower {
  readonly pieces: Piece[] = [];
  readonly ropes: Rope[] = [];
  readonly edges: Edge[][] = [];
  readonly height: number;
  /** What there is on each floor, so that nobody has to look at the whole tower. */
  private piecesOn: Piece[][] = [];
  private ropesOn: Rope[][] = [];

  /** `plans` is for the tests, which try every floor on top of every other. */
  constructor(readonly seed: number, readonly floors: number, plans?: { plan: Plan; mirror: boolean }[]) {
    const rng = new Rng(seed);
    this.height = floors * FLOOR + HEAD + FOOT;
    this.add(0, 'plain', 'rest', 0, 0, W, rng);
    let last = -1;
    for (let f = 1; f <= floors; f++) {
      let { plan, mirror } = plans?.[f - 1] ?? { plan: PLANS[0], mirror: false };
      if (!plans) {
        let n: number;
        // Past the middle of the higher towers the plain floors become rare.
        do n = rng.int(PLANS.length); while (n === last || (PLANS[n].hard ? f < MOVING_FROM : f > 25 && rng.next() < 0.6));
        last = n;
        plan = PLANS[n];
        mirror = rng.next() < 0.5;
      }
      this.floor(f, plan, mirror, rng);
    }
    this.link();
  }

  /** The upper side of a floor. */
  y(floor: number): number { return HEAD + (this.floors - floor) * FLOOR; }
  /** How many floors high somebody's feet are, with fractions. */
  floorAt(y: number): number { return Math.max(0, Math.min(this.floors, (this.y(0) - y) / FLOOR)); }

  private add(floor: number, kind: Kind, look: Look, x: number, h: number, w: number, rng: Rng, more: Partial<Piece> = {}): Piece {
    const p: Piece = { id: this.pieces.length, floor, kind, look, x, y: this.y(floor) - h, w, by: 0, secs: 0, phase: 0, spring: -1, label: rng.int(1000), ...more };
    this.pieces.push(p);
    (this.piecesOn[floor] ??= []).push(p);
    return p;
  }
  private floor(f: number, plan: Plan, mirror: boolean, rng: Rng): void {
    const solid = f % REST === 0 || f === this.floors;
    // Higher up there is less to stand on.
    const k = 1 - Math.min(0.24, (f / 50) * 0.3);
    const made: Piece[] = [];
    for (const q of plan.parts) {
      if (q.h === FLOOR && solid) continue;
      const w = Math.max(96, q.w * k);
      const left = q.x + (q.w - w) / 2;
      const x = mirror ? W - left - w : left;
      const spring = q.spring === undefined ? -1 : mirror ? W - q.spring : q.spring;
      const look: Look = q.kind === 'slide' || q.kind === 'lift' ? 'picture' : q.w < 215 && rng.next() < 0.6 ? 'button' : rng.next() < 0.25 ? 'picture' : 'card';
      made.push(this.add(f - 1, q.kind, look, x, q.h, w, rng, { by: q.by ?? 0, secs: q.secs ?? 0, phase: q.secs ? rng.next() : 0, spring }));
    }
    if (solid) made.push(this.add(f, 'plain', 'rest', 0, 0, W, rng));
    for (const q of plan.lines) {
      const x = mirror ? W - q.x : q.x;
      const top = this.y(f - 1) - q.to;
      const piece = made.find((m) => m.y === top && m.x <= x - 8 && m.x + m.w >= x + 8);
      if (!piece) throw new Error(`floor ${f}: nothing at the end of the rope at ${q.x}`);
      const r: Rope = { id: this.ropes.length, x, top, bottom: this.y(f - 1) - q.from, piece: piece.id, look: rng.int(3) };
      this.ropes.push(r);
      (this.ropesOn[f - 1] ??= []).push(r);
    }
  }

  /** Pieces and ropes that somebody between two heights can touch. */
  near(y0: number, y1: number): Piece[] { return this.between(this.piecesOn, y0, y1); }
  ropesNear(y0: number, y1: number): Rope[] { return this.between(this.ropesOn, y0, y1); }
  private between<T>(of: T[][], y0: number, y1: number): T[] {
    const a = Math.max(0, Math.floor(this.floorAt(y1)) - 1);
    const b = Math.min(this.floors, Math.floor(this.floorAt(y0)) + 1);
    const out: T[] = [];
    for (let f = a; f <= b; f++) if (of[f]) out.push(...of[f]);
    return out;
  }
  /** Where a piece is at a tick. */
  at(p: Piece, tick: number): { x: number; y: number; w: number } {
    if (!p.secs) return p;
    const s = Math.sin((tick / HZ / p.secs + p.phase) * Math.PI * 2) * p.by;
    return p.kind === 'slide' ? { x: Math.max(4, Math.min(W - p.w - 4, p.x + s)), y: p.y, w: p.w } : { x: p.x, y: p.y + s, w: p.w };
  }

  /** All the ways there are, with about how many seconds each takes. */
  private link(): void {
    for (const a of this.pieces) {
      const out: Edge[] = (this.edges[a.id] = []);
      for (const b of this.near(a.y - 560, a.y + 200)) {
        if (b === a) continue;
        const up = a.y - b.y;
        const gap = gapOf(a, b);
        const wait = (b.secs ? 0.7 : 0) + (b.kind === 'crumble' ? 0.25 : 0);
        const walk = Math.min(1.2, (Math.abs(a.x + a.w / 2 - b.x - b.w / 2) / MOVE.run) * 0.6);
        if (up > -160 && leaps(gap, up + (b.kind === 'lift' ? -b.by * 0.5 : 0))) out.push({ from: a.id, to: b.id, how: 'jump', rope: -1, cost: 0.25 + walk + Math.max(0.3, airtime(Math.max(-100, Math.min(up, 240)), MOVE.jump, up > 120 || gap > 120 ? MOVE.again : 0)) + wait });
        if (a.spring >= 0 && up > 160 && leaps(gapOf({ x: a.spring, w: 0 }, b), up, true, 0.6)) out.push({ from: a.id, to: b.id, how: 'spring', rope: -1, cost: 1.6 + wait });
      }
      for (const r of this.ropesNear(a.y - 280, a.y + 10)) {
        const up = a.y - r.bottom;
        if (r.top > a.y - 40 || r.piece === a.id || a.secs) continue;
        const gap = Math.max(0, r.x - a.x - a.w, a.x - r.x);
        if (up > 215 || !leaps(gap, Math.max(20, up), false, 0.6)) continue;
        out.push({ from: a.id, to: r.piece, how: 'rope', rope: r.id, cost: 0.5 + Math.abs(a.x + a.w / 2 - r.x) / MOVE.run / 2 + (a.y - r.top - 60) / MOVE.climb });
      }
    }
  }
  /**
   * Seconds from every piece to the top, Infinity where there is no way. `noise` bends what each way
   * seems to cost, for those who do not know the best one.
   */
  toTop(noise: (e: Edge) => number = () => 1): number[] {
    const cost = this.pieces.map((p) => (p.floor === this.floors ? 0 : Infinity));
    for (let again = true; again; ) {
      again = false;
      for (let i = this.pieces.length - 1; i >= 0; i--) for (const e of this.edges[i]) {
        const v = e.cost * noise(e) + cost[e.to];
        if (v < cost[i] - 1e-6) { cost[i] = v; again = true; }
      }
    }
    return cost;
  }
}
/** Whether somebody at `x` stands on it: a foot may hang over the edge. */
export const holds = (p: { x: number; w: number }, x: number): boolean => x > p.x - BODY.half * 0.7 && x < p.x + p.w + BODY.half * 0.7;
