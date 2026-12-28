// Draws a round of the combo game. It only reads the state, and keeps for itself what is for the
// eye alone: sparks, rings, numbers.
import { CAST } from '../escape/heroes';
import { foePic } from '../game/tide/art';
import { MAX_LEVEL, BOSS, H, KEYS, NEAR, RAISE, SKILLS, UNLOCK, W, comboOf, mainKey, type Combo, type Key } from './data';
import { levelOf, trapAt, type Belt, type Rect } from './maps';
import { type Boss, gapAt, pushedOut, type Foe, type GameEvent, type Person, type Sim } from './sim';
import { T } from './words';

type Ctx = CanvasRenderingContext2D;
const TAU = Math.PI * 2;
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC",system-ui,sans-serif';
const INK = '#13262b';
/** Red is only for what hurts, so heat is orange. */
export const COLOR: Record<Key, [string, string, string]> = { H: ['#ff9a3d', '#c25a0c', '#5a2400'], F: ['#6fdcff', '#2a94bd', '#06384c'], R: ['#6be38f', '#2a9a50', '#07401d'], E: ['#ffdc4d', '#b88600', '#4a3500'], W: ['#d6deea', '#7f8da3', '#222d3f'] };
const mixColor = ['#d9c8ff', '#8a6ad0', '#2c1566'];
export const colorsOf = (c: Combo) => { const k = mainKey(c); return k ? COLOR[k] : mixColor; };
const FRAME = { w: 58, h: 68, ax: 28, ay: 64 };

/** The sign of a key, about 20 across. */
export function glyph(g: Ctx, key: Key, x: number, y: number, size: number, color: string): void {
  g.save();
  g.translate(x, y);
  g.scale(size / 20, size / 20);
  g.fillStyle = g.strokeStyle = color;
  g.lineCap = g.lineJoin = 'round';
  g.lineWidth = 2.6;
  g.beginPath();
  if (key === 'H') {
    g.moveTo(1, -10);
    g.bezierCurveTo(2, -5, 8, -2, 7, 4);
    g.bezierCurveTo(6.500, 8, 3, 10, 0, 10);
    g.bezierCurveTo(-4, 10, -7.500, 7, -7, 3);
    g.bezierCurveTo(-6.500, 0, -4, -1, -4, -4);
    g.bezierCurveTo(-2, -3, -1.500, -1.500, -1.500, 0);
    g.bezierCurveTo(1, -2, 1.500, -6, 1, -10);
    g.fill();
  } else if (key === 'F') {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI + Math.PI / 6;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      g.moveTo(c * -9, s * -9); g.lineTo(c * 9, s * 9);
      for (const e of [-1, 1]) for (const b of [-0.75, 0.75]) { g.moveTo(c * 5 * e, s * 5 * e); g.lineTo(c * 5 * e + Math.cos(a + b) * 4 * e, s * 5 * e + Math.sin(a + b) * 4 * e); }
    }
    g.lineWidth = 2.1;
    g.stroke();
  } else if (key === 'E') {
    g.moveTo(3, -11); g.lineTo(-7, 2); g.lineTo(-1, 2); g.lineTo(-3, 11); g.lineTo(7, -3); g.lineTo(1, -3); g.closePath();
    g.fill();
  } else if (key === 'W') {
    g.moveTo(0, -10); g.lineTo(8, -7); g.lineTo(8, 0); g.bezierCurveTo(8, 5, 4, 8.5, 0, 10.5); g.bezierCurveTo(-4, 8.5, -8, 5, -8, 0); g.lineTo(-8, -7); g.closePath();
    g.fill();
  } else {
    g.arc(0, 0, 7, -0.5, TAU - 1.35);
    g.lineWidth = 3.2;
    g.stroke();
    g.beginPath();
    g.moveTo(2, -11); g.lineTo(9, -6.500); g.lineTo(1.500, -2);
    g.fill();
  }
  g.restore();
}
function rounded(g: Ctx, x: number, y: number, w: number, h: number, r: number | number[]): void { g.beginPath(); g.roundRect(x, y, w, h, r); }
export function cap(g: Ctx, key: Key, x: number, y: number, size: number): void {
  const [face, side, ink] = COLOR[key];
  const s = size / 34;
  g.fillStyle = INK; rounded(g, x - 19 * s, y - 19 * s, 38 * s, 42 * s, 9 * s); g.fill();
  g.fillStyle = side; rounded(g, x - 17 * s, y - 17 * s, 34 * s, 38 * s, 8 * s); g.fill();
  g.fillStyle = face; rounded(g, x - 15 * s, y - 17 * s, 30 * s, 30 * s, 7 * s); g.fill();
  glyph(g, key, x, y - 2 * s, 21 * s, ink);
}
/** A skill's picture: the key it has most of, with the third one as its mark, or rays around three alike. */
export function skillIcon(g: Ctx, c: Combo, size: number): void {
  const [, , ink] = colorsOf(c);
  const m = size / 2;
  const key = mainKey(c);
  g.clearRect(0, 0, size, size);
  if (!key) {
    // Three different ones share the room.
    ([...c] as Key[]).forEach((k, i) => {
      const [x, y] = [[0.5, 0.25], [0.24, 0.7], [0.76, 0.7]][i];
      g.fillStyle = COLOR[k][0]; g.strokeStyle = ink; g.lineWidth = size * 0.045;
      g.beginPath(); g.arc(x * size, y * size, size * 0.215, 0, TAU); g.fill(); g.stroke();
      glyph(g, k, x * size, y * size, size * 0.27, COLOR[k][2]);
    });
    return;
  }
  const other = [...c].find((k) => k !== key) as Key | undefined;
  if (!other) {
    g.strokeStyle = ink; g.lineWidth = size * 0.06; g.lineCap = 'round';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.beginPath(); g.moveTo(m + Math.cos(a) * size * 0.38, m + Math.sin(a) * size * 0.38); g.lineTo(m + Math.cos(a) * size * 0.46, m + Math.sin(a) * size * 0.46); g.stroke(); }
    glyph(g, key, m, m, size * 0.56, ink);
    return;
  }
  glyph(g, key, size * 0.42, size * 0.44, size * 0.66, ink);
  g.fillStyle = COLOR[other][0]; g.strokeStyle = ink; g.lineWidth = size * 0.045;
  g.beginPath(); g.arc(size * 0.76, size * 0.76, size * 0.2, 0, TAU); g.fill(); g.stroke();
  glyph(g, other, size * 0.76, size * 0.76, size * 0.25, ink);
}

interface Bit { x: number; y: number; vx: number; vy: number; t: number; of: number; size: number; color: string }
interface Ring { x: number; y: number; r: number; t: number; of: number; color: string; fill: boolean }
interface Num { x: number; y: number; t: number; text: string; color: string; size: number }

const MUD = '#b9aee0';
const BELT = '#a9c3cf';
/** Arrows on a belt, moved along by so much. */
function arrows(g: Ctx, r: Belt, by: number, gap: number, size: number): void {
  const flat = r.vx !== 0;
  const way = Math.sign(flat ? r.vx : r.vy);
  const long = flat ? r.w : r.h;
  g.save();
  g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
  g.strokeStyle = '#6f93a3'; g.lineWidth = size * 0.36; g.lineCap = g.lineJoin = 'round';
  for (let at = (((by * way) % gap) + gap) % gap - gap; at < long + gap; at += gap) {
    g.beginPath();
    for (const [i, u] of [-1, 0, 1].entries()) {
      const along = at - (i === 1 ? 0 : way * size * 0.8);
      const off = u * size;
      if (flat) g.lineTo(r.x + along, r.y + r.h / 2 + off); else g.lineTo(r.x + r.w / 2 + off, r.y + along);
    }
    g.stroke();
  }
  g.restore();
}

interface Mood { stun: boolean; busy: boolean; /** Where the player is. */ look: number; cold: boolean }

export class Renderer {
  readonly g: Ctx;
  k = 1;
  w = 0;
  h = 0;
  /** Room that the page's panels take above and below. */
  inset = [0, 0];
  cam = { x: W / 2, y: H / 2 };
  shake = 0;
  private dpr = 1;
  private t = 0;
  private floor: HTMLCanvasElement | null = null;
  private loaded = 0;
  private bits: Bit[] = [];
  private rings: Ring[] = [];
  private nums: Num[] = [];
  private lines: { x: number; y: number; to: [number, number]; t: number; of: number; kind: 'shot' | 'ice'; color: string }[] = [];
  private pose = new Map<number, number>();
  /** Lightning: a crooked line through these places. */
  private bolts: { path: [number, number][]; t: number; of: number; wide: number }[] = [];
  private slam = 0;
  private cold = 0;
  /** A new page has just opened: how much of it is still white. */
  private fresh = 0;

