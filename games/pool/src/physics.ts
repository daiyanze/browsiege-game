// Balls on cloth. They slide, then roll; they carry spin into each other and into the cushions. The same
// shot always ends the same way, so the computer can try one in its mind and a replay is the shot once more.
// Balls never leave the cloth except into a pocket.
import { BOUNCE, CUSHION, JAW, G, GRIP, ROLL, SLIDE, TIP, TWIRL } from './data';
import type { Table } from './table';

export interface Ball {
  id: number; on: boolean;
  x: number; y: number; vx: number; vy: number;
  /** Spin around the axes along the table, across it and upright. */
  wx: number; wy: number; wz: number;
}
export interface Shot { /** Radians, 0 is along the table. */ angle: number; /** 0 to 1. */ force: number; /** Where the ball is struck, -1 to 1: right and up. */ side: number; high: number; /** How far the back of the cue is raised, in radians. None is level. */ lift?: number }
export type Knock =
  | { e: 'hit'; t: number; a: number; b: number; v: number; x: number; y: number }
  | { e: 'rail'; t: number; a: number; v: number }
  | { e: 'pot'; t: number; a: number; hole: number; v: number };

/** Steps in a second. Between them balls run straight, and what they meet is worked out to the point. */
export const HZ = 400;
const DT = 1 / HZ;
const STILL = 0.004;
/** Balls no further apart than this lie against each other. */
const TOUCH = 0.0002;
/** How hard balls are, for two that meet to touch for about a quarter of a millisecond, and the time steps for that. */
const HARD = 4.2e9;
const TINY = 5e-6;

export function ball(id: number, x: number, y: number): Ball { return { id, on: true, x, y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0 }; }
export const speedAt = (t: Table, force: number): number => 0.12 + (t.most - 0.12) * force ** 2;

export class Physics {
  t = 0;
  knocks: Knock[] = [];
  /** Who has come over the line where one breaks from, coming from the far end. */
  crossed = new Set<number>();
  private moving: Ball[] = [];

  constructor(readonly table: Table, public balls: Ball[]) {}

  shoot(b: Ball, s: Shot): void {
    const hard = speedAt(this.table, s.force), c = Math.cos(s.angle), n = Math.sin(s.angle), k = (2.5 * hard) / this.table.r;
    // A raised cue pushes partly down into the table, which the table takes, so the ball leaves slower with the same spin.
    const lift = s.lift ?? 0, flat = Math.cos(lift), down = Math.sin(lift), v = hard * flat;
    // No further out than the tip can go.
    const far = Math.max(1, Math.hypot(s.side, s.high)), side = (s.side / far) * TIP, high = (s.high / far) * TIP;
    b.vx = v * c; b.vy = v * n;
    b.wx = -n * k * high; b.wy = c * k * high;
    // Struck on its right it turns against the clock, seen from above, with y to the right of x.
    b.wz = -side * k * flat;
    // Struck from above and beside its middle it also rolls sideways, and the cloth bends its way to that side.
    b.wx -= side * k * down * c; b.wy -= side * k * down * n;
    this.t = 0;
    this.knocks = [];
    this.crossed.clear();
  }
  get still(): boolean { return !this.balls.some((b) => b.on && (b.vx || b.vy || b.wz || b.wx || b.wy)); }

  /** One step. False when nothing moves any more. */
  step(): boolean {
    const m = this.moving;
    m.length = 0;
    for (const b of this.balls) if (b.on && (b.vx || b.vy || b.wz || b.wx || b.wy)) { this.drag(b); m.push(b); }
    if (!m.length) return false;
    let left = DT;
    // Several things may be met within one step, in a full rack many. The rest of such a step is let go.
    for (let n = 0; n < 60 && left > 1e-9; n++) {
      const met = this.next(left);
      const dt = met ? met.t : left;
      for (const b of m) if (b.on) { b.x += b.vx * dt; b.y += b.vy * dt; }
      left -= dt;
      this.t += dt;
      if (!met) break;
      if (!met.b) { this.bank(met.a, met.nx, met.ny, met.jaw ? JAW : CUSHION); continue; }
      const heap = this.heap(met.a, met.b);
      if (heap.length > 2) left = Math.max(0, left - this.burst(heap)); else this.clash(met.a, met.b);
      for (const b of heap) if (!m.includes(b)) m.push(b);
    }
    for (const b of m) if (b.on) this.fall(b);
    return true;
  }
  /** Until all is still, or `until` says that it is enough. */
  run(until: () => boolean = () => false, most = 40): void { while (this.t < most && this.step() && !until()); }

