// Draws the tabs. The rules know nothing of it: places go over in 0.2 seconds here, while they have long changed there.
import { ease, picture } from '../../../shared/engine';
import type { Keep, Move } from './data';
import { FACES, drawIcon } from './icons';
import type { Ev, Sim, Spot, Tile } from './sim';
import { hyp } from '../../../shared/content/hyp';

interface Shown { t: Tile; x: number; y: number; fx: number; fy: number; tx: number; ty: number; k: number; wait: number; /** Seconds of shaking, of coming up, of turning over that are left. */ shake: number; pop: number }
interface Gone { a: Tile; b: Tile; way: Spot[]; t: number; row: number }
interface Bit { x: number; y: number; vx: number; vy: number; t: number; color: string; turn: number }
/** The way for the eye, which is another one when the board is turned. */
export type Seen = 'none' | 'down' | 'up' | 'left' | 'right' | 'apartX' | 'apartY' | 'inX' | 'inY';
const TURNED: Record<Exclude<Move, Keep>, Seen> = { none: 'none', down: 'right', up: 'left', left: 'up', right: 'down', apartX: 'apartY', apartY: 'apartX', inX: 'inY', inY: 'inX' };
const BITS = ['#ffd447', '#ff7a59', '#7fe0c3', '#ffffff'], WAY = 0.32, SLIDE = 0.2;

export class View {
  /** The board stands upright: its long side goes down. */
  turned = false;
  /** Pixels of the window for one place, and where the first one begins. */
  cell = 40; private ox = 0; private oy = 0;
  /** By night. Call `fit` after a change. */
  dark = false;
  picked: number | null = null;
  /** Where keys and gamepad are, as a place on the board, or null when a finger or the mouse is used. */
  cursor: number | null = null;
  hinted: [number, number] | null = null;
  private all = new Map<number, Shown>();
  private gone: Gone[] = [];
  private bits: Bit[] = [];
  private pics = new Map<string, HTMLCanvasElement>();
  private g: CanvasRenderingContext2D;
  private clock = 0;
  private d = 1;
  private still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  constructor(private c: HTMLCanvasElement, private room: HTMLElement) { this.g = c.getContext('2d')!; }

