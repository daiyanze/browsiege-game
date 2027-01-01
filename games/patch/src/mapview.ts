// The map on the screen: the land, the grey of what has not loaded, who stands where and who is walking.
import { around } from '../../../shared/content/paint';
import { D, FOE, INK, ME, SUN, canvas, drawHero, drawUnit, flagOf, flagPic, greyPic, landPic, nodePic, stamp, townPic } from './art';
import type { HeroId, UnitId } from './data';
import type { Game } from './rules';
import { BODY, BRIDGE, DARK, H, ROAD, TILES, W, WATER, apart, tile, xOf, yOf, type Node } from './world';

export interface Way { path: number[]; today: number; kind: 'go' | 'foe' }
interface Walk { hero: HeroId; path: number[]; i: number; t: number; pace: number; done: () => void }
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC",system-ui,sans-serif';

export class MapView {
  cam = { x: 0, y: 0 };
  /** Page pixels to a dot. */
  s = 3;
  /** What of the canvas is not covered: left, top, right, bottom. */
  room = [0, 0, 100, 100];
  walk: Walk | null = null;
  /** What was taken but is still there until the hero has come to it. */
  ghosts: Node[] = [];
  private land: HTMLCanvasElement;
  private grey = greyPic();
  private fog: HTMLCanvasElement;
  private f: CanvasRenderingContext2D;
  private known = -1;
  private flips = new Map<HeroId, boolean>();
  private t = 0;
  constructor(public game: Game) { this.land = landPic(game.g.world); [this.fog, this.f] = canvas(W * D, H * D); }

  get human() { return this.game.g.human; }
  private get seen() { return this.game.g.players[this.human].seen; }
  fit(room: number[]): void { this.room = room; const w = room[2] - room[0], h = room[3] - room[1]; if (!this.sized) { this.s = Math.max(2.5, Math.min(3.6, Math.sqrt(w * h) / 270)); this.sized = true; } this.hold(); }
  private sized = false;
  zoom(k: number, x: number, y: number): void { const a = this.dot(x, y), least = Math.max(1.3, (this.room[2] - this.room[0]) / (W * D)); this.s = Math.max(least, Math.min(5, this.s * k)); const b = this.dot(x, y); this.cam.x += a.x - b.x; this.cam.y += a.y - b.y; this.hold(); }
  /** Keeps the page in sight, with a little room around it. */
  hold(): void { const [l, t, r, b] = this.room, hw = (r - l) / 2 / this.s, hh = (b - t) / 2 / this.s, pad = 12; const lim = (v: number, half: number, all: number) => (half * 2 > all + pad * 2 ? all / 2 : Math.max(half - pad, Math.min(all + pad - half, v))); this.cam.x = lim(this.cam.x, hw, W * D); this.cam.y = lim(this.cam.y, hh, H * D); }
  private get mid() { return { x: (this.room[0] + this.room[2]) / 2, y: (this.room[1] + this.room[3]) / 2 }; }
  dot(x: number, y: number) { return { x: this.cam.x + (x - this.mid.x) / this.s, y: this.cam.y + (y - this.mid.y) / this.s }; }
  tileAt(x: number, y: number): number { const p = this.dot(x, y), a = Math.floor(p.x / D), b = Math.floor(p.y / D); return a < 0 || b < 0 || a >= W || b >= H ? -1 : tile(a, b); }
  /** The middle of a tile on the page. */
  spot(t: number) { return { x: this.mid.x + (xOf(t) * D + D / 2 - this.cam.x) * this.s, y: this.mid.y + (yOf(t) * D + D / 2 - this.cam.y) * this.s }; }
  center(t: number): void { if (t < 0) return; this.cam.x = xOf(t) * D + D / 2; this.cam.y = yOf(t) * D + D / 2; this.hold(); }
  /** Brings a tile in, only as far as needed. */
  show(t: number, edge = 90): void { if (t < 0) return; const p = this.spot(t), [l, tp, r, b] = this.room, e = Math.min(edge, (r - l) / 4, (b - tp) / 4); this.cam.x += (Math.min(0, p.x - l - e) + Math.max(0, p.x - r + e)) / this.s; this.cam.y += (Math.min(0, p.y - tp - e) + Math.max(0, p.y - b + e)) / this.s; this.hold(); }

