// Draws a table on a flat canvas, seen a little from the front: whatever stands up is drawn a bit higher than where it stands.
// What does not move is drawn once and kept; each frame puts it down and draws the rest on top.
import { FONT, picture } from '../../../shared/engine';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { foePic, type PopupKind } from '../../../shared/content/popups';
import { FLIP, PULL, R, WIDE, type TableId } from './data';
import { EDGE, table, type P, type Table } from './tables';
import { Sim, tip, type Ball } from './sim';

type Ctx = CanvasRenderingContext2D;
/** Each table's own colours: the floor, what is printed on it, the walls from the side and from above, and what shines. */
export interface Paint { floor: string; print: string; side: string; top: string; glow: string; pop: string }
export const PAINT: Record<TableId, Paint> = {
  home: { floor: '#2b6a78', print: '#3a7f8d', side: '#123740', top: '#f2e6c9', glow: '#ffd447', pop: '#e8483f' },
  servers: { floor: '#343d4c', print: '#424d5f', side: '#151a22', top: '#b9c6d6', glow: '#67e08a', pop: '#ff9f45' },
  spam: { floor: '#8a5a35', print: '#9c6b43', side: '#40230f', top: '#f6e3bd', glow: '#ff6b5a', pop: '#3f7be0' },
  firewall: { floor: '#5a2a2c', print: '#6e3536', side: '#260d10', top: '#f0b48a', glow: '#ff9438', pop: '#ffd447' },
  router: { floor: '#3b3a72', print: '#4a4989', side: '#17163a', top: '#c9d2ff', glow: '#5fe3e0', pop: '#ff7ab8' },
  split: { floor: '#4f6b45', print: '#5e7c53', side: '#1e2e1a', top: '#efe9d0', glow: '#ffe07a', pop: '#d8573e' },
  loading: { floor: '#4a5360', print: '#586271', side: '#1c2129', top: '#e6ebf2', glow: '#5ab4ff', pop: '#ffb52e' },
  scroll: { floor: '#7a3f63', print: '#8c4e74', side: '#34142a', top: '#ffdcea', glow: '#ffd447', pop: '#4fc4b0' },
  feed: { floor: '#24524a', print: '#30655b', side: '#0c2621', top: '#d8f0e4', glow: '#ff8fb0', pop: '#ffd447' },
  chat: { floor: '#b56a3c', print: '#c67c4c', side: '#55290f', top: '#fff0d6', glow: '#8ff0a0', pop: '#2f6fd0' },
};
/** Who watches at each table, left and right below the flippers. */
export const HOSTS: Record<TableId, [HeroId, HeroId]> = {
  home: ['badger', 'duck'], servers: ['octopus', 'beaver'], spam: ['raccoon', 'hamster'], firewall: ['turtle', 'rooster'], router: ['spider', 'bat'],
  split: ['panda', 'crab'], loading: ['sloth', 'snail'], scroll: ['llama', 'frog'], feed: ['fox', 'owl'], chat: ['flamingo', 'penguin'],
};
const INK = '#0b0f1a';
/** How high walls, balls and tracks are, as they look from here. */
const HIGH = 2.1, UP = 1.1, RAIL = 7;
const SHEET = { w: 58, h: 68 };
const round = (g: Ctx, x: number, y: number, r: number, fill: string): void => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
function path(g: Ctx, at: readonly P[], dx = 0, dy = 0): void { g.beginPath(); at.forEach(([x, y], i) => (i ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy))); if (at.length === 1) g.lineTo(at[0][0] + dx + 0.01, at[0][1] + dy); }
function stroke(g: Ctx, at: readonly P[], wide: number, color: string, dx = 0, dy = 0): void { g.lineCap = g.lineJoin = 'round'; g.lineWidth = wide; g.strokeStyle = color; path(g, at, dx, dy); g.stroke(); }
/** Something that stands up: its shadow is drawn before, on the floor. */
function solid(g: Ctx, at: readonly P[], wide: number, side: string, top: string, high = HIGH): void { for (let z = 0; z < high; z += 0.35) stroke(g, at, wide, side, 0, -z); stroke(g, at, wide, top, 0, -high); }
function sheetOf(w: number, h: number, k: number): [HTMLCanvasElement, Ctx] { const c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const g = c.getContext('2d')!; g.scale(k, k); return [c, g]; }

