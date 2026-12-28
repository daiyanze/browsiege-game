// Draws the half court on one canvas, seen from high up behind the middle line. Every animal is a flat
// picture standing on the ground; its arms and the ball are drawn on top, so that one body does for all moves.
import PICTURES from 'virtual:players';
import { GroundView, foresee, type Ball } from '../engine';
import { ARC, BALL_R, BOARD, COURT, HEROES, HZ, RIM, type HeroId } from './data';
import { RULES, SOLIDS, toRim, type Input, type Player, type Sim } from './sim';

export const TEAMS = ['#1f7bff', '#ff2d3f'];
const INK = '#17151f';
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC",system-ui,sans-serif';
const TAU = Math.PI * 2;
const [PW, PH] = [58, 68];
const PAD = 3;
/** Canvas pixels for each pixel of a picture, and how tall such a pixel is on the court. */
const K = 4;
const PX = 0.0385;
/** The colour of every animal's arms and paws. */
const ARMS: Record<HeroId, [string, string]> = {
  rabbit: ['#dcd6ea', '#fffaf2'], fox: ['#f2622a', '#25232d'], frog: ['#2f6fff', '#ffb01f'], penguin: ['#27407f', '#182a5a'], badger: ['#34323f', '#1f1d27'],
  kangaroo: ['#c9603a', '#8f3b1e'], croc: ['#35b04a', '#1f7f36'], pig: ['#ff9db5', '#dd6284'], elephant: ['#93b7e6', '#6690c8'], gorilla: ['#4f557c', '#33375a'],
};

const pictures = new Map<HeroId, HTMLImageElement[]>();
export async function load(): Promise<void> {
  await Promise.all(HEROES.map(async (h) => {
    const list = PICTURES[h].map((src) => { const i = new Image(); i.src = src; return i; });
    await Promise.all(list.map((i) => i.decode()));
    pictures.set(h, list);
  }));
}
export const picture = (h: HeroId): HTMLImageElement => pictures.get(h)![0];
const baked = new Map<string, HTMLCanvasElement>();
/** A picture with its team's colour all around. */
function look(h: HeroId, n: number, team: number): HTMLCanvasElement {
  const key = `${h}${n}${team}`;
  const had = baked.get(key);
  if (had) return had;
  const make = () => { const c = document.createElement('canvas'); c.width = (PW + PAD * 2) * K; c.height = (PH + PAD * 2) * K; const g = c.getContext('2d')!; g.imageSmoothingEnabled = false; return [c, g] as const; };
  const img = pictures.get(h)![n];
  const [rim, r] = make();
  r.drawImage(img, PAD * K, PAD * K, PW * K, PH * K);
  r.globalCompositeOperation = 'source-in';
  r.fillStyle = TEAMS[team];
  r.fillRect(0, 0, rim.width, rim.height);
  const [c, g] = make();
  for (let i = 0; i < 12; i++) g.drawImage(rim, Math.cos((i / 12) * TAU) * 8, Math.sin((i / 12) * TAU) * 8);
  g.drawImage(img, PAD * K, PAD * K, PW * K, PH * K);
  baked.set(key, c);
  return c;
}

type P3 = [number, number, number];
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; of: number; size: number; color: string; word?: string }
interface Was { x: number; y: number; z: number }