  reset(sim: Sim): void {
    this.all.clear(); this.gone = []; this.bits = []; this.picked = this.hinted = this.cursor = null;
    sim.s.at.forEach((t, p) => {
      if (!t) return;
      const x = p % sim.s.w, y = Math.floor(p / sim.s.w);
      this.all.set(t.id, { t, x, y, fx: x, fy: y, tx: x, ty: y, k: 1, wait: 0, shake: 0, pop: this.still ? 0 : 0.25 + (x + y) * 0.022 });
    });
    this.fit(sim);
  }
  fit(sim: Sim | undefined): void {
    this.d = picture.scale();
    const w = Math.round(innerWidth * this.d), h = Math.round(innerHeight * this.d);
    if (this.c.width !== w || this.c.height !== h) { this.c.width = w; this.c.height = h; }
    if (!sim) return;
    const r = this.room.getBoundingClientRect(), { s } = sim, size = (a: number, b: number) => Math.min((r.width - 4) / (a + 0.7), (r.height - 4) / (b + 0.7), 84), lies = size(s.w, s.h), stands = size(s.h, s.w);
    this.turned = stands > lies;
    this.cell = Math.max(8, Math.floor(Math.max(lies, stands) * 2) / 2);
    const [a, b] = this.turned ? [s.h, s.w] : [s.w, s.h];
    this.ox = r.left + (r.width - a * this.cell) / 2;
    this.oy = r.top + (r.height - b * this.cell) / 2;
    this.pics.clear();
  }
  /** The middle of a place in the window. */
  spot(x: number, y: number): Spot { const [u, v] = this.turned ? [y, x] : [x, y]; return [this.ox + (u + 0.5) * this.cell, this.oy + (v + 0.5) * this.cell]; }
  private corner(x: number, y: number): Spot { const [u, v] = this.spot(x, y); return [u - this.cell / 2, v - this.cell / 2]; }
  /** Where a line around the outside runs: close to the board and not a whole place away. */
  private edge(sim: Sim, [x, y]: Spot): Spot { const { w, h } = sim.s, near = (v: number, n: number) => (v < 0 ? -0.67 : v >= n ? n - 0.33 : v); return this.spot(near(x, w), near(y, h)); }
  seen(move: Exclude<Move, Keep>): Seen { return this.turned ? TURNED[move] : move; }
  /** The tile under a place in the window, as it is drawn there. */
  tile(px: number, py: number): number | null {
    let best: number | null = null, low = this.cell * 0.62;
    for (const o of this.all.values()) { const [x, y] = this.spot(o.x, o.y), far = Math.max(Math.abs(x - px), Math.abs(y - py)); if (far < low) { low = far; best = o.t.id; } }
    return best;
  }
  /** The next tile from the cursor in a direction of the window. */
  go(sim: Sim, dx: number, dy: number): void {
    const { s } = sim, at = this.cursor;
    if (at === null) { this.near(sim, this.picked === null ? Math.floor(s.h / 2) * s.w + (s.w >> 1) : sim.find(this.picked)); return; }
    const [mx, my] = this.turned ? [dy, dx] : [dx, dy], x = at % s.w, y = Math.floor(at / s.w);
    let best = -1, low = Infinity;
    s.at.forEach((t, p) => {
      if (!t) return;
      const ax = (p % s.w) - x, ay = Math.floor(p / s.w) - y, along = ax * mx + ay * my, across = Math.abs(ax * my) + Math.abs(ay * mx);
      // Up and down to the next line that has any, and to the side along the line: so that each can be reached.
      const cost = dy ? along * 100 + across : across ? 1000 + along + across * 3 : along;
      if (along > 0 && cost < low) { low = cost; best = p; }
    });
    if (best >= 0) this.cursor = best;
  }
  /** Puts the cursor on the tile that is closest to a place. */
  near(sim: Sim, to = this.cursor ?? 0): void {
    const { w, at } = sim.s;
    let best = -1, low = Infinity;
    at.forEach((t, p) => { if (!t) return; const far = hyp((p % w) - (to % w), Math.floor(p / w) - Math.floor(to / w)); if (far < low) { low = far; best = p; } });
    this.cursor = best < 0 ? null : best;
  }
  shake(...ids: number[]): void { for (const id of ids) { const o = this.all.get(id); if (o) o.shake = 0.3; } }