/** The floor with everything that only lies or stands there. `k` is how many pixels one length has. */
export function floorOf(t: Table, k: number, team: HTMLImageElement | null = null): HTMLCanvasElement {
  const [c, g] = sheetOf(WIDE, t.h, k), p = PAINT[t.id];
  g.fillStyle = p.side; g.fillRect(0, 0, WIDE, t.h);
  const arch = t.lines[0].at, inside = (): void => { path(g, arch); g.closePath(); };
  g.save(); inside(); g.clip();
  g.fillStyle = p.floor; g.fillRect(0, 0, WIDE, t.h);
  print(g, t, p);
  g.fillStyle = '#0003'; g.fillRect(EDGE, 34, 8, t.h);
  // Shadows, all to the same side.
  g.globalAlpha = 0.3;
  for (const l of t.lines) if (l.kind !== 'gate') stroke(g, l.at, l.r * 2 + 0.4, '#000', 1.3, 1.5);
  for (const q of t.pins) round(g, q.x + 1.2, q.y + 1.3, q.r + 0.1, '#000');
  for (const b of t.bumps) round(g, b.x + 1.6, b.y + 1.9, b.r, '#000');
  for (const r of t.rails) stroke(g, r.at, 5.4, '#000', 2.4, 1);
  g.globalAlpha = 1;
  g.restore();
  for (const h of t.holes) { round(g, h.x, h.y, h.r + 1.1, p.top); round(g, h.x, h.y, h.r + 0.2, INK); round(g, h.x, h.y + 0.9, h.r - 0.6, '#1d2434'); if (h.tag === 'port') { g.lineWidth = 0.9; g.strokeStyle = p.glow; g.beginPath(); g.arc(h.x, h.y, h.r + 1.1, 0, 7); g.stroke(); } }
  for (const r of t.rails) { const [a, b] = r.at, u = Math.atan2(b[1] - a[1], b[0] - a[0]); g.save(); g.translate(a[0], a[1] + 2); g.rotate(u); g.fillStyle = p.glow; for (const x of [-3.4, 0]) { g.beginPath(); g.moveTo(x, -2.4); g.lineTo(x + 2.6, 0); g.lineTo(x, 2.4); g.fill(); } g.restore(); }
  for (const s of t.slings) { g.fillStyle = p.pop; path(g, [s.a, s.b, s.c], 0, -HIGH); g.closePath(); g.fill(); }
  // From the back to the front, so that what is nearer covers what is behind it.
  const all = [...t.lines.filter((l) => l.kind !== 'gate').map((l) => ({ y: Math.max(...l.at.map((q) => q[1])), at: l.at, r: l.r, top: p.top })), ...t.pins.map((q) => ({ y: q.y, at: [[q.x, q.y]] as P[], r: q.r, top: p.pop }))].sort((a, b) => a.y - b.y);
  for (const w of all) solid(g, w.at, w.r * 2, p.side, w.top);
  for (const s of t.slings) stroke(g, [s.a, s.b], 1, p.glow, 0, -HIGH);
  // The spectators in the two lower corners.
  if (team) HOSTS[t.id].forEach((h, i) => { g.imageSmoothingEnabled = false; const w = 13, x = i ? 76 : 4, y = t.h - 16.5; g.drawImage(team, 0, CAST.indexOf(h) * SHEET.h, SHEET.w, SHEET.h, x, y, w, (w * SHEET.h) / SHEET.w); });
  return c;
}
/** What is printed on the floor: a web page in plain blocks, another one for each table. */
function print(g: Ctx, t: Table, p: Paint): void {
  g.fillStyle = g.strokeStyle = p.print;
  const box = (x: number, y: number, w: number, h: number): void => g.fillRect(x, y, w, h), lines = (x: number, y: number, w: number, n: number): void => { for (let i = 0; i < n; i++) box(x, y + i * 3.2, w * (i === n - 1 ? 0.6 : 1), 1.4); };
  const kind: Record<TableId, () => void> = {
    home() { box(8, 12, 76, 5); box(20, 34, 54, 40); lines(20, 78, 54, 6); box(24, 104, 20, 14); box(49, 104, 20, 14); },
    servers() { for (let y = 14; y < 116; y += 9) { box(26, y, 41, 6); g.fillStyle = p.floor; for (let x = 0; x < 5; x++) box(29 + x * 4, y + 2, 2, 2); g.fillStyle = p.print; } },
    spam() { for (let y = 16; y < 100; y += 14) { g.lineWidth = 1; g.strokeRect(10, y, 73, 10); g.beginPath(); g.moveTo(10, y); g.lineTo(46.5, y + 6); g.lineTo(83, y); g.stroke(); } },
    firewall() { for (let r = 0; r < 20; r++) for (let i = -1; i < 9; i++) box(i * 12 + (r % 2) * 6, 6 + r * 6, 11, 5); },
    router() { g.lineWidth = 1.6; for (const r of [14, 24, 34, 44, 54]) { g.beginPath(); g.arc(46.5, 62, r, 0, 7); g.stroke(); } },
    split() { box(6, 44, 36, 70); box(51, 44, 36, 70); g.fillStyle = p.floor; for (const x of [10, 55]) for (let i = 0; i < 7; i++) box(x, 50 + i * 9, 28 - (i % 3) * 6, 3); },
    loading() { g.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.globalAlpha = 0.35 + (i / 12) * 0.65; g.beginPath(); g.moveTo(46.5 + 26 * Math.cos(a), 60 + 26 * Math.sin(a)); g.lineTo(46.5 + 36 * Math.cos(a), 60 + 36 * Math.sin(a)); g.stroke(); } g.globalAlpha = 1; },
    scroll() { for (let y = 14, i = 0; y < t.h - 40; y += 34, i++) { box(10, y, i % 2 ? 24 : 73, 20); if (i % 2) lines(40, y + 2, 43, 5); lines(10, y + 23, 73, 2); } },
    feed() { for (const m of t.magnets) for (const r of [6, 12, 18]) { g.lineWidth = 1.2; g.beginPath(); g.arc(m.x, m.y, r, 0, 7); g.stroke(); } },
    chat() { for (let i = 0; i < 6; i++) { const x = i % 2 ? 40 : 10; g.beginPath(); g.roundRect(x, 16 + i * 17, 43, 12, 4); g.fill(); g.beginPath(); g.moveTo(i % 2 ? x + 38 : x + 5, 26 + i * 17); g.lineTo(i % 2 ? x + 47 : x - 4, 31 + i * 17); g.lineTo(i % 2 ? x + 30 : x + 13, 28 + i * 17); g.fill(); } },
  };
  kind[t.id]();
}
/** The raised tracks, which go over everything on the floor. */
function railsOf(t: Table, k: number): HTMLCanvasElement | null {
  if (!t.rails.length) return null;
  const [c, g] = sheetOf(WIDE, t.h, k), p = PAINT[t.id];
  for (const r of t.rails) {
    const at = lifted(r.at, r.way, r.long);
    for (let i = 0; i < at.length; i += 6) { const q = at[i], f = r.at[i]; stroke(g, [[f[0] + 3, f[1]], [q[0] + 3, q[1]]], 0.7, p.side); }
    stroke(g, at, 6.4, INK); stroke(g, at, 5.4, p.top); stroke(g, at, 4, p.glow + '66'); g.globalAlpha = 0.45; stroke(g, at, 3.6, p.floor); g.globalAlpha = 1;
  }
  return c;
}
/** It comes up from the floor, stays up and comes down again. */
const liftAt = (at: number, long: number): number => RAIL * Math.max(0, Math.min(1, at / 14, (long - at) / 14));
const lifted = (at: P[], way: number[], long: number): P[] => at.map(([x, y], i) => [x, y - liftAt(way[i], long)]);

