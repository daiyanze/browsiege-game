// What lies on the cloth: the wall, what was thrown, what was laid open and what the others hold. Every tile is a small box on the table of table.ts, seen from the same place as the table itself.
// Everybody's tiles look at who they belong to. It is one canvas, drawn anew only when something on it changes. My own hand is not here: those are buttons, see page.html.
import { opened, sheet, type P } from '../../../shared/content/table';
import type { Seats } from '../../../shared/content/seats';
import { faceOf } from './face';
import type { Meld } from './rules';
import { kindOf, type Tile } from './tiles';

/** A tile on the table: 1 wide, so high and so thick. */
const H = 4 / 3, D = 0.6;
/** Between two rows, between a river and the wall, and between the wall and who sits behind it. */
const GAP = 0.05, AIR = 0.5, BACK = 0.55;
/** As many fit in a river before it gets smaller. */
const RIVER = 21;
/** The sides of a tile: ivory in front, green at the back, each as seen from above, from the front and from the side. */
const IVORY = ['#fffaf0', '#e6d9b8', '#d3c39b'], GREEN = ['#1fae86', '#118262', '#0c684e'], EDGE = '#141b4d';

/** What is to be seen of one place at the table. -1 is a tile nobody may see. */
export interface Place { river: readonly Tile[]; melds: readonly (Pick<Meld, 't'> & { tiles: readonly Tile[] })[]; hand: readonly Tile[]; open: boolean }
export interface View { places: Place[]; wall: number; /** The one that was thrown last. */ last: Tile; lang: string }
/** One tile, where its middle stands on the cloth, how high above it, and what it is: lying, or standing with its face to its owner. */
interface Box3 { p: number; what: 'river' | 'meld' | 'hand' | 'wall'; c: Tile; x: number; y: number; z: number; s: number; stands: boolean }
/** How the rows are shared out. Lengths are in tiles. */
interface Plan { c: number; wide: number; rows: number; long: number; deep: number; core: number; /** What an upright table has to spare, above and below the rivers. */ spare: number; wall: boolean }

/** To the right of who sits there, and towards them. */
const WAYS = [{ u: [1, 0], v: [0, 1] }, { u: [0, -1], v: [1, 0] }, { u: [-1, 0], v: [0, -1] }, { u: [0, 1], v: [-1, 0] }];

export class Board {
  private readonly canvas = document.getElementById('board') as HTMLCanvasElement;
  private readonly root = document.getElementById('table')!;
  private view: View | null = null;
  private readonly faces = new Map<string, HTMLCanvasElement>();
  /** A tile on its way from a hand to the river. */
  private fly: { c: Tile; p: number; t: number } | null = null;
  /** How it was shared out, and every tile with its corners on the screen, for the tests. */
  plan: Plan | null = null;
  drawn: (Box3 & { top: P[]; all: P[] })[] = [];
  constructor(private readonly scene: Seats) { new ResizeObserver(() => this.draw()).observe(this.root); }

  show(view: View): void { this.view = view; this.draw(); }
  /** This one has just been thrown. */
  throw(p: number, c: Tile): void { this.fly = { p, c, t: 0 }; }
  still(): void { this.fly = null; }
  tick(dt: number): void { const was = !!this.fly; if (this.fly && (this.fly.t += dt / 0.2) >= 1) this.fly = null; if (was || this.scene.leaning) this.draw(); }

