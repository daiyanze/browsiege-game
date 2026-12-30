// What stands and moves around the cards: the cloth and the wooden frame, the animals at the table with their hands, and the cookies.
// Where things are is up to the page: every place is read from an element, so CSS alone decides about phones. The figures are drawn
// on a canvas under the cards, the hands on another one over them.
import { Rng } from '../engine';
import FACES from 'virtual:faces';
import type { HeroId } from '../content/cast';
import { HAND, armOf, handOf } from './hands';

export const CLOTHS = { green: '#1f7d4f', blue: '#2b56c4', red: '#9a2036', violet: '#5a3b9c', grey: '#4a505c', sand: '#b38a56' } as const;
export type Cloth = keyof typeof CLOTHS;
/** The wood itself, its dark grain, and its light one. */
export const WOODS = { maple: ['#d9aa6c', '#a8763d', '#f3d3a0'], oak: ['#b17a3f', '#7a4c20', '#d9a566'], cherry: ['#93452a', '#5c2413', '#c2704b'], walnut: ['#6b4126', '#3c2110', '#96653f'], ebony: ['#38302e', '#191413', '#5f534e'] } as const;
export type Wood = keyof typeof WOODS;
export interface Style { cloth: Cloth; wood: Wood; tilt: boolean }
/** Seconds between two cards of the board, as in the page. */
export const DEAL = 0.16;
/** What one seat shows. Nothing here says which cards it has. */
export interface Seat { hero: HeroId; here: boolean; cards: boolean; open: boolean; bet: number; now: boolean; won: number }
export type Move = 'bet' | 'all' | 'check' | 'fold' | 'show' | 'rake' | 'turn' | 'peek';
/** Seconds that each takes. */
const TIME: Record<Move, number> = { bet: 0.55, all: 0.7, check: 0.5, fold: 0.45, show: 0.5, rake: 1, turn: 0.75, peek: 0.9 };
interface P { x: number; y: number }
interface Box extends P { w: number; h: number }
interface Going { move: Move; t: number; from: number; to: number; at: P[] }
interface Slide { from: P; to: P; t: number; time: number; n: number; seat: number }
const INK = '#1b1626';
/** How far a hand goes from where it rests, in dots of the animal. */
const REACH = 17;
/** The width of a chair, in dots too. */
const CHAIR = 44;
/** Where signs and letters are, calm and in action: x, y, width and height. They stay readable when the rest is turned over. */
const LETTERS: Partial<Record<HeroId, number[][]>> = {
  badger: [[5, 30, 13, 5], [44, 39, 13, 8]], opossum: [[34, 24, 14, 5], [34, 21, 14, 5]], duck: [[9, 21, 14, 6], [10, 17, 16, 7]],
  llama: [[12, 24, 10, 6], [12, 20, 10, 6]], snail: [[13, 34, 21, 21], [13, 34, 21, 21]],
};
/** Which way a seat looks along the table: 1 is right, -1 is left, and 0 is towards or away from us. */
const facing = (p: number) => (p === 1 || p === 2 ? 1 : p > 3 ? -1 : 0);
const mix = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
/** The same as `dim` does to a picture. */
const shade = (c: string) => `#${[1, 3, 5].map((i, k) => Math.round((parseInt(c.length < 5 ? c[k + 1] + c[k + 1] : c.slice(i, i + 2), 16) + [20, 26, 69][k]) / 2).toString(16).padStart(2, '0')).join('')}`;
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Out and back, with a stay at the far end. */
const out = (t: number) => ease(t < 0.45 ? t / 0.45 : t > 0.6 ? (1 - t) / 0.4 : 1);

