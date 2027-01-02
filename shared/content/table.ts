// The table that card games are played at, and the animals that sit at it with their chairs, arms and hands.
// Everything is drawn on canvases that a game puts under and over its cards. Which things there are, where, and what they do is up to the game.
import { Rng, picture } from '../engine';
import FACES from 'virtual:faces';
import type { HeroId } from './cast';
import { HAND, armOf, handOf } from './hands';
import type { TableWords } from './table-words';
import { hyp } from './hyp';

export const CLOTHS = { green: '#1f7d4f', blue: '#2b56c4', red: '#9a2036', violet: '#5a3b9c', grey: '#4a505c', sand: '#b38a56' } as const;
export type Cloth = keyof typeof CLOTHS;
/** The wood itself, its dark grain, and its light one. */
export const WOODS = { maple: ['#d9aa6c', '#a8763d', '#f3d3a0'], oak: ['#b17a3f', '#7a4c20', '#d9a566'], cherry: ['#93452a', '#5c2413', '#c2704b'], walnut: ['#6b4126', '#3c2110', '#96653f'], ebony: ['#38302e', '#191413', '#5f534e'] } as const;
export type Wood = keyof typeof WOODS;
export interface Style { cloth: Cloth; wood: Wood; tilt: boolean }
/** The look that was kept, or what is usual. */
export const lookOf = (kept: unknown): Style => { const k = (kept ?? {}) as Partial<Style>; return { cloth: (k.cloth as Cloth) in CLOTHS ? k.cloth! : 'green', wood: (k.wood as Wood) in WOODS ? k.wood! : 'walnut', tilt: k.tilt !== false }; };
export interface P { x: number; y: number }
export interface Box extends P { w: number; h: number }
export const INK = '#1b1626';
/** How far a hand goes from where it rests, in dots of the animal. */
export const REACH = 17;
/** The width of a chair, in dots too. */
const CHAIR = 44;
/** On an upright phone the others are only plates above the table, with their faces: a page says so with --plates on its #table. */
export const plated = (root: HTMLElement): boolean => getComputedStyle(root).getPropertyValue('--plates').trim() === '1';
/** How far a table leans over when the view is tilted. A tall narrow one would run to a point, so upright it leans less. */
export const leanOf = (tilt: boolean, plates: boolean): number => (tilt ? (plates ? 0.4 : 1) : 0);
/** Forgets where `seatAround` has put them. */
export function unseat(seats: HTMLElement[]): void { for (const e of seats) { e.style.left = e.style.top = ''; e.style.removeProperty('--cut'); } }
/** Where signs and letters are, calm and in action: x, y, width and height. They stay readable when the rest is turned over. */
const LETTERS: Partial<Record<HeroId, number[][]>> = {
  badger: [[5, 30, 13, 5], [44, 39, 13, 8]], opossum: [[34, 24, 14, 5], [34, 21, 14, 5]], duck: [[9, 21, 14, 6], [10, 17, 16, 7]],
  llama: [[12, 24, 10, 6], [12, 20, 10, 6]],
};
export const mix = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
/** The same as `dim` does to a picture. */
const shade = (c: string) => `#${[1, 3, 5].map((i, k) => Math.round((parseInt(c.length < 5 ? c[k + 1] + c[k + 1] : c.slice(i, i + 2), 16) + [20, 26, 69][k]) / 2).toString(16).padStart(2, '0')).join('')}`;
export const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Out and back, with a stay at the far end. */
export const out = (t: number) => ease(t < 0.45 ? t / 0.45 : t > 0.6 ? (1 - t) / 0.4 : 1);