  /** The largest tiles with which everything has its place between the far edge and my hand. */
  private share(half: number, long: number): Plan {
    let best: Plan | null = null;
    for (const wall of [true, false]) {
      for (let wide = 6; wide <= 12; wide++) for (let rows = 2; rows <= 4; rows++) for (let deep = 2; deep <= 4; deep++) {
        if (wide * rows < RIVER) continue;
        const line = H + GAP, w = wall ? H + AIR : 0.2, core = Math.max(2.3, Math.ceil(RIVER / deep) - 2 * rows * line), tall = H + BACK + 2 * w + 2 * rows * line + core + 0.3, across = wide / 2 + 0.35 + deep * line + w + BACK + H;
        const c = Math.min(long / tall, half / across);
        if (!best || c > best.c) {
          const rest = Math.max(0, long / c - tall), more = Math.min(2.5, rest * 0.4);
          best = { c, wide, rows, deep, core: core + more, spare: (rest - more) / 2, wall, long: Math.floor(core + more + 2 * rows * line) };
        }
      }
      // On small screens the tiles matter more than the wall. How many are left is in the middle anyway.
      if (best!.c >= 15) break;
      if (wall) best = null;
    }
    return best!;
  }
  /** Places everything. x and y are on the table, from its middle. */
  private lay(v: View, half: number, from: number, to: number): { boxes: Box3[]; mid: P } {
    const plan = (this.plan = this.share(half, to - from)), { c, wide, rows, deep, core, spare, wall } = plan, line = H + GAP, out: Box3[] = [];
    const mid = { x: 0, y: from + (H + BACK + (wall ? H + AIR : 0.2) + spare + rows * line + core / 2) * c };
    const put = (p: number, u: number, d: number, b: Omit<Box3, 'p' | 'x' | 'y'>): void => { const w = WAYS[p]; out.push({ ...b, p, x: mid.x + (w.u[0] * u + w.v[0] * d) * c, y: mid.y + (w.u[1] * u + w.v[1] * d) * c }); };
    const side = (p: number) => p % 2 === 1, near = (p: number) => (side(p) ? wide / 2 + 0.35 : core / 2), ranks = (p: number) => (side(p) ? deep : rows), run = (p: number) => (side(p) ? plan.long : wide);
    v.places.forEach((a, p) => {
      // What was thrown: from the middle towards who threw it, each row from their left.
      let s = 1;
      while (Math.floor(run(p) / s) * Math.floor(ranks(p) / s + 0.01) < a.river.length) s -= 0.04;
      const n = Math.floor(run(p) / s);
      a.river.forEach((t, i) => put(p, ((i % n) + 0.5 - n / 2) * s, near(p) + (Math.floor(i / n) * line + line / 2) * s, { what: 'river', c: t, z: 0, s, stands: false }));
      if (!p) return;
      // What they hold, and to the right of it what they have laid open. Those beside the table have less room.
      const reach = side(p) ? (to - from) / c - 0.5 : (2 * half) / c - 2 * (H + BACK) - 0.6, held = a.hand.length, laid = a.melds.reduce((k, m) => k + m.tiles.length, 0), gaps = a.melds.length * 0.3;
      const hs = Math.min(1, side(p) ? Math.max(0.55, Math.min(0.86, (reach - gaps) / (held + laid * 1.1))) : (reach - gaps) / (held + laid)), ms = Math.min(1, laid ? (reach - gaps - held * hs) / laid : 1);
      const away = side(p) ? half / c - H / 2 : (mid.y - from) / c - H / 2, mitte = side(p) ? (WAYS[p].u[1] * ((from + to) / 2 - mid.y)) / c : 0;
      let at = mitte - (held * hs + laid * ms + gaps) / 2;
      for (const t of a.hand) { put(p, at + hs / 2, away, { what: 'hand', c: t, z: 0, s: hs, stands: !a.open }); at += hs; }
      for (const m of a.melds) { at += 0.3; for (const t of m.tiles) { put(p, at + ms / 2, away, { what: 'meld', c: t, z: 0, s: ms, stands: false }); at += ms; } }
    });
    if (wall) {
      // Two high and all around, taken away from one end. The first place is on my right.
      const far = (p: number) => near(p) + ranks(p) * line + AIR + H / 2 + (side(p) ? 0 : spare), broad = (p: number) => (side(p) ? core + 2 * rows * line + 2 * spare + AIR : 2 * (far(1) + H / 2)), stacks = [0, 3, 2, 1].flatMap((p) => { const n = Math.floor(broad(p)); return Array.from({ length: n }, (_, i) => [p, (n - 1) / 2 - i]); });
      const need = Math.ceil(v.wall / 2), s = Math.min(1, stacks.length / Math.max(1, need));
      for (let i = 0; i < v.wall; i++) { const [p, u] = stacks[Math.min(stacks.length - 1, need - 1 - (i >> 1))] ?? [0, 0]; put(p, u, far(p), { what: 'wall', c: -1, z: (i % 2) * D, s: Math.max(s, 0.99), stands: false }); }
    }
    return { boxes: out, mid };
  }

