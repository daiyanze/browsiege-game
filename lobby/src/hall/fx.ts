// What comes out of the bag, as it looks in the hall: paper, fireworks, bubbles, rainbows, a balloon, a board, and the little
// one that runs after somebody. All of it is only to be looked at; what it does to one's walk is in hall.ts.
import type { Blocks, Cards, Spot } from '../../../shared/engine/solid';
import type { Tool } from '../goods';
import { EXTRAS } from '../wear/dress';

interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; left: number; long: number; size: number; paint: string; kind: 'paper' | 'spark' | 'soap' | 'rise' }
/** Somebody in the hall, as far as this has to know. */
export interface Who { x: number; y: number; z: number; way: number; moves: boolean; /** How large one is. */ size: number }
interface Trace { x: number; z: number; way: number; hops: number; lag: number; past: { x: number; y: number; z: number; t: number }[]; soap: number }
const GAY = ['#e8483f', '#ff9430', '#ffd23f', '#4cc46a', '#3f8ef0', '#8f63e0'];
const FLIES = new Set(['plane', 'cloud', 'cursor']);
/** One dot of an animal's picture, in the measure of the hall. */
const DOT = (1.75 * 1.24) / 68;

export class Fx {
  private all: Bit[] = [];
  private traces = new Map<number, Trace>();
  /** `extra` is the row of nine pictures from dress.ts, in the sheet of the animals. */
  constructor(private paper: Blocks, private lights: Blocks, private cards: Cards, private people: Cards, private extra: Spot, private soap: Spot) {}

  /** A single moment, seen by everybody. */
  burst(what: string, at: Who, calm: boolean): void {
    const n = calm ? 14 : 70, r = Math.random;
    if (what === 'rocket') { for (let i = 0; i < 3; i++) this.all.push({ x: at.x + (i - 1) * 1.7, y: at.y + 1, z: at.z - 0.6, vx: (i - 1) * 0.7, vy: 4 + i * 0.4, vz: -0.6, left: 0.5 + i * 0.35, long: 0.5 + i * 0.35, size: 0.18, paint: GAY[(i * 2 + Math.floor(r() * 6)) % 6], kind: 'rise' }); return; }
    for (let i = 0; i < n; i++) { const a = r() * 6.28, v = 1 + r() * 3.4; this.all.push({ x: at.x, y: at.y + 1.6, z: at.z + 0.2, vx: Math.cos(a) * v, vy: 5 + r() * 5, vz: Math.sin(a) * v * 0.6, left: 2.2 + r(), long: 3.2, size: 0.13 + r() * 0.08, paint: GAY[i % 6], kind: 'paper' }); }
  }
  forget(id: number): void { this.traces.delete(id); }