  events(sim: Sim): void {
    if (!sim.events.length) return;
    let wait = 0;
    for (const e of sim.events as Ev[]) {
      if (e.e === 'pair') {
        this.all.delete(e.a.id); this.all.delete(e.b.id);
        this.gone.push({ a: e.a, b: e.b, way: e.way, t: 0, row: e.row });
        wait = this.still ? 0 : 0.14;
        this.hinted = null;
        if (this.picked === e.a.id || this.picked === e.b.id) this.picked = null;
        if (!this.still) for (const [x, y] of [e.way[0], e.way[e.way.length - 1]]) { const [px, py] = this.spot(x, y); for (let i = 0; i < 9; i++) { const a = Math.random() * 6.3, v = 60 + Math.random() * 170; this.bits.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, t: -0.12, color: BITS[i % 4], turn: Math.random() * 6 }); } }
      } else if (e.e === 'opened') for (const id of e.ids) { const o = this.all.get(id); if (o) o.pop = 0.25; }
      else if (e.e === 'hint') this.hinted = [e.a, e.b];
      else if (e.e === 'shuffled') { this.hinted = null; this.picked = null; for (const o of this.all.values()) o.pop = this.still ? 0 : 0.25 + Math.random() * 0.12; }
      else if (e.e === 'wrong') this.shake(e.a, e.b);
    }
    const { w } = sim.s;
    sim.s.at.forEach((t, p) => {
      const o = t && this.all.get(t.id);
      if (!o) return;
      const x = p % w, y = Math.floor(p / w);
      if (o.tx === x && o.ty === y) return;
      Object.assign(o, { fx: o.x, fy: o.y, tx: x, ty: y, k: this.still ? 1 : 0, wait });
      if (this.still) { o.x = x; o.y = y; }
    });
    if (this.cursor !== null && sim.s.phase === 'play' && !sim.s.at[this.cursor]) this.near(sim);
  }
  /** Whether something is on its way, so that the next picture is another one. */
  get busy(): boolean { if (this.gone.length || this.bits.length || this.hinted) return true; for (const o of this.all.values()) if (o.k < 1 || o.shake > 0 || o.pop > 0 || (o.t.cover && !this.still)) return true; return false; }

  /** A tab, drawn once for each look. */
  private pic(k: number, look: 'plain' | 'picked' | 'cover' | 'wall'): HTMLCanvasElement {
    const key = `${look === 'cover' || look === 'wall' ? 0 : k} ${look}`, had = this.pics.get(key);
    if (had) return had;
    const c = document.createElement('canvas'), n = this.cell, g = c.getContext('2d')!;
    c.width = c.height = Math.ceil(n * this.d);
    g.scale(this.d, this.d);
    const m = Math.max(1, n * 0.035), deep = Math.max(2.5, n * 0.085), r = n * 0.17, side = n - 2 * m;
    if (look === 'wall') {
      // A banner with stripes, flat: nothing one could press.
      g.beginPath(); g.roundRect(m, m, side, side, r * 0.5); g.fillStyle = this.dark ? '#3a3550' : '#2b2340'; g.fill(); g.save(); g.clip();
      g.strokeStyle = this.dark ? '#a8741c' : '#f2a516'; g.lineWidth = n * 0.15;
      for (let i = -1; i < 3; i++) { g.beginPath(); g.moveTo(i * n * 0.44 - n * 0.1, n * 1.1); g.lineTo(i * n * 0.44 + n * 1.1, -n * 0.1); g.stroke(); }
      g.restore(); this.pics.set(key, c);
      return c;
    }
    const day = FACES[this.dark ? 'dark' : 'light'], [face, edge, line] = look === 'picked' ? ['#ffe066', '#d08a00', '#8a5a00'] : look === 'plain' ? [day.face, day.edge, day.line] : this.dark ? ['#1e2042', '#15162f', '#41467c'] : ['#aeb3d6', '#7b81b4', '#878dbd'];
    g.fillStyle = edge; g.beginPath(); g.roundRect(m, m, side, side, r); g.fill();
    g.fillStyle = face; g.beginPath(); g.roundRect(m, m, side, side - deep, r); g.fill();
    g.strokeStyle = line; g.lineWidth = Math.max(0.75, n * 0.02); g.beginPath(); g.roundRect(m, m, side, side, r); g.stroke();
    if (look !== 'cover') { g.translate(n / 2, m + (side - deep) / 2); drawIcon(g, k, (side - deep) * 0.76, look === 'picked' ? { face, ink: FACES.light.ink } : day); }
    this.pics.set(key, c);
    return c;
  }
  draw(sim: Sim, dt: number): void {
    const { g, d, cell: n } = this;
    this.clock += dt;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, innerWidth, innerHeight);
    const put = (t: Tile, x: number, y: number, size = 1, look: 'plain' | 'picked' | 'cover' = t.cover ? 'cover' : 'plain') => {
      const w = n * size;
      g.drawImage(this.pic(t.k, look), x - w / 2, y - w / 2, w, w);
      if (t.cover) {
        const r = n * 0.17 * size, a = this.still ? 0 : this.clock * 4;
        g.lineCap = 'round'; g.lineWidth = Math.max(2, n * 0.07); g.strokeStyle = this.dark ? '#4a4f8a' : '#8a90bf'; g.beginPath(); g.arc(x, y - n * 0.04, r, 0, 6.3); g.stroke();
        g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(x, y - n * 0.04, r, a, a + 1.7); g.stroke();
      }
      if (t.pin) {
        const px = x + n * 0.29 * size, py = y - n * 0.29 * size, r = n * 0.13;
        g.strokeStyle = '#5a1720'; g.lineWidth = Math.max(1.5, n * 0.045); g.lineCap = 'round'; g.beginPath(); g.moveTo(px, py); g.lineTo(px - r * 1.1, py + r * 1.5); g.stroke();
        g.fillStyle = '#e5304f'; g.beginPath(); g.arc(px, py, r, 0, 6.3); g.fill(); g.lineWidth = Math.max(1, n * 0.025); g.stroke();
        g.fillStyle = '#ffc2cc'; g.beginPath(); g.arc(px - r * 0.3, py - r * 0.3, r * 0.3, 0, 6.3); g.fill();
      }
    };
    for (const p of sim.s.walls) g.drawImage(this.pic(0, 'wall'), ...this.corner(p % sim.s.w, Math.floor(p / sim.s.w)), n, n);
    let lifted: Shown | null = null;
    for (const o of this.all.values()) {
      if (o.k < 1) { if (o.wait > 0) o.wait -= dt; else { o.k = Math.min(1, o.k + dt / SLIDE); const q = ease.both(o.k); o.x = o.fx + (o.tx - o.fx) * q; o.y = o.fy + (o.ty - o.fy) * q; } }
      if (o.shake > 0) o.shake -= dt;
      if (o.pop > 0) o.pop -= dt;
      if (o.t.id === this.picked) { lifted = o; continue; }
      const [x, y] = this.spot(o.x, o.y), size = o.pop > 0.25 ? 0 : o.pop > 0 ? Math.max(0.05, ease.back(1 - o.pop / 0.25)) : 1;
      if (size) put(o.t, x + (o.shake > 0 && !this.still ? Math.sin(o.shake * 60) * n * 0.07 : 0), y, size);
    }
    const ring = (o: Shown | undefined, color: string, wide: number, out: number) => {
      if (!o) return;
      const [x, y] = this.spot(o.x, o.y), r = n / 2 + out;
      g.lineWidth = wide + 2.5; g.strokeStyle = '#1a1740'; g.beginPath(); g.roundRect(x - r, y - r, 2 * r, 2 * r, n * 0.2); g.stroke();
      g.lineWidth = wide; g.strokeStyle = color; g.stroke();
    };
    if (this.hinted) for (const id of this.hinted) ring(this.all.get(id), '#4be08a', Math.max(3, n * 0.08), this.still ? 0 : 1.5 + 1.5 * Math.sin(this.clock * 7));
    if (lifted) { const [x, y] = this.spot(lifted.x, lifted.y); g.fillStyle = '#0f0d3066'; g.beginPath(); g.roundRect(x - n * 0.47, y - n * 0.38, n * 0.94, n * 0.94, n * 0.17); g.fill(); put(lifted.t, x, y - n * 0.06, 1.1, 'picked'); }
    if (this.cursor !== null) { const t = sim.s.at[this.cursor]; ring(t ? this.all.get(t.id) : undefined, '#ffffff', Math.max(3, n * 0.075), 0); }
    // The line, and both ends of it as they close.
    this.gone = this.gone.filter((o) => {
      o.t += dt;
      const q = o.t / WAY, pts = o.way.map((s) => this.edge(sim, s));
      if (q >= 1.6) return false;
      if (q < 1) {
        g.globalAlpha = q < 0.6 ? 1 : (1 - q) / 0.4;
        g.lineCap = g.lineJoin = 'round';
        const trace = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
        g.strokeStyle = '#1a1740'; g.lineWidth = Math.max(7, n * 0.2); trace();
        g.strokeStyle = '#ffd447'; g.lineWidth = Math.max(4, n * 0.12); trace();
        const size = q < 0.4 ? 1.08 : Math.max(0, 1.08 * (1 - (q - 0.4) / 0.6));
        if (size > 0.02) { put({ ...o.a, cover: false }, ...pts[0], size, 'picked'); put({ ...o.b, cover: false }, ...pts[pts.length - 1], size, 'picked'); }
        g.globalAlpha = 1;
      }
      if (o.row > 1) {
        const [x, y] = pts[pts.length - 1], text = `×${o.row}`;
        g.globalAlpha = Math.min(1, (1.6 - q) * 2.5);
        g.font = `900 ${Math.round(Math.max(18, n * 0.5))}px system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        g.lineWidth = 6; g.strokeStyle = '#1a1740'; g.strokeText(text, x, y - n * 0.2 - q * n * 0.35); g.fillStyle = '#ffd447'; g.fillText(text, x, y - n * 0.2 - q * n * 0.35);
        g.globalAlpha = 1;
      }
      return true;
    });
    this.bits = this.bits.filter((b) => {
      b.t += dt;
      if (b.t < 0) return true;
      b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      g.save(); g.translate(b.x, b.y); g.rotate(b.turn + b.t * 8); g.globalAlpha = Math.max(0, 1 - b.t / 0.55); g.fillStyle = b.color; g.fillRect(-n * 0.06, -n * 0.06, n * 0.12, n * 0.12); g.restore();
      return b.t < 0.55;
    });
  }
}