  /** With a floor of its own to draw on it is one of the small pictures in the list of skills. */
  constructor(readonly el: HTMLCanvasElement, private sheet: HTMLImageElement, private shared: HTMLCanvasElement | null = null) { this.g = el.getContext('2d', { alpha: false })!; }

  size(w: number, h: number, top: number, bottom: number): void {
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.w = w;
    this.h = h;
    this.inset = [top, bottom];
    this.el.width = Math.round(w * this.dpr);
    this.el.height = Math.round(h * this.dpr);
    // All of the page where there is room for it, otherwise enough of it and the camera follows.
    const all = Math.min(w / (W + 40), (h - top - bottom) / (H + 50));
    this.k = w < h ? Math.max(all, w / 620) : all > 0.6 ? all : Math.max(all, (h - top - bottom) / 470);
    this.floor = null;
  }
  /** A small picture that shows this much of the floor from side to side. */
  small(w: number, h: number, wide: number): void { this.size(w, h, 0, 0); this.k = w / wide; }
  reset(): void { this.bits = []; this.rings = []; this.nums = []; this.lines = []; this.bolts = []; this.pose.clear(); this.loaded = this.slam = this.shake = this.cold = this.fresh = 0; }

  private spill(x: number, y: number, n: number, colors: string[], force: number, size = 5): void {
    for (let i = 0; i < n && this.bits.length < 420; i++) {
      const a = Math.random() * TAU;
      const v = force * (0.3 + Math.random());
      const of = 0.35 + Math.random() * 0.4;
      this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, t: 0, of, size: size * (0.6 + Math.random() * 0.8), color: colors[i % colors.length] });
    }
  }
  private ring(x: number, y: number, r: number, color: string, of = 0.45, fill = false): void { this.rings.push({ x, y, r, t: 0, of, color, fill }); }
  private say(x: number, y: number, text: string, color: string, size = 15): void { if (this.nums.length < 60) this.nums.push({ x, y, t: 0, text, color, size }); }

  take(sim: Sim, events: GameEvent[]): void {
    for (const e of events) switch (e.t) {
      case 'shot': this.lines.push({ x: e.x, y: e.y, to: e.to, t: 0, of: 0.09, kind: 'shot', color: COLOR[sim.s.people[e.id].key][1] }); break;
      case 'hit': if (e.big || e.n > 14) this.say(e.x, e.y - 14, String(e.n), '#fff', e.big ? 21 : 15); else if (Math.random() < 0.4) this.spill(e.x, e.y + 10, 1, ['#fff'], 60, 4); break;
      case 'pop': this.spill(e.x, e.y - 10, e.kind === 'popup' ? 12 : 24, ['#3f7be0', '#eef2ff', '#13262b', '#ffffff'], 170, 7); break;
      case 'hurt': if (e.n > 5) { this.say(e.x, e.y - 60, `-${e.n}`, '#ff4d5e', e.id === 0 ? 20 : 15); if (e.id === 0) this.shake = Math.max(this.shake, Math.min(12, e.n / 3)); } break;
      case 'heal': this.say(e.x, e.y - 62, `+${e.n}`, '#38d06b', 17); this.spill(e.x, e.y - 20, 6, [COLOR.R[0], '#fff'], 60); break;
      case 'up': case 'freed': this.ring(e.x, e.y - 10, 60, COLOR.R[0]); this.spill(e.x, e.y - 20, 12, [COLOR.R[0], '#fff'], 110); break;
      case 'fall': this.spill(e.x, e.y - 20, 14, ['#fff', '#ff4d5e'], 110); break;
      case 'key': this.ring(e.x, e.y, 32, COLOR[e.key][0], 0.3); break;
      case 'made': this.ring(e.x, e.y - 10, 85, colorsOf(e.combo)[0], 0.55); this.spill(e.x, e.y - 20, 18, [colorsOf(e.combo)[0], '#fff'], 150);
        this.say(e.x, e.y - 82, T.got(T.skills[e.combo][0], e.level), '#fff', e.id === 0 ? 22 : 15); break;
      case 'cast': this.cast(sim, e); break;
      case 'boom': this.ring(e.x, e.y, e.r, COLOR[e.key][0], 0.45, true); this.spill(e.x, e.y, 22, [COLOR[e.key][0], COLOR[e.key][1], '#fff'], 230, 8); break;
      case 'fell': this.shake = 14; this.spill(W / 2, H / 2 - 60, 60, ['#bfe9ff', '#fff', '#6f86ff', '#ffd23f'], 380, 11); break;
      case 'stage': this.fresh = 1; break;
      case 'smash': this.spill(e.at.x + e.at.w / 2, e.at.y, 40, ['#8fabb8', '#4f6a77', '#e4eef2', INK], 260, 11); this.shake = Math.max(this.shake, 10); break;
      case 'zap': this.bolts.push({ path: [[e.x, e.y], e.to], t: 0, of: 0.14, wide: 3 }); break;
      case 'block': this.ring(e.x, e.y - 24, 40, COLOR.W[0], 0.25); if (e.n > 5) this.say(e.x, e.y - 60, T.blocked(e.n), COLOR.W[0], 14); break;
      case 'slam': this.slam = 0.4; this.shake = Math.max(this.shake, 14); break;
      case 'bang': this.shake = Math.max(this.shake, 7); break;
      case 'late': this.slam = 0.6; this.shake = 16; break;
      case 'broke': { const b = sim.bossFoe(); if (b) { this.ring(b.x, b.y, 240, '#fff', 0.6, true); this.spill(b.x, b.y - 30, 50, ['#bfe9ff', '#fff', '#6f86ff'], 330, 9); } this.shake = 12; break; }
      case 'over': if (e.won) { this.loaded = 0.001; this.shake = 14; } break;
    }
  }
  private cast(sim: Sim, e: Extract<GameEvent, { t: 'cast' }>): void {
    const [a, b] = colorsOf(e.combo);
    const [x, y] = e.to;
    this.castNew(sim, e);
    this.pose.set(e.id, 0.32);
    this.ring(e.x, e.y - 10, 44, a, 0.3);
    if (e.id === 0) this.shake = Math.max(this.shake, 4);
    if (e.combo === 'HHH' || e.combo === 'HHF') {
      this.lines.push({ x: e.x, y: e.y - 24, to: [x, y], t: 0, of: 0.16, kind: 'shot', color: a });
      this.ring(x, y, e.r, a, e.combo === 'HHH' ? 0.6 : 0.42, true);
      this.spill(x, y, e.combo === 'HHH' ? 46 : 26, [a, b, '#ffe2b8', ...(e.combo === 'HHF' ? [COLOR.F[0]] : [])], 260, 9);
    } else if (e.combo === 'HFF') this.lines.push({ x: e.x, y: e.y, to: [x, y], t: 0, of: 0.5, kind: 'ice', color: a });
    else if (e.combo === 'FFF') { this.cold = 0.8; this.ring(e.x, e.y, 700, '#e8fbff', 0.6); }
    else if (e.combo === 'FFR' || e.combo === 'HFR' || e.combo === 'FRR') { this.ring(e.x, e.y, e.r, a, 0.55, true); this.spill(e.x, e.y - 10, 22, [a, '#fff'], 240, 6); }
    else if (e.combo === 'RRR') for (const p of sim.up()) this.ring(p.x, p.y - 10, 75, a, 0.6, true);
    else if (e.combo === 'HRR') { this.lines.push({ x: e.x, y: e.y - 24, to: [x, y - 24], t: 0, of: 0.25, kind: 'shot', color: a }); this.ring(x, y - 10, 60, a, 0.5, true); }
  }

  /** What the skills with current or a wall in them look like when they go off. */
  private castNew(sim: Sim, e: Extract<GameEvent, { t: 'cast' }>): void {
    const [a] = colorsOf(e.combo);
    const from: [number, number] = [e.x, e.y - 24];
    const hits = e.hits || [];
    if (e.combo === 'EEE') for (const [i, [x, y]] of hits.entries()) { this.bolts.push({ path: [[x + 40 - i * 9, y - 330], [x, y]], t: -i * 0.05, of: 0.24, wide: 8 }); this.ring(x, y, 46, a, 0.35, true); }
    else if (['HHE', 'HEE', 'FEE'].includes(e.combo)) this.bolts.push({ path: [from, ...hits], t: 0, of: 0.34, wide: 6 });
    else if (e.combo === 'FFE') this.lines.push({ x: e.x, y: e.y - 24, to: e.to, t: 0, of: 0.16, kind: 'shot', color: a });
    else if (e.combo === 'HFE') { this.lines.push({ x: e.x, y: e.y - 24, to: e.to, t: 0, of: 0.14, kind: 'shot', color: '#fff' }); this.ring(...e.to, 80, '#fff', 0.4, true); this.spill(...e.to, 34, [COLOR.H[0], COLOR.E[0], '#fff'], 300, 10); this.shake = Math.max(this.shake, 9); }
    else if (e.combo === 'EWW') { this.lines.push({ x: e.x, y: e.y - 18, to: [e.to[0], e.to[1] - 18], t: 0, of: 0.2, kind: 'shot', color: '#fff' }); this.ring(...e.to, e.r, a, 0.4, true); this.shake = Math.max(this.shake, 6); }
    else if (e.combo === 'WWW') for (const p of sim.up()) this.ring(p.x, p.y - 20, 55, a, 0.5, true);
    else if (['REE', 'RRE', 'RWW'].includes(e.combo)) for (const to of hits) { this.lines.push({ x: e.x, y: e.y - 24, to, t: 0, of: 0.22, kind: 'shot', color: a }); this.ring(to[0], to[1], 48, a, 0.5, true); }
    else if (e.combo === 'HRE' || e.combo === 'REW') { const c = COLOR[e.combo === 'HRE' ? 'E' : 'R'][0]; this.ring(e.x, e.y - 14, 90, c, 0.5, true); this.spill(e.x, e.y - 20, 20, [c, '#fff'], 190, 7); }
    else if (['HFW', 'FRE', 'FRW', 'FEW'].includes(e.combo)) { this.ring(e.x, e.y, e.r, a, 0.5, true); this.spill(e.x, e.y - 10, 26, [...e.combo].map((k) => COLOR[k as Key][0]), 280, 7); }
  }

  /** The page: grey placeholders that turn into a page once the boss is gone. */
  private page(): HTMLCanvasElement {
    if (this.shared) return this.shared;
    return (this.floor ??= Renderer.floorOf(Math.min(2, Math.max(1, this.k * this.dpr))));
  }
  static floorOf(q: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = W * q; c.height = (H + 34) * q;
    const g = c.getContext('2d')!;
    g.scale(q, q);
    g.fillStyle = '#dbe5ea'; rounded(g, 0, 0, W, H + 34, 14); g.fill();
    g.fillStyle = '#9fb6bf'; rounded(g, 0, 0, W, 34, [14, 14, 0, 0]); g.fill();
    for (let i = 0; i < 3; i++) { g.fillStyle = '#7d98a3'; g.beginPath(); g.arc(22 + i * 20, 17, 6, 0, TAU); g.fill(); }
    g.fillStyle = '#c8d7dd'; rounded(g, 96, 7, W - 130, 20, 10); g.fill();
    g.translate(0, 34);
    g.fillStyle = '#cbd8de';
    for (const [x, y, w, h, r] of BLOCKS) { rounded(g, x, y, w, h, r); g.fill(); }
    return c;
  }

  draw(sim: Sim, dt: number, mix: number, focus: { x: number; y: number } | null): void {
    const { g } = this;
    const s = sim.s;
    this.t += dt;
    const at = (o: { x: number; y: number; ox: number; oy: number }): [number, number] => [o.ox + (o.x - o.ox) * mix, o.oy + (o.y - o.oy) * mix];
    const me = s.people[0];
    const [top, bottom] = this.inset;
    const [vw, vh] = [this.w / this.k, (this.h - top - bottom) / this.k];
    let [fx, fy] = focus ? [focus.x, focus.y] : at(me);
    // The camera leans towards the boss, where most of what matters happens.
    const big = sim.bossFoe();
    if (big && !focus) { fx += Math.max(-110, Math.min(110, (big.x - fx) * 0.4)); fy += Math.max(-120, Math.min(120, (big.y - fy) * 0.4)); }
    const aim = (v: number, room: number, all: number, lead: number) => (room >= all + lead ? (all - lead) / 2 : Math.max(room / 2 - lead - 8, Math.min(all - room / 2 + 12, v)));
    const [tx, ty] = [aim(fx, vw, W, 0), aim(fy, vh, H, 40)];
    const f = 1 - Math.exp(-dt * 9);
    this.cam.x += (tx - this.cam.x) * f;
    this.cam.y += (ty - this.cam.y) * f;
    this.shake *= Math.exp(-dt * 9);
    const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const sx = still ? 0 : (Math.random() - 0.5) * this.shake;
    const sy = still ? 0 : (Math.random() - 0.5) * this.shake;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#17424a';
    g.fillRect(0, 0, this.el.width, this.el.height);
    const z = this.k * this.dpr;
    g.setTransform(z, 0, 0, z, (this.w / 2) * this.dpr - (this.cam.x + sx) * z, (top + (this.h - top - bottom) / 2) * this.dpr - (this.cam.y + sy) * z);
    g.fillStyle = '#0e2d33'; rounded(g, -4, -34, W + 8, H + 48, 16); g.fill();
    g.drawImage(this.page(), 0, -34, W, H + 34);
    if (s.phase === 'won') this.loaded = Math.min(1, this.loaded + dt * 0.8);
    g.save();
    g.beginPath(); g.rect(0, 0, W, H); g.clip();
    if (this.loaded) this.bloom();
    else if (!this.shared) {
      // The shine that runs over a page while it loads.
      const x = ((this.t * 260) % (W + 700)) - 350;
      const l = g.createLinearGradient(x - 150, 0, x + 150, 60);
      l.addColorStop(0, '#ffffff00'); l.addColorStop(0.5, '#ffffff55'); l.addColorStop(1, '#ffffff00');
      g.fillStyle = l; g.fillRect(x - 200, 0, 400, H);
    }
    if (this.cold > 0) { this.cold -= dt; g.fillStyle = `rgba(150,230,255,${Math.max(0, this.cold) * 0.5})`; g.fillRect(0, 0, W, H); }
    if (!this.loaded) this.ground(sim);
    this.under(sim);
    g.restore();
    for (const r of this.rings) this.drawRing(r, dt);
    if (this.fresh > 0) { g.fillStyle = `rgba(255,255,255,${Math.min(1, this.fresh * 1.3)})`; g.fillRect(0, 0, W, H); this.fresh = Math.max(0, this.fresh - dt * 1.6); }
    this.rings = this.rings.filter((r) => r.t < r.of);
    for (const c of s.caps) {
      const j = c.t < 0.5 ? Math.sin((c.t / 0.5) * Math.PI) * 34 : Math.sin(this.t * 3 + c.id) * 2.5;
      g.fillStyle = '#13262b33'; g.beginPath(); g.ellipse(c.x, c.y + 13, 15, 5, 0, 0, TAU); g.fill();
      cap(g, c.key, c.x, c.y - 6 - j, 27);
    }
    const all: { y: number; o: Foe | Person | Rect }[] = [...s.walls.map((o) => ({ y: o.y + o.h, o })), ...s.foes.map((o) => ({ y: o.y, o })), ...s.people.map((o) => ({ y: o.y, o }))].sort((a, b) => a.y - b.y);
    for (const { o } of all) 'w' in o ? this.wall(o) : 'kind' in o ? this.foe(sim, o, ...at(o)) : this.person(o, dt, ...at(o));
    for (const z of s.zones) if (z.kind === 'turret') this.turret(z.x, z.y, z.t);
    for (const l of this.lines) this.line(l, dt);
    for (const b of this.bolts) this.bolt(b, dt);
    this.bolts = this.bolts.filter((b) => b.t < b.of);
    this.lines = this.lines.filter((l) => l.t < l.of);
    for (const b of s.shots) {
      g.fillStyle = '#7a0f1e'; g.beginPath(); g.arc(b.x, b.y, 9, 0, TAU); g.fill();
      g.fillStyle = '#ff4d5e'; g.beginPath(); g.arc(b.x, b.y, 7, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x - 2, b.y - 2, 2.5, 0, TAU); g.fill();
    }
    for (const b of this.bits) {
      b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 260 * dt;
      const q = b.size * (1 - b.t / b.of);
      g.fillStyle = b.color; g.fillRect(b.x - q / 2, b.y - q / 2, q, q);
    }
    this.bits = this.bits.filter((b) => b.t < b.of);
    if (!focus) this.previews(sim, me);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const n of this.nums) {
      n.t += dt;
      g.globalAlpha = Math.min(1, (1.1 - n.t) * 3);
      this.text(n.text, n.x, n.y - n.t * 34, n.size, n.color);
    }
    g.globalAlpha = 1;
    this.nums = this.nums.filter((n) => n.t < 1.05);
    if (!focus) this.pointers(sim, vw, vh);
  }
  private text(s: string, x: number, y: number, size: number, color: string): void {
    const { g } = this;
    // Never too small to read, however far away the camera is.
    const px = Math.max(size, 12.5 / this.k);
    g.font = `900 ${px}px ${FONT}`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = px * 0.28; g.strokeStyle = INK; g.strokeText(s, x, y);
    g.fillStyle = color; g.fillText(s, x, y);
  }
  /** What a third key would make, written over each one on the floor. */
  private previews(sim: Sim, me: Person): void {
    if (me.keys.length !== 2 || me.down) return;
    const near = new Set<number>();
    for (const key of KEYS) for (const c of sim.s.caps.filter((o) => o.key === key).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y)).slice(0, 3)) near.add(c.id);
    for (const c of sim.s.caps) {
      if (!near.has(c.id) || c.t < 0.5) continue;
      const id = comboOf([...me.keys, c.key]);
      const own = me.skills.find((k) => k.id === id);
      const out = pushedOut(me, id);
      this.text(T.skills[id][0] + (own ? (own.level >= MAX_LEVEL ? ` ${T.max}` : ` ${T.level(own.level + 1)}`) : ''), c.x, c.y - 38, 15, colorsOf(id)[0]);
      if (out) this.text(T.swaps(T.skills[out.id][0]), c.x, c.y + 26, 12, '#fff');
    }
  }
  /** Marks at the rim for teammates in need, and for the boss, when they are out of sight. */
  private pointers(sim: Sim, vw: number, vh: number): void {
    const { g } = this;
    const boss = sim.bossFoe();
    const lost = sim.s.people.filter((p) => p.id !== 0 && (p.down || p.lock > 0)).map((p) => ({ x: p.x, y: p.y, c: COLOR.R }));
    for (const p of [...lost, ...(boss ? [{ x: boss.x, y: boss.y, c: mixColor }] : [])]) {
      const [dx, dy] = [p.x - this.cam.x, p.y - 20 - this.cam.y];
      const m = Math.max(Math.abs(dx) / (vw / 2 - 30), Math.abs(dy) / (vh / 2 - 30));
      if (m < 1) continue;
      const [x, y] = [this.cam.x + dx / m, this.cam.y + dy / m];
      g.fillStyle = INK; g.beginPath(); g.arc(x, y, 20, 0, TAU); g.fill();
      g.fillStyle = p.c[0]; g.beginPath(); g.arc(x, y, 17, 0, TAU); g.fill();
      g.save(); g.translate(x, y); g.rotate(Math.atan2(dy, dx)); g.fillStyle = p.c[2]; g.beginPath(); g.moveTo(10, 0); g.lineTo(-6, -8); g.lineTo(-6, 8); g.fill(); g.restore();
    }
  }
  private bloom(): void {
    const { g } = this;
    g.save();
    g.beginPath(); g.arc(W / 2, H / 2, this.loaded * 720, 0, TAU); g.clip();
    g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    BLOCKS.forEach(([x, y, w, h, r], n) => { g.fillStyle = ['#ffb98a', '#9fdcf2', '#a5e6b8', '#c9b8f5'][n % 4]; if (h < 24) g.fillStyle = '#5b7681'; rounded(g, x, y, w, h, r); g.fill(); });
    g.restore();
  }
  /** What the map has on its floor. Only what is about to burn is red. */
  private ground(sim: Sim): void {
    const { g } = this;
    const { slow, belts, traps } = levelOf(sim.s.level);
    for (const r of slow) {
      g.fillStyle = MUD; rounded(g, r.x, r.y, r.w, r.h, 26); g.fill();
      g.fillStyle = '#8f7fc9';
      for (let y = 0; y * 34 + 22 < r.h; y++) for (let x = 0; x * 40 + 24 < r.w; x++) {
        const u = 0.5 + 0.5 * Math.sin(this.t * 2.4 - x * 0.9 - y * 0.6);
        g.globalAlpha = 0.35 + 0.65 * u; g.beginPath(); g.arc(r.x + 24 + x * 38, r.y + 22 + y * 34, 5, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    }
    for (const r of belts) {
      g.fillStyle = BELT; g.fillRect(r.x, r.y, r.w, r.h);
      g.strokeStyle = '#7f9fae'; g.lineWidth = 4;
      g.beginPath(); if (r.vx) { g.moveTo(r.x, r.y); g.lineTo(r.x + r.w, r.y); g.moveTo(r.x, r.y + r.h); g.lineTo(r.x + r.w, r.y + r.h); } else { g.moveTo(r.x, r.y); g.lineTo(r.x, r.y + r.h); g.moveTo(r.x + r.w, r.y); g.lineTo(r.x + r.w, r.y + r.h); } g.stroke();
      arrows(g, r, (sim.s.tick / 60) * Math.abs(r.vx || r.vy), 78, 15);
    }
    for (const r of traps) {
      const { warn, on } = trapAt(r, sim.s.tick);
      g.fillStyle = '#b4c5cd'; rounded(g, r.x, r.y, r.w, r.h, 12); g.fill();
      if (warn > 0) {
        // It fills from below, and burns when it is full.
        g.save(); rounded(g, r.x, r.y, r.w, r.h, 12); g.clip();
        g.fillStyle = on ? '#e8283e' : '#ff7583'; const h = r.h * warn; g.fillRect(r.x, r.y + r.h - h, r.w, h); g.restore();
      }
      g.strokeStyle = warn > 0 ? '#d3203a' : '#7d98a3'; g.lineWidth = 4; g.setLineDash(warn > 0 ? [] : [10, 8]); rounded(g, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 11); g.stroke(); g.setLineDash([]);
      const [x, y, q] = [r.x + r.w / 2, r.y + r.h / 2, on ? 27 : 22];
      g.fillStyle = warn > 0 ? '#fff' : '#7d98a3'; g.beginPath(); g.moveTo(x, y - q); g.lineTo(x + q * 1.1, y + q * 0.8); g.lineTo(x - q * 1.1, y + q * 0.8); g.closePath(); g.fill();
      g.fillStyle = warn > 0 ? '#d3203a' : '#dbe5ea'; g.fillRect(x - 2.5, y - q * 0.4, 5, q * 0.65); g.fillRect(x - 2.5, y + q * 0.42, 5, 5);
    }
  }
  /** A picture that never loaded, thick enough to hide behind. */
  private wall(r: Rect): void {
    const { g } = this;
    const up = 24;
    g.fillStyle = '#13262b33'; g.fillRect(r.x + 5, r.y + 8, r.w + 4, r.h + 2);
    g.fillStyle = INK; rounded(g, r.x - 3, r.y - up - 3, r.w + 6, r.h + up + 6, 9); g.fill();
    g.fillStyle = '#4f6a77'; rounded(g, r.x, r.y - up, r.w, r.h + up, 7); g.fill();
    g.fillStyle = this.loaded ? '#9fdcf2' : '#8fabb8'; rounded(g, r.x, r.y - up, r.w, r.h, 7); g.fill();
    // The mark for a picture, as large as there is room for.
    const q = Math.min(r.w, r.h) * 0.32;
    const [x, y] = [r.x + r.w / 2, r.y - up + r.h / 2];
    g.fillStyle = '#e4eef2';
    g.beginPath(); g.moveTo(x - q * 1.3, y + q * 0.8); g.lineTo(x - q * 0.35, y - q * 0.6); g.lineTo(x + q * 0.25, y + q * 0.2); g.lineTo(x + q * 0.6, y - q * 0.2); g.lineTo(x + q * 1.3, y + q * 0.8); g.closePath(); g.fill();
    g.beginPath(); g.arc(x + q * 0.7, y - q * 0.7, q * 0.24, 0, TAU); g.fill();
  }
  /** What lies on the floor: fires, and what is about to hurt. */
  private under(sim: Sim): void {
    const { g } = this;
    const s = sim.s;
    for (const f of s.fires) {
      g.fillStyle = `rgba(255,140,40,${Math.min(0.42, f.t * 0.4)})`; g.beginPath(); g.arc(f.x, f.y, f.r, 0, TAU); g.fill();
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4; const r = f.r * (0.25 + ((i * 37) % 60) / 90);
        glyph(g, 'H', f.x + Math.cos(a) * r, f.y + Math.sin(a) * r, 17 + Math.sin(this.t * 9 + i) * 4, i % 2 ? '#ff9a3d' : '#ffd9a0');
      }
    }
    for (const z of s.zones) {
      if (z.kind === 'turret') continue;
      if (z.kind === 'mine') {
        const on = Math.floor(this.t * 3) % 2;
        g.fillStyle = INK; g.beginPath(); g.ellipse(z.x, z.y, 16, 11, 0, 0, TAU); g.fill();
        g.fillStyle = '#5c7480'; g.beginPath(); g.ellipse(z.x, z.y - 3, 13, 8, 0, 0, TAU); g.fill();
        g.fillStyle = on ? COLOR.H[0] : '#fff'; g.beginPath(); g.arc(z.x, z.y - 6, 4, 0, TAU); g.fill();
        continue;
      }
      const c = COLOR[z.kind === 'net' ? 'E' : z.kind === 'ice' ? 'F' : 'R'];
      g.globalAlpha = Math.min(1, z.t);
      g.fillStyle = c[0] + (z.kind === 'net' ? '30' : '66'); g.strokeStyle = c[1]; g.lineWidth = 4;
      g.beginPath(); g.arc(z.x, z.y, z.r, 0, TAU); g.fill(); g.stroke();
      const key = z.kind === 'net' ? 'E' : z.kind === 'ice' ? 'F' : 'R';
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + (z.kind === 'net' ? this.t * 1.4 : 0); glyph(g, key, z.x + Math.cos(a) * z.r * 0.76, z.y + Math.sin(a) * z.r * 0.76, 19, c[1]); }
      g.globalAlpha = 1;
    }
    for (const p of s.people) {
      if (p.aura > 0) { g.strokeStyle = COLOR.H[0]; g.fillStyle = '#ff9a3d33'; g.lineWidth = 5; g.beginPath(); g.arc(p.x, p.y - 8, SKILLS.HHR.r + Math.sin(this.t * 10) * 3, 0, TAU); g.fill(); g.stroke(); }
      if (p.down) this.dial(p.x, p.y, NEAR, p.raise / RAISE, COLOR.R[0]);
      if (p.lock > 0) this.dial(p.x, p.y, NEAR, p.pick / UNLOCK, '#c9b8ff');
    }
    for (const b of s.bars) {
      const u = Math.max(0, b.t / b.of);
      const h = BOSS.bars.half;
      const [x, y, w, d] = b.flat ? [0, b.y - h, W, h * 2] : [b.x - h, 0, h * 2, H];
      g.fillStyle = `rgba(232,40,62,${0.14 + 0.2 * u})`; g.fillRect(x, y, w, d);
      // It fills like a progress bar, and hits when it is full.
      g.fillStyle = 'rgba(232,40,62,.45)'; b.flat ? g.fillRect(x, y, w * u, d) : g.fillRect(x, y + d * (1 - u), w, d * u);
      g.strokeStyle = '#d3203a'; g.lineWidth = 3; g.strokeRect(x, y, w, d);
    }
    const boss = sim.bossFoe();
    const b = s.boss;
    if (b?.tiles) {
      const u = Math.min(1, b.tiles.t / BOSS.tiles.t);
      const { w, h } = BOSS.tiles;
      for (let y = 0; y * h < H; y++) for (let x = 0; x * w < W; x++) if (((x + y) & 1) === b.tiles.odd) {
        g.fillStyle = `rgba(232,40,62,${0.16 + 0.12 * u})`; g.fillRect(x * w, y * h, w, h);
        const [dx, dy] = [(w / 2) * u, (h / 2) * u];
        g.fillStyle = 'rgba(232,40,62,.36)'; g.fillRect((x + 0.5) * w - dx, (y + 0.5) * h - dy, dx * 2, dy * 2);
        g.strokeStyle = '#d3203a'; g.lineWidth = 3; g.strokeRect(x * w + 2, y * h + 2, w - 4, h - 4);
      }
    }
    for (const m of b?.marks || []) this.fuse(m.x, m.y, m.r, m.t / m.of);
    if (boss && b && b.pull > 0) {
      this.fuse(boss.x, boss.y, BOSS.pull.r, b.pull / BOSS.pull.t);
      // Rings that run inwards, for as far as it draws.
      g.strokeStyle = '#13262b66'; g.lineWidth = 5;
      for (let i = 0; i < 4; i++) { const u = 1 - ((this.t * 0.8 + i / 4) % 1); g.globalAlpha = 1 - u; g.beginPath(); g.arc(boss.x, boss.y, 60 + u * 420, 0, TAU); g.stroke(); }
      g.globalAlpha = 1;
    }
    if (boss && b?.rush && b.rush.t < BOSS.rush.t) {
      const { half, far, t } = BOSS.rush;
      const u = b.rush.t / t;
      g.save(); g.translate(b.rush.x, b.rush.y); g.rotate(b.rush.a);
      g.fillStyle = 'rgba(232,40,62,.24)'; g.fillRect(0, -half, far + 50, half * 2);
      g.fillStyle = 'rgba(232,40,62,.4)'; g.fillRect(0, -half, (far + 50) * u, half * 2);
      g.strokeStyle = '#d3203a'; g.lineWidth = 4; g.strokeRect(0, -half, far + 50, half * 2);
      g.strokeStyle = '#fff'; g.lineWidth = 7; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { const at = 130 + i * 120; g.beginPath(); g.moveTo(at - 16, -20); g.lineTo(at, 0); g.lineTo(at - 16, 20); g.stroke(); }
      g.restore();
    }
    const spin = s.boss?.spin;
    if (boss && spin) {
      const a = gapAt(spin);
      const half = BOSS.spin.half;
      const u = spin.t / spin.of;
      g.beginPath(); g.rect(0, 0, W, H); g.moveTo(boss.x, boss.y); g.arc(boss.x, boss.y, 1500, a - half, a + half); g.closePath();
      g.fillStyle = `rgba(232,40,62,${0.2 + 0.32 * u})`; g.fill('evenodd');
      g.beginPath(); g.moveTo(boss.x + Math.cos(a - half) * 1500, boss.y + Math.sin(a - half) * 1500); g.lineTo(boss.x, boss.y); g.lineTo(boss.x + Math.cos(a + half) * 1500, boss.y + Math.sin(a + half) * 1500);
      g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke();
    }
    if (this.slam > 0) { g.fillStyle = `rgba(232,40,62,${this.slam})`; g.fillRect(0, 0, W, H); this.slam = Math.max(0, this.slam - 0.022); }
  }
  /** A round mark that fills from the middle, and goes off when it is full. */
  private fuse(x: number, y: number, r: number, u: number): void {
    const { g } = this;
    g.fillStyle = `rgba(232,40,62,${0.16 + 0.1 * u})`; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.fillStyle = 'rgba(232,40,62,.36)'; g.beginPath(); g.arc(x, y, r * Math.min(1, u), 0, TAU); g.fill();
    g.strokeStyle = '#d3203a'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
  }
  private dial(x: number, y: number, r: number, share: number, color: string): void {
    const { g } = this;
    g.lineWidth = 6; g.strokeStyle = '#13262b55'; g.beginPath(); g.arc(x, y - 8, r, 0, TAU); g.stroke();
    g.strokeStyle = color; g.beginPath(); g.arc(x, y - 8, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, share)); g.stroke();
    if (!share) { g.setLineDash([10, 10]); g.lineDashOffset = -this.t * 20; g.beginPath(); g.arc(x, y - 8, r, 0, TAU); g.stroke(); g.setLineDash([]); }
  }
  private drawRing(r: Ring, dt: number): void {
    const { g } = this;
    r.t += dt;
    const u = Math.min(1, r.t / r.of);
    const e = 1 - (1 - u) ** 3;
    g.globalAlpha = 1 - u;
    g.beginPath(); g.arc(r.x, r.y, Math.max(1, r.r * e), 0, TAU);
    if (r.fill) { g.fillStyle = r.color; g.globalAlpha = (1 - u) * 0.5; g.fill(); g.globalAlpha = 1 - u; }
    g.strokeStyle = r.color; g.lineWidth = 9 * (1 - u) + 2; g.stroke();
    g.globalAlpha = 1;
  }
  private line(l: Renderer['lines'][number], dt: number): void {
    const { g } = this;
    l.t += dt;
    const u = Math.min(1, l.t / l.of);
    if (l.kind === 'shot') {
      const [x, y] = [l.x + (l.to[0] - l.x) * u, l.y + (l.to[1] - l.y) * u];
      g.strokeStyle = l.color; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath(); g.moveTo(l.x + (l.to[0] - l.x) * Math.max(0, u - 0.35), l.y + (l.to[1] - l.y) * Math.max(0, u - 0.35)); g.lineTo(x, y); g.stroke();
      return;
    }
    const n = 11;
    g.globalAlpha = Math.min(1, (1 - u) * 2.5);
    for (let i = 1; i <= n; i++) {
      const at = i / n;
      if (at > u * 3.5) break;
      const [x, y] = [l.x + (l.to[0] - l.x) * at, l.y + (l.to[1] - l.y) * at];
      const h = 38 + (i % 3) * 12;
      g.fillStyle = COLOR.F[1]; g.beginPath(); g.moveTo(x - 17, y + 8); g.lineTo(x + (i % 2 ? 6 : -6), y - h); g.lineTo(x + 17, y + 8); g.fill();
      g.fillStyle = '#d6f6ff'; g.beginPath(); g.moveTo(x - 8, y + 6); g.lineTo(x + (i % 2 ? 6 : -6), y - h); g.lineTo(x + 5, y + 8); g.fill();
    }
    g.globalAlpha = 1;
  }

  private bolt(b: Renderer['bolts'][number], dt: number): void {
    const { g } = this;
    b.t += dt;
    if (b.t < 0) return;
    g.globalAlpha = Math.max(0, 1 - b.t / b.of);
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath();
    b.path.forEach(([x, y], i) => {
      if (!i) { g.moveTo(x, y); return; }
      const [px, py] = b.path[i - 1];
      const n = Math.max(2, Math.round(Math.hypot(x - px, y - py) / 34));
      for (let j = 1; j < n; j++) g.lineTo(px + ((x - px) * j) / n + (Math.random() - 0.5) * 24, py + ((y - py) * j) / n + (Math.random() - 0.5) * 24);
      g.lineTo(x, y);
    });
    g.strokeStyle = COLOR.E[1]; g.lineWidth = b.wide + 5; g.stroke();
    g.strokeStyle = '#fff3b0'; g.lineWidth = b.wide; g.stroke();
    g.globalAlpha = 1;
  }
  /** A small puzzle piece with an eye and a barrel. */
  private turret(x: number, y: number, t: number): void {
    const { g } = this;
    g.globalAlpha = t < 1.5 && Math.floor(this.t * 8) % 2 ? 0.45 : 1;
    g.fillStyle = '#13262b40'; g.beginPath(); g.ellipse(x, y, 18, 6, 0, 0, TAU); g.fill();
    g.fillStyle = INK; rounded(g, x - 17, y - 33, 34, 34, 6); g.fill(); g.beginPath(); g.arc(x, y - 35, 9, 0, TAU); g.arc(x + 18, y - 16, 9, 0, TAU); g.fill();
    g.fillStyle = mixColor[0]; rounded(g, x - 14, y - 30, 28, 28, 4); g.fill(); g.beginPath(); g.arc(x, y - 34, 6, 0, TAU); g.arc(x + 17, y - 16, 6, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y - 17, 8, 0, TAU); g.fill();
    g.fillStyle = INK; g.beginPath(); g.arc(x + Math.sin(this.t * 2) * 3, y - 17, 4, 0, TAU); g.fill();
    g.globalAlpha = 1;
  }

  /** One picture of a hero, its feet at x, y. */
  face(g: Ctx, hero: Person['hero'], x: number, y: number, scale: number, col = 0): void {
    g.imageSmoothingEnabled = false;
    g.drawImage(this.sheet, col * FRAME.w, CAST.indexOf(hero) * FRAME.h, FRAME.w, FRAME.h, x - FRAME.ax * scale, y - FRAME.ay * scale, FRAME.w * scale, FRAME.h * scale);
    g.imageSmoothingEnabled = true;
  }
  private person(p: Person, dt: number, x: number, y: number): void {
    const { g } = this;
    const mine = p.id === 0;
    g.fillStyle = '#13262b40'; g.beginPath(); g.ellipse(x, y, 19, 7, 0, 0, TAU); g.fill();
    if (mine) { g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.ellipse(x, y, 26, 11, 0, 0, TAU); g.stroke(); }
    if (p.save > 0) { g.strokeStyle = COLOR.R[0]; g.lineWidth = 3; g.setLineDash([6, 5]); g.beginPath(); g.ellipse(x, y - 24, 30, 38, 0, 0, TAU); g.stroke(); g.setLineDash([]); }
    const pose = this.pose.get(p.id) || 0;
    if (pose > 0) this.pose.set(p.id, pose - dt);
    const row = p.face === 'up' ? 8 : p.face === 'down' ? 0 : 4;
    const col = row + (pose > 0 ? 3 : p.walk > 0 ? [1, 0, 2, 0][Math.floor(p.walk * 8) % 4] : 0);
    g.save();
    g.translate(x, y);
    if (p.down) { g.rotate(Math.PI / 2); g.translate(14, 18); g.globalAlpha = 0.6; }
    else if (p.face === 'left') g.scale(-1, 1);
    if (p.hurt > 0 && Math.floor(this.t * 14) % 2) g.globalAlpha = 0.5;
    this.face(g, p.hero, 0, 0, 1, p.down ? 0 : col);
    g.restore();
    if (p.shield > 0) {
      g.fillStyle = '#d6deea55'; g.strokeStyle = p.thorns > 0 ? COLOR.H[0] : p.burst > 0 ? COLOR.F[1] : '#fff'; g.lineWidth = 2 + Math.min(4, p.shield / 12);
      g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + Math.PI / 6; g.lineTo(x + Math.cos(a) * 36, y - 24 + Math.sin(a) * 41); } g.closePath(); g.fill(); g.stroke();
    }
    if (p.safe > 0) { g.fillStyle = '#ffffff66'; g.strokeStyle = '#8a6ad0'; g.lineWidth = 3; g.setLineDash([4, 6]); g.beginPath(); g.ellipse(x, y - 24, 31, 40, 0, 0, TAU); g.fill(); g.stroke(); g.setLineDash([]); }
    if (p.link > 0 || p.over > 0) {
      const key: Key = p.link > 0 ? 'R' : 'E';
      for (let i = 0; i < 4; i++) { const a = this.t * 3.5 + (i / 4) * TAU; glyph(g, key, x + Math.cos(a) * 34, y - 14 + Math.sin(a) * 13, 14, COLOR[key][1]); }
    }
    if (p.taunt > 0) glyph(g, 'W', x + 24, y - 58, 18, '#5f6f88');
    if ((p.link > 0 || p.over > 0) && Math.random() < 0.35) this.spill(x, y - 10, 1, [p.link > 0 ? COLOR.R[0] : COLOR.E[0]], 70, 6);
    if (p.haste > 0 && Math.random() < 0.3) this.spill(x, y - 10, 1, [COLOR.R[0]], 50, 5);
    if (p.lock > 0) {
      g.fillStyle = '#6f56c833'; g.strokeStyle = '#6f56c8'; g.lineWidth = 4; rounded(g, x - 27, y - 62, 54, 68, 8); g.fill(); g.stroke();
      g.fillStyle = '#6f56c8'; rounded(g, x - 11, y - 34, 22, 18, 4); g.fill(); g.beginPath(); g.arc(x, y - 35, 7, Math.PI, TAU); g.stroke();
    }
    if (!p.down) {
      g.fillStyle = INK; rounded(g, x - 23, y + 9, 46, 8, 4); g.fill();
      g.fillStyle = p.hp < 30 ? '#ff4d5e' : p.hp < 60 ? '#ff9a3d' : '#3ccf6d'; rounded(g, x - 21, y + 11, Math.max(3, (42 * p.hp) / 100), 4, 2); g.fill();
    }
    p.keys.forEach((key, i) => cap(g, key, x + (i - (p.keys.length - 1) / 2) * 22, y - 78, mine ? 18 : 13));
  }
  private foe(sim: Sim, f: Foe, x: number, y: number): void {
    if (f.kind === 'boss') return this.boss(sim, f, x, y);
    const { g } = this;
    const pic = foePic(f.kind, f.freeze > 0 ? 0 : 1 + (Math.floor(f.walk * 7) % 2), f.kind === 'banner' ? '广告' : '');
    const s = f.kind === 'banner' ? 0.95 : 1.2;
    g.fillStyle = '#13262b33'; g.beginPath(); g.ellipse(x, y, f.r * 1.1, 7, 0, 0, TAU); g.fill();
    g.drawImage(pic.img, x - (pic.w * s) / 2, y - pic.h * s, pic.w * s, pic.h * s);
    if (f.freeze > 0 || f.chill > 0) {
      g.fillStyle = f.freeze > 0 ? '#8fe6ffaa' : '#8fe6ff55'; rounded(g, x - (pic.w * s) / 2 - 3, y - pic.h * s - 3, pic.w * s + 6, pic.h * s + 6, 6); g.fill();
      if (f.freeze > 0) { g.strokeStyle = '#fff'; g.lineWidth = 2.500; g.stroke(); }
    }
    if (f.weak > 0) this.crack(x, y - (pic.h * s) / 2, 15);
    if (f.hp < f.max) { g.fillStyle = INK; g.fillRect(x - 18, y - pic.h * s - 10, 36, 6); g.fillStyle = '#fff'; g.fillRect(x - 17, y - pic.h * s - 9, (34 * Math.max(0, f.hp)) / f.max, 4); }
  }
  /** The mark on those who take more from every blow. */
  private crack(x: number, y: number, r: number): void {
    const { g } = this;
    g.strokeStyle = COLOR.F[2]; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.4; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 0.5 + 3, y + Math.sin(a) * r * 0.5 - 2); g.lineTo(x + Math.cos(a + 0.25) * r, y + Math.sin(a + 0.25) * r); }
    g.stroke();
  }
  /** A window with a wheel that never stops, and what little face there is room for inside it. */
  /** A window with a bar on top, which is what most of them are. */
  private pane(w: number, h: number, bar: string, title: string, body = '#f3f6ff'): void {
    const { g } = this;
    g.fillStyle = INK; rounded(g, -w / 2 - 4, -h / 2 - 7, w + 8, h + 8, 12); g.fill();
    g.fillStyle = body; rounded(g, -w / 2, -h / 2 - 3, w, h, 9); g.fill();
    g.fillStyle = bar; rounded(g, -w / 2, -h / 2 - 3, w, 26, [9, 9, 0, 0]); g.fill();
    g.fillStyle = '#fff'; g.font = `900 14px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(title, -w / 2 + 9, -h / 2 + 11);
  }
  /** Eyes that follow the player, brows and a mouth. */
  private mood(x: number, y: number, m: Mood, ink = INK, white = '#fff', gap = 13): void {
    const { g } = this;
    g.save();
    g.translate(x, y);
    g.fillStyle = g.strokeStyle = ink; g.lineWidth = 4; g.lineCap = 'round';
    if (m.stun) for (const e of [-gap, gap]) { g.beginPath(); g.moveTo(e - 5, -6); g.lineTo(e + 5, 4); g.moveTo(e + 5, -6); g.lineTo(e - 5, 4); g.stroke(); }
    else {
      for (const e of [-gap, gap]) { g.fillStyle = ink; g.beginPath(); g.ellipse(e, -1, 8, 10, 0, 0, TAU); g.fill(); g.fillStyle = white; g.beginPath(); g.arc(e + Math.cos(m.look) * 3, -2 + Math.sin(m.look) * 4, 3.4, 0, TAU); g.fill(); }
      g.beginPath(); g.moveTo(-gap - 11, -15); g.lineTo(-gap + 7, -10); g.moveTo(gap + 11, -15); g.lineTo(gap - 7, -10); g.stroke();
    }
    g.fillStyle = ink;
    g.beginPath();
    if (m.stun) g.arc(0, 21, 5, 0, TAU); else if (m.busy) g.ellipse(0, 19, 11, 7, 0, 0, TAU); else { g.moveTo(-9, 19); g.lineTo(9, 19); }
    m.busy || m.stun ? g.fill() : g.stroke();
    g.restore();
  }
  /** 1: it never gets there. */
  private loading(b: Boss, m: Mood): void {
    const { g } = this;
    this.pane(158, 142, m.cold ? '#3fa9cf' : '#5b54d6', T.bosses[0].tag);
    for (let i = 0; i < 3; i++) { g.fillStyle = '#ffffff99'; g.beginPath(); g.arc(68 - i * 14, -61, 4, 0, TAU); g.fill(); }
    const turn = m.stun ? 0 : this.t * (m.busy ? 9 : 3.4);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + Math.floor(turn * 2) * (TAU / 12);
      g.fillStyle = m.stun ? '#b9c3cf' : `rgba(72,62,200,${0.15 + (i / 12) * 0.85})`;
      g.beginPath(); g.arc(Math.cos(a) * 43, 4 + Math.sin(a) * 43, 7.5, 0, TAU); g.fill();
    }
    this.mood(0, 0, m);
    g.fillStyle = '#ccd6ea'; rounded(g, -68, 54, 136, 8, 4); g.fill();
    g.fillStyle = '#5b54d6'; rounded(g, -68, 54, b.stuck > 0 || b.was ? 133 : 136 * Math.min(0.97, 0.3 + b.age / 80), 8, 4); g.fill();
  }
  /** 2: a window whose cross keeps out of the way, with more of the same behind it. */
  private closing(_: Boss, m: Mood): void {
    const { g } = this;
    for (const [i, c] of (['#6fa3ff', '#4d86f0'] as const).entries()) { g.save(); g.translate(26 - i * 13, -26 + i * 13); this.pane(150, 128, c, ''); g.restore(); }
    this.pane(158, 138, m.cold ? '#3fa9cf' : '#2f66cf', T.bosses[1].tag);
    this.mood(-8, 4, m);
    for (const [i, w] of [120, 84].entries()) { g.fillStyle = '#ccd6ea'; rounded(g, -66, 40 + i * 12, w, 7, 3); g.fill(); }
    // The cross on its little legs, running round the rim.
    const u = m.stun ? 0.1 : (this.t * 0.35) % 1;
    const [cx, cy] = u < 0.5 ? [84, -66 + u * 2 * 120] : [84, 54 - (u - 0.5) * 2 * 120];
    const step = m.stun ? 0 : Math.sin(this.t * 22) * 5;
    g.strokeStyle = INK; g.lineWidth = 4; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - 6, cy + 16); g.lineTo(cx - 6 - step, cy + 27); g.moveTo(cx + 6, cy + 16); g.lineTo(cx + 6 + step, cy + 27); g.stroke();
    g.fillStyle = INK; g.beginPath(); g.arc(cx, cy, 20, 0, TAU); g.fill();
    g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(cx, cy, 16, 0, TAU); g.fill();
    g.lineWidth = 5; g.beginPath(); g.moveTo(cx - 6, cy - 6); g.lineTo(cx + 6, cy + 6); g.moveTo(cx + 6, cy - 6); g.lineTo(cx - 6, cy + 6); g.stroke();
  }
  /** 3: pick every square with a face in it. */
  private puzzle(b: Boss, m: Mood): void {
    const { g } = this;
    this.pane(158, 152, m.cold ? '#3fa9cf' : '#12877c', T.bosses[2].tag);
    const look = ['#9fd8c9', '#7cc4e8', '#f2cf7a', '#b9aee0'];
    for (let i = 0; i < 9; i++) {
      const [x, y] = [-69 + (i % 3) * 47, -47 + Math.floor(i / 3) * 33];
      g.fillStyle = b.tiles && i % 2 === b.tiles.odd ? '#13262b' : look[(i * 5 + (m.busy ? Math.floor(this.t * 6) : 0)) % 4]; g.fillRect(x, y, 44, 30);
    }
    g.fillStyle = '#ffffffcc'; g.beginPath(); g.arc(0, 3, 36, 0, TAU); g.fill();
    this.mood(0, 0, m);
    g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 3; rounded(g, -68, 54, 15, 15, 3); g.fill(); g.stroke();
    g.fillStyle = '#ccd6ea'; rounded(g, -46, 57, 112, 9, 4); g.fill();
    if (m.stun) { g.strokeStyle = '#12877c'; g.lineWidth = 4; g.beginPath(); g.moveTo(-65, 61); g.lineTo(-61, 66); g.lineTo(-53, 54); g.stroke(); }
  }
  /** 4: a bin that wants everything. */
  private bin(b: Boss, m: Mood): void {
    const { g } = this;
    const open = b.pull > 0 ? 1 : m.busy ? 0.4 : 0.08 + 0.05 * Math.sin(this.t * 3);
    const body = m.cold ? '#7cc4e0' : '#7f98a6';
    if (b.pull > 0) for (let i = 0; i < 7; i++) {
      const u = (this.t * 1.6 + i / 7) % 1;
      g.fillStyle = i % 2 ? '#eef2ff' : '#6fa3ff'; g.save(); g.translate(Math.sin(i * 2.1) * 60 * (1 - u), -60 - 90 * (1 - u)); g.rotate(this.t * 5 + i); g.fillRect(-7, -9, 14, 18); g.restore();
    }
    g.fillStyle = INK; g.beginPath(); g.moveTo(-74, -48); g.lineTo(74, -48); g.lineTo(60, 73); g.lineTo(-60, 73); g.closePath(); g.fill();
    g.fillStyle = body; g.beginPath(); g.moveTo(-69, -44); g.lineTo(69, -44); g.lineTo(56, 69); g.lineTo(-56, 69); g.closePath(); g.fill();
    g.strokeStyle = '#5f7885'; g.lineWidth = 6; g.lineCap = 'round';
    for (const u of [-0.72, 0.72]) { g.beginPath(); g.moveTo(u * 66, -30); g.lineTo(u * 58, 56); g.stroke(); }
    g.beginPath(); g.moveTo(-18, 50); g.lineTo(-16, 58); g.moveTo(0, 50); g.lineTo(0, 58); g.moveTo(18, 50); g.lineTo(16, 58); g.stroke();
    g.save(); g.translate(-76, -50); g.rotate(-open * 0.75);
    g.fillStyle = INK; rounded(g, -4, -20, 160, 24, 8); g.fill(); rounded(g, 56, -32, 40, 16, 6); g.fill();
    g.fillStyle = '#a5bac5'; rounded(g, 0, -16, 152, 16, 5); g.fill(); g.restore();
    this.mood(0, 2, m, INK, '#fff', 17);
  }
  /** 5: a server that has been hot for far too long. */
  private server(_: Boss, m: Mood): void {
    const { g } = this;
    g.fillStyle = INK; rounded(g, -66, -92, 132, 166, 12); g.fill();
    for (let i = 0; i < 3; i++) {
      const y = -87 + i * 53;
      g.fillStyle = m.cold ? '#4c8ea6' : '#3d4f63'; rounded(g, -61, y, 122, 49, 7); g.fill();
      for (let n = 0; n < 4; n++) { g.fillStyle = m.stun ? '#24323f' : Math.floor(this.t * 7 + n * 3 + i * 5) % 3 ? '#6be38f' : '#ffd23f'; g.fillRect(-52 + n * 11, y + 36, 7, 6); }
      if (i !== 1) for (let n = 0; n < 5; n++) { g.fillStyle = '#24323f'; g.fillRect(6 + n * 10, y + 10, 5, 28); }
    }
    g.fillStyle = '#eef5f7'; rounded(g, -44, -36, 88, 56, 12); g.fill();
    this.mood(0, -10, m);
    if (!m.stun) for (let i = 0; i < 6; i++) { const u = (this.t * 0.7 + i / 6) % 1; g.globalAlpha = (1 - u) * 0.8; glyph(g, 'H', -44 + i * 18, -96 - u * 34, 16 + u * 10, i % 2 ? '#ff9a3d' : '#ffd9a0'); }
    g.globalAlpha = 1;
  }
  /** 6: the end of everything. */
  private crash(b: Boss, m: Mood): void {
    const { g } = this;
    g.fillStyle = INK; rounded(g, -12, 60, 24, 16, 3); g.fill(); rounded(g, -44, 70, 88, 10, 5); g.fill();
    g.fillStyle = INK; rounded(g, -100, -88, 200, 152, 12); g.fill();
    const slip = m.stun || Math.random() > 0.06 ? 0 : 5;
    g.fillStyle = m.cold ? '#49b4dc' : b.was ? '#1b3fae' : '#2456d8'; rounded(g, -92, -80, 184, 136, 6); g.fill();
    g.save(); g.translate(slip, 0);
    this.mood(-34, -30, m, '#fff', '#2456d8', 15);
    for (const [i, w] of [54, 40, 48].entries()) { g.fillStyle = '#ffffffb0'; rounded(g, 26, -52 + i * 15, w, 7, 3); g.fill(); }
    g.fillStyle = '#ffffffd0'; for (const [i, w] of [150, 128, 90].entries()) { rounded(g, -76, 14 + i * 13, w, 6, 3); g.fill(); }
    g.restore();
    g.strokeStyle = '#ffffff70'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(92, -80); g.lineTo(64, -58); g.lineTo(74, -40); g.lineTo(50, -20); g.moveTo(64, -58); g.lineTo(46, -66); g.stroke();
  }
  private boss(sim: Sim, f: Foe, x: number, y: number): void {
    const { g } = this;
    const b = sim.s.boss!;
    const stun = b.stun > 0;
    const busy = !!(b.spin || b.rush || b.pull > 0 || b.spiral > 0 || b.stuck > 0);
    const bob = stun ? 0 : Math.sin(this.t * 2.4) * 4;
    g.fillStyle = '#13262b44'; g.beginPath(); g.ellipse(x, y + 58, 80, 15, 0, 0, TAU); g.fill();
    g.save();
    g.translate(x + (b.rush && b.rush.t < BOSS.rush.t ? Math.sin(this.t * 60) * 3 : 0), y - 14 + bob);
    if (stun) g.rotate(Math.sin(this.t * 20) * 0.03 + 0.09);
    const p = sim.s.people[0];
    const look = Math.atan2(p.y - y, p.x - x);
    const cold = f.chill > 0;
    [this.loading, this.closing, this.puzzle, this.bin, this.server, this.crash][b.kind].call(this, b, { stun, busy, look, cold });
    if (f.weak > 0) this.crack(48, 30, 24);
    g.restore();
    if (b.stuck > 0) {
      const u = b.shield / (BOSS.stuck.shield * f.max);
      g.fillStyle = `rgba(150,190,255,${0.18 + 0.2 * u})`; g.strokeStyle = '#4b6bff'; g.lineWidth = 4 + 6 * Math.min(1, u);
      g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + this.t * 0.4; g.lineTo(x + Math.cos(a) * 118, y - 10 + Math.sin(a) * 118); } g.closePath(); g.fill(); g.stroke();
      this.text(String(Math.ceil(b.stuck)), x, y - 122, 34, '#fff');
    }
  }
}

/** What stands on the page: x, y, width, height, corner. */
const BLOCKS: [number, number, number, number, number][] = [
  [50, 40, 170, 34, 8], [700, 44, 90, 26, 13], [810, 44, 90, 26, 13], [920, 44, 130, 26, 13],
  [50, 110, 640, 250, 14], [720, 110, 330, 120, 14], [720, 250, 330, 110, 14],
  [50, 395, 230, 170, 12], [306, 395, 230, 170, 12], [562, 395, 230, 170, 12], [818, 395, 232, 170, 12],
  [50, 582, 190, 16, 8], [306, 582, 170, 16, 8], [562, 582, 200, 16, 8], [818, 582, 150, 16, 8],
  [50, 612, 120, 14, 7], [306, 612, 140, 14, 7], [562, 612, 110, 14, 7], [818, 612, 130, 14, 7],
  [50, 660, 1000, 60, 12],
];