  private drag(b: Ball): void {
    const r = this.table.r;
    if (b.wz) b.wz = Math.abs(b.wz) <= TWIRL * DT ? 0 : b.wz - Math.sign(b.wz) * TWIRL * DT;
    // How fast the lowest point of the ball rubs over the cloth.
    const ux = b.vx - r * b.wy, uy = b.vy + r * b.wx, u = Math.hypot(ux, uy), slow = SLIDE * G * DT;
    if (u > 3.5 * slow) {
      const ax = (-ux / u) * slow, ay = (-uy / u) * slow;
      b.vx += ax; b.vy += ay;
      b.wx += (2.5 / r) * ay; b.wy -= (2.5 / r) * ax;
      return;
    }
    if (u > 0) { b.vx -= ux / 3.5; b.vy -= uy / 3.5; }
    const v = Math.hypot(b.vx, b.vy), k = v - ROLL * G * DT;
    if (v < STILL || k <= 0) { b.vx = b.vy = b.wx = b.wy = 0; return; }
    b.vx *= k / v; b.vy *= k / v;
    b.wy = b.vx / r; b.wx = -b.vy / r;
  }

  private met: { t: number; a: Ball; b: Ball | null; nx: number; ny: number; jaw: boolean } = { t: 0, a: null!, b: null, nx: 0, ny: 0, jaw: false };
  /** What is met first within so many seconds. */
  private next(within: number): Physics['met'] | null {
    const { table: T, balls, moving, met } = this, r = T.r;
    let best = within, found = false;
    for (let i = 0; i < moving.length; i++) {
      const a = moving[i];
      if (!a.on || (!a.vx && !a.vy)) continue;
      const reach = Math.hypot(a.vx, a.vy) * within + 2 * r + 0.03;
      for (const b of balls) {
        if (b === a || !b.on) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        if (dx > reach || dx < -reach || dy > reach || dy < -reach) {
          if (!b.vx && !b.vy) continue;
          if (Math.hypot(dx, dy) > reach + Math.hypot(b.vx, b.vy) * within) continue;
        }
        const vx = a.vx - b.vx, vy = a.vy - b.vy, near = dx * vx + dy * vy;
        if (near <= 0) continue;
        const v2 = vx * vx + vy * vy, c = dx * dx + dy * dy - 4 * r * r;
        let t = 0;
        if (c > 0) { const q = near * near - v2 * c; if (q <= 0) continue; t = (near - Math.sqrt(q)) / v2; }
        if (t < best) { best = t; found = true; met.a = a; met.b = b; }
      }
      // Far from all cushions there is nothing else.
      const mx = T.w / 2 - r - Math.abs(a.x), my = T.h / 2 - r - Math.abs(a.y), go = reach - 2 * r;
      if (mx > go && my > go) continue;
      for (const w of T.walls) {
        const v = a.vx * w.nx + a.vy * w.ny;
        if (v >= 0) continue;
        const d = (a.x - w.ax) * w.nx + (a.y - w.ay) * w.ny - r;
        if (d < -r) continue;
        const t = Math.max(0, -d / v);
        if (t >= best) continue;
        const s = ((a.x + a.vx * t - w.ax) * (w.bx - w.ax) + (a.y + a.vy * t - w.ay) * (w.by - w.ay)) / w.long;
        if (s < 0 || s > w.long) continue;
        best = t; found = true; met.a = a; met.b = null; met.nx = w.nx; met.ny = w.ny; met.jaw = w.jaw;
      }
      for (const k of T.knobs) {
        const dx = k.x - a.x, dy = k.y - a.y, near = dx * a.vx + dy * a.vy;
        if (near <= 0) continue;
        const R = r + k.r, v2 = a.vx * a.vx + a.vy * a.vy, c = dx * dx + dy * dy - R * R;
        let t = 0;
        if (c > 0) { const q = near * near - v2 * c; if (q <= 0) continue; t = (near - Math.sqrt(q)) / v2; }
        if (t >= best) continue;
        const nx = (a.x + a.vx * t - k.x) / R, ny = (a.y + a.vy * t - k.y) / R;
        best = t; found = true; met.a = a; met.b = null; met.nx = nx; met.ny = ny; met.jaw = true;
      }
    }
    if (!found) return null;
    met.t = best;
    return met;
  }

  private clash(a: Ball, b: Ball): void {
    const r = this.table.r, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-9, nx = dx / d, ny = dy / d;
    const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
    this.knocks.push({ e: 'hit', t: this.t, a: a.id, b: b.id, v, x: a.x, y: a.y });
    const j = ((1 + BOUNCE) / 2) * v;
    a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny;
    this.rub(a, b, nx, ny, j);
  }
  /** Where two of them touch, their skins rub: sideways, and up or down. */
  private rub(a: Ball, b: Ball, nx: number, ny: number, j: number): void {
    const r = this.table.r;
    const tx = -ny, ty = nx;
    const side = (a.vx - b.vx) * tx + (a.vy - b.vy) * ty + r * (a.wz + b.wz), up = r * ((a.wx + b.wx) * ny - (a.wy + b.wy) * nx);
    const s = Math.hypot(side, up);
    if (s < 1e-9) return;
    const f = Math.min(GRIP * j, s / 7), fs = (f * side) / s, fu = (f * up) / s, k = 2.5 / r;
    a.vx -= fs * tx; a.vy -= fs * ty; b.vx += fs * tx; b.vy += fs * ty;
    a.wz -= k * fs; b.wz -= k * fs;
    a.wx -= k * fu * ny; a.wy += k * fu * nx; b.wx -= k * fu * ny; b.wy += k * fu * nx;
  }

