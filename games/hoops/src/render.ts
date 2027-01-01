// Draws the court on one canvas, from behind the middle line at the basket or from the side. Every player is put together from
// round shapes for each picture (body.ts) and set in pixels; the court is lines and areas. `spot` brings a place of the rules
// to where it is seen: from the side the end line is on the left and what is closest to us is the line at x = -7.5.
import { image } from '../../../shared/content/image';
import SHEET from 'virtual:heads';
import { FONT, GroundView, fillWindow, foresee, words, type Ball } from '../../../shared/engine';
import { ARC, BALL_R, HZ, BOARD, BEAT, COURTS, HEROES, RIM, SPRINT, TIMING, easeOf, type HeroId } from './data';
import { BALL_PX, PX, aim, animate, cut, paint, tall, type Head, type Motion } from './body';
import { backspin, FOOT, H, LEVEL, MID, Solid, W, spun, type Turn, type V3 } from './solid';
import { RULES, SOLIDS, isDunk, type Input, type Player, type Sim } from './sim';
import { hyp } from '../../../shared/content/hyp';

export const TEAMS = ['#1f7bff', '#ff2d3f'];
export type Look = 'front' | 'side';
const INK = '#17151f';
const TAU = Math.PI * 2;
/** How many seconds somebody stands out who has just got the ball, and how long it is said whose turn it is. */
const GOT = 1.3, TURN = 1.15;

let heads: Map<HeroId, Head>;
const solid = new Solid();
const sheet = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; };
/** The ball on its own, drawn anew as it turns. */
let loose: [HTMLCanvasElement, CanvasRenderingContext2D];
/** How fast a ball turns on its way, in radians a second. */
const SPIN = { shot: 15, soft: 10, pass: 12, held: 7 } as const;
export async function load(): Promise<void> {
  const i = await image(SHEET), [c, g] = sheet(i.width, i.height);
  g.drawImage(i, 0, 0);
  heads = cut(g.getImageData(0, 0, c.width, c.height));
  loose = sheet(18, 18);
}
/** The head alone, for the list. */
export function picture(h: HeroId): HTMLCanvasElement {
  const v = heads.get(h)!.views[1], [c, g] = sheet(v.w, v.h);
  g.putImageData(new ImageData(v.px as Uint8ClampedArray<ArrayBuffer>, v.w, v.h), 0, 0);
  return c;
}
/** The whole animal with a ball, turned by `turn`, for the title. `t` are ticks. */
export function portrait(g: CanvasRenderingContext2D, sim: Sim, turn: number, t: number): void {
  const p = sim.s.players[0], o = aim(p, sim.s, t, 0);
  paint(solid, p.hero, heads.get(p.hero)!, 0, HEROES.indexOf(p.hero) + 1, o, turn, spun(LEVEL, [1, 0, 0.5], t * 0.08));
  g.putImageData(new ImageData(solid.px, W, H), -8, -30);
}

type P3 = [number, number, number];
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; of: number; size: number; color: string; word?: string }
interface Was { x: number; y: number; z: number }
/** What is remembered of a player from one picture to the next. */
interface Figure { c: HTMLCanvasElement; g: CanvasRenderingContext2D; m?: Motion; t: number; drawn: number; /** How it looked a moment ago, for a move past somebody, and the way of the ball. */ past: Ghost[]; ball: [number, number] | null; trail: { x: number; y: number; t: number }[] }
interface Ghost { c: HTMLCanvasElement; g: CanvasRenderingContext2D; x: number; y: number; z: number; t: number }