// ---- the table ------------------------------------------------------------------------------------
/** The outline of a table of this half size, so far inside the edge. */
function outline(a: number, b: number, r: number, inset: number): P[] {
  const A = a - inset, B = b - inset, R = Math.max(2, Math.min(A, B, r - inset)), pts: P[] = [];
  for (const [sx, sy, from] of [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]]) for (let i = 0; i <= 28; i++) { const g = ((from + (i / 28) * 90) * Math.PI) / 180; pts.push({ x: sx * (A - R) + Math.cos(g) * R, y: sy * (B - R) + Math.sin(g) * R }); }
  return pts;
}
const trace = (x: CanvasRenderingContext2D, pts: P[]) => { pts.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.closePath(); };
const sheet = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return [c, c.getContext('2d')!]; };
const lines = new Map<string, HTMLCanvasElement>();
/** Woven threads and a little dust, the same for every colour. */
function weave(): HTMLCanvasElement {
  let c = lines.get('weave');
  if (c) return c;
  let x: CanvasRenderingContext2D;
  [c, x] = sheet(128, 128);
  const d = x.createImageData(128, 128), rng = new Rng(7);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
    const over = ((i >> 1) + (j >> 1)) % 2, v = (over ? 14 : -14) + (rng.next() - 0.5) * 46;
    d.data.set([v > 0 ? 255 : 0, v > 0 ? 255 : 0, v > 0 ? 255 : 0, Math.abs(v)], (j * 128 + i) * 4);
  }
  x.putImageData(d, 0, 0);
  lines.set('weave', c);
  return c;
}
/** The cloth as seen from straight above. */
function clothOf(a: number, b: number, r: number, rim: number, s: number, cloth: Cloth): HTMLCanvasElement {
  const [c, x] = sheet(a * 2 * s, b * 2 * s);
  x.scale(s, s); x.translate(a, b);
  x.fillStyle = CLOTHS[cloth]; x.fillRect(-a, -b, a * 2, b * 2);
  x.save(); x.scale(1 / s, 1 / s); x.fillStyle = x.createPattern(weave(), 'repeat')!; x.fillRect(-a * s, -b * s, a * 2 * s, b * 2 * s); x.restore();
  // A lamp hangs over the middle, and it is darker towards the frame.
  x.save(); x.scale(a, b);
  const lamp = x.createRadialGradient(0, -0.15, 0.05, 0, 0, 1.12);
  lamp.addColorStop(0, '#ffffff3d'); lamp.addColorStop(0.45, '#ffffff0a'); lamp.addColorStop(0.7, '#00000026'); lamp.addColorStop(1, '#0000008c');
  x.fillStyle = lamp; x.fillRect(-1, -1, 2, 2); x.restore();
  // The line of a selection, which is what the game is called after.
  const line = rim + Math.min(a, b) * 0.13;
  x.beginPath(); trace(x, outline(a, b, r, line)); x.strokeStyle = '#ffffff4d'; x.lineWidth = Math.max(1.2, rim * 0.09); x.setLineDash([rim * 0.5, rim * 0.34]); x.stroke(); x.setLineDash([]);
  // The frame stands higher and throws a shadow on it.
  for (let i = 0; i < 12; i++) { x.beginPath(); trace(x, outline(a, b, r, rim)); x.strokeStyle = '#00000017'; x.lineWidth = (i + 1) * rim * 0.11; x.stroke(); }
  return c;
}
/** The frame as seen from straight above: its grain runs along it, in eight pieces. */
function woodOf(a: number, b: number, r: number, rim: number, s: number, wood: Wood): HTMLCanvasElement {
  const [c, x] = sheet(a * 2 * s, b * 2 * s), [base, dark, light] = WOODS[wood], rng = new Rng(wood.length * 31 + 5);
  x.scale(s, s); x.translate(a, b);
  x.beginPath(); trace(x, outline(a, b, r, 0)); trace(x, outline(a, b, r, rim)); x.fillStyle = base; x.fill('evenodd'); x.clip('evenodd');
  const n = Math.ceil(rim * s * 1.2);
  let drift = 0;
  for (let i = 0; i < n; i++) {
    drift = drift * 0.8 + (rng.next() - 0.5) * 0.7;
    x.beginPath(); trace(x, outline(a, b, r, (i / n) * rim)); x.lineWidth = (rim / n) * 1.5; x.globalAlpha = Math.min(0.55, Math.abs(drift)); x.strokeStyle = drift > 0 ? dark : light; x.stroke();
  }
  // Short strokes that begin and end anywhere.
  for (let i = 0; i < n * 2; i++) {
    x.beginPath(); trace(x, outline(a, b, r, rng.next() * rim)); x.lineWidth = 0.5 + rng.next() * 0.9; x.globalAlpha = 0.16 + rng.next() * 0.3; x.strokeStyle = rng.next() < 0.7 ? dark : light;
    x.setLineDash([20 + rng.next() * 120, 60 + rng.next() * 420]); x.lineDashOffset = rng.next() * 900; x.stroke();
  }
  x.setLineDash([]);
  // Where the pieces meet.
  const edge = outline(a, b, r, -2), inner = outline(a, b, r, rim + 2);
  x.globalAlpha = 0.75; x.strokeStyle = dark; x.lineWidth = Math.max(1, rim * 0.05);
  for (let k = 0; k < 4; k++) for (const at of [k * 29 + 5, k * 29 + 23]) { x.beginPath(); x.moveTo(edge[at].x, edge[at].y); x.lineTo(inner[at].x, inner[at].y); x.stroke(); }
  // Rounded: light along the outer shoulder, dark towards both edges.
  for (let i = 0; i < 24; i++) {
    const t = (i + 0.5) / 24, v = Math.sin(t * Math.PI) ** 0.7;
    x.beginPath(); trace(x, outline(a, b, r, t * rim)); x.lineWidth = rim / 20; x.globalAlpha = 1;
    x.strokeStyle = t > 0.2 && t < 0.42 ? `rgba(255,240,210,${0.34 * (1 - Math.abs(t - 0.31) / 0.11)})` : `rgba(0,0,0,${0.5 * (1 - v)})`; x.stroke();
  }
  const shine = x.createLinearGradient(-a, -b, a * 0.6, b);
  shine.addColorStop(0, '#ffffff38'); shine.addColorStop(0.45, '#ffffff00'); shine.addColorStop(1, '#00000057');
  x.fillStyle = shine; x.fillRect(-a, -b, a * 2, b * 2);
  return c;
}