  start(hero: HeroId, from: number, path: number[], pace: number, done: () => void): void { this.walk = { hero, path: [from, ...path], i: 0, t: 0, pace, done }; }
  /** Where a hero is just now, in tiles. */
  private place(id: HeroId, at: number): { x: number; y: number; step: number } {
    const w = this.walk;
    if (w?.hero !== id) return { x: xOf(at), y: yOf(at), step: 0 };
    const a = w.path[w.i], b = w.path[Math.min(w.path.length - 1, w.i + 1)];
    if (xOf(b) !== xOf(a)) this.flips.set(id, xOf(b) < xOf(a));
    return { x: xOf(a) + (xOf(b) - xOf(a)) * w.t, y: yOf(a) + (yOf(b) - yOf(a)) * w.t, step: 1 + (Math.floor(this.t * 9) % 2) };
  }
  update(dt: number, follow: boolean): void {
    this.t += dt;
    const w = this.walk;
    if (!w) return;
    w.t += dt / w.pace;
    while (w.t >= 1 && w.i < w.path.length - 1) { w.t--; w.i++; }
    if (follow) { const p = this.place(w.hero, 0), k = 1 - Math.exp(-dt * 7); this.cam.x += (p.x * D + D / 2 - this.cam.x) * k; this.cam.y += (p.y * D + D / 2 - this.cam.y) * k; this.hold(); }
    if (w.i >= w.path.length - 1) { this.walk = null; w.done(); }
  }

  private clear(): void {
    const seen = this.seen, n = seen.reduce((a, b) => a + b, 0);
    if (n === this.known) return;
    this.known = n;
    const { f } = this;
    f.clearRect(0, 0, W * D, H * D);
    for (let t = 0; t < TILES; t++) if (!seen[t]) { const x = xOf(t) * D, y = yOf(t) * D; f.drawImage(this.grey, x, y, D, D, x, y, D, D); f.fillStyle = '#b8bfca'; if (xOf(t) && seen[t - 1]) f.fillRect(x, y, 1, D); if (xOf(t) < W - 1 && seen[t + 1]) f.fillRect(x + D - 1, y, 1, D); if (t >= W && seen[t - W]) f.fillRect(x, y, D, 1); if (t < TILES - W && seen[t + W]) f.fillRect(x, y + D - 2, D, 2); }
  }