  private card(id: string, x: number, y: number, z: number, k = 1, flip = false, fade = 1): void {
    const s = this.extra, u = (s.r - s.l) / 9, i = EXTRAS.indexOf(id);
    this.people.put({ x, y: y - DOT * 1.5 * k, z, w: DOT * 58 * 1.12 * k, h: DOT * 68 * k, spot: { l: s.l + i * u, r: s.l + (i + 1) * u, t: s.t, b: s.b }, flip, fade });
  }
  /** What somebody has with them. `dt` is 0 for people who do not want to see things move by themselves. */
  with(id: number, b: Who, pal: string | undefined, has: readonly Tool[], t: number, dt: number): void {
    let s = this.traces.get(id);
    if (!s) this.traces.set(id, (s = { x: b.x - 1, z: b.z + 0.2, way: 1, hops: 0, lag: 0, past: [], soap: 0 }));
    if (has.includes('board')) this.card('board', b.x, b.y - 0.3, b.z + 0.12, 1.1 * b.size);
    if (has.includes('balloon')) this.card('balloon', b.x + (b.way === 3 ? -0.62 : 0.62) * b.size, b.y + 0.7 * b.size + (dt ? Math.sin(t * 2) * 0.05 : 0), b.z - 0.12);
    if (has.includes('trail')) {
      const last = s.past[s.past.length - 1];
      if (!last || Math.hypot(last.x - b.x, last.z - b.z) > 0.2) s.past.push({ x: b.x, y: b.y, z: b.z, t });
      while (s.past.length > 44 || (s.past[0] && t - s.past[0].t > 3)) s.past.shift();
      s.past.forEach((p, i) => { const q = s!.past[i + 1] ?? b, along = Math.abs(q.x - p.x) >= Math.abs(q.z - p.z), k = Math.min(1, (i + 4) / 14), long = Math.min(1.2, along ? Math.abs(q.x - p.x) : Math.abs(q.z - p.z)) + 0.05, x = (p.x + q.x) / 2, z = (p.z + q.z) / 2; for (let c = 0; c < 6; c++) { const o = (c - 2.5) * 0.12 * k; this.lights.put(x + (along ? 0 : o), p.y + 0.07, z + (along ? o : 0), along ? long : 0.12 * k, 0.03, along ? 0.12 * k : long, GAY[c]); } });
    } else s.past.length = 0;
    if (has.includes('soap') && (s.soap -= dt) < 0 && dt) {
      s.soap = 0.16;
      const r = Math.random;
      this.all.push({ x: b.x + (b.way === 3 ? -0.5 : 0.5), y: b.y + 1, z: b.z + 0.2, vx: (r() - 0.5) * 1.1 + (b.way === 3 ? -0.5 : 0.5), vy: 0.5 + r() * 0.5, vz: (r() - 0.5) * 0.6, left: 2.4 + r() * 1.2, long: 3.6, size: 0.22 + r() * 0.3, paint: '', kind: 'soap' });
    }
    if (!pal || !EXTRAS.includes(pal)) return;
    // It keeps a step away, and hurries when that gets longer.
    const dx = b.x - s.x, dz = b.z + 0.25 - s.z, far = Math.hypot(dx, dz), go = far > 6 ? far - 1 : Math.max(0, far - 1.05) * Math.min(1, dt * 7);
    if (far > 6) { s.x = b.x - 1; s.z = b.z + 0.25; } else if (go > 0.002) { s.x += (dx / far) * go; s.z += (dz / far) * go; s.hops += go; if (Math.abs(dx) > 0.15) s.way = Math.sign(dx); }
    const up = FLIES.has(pal) ? 0.75 + (dt ? Math.sin(t * 2.6 + id) * 0.12 : 0) : pal === 'sweeper' ? 0 : Math.abs(Math.sin(s.hops * 4)) * 0.22;
    s.lag += (b.y - s.lag) * Math.min(1, dt * 9 || 1);
    this.card(pal, s.x, s.lag + up, s.z + 0.05, 1.25, s.way < 0);
  }

  draw(dt: number): void {
    const made: Bit[] = [];
    for (const p of this.all) {
      p.left -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const k = Math.min(1, Math.max(0, p.left) / (p.long * 0.4));
      if (p.kind === 'soap') { p.vx *= 1 - dt; this.cards.put({ x: p.x + Math.sin(p.left * 3) * 0.1, y: p.y, z: p.z, w: p.size, h: p.size * 1.3, spot: this.soap }); continue; }
      if (p.kind === 'paper') { p.vy = Math.max(-1.5, p.vy - 14 * dt); p.vx *= 1 - dt * 1.4; p.vz *= 1 - dt * 1.4; if (p.y < 0.05) { p.y = 0.05; p.vx = p.vy = p.vz = 0; } this.paper.put(p.x, p.y, p.z, p.size * k, 0.03 + Math.abs(Math.sin(p.left * 9 + p.x * 5)) * p.size * k, p.size * 0.7 * k, p.paint, p.left * 5); continue; }
      if (p.kind === 'spark') { p.vy -= 3.4 * dt; p.vx *= 1 - dt * 1.6; p.vz *= 1 - dt * 1.6; this.lights.put(p.x, p.y, p.z, p.size * k, p.size * k, p.size * k, p.left % 0.2 < 0.06 ? '#fffdf0' : p.paint); continue; }
      this.lights.put(p.x, p.y, p.z, p.size, p.size * 2.4, p.size, '#fff6d0');
      if (p.left <= 0) for (let i = 0; i < 64; i++) { const a = i * 2.4, h = 1 - (i / 63) * 2, r = Math.sqrt(1 - h * h) * 3.4; made.push({ x: p.x, y: p.y, z: p.z, vx: Math.cos(a) * r, vy: h * 3.4 + 0.8, vz: Math.sin(a) * r * 0.5, left: 1.1 + (i % 5) * 0.12, long: 1.6, size: 0.17, paint: i % 3 ? p.paint : '#ffd23f', kind: 'spark' }); }
    }
    this.all = this.all.filter((p) => p.left > 0).concat(made).slice(-420);
  }
}