/** Draws a table into this box, seen from above (0) to tilted (1). */
export class TableArt {
  private key = '';
  private cloth!: HTMLCanvasElement;
  private wood!: HTMLCanvasElement;
  /** The size of the real table whose picture fills the box, and where its points are seen from there. */
  static fit(box: Box, round: number, rim: number, lean: number) {
    const pitch = ((90 - 40 * lean) * Math.PI) / 180, sin = Math.sin(pitch), cos = Math.cos(pitch), far = box.h * 2.6, thick = rim * 1.5 * lean, up = rim * 0.42;
    const put = (p: P, h = 0): P => { const k = far / (far - p.y * cos - h * sin); return { x: p.x * k, y: (p.y * sin - h * cos) * k }; };
    let a = box.w / 2, b = box.h / 2 / sin, r = round, left = 0, top = 0;
    for (let i = 0; i < 5; i++) {
      const all = outline(a, b, r, 0).flatMap((p) => [put(p, up), put(p, -thick)]), xs = all.map((p) => p.x), ys = all.map((p) => p.y);
      left = Math.min(...xs); top = Math.min(...ys);
      a *= box.w / (Math.max(...xs) - left); b *= box.h / (Math.max(...ys) - top);
      r = Math.min(round, a, b);
    }
    return { a, b, r, left, top, put, sin, cos, far, thick, up };
  }
  draw(x: CanvasRenderingContext2D, box: Box, round: number, rim: number, look: Style, lean: number, dpr: number): void {
    const { a, b, r, left, top, put, sin, cos, far, thick, up } = TableArt.fit(box, round, rim, lean);
    const s = Math.min(2, dpr), key = [box.w, box.h, round, rim, look.cloth, look.wood, s].join();
    // While it leans over, the same two sheets are stretched. They are made anew when it stands still.
    if (this.key !== key + lean && (lean === 0 || lean === 1 || !this.key)) { this.key = key + lean; this.cloth = clothOf(a, b, r, rim, s, look.cloth); this.wood = woodOf(a, b, r, rim, s, look.wood); }
    const fold = (pts: P[], h: number) => pts.map((p) => put(p, h)), edge = outline(a, b, r, 0), hole = outline(a, b, r, rim), [wood, dark] = WOODS[look.wood];
    x.save();
    x.translate(box.x - left, box.y - top);
    // Its shadow on the floor.
    x.save(); x.shadowColor = '#000000a0'; x.shadowBlur = rim * 1.4 * dpr; x.shadowOffsetY = (rim * 0.5 + thick * 0.6) * dpr; x.beginPath(); trace(x, fold(edge, -thick)); x.fillStyle = dark; x.fill(); x.restore();
    if (lean > 0.02) for (let i = 0, n = Math.ceil((thick + up) * 1.2); i <= n; i++) { const t = i / n; x.beginPath(); trace(x, fold(edge, -thick + (thick + up) * t)); x.fillStyle = t > 0.32 && t < 0.38 ? dark : wood; x.fill(); x.fillStyle = `rgba(10,4,2,${0.72 - t * 0.5})`; x.fill(); }
    /** One row of the picture at a time, because the far side is smaller. */
    const lay = (c: HTMLCanvasElement, h: number) => {
      const y0 = put({ x: 0, y: -b }, h).y, y1 = put({ x: 0, y: b }, h).y, step = (lean === 1 ? 1 : 2) / dpr;
      if (lean < 0.02) { const q = put({ x: a, y: b }, h); x.drawImage(c, -q.x, y0, q.x * 2, y1 - y0); return; }
      for (let y = y0; y < y1; y += step) {
        // The other way round: from the row on the screen to the row on the table.
        const z = (y * (far - h * sin) + h * cos * far) / (far * sin + y * cos), k = far / (far - z * cos - h * sin), v = ((z + b) / (2 * b)) * c.height;
        if (v >= 0 && v < c.height) x.drawImage(c, 0, Math.min(c.height - 1, v), c.width, 1, -a * k, y, a * 2 * k, step * 1.6);
      }
    };
    x.save(); x.beginPath(); trace(x, fold(hole, up)); x.fillStyle = dark; x.fill(); x.clip();
    x.save(); x.beginPath(); trace(x, fold(outline(a, b, r, rim - 1), 0)); x.clip(); lay(this.cloth, 0); x.restore(); x.restore();
    x.save(); x.beginPath(); trace(x, fold(edge, up)); trace(x, fold(hole, up)); x.clip('evenodd'); x.fillStyle = wood; x.fill('evenodd'); lay(this.wood, up); x.restore();
    x.lineWidth = Math.max(1, rim * 0.05); x.strokeStyle = '#0000008c'; for (const e of [edge, hole]) { x.beginPath(); trace(x, fold(e, up)); x.stroke(); }
    x.restore();
  }
}

// ---- cookies --------------------------------------------------------------------------------------
/** What one is worth, its dough, its edge, and what is on it. */
const COOKIES: [number, string, string, string][] = [[1000, '#ffd43b', '#c08a12', '#fff6c2'], [200, '#6d3f22', '#40220f', '#fff3dc'], [50, '#ff86b0', '#b8683a', '#fff'], [10, '#e8a94f', '#a86a26', '#6b3a12'], [1, '#f6dcae', '#c79a58', '#c79a58']];
/** The stacks that make up an amount, the large ones first. */
export function stacks(n: number, most = 9): number[][] {
  const all: number[][] = [];
  COOKIES.forEach(([worth], kind) => { let k = Math.floor(n / worth); n -= k * worth; while (k > 0) { all.push(Array(Math.min(k, 7)).fill(kind)); k -= 7; } });
  return all.slice(0, most);
}
function cookie(x: CanvasRenderingContext2D, p: P, r: number, flat: number, kind: number): void {
  const [, top, side, bits] = COOKIES[kind], h = r * flat, d = r * 0.34;
  x.fillStyle = INK; x.beginPath(); x.ellipse(p.x, p.y + d / 2, r + 1, h + d / 2 + 1, 0, 0, 7); x.fill();
  x.fillStyle = side; x.beginPath(); x.ellipse(p.x, p.y + d * 0.6, r, h + d * 0.2, 0, 0, 7); x.fill();
  x.fillStyle = top; x.beginPath(); x.ellipse(p.x, p.y, r, h, 0, 0, 7); x.fill();
  x.fillStyle = bits; for (const [i, j] of [[-0.4, -0.35], [0.38, -0.2], [-0.12, 0.42], [0.45, 0.4], [-0.6, 0.2]]) x.fillRect(p.x + i * r - r * 0.12, p.y + j * h - h * 0.12, r * 0.26, h * 0.26);
}