interface Bit { x: number; y: number; vx: number; vy: number; t: number; color: string }
interface Say { x: number; y: number; text: string; t: number; big: boolean }
export class View {
  private g: Ctx; private floor: HTMLCanvasElement | null = null; private rails: HTMLCanvasElement | null = null; private made = '';
  /** Pixels of the page to one length, where the table begins, and how far down the picture is. */
  k = 3; left = 0; top = 0; cam = 0; /** Shows all of a table, however small. */ whole = false;
  private bits: Bit[] = []; private says: Say[] = []; private hits = new Map<string, number>(); private shake = 0; private now = 0; private trail: P[] = [];
  private still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  /** What of the window is free for the table. */
  room = { left: 0, top: 0, right: 0, bottom: 0 };
  constructor(private c: HTMLCanvasElement, private team: HTMLImageElement) { this.g = c.getContext('2d')!; }
  reset(): void { this.bits = []; this.says = []; this.hits.clear(); this.trail = []; this.shake = 0; this.cam = 0; }

  /** Whether not all of it can be seen at once. */
  follows(t: Table): boolean { return t.h * this.k > innerHeight - this.room.top - this.room.bottom + 1; }
  fit(t: Table): void {
    const d = picture.scale(), w = innerWidth, h = innerHeight, r = this.room;
    if (this.c.width !== Math.round(w * d) || this.c.height !== Math.round(h * d)) { this.c.width = Math.round(w * d); this.c.height = Math.round(h * d); }
    const across = (w - r.left - r.right) / WIDE, high = h - r.top - r.bottom, all = Math.min(across, high / t.h);
    // Where it would get too small to see the ball well, the picture goes along with the ball.
    this.k = this.whole ? all : Math.min(across, Math.max(all, Math.min(high / 112, 2.9), t.h > 200 ? high / 205 : 0));
    this.left = r.left + (w - r.left - r.right - WIDE * this.k) / 2;
    this.top = r.top + Math.max(0, (high - t.h * this.k) / 2);
    const key = [t.id, this.k * d].join();
    if (key !== this.made) { this.made = key; this.floor = floorOf(t, this.k * d, this.team); this.rails = railsOf(t, this.k * d); }
  }
  /** Where a place of the table is in the window. */
  spot(x: number, y: number): P { return [this.left + x * this.k, this.top + (y - this.cam) * this.k]; }