  /** Both, and all that lie against them, and against those. */
  private heap(a: Ball, b: Ball): Ball[] {
    const all = [a, b], far = (2 * this.table.r + TOUCH) ** 2;
    for (let i = 0; i < all.length; i++) for (const c of this.balls) if (c.on && !all.includes(c) && (c.x - all[i].x) ** 2 + (c.y - all[i].y) ** 2 < far) all.push(c);
    return all;
  }
  /**
   * Balls that lie against each other are not hit one after the other but all at once, or a rack would
   * send off two of them and leave the rest. For this moment they are springs. Returns how long it took.
   */
  private burst(all: Ball[]): number {
    const d = 2 * this.table.r, met = new Set<number>();
    let t = 0;
    // Two that lie a hair into each other would be a loaded spring.
    for (let n = 0; n < 4; n++) for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) {
      const a = all[i], b = all[k], dx = b.x - a.x, dy = b.y - a.y, far = Math.hypot(dx, dy) || 1e-9, deep = (d - far) / 2;
      if (deep > 1e-9) { a.x -= (dx / far) * deep; a.y -= (dy / far) * deep; b.x += (dx / far) * deep; b.y += (dy / far) * deep; }
    }
    for (let n = 0; n < 700; n++) {
      let busy = false;
      for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) {
        const a = all[i], b = all[k], dx = b.x - a.x, dy = b.y - a.y;
        if (dx > d || dx < -d || dy > d || dy < -d) continue;
        const far = Math.hypot(dx, dy), deep = d - far;
        const nx = dx / far, ny = dy / far, v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (deep <= 0) { if (v > 0.001 && deep > -TOUCH) busy = true; continue; }
        busy = true;
        if (!met.has(i * 32 + k)) { met.add(i * 32 + k); this.knocks.push({ e: 'hit', t: this.t + t, a: a.id, b: b.id, v: Math.max(0, v), x: a.x, y: a.y }); }
        const j = Math.max(0, HARD * deep * Math.sqrt(deep) * (1 + 0.015 * v) * TINY);
        a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny;
        this.rub(a, b, nx, ny, j);
      }
      if (!busy && n) break;
      for (const b of all) { b.x += b.vx * TINY; b.y += b.vy * TINY; }
      t += TINY;
    }
    this.t += t;
    return t;
  }

  /** `n` points away from the cushion. */
  private bank(b: Ball, nx: number, ny: number, C: typeof CUSHION): void {
    const r = this.table.r, v = -(b.vx * nx + b.vy * ny), tx = -ny, ty = nx;
    this.knocks.push({ e: 'rail', t: this.t, a: b.id, v });
    const j = (1 + Math.max(C.least, C.bounce - C.loss * v)) * v;
    b.vx += j * nx; b.vy += j * ny;
    const k = 2.5 / r;
    // It is met above its middle, which takes away most of its forward roll.
    b.wx -= k * C.high * j * ny; b.wy += k * C.high * j * nx;
    const side = b.vx * tx + b.vy * ty - r * b.wz, up = r * (b.wy * nx - b.wx * ny);
    const s = Math.hypot(side, up);
    if (s < 1e-9) return;
    const f = Math.min(C.grip * j, (s * 2) / 7), fs = (f * side) / s, fu = (f * up) / s;
    b.vx -= fs * tx; b.vy -= fs * ty;
    b.wz += k * fs;
    b.wy -= k * fu * nx; b.wx += k * fu * ny;
  }

  private fall(b: Ball): void {
    if (b.id && b.x < this.table.line) this.crossed.add(b.id);
    const { table: T } = this, W = T.w / 2, H = T.h / 2;
    if (Math.abs(b.x) < W - T.r && Math.abs(b.y) < H - T.r) return;
    const out = Math.abs(b.x) > W + 0.06 || Math.abs(b.y) > H + 0.09;
    let hole = -1, least = Infinity;
    T.holes.forEach((h, i) => { const d = Math.hypot(b.x - h.x, b.y - h.y) - h.r; if (d < least) { least = d; hole = i; } });
    if (least > 0 && !out) return;
    this.knocks.push({ e: 'pot', t: this.t, a: b.id, hole, v: Math.hypot(b.vx, b.vy) });
    b.on = false;
  }
}