  /** The picture of a face, as wide as this many dots. Small ones have the large number. */
  private face(c: Tile, lang: string, w: number, small: boolean): HTMLCanvasElement | null {
    const k = kindOf(c), key = `${k} ${lang} ${w} ${+small}`, known = this.faces.get(key);
    if (known) return known;
    const img = faceOf(k, lang, small, () => this.draw());
    if (!img) return null;
    if (this.faces.size > 300) this.faces.clear();
    const [s, x] = sheet(w, Math.round(w * H));
    x.drawImage(img, 0, 0, s.width, s.height);
    this.faces.set(key, s);
    return s;
  }

  draw(): void {
    const v = this.view, g = this.scene.ground;
    if (!v || !g || !this.root.clientWidth) return;
    const screen = (x: number, y: number, z: number): P => { const q = g.put({ x, y }, z); return { x: g.x + q.x, y: g.y + q.y }; };
    // My hand begins where #pile ends. That height on the screen is this far down the table.
    const end = (this.root.querySelector('#pile') as HTMLElement).getBoundingClientRect().bottom - this.root.getBoundingClientRect().top - g.y, to = Math.min(g.b - g.rim, (end * g.far) / (g.far * g.sin + end * g.cos)), { boxes, mid } = this.lay(v, g.a - g.rim - 4, -g.b + g.rim + 3, to), c = this.plan!.c;
    const x = opened(this.canvas, this.root), dpr = this.canvas.width / this.root.clientWidth, sprite = Math.ceil(c * 1.15 * dpr), thin = Math.max(0.6, c * 0.03), small = c < 27;
    const trace = (pts: P[]): void => { x.beginPath(); for (const q of pts) x.lineTo(q.x, q.y); x.closePath(); };
    // The sign in the middle has what is free between the lower edge of the far river and the upper sides of mine.
    const core = document.getElementById('core')!, half = (this.plan!.core / 2) * c, high = screen(mid.x, mid.y - half, 0).y, low = screen(mid.x, mid.y + half, D * c).y;
    Object.assign(core.style, { left: `${screen(mid.x, mid.y, 0).x}px`, top: `${(high + low) / 2}px`, width: `${Math.min(150, (this.plan!.wide - 1) * c)}px`, height: `${Math.min(64, low - high - Math.max(3, c * 0.16))}px` });
    core.style.setProperty('--n', `${Math.min(28, (low - high) * 0.7)}px`);
    // A call is heard from where its tiles lie.
    WAYS.forEach((w, p) => { const d = p % 2 ? this.plan!.wide / 2 + 0.35 + (this.plan!.deep * H) / 2 : this.plan!.core / 2 + (this.plan!.rows * H) / 2, q = screen(mid.x + w.v[0] * d * c, mid.y + w.v[1] * d * c, 0), e = document.getElementById(`spot${p}`)!; e.style.left = `${q.x}px`; e.style.top = `${q.y}px`; });
    if (this.fly) {
      const f = this.fly, b = boxes.find((e) => e.what === 'river' && e.c === f.c), k = 1 - (1 - f.t) ** 2, w = WAYS[f.p];
      if (b) { b.x += w.v[0] * c * 5 * (1 - k); b.y += w.v[1] * c * 4 * (1 - k); b.z = Math.sin(Math.PI * k) * 1.2 + (1 - k); }
    }
    // The far ones first, then from the edges to the middle, then what lies on top.
    boxes.sort((a, b) => a.y - b.y || Math.abs(b.x) - Math.abs(a.x) || a.z - b.z);
    const sizes = (b: Box3) => { const w = b.s * c * 0.985, h = (b.stands ? D : H) * b.s * c * (b.stands ? 1 : 0.985), t = b.p % 2 === 1; return { hx: (t ? h : w) / 2, hy: (t ? w : h) / 2, tall: (b.stands ? H : D) * b.s * c, z: b.z * c }; };
    x.fillStyle = '#00140c59';
    for (const b of boxes) if (!b.z || b.what === 'river') { const { hx, hy } = sizes(b), k = c * 0.16; trace([screen(b.x - hx - k * 0.4, b.y - hy, 0), screen(b.x + hx + k, b.y - hy, 0), screen(b.x + hx + k, b.y + hy + k, 0), screen(b.x - hx - k * 0.4, b.y + hy + k, 0)]); x.fill(); }
    x.lineJoin = 'round';
    /** A box with its upper side and whichever of its sides can be seen. */
    const block = (x0: number, y0: number, x1: number, y1: number, z0: number, z1: number, skin: string[]): P[] => {
      const at = (z: number) => [screen(x0, y0, z), screen(x1, y0, z), screen(x1, y1, z), screen(x0, y1, z)], low = at(z0), top = at(z1);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4, q = [top[i], top[j], low[j], low[i]];
        if ((q[1].x - q[0].x) * (q[3].y - q[0].y) - (q[1].y - q[0].y) * (q[3].x - q[0].x) >= 0) continue;
        trace(q); x.fillStyle = skin[i % 2 ? 2 : 1]; x.fill();
      }
      trace(top); x.fillStyle = skin[0]; x.fill();
      return [...top, ...low];
    };
    this.drawn = boxes.map((b) => {
      const { hx, hy, tall, z } = sizes(b), x0 = b.x - hx, x1 = b.x + hx, y0 = b.y - hy, y1 = b.y + hy, [vx, vy] = WAYS[b.p].v, up = b.c >= 0, cut = 0.42;
      let all: P[];
      // The outline goes around the whole of it, under its sides.
      const hull = (pts: P[]): void => { trace(round(pts)); x.strokeStyle = EDGE; x.lineWidth = thin * 2.4; x.stroke(); };
      const corners = [0, tall].flatMap((h) => [screen(x0, y0, z + h), screen(x1, y0, z + h), screen(x1, y1, z + h), screen(x0, y1, z + h)]);
      hull(corners);
      if (b.stands) {
        // Ivory towards its owner, green towards the middle. The farther half comes first.
        const part = (front: boolean) => { const a = front ? 1 - 2 * (1 - cut) : -1, e = front ? 1 : 1 - 2 * (1 - cut), r = (m: number, h: number, w: number, k: number) => (w ? m + h * w * k : 0), xs = vx ? [r(b.x, hx, vx, a), r(b.x, hx, vx, e)].sort((p, q) => p - q) : [x0, x1], ys = vy ? [r(b.y, hy, vy, a), r(b.y, hy, vy, e)].sort((p, q) => p - q) : [y0, y1]; return block(xs[0], ys[0], xs[1], ys[1], z, z + tall, front ? IVORY : GREEN); };
        const first = vy ? vy < 0 : vx * b.x > 0;
        all = [...part(first), ...part(!first)];
      } else {
        const m = z + tall * (up ? cut : 1 - cut);
        all = [...block(x0, y0, x1, y1, z, m, up ? GREEN : IVORY), ...block(x0, y0, x1, y1, m, z + tall, up ? IVORY : GREEN)];
      }
      const top = corners.slice(4);
      if (up && !b.stands) {
        // The corner at the upper left for who it belongs to, then the next ones clockwise.
        const [a, r, , l] = [0, 1, 2, 3].map((i) => top[(i + [0, 3, 2, 1][b.p]) % 4]), pic = this.face(b.c, v.lang, sprite, small);
        if (pic) { x.save(); x.transform((r.x - a.x) / pic.width, (r.y - a.y) / pic.width, (l.x - a.x) / pic.height, (l.y - a.y) / pic.height, a.x, a.y); x.drawImage(pic, pic.width * 0.05, pic.height * 0.04, pic.width * 0.9, pic.height * 0.92); x.restore(); }
      }
      trace(top); x.lineWidth = thin; x.strokeStyle = '#141b4d66'; x.stroke();
      return { ...b, top, all };
    });
    const last = this.drawn.find((b) => b.what === 'river' && b.c === v.last);
    if (last) { x.save(); trace(last.top); x.lineWidth = Math.max(2.5, c * 0.11); x.strokeStyle = '#ffd43b'; x.shadowColor = '#ffd43b'; x.shadowBlur = c * 0.5 * dpr; x.stroke(); x.restore(); }
  }
}
/** The line around these points. */
function round(pts: P[]): P[] {
  const s = [...pts].sort((a, b) => a.x - b.x || a.y - b.y), turn = (o: P, a: P, b: P) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const half = (l: P[]) => { const r: P[] = []; for (const p of l) { while (r.length > 1 && turn(r[r.length - 2], r[r.length - 1], p) <= 0) r.pop(); r.push(p); } return r.slice(0, -1); };
  return [...half(s), ...half(s.reverse())];
}