  events(sim: Sim, words: { task: string; clear: string; tilt: string; saved: string; multi: string }): void {
    const p = PAINT[sim.s.table];
    for (const e of sim.events) {
      if (e.e === 'hit') {
        this.hits.set(e.tag + e.id, this.now);
        if (e.worth >= 400 && e.tag !== 'peg') this.say(e.x, e.y - 4, e.tag === 'multi' ? words.multi : `+${e.worth.toLocaleString('en')}`, e.tag === 'multi');
        if (e.tag !== 'peg' && e.tag !== 'spin' && e.tag !== 'magnet') this.burst(e.x, e.y, e.tag === 'brick' || e.tag === 'wall' ? p.top : p.glow, e.tag === 'bump' || e.tag === 'core' ? 6 : e.worth >= 1000 ? 12 : 4);
      } else if (e.e === 'task') this.say(46.5, this.cam + 11, words.task, true);
      else if (e.e === 'clear') { this.say(46.5, this.cam + 19, words.clear, true); for (let i = 0; i < 5; i++) this.burst(15 + i * 15, this.cam + 50 + (i % 2) * 20, i % 2 ? p.glow : p.pop, 10); }
      else if (e.e === 'tilt') { this.say(46.5, this.cam + 27, words.tilt, true); this.shake = 0.5; }
      else if (e.e === 'saved') this.say(46.5, sim.t.h - 48, words.saved, true);
      else if (e.e === 'push') this.shake = 0.22;
    }
  }
  private say(x: number, y: number, text: string, big = false): void { this.says = this.says.filter((s) => !big || !s.big || Math.abs(s.y - y) > 8 || (s.t = Math.max(s.t, 1.1), false)); this.says.push({ x: Math.max(12, Math.min(80, x)), y, text, t: 0, big }); if (this.says.length > 8) this.says.shift(); }
  private burst(x: number, y: number, color: string, n: number): void { if (this.still) return; for (let i = 0; i < n && this.bits.length < 90; i++) { const a = Math.random() * 6.283, v = 20 + Math.random() * 45; this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, color }); } }
  /** From 1 right after a hit down to 0. */
  private fresh(key: string, secs = 0.18): number { const t = this.hits.get(key); return t === undefined ? 0 : Math.max(0, 1 - (this.now - t) / secs); }

  draw(sim: Sim, dt: number, between: number): void {
    const { g, k } = this, { s, t } = sim, p = PAINT[t.id], d = this.c.width / innerWidth, high = (innerHeight - this.room.top - this.room.bottom) / k;
    this.now += dt;
    const at = (b: Ball): P => [b.ox + (b.x - b.ox) * between, b.oy + (b.y - b.oy) * between];
    if (this.follows(t)) {
      // The lowest ball is the one that needs help.
      const low = s.balls.filter((b) => b.x < EDGE || b.y < 60).map((b) => b.y), want = Math.max(0, Math.min(t.h - high, (low.length ? Math.max(...low) : t.h) - high * 0.52));
      this.cam += (want - this.cam) * Math.min(1, dt * (Math.abs(want - this.cam) > high * 0.4 ? 9 : 6));
    } else this.cam = 0;
    this.shake = Math.max(0, this.shake - dt);
    const sx = this.still ? 0 : Math.sin(this.now * 70) * this.shake * 5, sy = this.still ? 0 : -this.shake * 6;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = p.side; g.fillRect(0, 0, this.c.width, this.c.height);
    g.save();
    g.beginPath(); g.rect((this.left - k) * d, this.room.top * d, (WIDE + 2) * k * d, (innerHeight - this.room.top - this.room.bottom) * d); g.clip();
    const ox = Math.round((this.left + sx) * d), oy = Math.round((this.top - this.cam * k + sy) * d);
    if (this.floor) g.drawImage(this.floor, ox, oy);
    g.setTransform(k * d, 0, 0, k * d, ox, oy);
    this.lying(sim, p);
    const shown = s.balls.filter((b) => b.hole < 0);
    for (const b of shown) { const [x, y] = at(b); g.globalAlpha = 0.35; const l = b.rail >= 0 ? 2.5 : 0; round(g, x + 1 + l, y + 1.2 + l, R, '#000'); g.globalAlpha = 1; }
    this.standing(sim, p);
    for (const b of shown) if (b.rail < 0) this.ball(...at(b), p);
    if (this.rails) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.rails, ox, oy); g.restore(); }
    for (const b of shown) if (b.rail >= 0) { const [x, y] = at(b); this.ball(x, y - liftAt(b.at, t.rails[b.rail].long), p); }
    for (const b of this.bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 60 * dt; g.globalAlpha = Math.max(0, 1 - b.t / 0.45); g.fillStyle = b.color; g.fillRect(b.x - 0.6, b.y - 0.6, 1.2, 1.2); }
    this.bits = this.bits.filter((b) => b.t < 0.45);
    g.globalAlpha = 1; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const q of this.says) {
      q.t += dt; const last = q.big ? 1.6 : 0.8;
      g.globalAlpha = Math.max(0, Math.min(1, (last - q.t) * 4));
      let px = q.big ? 6.6 : 4.4; do g.font = `900 ${px}px ${FONT}`; while (q.big && g.measureText(q.text).width > 80 && (px -= 0.5) > 4);
      const y = q.y - (this.still ? 0 : q.t * (q.big ? 3 : 8)), x = q.big ? 46.5 : q.x; g.lineWidth = q.big ? 2 : 1.2; g.strokeStyle = INK; g.strokeText(q.text, x, y); g.fillStyle = q.big ? '#fff' : p.glow; g.fillText(q.text, x, y);
    }
    this.says = this.says.filter((q) => q.t < (q.big ? 1.6 : 0.8));
    g.restore(); g.globalAlpha = 1;
  }
  /** A small picture of a table, for choosing one. */
  card(id: TableId, c: HTMLCanvasElement, w: number, h: number): void {
    const t = table(id), d = picture.scale(), k = Math.min(w / WIDE, h / t.h) * d, g = c.getContext('2d')!, was = this.g, sim = new Sim(1, id);
    c.width = Math.round(w * d); c.height = Math.round(h * d);
    const x = (c.width - WIDE * k) / 2;
    g.fillStyle = PAINT[id].side; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(floorOf(t, k, this.team), x, 0); g.setTransform(k, 0, 0, k, x, 0);
    this.g = g; this.hits.clear(); this.lying(sim, PAINT[id]); this.standing(sim, PAINT[id]); this.g = was;
    const r = railsOf(t, k); if (r) { g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(r, x, 0); }
  }
  /** Lights, magnets, and the plunger. */
  private lying(sim: Sim, p: Paint): void {
    const { g } = this, { s, t } = sim;
    for (const [i, m] of t.magnets.entries()) {
      const on = sim.magnetOn(i), u = ((s.tick / 60 / PULL.every + m.from) % 1) * PULL.every;
      g.globalAlpha = on ? 0.55 : u > PULL.every - 0.7 ? 0.3 : 0; g.strokeStyle = p.glow; g.lineWidth = 1.3;
      for (let j = 0; j < 3; j++) { const r = on ? m.r * (1 - ((this.now * 1.4 + j / 3) % 1)) : m.r; g.beginPath(); g.arc(m.x, m.y, Math.max(1, r), 0, 7); g.stroke(); }
      g.globalAlpha = 1;
    }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [i, l] of t.lamps.entries()) {
      const on = s.lit[i]; round(g, l.x, l.y, 3.3, p.side); round(g, l.x, l.y, 2.7, on ? p.glow : p.print);
      g.font = `900 3.8px ${FONT}`; g.fillStyle = on ? INK : p.top; g.fillText(l.text, l.x, l.y + 0.2);
    }
    if (s.locked) for (const h of t.holes) if (h.lock) for (let i = 0; i < s.locked; i++) this.ball(h.x - 2.6 + i * 5.2, h.y - 11, p);
    const [x, y] = t.lane, low = y + s.pull * 5 + 4.4; stroke(g, [[x, low + 1], [x, t.h - 1]], 1.4, p.top); g.fillStyle = p.pop; g.fillRect(x - 2.6, low, 5.2, 1.8);
    for (let i = 0; i < 4; i++) { const q = low + 2.6 + (i * (t.h - low - 4)) / 4; stroke(g, [[x - 2, q], [x + 2, q + 1]], 0.6, '#cfd6e2'); }
    if (s.pull) { g.fillStyle = INK; g.fillRect(x + 2.4, y - 40, 1.6, 36); g.fillStyle = p.glow; g.fillRect(x + 2.4, y - 4 - 36 * s.pull, 1.6, 36 * s.pull); }
  }
  private standing(sim: Sim, p: Paint): void {
    const { g } = this, { s, t } = sim;
    for (const [i, k] of t.targets.entries()) {
      if (s.hp[i] <= 0) { stroke(g, [[k.x1, k.y1], [k.x2, k.y2]], 1.4, p.side); continue; }
      const hit = this.fresh(`target${i}`), at: P[] = [[k.x1, k.y1], [k.x2, k.y2]];
      if (k.brick) { const w = k.x2 - k.x1 + 3.6, x = k.x1 - 1.8, y = k.y1 - 2; g.fillStyle = p.side; g.fillRect(x, y - HIGH, w, 4 + HIGH); g.fillStyle = s.hp[i] > 1 ? p.top : p.glow; g.fillRect(x, y - HIGH, w, 4); g.fillStyle = '#fff6'; g.fillRect(x, y - HIGH, w, 0.8); } else solid(g, at, 2.2, p.side, hit ? '#fff' : k.stand ? p.pop : p.glow, 3);
    }
    for (const [i, k] of t.spins.entries()) {
      const a = s.spin[i] * 5, h = k.x1 === k.x2;
      if (h) { stroke(g, [[k.x1, k.y1], [k.x2, k.y2]], 0.6, p.top); stroke(g, [[k.x1 - Math.sin(a) * 2, k.y1 + 3], [k.x1 - Math.sin(a) * 2, k.y2 - 3]], 1.2, p.glow); } else { const q = Math.abs(Math.cos(a)) * 5 + 0.7; stroke(g, [[k.x1, k.y1 - 2], [k.x2, k.y2 - 2]], 0.6, p.top); g.fillStyle = Math.cos(a) > 0 ? p.glow : p.pop; g.fillRect(k.x1 + 1.4, k.y1 - 2 - q / 2, k.x2 - k.x1 - 2.8, q); }
    }
    for (const [i, k] of t.rings.entries()) {
      const each = 6.2832 / k.gaps; g.lineCap = 'round';
      for (const [z, c] of [[0, p.side], [0.7, p.side], [1.4, p.side], [HIGH, p.glow]] as [number, string][]) for (let j = 0; j < k.gaps; j++) { g.lineWidth = 1.9; g.strokeStyle = c; g.beginPath(); g.arc(k.x, k.y - z, k.r, s.turn[i] + j * each + k.wide, s.turn[i] + (j + 1) * each); g.stroke(); }
    }
    for (const [i, b] of t.bumps.entries()) {
      const hit = this.fresh(b.tag + i), r = b.r * (1 + hit * 0.12);
      for (let z = 0; z < HIGH; z += 0.5) round(g, b.x, b.y - z, r, p.side);
      round(g, b.x, b.y - HIGH, r, hit ? '#fff' : p.top); round(g, b.x, b.y - HIGH, r * 0.8, hit ? p.glow : p.pop);
      const q = foePic(b.pic as PopupKind, hit ? 1 : 0), w = Math.min(r * 1.75, (r * 1.5 * q.w) / q.h), h = (w * q.h) / q.w; g.imageSmoothingEnabled = false; g.drawImage(q.img, b.x - w / 2, b.y - HIGH - h * 0.56, w, h); g.imageSmoothingEnabled = true;
    }
    for (const [i, k] of t.slings.entries()) { const hit = this.fresh(`sling${i}`); if (hit) { const mx = (k.a[0] + k.b[0]) / 2 + (k.a[0] < 46 ? 1.6 : -1.6) * hit, my = (k.a[1] + k.b[1]) / 2 - 1.2 * hit; stroke(g, [k.a, [mx, my], k.b], 1.4, '#fff', 0, -HIGH); } }
    for (const [i, f] of t.flips.entries()) {
      const a = s.angle[i], [x, y] = tip(f, a), shape = (dy: number, grow: number, color: string): void => {
        const u = Math.atan2(y - f.y, x - f.x), r1 = 2.1 + grow, r2 = 1.5 + grow; g.fillStyle = color; g.beginPath(); g.arc(f.x, f.y + dy, r1, u + 1.6, u - 1.6); g.arc(x, y + dy, r2, u - 1.6, u + 1.6); g.closePath(); g.fill();
      };
      g.globalAlpha = 0.3; g.save(); g.translate(1.2, 1.4); shape(0, 0, '#000'); g.restore(); g.globalAlpha = 1;
      for (let z = 0; z < HIGH; z += 0.5) shape(-z, 0, p.side); shape(-HIGH, 0, '#fff'); shape(-HIGH, -0.55, s.tilt ? '#8a8f99' : a < FLIP.rest - 0.1 ? p.glow : p.pop); round(g, f.x, f.y - HIGH, 0.8, '#fff');
    }
    for (const l of t.lines) if (l.kind === 'gate') stroke(g, l.at, 0.9, p.glow, 0, -1);
  }
  private ball(x: number, y: number, p: Paint): void {
    const { g } = this; y -= UP;
    round(g, x, y, R + 0.25, INK); round(g, x, y, R, '#7d8798'); round(g, x - 0.25, y - 0.35, R * 0.84, '#c4ccd8'); round(g, x - 0.5, y - 0.7, R * 0.55, '#eef2f7'); round(g, x - 0.8, y - 1, R * 0.24, '#fff');
    g.globalAlpha = 0.5; g.strokeStyle = p.glow; g.lineWidth = 0.45; g.beginPath(); g.arc(x, y, R * 0.78, 0.3, 1.8); g.stroke(); g.globalAlpha = 1;
  }
}