export class Stage {
  readonly view = new GroundView();
  private g: CanvasRenderingContext2D;
  private bits: Bit[] = [];
  private was: Was[] = [];
  private ballWas: Was = { x: 0, y: 0, z: 0 };
  private net = 0;
  private shake = 0;
  private close = 0;
  private cx = 0;
  private f = 0.7;
  private tall = false;
  private land: Ball | null = null;
  private landAt = -99;
  private banner = { word: '', t: 0, color: '#ffffff' };
  private walls: { x: number; h: number; c: string }[] = [];
  phone = false;
  /** Less moving about for those who asked their system for it. */
  private still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor(private c: HTMLCanvasElement) {
    this.g = c.getContext('2d')!;
    const colors = ['#f4b942', '#58b368', '#e58fb1', '#8fd0c0', '#c9b6ee'];
    for (let i = -8; i < 8; i++) this.walls.push({ x: i * 2.6, h: 2.2 + (((i * 7 + 56) % 3) * 0.7), c: colors[(i + 10) % 5] });
    this.fit();
  }
  fit(): void {
    const d = Math.min(2, devicePixelRatio || 1);
    this.c.width = Math.round(innerWidth * d);
    this.c.height = Math.round(innerHeight * d);
    this.tall = innerHeight > innerWidth * 1.05;
    // Held upright, the lower part of the screen is for the thumbs.
    const h = this.tall ? Math.min(this.c.height * 0.66, this.c.width * 1.35) : this.c.height;
    this.view.size(this.c.width, h);
    // As close as the width allows, but the whole height of the court is always there.
    const wide = (this.c.width / 2) * (13.5 / 8.1) * (this.tall ? 1.5 : 1);
    const focal = Math.min(h * 1.36, wide);
    this.f = 2 * Math.atan(h / 2 / focal);
    this.view.look({ x: 0, y: 20.4, z: 10.4, tilt: this.tall ? 0.53 : 0.575, fov: this.f });
  }
  reset(): void { this.bits = []; this.was = []; this.banner.t = 0; this.shake = this.net = this.close = 0; this.land = null; }
  say(word: string, secs = 1.1, color = '#ffffff'): void { this.banner = { word, t: secs, color }; }
  /** Call before every step, so that what is drawn can lie between two of them. */
  remember(sim: Sim): void { this.was = sim.s.players.map((p) => ({ x: p.x, y: p.y, z: p.z })); this.ballWas = { x: sim.s.ball.x, y: sim.s.ball.y, z: sim.s.ball.z }; }
  word(p: Player, word: string, color = '#ffffff'): void { this.bits.push({ x: p.x, y: p.y, z: p.z + 3.1, vx: 0, vy: 0, vz: 0.7, t: 0, of: 1.3, size: 0.36, color, word }); }
  dust(x: number, y: number, z: number, n: number, color: string, speed = 2): void {
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; this.bits.push({ x, y, z, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, vz: speed * (0.5 + (i % 3) * 0.5), t: 0, of: 0.5 + (i % 4) * 0.1, size: 0.1 + (i % 3) * 0.04, color }); }
  }
  scored(team: number, dunk: boolean): void {
    this.net = 1;
    this.shake = dunk && !this.still ? 1 : 0;
    this.dust(RIM.x, RIM.y, 2.7, dunk ? 22 : 14, TEAMS[team], dunk ? 3.4 : 2.4);
  }

  // ---- lines and shapes on the court ------------------------------------------------------------------
  private line(a: P3[], fill: string | null, edge: string | null = null, width = 0): void {
    const g = this.g;
    g.beginPath();
    a.forEach((p, i) => { const q = this.view.at(...p); if (i) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); });
    if (fill) { g.closePath(); g.fillStyle = fill; g.fill(); }
    if (edge) { g.strokeStyle = edge; g.lineWidth = width; g.lineJoin = g.lineCap = 'round'; g.stroke(); }
  }
  private floor(x0: number, y0: number, x1: number, y1: number, fill: string): void { this.line([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], fill); }
  private court(): void {
    const g = this.g;
    const { w } = this.view;
    const h = this.c.height;
    g.fillStyle = '#7d8478';
    g.fillRect(-40, -40, w + 80, h + 80);
    const far = this.view.at(0, -9).y;
    const sky = g.createLinearGradient(0, 0, 0, Math.max(1, far));
    sky.addColorStop(0, '#8c7fc9');
    sky.addColorStop(1, '#f3c9a5');
    g.fillStyle = sky;
    g.fillRect(-40, -40, w + 80, far + 40);
    // A row of windows where other courts have a fence.
    const k = this.view.at(0, -3.4).k;
    for (const b of this.walls) {
      this.line([[b.x, -3.4, 0], [b.x + 2.4, -3.4, 0], [b.x + 2.4, -3.4, b.h], [b.x, -3.4, b.h]], '#f7f3ea', INK, k * 0.05);
      this.line([[b.x, -3.4, b.h - 0.45], [b.x + 2.4, -3.4, b.h - 0.45], [b.x + 2.4, -3.4, b.h], [b.x, -3.4, b.h]], b.c, INK, k * 0.05);
      for (const [n, long] of [[1, 1.9], [1.45, 1.4]]) this.line([[b.x + 0.3, -3.4, b.h - n], [b.x + long, -3.4, b.h - n]], null, '#cfc8b8', k * 0.1);
    }
    this.floor(-9.2, -1.7, 9.2, 12.3, '#5d6660');
    this.floor(-COURT.half, 0, COURT.half, COURT.deep, '#e7d9bd');
    const m = this.view.at(0, 6).k;
    for (let y = 1; y < COURT.deep; y++) this.line([[-COURT.half, y, 0], [COURT.half, y, 0]], null, 'rgba(120,95,60,.14)', m * 0.025);
    this.floor(-2.45, 0, 2.45, 5.8, '#7a5bc0');
    const white = (a: P3[]) => this.line(a, null, '#fffdf5', m * 0.075);
    const arc = (cx: number, cy: number, r: number, a: number, b: number): P3[] => Array.from({ length: 41 }, (_, i) => { const t = a + ((b - a) * i) / 40; return [cx + Math.cos(t) * r, cy + Math.sin(t) * r, 0]; });
    white([[-COURT.half, 0, 0], [COURT.half, 0, 0], [COURT.half, COURT.deep, 0], [-COURT.half, COURT.deep, 0], [-COURT.half, 0, 0]]);
    white([[-2.45, 0, 0], [-2.45, 5.8, 0], [2.45, 5.8, 0], [2.45, 0, 0]]);
    white(arc(0, 5.8, 1.8, 0, Math.PI));
    const t = Math.acos(ARC.side / ARC.r);
    white([[ARC.side, 0, 0], ...arc(RIM.x, RIM.y, ARC.r, t, Math.PI - t), [-ARC.side, 0, 0]]);
    white(arc(0, COURT.deep, 1.8, Math.PI, TAU));
  }
  private hoop(): void {
    const g = this.g;
    const k = this.view.at(0, BOARD.y, 3).k;
    const pole: P3[] = [[0, -0.9, 0], [0, -0.9, 2.6], [0, BOARD.y - 0.1, 3.3]];
    this.line(pole, null, INK, k * 0.26);
    this.line(pole, null, '#9aa3a0', k * 0.17);
    const box = (x0: number, z0: number, x1: number, z1: number, fill: string | null) => this.line([[x0, BOARD.y, z0], [x1, BOARD.y, z0], [x1, BOARD.y, z1], [x0, BOARD.y, z1], [x0, BOARD.y, z0]], fill, INK, k * 0.05);
    box(-BOARD.half, BOARD.low, BOARD.half, BOARD.high, '#fbfaf5');
    box(-BOARD.half, BOARD.high - 0.28, BOARD.half, BOARD.high, '#f4b942');
    box(-0.32, 3.05, 0.32, 3.52, null);
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 3; i++) { const q = this.view.at(0.55 + i * 0.18, BOARD.y, BOARD.high - 0.14); g.beginPath(); g.arc(q.x, q.y, k * 0.055, 0, TAU); g.fill(); }
    this.rim(true);
  }
  /** The rim and its net. The front half is drawn again over a ball that is falling through. */
  private rim(all: boolean): void {
    const k = this.view.at(0, RIM.y, RIM.z).k;
    const at = (i: number): P3 => { const t = (i / 32) * TAU; return [RIM.x + Math.cos(t) * RIM.r, RIM.y + Math.sin(t) * RIM.r, RIM.z]; };
    const pull = 0.5 + Math.sin(this.net * 9) * this.net * 0.22;
    for (let i = 0; i < (all ? 32 : 17); i += 4) {
      const [a, b] = [at(i), at(i + 4)];
      const low = (p: P3, f: number, dz: number): P3 => [RIM.x + (p[0] - RIM.x) * f, RIM.y + (p[1] - RIM.y) * f, RIM.z - dz];
      this.line([a, low(b, 0.8, pull * 0.5), low(a, 0.55, pull)], null, '#ffffff', k * 0.035);
      if (all || i < 16) this.line([b, low(a, 0.8, pull * 0.5), low(b, 0.55, pull)], null, '#ffffff', k * 0.035);
    }
    const ring = Array.from({ length: all ? 33 : 17 }, (_, i) => at(i));
    this.line(ring, null, INK, k * 0.13);
    this.line(ring, null, '#ff8a1f', k * 0.075);
  }
  private disc(x: number, y: number, r: number, fill: string | null, edge: string | null, dash = false): void {
    const g = this.g;
    const s = this.view.at(x, y);
    g.beginPath();
    g.ellipse(s.x, s.y, s.k * r, s.k * r * this.view.flat(s), 0, 0, TAU);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (edge) { g.strokeStyle = edge; g.lineWidth = Math.max(1.5, s.k * 0.07); if (dash) g.setLineDash([s.k * 0.22, s.k * 0.16]); g.stroke(); g.setLineDash([]); }
  }
  private round(x: number, y: number, r: number, turn: number): void {
    const g = this.g;
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = '#f08a2c'; g.fill(); g.lineWidth = Math.max(1.5, r * 0.2); g.strokeStyle = INK; g.stroke();
    g.lineWidth = Math.max(1, r * 0.12);
    const [c, s] = [Math.cos(turn) * r, Math.sin(turn) * r];
    g.beginPath(); g.moveTo(x - c, y - s); g.lineTo(x + c, y + s); g.moveTo(x + s, y - c); g.lineTo(x - s, y + c); g.stroke();
  }

  // ---- an animal -----------------------------------------------------------------------------------------
  private player(sim: Sim, p: Player, at: Was, me: boolean, target: boolean): void {
    const g = this.g;
    const s = sim.s;
    const a = p.act;
    const has = s.ball.held === p.id;
    const ground = this.view.at(at.x, at.y);
    const spot = this.view.at(at.x, at.y, at.z);
    const px = spot.k * PX;
    this.disc(at.x, at.y, p.pose === 'screen' || p.pose === 'box' ? 0.86 : 0.7, `${TEAMS[p.team]}55`, me ? '#ffffff' : TEAMS[p.team]);
    if (target) this.disc(at.x, at.y, 0.98, null, '#ffffff', true);

    const cos = Math.cos(p.face);
    const side = Math.abs(cos) > 0.62;
    const view = side ? 'side' : Math.sin(p.face) > 0 ? 'front' : 'back';
    const flip = side && cos < 0;
    const speed = Math.hypot(p.vx, p.vy);
    const step = speed > 0.6 && at.z <= 0 ? [1, 0, 2, 0][Math.floor((s.tick + p.id * 5) / (speed > 6 ? 4 : 6)) % 4] : 0;
    const beat = s.tick * 0.09 + p.id * 1.7;
    let sx = 1;
    let sy = 1 + (step ? 0 : Math.sin(beat) * 0.014);
    let turn = 0;
    // Paws and ball in pixels of the picture, measured from between the feet; in a side view forward is to the right.
    let paws: [number, number][] = side ? [[11, 11 + step], [-5, 11 - step]] : [[-17, 11 + step], [17, 11 - step]];
    let ball: [number, number] | null = null;
    if (a.do === 'fall') { turn = 1.35; paws = side ? [[20, 22], [4, 44]] : [[-24, 40], [24, 34]]; }
    else if (a.do === 'aim' || a.do === 'fake') { const k = a.do === 'fake' ? Math.sin(Math.min(1, a.t / 20) * Math.PI) : 1; sy = 0.92; sx = 1.05; paws = side ? [[17, 40 + 12 * k], [23, 36 + 12 * k]] : [[-9, 42 + 12 * k], [9, 42 + 12 * k]]; ball = side ? [22, 46 + 13 * k] : [0, 50 + 13 * k]; }
    else if (a.do === 'shot') {
      const k = Math.min(1, a.t / 14);
      sy = 1.06; sx = 0.96;
      if (a.kind === 'fade') turn = -0.22 * k;
      if (a.kind === 'hook') { paws = side ? [[8, 74], [16, 30]] : [[-20, 30], [16, 74]]; ball = side ? [9, 82] : [16, 82]; } else { paws = side ? [[14, 58 + 12 * k], [20, 54 + 12 * k]] : [[-9, 58 + 10 * k], [9, 60 + 10 * k]]; ball = side ? [19, 67 + 12 * k] : [0, 69 + 10 * k]; }
    } else if (a.do === 'rush') {
      const k = Math.min(1, a.t / 14);
      sy = 1.06; sx = 0.97; turn = 0.12;
      const slam = a.kind === 'dunk' && a.t > 24 ? -16 : 0;
      paws = side ? [[20, 40 + 32 * k + slam], [a.kind === 'dunk' ? 27 : 12, 38 + (a.kind === 'dunk' ? 32 : 4) * k + slam]] : [[-9, 42 + 30 * k + slam], [9, 42 + (a.kind === 'dunk' ? 30 : 6) * k + slam]];
      ball = side ? [25, 47 + 33 * k] : [0, 50 + 31 * k];
    } else if (a.do === 'leap') { sy = 1.07; sx = 0.95; paws = side ? [[17, 72], [5, 70]] : [[-20, 70], [20, 70]]; }
    else if (a.do === 'throw') { const k = Math.max(0, 1 - a.t / 14); paws = side ? [[12 + 18 * k, 18 + 8 * k], [8 + 18 * k, 13 + 8 * k]] : [[-12, 16 + 8 * k], [12, 16 + 8 * k]]; }
    else if (a.do === 'steal') { const k = Math.sin(Math.min(1, a.t / 16) * Math.PI); paws = side ? [[12 + 22 * k, 17], [-6, 12]] : [[-18, 14], [12 + 14 * k, 14]]; turn = 0.1 * k; }
    else if (p.pose === 'hands') paws = side ? [[19, 60], [7, 64]] : [[-24, 56], [24, 56]];
    else if (p.pose === 'stance') { sy = 0.93; sx = 1.05; paws = side ? [[23, 20], [-17, 20]] : [[-28, 22], [28, 22]]; }
    else if (p.pose === 'box') { sy = 0.94; sx = 1.07; paws = side ? [[14, 14], [-22, 17]] : [[-28, 15], [28, 15]]; }
    else if (p.pose === 'screen') { sx = 1.04; paws = side ? [[13, 19], [9, 14]] : [[-7, 19], [7, 15]]; }
    else if (p.call > 0) paws = side ? [[17, 66], [-6, 11]] : [[-17, 12], [22, 66]];
    else if (has && s.phase === 'live') {
      if (p.dribble === 1) {
        const fast = a.do === 'drive' ? 0.36 : speed > 2 ? 0.27 : 0.21;
        const up = Math.abs(Math.cos(s.tick * fast));
        const z = 6 + up * 17;
        const hand: [number, number] = [side ? 24 : -25, Math.max(14, z + 7)];
        paws = side ? [hand, [-7, 14]] : [hand, [19, 16]];
        ball = side ? [26, z] : [-26, z];
        if (p.pose === 'post') { sx = 1.05; sy = 0.95; }
        if (a.do === 'drive') turn = 0.13;
      } else { paws = side ? [[16, 21], [20, 14]] : [[-10, 17], [10, 17]]; ball = side ? [22, 19] : [0, 17]; }
    } else if (has) { paws = side ? [[16, 21], [20, 14]] : [[-10, 17], [10, 17]]; ball = side ? [22, 19] : [0, 17]; }
    if (!has) ball = null;
    if (p.slow > 8) turn += Math.sin(s.tick * 0.7) * 0.07;

    g.save();
    g.translate(spot.x, spot.y);
    if (flip) g.scale(-1, 1);
    const [arm, paw] = ARMS[p.hero];
    // The heads are big, so raised arms go up behind them; from the side the far arm is always behind.
    const behind = (i: number, y: number) => view === 'back' || (side ? i === 1 : y > 45 && a.do !== 'aim' && a.do !== 'fake');
    const limbs = (back: boolean) => {
      paws.forEach(([x, y], i) => {
        if (behind(i, y) !== back) return;
        const x0 = side ? (i ? -2 : 5) : x < 0 ? -11 : 11;
        const y0 = 17;
        g.beginPath();
        g.moveTo(x0 * px, -y0 * px);
        g.quadraticCurveTo((x * 0.6 + x0 * 0.4 + (side ? 4 : Math.sign(x) * 7)) * px, -(y * 0.35 + y0 * 0.65 - 3) * px, x * px, -y * px);
        g.lineCap = 'round';
        for (const [w, c] of [[8.6, TEAMS[p.team]], [6.4, INK], [4.4, arm]] as const) { g.lineWidth = w * px; g.strokeStyle = c; g.stroke(); }
        for (const [r, c] of [[4.9, TEAMS[p.team]], [3.8, INK], [2.8, paw]] as const) { g.beginPath(); g.arc(x * px, -y * px, r * px, 0, TAU); g.fillStyle = c; g.fill(); }
      });
    };
    const held = () => { if (ball) this.round(ball[0] * px, -ball[1] * px, BALL_R * spot.k * 1.1, s.tick * 0.12); };
    if (view === 'back') held();
    limbs(true);
    g.save();
    if (a.do === 'fall') g.translate(0, -14 * px);
    g.rotate(turn);
    g.scale(sx, sy);
    const n = (view === 'front' ? 0 : view === 'side' ? 3 : 6) + step;
    g.imageSmoothingEnabled = true;
    g.drawImage(look(p.hero, n, p.team), -(29 + PAD) * px, -(64 + PAD) * px, (PW + PAD * 2) * px, (PH + PAD * 2) * px);
    g.restore();
    limbs(false);
    if (view !== 'back') held();
    g.restore();

    // Who it is: a big arrow for the player, the position for the others.
    const high = Math.max(64, ...(ball ? [ball[1] + 12] : []), ...paws.map((q) => q[1] + 9)) * px;
    const top = spot.y - high - spot.k * 0.12;
    if (me) {
      const r = Math.max(8 * (this.c.width / innerWidth), ground.k * 0.24);
      g.beginPath(); g.moveTo(spot.x - r, top - r * 1.5); g.lineTo(spot.x + r, top - r * 1.5); g.lineTo(spot.x, top); g.closePath();
      g.lineJoin = 'round'; g.lineWidth = r * 0.5; g.strokeStyle = TEAMS[p.team]; g.stroke(); g.fillStyle = '#ffffff'; g.fill();
    } else {
      const f = Math.max(10 * (this.c.width / innerWidth), ground.k * 0.26);
      g.font = `900 ${f}px ${FONT}`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const w = g.measureText(p.role).width + f * 0.7;
      g.fillStyle = TEAMS[p.team];
      // On the ring at the feet, where it hides nobody's face.
      const y = ground.y + ground.k * 0.32;
      g.beginPath(); g.roundRect(spot.x - w / 2, y, w, f * 1.25, f * 0.3); g.fill();
      g.fillStyle = '#ffffff';
      g.fillText(p.role, spot.x, y + f * 0.66);
    }
  }

  draw(sim: Sim, me: number, between: number, dt: number, i: Input): void {
    const g = this.g;
    const s = sim.s;
    const mix = (a: number, b: number) => (Math.abs(a - b) > 1.2 ? b : a + (b - a) * between);
    const spots = s.players.map((p, n): Was => { const o = this.was[n] ?? p; return Math.hypot(o.x - p.x, o.y - p.y) > 1 ? p : { x: mix(o.x, p.x), y: mix(o.y, p.y), z: mix(o.z, p.z) }; });
    const o = this.ballWas;
    const b = { x: mix(o.x, s.ball.x), y: mix(o.y, s.ball.y), z: mix(o.z, s.ball.z) };
    // The picture leans a little towards the ball, and closer when somebody goes up to the rim.
    const h = sim.holder;
    const rush = !this.still && ((h && h.act.do === 'rush') || (s.phase === 'dead' && s.fly.good && s.wait > 45)) ? 1 : 0;
    this.close += (rush - this.close) * (1 - Math.exp(-dt * 5));
    const goal = this.tall ? Math.max(-3.1, Math.min(3.1, (spots[me]?.x ?? 0) * 0.45 + b.x * 0.25)) : this.still ? 0 : b.x * 0.07;
    this.cx += (goal - this.cx) * (1 - Math.exp(-dt * 4));
    this.view.look({ x: this.cx * (1 - this.close * 0.4), fov: this.f * (1 - this.close * 0.12), y: 20.4 - this.close * 0.8 });
    if (this.net > 0) this.net = Math.max(0, this.net - dt * 1.5);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 3);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.shake > 0) g.translate(Math.sin(s.tick * 2.1) * this.shake * 9, Math.cos(s.tick * 1.7) * this.shake * 7);
    this.court();

    const mine = s.players[me];
    const target = h && h.id === me && s.phase === 'live' ? sim.aimPass(mine, i).id : -1;
    // Where a ball in the air will come down.
    if (!h && s.fly.kind !== 'pass' && s.fly.touched && s.phase === 'live' && b.z > 1.2) {
      if (s.tick - this.landAt > 5 || !this.land) { this.landAt = s.tick; const path = foresee(s.ball, RULES, SOLIDS, 1 / HZ, 50, 2); this.land = path.find((q, n) => n > 0 && q.z < 1.6 && q.vz < 0) ?? null; }
      if (this.land) { this.disc(this.land.x, this.land.y, 0.55, 'rgba(240,138,44,.28)', '#f08a2c', true); }
    } else this.land = null;

    const list: { y: number; draw: () => void }[] = s.players.map((p, n) => ({ y: spots[n].y, draw: () => this.player(sim, p, spots[n], n === me, n === target) }));
    list.push({ y: BOARD.y, draw: () => this.hoop() });
    if (!h) {
      const sh = this.view.at(b.x, b.y);
      const dark = Math.max(0.16, 0.42 - b.z * 0.06);
      g.beginPath(); g.ellipse(sh.x, sh.y, sh.k * (0.22 + b.z * 0.02), sh.k * (0.22 + b.z * 0.02) * this.view.flat(sh), 0, 0, TAU); g.fillStyle = `rgba(20,15,30,${dark})`; g.fill();
      const high = b.z > 2.2;
      list.push({ y: high && b.y > BOARD.y ? Math.max(b.y, BOARD.y + 0.1) : b.y, draw: () => { const q = this.view.at(b.x, b.y, b.z); this.round(q.x, q.y, BALL_R * q.k * 1.1, s.tick * 0.16); if (b.z < RIM.z + 0.12 && b.z > 2.2 && toRim(b) < 0.4) this.rim(false); } });
    }
    list.sort(GroundView.order).forEach((q) => q.draw());

    // Dust, words and the big word in the middle.
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    this.bits = this.bits.filter((q) => (q.t += dt) < q.of);
    for (const q of this.bits) {
      q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
      if (!q.word) { q.vz -= 9 * dt; if (q.z < 0) q.z = 0; }
      const at = this.view.at(q.x, q.y, q.z);
      g.globalAlpha = Math.min(1, (1 - q.t / q.of) * 2.2);
      if (q.word) { const f = Math.max(13 * (this.c.width / innerWidth), at.k * q.size); g.font = `900 ${f}px ${FONT}`; g.lineWidth = f * 0.3; g.strokeStyle = INK; g.strokeText(q.word, at.x, at.y); g.fillStyle = q.color; g.fillText(q.word, at.x, at.y); }
      else { const r = at.k * q.size; g.fillStyle = q.color; g.fillRect(at.x - r, at.y - r, r * 2, r * 2); g.fillStyle = '#ffffff'; g.fillRect(at.x - r, at.y - r, r * 2, r * 0.6); }
    }
    g.globalAlpha = 1;
    if (this.banner.t > 0) {
      this.banner.t -= dt;
      const f = Math.min(this.view.w * 0.11, this.view.h * 0.13);
      g.font = `900 ${f}px ${FONT}`;
      g.lineWidth = f * 0.22; g.strokeStyle = INK;
      const y = this.view.h * 0.42;
      g.globalAlpha = Math.min(1, this.banner.t * 5);
      g.strokeText(this.banner.word, this.view.w / 2, y);
      g.fillStyle = this.banner.color;
      g.fillText(this.banner.word, this.view.w / 2, y);
      g.globalAlpha = 1;
    }
  }
}