export class Stage {
  readonly view = new GroundView();
  private g: CanvasRenderingContext2D;
  private bits: Bit[] = [];
  /** Seconds from one picture to the next, of late, and whether they have been too many once. */
  private pace = 1 / 60;
  private slow = false;
  private was: Was[] = [];
  private ballWas: Was = { x: 0, y: 0, z: 0 };
  /** How the ball lies, what it turned around last, and when. */
  lies: Turn = spun(LEVEL, [0.3, 1, 0.5], 0.6);
  private axis: V3 = [1, 0, 0];
  private rolled = 0;
  private net = 0;
  private shake = 0;
  /** Paws that have hit a shot, the way such a ball flies, and where a ball has hit a board and how long ago. */
  private hits: { x: number; y: number; z: number; t: number; color: string; hard: boolean }[] = [];
  private path: (Was & { t: number })[] = [];
  private knock = { x: 0, z: 0, end: 0, t: 9 };
  /** Whether a shot from where one stands would go off the board. */
  private square = false;
  private close = 0;
  private cx = 0;
  private f = 0.7;
  private tall = false;
  private land: Ball | null = null;
  private landAt = -99;
  private banner = { word: '', t: 0, color: '#ffffff' };
  private walls: { x: number; h: number; c: string }[] = [];
  private figures: Figure[] = [];
  private n = 0;
  private rimAt: 0 | 1 = 0;
  /** From where it is seen, and whether that is a whole court. */
  look: Look = 'front';
  private full = false;
  phone = false;
  /** What friends are called, by their player. */
  names = new Map<number, string>();
  /** Less moving about for those who asked their system for it. */
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private c: HTMLCanvasElement) {
    this.g = c.getContext('2d')!;
    const colors = ['#f4b942', '#58b368', '#e58fb1', '#8fd0c0', '#c9b6ee'];
    for (let i = -14; i < 14; i++) this.walls.push({ x: i * 2.6, h: 2.2 + (((i * 7 + 98) % 3) * 0.7), c: colors[(i + 15) % 5] });
    this.fit();
  }
  fit(): void {
    fillWindow(this.c);
    this.tall = innerHeight > innerWidth * 1.05;
    // Held upright, the lower part of the screen is for the thumbs.
    const h = this.tall ? Math.min(this.c.height * 0.66, this.c.width * 1.35) : this.c.height;
    this.view.size(this.c.width, h);
    const side = this.look === 'side';
    if (side) {
      // The sidelines are further apart than the end line and the middle, so one stands further back and higher.
      const focal = Math.min(h * 1.62, (this.c.width / 2) * (this.tall ? 3.3 : 2.14));
      this.f = 2 * Math.atan(h / 2 / focal);
      this.eye = { y: 27.6, z: 12.6, tilt: this.tall ? 0.47 : 0.5 };
    } else {
      // As close as the width allows, but the whole height of the court is always there.
      const wide = (this.c.width / 2) * (13.5 / 8.1) * (this.tall ? 1.5 : 1), focal = Math.min(h * 1.36, wide);
      this.f = 2 * Math.atan(h / 2 / focal);
      this.eye = { y: 20.4, z: 10.4, tilt: this.tall ? 0.53 : 0.575 };
    }
    this.view.look({ x: this.cx, fov: this.f, ...this.eye });
  }
  private eye = { y: 20.4, z: 10.4, tilt: 0.575 };
  /** Which court is played on, and from where it is looked at. A whole one only fits from the side. */
  set(full: boolean, look: Look): void { this.full = full; this.look = full ? 'side' : look; this.cx = 0; this.fit(); }
  /** Where a place of the rules is as one sees it: to the right, and towards us. */
  private spot(x: number, y: number): [number, number] { return this.look === 'side' ? [y - (this.full ? COURTS.full.deep : COURTS.half.deep) / 2, 7.5 - x] : [x, y]; }
  private at(x: number, y: number, z = 0) { return this.look === 'side' ? this.view.at(y - (this.full ? COURTS.full.deep : COURTS.half.deep) / 2, 7.5 - x, z) : this.view.at(x, y, z); }
  /** Turns what a thumb or a key wants on the screen into the directions of the rules. */
  steer(i: Input): Input { return this.look === 'side' ? { ...i, x: -i.y, y: i.x } : i; }
  /** How far the picture is moved to the side at most. */
  private get reach(): number { return this.full ? (this.tall ? 9.4 : 6.6) : this.tall ? 3.1 : this.look === 'side' ? 0.4 : 0.5; }
  /** Who has just got the ball, and how long ago; and whose turn has just begun. */
  private got = { id: -1, t: 9, strong: false };
  private turn = { team: 0, word: '', t: 9 };
  reset(): void { this.got.t = this.turn.t = 9; this.bits = []; this.hits = []; this.path = []; this.was = []; this.banner.t = 0; this.shake = this.net = this.close = 0; this.land = null; this.figures = []; this.cx = 0; }
  /** A short jolt of the picture, for one's own great moments. */
  jolt(): void { if (!this.still) this.shake = Math.max(this.shake, 0.45); }
  say(word: string, secs = 1.1, color = '#ffffff'): void { this.banner = { word, t: secs, color }; }
  /** Call before every step, so that what is drawn can lie between two of them. */
  remember(sim: Sim): void { this.was = sim.s.players.map((p) => ({ x: p.x, y: p.y, z: p.z })); this.ballWas = { x: sim.s.ball.x, y: sim.s.ball.y, z: sim.s.ball.z }; }
  word(p: Player, word: string, color = '#ffffff'): void { this.write({ x: p.x, y: p.y, z: p.z + 2.75, vx: 0, vy: 0, vz: 0.7, t: 0, of: 1.2, size: 0.34, color, word }); }
  /** A word over somebody; above those that are still there, so that both can be read. */
  private write(bit: Bit): void {
    for (let again = 0; again < 3; again++) for (const q of this.bits) if (q.word && q.t < 0.9 && hyp(q.x - bit.x, q.y - bit.y) < 1.3 && Math.abs(q.z - bit.z) < 0.6) { bit.z = q.z + 0.62; bit.vz = q.vz; }
    this.bits.push(bit);
  }
  /** Somebody has got a ball that was free: they stand out from the crowd for a moment. A `strong` one is a rebound or a ball won. */
  gets(p: Player, strong: boolean, word = ''): void {
    this.got = { id: p.id, t: 0, strong };
    if (word) this.write({ x: p.x, y: p.y, z: p.z + 3.3, vx: 0, vy: 0, vz: 0.45, t: 0, of: 1.5, size: 0.46, color: p.team ? '#ffc2c7' : '#cfe3ff', word });
    if (strong) this.dust(p.x, p.y, 0.05, 12, TEAMS[p.team], 2.6, 0.7);
  }
  /** The ball belongs to the other team now. */
  turns(team: number, word: string): void { this.turn = { team, word, t: 0 }; }
  /** The name of a skill, longer to be seen than other words and higher up. */
  skill(p: Player, word: string): void { this.write({ x: p.x, y: p.y, z: p.z + 3.6, vx: 0, vy: 0, vz: 0.35, t: 0, of: 1.5, size: 0.3, color: '#ffd23f', word }); }
  dust(x: number, y: number, z: number, n: number, color: string, speed = 2, big = 1): void {
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; this.bits.push({ x, y, z, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, vz: speed * big * (0.5 + (i % 3) * 0.5), t: 0, of: 0.5 + (i % 4) * 0.1, size: (0.1 + (i % 3) * 0.04) * big, color }); }
  }
  /** A paw hits the ball of a shot: a flash, rays, bits that fly, and a jolt. */
  swats(x: number, y: number, z: number, color: string, hard: boolean): void {
    this.hits.push({ x, y, z, t: 0, color, hard });
    this.dust(x, y, z, hard ? 14 : 7, color, hard ? 4 : 2.2, 0.55);
    if (hard) this.jolt();
  }
  knocks(x: number, y: number, z: number): void { const end = y > 12 ? 1 : 0; this.knock = { x: end ? -x : x, z, end, t: 0 }; this.dust(x, y, z, 5, '#ffffff', 1, 0.6); }
  scored(sim: Sim, team: number, dunk: boolean): void {
    const rim = sim.rim(team);
    this.net = 1;
    this.rimAt = rim.y > 12 ? 1 : 0;
    this.shake = dunk && !this.still ? 1 : 0;
    this.dust(rim.x, rim.y, 2.7, dunk ? 22 : 14, TEAMS[team], dunk ? 3.4 : 2.4);
  }

  // ---- who has the ball now ---------------------------------------------------------------------------
  /** Light from above and a ring that runs outwards, under whoever has just got the ball. */
  private beam(p: Player, at: Was): void {
    const g = this.g, t = this.got.t, a = this.at(at.x, at.y), k = a.k, left = 1 - t / GOT, w = k * 0.62, h = k * 3.6, color = TEAMS[p.team];
    if (this.got.strong) {
      const light = g.createLinearGradient(0, a.y - h, 0, a.y);
      light.addColorStop(0, `${color}00`); light.addColorStop(0.55, `${color}88`); light.addColorStop(1, '#ffffffdd');
      g.globalAlpha = Math.min(1, left * 1.6); g.fillStyle = light; g.fillRect(a.x - w, a.y - h, w * 2, h);
    }
    for (const late of this.got.strong ? [0, 0.18] : [0]) { const u = (t - late) / 0.6; if (u > 0 && u < 1) { g.globalAlpha = 1 - u; this.disc(at.x, at.y, 0.5 + u * 1.5, null, '#ffffff'); this.disc(at.x, at.y, 0.42 + u * 1.5, null, color); } }
    g.globalAlpha = 1;
  }
  /** The same one once more over everybody who stands in front, with a white edge, and the ball over the head. */
  private shine(p: Player, at: Was): void {
    const f = this.figures[p.id];
    if (!f) return;
    const g = this.g, t = this.got.t, s = this.at(at.x, at.y, at.z), u = s.k * PX, left = Math.min(1, (GOT - t) * 4), x = Math.round(s.x - MID * u), y = Math.round(s.y - FOOT * u), o = Math.max(2, u * 1.3);
    this.edge ??= sheet(W, H);
    const [c, q] = this.edge;
    q.globalCompositeOperation = 'copy'; q.drawImage(f.c, 0, 0);
    q.globalCompositeOperation = 'source-in'; q.fillStyle = '#ffffff'; q.fillRect(0, 0, W, H);
    g.imageSmoothingEnabled = u < 1;
    g.globalAlpha = left * (0.75 + Math.sin(t * 16) * 0.25);
    for (let n = 0; n < 8; n++) g.drawImage(c, x + Math.cos((n * TAU) / 8) * o, y + Math.sin((n * TAU) / 8) * o, W * u, H * u);
    g.globalAlpha = left;
    g.drawImage(f.c, x, y, W * u, H * u);
    // It drops in from above and hops once.
    const pop = Math.min(1, t / 0.16), r = s.k * 0.34 * (1.5 - 0.5 * pop), top = s.y - (tall(p.hero) + 15) * u - Math.abs(Math.sin(t * 7)) * s.k * 0.14 - r;
    g.beginPath(); g.arc(s.x, top, r, 0, TAU); g.fillStyle = TEAMS[p.team]; g.fill(); g.lineWidth = r * 0.2; g.strokeStyle = '#ffffff'; g.stroke();
    this.round(s.x, top, s.k * 1.25);
    g.globalAlpha = 1;
  }
  private edge?: [HTMLCanvasElement, CanvasRenderingContext2D];
  /** Whose attack begins: a ribbon in the colour of the team runs in from its side, and the edges of the picture light up. */
  private band(): void {
    const g = this.g, { w, h } = this.view, t = this.turn.t, team = this.turn.team, color = TEAMS[team], way = team ? 1 : -1, come = 1 - (1 - Math.min(1, t / 0.18)) ** 3, go = Math.max(0, (t - TURN + 0.2) / 0.2), f = Math.min(w * 0.07, h * 0.075), y = h * (this.tall ? 0.56 : 0.64), x = way * w * ((1 - come) - go);
    const glow = Math.max(0, 1 - t / 0.9) * 0.6, deep = Math.min(w, h) * 0.16;
    for (const end of [0, 1]) { const e = g.createLinearGradient(end ? w : 0, 0, end ? w - deep : deep, 0); e.addColorStop(0, color); e.addColorStop(1, `${color}00`); g.globalAlpha = glow; g.fillStyle = e; g.fillRect(end ? w - deep : 0, 0, deep, h); }
    g.globalAlpha = 0.9;
    g.fillStyle = color; g.beginPath(); g.moveTo(x - f, y - f * 0.8); g.lineTo(x + w + f, y - f * 0.8); g.lineTo(x + w + f, y + f * 0.8); g.lineTo(x - f, y + f * 0.8); g.fill();
    g.fillStyle = '#ffffff'; g.fillRect(x - f, y - f * 0.8, w + f * 2, f * 0.1); g.fillRect(x - f, y + f * 0.7, w + f * 2, f * 0.1);
    g.globalAlpha = 1;
    words(g, this.turn.word, w / 2 + x, y, f, '#ffffff', INK);
  }

  // ---- lines and shapes on the court ------------------------------------------------------------------
  private draws(a: { x: number; y: number }[], fill: string | null, edge: string | null, width: number): void {
    const g = this.g;
    g.beginPath();
    for (let i = 0; i < a.length; i++) { const q = a[i]; if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }
    this.inks(fill, edge, width);
  }
  /** Fills and edges the way that has been laid. */
  private inks(fill: string | null, edge: string | null, width: number): void {
    const g = this.g;
    if (fill) { g.closePath(); g.fillStyle = fill; g.fill(); }
    if (edge) { g.strokeStyle = edge; g.lineWidth = width; g.lineJoin = g.lineCap = 'round'; g.stroke(); }
  }
  private line(a: P3[], fill: string | null, edge: string | null = null, width = 0): void {
    const g = this.g, side = this.look === 'side', mid = (this.full ? COURTS.full.deep : COURTS.half.deep) / 2;
    g.beginPath();
    for (let i = 0; i < a.length; i++) { const p = a[i], q = side ? this.view.at(p[1] - mid, 7.5 - p[0], p[2]) : this.view.at(p[0], p[1], p[2]); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }
    this.inks(fill, edge, width);
  }
  /** The same, but placed as it is seen. */
  private seen(a: P3[], fill: string | null, edge: string | null = null, width = 0): void {
    const g = this.g;
    g.beginPath();
    for (let i = 0; i < a.length; i++) { const p = a[i], q = this.view.at(p[0], p[1], p[2]); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }
    this.inks(fill, edge, width);
  }
  private floor(x0: number, y0: number, x1: number, y1: number, fill: string): void { this.line([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], fill); }
  private court(): void {
    const g = this.g, { w } = this.view, h = this.c.height, side = this.look === 'side', { half, deep } = this.full ? COURTS.full : COURTS.half;
    g.fillStyle = '#7d8478';
    g.fillRect(-40, -40, w + 80, h + 80);
    const far = this.view.at(0, -9).y, sky = g.createLinearGradient(0, 0, 0, Math.max(1, far));
    sky.addColorStop(0, '#8c7fc9');
    sky.addColorStop(1, '#f3c9a5');
    g.fillStyle = sky;
    g.fillRect(-40, -40, w + 80, far + 40);
    // A row of windows where other courts have a fence.
    const back = side ? -2.6 : -3.4, k = this.view.at(0, back).k;
    for (const b of this.walls) {
      if (Math.abs(b.x - this.cx) > 15) continue;
      this.seen([[b.x, back, 0], [b.x + 2.4, back, 0], [b.x + 2.4, back, b.h], [b.x, back, b.h]], '#f7f3ea', INK, k * 0.05);
      this.seen([[b.x, back, b.h - 0.45], [b.x + 2.4, back, b.h - 0.45], [b.x + 2.4, back, b.h], [b.x, back, b.h]], b.c, INK, k * 0.05);
      for (const [n, long] of [[1, 1.9], [1.45, 1.4]]) this.seen([[b.x + 0.3, back, b.h - n], [b.x + long, back, b.h - n]], null, '#cfc8b8', k * 0.1);
    }
    this.floor(-half - 1.7, -1.7, half + 1.7, deep + 1.3, '#5d6660');
    this.floor(-half, 0, half, deep, '#e7d9bd');
    const m = this.at(0, deep / 2).k;
    if (side) for (let x = -7; x < half; x++) this.line([[x, 0, 0], [x, deep, 0]], null, 'rgba(120,95,60,.14)', m * 0.025);
    else for (let y = 1; y < deep; y++) this.line([[-half, y, 0], [half, y, 0]], null, 'rgba(120,95,60,.14)', m * 0.025);
    const arc = (cx: number, cy: number, r: number, a: number, b: number): P3[] => Array.from({ length: 41 }, (_, i) => { const t = a + ((b - a) * i) / 40; return [cx + Math.cos(t) * r, cy + Math.sin(t) * r, 0]; });
    for (const end of this.full ? [0, 1] : [0]) {
      const turn = (a: P3[]): P3[] => (end ? a.map(([x, y, z]) => [-x, deep - y, z]) : a), white = (a: P3[]) => this.line(turn(a), null, '#fffdf5', m * 0.075);
      this.line(turn([[-2.45, 0, 0], [2.45, 0, 0], [2.45, 5.8, 0], [-2.45, 5.8, 0]]), '#7a5bc0');
      white([[-2.45, 0, 0], [-2.45, 5.8, 0], [2.45, 5.8, 0], [2.45, 0, 0]]);
      white(arc(0, 5.8, 1.8, 0, Math.PI));
      const t = Math.acos(ARC.side / ARC.r);
      white([[ARC.side, 0, 0], ...arc(RIM.x, RIM.y, ARC.r, t, Math.PI - t), [-ARC.side, 0, 0]]);
    }
    const white = (a: P3[]) => this.line(a, null, '#fffdf5', m * 0.075);
    white([[-half, 0, 0], [half, 0, 0], [half, deep, 0], [-half, deep, 0], [-half, 0, 0]]);
    if (this.full) { white([[-half, deep / 2, 0], [half, deep / 2, 0]]); white(arc(0, deep / 2, 1.8, 0, TAU)); } else white(arc(0, deep, 1.8, Math.PI, TAU));
  }
  /** A place at one of the ends. */
  private turned(end: number, p: P3): P3 { return end ? [-p[0], COURTS.full.deep - p[1], p[2]] : p; }
  private hoop(end: number): void {
    const g = this.g, T = (p: P3) => this.turned(end, p), k = this.at(...T([0, BOARD.y, 3])).k, L = (a: P3[], fill: string | null, edge: string | null = null, wide = 0) => this.line(a.map(T), fill, edge, wide);
    const pole: P3[] = [[0, -0.9, 0], [0, -0.9, 2.6], [0, BOARD.y - 0.1, 3.3]];
    L(pole, null, INK, k * 0.26);
    L(pole, null, '#9aa3a0', k * 0.17);
    const box = (x0: number, z0: number, x1: number, z1: number, fill: string | null) => L([[x0, BOARD.y, z0], [x1, BOARD.y, z0], [x1, BOARD.y, z1], [x0, BOARD.y, z1], [x0, BOARD.y, z0]], fill, INK, k * 0.05);
    if (this.look === 'side') {
      // Seen from its edge: the front lies towards the court, and the edge that is closest to us has a breadth.
      const b = BOARD.half, y = BOARD.y, z0 = BOARD.low, z1 = BOARD.high, near = end ? b : -b;
      box(-b, z0, b, z1, '#fbfaf5');
      box(-b, z1 - 0.24, b, z1, '#f4b942');
      L([[near, y, z0], [near, y - 0.12, z0], [near, y - 0.12, z1], [near, y, z1], [near, y, z0]], '#cfc8b8', INK, k * 0.05);
      L([[-b, y, z1], [b, y, z1], [b, y - 0.12, z1], [-b, y - 0.12, z1], [-b, y, z1]], '#f9d37a', INK, k * 0.05);
    } else {
      box(-BOARD.half, BOARD.low, BOARD.half, BOARD.high, '#fbfaf5');
      box(-BOARD.half, BOARD.high - 0.28, BOARD.half, BOARD.high, '#f4b942');
      box(-0.3, 3.05, 0.3, 3.5, null);
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 3; i++) { const q = this.at(...T([0.5 + i * 0.17, BOARD.y, BOARD.high - 0.14])); g.beginPath(); g.arc(q.x, q.y, k * 0.055, 0, TAU); g.fill(); }
    }
    // The ball against the board: a ring that grows where it hit. And the square lights up for whoever can use it.
    const hit = this.knock, y = BOARD.y + 0.02;
    if (this.square && end === this.aims) {
      if (this.look === 'side') L([[-0.3, y, 3.05], [0.3, y, 3.05], [0.3, y, 3.5], [-0.3, y, 3.5], [-0.3, y, 3.05]], '#ffd23f', INK, k * 0.05);
      else L([[-0.3, y, 3.05], [0.3, y, 3.05], [0.3, y, 3.5], [-0.3, y, 3.5], [-0.3, y, 3.05]], 'rgba(255,210,63,.5)', '#f08a2c', k * 0.07);
    }
    if (hit.t < 0.35 && hit.end === end) {
      const u = hit.t / 0.35, r = 0.16 + u * 0.38;
      g.globalAlpha = 1 - u;
      L(Array.from({ length: 17 }, (_, i): P3 => [hit.x + Math.cos((i / 16) * TAU) * r, y, hit.z + Math.sin((i / 16) * TAU) * r]), null, '#f08a2c', k * 0.09 * (1 - u * 0.6));
      g.globalAlpha = 1;
    }
    this.rim(end, true);
  }
  private aims = 0;
  /** The rim and its net. The half towards us is drawn again over a ball that is falling through. */
  private rim(end: number, all: boolean): void {
    const T = (p: P3) => this.turned(end, p), k = this.at(...T([0, RIM.y, RIM.z])).k, net = this.rimAt === end ? this.net : 0;
    // It begins where the half begins that is closest to us.
    const first = this.look === 'side' ? (end ? -0.25 : 0.25) * TAU : 0, at = (i: number): P3 => { const t = first + (i / 32) * TAU; return [RIM.x + Math.cos(t) * RIM.r, RIM.y + Math.sin(t) * RIM.r, RIM.z]; };
    const pull = 0.45 + Math.sin(net * 9) * net * 0.22, low = (p: P3, f: number, dz: number): P3 => [RIM.x + (p[0] - RIM.x) * f, RIM.y + (p[1] - RIM.y) * f, RIM.z - dz];
    for (let i = 0; i < (all ? 32 : 17); i += 4) {
      const [a, b] = [at(i), at(i + 4)];
      this.line([T(a), T(low(b, 0.8, pull * 0.5)), T(low(a, 0.55, pull))], null, '#ffffff', k * 0.035);
      if (all || i < 16) this.line([T(b), T(low(a, 0.8, pull * 0.5)), T(low(b, 0.55, pull))], null, '#ffffff', k * 0.035);
    }
    if (all && this.look === 'side') this.line([T([0, BOARD.y, RIM.z]), T([0, RIM.y - RIM.r, RIM.z])], null, INK, k * 0.12);
    const ring = Array.from({ length: all ? 33 : 17 }, (_, i) => T(at(i)));
    this.line(ring, null, INK, k * 0.12);
    this.line(ring, null, '#ff8a1f', k * 0.07);
  }
  private disc(x: number, y: number, r: number, fill: string | null, edge: string | null, dash = false): void {
    const g = this.g;
    const s = this.at(x, y);
    g.beginPath();
    g.ellipse(s.x, s.y, s.k * r, s.k * r * this.view.flat(s), 0, 0, TAU);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (edge) { g.strokeStyle = edge; g.lineWidth = Math.max(1.5, s.k * 0.07); if (dash) g.setLineDash([s.k * 0.22, s.k * 0.16]); g.stroke(); g.setLineDash([]); }
  }
  /** Turns the ball on. A shot and a pass turn backwards, against the way they fly, as they roll off the fingers; on the ground it rolls. */
  private roll(sim: Sim, now: number): void {
    const s = sim.s, f = s.fly, b = s.ball, secs = Math.max(0, Math.min(6, now - this.rolled)) / HZ, h = sim.holder;
    this.rolled = now;
    if (h) { if (h.act.do === 'free' || h.act.do === 'drive') this.lies = spun(this.lies, [1, 0, 0.5], SPIN.held * secs); return; }
    const [x0, y0] = this.spot(b.x, b.y), [x1, y1] = this.spot(b.x + b.vx, b.y + b.vy), way: V3 = [x1 - x0, 0, y1 - y0], far = hyp(way[0], way[2]);
    const back: V3 = far > 0.05 ? backspin(way) : this.axis;
    if (f.kind !== 'loose' && !f.touched && !f.swat) { this.axis = back; this.lies = spun(this.lies, back, (f.kind === 'pass' ? SPIN.pass : f.how === 'jump' || f.how === 'side' || f.how === 'fade' || f.how === 'step' ? SPIN.shot : SPIN.soft) * secs); }
    else if (b.z < BALL_R * 2) { this.axis = back; this.lies = spun(this.lies, back, -(far / BALL_R) * secs); }
    // Off the rim or a paw it goes on as it did, a little slower.
    else this.lies = spun(this.lies, this.axis, SPIN.soft * (f.swat ? -1.6 : 0.7) * secs);
  }
  /** The ball on its own, of the same pixels as the players. */
  private round(x: number, y: number, k: number): void {
    const u = k * PX, [b, q] = loose;
    solid.begin(0); solid.globe([0, 20, 0], BALL_PX, this.lies); solid.end(null);
    q.clearRect(0, 0, 18, 18); q.putImageData(new ImageData(solid.px, W, H), 9 - MID, 9 - FOOT + 20);
    this.g.imageSmoothingEnabled = u < 1;
    this.g.drawImage(b, Math.round(x - 9 * u), Math.round(y - 9 * u), 18 * u, 18 * u);
  }

  // ---- an animal -----------------------------------------------------------------------------------------
  /** Puts together how a player looks now. */
  private figure(sim: Sim, p: Player, dt: number): Figure {
    const f = (this.figures[p.id] ??= (() => { const [c, g] = sheet(W, H); return { c, g, past: [], ball: null, trail: [], t: 0, drawn: -9 }; })());
    f.t += dt;
    // A fast screen and a slow phone get a new one in every other picture.
    const each = this.slow || this.pace < 1 / 90 ? 2 : 1;
    if (this.n - f.drawn < each && f.m) return f;
    if (each === 1 || this.n - f.drawn === 2 || !f.m || (this.n + p.id) % 2 === 0) {
      const { m, o } = animate(f.m, p, sim.s, sim.s.tick, Math.min(0.1, f.t)), face = this.look === 'side' ? p.face - Math.PI / 2 : p.face;
      f.m = m;
      f.ball = paint(solid, p.hero, heads.get(p.hero)!, p.team, HEROES.indexOf(p.hero) + 1, m.pose, Math.PI / 2 - face + o.turn, o.has ? this.lies : null);
      f.g.putImageData(new ImageData(solid.px, W, H), 0, 0);
      f.drawn = this.n;
      f.t = 0;
    }
    return f;
  }
  private player(sim: Sim, p: Player, at: Was, me: boolean, target: boolean, dt: number): void {
    const g = this.g, f = this.figure(sim, p, dt), ground = this.at(at.x, at.y), spot = this.at(at.x, at.y, at.z), u = spot.k * PX;
    const flat = p.act.do === 'dive' || p.act.do === 'fall' ? 0.75 : 0;
    this.disc(at.x, at.y, Math.max(0.3, 0.5 - at.z * 0.09), 'rgba(20,15,30,.28)', null);
    this.disc(at.x, at.y, Math.max(flat, p.pose === 'screen' || p.pose === 'box' ? 0.66 : 0.54), `${TEAMS[p.team]}44`, me ? '#ffffff' : TEAMS[p.team]);
    // How much breath is left, on the ring at one's own feet, while it is not all there.
    if (me && p.wind < SPRINT.most - 1) { const k = p.wind / SPRINT.most, r = ground.k * 0.68; g.lineCap = 'round'; for (const [to, color] of [[1, 'rgba(20,15,30,.45)'], [k, p.spent ? '#ff5a5a' : k > 0.4 ? '#7dff9a' : '#ffd23f']] as const) { g.beginPath(); g.ellipse(ground.x, ground.y, r, r * this.view.flat(ground), 0, Math.PI * 0.94, Math.PI * (0.94 - 0.88 * to), true); g.strokeStyle = color; g.lineWidth = ground.k * 0.1; g.stroke(); } }
    if (target) this.disc(at.x, at.y, 0.8, null, '#ffffff', true);
    if ((p.fast > 0 || p.run) && hyp(p.vx, p.vy) > 3) {
      // Lines behind somebody who has just got faster.
      const a = Math.atan2(p.vy, p.vx);
      for (const n of [-0.3, 0, 0.3]) this.line([[at.x - Math.cos(a) * 0.5 - Math.sin(a) * n, at.y - Math.sin(a) * 0.5 + Math.cos(a) * n, 0.5 + n], [at.x - Math.cos(a) * 1.3 - Math.sin(a) * n, at.y - Math.sin(a) * 1.3 + Math.cos(a) * n, 0.5 + n]], null, '#ffffffaa', ground.k * 0.05);
    }
    g.imageSmoothingEnabled = u < 1;
    this.echo(sim, p, f, at, spot, u, dt);
    g.drawImage(f.c, Math.round(spot.x - MID * u), Math.round(spot.y - FOOT * u), W * u, H * u);

    // When to let go: the mark goes up beside the player, and the green part is the best moment.
    const act = p.act;
    if (me && act.best && sim.s.ball.held === p.id && act.t >= 0 && act.t <= act.go) {
      const all = act.best + TIMING.late, w = ground.k * 0.13, h = ground.k * 1.25, x = spot.x + ground.k * 0.62, y = spot.y - ground.k * 0.35, up = (t: number) => y - (h * Math.max(0, Math.min(all, t))) / all, two = easeOf(act.kind).exact + 0.5;
      g.fillStyle = 'rgba(20,15,30,.8)'; g.beginPath(); g.roundRect(x - w * 0.3, y - h - w * 0.3, w * 1.6, h + w * 0.6, w * 0.6); g.fill();
      g.fillStyle = '#ffd23f'; g.fillRect(x, up(act.best + two * 2.6), w, up(act.best - two * 2.6) - up(act.best + two * 2.6));
      g.fillStyle = '#5dff8a'; g.fillRect(x, up(act.best + two), w, up(act.best - two) - up(act.best + two));
      g.fillStyle = '#ffffff'; g.fillRect(x - w * 0.55, up(act.t) - w * 0.22, w * 2.1, w * 0.44);
    }

    // Who it is: a big arrow for the player, the position for the others.
    const px = this.c.width / innerWidth;
    if (me) {
      const up = (tall(p.hero) + 4 + (sim.s.ball.held === p.id && (p.act.do === 'shot' || p.act.do === 'rush') ? 20 : 0)) * (flat ? 0.45 : 1), top = spot.y - up * u, r = Math.max(7 * px, ground.k * 0.18);
      g.beginPath(); g.moveTo(spot.x - r, top - r * 1.5); g.lineTo(spot.x + r, top - r * 1.5); g.lineTo(spot.x, top); g.closePath();
      g.lineJoin = 'round'; g.lineWidth = r * 0.5; g.strokeStyle = TEAMS[p.team]; g.stroke(); g.fillStyle = '#ffffff'; g.fill();
    } else {
      const size = Math.max(9.5 * px, ground.k * 0.2), label = this.names.get(p.id) ?? p.role;
      g.font = `900 ${size}px ${FONT}`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const w = g.measureText(label).width + size * 0.7, y = ground.y + ground.k * 0.22;
      g.fillStyle = TEAMS[p.team];
      // On the ring at the feet, where it hides nobody's face.
      g.beginPath(); g.roundRect(spot.x - w / 2, y, w, size * 1.2, size * 0.3); g.fill();
      g.fillStyle = '#ffffff';
      g.fillText(label, spot.x, y + size * 0.63);
    }
  }

  /** What a quick move leaves behind: a few pictures of the player in the colour of the team, and a streak where the ball was. */
  private echo(sim: Sim, p: Player, f: Figure, at: Was, spot: { x: number; y: number }, u: number, dt: number): void {
    const g = this.g, mine = sim.s.ball.held === p.id, a = p.act, shows = mine && !this.slow && (a.do === 'drive' || (a.do === 'rush' && isDunk(a.kind) && a.t > a.pre));
    for (const h of f.past) h.t += dt;
    for (const h of f.trail) h.t += dt;
    f.trail = f.trail.filter((h) => h.t < 0.26);
    if (shows && f.ball) f.trail.push({ x: spot.x + (f.ball[0] - 0) * u, y: spot.y - f.ball[1] * u, t: 0 });
    const last = f.past.reduce((m, h) => Math.min(m, h.t), 9);
    if (shows && last > 0.055) {
      let h = f.past.length < 5 ? undefined : f.past.reduce((x, y) => (x.t > y.t ? x : y));
      if (!h) { const [c, k] = sheet(W, H); h = { c, g: k, x: 0, y: 0, z: 0, t: 0 }; f.past.push(h); }
      h.g.globalCompositeOperation = 'copy'; h.g.drawImage(f.c, 0, 0);
      h.g.globalCompositeOperation = 'source-atop'; h.g.fillStyle = `${TEAMS[p.team]}a0`; h.g.fillRect(0, 0, W, H);
      Object.assign(h, { x: at.x, y: at.y, z: at.z, t: 0 });
    }
    for (const h of [...f.past].sort((x, y) => y.t - x.t)) {
      const k = 1 - h.t / 0.3;
      if (k <= 0 || h.t < 0.02) continue;
      const q = this.at(h.x, h.y, h.z), w = q.k * PX;
      g.globalAlpha = k * 0.7;
      g.drawImage(h.c, Math.round(q.x - MID * w), Math.round(q.y - FOOT * w), W * w, H * w);
    }
    g.globalAlpha = 1;
    for (let i = 1; i < f.trail.length; i++) { const [q, r] = [f.trail[i - 1], f.trail[i]], k = 1 - q.t / 0.26; if (hyp(q.x - r.x, q.y - r.y) > 40 * u) continue; this.draws([q, r], null, `rgba(255,178,60,${(k * 0.75).toFixed(2)})`, BALL_PX * 1.5 * u * k); }
  }

  draw(sim: Sim, me: number, between: number, dt: number, i: Input): void {
    const g = this.g;
    const s = sim.s;
    this.n++;
    this.pace += (Math.min(0.1, dt) - this.pace) * 0.02;
    if (this.pace > 1 / 45) this.slow = true;
    const mix = (a: number, b: number) => (Math.abs(a - b) > 1.2 ? b : a + (b - a) * between);
    const spots = s.players.map((p, n): Was => { const o = this.was[n] ?? p; return hyp(o.x - p.x, o.y - p.y) > 1 ? p : { x: mix(o.x, p.x), y: mix(o.y, p.y), z: mix(o.z, p.z) }; });
    const o = this.ballWas;
    const b = { x: mix(o.x, s.ball.x), y: mix(o.y, s.ball.y), z: mix(o.z, s.ball.z) };
    this.roll(sim, s.tick + between);
    // The picture leans a little towards the ball, and closer when somebody goes up to the rim.
    const h = sim.holder;
    const rush = !this.still && ((h && h.act.do === 'rush' && isDunk(h.act.kind)) || (s.phase === 'dead' && s.fly.good && s.wait > 45)) ? 1 : 0;
    this.close += (rush - this.close) * (1 - Math.exp(-dt * 5));
    const focus = this.spot(b.x, b.y)[0], own = spots[me] ? this.spot(spots[me].x, spots[me].y)[0] : 0, far = this.reach;
    // On a whole court the picture runs with the ball, a little ahead of it to where the attack goes.
    const goal = this.full ? Math.max(-far, Math.min(far, focus * 0.8 + own * 0.2 + (s.side < 0 ? 0 : s.side ? -1.6 : 1.6))) : this.tall ? Math.max(-far, Math.min(far, own * 0.45 + focus * 0.25)) : this.still ? 0 : focus * 0.07;
    this.cx += (goal - this.cx) * (1 - Math.exp(-dt * (this.full ? 3 : 4)));
    this.view.look({ x: this.cx * (1 - this.close * (this.full ? 0 : 0.4)), fov: this.f * (1 - this.close * 0.12), y: this.eye.y - this.close * 0.8 });
    if (this.net > 0) this.net = Math.max(0, this.net - dt * 1.5);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 3);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.shake > 0) g.translate(Math.sin(s.tick * 2.1) * this.shake * 9, Math.cos(s.tick * 1.7) * this.shake * 7);
    this.court();

    const mine = s.players[me];
    this.knock.t += dt;
    this.square = !!mine && h === mine && s.clear && s.phase === 'live' && sim.banks(mine, 'jump');
    this.aims = mine && sim.rim(mine.team).y > 12 ? 1 : 0;
    // A ball that has been hit away leaves a streak.
    for (const q of this.path) q.t += dt;
    this.path = this.path.filter((q) => q.t < 0.3);
    if (!h && s.fly.swat && s.fly.t < 34) this.path.push({ ...b, t: 0 });
    const target = h && h.id === me && s.phase === 'live' ? sim.aimPass(mine, i).id : -1;
    // Where a ball in the air will come down.
    if (!h && s.fly.kind !== 'pass' && s.fly.touched && s.phase === 'live' && b.z > 1.2) {
      if (s.tick - this.landAt > 5 || !this.land) { this.landAt = s.tick; const path = foresee(s.ball, RULES, SOLIDS[s.ground], 1 / BEAT, 50, 2); this.land = path.find((q, n) => n > 0 && q.z < 1.6 && q.vz < 0) ?? null; }
      if (this.land) { this.disc(this.land.x, this.land.y, 0.55, 'rgba(240,138,44,.28)', '#f08a2c', true); }
    } else this.land = null;

    this.got.t += dt; this.turn.t += dt;
    const star = this.got.t < GOT && s.ball.held === this.got.id ? s.players[this.got.id] : null;
    // Under the players, so that it never hides one of them.
    if (this.turn.t < TURN) this.band();
    if (star) this.beam(star, spots[star.id]);
    if (this.turn.t < 0.7) { const u = this.turn.t / 0.7; for (const p of s.players) if (p.team === this.turn.team) { g.globalAlpha = 1 - u; this.disc(spots[p.id].x, spots[p.id].y, 0.55 + u * 0.7, null, '#ffffff'); } g.globalAlpha = 1; }
    const list: { y: number; draw: () => void }[] = s.players.map((p, n) => ({ y: this.spot(spots[n].x, spots[n].y)[1], draw: () => this.player(sim, p, spots[n], n === me, n === target, dt) }));
    for (const end of this.full ? [0, 1] : [0]) list.push({ y: this.look === 'side' ? 7.5 : BOARD.y, draw: () => this.hoop(end) });
    if (!h) {
      const sh = this.at(b.x, b.y), dark = Math.max(0.16, 0.42 - b.z * 0.06), end = b.y > 12 ? 1 : 0, rim = this.turned(end, [RIM.x, RIM.y, RIM.z]), near = hyp(b.x - rim[0], b.y - rim[1]);
      g.beginPath(); g.ellipse(sh.x, sh.y, sh.k * (0.17 + b.z * 0.02), sh.k * (0.17 + b.z * 0.02) * this.view.flat(sh), 0, 0, TAU); g.fillStyle = `rgba(20,15,30,${dark})`; g.fill();
      const deep = this.spot(b.x, b.y)[1], y = this.look === 'side' ? (near < 1.2 && b.z > 2.2 ? Math.max(deep, 7.52) : deep) : b.z > 2.2 && b.y > BOARD.y ? Math.max(b.y, BOARD.y + 0.1) : b.y;
      list.push({ y, draw: () => { const q = this.at(b.x, b.y, b.z); this.round(q.x, q.y, q.k * (BALL_R / 0.155)); if (b.z < RIM.z + 0.12 && b.z > 2.2 && near < 0.4) this.rim(end, false); } });
    }
    list.sort(GroundView.order).forEach((q) => q.draw());
    if (star) this.shine(star, spots[star.id]);

    for (let n = 1; n < this.path.length; n++) { const [q, r] = [this.path[n - 1], this.path[n]], u = 1 - q.t / 0.3, a = this.at(q.x, q.y, q.z), c = this.at(r.x, r.y, r.z); g.globalAlpha = u * 0.7; this.draws([a, c], null, TEAMS[s.players[s.fly.by]?.team ?? 0], a.k * 0.26 * u); }
    g.globalAlpha = 1;
    this.hits = this.hits.filter((q) => (q.t += dt) < 0.42);
    for (const q of this.hits) {
      const at = this.at(q.x, q.y, q.z), u = q.t / 0.42, big = at.k * (q.hard ? 1 : 0.6), out = 1 - (1 - u) ** 3;
      // White at first, then rays and a ring that run outwards and get thin.
      if (u < 0.3) { g.globalAlpha = 1 - u / 0.3; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(at.x, at.y, big * (0.3 + u), 0, TAU); g.fill(); }
      g.globalAlpha = 1 - u;
      g.lineCap = 'round';
      for (let n = 0; n < 10; n++) { const a = (n / 10) * TAU + 0.2, far = n % 2 ? 1 : 0.72, [r0, r1] = [big * (0.28 + out * 0.75 * far), big * (0.45 + out * 1.05 * far)]; for (const [c, w] of [[INK, 0.13], [n % 2 ? '#ffffff' : q.color, 0.075]] as const) { g.strokeStyle = c; g.lineWidth = big * w * (1 - u * 0.7); g.beginPath(); g.moveTo(at.x + Math.cos(a) * r0, at.y + Math.sin(a) * r0); g.lineTo(at.x + Math.cos(a) * r1, at.y + Math.sin(a) * r1); g.stroke(); } }
      g.strokeStyle = '#ffffff'; g.lineWidth = big * 0.1 * (1 - u); g.beginPath(); g.arc(at.x, at.y, big * (0.3 + out * 0.6), 0, TAU); g.stroke();
      g.globalAlpha = 1;
    }

    // Dust, words and the big word in the middle.
    this.bits = this.bits.filter((q) => (q.t += dt) < q.of);
    for (const q of this.bits) {
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (!q.word) { q.vz -= 9 * dt; if (q.z < 0) q.z = 0; }
      const at = this.at(q.x, q.y, q.z);
      g.globalAlpha = Math.min(1, (1 - q.t / q.of) * 2.2);
      if (q.word) { const f = Math.max(13 * (this.c.width / innerWidth), at.k * q.size); words(g, q.word, at.x, at.y, f, q.color, INK); }
      else { const r = at.k * q.size; g.fillStyle = q.color; g.fillRect(at.x - r, at.y - r, r * 2, r * 2); g.fillStyle = '#ffffff'; g.fillRect(at.x - r, at.y - r, r * 2, r * 0.6); }
    }
    g.globalAlpha = 1;
    if (this.banner.t > 0) {
      this.banner.t -= dt;
      const f = Math.min(this.view.w * 0.11, this.view.h * 0.13);
      g.globalAlpha = Math.min(1, this.banner.t * 5);
      words(g, this.banner.word, this.view.w / 2, this.view.h * 0.66, f, this.banner.color, INK);
      g.globalAlpha = 1;
    }
  }
}