// ---- everything together --------------------------------------------------------------------------
export class Scene {
  private readonly under = document.getElementById('under') as HTMLCanvasElement;
  private readonly over = document.getElementById('over') as HTMLCanvasElement;
  private readonly root = document.getElementById('table')!;
  private readonly art = new TableArt();
  private readonly pictures = new Map<string, HTMLImageElement>();
  private floor: HTMLCanvasElement | null = null;
  private floorKey = '';
  private boxes = new Map<string, Box>();
  private seats: Seat[] = [];
  private going = new Map<number, Going>();
  private slides: Slide[] = [];
  /** What lies in front of everybody and in the middle, as it is seen: a cookie on its way is in neither. */
  private bets: number[] = [];
  private pot = 0;
  private lean = 1;
  private clock = 0;
  private beat = -1;
  private stale = true;
  /** Shorter for the rest of a hand I am out of. */
  haste = 1;
  constructor(public look: Style) { this.lean = +look.tilt; new ResizeObserver(() => this.measure()).observe(this.root); }

  /** Everything at once, with nothing on its way. */
  still(seats: Seat[], pot: number): void { this.going.clear(); this.slides = []; this.seats = seats; this.bets = seats.map((s) => s.bet); this.pot = pot; this.measure(); }
  /** What is to be seen from now on. Moves bring the cookies there. */
  show(seats: Seat[]): void { this.seats = seats; this.measure(); }
  get busy(): boolean { return !!this.going.size || !!this.slides.length || this.lean !== +this.look.tilt; }
  /** The new view at once. */
  snap(): void { this.lean = +this.look.tilt; this.floorKey = ''; this.stale = true; }
  dress(look: Style): void { this.look = look; this.floorKey = ''; this.stale = true; }
  move(seat: number, move: Move): void {
    const s = this.seats[seat];
    if (!s) return;
    this.settle(seat);
    const from = this.bets[seat] ?? 0, at = move === 'turn' ? [...this.root.querySelectorAll('#board .fresh')].map((e) => { const b = e.getBoundingClientRect(), o = this.root.getBoundingClientRect(); return { x: b.x - o.x + b.width / 2, y: b.y - o.y + b.height / 2 }; }) : [];
    this.going.set(seat, { move, t: 0, from, to: s.bet, at });
  }
  /** What lies in front of the seats goes into the middle. */
  gather(): void {
    for (const p of [...this.going.keys()]) this.settle(p);
    this.bets.forEach((n, p) => { if (n) this.slides.push({ from: this.spot(p), to: this.middle(), t: 0, time: 0.4, n, seat: -1 }); this.bets[p] = 0; });
  }
  /** And from there to who has won it. */
  pay(): void {
    const all = this.seats.reduce((a, s) => a + s.won, 0);
    this.seats.forEach((s, p) => { if (!s.won) return; this.move(p, 'rake'); this.slides.push({ from: this.middle(), to: p ? this.home(p) : this.purse(), t: -0.45, time: 0.5, n: s.won, seat: p }); });
    if (all) this.owed = true;
  }
  private owed = false;
  private settle(p: number): void { const g = this.going.get(p); if (g && (g.move === 'bet' || g.move === 'all')) this.bets[p] = g.to; this.going.delete(p); }

  tick(dt: number): void {
    const was = this.busy;
    if (was) {
      const d = dt / this.haste;
      for (const [p, g] of [...this.going]) if ((g.t += d / TIME[g.move]) >= 1) this.settle(p);
      this.slides = this.slides.filter((s) => { const waiting = s.t < 0; s.t += d; if (waiting && s.t >= 0 && this.owed) { this.owed = false; this.pot = 0; } if (s.t < s.time) return true; if (s.seat < 0) this.pot += s.n; return false; });
      const to = +this.look.tilt;
      if (this.lean !== to) { this.lean = Math.abs(to - this.lean) < dt * 3 ? to : this.lean + Math.sign(to - this.lean) * dt * 3; this.floorKey = ''; }
    }
    this.clock += dt;
    // They breathe in two steps, so a quiet table is drawn only twice a second.
    const beat = Math.floor(this.clock * 2);
    if (was || this.stale || beat !== this.beat) { this.beat = beat; this.draw(); }
  }

