// The table in depth, seen from straight above or from behind the cue. Both are the same camera, so one
// turns into the other. Ten units are a metre; x runs along the table and z across it.
import { Rng } from '../engine';
import { Atlas, Balls, Blocks, Cards, Shapes, Sheet, Stage, type Eye, type Side, type Spot } from '../engine/solid';
import { D, RUBBER, TABLES, BLACK, type Kind } from './data';
import type { Ball } from './physics';
import { YELLOW } from './rules';
import { table, type Table } from './table';

const U = 10;
const INK = '#141b4d', PAPER = '#fffaf0', SUN = '#ffd43b', STEEL = '#9fb0d8';
const CLOTH: Record<Kind, [cloth: string, rubber: string, side: string]> = { nine: ['#2a68cf', '#2459b4', '#1b4590'], eight: ['#1e8f6b', '#197a5b', '#115a42'], snooker: ['#1d8a52', '#187544', '#105632'] };
export const PAINT = [PAPER, '#ffc21a', '#2456e6', '#e8322b', '#7a3bd1', '#ff7a1a', '#12954f', '#8f1d2c', '#1b1b26'];
export const RED = '#d3202c';
export const SNOOKER = ['#ffcf1a', '#0c7a45', '#8a4a22', '#2456e6', '#ff86b4', '#15151c'];
/** How high the cushions are, and the wood around them. */
const NOSE = 0.37;
const WOOD = 0.43;
/** How much of the cushions one square of cloth covers, in units. */
const PIECE = 3.4;
/** How far the wood reaches beyond the cloth. */
const EDGE = 1.5;
const FLOOR = -8;

export interface Guide { white: [number, number][]; ghost: [number, number] | null; object: [number, number][]; strong: boolean }
export interface Picture {
  balls: Ball[]; radius: number; guide: Guide | null; rings: { x: number; y: number; hot: boolean }[];
  cue: { x: number; y: number; angle: number; back: number; side: number; high: number } | null;
  /** Where the camera stands behind: the white one and the way it is aimed. */
  behind: { x: number; y: number; angle: number; /** Looking around, on top of that. */ turned: number; /** How far away, 1 as usual. */ back: number }; tilt: number;
}
export interface Insets { t: number; r: number; b: number; l: number }

const canvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; };
function skin(id: number, snooker: boolean): HTMLCanvasElement {
  const [c, g] = canvas(256, 128), fill = (f: string, ...r: [number, number, number, number]) => { g.fillStyle = f; g.fillRect(...r); }, dot = (x: number, y: number, r: number, f: string) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  if (!id) {
    fill(PAPER, 0, 0, 256, 128);
    // Without marks nobody could see it spin.
    for (const x of [32, 96, 160, 224]) dot(x, 64, 5.5, '#ff3d7f');
    fill('#ff3d7f', 0, 0, 256, 3); fill('#ff3d7f', 0, 125, 256, 3);
    return c;
  }
  if (snooker) { fill(id < YELLOW ? RED : SNOOKER[id - YELLOW], 0, 0, 256, 128); return c; }
  const colour = PAINT[id > 8 ? id - 8 : id];
  fill(id > 8 ? PAPER : colour, 0, 0, 256, 128);
  if (id > 8) fill(colour, 0, 33, 256, 62);
  for (const x of [64, 192]) {
    dot(x, 64, 21, PAPER);
    g.fillStyle = INK; g.font = `900 ${id > 9 ? 25 : 30}px Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(`${id}`, x, 65.5);
    if (id === 6 || id === 9) g.fillRect(x - 8, 77, 16, 3);
  }
  return c;
}

/** A square of woven wool that goes on without a seam: twill threads, hairs that all lie one way, and a little that is uneven. */
function weave(size: number, thread: number): HTMLCanvasElement {
  const [c, g] = canvas(size, size), rng = new Rng(77), p = g.createImageData(size, size), rough = new Float32Array(size * size), at = (x: number, y: number) => ((y + size) % size) * size + ((x + size) % size);
  // Hairs, most of them along the table, as it is brushed.
  for (let i = 0; i < size * size * 0.055; i++) {
    let x = rng.range(0, size), y = rng.range(0, size), a = (rng.next() - 0.5) * 0.9;
    const long = rng.range(4, 15), much = (rng.next() - 0.5) * 0.5;
    for (let k = 0; k < long; k++) { rough[at(Math.floor(x), Math.floor(y))] += much; x += Math.cos(a); y += Math.sin(a); a += (rng.next() - 0.5) * 0.2; }
  }
  const n = Math.round(size / thread);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    // Each thread goes over two and under two, one further in every row: that makes the slanted ribs.
    const u = (x / size) * n, v = (y / size) * n, over = (Math.floor(u) + Math.floor(v)) % 4 < 2, across = over ? v % 1 : u % 1, round = 1 - (2 * across - 1) ** 2;
    const l = 128 + (round - 0.6) * 14 + (over ? 6 : -6) + rough[at(x, y)] * 40 + (rng.next() - 0.5) * 16, i = at(x, y) * 4;
    p.data[i] = p.data[i + 1] = p.data[i + 2] = l; p.data[i + 3] = 255;
  }
  g.putImageData(p, 0, 0);
  return c;
}
/** The weave in a colour. */
function dyed(cloth: HTMLCanvasElement, colour: string): HTMLCanvasElement {
  const [c, g] = canvas(cloth.width, cloth.height);
  g.fillStyle = colour; g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'hard-light'; g.globalAlpha = 0.62; g.drawImage(cloth, 0, 0);
  return c;
}

export class View {
  stage: Stage;
  private kind: Kind | null = null;
  private t!: Table;
  private parts: { dispose(): void }[] = [];
  private balls!: Balls;
  private lines!: Blocks;
  private flat!: Cards;
  private crowd!: Cards;
  private cue: Shapes;
  private atlas = new Atlas(1024, 512, true, 4);
  private ring: Spot;
  private hot: Spot;
  private shade: Spot;
  private faces = new Map<string, Spot>();
  private people: { spot: Spot; x: number; z: number; tall: number; right: boolean }[] = [];
  private sinking = new Map<number, { t: number; x: number; y: number; vx: number; vy: number; hole: number }>();
  /** 0 from above, 1 from behind the cue. */
  private depth = 0;
  deep = false;
  insets: Insets = { t: 0, r: 0, b: 0, l: 0 };
  private w = 1;
  private h = 1;
  eye: Eye = { x: 0, y: 60, z: 0, yaw: 0, pitch: -Math.PI / 2, fov: 30 };
  private follow = { x: 0, y: 0, angle: 0, tilt: 0.4, back: 1 };
  private fresh = true;
  /** How many pixels a unit is, from above. */
  scale = 1;

  constructor(canvasOf: HTMLCanvasElement, pictures: Record<string, HTMLImageElement>) {
    // Without the engine's shadows: Safari on an iPhone simulator had the whole table in the dark. The few there are are painted.
    this.stage = new Stage(canvasOf, [60, 1], 0);
    const mark = (paint: (g: CanvasRenderingContext2D) => void): Spot => { const [c, g] = canvas(96, 96); paint(g); return this.atlas.add(c); };
    const round = (colour: string, wide: number) => mark((g) => { g.strokeStyle = colour; g.lineWidth = wide; g.beginPath(); g.arc(48, 48, 45 - wide / 2, 0, 7); g.stroke(); });
    this.ring = round('#fff', 6);
    this.hot = round(SUN, 11);
    this.shade = mark((g) => { const f = g.createRadialGradient(48, 48, 10, 48, 48, 47); f.addColorStop(0, '#000b'); f.addColorStop(0.55, '#0007'); f.addColorStop(1, '#0000'); g.fillStyle = f; g.fillRect(0, 0, 96, 96); });
    for (const [k, i] of Object.entries(pictures)) this.faces.set(k, this.atlas.add(i));
    this.flat = new Cards(this.stage, this.atlas, 90, 'lie');
    this.crowd = new Cards(this.stage, this.atlas, 12, 'stand');
    this.lines = new Blocks(this.stage, 120, false);
    this.cue = this.makeCue();
    this.stage.air('#202c78');
  }

  private face(s: Shapes, p: number[][], n: number[], c: Side): void {
    // Faces only show on the side from which their corners go against the clock.
    const [a, b, d] = p, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const k = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
    const q = k < 0 ? [...p].reverse() : p;
    s.face(q[0], q[1], q[2], q[3] ?? q[2], n, c);
  }
  /** It lies with its tip in the origin and the rest towards the viewer, so that `aim` points it. */
  private makeCue(): Shapes {
    const s = new Shapes(this.stage, null, false), n = 12;
    const parts: [from: number, to: number, r: number, R: number, colour: string][] = [[0, 0.13, 0.058, 0.06, '#4fb3ff'], [0.13, 0.4, 0.06, 0.063, PAPER], [0.4, 8.2, 0.063, 0.115, '#ffdc8a'], [8.2, 8.5, 0.118, 0.12, '#ff3d7f'], [8.5, 14.3, 0.12, 0.15, '#1f319f'], [14.3, 14.5, 0.15, 0.14, INK]];
    for (const [z, Z, r, R, c] of parts) for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, m = (a + b) / 2;
      this.face(s, [[r * Math.cos(a), r * Math.sin(a), z], [r * Math.cos(b), r * Math.sin(b), z], [R * Math.cos(b), R * Math.sin(b), Z], [R * Math.cos(a), R * Math.sin(a), Z]], [Math.cos(m), Math.sin(m), 0], c);
    }
    for (const [z, r, n0, c] of [[0, 0.058, -1, '#4fb3ff'], [14.5, 0.14, 1, INK]] as [number, number, number, string][]) for (let i = 1; i < n - 1; i++) { const p = (k: number) => [r * Math.cos((k / n) * Math.PI * 2), r * Math.sin((k / n) * Math.PI * 2), z]; this.face(s, [p(0), p(i), p(i + 1)], [0, 0, n0], c); }
    s.weld();
    s.visible = false;
    return s;
  }

  /** Builds the table for a game, and who stands around it. */
  setUp(kind: Kind, who: string[]): void {
    const no = (k: string): boolean => String((globalThis as { TRY?: string }).TRY || '').split(' ').includes(k);
    this.fresh = true;
    this.sinking.clear();
    this.invite(who, TABLES[kind].w, TABLES[kind].h);
    if (this.kind === kind) return;
    this.kind = kind;
    const t = (this.t = table(kind)), stage = this.stage, [cloth, rubber, side] = CLOTH[kind];
    for (const p of this.parts) p.dispose();
    this.parts = [];
    const W = (t.w / 2) * U, H = (t.h / 2) * U, out = RUBBER * U, X = W + EDGE, Z = H + EDGE;
    stage.light({ sky: '#ffffff', ground: '#9fb0d8', soft: 1.75, sun: '#fff6e0', hard: 1.9, from: [6, 40, -9], over: [0, 0], reach: X + 2 });

    // The cloth with its lines, and the pockets as holes painted on it: whatever sinks there disappears below.
    const wide = matchMedia('(pointer: coarse)').matches ? (no('3072') ? 1024 : no('3073') ? 2048 : 3072) : 4096, px = wide / (2 * X), [c, g] = canvas(wide, Math.round(2 * Z * px)), at = (x: number, y: number): [number, number] => [(x * U + X) * px, (y * U + Z) * px], m = U * px;
    const wool = weave(512, 3.2);
    g.fillStyle = no('weave') ? cloth : g.createPattern(dyed(wool, cloth), 'repeat')!; g.fillRect(0, 0, c.width, c.height);
    // Brighter under the lamp, and worn or chalky in places, but only just.
    if (!no('lamp')) { const f = g.createRadialGradient(c.width / 2, c.height / 2, 0, c.width / 2, c.height / 2, c.width * 0.56); f.addColorStop(0, '#fff2'); f.addColorStop(0.55, '#fff0'); f.addColorStop(1, '#0003'); g.fillStyle = f; g.fillRect(0, 0, c.width, c.height); }
    if (!no('patches')) { const rng = new Rng(5); for (let i = 0; i < 160; i++) { const x = rng.next() * c.width, y = rng.next() * c.height, r = rng.range(0.4, 2.2) * px, f = g.createRadialGradient(x, y, 0, x, y, r), k = i % 2 ? '#000000' : '#ffffff'; f.addColorStop(0, k + '05'); f.addColorStop(1, k + '00'); g.fillStyle = f; g.fillRect(x - r, y - r, 2 * r, 2 * r); } }
    // The shadow of the cushions.
    g.lineJoin = 'round'; g.strokeStyle = '#0000001c';
    for (const w of no('lines') ? [] : [0.12, 0.26, 0.42, 0.62]) { g.lineWidth = w * px; g.beginPath(); for (const l of t.lines) l.forEach(([x, y], i) => { if (i) g.lineTo(...at(x, y)); else g.moveTo(...at(x, y)); }); g.stroke(); }
    g.strokeStyle = '#ffffff90'; g.lineWidth = 0.045 * px;
    g.beginPath(); g.moveTo(...at(t.line, -t.h / 2)); g.lineTo(...at(t.line, t.h / 2)); g.stroke();
    if (kind === 'snooker') { g.beginPath(); g.arc(...at(t.line, 0), D * m, Math.PI / 2, Math.PI * 1.5); g.stroke(); }
    g.fillStyle = '#ffffffc0';
    for (const x of kind === 'snooker' ? [0, t.w / 4, t.w / 2 - BLACK] : [t.w / 4]) { g.beginPath(); g.arc(...at(x, 0), 0.07 * px, 0, 7); g.fill(); }
    for (const o of t.holes) {
      const [x, y] = at(o.x, o.y), r = o.r * m;
      g.fillStyle = '#070a1f'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      // A bin, faintly.
      g.save(); g.translate(x, y); g.scale(r / 30, r / 30); g.strokeStyle = '#5b6ab5'; g.lineWidth = 2.6; g.lineJoin = g.lineCap = 'round';
      g.beginPath(); g.moveTo(-11, -8); g.lineTo(11, -8); g.moveTo(-4, -8); g.lineTo(-4, -12); g.lineTo(4, -12); g.lineTo(4, -8); g.moveTo(-8.5, -8); g.lineTo(-7, 13); g.lineTo(7, 13); g.lineTo(8.5, -8); g.moveTo(-3, -3); g.lineTo(-2.5, 8); g.moveTo(3, -3); g.lineTo(2.5, 8); g.stroke(); g.restore();
    }
    const sheet = new Sheet(stage, c, 2 * X - 0.3, 2 * Z - 0.3);
    // The sheet is a little smaller than the wood, so its picture is too.
    if (!no('copy')) { const [k, q] = canvas(c.width, c.height), f = 0.15 * px; q.drawImage(c, f, f, c.width - 2 * f, c.height - 2 * f, 0, 0, k.width, k.height); g.drawImage(k, 0, 0); sheet.changed(); }
    this.parts.push(sheet);

    // The cushions wear the same cloth: their long sides in pieces of one unit, each with a part of it.
    const skins = new Atlas(1024, 2048, false, 8), sk = skins.add(dyed(wool, rubber)), sd = skins.add(dyed(wool, side)), s = new Shapes(stage, skins);
    const part = (a: Spot, high: number, w: number): Spot => ({ l: a.l, t: a.t, r: a.l + (a.r - a.l) * w, b: a.t + (a.b - a.t) * high });
    for (const l of t.lines) {
      const p = l.map(([x, y]) => [x * U, y * U]), n = p.length, mx = (p[0][0] + p[n - 1][0]) / 2, mz = (p[0][1] + p[n - 1][1]) / 2;
      for (let i = 0; i + 1 < n; i++) {
        const [a, b] = [p[i], p[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        let nx = -(b[1] - a[1]) / d, nz = (b[0] - a[0]) / d;
        if (nx * (mx - a[0]) + nz * (mz - a[1]) > 0) { nx = -nx; nz = -nz; }
        const parts = Math.max(1, Math.round(d / PIECE));
        for (let k = 0; k < parts; k++) {
          const at = (q: number): [number, number] => [a[0] + ((b[0] - a[0]) * q) / parts, a[1] + ((b[1] - a[1]) * q) / parts], u = at(k), v = at(k + 1), w = Math.min(1, d / parts / PIECE);
          this.face(s, [[u[0], 0, u[1]], [v[0], 0, v[1]], [v[0], NOSE, v[1]], [u[0], NOSE, u[1]]], [nx, 0, nz], part(sd, NOSE / PIECE, w));
          if (d > 5) { const o = out - 0.005; this.face(s, [[u[0], NOSE, u[1]], [v[0], NOSE, v[1]], [v[0] - nx * o, NOSE, v[1] - nz * o], [u[0] - nx * o, NOSE, u[1] - nz * o]], [0, 1, 0], part(sk, out / PIECE, w)); }
        }
      }
      // What is left at both ends, around the jaws.
      { const m = p.findIndex((_, i) => i + 1 < n && Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]) > 5), a = p[m], b = p[m + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]); let nx = -(b[1] - a[1]) / d, nz = (b[0] - a[0]) / d; if (nx * (mx - a[0]) + nz * (mz - a[1]) < 0) { nx = -nx; nz = -nz; }
        for (const [end, from, to] of [[a, 0, m], [b, m + 1, n - 1]] as [number[], number, number][]) { const back = [end[0] + nx * out, end[1] + nz * out], fan = [back, ...p.slice(from, to + 1)]; for (let i = 1; i + 1 < fan.length; i++) this.face(s, [fan[0], fan[i], fan[i + 1]].map((q) => [q[0], NOSE, q[1]]), [0, 1, 0], part(sk, 0.4, 0.4)); } }
    }
    if (!no('wood')) this.wood(s, t, W + out - 0.01, H + out - 0.01, X, Z);
    const dot = (x: number, z: number) => this.face(s, [[x - 0.1, WOOD + 0.02, z], [x, WOOD + 0.02, z + 0.1], [x + 0.1, WOOD + 0.02, z], [x, WOOD + 0.02, z - 0.1]], [0, 1, 0], SUN);
    for (let i = 1; i < 8; i++) if (i !== 4) for (const q of [-1, 1]) dot(-W + (2 * W * i) / 8, q * (H + 1.02));
    for (let i = 1; i < 4; i++) for (const q of [-1, 1]) dot(q * (W + 1.02), -H + (2 * H * i) / 4);
    s.box(-X + 0.5, -2.6, -Z + 0.5, 2 * X - 1, 2.55, 2 * Z - 1, '#1b2a8a', '#17247a', '#17247a', '#17247a', null);
    for (const x of [-1, 1]) for (const z of [-1, 1]) s.box(x * (X - 1.7) - 0.7, FLOOR, z * (Z - 1.7) - 0.7, 1.4, 5.5, 1.4, '#1b2a8a', '#17247a', '#17247a', '#17247a', null);
    s.weld();
    this.parts.push(s);
    const [f, h] = canvas(1024, 1024);
    h.fillStyle = '#2b3a93'; h.fillRect(0, 0, 1024, 1024); h.strokeStyle = '#3848ab'; h.lineWidth = 3;
    for (let i = 0; i <= 16; i++) { h.beginPath(); h.moveTo(i * 64, 0); h.lineTo(i * 64, 1024); h.moveTo(0, i * 64); h.lineTo(1024, i * 64); h.stroke(); }
    // The table's shadow on the floor.
    { const k = 1024 / 130, x = (65 - X + 1.2) * k, y = (65 - Z + 1.2) * k, w = 2 * X * k, d = 2 * Z * k;
      // Ring by ring and not with shadowBlur: that one takes the whole Android emulator down.
      h.lineWidth = 1;
      for (let r = no('ring') ? 34 : 0; r < 34; r++) { h.strokeStyle = `rgba(10,16,64,${1.38 / (1 + Math.exp(r * 0.13 + 0.7)) - 0.007})`; h.beginPath(); h.roundRect(x - r, y - r, w + 2 * r, d + 2 * r, r); h.stroke(); }
      h.fillStyle = '#1c2768'; h.fillRect(x, y, w, d); }
    const floor = new Sheet(stage, f, 130, 130);
    floor.at(0, FLOOR, 0);
    this.parts.push(floor);

    const same = kind === 'snooker' ? skin(1, true) : null;
    this.balls = new Balls(stage, t.r * U, Array.from({ length: 22 }, (_, i) => (no('balls') ? wool : same && i && i < YELLOW ? same : skin(i, kind === 'snooker'))), 0.55);
    this.parts.push(this.balls);
  }
  /** The frame: its inside follows the cushions and goes around the pockets, its outside is a rounded box. */
  private wood(s: Shapes, t: Table, ix: number, iz: number, X: number, Z: number): void {
    const inner: number[][] = [], outer: number[][] = [], P = Math.PI, R = 0.9;
    const add = (a: number[], b: number[]) => { inner.push(a); outer.push(b); };
    /** One corner and the side pocket after it, for each half. It is turned around for the other. */
    const half = (q: number) => {
      const corner = (sx: number, sz: number) => {
        const o = t.holes.find((k) => Math.sign(k.x) === sx && Math.sign(k.y) === sz)!, hx = Math.abs(o.x) * U, hz = Math.abs(o.y) * U, r = o.r * U, a = Math.acos((ix - hx) / r), n = 26;
        const pts: [number[], number[]][] = [];
        for (let i = 0; i <= n; i++) {
          // From the short side around to the long one.
          const w = -a + ((P / 2 + 2 * a) * i) / n, x = hx + r * Math.cos(w), z = hz + r * Math.sin(w), f = Math.max(0, Math.min(1, w / (P / 2)));
          const rim = w <= 0 ? [X, Math.min(z, Z - R)] : w >= P / 2 ? [Math.min(x, X - R), Z] : [X - R + R * Math.cos((f * P) / 2), Z - R + R * Math.sin((f * P) / 2)];
          pts.push([[sx * x, sz * z], [sx * rim[0], sz * rim[1]]]);
        }
        return pts;
      };
      const side = t.holes.find((k) => !k.x && Math.sign(k.y) === q)!, hz = Math.abs(side.y) * U, r = side.r * U, w0 = Math.asin((iz - hz) / r), long: [number[], number[]][] = [];
      for (let i = 0; i <= 20; i++) { const w = w0 + ((P - 2 * w0) * i) / 20, x = r * Math.cos(w); long.push([[q * x, q * (hz + r * Math.sin(w))], [q * x, q * Z]]); }
      for (const [a, b] of corner(q, q)) add(a, b);
      for (const [a, b] of long) add(a, b);
      for (const [a, b] of corner(-q, q).reverse()) add(a, b);
    };
    half(1); half(-1);
    const n = inner.length;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, [a, b, c, d] = [inner[i], inner[k], outer[k], outer[i]];
      this.face(s, [[a[0], WOOD, a[1]], [b[0], WOOD, b[1]], [c[0], WOOD, c[1]]], [0, 1, 0], INK);
      this.face(s, [[a[0], WOOD, a[1]], [c[0], WOOD, c[1]], [d[0], WOOD, d[1]]], [0, 1, 0], INK);
      const wall = (p: number[], q: number[], low: number, sign: number, colour: string) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 1e-6) return; const u = [(-(q[1] - p[1]) / l) * sign, 0, ((q[0] - p[0]) / l) * sign]; this.face(s, [[p[0], low, p[1]], [q[0], low, q[1]], [q[0], WOOD, q[1]], [p[0], WOOD, p[1]]], u, colour); };
      wall(a, b, -0.4, 1, '#0b1034'); wall(d, c, -1, -1, INK);
    }
    // A steel rim around every pocket.
    for (const o of t.holes) {
      const x = o.x * U, z = o.y * U, r = o.r * U, mid = Math.atan2(o.x ? Math.sign(o.y) : o.y, Math.sign(o.x)), span = o.x ? 1.9 : 1.45;
      for (let i = 0; i < 24; i++) { const p = (k: number, q: number) => { const w = mid - span + (2 * span * k) / 24; return [x + q * Math.cos(w), WOOD + 0.015, z + q * Math.sin(w)]; }; this.face(s, [p(i, r), p(i + 1, r), p(i + 1, r + 0.12), p(i, r + 0.12)], [0, 1, 0], STEEL); }
    }
  }
  private invite(who: string[], w: number, h: number): void {
    const W = (w / 2) * U, H = (h / 2) * U, places = [[W + 13, -H * 0.75], [-W * 0.4, -H - 15], [W + 15, H * 0.7], [W * 0.62, -H - 17], [-W - 14, -H * 0.5], [W * 0.35, H + 16], [-W - 15, H * 0.8], [-W * 0.62, H + 15]];
    this.people = who.slice(0, places.length).map((k, i) => ({ spot: this.faces.get(k)!, x: places[i][0], z: places[i][1], tall: 17 + (i % 3), right: false }));
  }

  // ---- the camera ------------------------------------------------------------------------------------
  resize(w: number, h: number): void { this.w = w; this.h = h; this.stage.resize(w, h); this.fresh = true; }
  get upright(): boolean { const i = this.insets; return this.h - i.t - i.b > this.w - i.l - i.r; }
  private above(): Eye {
    const { w, h, insets: i, t, upright } = this, fw = Math.max(50, w - i.l - i.r), fh = Math.max(50, h - i.t - i.b), long = t.w * U + 2 * EDGE, wide = t.h * U + 2 * EDGE;
    const s = (this.scale = Math.min(fw / (upright ? wide : long), fh / (upright ? long : wide))), fov = 26, y = h / 2 / (s * Math.tan((fov * Math.PI) / 360));
    // The middle of the free part of the window, not of the window.
    const ox = (i.l - i.r) / 2 / s, oy = (i.t - i.b) / 2 / s;
    return upright ? { x: oy, y, z: -ox, yaw: Math.PI / 2, pitch: -Math.PI / 2, fov } : { x: -ox, y, z: -oy, yaw: 0, pitch: -Math.PI / 2, fov };
  }
  private behind(): Eye {
    const { follow: f } = this, tall = this.h > this.w, far = ((tall ? 7.5 : 6) + f.tilt * 5) * f.back, c = Math.cos(f.tilt), a = f.angle;
    return { x: f.x * U - Math.cos(a) * far * c, y: 0.4 + far * Math.sin(f.tilt), z: f.y * U - Math.sin(a) * far * c, yaw: a + Math.PI / 2, pitch: -f.tilt * 0.86 + (tall ? 0.02 : 0.1), fov: tall ? 66 : 50 };
  }
  /** The place on the cloth, in metres, under a point of the window. */
  ground(px: number, py: number): [number, number] | null {
    const e = this.eye, k = Math.tan((e.fov * Math.PI) / 360), x = ((px / this.w) * 2 - 1) * k * (this.w / this.h), y = (1 - (py / this.h) * 2) * k;
    // Through the lens, then tipped and turned as the camera is.
    const cp = Math.cos(e.pitch), sp = Math.sin(e.pitch), vy = y * cp + sp, f = cp - y * sp, cy = Math.cos(e.yaw), sy = Math.sin(e.yaw);
    if (vy > -0.01) return null;
    const dx = x * cy + f * sy, dz = x * sy - f * cy, q = (e.y - this.t.r * U) / -vy;
    return [(e.x + dx * q) / U, (e.z + dz * q) / U];
  }
  spot(x: number, y: number): [number, number] | null { return this.stage.spot(x * U, this.t.r * U, y * U); }
  /** Where the camera is without a delay, for a new frame. */
  jump(): void { this.fresh = true; }

  // ---- one picture --------------------------------------------------------------------------------------
  sink(b: Ball, hole: number): void { this.sinking.set(b.id, { t: 0, x: b.x, y: b.y, vx: b.vx, vy: b.vy, hole }); }
  /** Lays the numbers of a new rack anyhow, and those of the next. */
  scatter(random: () => number): void { for (let i = 0; i < 22; i++) this.balls.lay(i, random() * 6.3, random() * 6.3); }

  draw(p: Picture, dt: number): void {
    const { stage, balls, flat, lines, t } = this, r = p.radius * U, near = (a: number, k: number) => a * (1 - Math.exp(-dt * k));
    // The camera glides after the white one, and turns with the aim at once.
    const f = this.follow, turn = p.behind.angle + p.behind.turned - f.angle, short = turn - Math.round(turn / (Math.PI * 2)) * Math.PI * 2, all = this.fresh ? 1 : 0;
    const moved = Math.hypot(p.behind.x - f.x, p.behind.y - f.y) > 0.002;
    f.x += all ? p.behind.x - f.x : near(p.behind.x - f.x, 5); f.y += all ? p.behind.y - f.y : near(p.behind.y - f.y, 5);
    f.angle += all || (!moved && Math.abs(short) < 0.12) ? short : near(short, moved ? 5 : 12);
    f.back += all ? p.behind.back - f.back : near(p.behind.back - f.back, 12);
    f.tilt += all ? p.tilt - f.tilt : near(p.tilt - f.tilt, 12);
    const want = this.deep ? 1 : 0;
    this.depth = all ? want : want > this.depth ? Math.min(want, this.depth + dt * 1.8) : Math.max(want, this.depth - dt * 1.8);
    this.fresh = false;
    const k = this.depth * this.depth * (3 - 2 * this.depth), a = this.above(), b = this.behind(), way = b.yaw - a.yaw, yaw = way - Math.round(way / (Math.PI * 2)) * Math.PI * 2, mix = (u: number, v: number) => u + (v - u) * k;
    this.eye = { x: mix(a.x, b.x), y: mix(a.y, b.y), z: mix(a.z, b.z), yaw: a.yaw + yaw * k, pitch: mix(a.pitch, b.pitch), fov: mix(a.fov, b.fov) };
    stage.look(this.eye);

    flat.begin(); lines.begin();
    const seen = new Set<number>();
    for (const o of p.balls) {
      if (!o.on) continue;
      seen.add(o.id);
      this.sinking.delete(o.id);
      balls.at(o.id, o.x * U, r, o.y * U);
      // Seen from above the table is a mirror picture of the sums, so spins turn the other way.
      balls.roll(o.id, -o.wx, -o.wz, -o.wy, dt);
      flat.put({ x: o.x * U - 0.05, y: 0.02, z: o.y * U + 0.07, w: r * 2.7, h: r * 2.7, spot: this.shade });
    }
    for (const [id, o] of this.sinking) {
      o.t += dt;
      const h = t.holes[o.hole], q = Math.min(1, o.t * 9);
      if (o.t > 0.3) { this.sinking.delete(id); continue; }
      seen.add(id);
      o.x += (h.x - o.x) * q * 0.5; o.y += (h.y - o.y) * q * 0.5;
      balls.at(id, o.x * U, r - o.t * o.t * 45 - o.t * 1.2, o.y * U);
    }
    for (let i = 0; i < 22; i++) if (!seen.has(i)) balls.hide(i);
    for (const o of p.rings) flat.put({ x: o.x * U, y: 0.035, z: o.y * U, w: r * (o.hot ? 3.1 : 2), h: r * (o.hot ? 3.1 : 2), spot: o.hot ? this.hot : this.ring });
    const g = p.guide;
    if (g) {
      const thick = Math.max(0.045, 1.6 / Math.max(8, this.scale)) * (this.deep ? 0.9 : 1), path = (l: [number, number][], c: string) => { for (let i = 0; i + 1 < l.length; i++) lines.beam(l[i][0] * U, 0.05, l[i][1] * U, l[i + 1][0] * U, 0.05, l[i + 1][1] * U, thick, c); };
      path(g.white, '#ffffff'); path(g.object, SUN);
      if (g.ghost) flat.put({ x: g.ghost[0] * U, y: 0.04, z: g.ghost[1] * U, w: r * 2, h: r * 2, spot: this.ring });
    }
    lines.end(); flat.end();

    const c = p.cue;
    this.cue.visible = !!c;
    if (c) {
      // High enough at the back to get over the cushion.
      const dx = -Math.cos(c.angle), dy = -Math.sin(c.angle), room = Math.min(dx ? (Math.sign(dx) * (t.w / 2) - c.x) / dx : 99, dy ? (Math.sign(dy) * (t.h / 2) - c.y) / dy : 99) * U;
      const lift = Math.max(0.045, Math.min(0.5, Math.atan2(WOOD + 0.2 - r, Math.max(0.3, room + 0.2)))), back = r + 0.12 + c.back * U, side = c.side * r * 0.5;
      this.cue.aim(c.angle + Math.PI / 2, -lift);
      this.cue.at(c.x * U + dx * back * Math.cos(lift) - Math.sin(c.angle) * side, r + c.high * r * 0.5 + back * Math.sin(lift), c.y * U + dy * back * Math.cos(lift) + Math.cos(c.angle) * side);
    }

    this.crowd.begin();
    if (k > 0.05) for (const o of this.people) {
      const ex = o.x - this.eye.x, ez = o.z - this.eye.z, far = Math.hypot(ex, ez);
      if (far > 24) this.crowd.put({ x: o.x, y: FLOOR, z: o.z, w: (o.tall * 58) / 68, h: o.tall, spot: o.spot, turn: Math.atan2(-ex, -ez) });
    }
    this.crowd.end();
    stage.render();
  }
}