  draw(c: CanvasRenderingContext2D, o: { sel: HeroId | null; cursor: number; way: Way | null; many: (n: number) => string }): void {
    this.clear();
    const { game: { g }, s, seen } = this, { mid } = this, x0 = mid.x - this.cam.x * s, y0 = mid.y - this.cam.y * s, wd = g.world;
    c.fillStyle = '#c9ced8'; around(c, x0, y0, W * D * s, H * D * s);
    c.imageSmoothingEnabled = false;
    c.drawImage(this.land, x0, y0, W * D * s, H * D * s);
    const X = (tx: number) => x0 + (tx * D + D / 2) * s, Y = (ty: number) => y0 + (ty * D + D - 1) * s;
    const sight = (t: number) => { const x = X(xOf(t)), y = Y(yOf(t)); return x > -80 * s && y > -20 * s && x < this.w + 80 * s && y < this.h + 70 * s; };
    const list: { y: number; go: () => void }[] = [], front = new Set<number>();
    const add = (t: number, go: () => void, dy = 0, tall = false) => { list.push({ y: yOf(t) + dy, go }); if (tall) for (const i of [-1, 0, 1]) { const x = xOf(t) + i, y = yOf(t) + 1; if (x >= 0 && x < W && y < H && wd.block[tile(x, y)] && wd.block[tile(x, y)] !== BODY) front.add(tile(x, y)); } };
    const pic = (p: HTMLCanvasElement, tx: number, ty: number) => c.drawImage(p, X(tx) - (p.width / 2) * s, Y(ty) - (p.height - 4) * s, p.width * s, p.height * s);
    // Its way, below everybody.
    if (o.way) o.way.path.forEach((t, i) => { if (i === o.way!.path.length - 1) return; const x = X(xOf(t)), y = Y(yOf(t)) - 7 * s; c.fillStyle = INK; c.fillRect(x - 3 * s, y - 3 * s, 6 * s, 6 * s); c.fillStyle = i < o.way!.today ? '#5dff7a' : '#ffb03a'; c.fillRect(x - 2 * s, y - 2 * s, 4 * s, 4 * s); });
    for (const t of g.towns) if (seen[t.at] || seen[t.at - W] || seen[t.at + 1]) add(t.at, () => pic(townPic(t.kind, flagOf(t.side, g.human)!), xOf(t.at), yOf(t.at)), -0.2);
    for (const n of [...wd.nodes, ...this.ghosts]) if (seen[n.at] && sight(n.at)) {
      if (n.k === 'foe') add(n.at, () => { const x = X(xOf(n.at)), y = Y(yOf(n.at)); c.fillStyle = '#0003'; c.beginPath(); c.ellipse(x, y, 7 * s, 2 * s, 0, 0, 7); c.fill(); drawUnit(c, n.unit as UnitId, x, y + s, 21 * s, 21 * s, Math.floor(this.t * 1.6 + n.id) % 4 === 1 ? 1 : 0, xOf(n.at) > W / 2, 1.5 * (s / 3)); this.tag(c, o.many(n.n), x, y + 4.5 * s, '#fff8e6', INK, Math.max(11, 4.2 * s)); });
      else add(n.at, () => pic(nodePic(n, g.human)!, xOf(n.at), yOf(n.at)), -0.1);
    }
    for (const h of g.heroes) if (!h.rest) {
      const p = this.place(h.id, h.at), near = tile(Math.round(p.x), Math.round(p.y));
      if (h.side !== g.human && !seen[near]) continue;
      add(near, () => {
        const x = X(p.x), y = Y(p.y) - 1 * s, flip = this.flips.get(h.id) ?? h.side === 1, k = s * 0.36;
        c.fillStyle = h.id === o.sel ? '#ffcf33cc' : '#0004'; c.beginPath(); c.ellipse(x, y, 9 * s, 3 * s, 0, 0, 7); c.fill();
        const fl = flagPic(flagOf(h.side, g.human)!); c.drawImage(fl, x + (flip ? 2 : -14) * s, y - 27 * s, 18 * s, 16 * s);
        drawHero(c, h.id, x, y + 0.5 * s, k, (['right-0', 'right-1', 'right-2'] as const)[p.step], flip);
      }, p.y - Math.round(p.y) + 0.1, true);
    }
    for (const t of front) if (seen[t]) list.push({ y: yOf(t) + 0.05, go: () => stamp(c, wd, t, s, x0, y0) });
    list.sort((a, b) => a.y - b.y).forEach((e) => e.go());
    c.imageSmoothingEnabled = false;
    c.drawImage(this.fog, x0, y0, W * D * s, H * D * s);
    if (o.way?.path.length) { const t = o.way.path[o.way.path.length - 1], x = X(xOf(t)), y = Y(yOf(t)) - 7 * s, f = o.way.kind === 'foe' ? FOE : o.way.today >= o.way.path.length ? '#5dff7a' : '#ffb03a'; for (const [k, col] of [[1, INK], [0, f]] as const) for (let q = -4; q < 5; q++) for (const m of [1, -1]) { c.fillStyle = col; c.fillRect(x + (q - 0.5 - k * 0.7) * s, y + (q * m - 0.5 - k * 0.7) * s, (1 + k * 1.4) * s, (1 + k * 1.4) * s); } }
    if (o.cursor >= 0) { const x = X(xOf(o.cursor)) - (D / 2) * s, y = Y(yOf(o.cursor)) - (D - 1) * s, w = D * s, k = 5 * s; for (const [col, lw] of [[INK, 6], ['#fff', 3]] as const) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); for (const [a, b, i, j] of [[x, y, 1, 1], [x + w, y, -1, 1], [x + w, y + w, -1, -1], [x, y + w, 1, -1]]) { c.moveTo(a + i * k, b); c.lineTo(a, b); c.lineTo(a, b + j * k); } c.stroke(); } }
  }
  w = 100; h = 100;
  tag(c: CanvasRenderingContext2D, t: string, x: number, y: number, bg: string, fg: string, px: number): void { c.font = `800 ${px}px ${FONT}`; const w = c.measureText(t).width + px * 0.7; c.fillStyle = INK; c.fillRect(x - w / 2 - 2, y - px * 0.7 - 2, w + 4, px * 1.4 + 4); c.fillStyle = bg; c.fillRect(x - w / 2, y - px * 0.7, w, px * 1.4); c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, x, y + 0.5); }

  /** The whole land, one dot or more to a tile. */
  mini(el: HTMLCanvasElement): void {
    const g = this.game.g, c = el.getContext('2d')!, k = el.width / W, { ground, block } = g.world, seen = this.seen;
    for (let t = 0; t < TILES; t++) { c.fillStyle = !seen[t] ? '#dfe3ea' : block[t] === BODY ? '#6f7d78' : block[t] ? (ground[t] === DARK ? '#4b3c8a' : '#2f8f57') : ground[t] === WATER ? '#3f9fcf' : ground[t] === ROAD ? '#e2c48c' : ground[t] === BRIDGE ? '#c08a55' : ground[t] === DARK ? '#342a63' : '#86cc62'; c.fillRect(xOf(t) * k, yOf(t) * k, k + 0.5, k + 0.5); }
    const mark = (t: number, f: string, r: number) => { c.fillStyle = INK; c.fillRect(xOf(t) * k - r * k - 1, yOf(t) * k - r * k - 1, (2 * r + 1) * k + 2, (2 * r + 1) * k + 2); c.fillStyle = f; c.fillRect(xOf(t) * k - r * k, yOf(t) * k - r * k, (2 * r + 1) * k, (2 * r + 1) * k); };
    for (const n of g.world.nodes) if (seen[n.at] && (n.k === 'mine' || n.k === 'camp')) mark(n.at, flagOf(n.side, g.human) ?? '#fff', 0);
    for (const t of g.towns) if (seen[t.at]) mark(t.at, flagOf(t.side, g.human)!, 1);
    for (const h of g.heroes) if (!h.rest && (h.side === g.human || seen[h.at])) mark(h.at, h.side === g.human ? SUN : FOE, 0.4);
    const [l, t, r, b] = this.room, a = this.dot(l, t), z = this.dot(r, b);
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect((a.x / D) * k, (a.y / D) * k, ((z.x - a.x) / D) * k, ((z.y - a.y) / D) * k);
  }
}
export { ME, apart };