  // ---- places ----
  private box(q: string): Box {
    let b = this.boxes.get(q);
    if (!b) { const e = this.root.querySelector(q), r = e?.getBoundingClientRect(), o = this.root.getBoundingClientRect(); b = r ? { x: r.x - o.x, y: r.y - o.y, w: r.width, h: r.height } : { x: 0, y: 0, w: 0, h: 0 }; this.boxes.set(q, b); }
    return b;
  }
  measure(): void { this.boxes.clear(); this.arrange(); this.stale = true; for (const [p, s] of this.seats.entries()) if (p) for (let n = 0; n < 4; n++) this.picture(s.hero, n); }
  private round = '';
  /** How far each stands into the table, in dots: more than a few, and the frame would cut through it. */
  readonly inside = [0, 0, 0, 0, 0, 0];
  /** Puts everybody at the edge of the table, as it is seen now: --y, where the body of one beside it ends, is in hundredths of the whole. */
  private arrange(): void {
    const W = this.root.clientWidth, H = this.root.clientHeight, f = this.box('#felt'), body = this.box('#s3 .body'), key = [W, H, f.x, f.y, f.w, f.h, body.h, this.look.tilt, ...[1, 2, 4, 5].map((p) => document.querySelector<HTMLElement>(`#s${p} .who`)?.offsetWidth)].join();
    if (!W || !body.h || key === this.round) return;
    this.round = key;
    const css = getComputedStyle(this.root.querySelector('#felt')!), rim = parseFloat(css.borderTopWidth), t = TableArt.fit(f, parseFloat(css.borderTopLeftRadius), rim, +this.look.tilt);
    const edge = outline(t.a, t.b, t.r, 0).map((p) => { const q = t.put(p, t.up); return { x: f.x - t.left + q.x, y: f.y - t.top + q.y }; });
    /** Where the edge crosses this line. */
    const cross = (at: number, along: 'x' | 'y', across: 'x' | 'y') => edge.flatMap((p, i) => { const q = edge[(i + 1) % edge.length]; return (p[along] - at) * (q[along] - at) <= 0 && p[along] !== q[along] ? [p[across] + ((q[across] - p[across]) * (at - p[along])) / (q[along] - p[along])] : []; });
    for (const p of [1, 2, 4, 5]) {
      const e = document.getElementById(`s${p}`)!, left = p < 3, y = parseFloat(getComputedStyle(e).getPropertyValue('--y'));
      e.style.left = e.style.top = '';
      if (y) e.style.top = `${(y / 100) * H - body.h}px`;
      const r = e.getBoundingClientRect(), o = this.root.getBoundingClientRect(), head = r.y - o.y, own = r.x - o.x + r.width / 2, plate = (e.querySelector('.who')?.getBoundingClientRect().width ?? r.width) / 2 + 3;
      // The whole animal and its chair stay outside, so the frame never cuts through them.
      const xs = Array.from({ length: 9 }, (_, i) => cross(head + (body.h * i) / 8, 'y', 'x')).flat(), half = (CHAIR / 2 + 1) * (body.h / 50);
      const want = !xs.length ? own : left ? Math.min(...xs) - half : Math.max(...xs) + half, x = y ? want : left ? Math.min(want, own) : Math.max(want, own), at = Math.max(plate, Math.min(W - plate, x));
      e.style.left = `${at}px`;
      e.style.setProperty('--cut', `${Math.max(0, r.width / 2 + 2 - (left ? at : W - at))}px`);
      this.inside[p] = ((left ? at - want : want - at) * 50) / body.h;
    }
    this.boxes.clear();
  }
  private middle(): P { const b = this.box('#pot'); return b.w ? { x: b.x + b.w / 2, y: b.y + b.h / 2 } : { x: this.root.clientWidth / 2, y: this.root.clientHeight * 0.4 }; }
  /** Where a seat holds its cards. */
  private home(p: number): P { if (!p) { const b = this.box('#hand'); return { x: b.x + b.w / 2, y: b.y + b.h * 0.8 }; } const b = this.box(`#s${p} .body`); return { x: b.x + b.w / 2, y: b.y + b.h * 0.84 }; }
  private purse(): P { const b = this.box('#stack'); return { x: b.x + b.w / 2, y: b.y }; }
  /** Where it puts what it bets: on the cloth, towards the middle. */
  private spot(p: number): P {
    // Mine lie beside my cards, so that no arm goes over them.
    if (!p) { const b = this.box('#hand'); return { x: b.x + b.w + this.dot * 1.2, y: b.y - this.dot * 1.2 }; }
    const b = this.box(`#s${p} .spot`);
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  }
  /** The size of a cookie, and of a dot of an animal. */
  private get dot(): number { return Math.max(6.5, Math.min(13, this.box('#s3 .body').h * 0.125)); }
  private get grain(): number { return this.box('#s3 .body').h / 50; }

