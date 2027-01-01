// The picture: a camera high above the near sideline, the animals standing on the pitch as flat figures.
// It draws `Shot`s, which are what one step looked like, so that a replay is drawn just like the match.
import { image } from '../../../shared/content/image';
import { Figures, GroundView, clamp, fillWindow, words, type Spot } from '../../../shared/engine';
import { BALL, BOX, D, GH, GW, HZ, L, LOOKS, RING, SHIRTS, SIX, SPOT, TEAMS, type AnimalId, type Look } from './data';
import type { Move, Player, Sim } from './sim';
import { hyp } from '../../../shared/content/hyp';

const TAU = Math.PI * 2;
const MID = D / 2;
export const BLUE = '#2f7bff';
export const RED = '#f0322f';
/** Shirts by team, the keepers after them. */
const KIT = [BLUE, RED, '#4fd8ff', '#ff9126'];
const SUN = '#ffe14d';
const INK = '#0b0f1a';
const ANIMALS: AnimalId[] = [...TEAMS[0], ...TEAMS[1]];
const kitOf = (id: number) => KIT[(id > 10 ? 1 : 0) + (id % 11 ? 0 : 2)];
const W = 58;
const H = 68;
const FOOT = 65;
/** Units for one pixel of an animal. */
const PX = 3.9 / 56;
const at = Object.fromEntries(LOOKS.map((l, i) => [l, i])) as Record<Look, number>;

// ---- what one step looked like ----------------------------------------------------------------------
interface Man { x: number; y: number; z: number; face: number; move: Move | null; since: number; my: number; off: boolean }
export interface Shot { men: Man[]; x: number; y: number; z: number; cut: boolean; goal: -1 | 0 | 1; /** How many of these there are in a second. */ rate: number }
export function shot(sim: Sim, cut: boolean, rate = HZ): Shot {
  const s = sim.s;
  const man = (p: Player): Man => ({ x: p.x, y: p.y, z: p.z, face: p.face, move: p.move, since: p.since, my: p.my, off: p.off });
  return { men: s.players.map(man), x: s.ball.x, y: s.ball.y, z: s.ball.z, cut, goal: s.phase === 'goal' ? s.scored.at(-1)!.team : -1, rate };
}

// ---- the animals' pictures -----------------------------------------------------------------------------
let figures: Figures<AnimalId>;
const edges = new Map<string, string>();
/** Puts everybody into their team's shirt: the belly takes its colour and keeps its light and shade. */
export async function dress(pictures: Record<string, string[]>, sharp: number): Promise<void> {
  figures = new Figures<AnimalId>(W, H, W / 2, FOOT, sharp);
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  const all = {} as Record<AnimalId, string[]>;
  for (const [n, id] of ANIMALS.entries()) {
    const kit = kitOf(n);
    edges.set(id, kit);
    const col = [1, 3, 5].map((i) => parseInt(kit.slice(i, i + 2), 16));
    all[id] = [];
    for (const [k, src] of pictures[id].entries()) {
      const img = await image(`data:image/png;base64,${src}`);
      g.clearRect(0, 0, W, H);
      g.drawImage(img, 0, 0);
      const pic = g.getImageData(0, 0, W, H);
      const d = pic.data;
      let [top, end, left, right] = [H, 0, W, 0];
      for (let i = 0; i < W * H; i++) if (d[i * 4 + 3] > 99) { const y = (i / W) | 0; const x = i % W; top = Math.min(top, y); end = Math.max(end, y); left = Math.min(left, x); right = Math.max(right, x); }
      const lying = LOOKS[k] === 'right-slide';
      const [y0, y1] = [top + (end - top) * (lying ? 0.45 : 0.62), top + (end - top) * (lying ? 0.8 : 0.88)];
      const mid = (left + right) / 2;
      for (let y = Math.round(y0); y <= y1; y++) for (let x = Math.max(0, Math.round(mid - 13)); x <= Math.min(W - 1, mid + 13); x++) {
        const o = (y * W + x) * 4;
        const light = (d[o] * 0.3 + d[o + 1] * 0.59 + d[o + 2] * 0.11) / 255;
        if (d[o + 3] < 99 || light < 0.14) continue;
        for (let j = 0; j < 3; j++) d[o + j] = col[j] * (0.72 + 0.34 * light);
      }
      g.putImageData(pic, 0, 0);
      all[id].push(c.toDataURL());
    }
  }
  await figures.load(all);
  // Made now, so that nothing has to be made in the middle of the match.
  for (const id of ANIMALS) for (let k = 0; k < LOOKS.length; k++) figures.look(id, k, edges.get(id)!);
}
/** One animal on its own, for the pages around the match. */
export function portrait(n: number): HTMLCanvasElement {
  const from = figures.look(ANIMALS[n], at['down-0'], kitOf(n));
  const c = document.createElement('canvas');
  c.width = from.width;
  c.height = from.height;
  c.getContext('2d')!.drawImage(from, 0, 0);
  return c;
}