// ---- the table ------------------------------------------------------------------------------------
/** The outline of a table of this half size, so far inside the edge. */
function outline(a: number, b: number, r: number, inset: number): P[] {
  const A = a - inset, B = b - inset, R = Math.max(2, Math.min(A, B, r - inset)), pts: P[] = [];
  for (const [sx, sy, from] of [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]]) for (let i = 0; i <= 28; i++) { const g = ((from + (i / 28) * 90) * Math.PI) / 180; pts.push({ x: sx * (A - R) + Math.cos(g) * R, y: sy * (B - R) + Math.sin(g) * R }); }
  return pts;
}
const trace = (x: CanvasRenderingContext2D, pts: P[]) => { pts.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.closePath(); };
export const sheet = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return [c, c.getContext('2d')!]; };
/** A canvas that lies over all of `root`, wiped and ready to be drawn on. With `only`, nothing outside of these boxes is wiped or drawn: a phone has no time to paint the whole table again for every step of one arm. */
export function opened(c: HTMLCanvasElement, root: HTMLElement, only?: Box[]): CanvasRenderingContext2D {
  const d = picture.scale(), w = Math.round(root.clientWidth * d), h = Math.round(root.clientHeight * d), x = c.getContext('2d')!;
  // Takes away what the last one was held to.
  x.restore();
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.save();
  if (only) {
    x.beginPath();
    // Whole dots, or the edges would show.
    for (const b of only) { const l = Math.floor(b.x * d), t = Math.floor(b.y * d); x.rect(l, t, Math.ceil((b.x + b.w) * d) - l, Math.ceil((b.y + b.h) * d) - t); }
    x.clip();
  }
  x.clearRect(0, 0, w, h);
  x.setTransform(d, 0, 0, d, 0, 0); x.imageSmoothingEnabled = false;
  return x;
}
/** The smallest box around these points, and so much more on every side. */
export function around(more: number, ...ps: P[]): Box { const xs = ps.map((p) => p.x), ys = ps.map((p) => p.y), x = Math.min(...xs) - more, y = Math.min(...ys) - more; return { x, y, w: Math.max(...xs) + more - x, h: Math.max(...ys) + more - y }; }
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
function clothOf(a: number, b: number, r: number, rim: number, s: number, cloth: Cloth, dashed: boolean): HTMLCanvasElement {
  const [c, x] = sheet(a * 2 * s, b * 2 * s);
  x.scale(s, s); x.translate(a, b);
  x.fillStyle = CLOTHS[cloth]; x.fillRect(-a, -b, a * 2, b * 2);
  x.save(); x.scale(1 / s, 1 / s); x.fillStyle = x.createPattern(weave(), 'repeat')!; x.fillRect(-a * s, -b * s, a * 2 * s, b * 2 * s); x.restore();
  // A lamp hangs over the middle, and it is darker towards the frame.
  x.save(); x.scale(a, b);
  const lamp = x.createRadialGradient(0, -0.15, 0.05, 0, 0, 1.12);
  lamp.addColorStop(0, '#ffffff3d'); lamp.addColorStop(0.45, '#ffffff0a'); lamp.addColorStop(0.7, '#00000026'); lamp.addColorStop(1, '#0000008c');
  x.fillStyle = lamp; x.fillRect(-1, -1, 2, 2); x.restore();
  // A line around the middle: that of a selection for the game that is called after it.
  const line = rim + Math.min(a, b) * 0.13;
  x.beginPath(); trace(x, outline(a, b, r, line)); x.strokeStyle = '#ffffff4d'; x.lineWidth = Math.max(1.2, rim * 0.09); if (dashed) x.setLineDash([rim * 0.5, rim * 0.34]); x.stroke(); x.setLineDash([]);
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
  constructor(private readonly dashed = false) {}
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
  draw(x: CanvasRenderingContext2D, box: Box, round: number, rim: number, look: Style, lean: number, dpr: number, rest = lean === 0 || lean === 1): void {
    const { a, b, r, left, top, put, sin, cos, far, thick, up } = TableArt.fit(box, round, rim, lean);
    const s = Math.min(2, dpr), key = [box.w, box.h, round, rim, look.cloth, look.wood, s].join();
    // While it leans over, the same two sheets are stretched. They are made anew when it stands still.
    if (this.key !== key + lean && (rest || !this.key)) { this.key = key + lean; this.cloth = clothOf(a, b, r, rim, s, look.cloth, this.dashed); this.wood = woodOf(a, b, r, rim, s, look.wood); }
    const fold = (pts: P[], h: number) => pts.map((p) => put(p, h)), edge = outline(a, b, r, 0), hole = outline(a, b, r, rim), [wood, dark] = WOODS[look.wood];
    x.save();
    x.translate(box.x - left, box.y - top);
    // Its shadow on the floor.
    x.save(); x.shadowColor = '#000000a0'; x.shadowBlur = rim * 1.4 * dpr; x.shadowOffsetY = (rim * 0.5 + thick * 0.6) * dpr; x.beginPath(); trace(x, fold(edge, -thick)); x.fillStyle = dark; x.fill(); x.restore();
    if (lean > 0.02) for (let i = 0, n = Math.ceil((thick + up) * 1.2); i <= n; i++) { const t = i / n; x.beginPath(); trace(x, fold(edge, -thick + (thick + up) * t)); x.fillStyle = t > 0.32 && t < 0.38 ? dark : wood; x.fill(); x.fillStyle = `rgba(10,4,2,${0.72 - t * 0.5})`; x.fill(); }
    /** One row of the picture at a time, because the far side is smaller. */
    const lay = (c: HTMLCanvasElement, h: number) => {
      const y0 = put({ x: 0, y: -b }, h).y, y1 = put({ x: 0, y: b }, h).y, step = (rest ? 1 : 2) / dpr;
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

// ---- those who sit at it ----------------------------------------------------------------------------
/** Where a hand is, which way it points, and where its arm begins. */
export interface Pose extends P { turn: number; root: P }
/** Puts those beside the table at its edge, as it is seen now: --y, where a body ends, is in hundredths of the whole. Gives how far each stands into the table, in dots: more than a few, and the frame would cut through it. */
export function seatAround(root: HTMLElement, f: Box, tall: number, tilt: boolean, seats: { e: HTMLElement; left: boolean }[]): number[] {
  const W = root.clientWidth, H = root.clientHeight, css = getComputedStyle(root.querySelector('#felt')!), rim = parseFloat(css.borderTopWidth), t = TableArt.fit(f, parseFloat(css.borderTopLeftRadius), rim, +tilt);
  const edge = outline(t.a, t.b, t.r, 0).map((p) => { const q = t.put(p, t.up); return { x: f.x - t.left + q.x, y: f.y - t.top + q.y }; });
  /** Where the edge crosses this line. */
  const cross = (at: number, along: 'x' | 'y', across: 'x' | 'y') => edge.flatMap((p, i) => { const q = edge[(i + 1) % edge.length]; return (p[along] - at) * (q[along] - at) <= 0 && p[along] !== q[along] ? [p[across] + ((q[across] - p[across]) * (at - p[along])) / (q[along] - p[along])] : []; });
  return seats.map(({ e, left }) => {
    const y = parseFloat(getComputedStyle(e).getPropertyValue('--y'));
    e.style.left = e.style.top = '';
    if (y) e.style.top = `${(y / 100) * H - tall}px`;
    const r = e.getBoundingClientRect(), o = root.getBoundingClientRect(), head = r.y - o.y, own = r.x - o.x + r.width / 2, plate = (e.querySelector('.who')?.getBoundingClientRect().width ?? r.width) / 2 + 3;
    // The whole animal and its chair stay outside, so the frame never cuts through them.
    const xs = Array.from({ length: 9 }, (_, i) => cross(head + (tall * i) / 8, 'y', 'x')).flat(), half = (CHAIR / 2 + 1) * (tall / 50);
    const want = !xs.length ? own : left ? Math.min(...xs) - half : Math.max(...xs) + half, x = y ? want : left ? Math.min(want, own) : Math.max(want, own), at = Math.max(plate, Math.min(W - plate, x));
    e.style.left = `${at}px`;
    e.style.setProperty('--cut', `${Math.max(0, r.width / 2 + 2 - (left ? at : W - at))}px`);
    return ((left ? at - want : want - at) * 50) / tall;
  });
}
/** How far the corners of these lie outside the cloth, in points of the screen: 0 if everything is on it. For the tests. */
export function offCloth(root: HTMLElement, lean: number, things: Iterable<Element>): number {
  const felt = root.querySelector('#felt')!, css = getComputedStyle(felt), f = felt.getBoundingClientRect(), rim = parseFloat(css.borderTopWidth), t = TableArt.fit({ x: 0, y: 0, w: f.width, h: f.height }, parseFloat(css.borderTopLeftRadius), rim, lean);
  const edge = outline(t.a, t.b, t.r, rim).map((p) => { const q = t.put(p, t.up); return { x: f.x - t.left + q.x, y: f.y - t.top + q.y }; });
  let most = 0;
  for (const e of things) {
    const r = e.getBoundingClientRect(), round = r.width * 0.05;
    if (!r.width) continue;
    // The edge goes round clockwise, so whatever is to the left of one of its pieces is off the cloth.
    for (const x of [r.left + round, r.right - round]) for (const y of [r.top + round, r.bottom - round]) edge.forEach((p, i) => { const q = edge[(i + 1) % edge.length], n = hyp(q.x - p.x, q.y - p.y); if (n > 0.01) most = Math.max(most, -((q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x)) / n); });
  }
  return most;
}
/** The hands of one that sits at the table, at rest: around its cards, or beside them when they are gone or lie open. `f` is which way it looks along the table, 0 towards us, `o` a dot, `front` its shoulder. */
export function resting(home: P, o: number, f: number, front: number, holds: boolean, open: boolean): Pose[] {
  // The arms begin at the sides of the body, below the face, so that they belong to it and leave it to be seen.
  const apart = (holds ? 10 : open ? 22 : 12) * o, low = (holds ? 1 : 4) * o;
  return [-1, 1].map((k) => {
    if (!f) return { x: home.x + k * apart, y: home.y + low, turn: holds ? k * -0.75 : Math.PI + k * 0.2, root: { x: home.x + k * (holds ? 14 : open ? 19 : 10.5) * o, y: home.y + (holds ? 5 : -4) * o } };
    // Seen from the side, both arms reach to the table and the farther one is behind the cards.
    const nearer = k === f, [a, b, turn] = holds ? (nearer ? [19, 0, 0.9] : [24, -5, 0.7]) : open ? (nearer ? [1, 3, 0.7] : [8, 4, 0.7]) : nearer ? [15, 3, 1.75] : [19, 0, 1.75];
    return { x: home.x + f * a * o, y: home.y + b * o, turn: f * turn, root: { x: home.x + f * (front + (nearer ? 0 : 4)) * o, y: home.y - (nearer ? 3 : 5) * o } };
  });
}
/** Mine, beside my cards, from below. */
export const mine = (own: Box, home: P, u: number): Pose[] => { const apart = own.w / 2 + HAND.w * u * 0.16; return [-1, 1].map((k) => ({ x: home.x + k * apart, y: home.y - own.h * 0.08, turn: k * -0.3, root: { x: home.x + k * apart * 1.25, y: own.y + own.h + 30 } })); };
/** No arm goes further than this, whatever it is after: cards and cookies slide on by themselves. */
export function stretch(h: Pose, aim: P, k: number, reach: number): void { const far = hyp(aim.x - h.x, aim.y - h.y), q = mix(h, aim, far > reach ? reach / far : 1), at = mix(h, q, k); h.x = at.x; h.y = at.y; if (k > 0.05) { const a = Math.atan2(q.y - h.root.y, q.x - h.root.x) + Math.PI / 2; h.turn += Math.atan2(Math.sin(a - h.turn), Math.cos(a - h.turn)) * Math.min(1, k * 2); } }
/** The back of a card around this point. */
export function cardBack(x: CanvasRenderingContext2D, w: number, shine = false): void {
  const h = w * 1.4;
  x.fillStyle = INK; x.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2); x.fillStyle = '#fffaf0'; x.fillRect(-w / 2, -h / 2, w, h); x.fillStyle = '#ff3d7f'; x.fillRect(-w * 0.38, -h * 0.41, w * 0.76, h * 0.82);
  if (shine) { x.fillStyle = '#ffffff70'; x.fillRect(-w * 0.12, -w * 0.12, w * 0.24, w * 0.24); }
}
/** The room around the table: the carpet under the page (see carpet.ts), lit in the middle and darker towards the walls. */
export function room(x: CanvasRenderingContext2D, W: number, H: number): void {
  const g = x.createRadialGradient(W / 2, H * 0.35, 0, W / 2, H * 0.45, Math.max(W, H) * 0.75);
  g.addColorStop(0, '#0b0f2e00'); g.addColorStop(1, '#0b0f2e80');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
}
export interface Sitter { hero: HeroId; at: P; u: number; facing: number; hit: boolean; dark: boolean; lean: number; step: number; tilt: number; wood: Wood }
/** The pictures of the animals and what is made of them. */
export class Figures {
  private readonly pictures = new Map<string, HTMLImageElement>();
  constructor(private readonly loaded: () => void) {}
  private readonly dark = new Map<CanvasImageSource, HTMLCanvasElement>();
  /** The same in the dark, for somebody who is out of the hand. Seen through, the chair would show. */
  private dim(i: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
    let c = this.dark.get(i);
    if (!c) { let x: CanvasRenderingContext2D; [c, x] = sheet(i.width, i.height); x.drawImage(i, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = '#141a4580'; x.fillRect(0, 0, i.width, i.height); this.dark.set(i, c); }
    return c;
  }
  /** 0 and 1 from the front, calm and in action, 2 and 3 from the side. */
  picture(h: HeroId, n: number): HTMLImageElement {
    const key = h + n;
    let i = this.pictures.get(key);
    if (!i) { i = new Image(); i.onload = () => { this.loaded(); }; i.src = FACES[h][n]; this.pictures.set(key, i); }
    return i;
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
  shoulder(h: HeroId): number {
    const known = this.fronts.get(h), i = this.picture(h, 2);
    if (known !== undefined || !i.naturalWidth) return known ?? 0;
    const [c, x] = sheet(i.naturalWidth, i.naturalHeight), edges: number[] = [];
    x.drawImage(i, 0, 0);
    for (let y = 46; y < 55; y++) { const row = x.getImageData(0, y, c.width, 1).data; let at = 28; while (at < c.width && row[at * 4 + 3] > 99) at++; edges.push(at); }
    const n = Math.max(-5, Math.min(6, edges.sort((a, b) => a - b)[4] - 8 - 29));
    this.fronts.set(h, n);
    return n;
  }
  private readonly tops = new Map<HeroId, number>();
  /** The highest dot of the picture from the front. */
  private top(h: HeroId, i: HTMLImageElement): number {
    let n = this.tops.get(h);
    if (n === undefined) { const [c, x] = sheet(i.naturalWidth, i.naturalHeight); x.drawImage(i, 0, 0); const a = x.getImageData(0, 0, c.width, c.height).data; n = Math.floor(a.findIndex((v, k) => k % 4 === 3 && v > 99) / 4 / c.width); this.tops.set(h, n); }
    return n;
  }
  /** Only the face, in a frame that fills this box: what is left of somebody on an upright phone. `nod` moves it down by so many points. */
  face(x: CanvasRenderingContext2D, hero: HeroId, b: Box, hit: boolean, dark: boolean, nod = 0): void {
    const calm = this.picture(hero, 0), other = this.picture(hero, +hit), img = other.naturalWidth ? other : calm, r = b.w * 0.22;
    x.save();
    x.beginPath(); x.roundRect(b.x, b.y, b.w, b.h, r); x.fillStyle = dark ? '#8b8a99' : '#fffaf0'; x.fill(); x.clip();
    if (calm.naturalWidth) {
      const dots = 42, u = b.w / dots, from = Math.max(0, Math.min(68 - dots, this.top(hero, calm) - 3));
      x.drawImage(dark ? this.dim(img) : img, b.x + b.w / 2 - 29 * u, b.y - from * u + nod, 58 * u, 68 * u);
    }
    x.restore();
    x.beginPath(); x.roundRect(b.x, b.y, b.w, b.h, r); x.strokeStyle = INK; x.lineWidth = 2; x.stroke();
  }
  private chair(x: CanvasRenderingContext2D, { at, u, facing: f, tilt, wood: kind }: Sitter): void {
    const [wood, dark] = WOODS[kind], cx = at.x, end = at.y;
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
    const deep = 3 + 4 * tilt;
    shape(dark, [[-20, 4], [-24, 40 + deep], [-18, 40 + deep], [-14, 4]]);
    shape(dark, [[-20, 5], [-17, 5 + deep], [19, 5 + deep], [16, 5]]);
    shape(wood, [[-22, 0], [-27, 40], [-21, 41], [-16, 5], [17, 5], [17, 0]]);
  }
  /** Somebody on a chair. `at` is the middle of where the body ends. Those beside the table look at it, and so do their chairs. */
  sit(x: CanvasRenderingContext2D, s: Sitter): void {
    const { hero, u, facing: f } = s, side = f ? 2 : 0, calm = this.picture(hero, side), other = this.picture(hero, side + +s.hit), img = other.naturalWidth ? other : calm;
    const w = 58 * u, h = 68 * u, cx = s.at.x + f * s.lean, foot = s.at.y + (f ? 0 : 6 * u + s.lean) + s.step;
    this.chair(x, s);
    if (!img.complete || !img.naturalWidth) return;
    const seen = f < 0 ? this.turnOver(img, LETTERS[hero]?.[img === calm ? 0 : 1]) : img;
    x.drawImage(s.dark ? this.dim(seen) : seen, cx - w / 2, foot - h, w, h);
  }
  /** From the shoulder to the wrist, always: no hand without an arm. `left` is the left one of the two on the screen. */
  arm(x: CanvasRenderingContext2D, hero: HeroId, h: Pose, u: number, left: boolean, me: boolean, dark: boolean): void {
    const img = dark ? this.dim(handOf(hero)) : handOf(hero), colour = armOf(hero), wrist = { x: h.x - Math.sin(h.turn) * 5 * u, y: h.y + Math.cos(h.turn) * 5 * u };
    const n = Math.max(1, Math.ceil(hyp(wrist.x - h.root.x, wrist.y - h.root.y) / u)), dx = (wrist.x - h.root.x) / n, dy = (wrist.y - h.root.y) / n;
    // In dots like the animal. The outline is open towards the body.
    for (const [c, w, from] of [[INK, 8, 0], [dark ? shade(colour) : colour, 6, me ? 0 : -1.5]] as const) { x.fillStyle = c; for (let i = from; i <= n; i++) x.fillRect(Math.round((h.root.x + dx * i) / u - w / 2) * u, Math.round((h.root.y + dy * i) / u - w / 2) * u, w * u, w * u); }
    x.save(); x.translate(h.x, h.y); x.rotate(h.turn); if (left !== !me) x.scale(-1, 1);
    x.drawImage(img, (-HAND.w / 2) * u, (-HAND.h / 2) * u, HAND.w * u, HAND.h * u); x.restore();
  }
}

// ---- the page where the look is chosen ---------------------------------------------------------------
/** #look with its #sample, a small table in the colours that are chosen, and the buttons in #views, #cloths and #woods. */
export class LookPage {
  private readonly art: TableArt;
  private readonly page = document.getElementById('look');
  constructor(private readonly look: Style, private readonly dress: (change: Partial<Style>) => void, dashed = false) { this.art = new TableArt(dashed); }
  fill(T: TableWords): void {
    const pick = (id: string, all: [string, string, string, Partial<Style>][]) => document.getElementById(id)!.replaceChildren(...all.map(([v, word, colour, change]) => {
      const b = document.createElement('button'), text = document.createElement('span');
      if (this.page) b.className = 'plain'; b.dataset.v = v;
      if (colour) { const i = document.createElement('i'); i.style.background = colour; b.append(i); }
      text.textContent = word; b.append(text); b.onclick = () => this.dress(change);
      return b;
    }));
    pick('views', [['false', T.flat, '', { tilt: false }], ['true', T.tilt, '', { tilt: true }]]);
    pick('cloths', (Object.keys(CLOTHS) as Cloth[]).map((k) => [k, T.cloths[k], CLOTHS[k], { cloth: k }]));
    pick('woods', (Object.keys(WOODS) as Wood[]).map((k) => [k, T.woods[k], `linear-gradient(${WOODS[k][2]},${WOODS[k][0]} 45%,${WOODS[k][1]})`, { wood: k }]));
  }
  /** Shows what is chosen now. */
  mark(): void {
    const look = this.look;
    for (const b of document.querySelectorAll<HTMLElement>(':is(#views,#cloths,#woods) [data-v]')) b.setAttribute('aria-pressed', String([String(look.tilt), look.cloth, look.wood].includes(b.dataset.v!)));
    const c = document.getElementById('sample') as HTMLCanvasElement;
    // It is drawn when somebody can see it.
    if (!c.clientWidth) return;
    const d = picture.scale(), w = c.clientWidth, h = c.clientHeight, x = c.getContext('2d')!;
    c.width = w * d; c.height = h * d;
    x.setTransform(d, 0, 0, d, 0, 0);
    this.art.draw(x, { x: w * 0.06, y: h * 0.07, w: w * 0.88, h: h * 0.72 }, h * 0.5, Math.max(10, h * 0.12), look, +look.tilt, d);
  }
}