  // ---- drawing ----
  private open(c: HTMLCanvasElement): CanvasRenderingContext2D {
    const d = Math.min(2, devicePixelRatio || 1), w = Math.round(this.root.clientWidth * d), h = Math.round(this.root.clientHeight * d), x = c.getContext('2d')!;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); x.imageSmoothingEnabled = false;
    return x;
  }
  private readonly dark = new Map<CanvasImageSource, HTMLCanvasElement>();
  /** The same in the dark, for somebody who is out of the hand. Seen through, the chair would show. */
  private dim(i: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
    let c = this.dark.get(i);
    if (!c) { let x: CanvasRenderingContext2D; [c, x] = sheet(i.width, i.height); x.drawImage(i, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#141a4580'; x.fillRect(0, 0, i.width, i.height); this.dark.set(i, c); }
    return c;
  }
  private picture(h: HeroId, n: number): HTMLImageElement {
    const key = h + n;
    let i = this.pictures.get(key);
    if (!i) { i = new Image(); i.onload = () => { this.stale = true; }; i.src = FACES[h][n]; this.pictures.set(key, i); }
    return i;
  }
  private draw(): void {
    if (!this.root.clientWidth || !this.seats.length) return;
    this.stale = false;
    const x = this.open(this.under), W = this.root.clientWidth, H = this.root.clientHeight, d = Math.min(2, devicePixelRatio || 1), f = this.box('#felt'), key = [W, H, d, f.x, f.y, f.w, f.h].join();
    if (this.floorKey !== key) {
      this.floorKey = key;
      let y: CanvasRenderingContext2D;
      [this.floor, y] = sheet(W * d, H * d);
      y.scale(d, d);
      const css = getComputedStyle(this.root.querySelector('#felt')!), rim = parseFloat(css.borderTopWidth);
      this.art.draw(y, f, parseFloat(css.borderTopLeftRadius), rim, this.look, this.lean, d);
    }
    // The room.
    const room = x.createRadialGradient(W / 2, H * 0.35, 0, W / 2, H * 0.45, Math.max(W, H) * 0.75);
    room.addColorStop(0, '#3b4a9e'); room.addColorStop(1, '#141a45');
    x.fillStyle = room; x.fillRect(0, 0, W, H);
    // Only the one opposite sits behind the table. The others are beside it.
    this.animal(x, 3);
    x.drawImage(this.floor!, 0, 0, W, H);
    for (const p of [2, 4, 1, 5]) this.animal(x, p);
    const flat = 0.94 - 0.36 * this.lean;
    this.bets.forEach((n, p) => { this.pile(x, this.spot(p), n, flat, 3); });
    this.heap(x, flat);
    const y = this.open(this.over);
    for (const s of this.slides) if (s.t >= 0) this.pile(y, mix(s.from, s.to, ease(s.t / s.time)), s.n, flat, 4);
    for (const p of [2, 3, 4, 1, 5, 0]) this.hands(y, p, flat);
  }
  private readonly turned = new Map<HTMLImageElement, HTMLCanvasElement>();
  /** A side picture that looks left. */
  private turnOver(i: HTMLImageElement, signs?: number[]): HTMLCanvasElement {
    let c = this.turned.get(i);
    if (!c) {
      let x: CanvasRenderingContext2D;
      [c, x] = sheet(i.naturalWidth, i.naturalHeight);
      x.scale(-1, 1); x.drawImage(i, -c.width, 0); x.setTransform(1, 0, 0, 1, 0, 0);
      if (signs) { const [a, b, w, h] = signs; x.clearRect(c.width - a - w, b, w, h); x.drawImage(i, a, b, w, h, c.width - a - w, b, w, h); }
      this.turned.set(i, c);
    }
    return c;
  }
  private readonly fronts = new Map<HeroId, number>();
  /** How far in front of the middle the shoulder is, seen from the side, in dots: a little behind the chest. */
  private shoulder(h: HeroId): number {
    const known = this.fronts.get(h), i = this.picture(h, 2);
    if (known !== undefined || !i.naturalWidth) return known ?? 0;
    const [c, x] = sheet(i.naturalWidth, i.naturalHeight), edges: number[] = [];
    x.drawImage(i, 0, 0);
    for (let y = 46; y < 55; y++) { const row = x.getImageData(0, y, c.width, 1).data; let at = 28; while (at < c.width && row[at * 4 + 3] > 99) at++; edges.push(at); }
    const n = Math.max(-5, Math.min(6, edges.sort((a, b) => a - b)[4] - 8 - 29));
    this.fronts.set(h, n);
    return n;
  }
  private chair(x: CanvasRenderingContext2D, b: Box, f: number): void {
    const u = this.grain, [wood, dark] = WOODS[this.look.wood], cx = b.x + b.w / 2, end = b.y + b.h;
    x.lineJoin = 'round'; x.lineWidth = 3;
    if (!f) {
      const w = CHAIR * u, y = end - 40 * u;
      x.fillStyle = INK; x.beginPath(); x.roundRect(cx - w / 2 - 1.5, y - 1.5, w + 3, 48 * u, 9 * u); x.fill();
      x.fillStyle = wood; x.beginPath(); x.roundRect(cx - w / 2, y, w, 46 * u, 8 * u); x.fill();
      x.fillStyle = dark; x.beginPath(); x.roundRect(cx - w / 2 + 5 * u, y + 5 * u, w - 10 * u, 40 * u, 5 * u); x.fill();
      return;
    }
    // From the side: its back is away from the table, its seat reaches under the animal. In dots from the middle and up from the end.
    const shape = (c: string, dots: number[][]) => { x.beginPath(); dots.forEach(([a, h]) => x.lineTo(cx + f * a * u, end - h * u)); x.closePath(); x.strokeStyle = INK; x.stroke(); x.fillStyle = c; x.fill(); };
    const deep = 3 + 4 * this.lean;
    shape(dark, [[-20, 4], [-24, 40 + deep], [-18, 40 + deep], [-14, 4]]);
    shape(dark, [[-20, 5], [-17, 5 + deep], [19, 5 + deep], [16, 5]]);
    shape(wood, [[-22, 0], [-27, 40], [-21, 41], [-16, 5], [17, 5], [17, 0]]);
  }
  private animal(x: CanvasRenderingContext2D, p: number): void {
    const s = this.seats[p], b = this.box(`#s${p} .body`);
    if (!s?.here || !b.h) return;
    // Those beside the table look at it, and so do their chairs.
    const u = this.grain, g = this.going.get(p), f = facing(p), hit = +(!!g && ['bet', 'all', 'rake'].includes(g.move) && g.t < 0.6), side = f ? 2 : 0;
    const calm = this.picture(s.hero, side), other = this.picture(s.hero, side + hit), img = other.naturalWidth ? other : calm, step = (this.beat + p) % 2 && s.cards ? u * 0.8 : 0, lean = g && ['bet', 'all', 'turn', 'fold'].includes(g.move) ? out(g.t) * u * 3 : 0;
    const w = 58 * u, h = 68 * u, cx = b.x + b.w / 2 + f * lean, foot = b.y + b.h + (f ? 0 : 6 * u + lean) + step;
    this.chair(x, b, f);
    if (!img.complete || !img.naturalWidth) return;
    const seen = f < 0 ? this.turnOver(img, LETTERS[s.hero]?.[img === calm ? 0 : 1]) : img;
    x.drawImage(s.cards || s.won ? seen : this.dim(seen), cx - w / 2, foot - h, w, h);
  }
  private pile(x: CanvasRenderingContext2D, at: P, n: number, flat: number, wide: number): void {
    if (n <= 0) return;
    const all = stacks(n, wide * 2), r = this.dot, rows = Math.ceil(all.length / wide);
    all.forEach((st, i) => {
      const row = Math.floor(i / wide), inRow = Math.min(wide, all.length - row * wide), px = at.x + ((i % wide) - (inRow - 1) / 2) * r * 2.15, py = at.y + (row - (rows - 1) / 2) * r * 1.5 * flat;
      this.stack(x, { x: px, y: py }, st, r, flat);
    });
  }
  private stack(x: CanvasRenderingContext2D, p: P, st: number[], r: number, flat: number): void {
    x.fillStyle = '#00000050'; x.beginPath(); x.ellipse(p.x + r * 0.2, p.y + r * 0.45, r * 1.15, r * flat, 0, 0, 7); x.fill();
    st.forEach((k, i) => cookie(x, { x: p.x + ((i * 7) % 3 - 1) * r * 0.06, y: p.y - i * r * (0.44 - 0.18 * (1 - this.lean)) }, r, flat, k));
  }
  /** The pot grows on both sides of its number. */
  private heap(x: CanvasRenderingContext2D, flat: number): void {
    if (this.pot <= 0) return;
    const b = this.box('#pot'), r = this.dot * 1.12, m = this.middle(), half = b.w / 2 + r * 1.3, all = stacks(this.pot, 12);
    all.map((st, i) => ({ st, side: i % 2 ? 1 : -1, k: Math.floor(i / 2) })).map((s) => ({ ...s, x: m.x + s.side * (half + (s.k % 3) * r * 2.1 + (s.k > 2 ? r : 0)), y: m.y + (s.k > 2 ? r * 1.1 * flat : -r * 0.2) })).sort((p, q) => p.y - q.y).forEach((s) => this.stack(x, s, s.st, r, flat));
  }
  private back(x: CanvasRenderingContext2D, p: P, w: number, turn: number): void {
    x.save(); x.translate(p.x, p.y); x.rotate(turn * 0.12);
    const h = w * 1.4;
    x.fillStyle = INK; x.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2); x.fillStyle = '#fffaf0'; x.fillRect(-w / 2, -h / 2, w, h); x.fillStyle = '#ff3d7f'; x.fillRect(-w * 0.38, -h * 0.41, w * 0.76, h * 0.82);
    x.restore();
  }
  /** The longest arm so far, in dots, for the tests. */
  longest = 0;
  /** Two hands with what they hold, and where they are in what they do. */
  private hands(x: CanvasRenderingContext2D, p: number, flat: number): void {
    const s = this.seats[p], me = !p;
    if (!s?.here) return;
    const own = this.box(me ? '#hand' : `#s${p} .body`);
    if (!own.h) return;
    const g = this.going.get(p), t = g?.t ?? 0, u = me ? Math.max(1.5, own.h / 46) : this.grain * 1.12, home = this.home(p), spot = this.spot(p), mid = this.middle(), up = me ? -1 : 1;
    // At rest: around the cards, or beside them when they are gone or lie open.
    // The arms begin at the sides of the body, below the face, so that they belong to it and leave it to be seen.
    const holds = s.cards && !s.open, o = this.grain, apart = me ? own.w / 2 + HAND.w * u * 0.16 : (holds ? 10 : s.open ? 22 : 12) * o, low = me ? -own.h * 0.08 : (holds ? 1 : 4) * o;
    // Seen from the side, both arms reach to the table and the farther one is behind the cards.
    const f = facing(p), front = f ? this.shoulder(s.hero) : 0;
    const pose = [-1, 1].map((k) => {
      if (!f) return { x: home.x + k * apart, y: home.y + low, turn: me ? k * -0.3 : holds ? k * -0.75 : Math.PI + k * 0.2, root: me ? { x: home.x + k * apart * 1.25, y: own.y + own.h + 30 } : { x: home.x + k * (holds ? 14 : s.open ? 19 : 10.5) * o, y: home.y + (holds ? 5 : -4) * o } };
      const nearer = k === f, [a, b, turn] = holds ? (nearer ? [19, 0, 0.9] : [24, -5, 0.7]) : s.open ? (nearer ? [1, 3, 0.7] : [8, 4, 0.7]) : nearer ? [15, 3, 1.75] : [19, 0, 1.75];
      return { x: home.x + f * a * o, y: home.y + b * o, turn: f * turn, root: { x: home.x + f * (front + (nearer ? 0 : 4)) * o, y: home.y - (nearer ? 3 : 5) * o } };
    });
    /** No arm goes further than this, whatever it is after: cards and cookies slide on by themselves. */
    const reach = me ? 10 * u : (f ? REACH - 3 : REACH) * this.grain;
    const toward = (h: (typeof pose)[number], aim: P, k: number) => { const far = Math.hypot(aim.x - h.x, aim.y - h.y), q = mix(h, aim, far > reach ? reach / far : 1), at = mix(h, q, k); h.x = at.x; h.y = at.y; if (k > 0.05) { const a = Math.atan2(q.y - h.root.y, q.x - h.root.x) + Math.PI / 2; h.turn += Math.atan2(Math.sin(a - h.turn), Math.cos(a - h.turn)) * Math.min(1, k * 2); } };
    const near: P = me ? { x: spot.x + this.dot * 1.5, y: spot.y + this.dot * 1.5 } : { x: spot.x, y: spot.y - this.dot * 1.2 }, beside = (k: number): P => ({ x: own.x + (k > 0 ? own.w + 5 * u : -5 * u), y: own.y + 4 * u }), right = pose[p > 3 ? 0 : 1], left = pose[p > 3 ? 1 : 0];
    let cards = holds && !me ? { at: { x: home.x + f * 24 * o, y: home.y - 5 * o }, fade: 1, turn: f * 0.2 } : null, load: { at: P; n: number } | null = null, ring = 0;
    if (g) {
      const k = out(t);
      if (g.move === 'bet' || g.move === 'all') {
        toward(right, near, k);
        if (g.move === 'all') toward(left, me ? beside(-1) : { x: near.x - this.dot * 2.4, y: near.y }, k);
        // The cookies are pushed ahead of the hand and stay there.
        const extra = g.to - g.from;
        if (extra > 0) load = { at: t < 0.45 ? mix(me ? right.root : home, spot, ease(t / 0.45)) : spot, n: extra };
      } else if (g.move === 'check') {
        const q = me ? { x: right.x + 6 * u, y: right.y - 10 * u } : mix(home, spot, 0.8), knock = Math.abs(Math.sin(t * Math.PI * 2)) ** 0.7;
        toward(right, { x: q.x, y: q.y - up * 5 * u * knock }, ease(Math.min(1, Math.min(t, 1 - t) * 5)));
        ring = t > 0.1 && t < 0.95 ? 1 - knock : 0;
      } else if (g.move === 'fold') {
        // A short flick in front of the chest, as long for everybody: the cards slide on by themselves.
        toward(right, me ? { x: right.x + 3 * u, y: right.y - 9 * u } : mid, k);
        if (!me) cards = { at: mix(cards?.at ?? home, mid, ease(t) * 0.8), fade: Math.min(1, (1 - t) * 2), turn: t * 4 };
      } else if (g.move === 'show') {
        for (const h of pose) toward(h, { x: home.x + (h === left ? -1 : 1) * 3 * u, y: home.y }, 1 - ease(t));
      } else if (g.move === 'rake') {
        for (const h of pose) toward(h, me ? beside(h === left ? -1 : 1) : { x: mid.x + (h === left ? -1 : 1) * this.dot * 2, y: mid.y }, out(t));
      } else if (g.move === 'turn' && g.at.length) {
        // The cards fly from the hand to their places, where the page turns them over.
        toward(right, me ? beside(1) : g.at[0], k);
        const now = t * TIME.turn * this.haste;
        g.at.forEach((q, i) => { const f = (now - i * DEAL) / DEAL; if (f > 0 && f < 1) this.back(x, mix({ x: right.x, y: right.y }, q, ease(f)), this.box('#board .fresh').w * (0.5 + 0.5 * f), f * 3); });
      } else if (g.move === 'peek' && cards) { cards.at.y -= out(t) * 5 * u; cards.turn += Math.sin(t * Math.PI) * -0.12; for (const h of pose) h.y -= out(t) * 5 * u; }
    }
    if (load) this.pile(x, load.at, load.n, flat, 3);
    if (ring) { const q = right; x.strokeStyle = `rgba(255,255,255,${ring * 0.8})`; x.lineWidth = Math.max(1.5, u); for (const r of [8, 12]) { x.beginPath(); x.ellipse(q.x, q.y, r * u * ring, r * u * ring * flat, 0, 0, 7); x.stroke(); } }
    const gone = !s.cards && !s.won, img = gone ? this.dim(handOf(s.hero)) : handOf(s.hero), colour = armOf(s.hero);
    const arm = (h: (typeof pose)[number]) => {
      const long = Math.hypot(h.x - h.root.x, h.y - h.root.y), mirrored = h === pose[0];
      if (g && !me) this.longest = Math.max(this.longest, long / this.grain);
      // From the shoulder to the wrist, always: no hand without an arm.
      const wrist = { x: h.x - Math.sin(h.turn) * 5 * u, y: h.y + Math.cos(h.turn) * 5 * u };
      const n = Math.max(1, Math.ceil(Math.hypot(wrist.x - h.root.x, wrist.y - h.root.y) / u)), dx = (wrist.x - h.root.x) / n, dy = (wrist.y - h.root.y) / n;
      // In dots like the animal. The outline is open towards the body.
      for (const [c, w, from] of [[INK, 8, 0], [gone ? shade(colour) : colour, 6, me ? 0 : -1.5]] as const) { x.fillStyle = c; for (let i = from; i <= n; i++) x.fillRect(Math.round((h.root.x + dx * i) / u - w / 2) * u, Math.round((h.root.y + dy * i) / u - w / 2) * u, w * u, w * u); }
      x.save(); x.translate(h.x, h.y); x.rotate(h.turn); if (mirrored !== !me) x.scale(-1, 1);
      x.drawImage(img, (-HAND.w / 2) * u, (-HAND.h / 2) * u, HAND.w * u, HAND.h * u); x.restore();
    };
    // Cards that lie open are in front of the arms: nothing covers what they are.
    const fan = !me && s.open ? this.root.querySelector<HTMLElement>(`#s${p} .fan`) : null;
    x.save();
    if (fan) { x.beginPath(); x.rect(0, 0, this.root.clientWidth, this.root.clientHeight); x.rect(own.x + fan.offsetLeft - fan.offsetWidth / 2, own.y + fan.offsetTop, fan.offsetWidth, fan.offsetHeight); x.clip('evenodd'); }
    if (f && !fan) arm(left);
    if (cards) {
      x.save(); x.translate(cards.at.x, cards.at.y); x.rotate(cards.turn); if (f) x.scale(0.85, 1); x.globalAlpha = cards.fade;
      const w = 12 * this.grain, h = w * 1.4;
      for (const k of [-1, 1]) { x.save(); x.translate(k * w * 0.36, 0); x.rotate(k * 0.13); x.fillStyle = INK; x.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2); x.fillStyle = '#fffaf0'; x.fillRect(-w / 2, -h / 2, w, h); x.fillStyle = '#ff3d7f'; x.fillRect(-w * 0.38, -h * 0.41, w * 0.76, h * 0.82); x.fillStyle = '#ffffff70'; x.fillRect(-w * 0.12, -w * 0.12, w * 0.24, w * 0.24); x.restore(); }
      x.restore();
    }
    if (!f) arm(left);
    arm(right);
    x.restore();
  }
}