// ---- things painted once ------------------------------------------------------------------------------------
const ADS = [['#4b3a9e', 'NEW TAB  +'], ['#0f6b63', 'LOADING…'], ['#8a2d6d', '404'], ['#6b5512', 'ACCEPT COOKIES'], ['#30343f', 'SCROLL ↓'], ['#7a4320', 'BROWSIEGE']] as const;
const paint = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!); return c; };
const AD = 11;
const boards = ADS.map(([color, word]) => paint(AD * 24, 44, (g) => {
  g.fillStyle = color;
  g.fillRect(0, 0, AD * 24, 44);
  g.fillStyle = '#ffffff14';
  g.fillRect(0, 0, AD * 24, 5);
  words(g, word, (AD * 24) / 2, 24, 27, '#ffffff');
}));
const HAIR = ['#e9c98a', '#b9c2d6', '#8fd0a8', '#d7a4e0', '#f0ede2', '#9a8f86', '#ffc861'];
const heads = HAIR.map((c) => paint(24, 24, (g) => {
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(3, 3, 18, 19, 7);
  g.fill();
  g.fillStyle = '#1a1f2e';
  g.fillRect(7.5, 9, 3, 5);
  g.fillRect(13.5, 9, 3, 5);
}));
const ROWS = 10;
const SEAT = 1.7;
const ROW = 60;
/** A stretch of each row, shown again and again. Two pictures: sitting, and up for a goal. */
const crowd = Array.from({ length: ROWS }, (_, r) => paint(ROW * SEAT * 14, 34, (g) => {
  g.fillStyle = r % 2 ? '#232a3d' : '#2b334a';
  g.fillRect(0, 12, ROW * SEAT * 14, 22);
  for (let i = 0; i < ROW; i++) if ((i * 7 + r * 13) % 11) g.drawImage(heads[(i * 5 + r * 3 + ((i * i) % 7)) % 7], (i + 0.5) * SEAT * 14 - 11, 3 + ((i * 3 + r) % 3), 22, 22);
}));
const tags = new Map<string, HTMLCanvasElement>();
/** The name of a friend, over whom they steer. */
function tag(name: string): HTMLCanvasElement {
  if (!tags.has(name)) tags.set(name, paint(220, 34, (g) => { g.font = '700 26px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = '#0a1020e6'; g.strokeText(name, 110, 18, 210); g.fillStyle = '#ffffff'; g.fillText(name, 110, 18, 210); }));
  return tags.get(name)!;
}
const numbers = new Map<string, HTMLCanvasElement>();
function number(n: number): HTMLCanvasElement {
  const k = `${n}`;
  if (!numbers.has(k)) numbers.set(k, paint(56, 44, (g) => words(g, k, 28, 23, 32, '#ffffff', '#0a1020e6')));
  return numbers.get(k)!;
}

export interface Hud { me: number; charge: number; aim: { id: number } | null; target: number; /** Whom friends steer. */ mates?: { id: number; name: string }[] }

export class Stage {
  private g: CanvasRenderingContext2D;
  private view = new GroundView();
  private dpr = 1;
  private fx = L / 2;
  private fy = MID;
  private zoom = 1;
  private snap = true;
  /** How far each has run, for the legs. */
  private legs = Array.from({ length: 22 }, () => 0);
  private side = Array.from({ length: 22 }, () => 1);
  private roll = 0;
  private lift = 0;
  private time = 0;
  phone = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d', { alpha: false })!;
    addEventListener('resize', () => this.fit());
    this.fit();
  }
  fit(): void {
    this.dpr = fillWindow(this.canvas);
    this.view.size(this.canvas.width, this.canvas.height);
  }
  cut(): void { this.snap = true; }

  // ---- the camera ----------------------------------------------------------------------------------------
  private aim(b: Shot, dt: number, close: boolean): void {
    const { w, h } = this.view;
    const wide = w / h;
    // So much of the pitch from left to right, but never so little that the near players fill the picture.
    const take = close ? (wide > 1 ? 40 : 24) : wide < 1 ? 34 : this.phone ? 55 : clamp(35.5 * wide, 56, 74);
    const half = take / 2;
    const x = clamp(b.x, Math.min(L / 2, half - 9), Math.max(L / 2, L - half + 9));
    const y = clamp(MID + (b.y - MID) * (close ? 0.85 : this.phone ? 0.6 : 0.4), close ? 6 : 16, D - (close ? 8 : 17)) + (close ? 0 : wide < 1 ? -2 : 2.6);
    const k = this.snap ? 1 : 1 - Math.exp(-dt * (close ? 5 : 2.6));
    this.snap = false;
    this.fx += (x - this.fx) * k;
    this.fy += (y - this.fy) * k;
    this.zoom = take;
    const far = 60;
    const tilt = close ? 0.36 : 0.44;
    this.view.look({ x: this.fx, y: this.fy + Math.cos(tilt) * far, z: Math.sin(tilt) * far, tilt, fov: 2 * Math.atan(((this.zoom / 2) * (h / w)) / far) });
  }

  // ---- the ground ------------------------------------------------------------------------------------------
  private quad(a: [number, number, number][], color: string): void {
    const g = this.g;
    g.fillStyle = color;
    g.beginPath();
    for (let i = 0; i < a.length; i++) { const q = a[i], p = this.view.at(q[0], q[1], q[2]); if (!p.k) return; g.lineTo(p.x, p.y); }
    g.closePath();
    g.fill();
  }
  /** A board that stands between two places, from one height to another. */
  private stand(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: string): void {
    const { g, view } = this, a = view.at(x0, y0, z0), b = view.at(x1, y1, z0), c = view.at(x1, y1, z1), d = view.at(x0, y0, z1);
    g.fillStyle = color;
    if (!a.k || !b.k || !c.k || !d.k) return;
    g.beginPath();
    g.lineTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y);
    g.closePath();
    g.fill();
  }
  private flat(x0: number, y0: number, x1: number, y1: number, color: string): void { this.level(x0, y0, x1, y1, 0, color); }
  /** A level stretch at a height. Hundreds of these are in a picture, so no lists are made for their corners. */
  private level(x0: number, y0: number, x1: number, y1: number, z: number, color: string): void {
    const { g, view } = this, a = view.at(x0, y0, z), b = view.at(x1, y0, z), c = view.at(x1, y1, z), d = view.at(x0, y1, z);
    g.fillStyle = color;
    if (!a.k || !b.k || !c.k || !d.k) return;
    g.beginPath();
    g.lineTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y);
    g.closePath();
    g.fill();
  }
  private ground(): void {
    const { g, view } = this;
    g.fillStyle = '#2f6f35';
    g.fillRect(0, 0, view.w, view.h);
    const n = 12;
    for (let i = 0; i < n; i++) this.flat((i / n) * L, 0, ((i + 1) / n) * L, D, i % 2 ? '#4ea34b' : '#469844');
    const t = 0.13;
    const white = '#eefbea';
    const line = (x0: number, y0: number, x1: number, y1: number) => this.flat(Math.min(x0, x1) - t, Math.min(y0, y1) - t, Math.max(x0, x1) + t, Math.max(y0, y1) + t, white);
    line(0, 0, L, 0); line(0, D, L, D); line(0, 0, 0, D); line(L, 0, L, D); line(L / 2, 0, L / 2, D);
    const arc = (cx: number, cy: number, r: number, from: number, to: number) => {
      const m = Math.ceil(Math.abs(to - from) * 8);
      g.beginPath();
      for (let i = 0; i <= m; i++) { const a = from + ((to - from) * i) / m; const p = view.at(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.lineTo(p.x, p.y); }
      g.lineWidth = Math.max(1, view.at(cx, cy).k * 0.2);
      g.strokeStyle = white;
      g.stroke();
    };
    arc(L / 2, MID, RING, 0, TAU);
    for (const [x, o] of [[0, 1], [L, -1]]) {
      for (const b of [BOX, SIX]) { line(x, MID - b.half, x + o * b.deep, MID - b.half); line(x, MID + b.half, x + o * b.deep, MID + b.half); line(x + o * b.deep, MID - b.half, x + o * b.deep, MID + b.half); }
      const w = Math.acos((BOX.deep - SPOT) / RING);
      const c = o > 0 ? 0 : Math.PI;
      arc(x + o * SPOT, MID, RING, c - w, c + w);
      this.dot(x + o * SPOT, MID, 0.3, white);
      for (const y of [0, D]) arc(x, y, 1.6, c, c + (o > 0 === (y === 0) ? 1 : -1) * (Math.PI / 2));
    }
    this.dot(L / 2, MID, 0.32, white);
  }
  private dot(x: number, y: number, r: number, color: string): Spot {
    const { g, view } = this;
    const p = view.at(x, y);
    g.fillStyle = color;
    g.beginPath();
    g.ellipse(p.x, p.y, r * p.k, r * p.k * view.flat(p), 0, 0, TAU);
    g.fill();
    return p;
  }

  // ---- around it ----------------------------------------------------------------------------------------------
  private around(shot: Shot): void {
    const { g, view } = this;
    // Everything here faces the camera, so a picture of it only has to be made larger or smaller.
    const jump = shot.goal >= 0 ? 1 : 0;
    this.lift += (jump - this.lift) * 0.08;
    const top = view.at(0, -6 - ROWS * 2, ROWS * 1.5 + 2);
    const sky = g.createLinearGradient(0, 0, 0, Math.max(1, top.y));
    sky.addColorStop(0, '#10162a');
    sky.addColorStop(1, '#26304a');
    g.fillStyle = sky;
    g.fillRect(0, 0, view.w, Math.max(0, view.at(0, -6).y));
    for (let r = ROWS - 1; r >= 0; r--) {
      const y = -6 - r * 2;
      const z = r * 1.5;
      const p = view.at(0, y, z);
      const long = ROW * SEAT * p.k;
      const tall = 34 / 14 * p.k;
      const hop = this.lift * Math.abs(Math.sin(this.time * 9 + r * 1.7)) * 0.7 * p.k;
      const first = Math.floor(-p.x / long);
      for (let i = first; p.x + i * long < view.w; i++) g.drawImage(crowd[r], p.x + i * long, p.y - tall - hop, long + 1, tall + hop);
    }
    this.flank(-7, shot);
    this.flank(L + 7, shot);
    for (let i = -3; i < 13; i++) {
      const p = view.at(-18 + i * AD, -4);
      if (p.x > view.w || p.x + AD * p.k < 0) continue;
      g.drawImage(boards[((i % 6) + 6) % 6], p.x, p.y - 1.7 * p.k, AD * p.k + 1, 1.7 * p.k);
    }
  }
  /** The stand behind a goal, seen from the side. */
  private flank(x: number, shot: Shot): void {
    const { g, view } = this;
    const out = Math.sign(x);
    const edge = view.at(x, -4);
    if (out < 0 ? view.at(x, D).x < 0 && edge.x < 0 : edge.x > view.w && view.at(x, D).x > view.w) return;
    const [y0, y1] = [-5, D + 12];
    this.flat(x, y0, x + out * 60, y1, '#1d2436');
    for (let r = 6; r >= 0; r--) {
      const a = x + out * (2.5 + r * 2.2);
      const z = r * 1.5;
      this.stand(a, y0, z - 1.5, a, y1, z + 0.9, r % 2 ? '#232a3d' : '#2b334a');
      this.level(a, y0, a + out * 2.2, y1, z + 0.9, r % 2 ? '#1c2233' : '#242b40');
      for (let i = 0; i < (y1 - y0) / SEAT; i++) {
        if (!((i * 7 + r * 5) % 9)) continue;
        const hop = shot.goal >= 0 ? Math.abs(Math.sin(this.time * 9 + i * 1.3 + r)) * 0.6 : 0;
        const p = view.at(a + out * 0.8, y0 + (i + 0.5) * SEAT, z + 1.6 + hop);
        if (p.x < -20 || p.x > view.w + 20 || p.y > view.h + 20) continue;
        const d = 1.5 * p.k;
        g.drawImage(heads[(i * 3 + r * 5) % 7], p.x - d / 2, p.y - d / 2, d, d);
      }
    }
    for (let i = 0; i < 6; i++) { const y = -4 + i * AD; this.stand(x, y, 0, x, y + AD, 1.7, ADS[(i + (out > 0 ? 3 : 0)) % 6][0]); }
  }
  private bar(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, w: number, color: string): void {
    const g = this.g;
    const p = this.view.at(x0, y0, z0);
    const q = this.view.at(x1, y1, z1);
    g.strokeStyle = color;
    g.lineWidth = Math.max(1, w * p.k);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.lineTo(q.x, q.y);
    g.stroke();
  }
  /** The goal in two parts, so that somebody can stand in it. */
  private goal(x: number, near: boolean): void {
    const out = x ? 1 : -1;
    const [y0, y1] = [MID - GW, MID + GW];
    const back = x + out * 3.2;
    const roof = x + out * 1.4;
    const net = 'rgba(255,255,255,.42)';
    const wall = (y: number) => { for (let i = 0; i <= 5; i++) { const z = (GH * i) / 5; const e = back + (roof - back) * (i / 5); this.bar(x, y, z, e, y, z, 0.05, net); } for (let i = 1; i < 4; i++) { const f = i / 4; this.bar(x + (back - x) * f, y, 0, x + (roof - x) * f, y, GH, 0.05, net); } };
    if (!near) {
      wall(y0);
      for (let i = 0; i <= 10; i++) { const y = y0 + ((y1 - y0) * i) / 10; this.bar(back, y, 0, roof, y, GH, 0.05, net); }
      for (let i = 0; i <= 5; i++) { const e = back + (roof - back) * (i / 5); this.bar(e, y0, (GH * i) / 5, e, y1, (GH * i) / 5, 0.05, net); }
      this.bar(x, y0, 0, x, y0, GH, 0.32, '#ffffff');
      return;
    }
    for (let i = 0; i <= 10; i++) { const y = y0 + ((y1 - y0) * i) / 10; this.bar(x, y, GH, roof, y, GH, 0.05, net); }
    wall(y1);
    this.bar(x, y0, GH, x, y1, GH, 0.32, '#ffffff');
    this.bar(x, y1, 0, x, y1, GH, 0.32, '#ffffff');
  }

  // ---- the players --------------------------------------------------------------------------------------------------
  private man(id: number, m: Man, speed: number, shot: Shot, hud: Hud, dt: number, live: boolean): void {
    const { g, view } = this;
    const ground = view.at(m.x, m.y);
    const p = view.at(m.x, m.y, m.z);
    if (p.x < -90 * this.dpr || p.x > view.w + 90 * this.dpr) return;
    const me = live && id === hud.me;
    const mate = live ? hud.mates?.find((x) => x.id === id) : undefined;
    if (me || mate) {
      g.strokeStyle = me ? SUN : '#ffffff';
      g.lineWidth = 0.17 * ground.k;
      g.beginPath();
      g.ellipse(ground.x, ground.y, 1.65 * ground.k, 1.65 * ground.k * view.flat(ground), 0, 0, TAU);
      g.stroke();
    }
    this.dot(m.x, m.y, 1.2, 'rgba(8,30,12,.36)');
    const [c, s] = [Math.cos(m.face), Math.sin(m.face)];
    if (Math.abs(c) > 0.2) this.side[id] = Math.sign(c);
    let face = this.side[id];
    // Seen from the side most of the time, from the front or the back only when clearly going that way.
    const way = Math.abs(c) > 0.55 ? 'right' : s > 0 ? 'down' : 'up';
    this.legs[id] += speed * dt;
    const step = (['0', '1', '0', '2'] as const)[Math.floor(this.legs[id] / 1.25) % 4];
    let look: Look = `${way}-${speed > 1 ? step : '0'}`;
    let turn = speed > 9 && way === 'right' ? 0.1 : 0;
    let tall = speed > 1 ? 1 : 1 + Math.sin(this.time * 3 + id) * 0.012;
    let up = 0;
    let lying = false;
    const since = m.since;
    if (m.move === 'kick' && since < 13) { look = `${way}-kick`; }
    else if (m.move === 'throw' && since < 14) tall = 1.08 - since * 0.01;
    else if (m.move === 'head') turn = 0.32 * Math.sin((Math.min(since, 20) / 20) * Math.PI);
    else if (m.move === 'slide') { look = 'right-slide'; face = c < 0 ? -1 : 1; lying = true; if (since > 42) { look = 'right-0'; tall = 0.7 + (since - 42) * 0.03; } }
    else if (m.move === 'fall') { const k = since < 9 ? since / 9 : since > 46 ? Math.max(0, 1 - (since - 46) / 12) : 1; look = 'right-0'; turn = 1.45 * k; up = 0.7 * k; lying = k > 0.3; }
    else if (m.move === 'dive') {
      // The goal runs away from the camera, so the keeper goes over towards it or away from it.
      const k = since < 10 ? since / 10 : since > 46 ? Math.max(0, 1 - (since - 46) / 14) : 1;
      look = 'right-0';
      face = id < 11 === m.x < L / 2 ? 1 : m.x < L / 2 ? 1 : -1;
      turn = (m.my < 0 ? 0.75 : 2.1) * k;
      tall = 1 - 0.12 * k;
      up = 0.8 * k;
      lying = k > 0.3;
    } else if (me && hud.charge > 0.04) look = way === 'right' ? 'right-back' : look;
    if (shot.goal === (id > 10 ? 1 : 0) && !m.move) up = Math.abs(Math.sin(this.time * 7 + id * 1.3)) * 1.1;
    const size = PX * p.k;
    figures.draw(g, ANIMALS[id], at[look], edges.get(ANIMALS[id])!, { x: p.x, y: p.y - up * p.k, face, turn, tall, size });
    if (!lying) { const w = 2.05 * p.k; const n = number(SHIRTS[id % 11]); g.drawImage(n, p.x - w / 2 + face * Math.sin(turn) * 0.9 * p.k, p.y - (up + 0.98) * p.k - (w * 44) / 56 / 2, w, (w * 44) / 56); }
    const head = p.y - 4.25 * p.k;
    if (mate && !me) { const w = 7.4 * p.k; g.drawImage(tag(mate.name), p.x - w / 2, head - (w * 34) / 220, w, (w * 34) / 220); }
    if (!me) return;
    g.fillStyle = SUN;
    g.strokeStyle = INK;
    g.lineWidth = 0.1 * p.k;
    g.beginPath();
    g.moveTo(p.x - 0.62 * p.k, head - 0.8 * p.k);
    g.lineTo(p.x + 0.62 * p.k, head - 0.8 * p.k);
    g.lineTo(p.x, head);
    g.closePath();
    g.stroke();
    g.fill();
    if (hud.charge > 0.04) {
      const [w, h] = [4.6 * p.k, 0.62 * p.k];
      g.fillStyle = INK;
      g.fillRect(p.x - w / 2 - 2, head - 2.1 * p.k - 2, w + 4, h + 4);
      g.fillStyle = hud.charge > 0.85 ? RED : hud.charge > 0.6 ? '#ffa62b' : '#7ee06f';
      g.fillRect(p.x - w / 2, head - 2.1 * p.k, w * hud.charge, h);
    }
  }
  private ball(a: Shot, speed: number, dt: number): void {
    const { g, view } = this;
    this.roll += speed * dt * 0.9;
    const s = this.dot(a.x, a.y, 0.52, 'rgba(8,30,12,.45)');
    const p = view.at(a.x, a.y, a.z);
    // A thread down to the shadow shows how high it is.
    if (a.z > 3) { g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = Math.max(1, 0.07 * p.k); g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(p.x, p.y); g.stroke(); }
    const r = BALL.r * 1.28 * p.k;
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#10131c';
    g.lineWidth = Math.max(1.5, r * 0.18);
    g.beginPath();
    g.arc(p.x, p.y, r, 0, TAU);
    g.stroke();
    g.fill();
    g.fillStyle = '#10131c';
    for (let j = 0; j < 4; j++) {
      const c = j ? r * 0.92 : 0;
      const w = this.roll + (j * TAU) / 3;
      const [cx, cy] = [p.x + Math.cos(w) * c, p.y + Math.sin(w) * c];
      g.save();
      g.beginPath();
      g.arc(p.x, p.y, r, 0, TAU);
      g.clip();
      g.beginPath();
      for (let i = 0; i < 5; i++) g.lineTo(cx + r * 0.36 * Math.cos(i * 1.2566 + w), cy + r * 0.36 * Math.sin(i * 1.2566 + w));
      g.fill();
      g.restore();
    }
  }

  /** `b` is the last step, `a` the one before it, `t` how far between them the picture is. */
  draw(a: Shot, b: Shot, t: number, dt: number, hud: Hud, replay = false): void {
    this.time += dt;
    if (b.cut) t = 1;
    const mix = (p: number, q: number) => p + (q - p) * t;
    const now: Shot = { ...b, x: mix(a.x, b.x), y: mix(a.y, b.y), z: mix(a.z, b.z) };
    this.aim(now, dt, replay);
    this.ground();
    this.around(now);
    const g = this.g;
    if (hud.aim && !replay) this.arrow(b.men[hud.aim.id]);
    if (hud.target >= 0 && !replay && !b.men[hud.target].off) { const m = b.men[hud.target]; const p = this.view.at(m.x, m.y); g.strokeStyle = 'rgba(255,225,77,.6)'; g.lineWidth = 0.1 * p.k; g.setLineDash([0.6 * p.k, 0.5 * p.k]); g.beginPath(); g.ellipse(p.x, p.y, 1.6 * p.k, 1.6 * p.k * this.view.flat(p), 0, 0, TAU); g.stroke(); g.setLineDash([]); }
    const things: { y: number; draw: () => void }[] = [];
    const speed = (p: { x: number; y: number }, q: { x: number; y: number }) => (b.cut ? 0 : hyp(q.x - p.x, q.y - p.y) * b.rate);
    b.men.forEach((m, i) => {
      if (m.off) return;
      const p = a.men[i];
      const at = b.cut ? m : { ...m, x: mix(p.x, m.x), y: mix(p.y, m.y), z: mix(p.z, m.z) };
      const v = speed(p, m);
      things.push({ y: at.y, draw: () => this.man(i, at, v, now, hud, replay ? dt * 0.5 : dt, !replay) });
    });
    things.push({ y: now.y + 0.05, draw: () => this.ball(now, speed(a, b), dt) });
    for (const x of [0, L]) things.push({ y: MID - GW, draw: () => this.goal(x, false) }, { y: MID + GW, draw: () => this.goal(x, true) });
    for (const o of things.sort(GroundView.order)) o.draw();
  }
  /** Where a set piece is going to go. */
  private arrow(m: Man): void {
    const [c, s] = [Math.cos(m.face), Math.sin(m.face)];
    const to = (u: number, v: number): [number, number, number] => [m.x + c * u - s * v, m.y + s * u + c * v, 0];
    this.quad([to(2.6, -0.22), to(8, -0.22), to(8, 0.22), to(2.6, 0.22)], 'rgba(255,225,77,.85)');
    this.quad([to(8, -0.9), to(10, 0), to(8, 0.9)], 'rgba(255,225,77,.85)');
  }
}

/** The whole pitch from above. */
export function map(c: HTMLCanvasElement, b: Shot, me: number, mates: number[] = []): void {
  const g = c.getContext('2d')!;
  const k = c.width / (L + 6);
  const X = (x: number) => (x + 3) * k;
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(16,52,26,.8)';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = 'rgba(255,255,255,.6)';
  g.lineWidth = Math.max(1, k * 0.5);
  g.strokeRect(X(0), X(0), L * k, D * k);
  for (const x of [0, L - BOX.deep]) g.strokeRect(X(x), X(MID - BOX.half), BOX.deep * k, BOX.half * 2 * k);
  g.beginPath();
  g.moveTo(X(L / 2), X(0));
  g.lineTo(X(L / 2), X(D));
  g.stroke();
  b.men.forEach((m, i) => {
    if (m.off) return;
    g.beginPath();
    g.arc(X(m.x), X(m.y), (i === me ? 2.7 : 2) * k, 0, TAU);
    g.fillStyle = kitOf(i);
    g.fill();
    if (i === me || mates.includes(i)) { g.strokeStyle = i === me ? SUN : '#ffffff'; g.lineWidth = 1.1 * k; g.stroke(); }
  });
  g.beginPath();
  g.arc(X(b.x), X(b.y), 1.4 * k, 0, TAU);
  g.fillStyle = '#ffffff';
  g.fill();
}
