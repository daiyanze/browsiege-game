// Draws a round from above at a slant, in the colours and with the figures of 撤离 404. It only reads the state, and
// keeps what is for the eye alone: messages flying, sparks, boxes coming down.
import { around } from '../../../shared/content/paint';
import { Camera, fillWindow, words } from '../../../shared/engine';
import { AD, BOX, CARD, CAST, COLS, FLAME, FOLD, HANG, HAUL, HOME1, HOME2, LEFT, LINK1, LINK2, PHOTO, POP, RIGHT, ROWS, SHUT, TORN, WALL, type HeroId, type Item, type Skill } from './data';
import { WAYS, cellOf, type Bubble, type GameEvent, type Person, type Sim } from './sim';
import { T } from './words';

export const C = 48;
const W = COLS * C, H = ROWS * C;
/** The wall above the field. */
const TOP = 44;
const TAU = Math.PI * 2;
const INK = '#1a0b24';
export const TEAMS = ['#2f7de1', '#e8483f', '#2f9e77', '#ef8a1f', '#8a5bd0', '#e0569a', '#16a0b4', '#7d8a1e'];
const SOFT = ['#9cc6ff', '#ffb0a8', '#a4e3c6', '#ffd3a0', '#d3bdf7', '#ffb9da', '#a5e6ee', '#dbe391'];
const SHEET = { w: 58, h: 68, ax: 28, ay: 64 };
interface Look { ground: string; mark: string; edge: string; top: string; rim: string; face: string; lit: string; belt: string }
/** From the dark footer to the bright head of the page. */
const LOOKS: Look[] = [
  { ground: '#6b4668', mark: '#7d5579', edge: '#55344f', top: '#35203a', rim: '#5b3b60', face: '#241529', lit: '#f2a65a', belt: '#55344f' },
  { ground: '#c9704a', mark: '#d8845c', edge: '#a95636', top: '#6d2c33', rim: '#93424a', face: '#4b1c26', lit: '#ffc46b', belt: '#a95636' },
  { ground: '#e0a458', mark: '#ebb875', edge: '#c1853d', top: '#8a4b34', rim: '#b06a4a', face: '#623023', lit: '#ffe09a', belt: '#b97a3c' },
  { ground: '#f6dca6', mark: '#e9c684', edge: '#dcb877', top: '#c4744c', rim: '#de9468', face: '#984f33', lit: '#fff3cf', belt: '#dcb877' },
];
type G = CanvasRenderingContext2D;
const canvas = (w: number, h: number): [HTMLCanvasElement, G] => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return [c, c.getContext('2d')!]; };
/** A number from 0 to 1 that is always the same for the same place. */
const chance = (a: number, b: number, c = 0) => { let h = Math.imul(a + 17, 374761393) ^ Math.imul(b + 31, 668265263) ^ Math.imul(c + 7, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const rr = (g: G, x: number, y: number, w: number, h: number, r: number | number[], c: string) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const oval = (g: G, x: number, y: number, a: number, b: number) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); };

const TINT: Record<Exclude<Skill, ''> | Item, string> = { undo: '#b8489a', step: '#3a86b8', popup: '#d9772b', ghost: '#5b4a72', direct: '#2f7de1', jump: '#4f9e3a', more: '#2f9e77', far: '#e39015', fast: '#8a5bd0', push: '#d0566a', redo: '#fffdf5', mute: '#33406b', timer: '#22a3b5' };
/** The sign of a thing one can find, `z` wide. */
export function icon(g: G, kind: Item | Exclude<Skill, ''> | 'file', x: number, y: number, z: number, color = ''): void {
  g.save(); g.translate(x, y); g.scale(z / 32, z / 32);
  g.lineCap = g.lineJoin = 'round';
  if (kind === 'file') {
    // An attachment: a sheet with a paper clip.
    g.fillStyle = INK; g.beginPath(); g.roundRect(-13, -16, 26, 32, 4); g.fill();
    g.fillStyle = '#fffdf5'; g.beginPath(); g.moveTo(-10, -13); g.lineTo(4, -13); g.lineTo(10, -7); g.lineTo(10, 13); g.lineTo(-10, 13); g.fill();
    g.fillStyle = color || TEAMS[0]; g.fillRect(-7, 5, 14, 5); g.strokeStyle = color || TEAMS[0]; g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(3, -5); g.lineTo(3, 0); g.arc(0, 0, 3, 0, Math.PI); g.lineTo(-3, -7); g.arc(-1, -7, 2, Math.PI, 0); g.stroke();
    g.restore(); return;
  }
  rr(g, -16, -16, 32, 32, 8, INK); rr(g, -13.5, -13.5, 27, 27, 6, TINT[kind]);
  g.strokeStyle = g.fillStyle = kind === 'redo' ? TEAMS[0] : '#fff'; g.lineWidth = 3.6; g.beginPath();
  if (kind === 'more') { g.moveTo(-7, 0); g.lineTo(7, 0); g.moveTo(0, -7); g.lineTo(0, 7); g.stroke(); }
  else if (kind === 'far') { g.moveTo(-8, 0); g.lineTo(8, 0); g.moveTo(-4, -4.5); g.lineTo(-8.5, 0); g.lineTo(-4, 4.5); g.moveTo(4, -4.5); g.lineTo(8.5, 0); g.lineTo(4, 4.5); g.stroke(); }
  else if (kind === 'fast') for (let i = 0; i < 3; i++) g.fillRect(-9 + i * 6.5, 7 - (i + 1) * 5, 4.6, (i + 1) * 5);
  else if (kind === 'push') { g.moveTo(-8, 5); g.quadraticCurveTo(-6, -4, 6, -3); g.moveTo(2, -8); g.lineTo(7.5, -3); g.lineTo(2, 3); g.stroke(); }
  else if (kind === 'redo') { g.arc(0, 0, 7.5, -0.6, 4.6); g.stroke(); g.beginPath(); g.moveTo(3, -8.5); g.lineTo(9.5, -6); g.lineTo(5, -1); g.fill(); }
  else if (kind === 'mute') { g.arc(0, 0, 8.5, 0, TAU); g.moveTo(-4, 0); g.lineTo(4, 0); g.stroke(); }
  else if (kind === 'undo') { rr(g, -9, -8, 18, 13, 5, '#fff'); g.fillStyle = TINT.undo; g.strokeStyle = TINT.undo; g.lineWidth = 2.8; g.beginPath(); g.moveTo(-3.5, -4.5); g.lineTo(3.5, 1.5); g.moveTo(3.5, -4.5); g.lineTo(-3.5, 1.5); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-6, 4); g.lineTo(-7, 10); g.lineTo(0, 4); g.fill(); }
  else if (kind === 'step') { g.moveTo(8, 0); g.lineTo(-7, 0); g.moveTo(-1, -6.5); g.lineTo(-7.5, 0); g.lineTo(-1, 6.5); g.stroke(); }
  else if (kind === 'popup') { rr(g, -9, -8, 18, 16, 3, '#fff'); g.fillStyle = TINT.popup; g.fillRect(-6.5, -2.5, 13, 8); g.fillRect(4, -6.5, 2.8, 2.8); }
  else if (kind === 'ghost') { rr(g, -10, -3.5, 20, 3, 1.5, '#fff'); rr(g, -6, -9, 12, 7, 3, '#fff'); g.lineWidth = 2.6; for (const x of [-4.8, 4.8]) { g.beginPath(); g.arc(x, 5, 3.4, 0, TAU); g.stroke(); } g.beginPath(); g.moveTo(-1.4, 4.6); g.lineTo(1.4, 4.6); g.stroke(); }
  else if (kind === 'direct') { g.beginPath(); g.moveTo(-9, -8); g.lineTo(10, 0); g.lineTo(-9, 8); g.lineTo(-5.500, 0); g.fill(); }
  else if (kind === 'jump') { rr(g, -3, 1, 6, 8, 1.5, '#fff'); g.lineWidth = 3.2; g.beginPath(); g.moveTo(-9, 5); g.quadraticCurveTo(-1, -15, 7.5, 1); g.moveTo(8.5, -5); g.lineTo(8, 2.5); g.lineTo(1.500, -0.5); g.stroke(); }
  else { g.arc(0, 0, 8, 0, TAU); g.moveTo(0, -4); g.lineTo(0, 0); g.lineTo(3.5, 2); g.lineWidth = 3; g.stroke(); }
  g.restore();
}
/** A message bubble around 0, 0 with so many of its dots lit. */
export function balloon(g: G, color: string, lit: number, held = false): void {
  g.fillStyle = INK; g.beginPath(); g.roundRect(-22, -20, 44, 34, 13); g.fill(); g.beginPath(); g.moveTo(-14, 8); g.lineTo(-17, 25); g.lineTo(4, 11); g.fill();
  g.fillStyle = color; g.beginPath(); g.roundRect(-19, -17, 38, 28, 10); g.fill(); g.beginPath(); g.moveTo(-11, 8); g.lineTo(-13.5, 19); g.lineTo(1, 9); g.fill();
  rr(g, -14, -14, 20, 5, 3, '#ffffff55');
  if (held) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.arc(0, -2, 8, 0, TAU); g.moveTo(0, -6); g.lineTo(0, -2); g.lineTo(3.5, 0); g.stroke(); return; }
  for (let i = 0; i < 3; i++) { g.fillStyle = i < lit ? '#fff' : '#ffffff55'; g.beginPath(); g.arc(-10 + i * 10, -1 - (i === lit - 1 ? 3 : 0), 3.9, 0, TAU); g.fill(); }
}

interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; size: number; color: string }
interface Wave { x: number; y: number; arms: [number, number, number, number]; team: number; t: number }
interface Note { x: number; y: number; text: string; color: string; t: number }

export class Stage {
  private g: G;
  /** The world as it was last put into place, for coins that fall on top of it. */
  eye: DOMMatrix | null = null;
  private cam = new Camera(W, H + TOP, W / 2, H / 2);
  private dpr = 1;
  private grey: HTMLCanvasElement;
  private ground: HTMLCanvasElement | null = null;
  private laid = '';
  private sprites = new Map<string, HTMLCanvasElement>();
  private res = 1;
  private was: { x: number; y: number }[] = [];
  private rolled = new Map<number, { x: number; y: number }>();
  private waves: Wave[] = [];
  private bits: Bit[] = [];
  private notes: Note[] = [];
  private hops: { x: number; y: number; toX: number; toY: number; high: number; color: string; t: number }[] = [];
  private gone: { p: Person; t: number }[] = [];
  private t = 0;
  private near = false;
  /** CSS pixels at the top and the bottom that belong to the page and not to the field. */
  top = 0;
  bottom = 0;

  constructor(readonly el: HTMLCanvasElement, readonly sheet: HTMLImageElement) {
    this.g = el.getContext('2d', { alpha: false })!;
    const [c, g] = canvas(sheet.width, sheet.height);
    g.drawImage(sheet, 0, 0);
    // By hand, because Safari has no filters on a canvas.
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
    for (let i = 0; i < p.length; i += 4) { const v = p[i] * 0.3 + p[i + 1] * 0.55 + p[i + 2] * 0.15; for (let k = 0; k < 3; k++) p[i + k] = Math.min(255, (p[i + k] * 0.15 + v * 0.85) * 1.05); }
    g.putImageData(d, 0, 0);
    this.grey = c;
  }
  /** `near` shows about nine columns and goes along with the player, for a phone held upright. */
  fit(top: number, bottom: number): void {
    this.top = top; this.bottom = bottom;
    this.dpr = fillWindow(this.el);
    this.near = innerWidth < innerHeight * 0.8 && innerWidth < 700;
    const k = this.near ? Math.min(innerWidth / (8.6 * C), (innerHeight - top - bottom) / (H + 26)) : Math.min((innerWidth - 12) / (W + 14), (innerHeight - top - bottom) / (H + 30));
    this.cam.scale = k * this.dpr;
    const res = Math.min(3, Math.max(1, Math.ceil(this.cam.scale * 2) / 2));
    if (res !== this.res) { this.res = res; this.sprites.clear(); this.laid = ''; }
  }
  /** What friends are called, by their number. */
  names = new Map<number, string>();
  reset(sim: Sim, me: number): void {
    this.waves = []; this.bits = []; this.notes = []; this.hops = []; this.gone = [];
    this.remember(sim);
    this.cam.x = sim.s.people[me].x * C; this.cam.y = H / 2;
  }
  /** Before every step, to draw between two of them. */
  remember(sim: Sim): void {
    this.was = sim.s.people.map(({ x, y }) => ({ x, y }));
    this.rolled = new Map(sim.s.bubbles.map(({ id, x, y }) => [id, { x, y }]));
  }

  // ---- what happened -------------------------------------------------------------------------------
  private spill(x: number, y: number, n: number, colors: string[], force: number, size = 6): void {
    for (let i = 0; i < n && this.bits.length < 260; i++) {
      const a = Math.random() * TAU, v = force * (0.3 + Math.random());
      this.bits.push({ x: x * C, y: y * C, z: 8 + Math.random() * 14, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8, vz: 60 + Math.random() * 130, t: 0.4 + Math.random() * 0.35, size: size * (0.6 + Math.random() * 0.7), color: colors[i % colors.length] });
    }
  }
  events(sim: Sim, me: number): void {
    for (const e of sim.events) this.take(sim, e, me);
  }
  private take(sim: Sim, e: GameEvent, me: number): void {
    const at = (c: number): [number, number] => [(c % COLS) + 0.5, Math.floor(c / COLS) + 0.5];
    if (e.e === 'skill') {
      const c = TINT[e.kind as Item];
      this.spill(e.x, e.y, 8, ['#fff', c], 80, 5);
      if (e.toX !== e.x || e.toY !== e.y) { this.spill(e.toX, e.toY, 9, ['#fff', c], 90, 5); if (e.kind === 'step' || e.kind === 'jump') this.hops.push({ x: e.x, y: e.y, toX: e.toX, toY: e.toY, high: e.kind === 'jump' ? 46 : 0, color: c, t: 0 }); }
    } else if (e.e === 'send') {
      this.waves.push({ ...e, t: 0 });
      this.spill(e.x, e.y, 10, [TEAMS[e.team], '#fff', SOFT[e.team]], 150);
      if (e.by === me) this.cam.shake(2.5);
    } else if (e.e === 'box') this.spill(...at(e.cell), 9, e.was === CARD || e.was === PHOTO || e.was === TORN ? ['#fff6e2', '#d9bd98', '#8fd0d8'] : e.was === AD ? ['#ffcf33', '#d32436'] : ['#d8995e', '#f3d29b', '#7a4524'], 110, 8);
    else if (e.e === 'closed') { this.spill(...at(e.cell), 3, ['#9fb0c9', '#e9eef7'], 60); this.cam.shake(1); } else if (e.e === 'burnt') this.spill(...at(e.cell), 5, ['#fff', '#ffd447'], 70, 4);
    else if (e.e === 'item') { this.spill(e.x, e.y, 5, ['#fff', TINT[e.kind]], 60, 4); if (e.id === me) this.say(e.x, e.y, T.items[e.kind][0], '#ffd447'); } else if (e.e === 'freed' || e.e === 'link' || e.e === 'back') this.spill(e.x, e.y, 10, ['#fff', '#9cc6ff'], 90, 5);
    else if (e.e === 'out') { const p = sim.s.people[e.id]; this.gone.push({ p: { ...p, x: e.x, y: e.y }, t: 0 }); this.spill(e.x, e.y, 16, ['#c3cad6', '#8d97a8', TEAMS[p.team]], 130, 7); } else if (e.e === 'round') this.gone = [];
    if (e.e === 'count' && e.n === 3) this.reset(sim, me);
  }
  private say(x: number, y: number, text: string, color: string): void { this.notes.push({ x: x * C, y: y * C - 62, text, color, t: 0 }); }

  // ---- the page ---------------------------------------------------------------------------------------
  private lay(sim: Sim): HTMLCanvasElement {
    const k = LOOKS[sim.plan.look], key = `${sim.s.map}/${sim.s.round}/${this.res}`;
    if (this.laid === key && this.ground) return this.ground;
    this.laid = key;
    const [c, g] = canvas(W * this.res, H * this.res);
    g.scale(this.res, this.res);
    g.fillStyle = k.ground; g.fillRect(0, 0, W, H);
    for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
      if ((r + q) % 2) { g.fillStyle = '#ffffff12'; g.fillRect(q * C, r * C, C, C); }
      if (chance(q, r) < 0.42) { g.fillStyle = k.mark; const y = r * C + 9 + Math.floor(chance(q, r, 2) * 3) * 10; g.fillRect(q * C + 6, y, 14 + chance(q, r, 1) * 22, 4); if (chance(q, r, 3) > 0.5) g.fillRect(q * C + 6, y + 9, 10 + chance(q, r, 4) * 14, 4); }
      const v = sim.s.grid[r * COLS + q], x = q * C, y = r * C;
      if (v === LEFT || v === RIGHT) { g.fillStyle = k.edge; g.fillRect(x, y + 3, C, C - 6); g.fillStyle = k.belt; g.fillRect(x, y + 7, C, C - 14); }
      if (r === 0 || sim.s.grid[(r - 1) * COLS + q] === WALL) { g.fillStyle = k.edge; g.fillRect(x, y, C, 8); }
    }
    return (this.ground = c);
  }
  /** Something that stands on a field, painted once. It may reach 14 above it. */
  private sprite(v: number, look: number, n: number): HTMLCanvasElement {
    const key = `${v}/${look}/${n}`;
    const had = this.sprites.get(key);
    if (had) return had;
    const [c, g] = canvas(C * this.res, (C + 14) * this.res);
    g.scale(this.res, this.res); g.translate(0, 14);
    const k = LOOKS[look];
    if (v === WALL) {
      const h = 13;
      g.fillStyle = k.top; g.fillRect(0, -h, C, C); g.fillStyle = k.rim; g.fillRect(0, -h, C, 5); g.fillRect(0, -h, 4, C); g.fillRect(C - 4, -h, 4, C);
      g.fillStyle = k.face; g.fillRect(0, C - h, C, h); g.fillStyle = k.rim; g.fillRect(0, C - h - 5, C, 5);
      for (let q = 0; q < 2; q++) if ((n >> q) & 1) { g.globalAlpha = 0.5 + 0.5 * chance(n, q); g.fillStyle = k.lit; g.fillRect(9 + q * 20, C - h + 2, 10, 8); g.globalAlpha = 1; }
    } else if (v === SHUT) {
      // Where the page has closed: a window without anything in it.
      rr(g, 1, -11, C - 2, C + 10, 3, '#0f0716'); rr(g, 1, -13, C - 2, C, 3, '#3b2c48'); g.fillStyle = '#55436a'; g.fillRect(1, -13, C - 2, 9);
      g.strokeStyle = '#7d6a94'; g.lineWidth = 3; g.beginPath(); g.moveTo(17, 7); g.lineTo(31, 21); g.moveTo(31, 7); g.lineTo(17, 21); g.stroke();
    } else if (v === BOX) {
      rr(g, 3, -3, C - 6, C, 4, '#94582f'); rr(g, 3, -7, C - 6, C - 9, 4, '#d8995e'); g.fillStyle = '#f3d29b'; g.fillRect(C / 2 - 5, -7, 10, C - 9); g.fillStyle = '#7a4524'; g.fillRect(C / 2 - 5, C - 16, 10, 11);
    } else if (v === CARD) {
      rr(g, 3, -3, C - 6, C, 5, '#c9a985'); rr(g, 3, -7, C - 6, C - 9, 5, '#fff6e2');
      g.fillStyle = ['#2f9e77', '#8a5bd0', '#d0566a'][n % 3]; g.beginPath(); g.arc(15, 6, 7, 0, TAU); g.fill(); g.fillStyle = '#d9bd98'; g.fillRect(26, 2, 14, 4); g.fillRect(26, 9, 10, 4); g.fillStyle = '#43292c'; g.fillRect(9, 19, 28, 4);
    } else if (v === AD) {
      rr(g, 2, -5, C - 4, C + 2, 5, '#b93a2a'); rr(g, 2, -9, C - 4, C - 7, 5, '#ffcf33'); words(g, T.ad, C / 2, 12, 18, '#d32436');
    } else if (v === POP) {
      rr(g, 1, -8, C - 2, C + 6, 5, INK); rr(g, 3, -6, C - 6, C + 2, 4, '#fffdf5'); rr(g, 3, -6, C - 6, 11, [4, 4, 0, 0], '#d9772b'); g.fillStyle = '#fff'; g.fillRect(C - 13, -3, 6, 5);
      g.fillStyle = '#e6d2b4'; g.fillRect(9, 11, 30, 4); g.fillRect(9, 18, 22, 4); rr(g, 13, 27, 22, 9, 3, '#d9772b');
    } else if (v === PHOTO || v === TORN) {
      const hues = [['#8fd0d8', '#f7f0c8', '#3c8f7c', '#2b6d66'], ['#ffc3a0', '#fff0c0', '#d0566a', '#8f3a5c'], ['#b9c7f2', '#ffffff', '#6a74c9', '#474e97']][n % 3];
      rr(g, 1, -4, C - 2, C + 2, 4, '#a8957c'); rr(g, 1, -10, C - 2, C - 5, 4, '#fffdf5');
      g.save(); g.beginPath(); g.rect(5, -6, C - 10, C - 13); g.clip(); g.translate(5, -6);
      const [w, d] = [C - 10, C - 13];
      g.fillStyle = hues[0]; g.fillRect(0, 0, w, d); g.fillStyle = hues[1]; g.beginPath(); g.arc(w * 0.72, d * 0.3, 5, 0, TAU); g.fill();
      g.fillStyle = hues[2]; g.beginPath(); g.moveTo(0, d); g.lineTo(w * 0.36, d * 0.34); g.lineTo(w * 0.72, d); g.fill(); g.fillStyle = hues[3]; g.beginPath(); g.moveTo(w * 0.34, d); g.lineTo(w * 0.7, d * 0.52); g.lineTo(w * 1.05, d); g.fill();
      g.restore();
      if (v === TORN) { g.fillStyle = '#fffdf5'; g.beginPath(); for (const [x, y] of [[30, -10], [23, 2], [29, 8], [19, 17], [25, 24], [18, 33], [23, 33], [31, 24], [25, 17], [35, 8], [29, 2], [36, -10]]) g.lineTo(x, y); g.fill(); }
    } else if (v === FOLD) {
      for (let i = 0; i < 3; i++) { rr(g, 1 + (i % 2) * 3, -2 + i * 13, C - 5, 17, 5, ['#8a74b8', '#a48fd0', '#bba9e2'][i]); g.fillStyle = '#ffffff66'; g.fillRect(9 + i * 3, 3 + i * 13, 20 - i * 3, 4); }
    } else if (v === HOME1 || v === HOME2) {
      const [a, b] = v === HOME1 ? ['#2f7de1', '#1b4a92'] : ['#e8483f', '#9c2430'];
      rr(g, 3, 0, 22, 12, [5, 5, 0, 0], b); rr(g, 3, 6, C - 6, C - 10, [0, 6, 5, 5], b); rr(g, 9, -1, C - 18, 20, 2, '#fffdf5'); rr(g, 3, 13, C - 6, C - 19, 5, a); g.fillStyle = '#fff5'; g.fillRect(7, 16, C - 14, 3);
    } else if (v === LINK1 || v === LINK2) {
      const a = v === LINK1 ? '#7fd3ff' : '#ffb6e6';
      g.fillStyle = '#0005'; g.beginPath(); g.arc(C / 2, C / 2, 21, 0, TAU); g.fill(); g.strokeStyle = a; g.lineWidth = 3; g.stroke();
      g.save(); g.translate(C / 2, C / 2); g.rotate(-0.7); g.lineWidth = 4.4; for (const x of [-12, 0]) { g.beginPath(); g.roundRect(x, -5, 12, 10, 5); g.stroke(); } g.restore();
    }
    this.sprites.set(key, c);
    return c;
  }
  private kind(v: number, i: number): number { return v === WALL ? Math.floor(chance(i, 8) * 4) : v === CARD || v === PHOTO || v === TORN ? Math.floor(chance(i, 9) * 3) : 0; }

  // ---- a picture ---------------------------------------------------------------------------------------
  draw(sim: Sim, me: number, mix: number, dt: number, moving = true): void {
    const { g, cam, dpr } = this, { s } = sim, { width, height } = this.el;
    if (moving) this.t += dt; else dt = 0;
    const k = LOOKS[sim.plan.look], scale = cam.scale;
    const spot = (p: { x: number; y: number }, was?: { x: number; y: number }): [number, number] => (was && Math.abs(was.x - p.x) + Math.abs(was.y - p.y) < 1 ? [(was.x + (p.x - was.x) * mix) * C, (was.y + (p.y - was.y) * mix) * C] : [p.x * C, p.y * C]);
    const mine = s.people[me], [mx] = spot(mine, this.was[me]);
    const view = (innerWidth * dpr) / scale;
    if (this.near) {
      const eye = mine.out && sim.set.mode === 'clear' ? s.people.find((p) => p.team === mine.team && !p.out) ?? s.people.find((p) => !p.out) ?? mine : mine;
      cam.glide(eye === mine ? mx : eye.x * C, 0, dt || 1 / 60, 7);
      cam.x = Math.max(view / 2 - 10, Math.min(W + 10 - view / 2, cam.x));
    } else cam.x = W / 2;
    cam.settle(dt || 1 / 60, 0, 9);
    const [sx, sy] = cam.jitter();
    const room = height - (this.top + this.bottom) * dpr;
    const ox = Math.round(width / 2 - cam.x * scale + sx), oy = Math.round(this.top * dpr + (room - (H + 26) * scale) / 2 + 22 * scale + sy);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.setTransform(scale, 0, 0, scale, ox, oy);
    g.fillStyle = k.top; around(g, 0, 0, W, H);
    this.eye = g.getTransform();
    // The page around the field.
    g.fillStyle = k.rim; g.globalAlpha = 0.7;
    for (let i = 0; i < 190; i++) { const x = chance(i, 1) * (W + 1100) - 550, y = chance(i, 2) * (H + 1000) - 450; if (x < -40 || x > W + 6 || y < -TOP - 12 || y > H + 8) g.fillRect(x, y, 14 + chance(i, 3) * 20, 5); }
    g.globalAlpha = 1;
    g.fillStyle = k.face; g.fillRect(0, -40, W, 40); g.fillStyle = k.rim; g.fillRect(-5, -45, W + 10, 5); g.fillRect(-5, -45, 5, H + 50); g.fillRect(W, -45, 5, H + 50); g.fillRect(-5, H, W + 10, 5);
    g.fillStyle = k.lit;
    for (let i = 0; i < COLS * 2; i++) if (chance(i, 77) < 0.5) { g.globalAlpha = 0.3 + 0.7 * chance(i, 78); g.fillRect(i * 24 + 7, -28, 10, 13); }
    g.globalAlpha = 1;
    g.imageSmoothingEnabled = true;
    g.drawImage(this.lay(sim), 0, 0, W, H);

    // What lies on the ground.
    const closing = sim.closing();
    s.grid.forEach((v, i) => {
      const c = i % COLS, r = Math.floor(i / COLS), x = c * C, y = r * C;
      if (v === LEFT || v === RIGHT) {
        const d = v === RIGHT ? 1 : -1, go = ((this.t * 1.5) % 1) * C * d;
        g.save(); g.beginPath(); g.rect(x, y, C, C); g.clip(); g.fillStyle = k.lit;
        for (const q of [-1, 0, 1]) { g.save(); g.translate(x + C / 2 + go + q * C, y + C / 2); g.scale(d, 1); g.beginPath(); g.moveTo(-8, -10); g.lineTo(6, 0); g.lineTo(-8, 10); g.lineTo(-1, 0); g.fill(); g.restore(); }
        g.restore();
      } else if (v === LINK1 || v === LINK2) g.drawImage(this.sprite(v, sim.plan.look, 0), x, y - 14, C, C + 14);
      else if (v === HOME1 || v === HOME2) {
        const team = v === HOME1 ? 0 : 1, lit = (team === mine.team) === mine.load;
        if (lit) { g.strokeStyle = '#ffd447'; g.lineWidth = 3; g.setLineDash([9, 6]); g.lineDashOffset = -this.t * 18; g.strokeRect(x + 1.5, y + 1.5, C - 3, C - 3); g.setLineDash([]); }
        g.drawImage(this.sprite(v, sim.plan.look, 0), x, y - 14, C, C + 14);
        words(g, `${s.goods[team]}`, x + C / 2, y + 28, 22, '#fff', INK);
      }
    });
    if (closing.length && Math.floor(this.t * 8) % 2) { g.fillStyle = '#e8483f99'; for (const i of closing) g.fillRect((i % COLS) * C + 2, Math.floor(i / COLS) * C + 2, C - 4, C - 4); }
    for (const w of this.waves) this.wave(w);

    // Everything that stands, from the back to the front.
    const list: [number, () => void][] = [];
    s.grid.forEach((v, i) => {
      if (!v || v >= RIGHT && v !== SHUT && v !== POP) return;
      if (v === POP && s.pops.some((q) => q.cell === i && q.t < 0.8) && Math.floor(this.t * 12) % 2) return;
      const x = (i % COLS) * C, y = Math.floor(i / COLS) * C;
      list.push([y + C - 1, () => g.drawImage(this.sprite(v, sim.plan.look, this.kind(v, i)), x, y - 14, C, C + 14)]);
    });
    for (const t of s.things) list.push([(Math.floor(t.cell / COLS) + 1) * C - 3, () => this.thing(t.kind, ((t.cell % COLS) + 0.5) * C, (Math.floor(t.cell / COLS) + 0.5) * C - 4)]);
    for (const t of s.packs) list.push([(Math.floor(t.cell / COLS) + 1) * C - 3, () => { const x = ((t.cell % COLS) + 0.5) * C, y = (Math.floor(t.cell / COLS) + 0.5) * C - 6; this.glow(x, y); icon(g, 'file', x, y + Math.sin(this.t * 4) * 3, 34, TEAMS[t.team]); }]);
    for (const b of s.bubbles) list.push([b.y * C + 15, () => this.bubble(b, ...spot(b, this.rolled.get(b.id)))]);
    for (const p of s.people) {
      if (p.out || (sim.hidden(p, mine) && s.phase === 'play')) continue;
      const [x, y] = spot(p, this.was[p.id]);
      const inside = s.grid[cellOf(p.x, p.y)] === FOLD;
      list.push([y + (inside ? C : 16), () => this.person(sim, p, x, y + 9, p.id === me, inside)]);
    }
    for (const q of this.gone) list.push([q.p.y * C + 16, () => this.leave(q)]);
    list.sort((a, b) => a[0] - b[0]);
    for (const [, fn] of list) fn();
    for (const h of this.hops) {
      h.t += dt;
      g.globalAlpha = Math.max(0, 1 - h.t / 0.4); g.strokeStyle = h.color; g.lineWidth = 7; g.lineCap = 'round'; g.setLineDash([2, 13]); g.beginPath(); g.moveTo(h.x * C, h.y * C); g.quadraticCurveTo(((h.x + h.toX) / 2) * C, ((h.y + h.toY) / 2) * C - h.high * 2, h.toX * C, h.toY * C); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    }
    this.hops = this.hops.filter((h) => h.t < 0.4);
    this.air(dt);

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.imageSmoothingEnabled = true;
  }
  private glow(x: number, y: number): void {
    const { g } = this;
    g.fillStyle = '#0003'; oval(g, x, y + 17, 15, 6); g.fill(); g.fillStyle = '#fff5dc66'; oval(g, x, y + 15, 22, 10); g.fill();
  }
  private thing(kind: Item, x: number, y: number): void { this.glow(x, y); icon(this.g, kind, x, y + Math.sin(this.t * 3 + x) * 2, 31); }
  private bubble(b: Bubble, x: number, y: number): void {
    const { g } = this;
    const lit = b.t > 1.6 ? 1 : b.t > 0.75 ? 2 : 3;
    const beat = b.held ? 0.03 * Math.sin(this.t * 5) : 0.05 * lit + 0.05 * Math.sin(this.t * (6 + lit * 5));
    g.fillStyle = '#0004'; oval(g, x, y + 17, 19, 7); g.fill();
    g.save(); g.translate(x, y - 8); g.scale(1 + beat, 1 + beat * 0.7);
    balloon(g, TEAMS[b.team], lit, b.held);
    if (b.only >= 0) { const [dx, dy] = WAYS[b.only]; g.save(); g.translate(dx * 31, dy * 27 - 2); g.rotate(Math.atan2(dy, dx)); g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-6, -8); g.lineTo(7, 0); g.lineTo(-6, 8); g.closePath(); g.stroke(); g.fill(); g.restore(); }
    if (!b.held && b.t < 0.28 && Math.floor(this.t * 20) % 2) { g.globalAlpha = 0.6; rr(g, -19, -17, 38, 28, 10, '#fff'); }
    g.restore();
  }
  private wave(w: Wave): void {
    const { g } = this, [l, r, u, d] = w.arms, x = w.x * C, y = w.y * C, color = TEAMS[w.team], pale = SOFT[w.team];
    const grow = Math.min(1, w.t / 0.09), fade = w.t > FLAME * 0.7 ? Math.max(0, 1 - (w.t - FLAME * 0.7) / (FLAME * 0.3)) : 1;
    const bars = (wide: number, c: string) => {
      wide *= 0.3 + 0.7 * fade;
      rr(g, x - l * C * grow - 18, y - wide / 2, (l + r) * C * grow + 36, wide, wide / 2, c); rr(g, x - wide / 2, y - u * C * grow - 18, wide, (u + d) * C * grow + 36, wide / 2, c);
    };
    g.globalAlpha = 0.5; bars(45, color); g.globalAlpha = 1; bars(34, color); bars(20, pale);
    const go = 0.6 + 0.4 * grow;
    if (fade > 0.3) for (const [n, dx, dy] of [[l, -1, 0], [r, 1, 0], [u, 0, -1], [d, 0, 1]]) for (let q = 1; q <= n; q++) {
      const px = x + dx * q * C * go, py = y + dy * q * C * go;
      rr(g, px - 13, py - 9, 26, 17, 6, INK); rr(g, px - 11, py - 7, 22, 13, 4, '#fff'); g.fillStyle = color; g.fillRect(px - 7, py - 4, q % 2 ? 14 : 9, 3); g.fillRect(px - 7, py + 1, q % 2 ? 7 : 13, 3);
    }
    if (w.t < 0.2) { g.fillStyle = '#fff'; g.beginPath(); const big = 1.15 - w.t * 3; for (let a = 0; a < 16; a++) { const q = (a / 16) * TAU, z = (a % 2 ? 15 : 30) * big; g.lineTo(x + Math.cos(q) * z, y + Math.sin(q) * z); } g.fill(); }
  }
  private body(sheet: CanvasImageSource, h: HeroId, dir: number, step: number, x: number, y: number, z: number): void {
    const { g } = this;
    g.save(); g.translate(x, y); if (dir === 2) g.scale(-1, 1); g.imageSmoothingEnabled = false;
    g.drawImage(sheet, ([0, 1, 1, 2][dir] * 4 + step) * SHEET.w, CAST.indexOf(h) * SHEET.h, SHEET.w, SHEET.h, -SHEET.ax * z, -SHEET.ay * z, SHEET.w * z, SHEET.h * z);
    g.restore();
  }
  private person(sim: Sim, p: Person, x: number, y: number, me: boolean, inside: boolean): void {
    const { g } = this, color = TEAMS[p.team];
    g.save();
    if (inside) g.globalAlpha = 0.8;
    g.fillStyle = `${color}66`; oval(g, x, y, 22, 10); g.fill(); g.strokeStyle = color; g.lineWidth = 3.5; g.stroke();
    if (me) { g.strokeStyle = '#ffd447'; g.lineWidth = 4; oval(g, x, y, 28, 13); g.stroke(); }
    if (p.hang) {
      const w = 58, h = 74, X = x - w / 2 + (p.hang < 1.5 ? Math.sin(this.t * 50) * 1.5 : 0), Y = y - 66;
      this.body(this.grey, p.hero, 0, 0, X + w / 2, y - 1, 0.98);
      g.fillStyle = '#ffffff70'; g.fillRect(X, Y + 15, w, h - 15); rr(g, X, Y, w, 17, [5, 5, 0, 0], '#8d97a8'); words(g, T.hung, X + 5, Y + 9.5, 11.5, '#fff', '', 'left'); g.fillStyle = '#d5dbe6'; g.fillRect(X + w - 13, Y + 4, 9, 9);
      g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.roundRect(X, Y, w, h, 5); g.stroke();
      g.lineWidth = 5; g.strokeStyle = '#1a0b2455'; g.beginPath(); g.arc(x, Y - 17, 12, 0, TAU); g.stroke(); g.strokeStyle = color; g.beginPath(); g.arc(x, Y - 17, 12, -Math.PI / 2, -Math.PI / 2 + (TAU * p.hang) / HANG); g.stroke();
      words(g, `${Math.ceil(p.hang)}`, x, Y - 16.5, 15, '#fff', INK, 'center', 3.5);
      g.restore();
      return;
    }
    if (p.ghost) g.globalAlpha *= p.ghost < 0.8 && Math.floor(this.t * 10) % 2 ? 0.7 : 0.35;
    if (p.safe && Math.floor(this.t * 12) % 2) g.globalAlpha *= 0.45;
    const step = p.moving ? [1, 0, 2, 0][Math.floor(p.walk * 2.6) % 4] : 0;
    this.body(this.sheet, p.hero, p.dir, step, x, y + 2, 1.05);
    g.globalAlpha = 1;
    if (p.mute) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.globalAlpha = p.mute < 0.8 && Math.floor(this.t * 10) % 2 ? 0.3 : 0.9; oval(g, x, y - 28, 31, 39); g.stroke(); g.fillStyle = '#9cb4ff33'; g.fill(); g.globalAlpha = 1; }
    if (p.load) icon(g, 'file', x, y - 78, 28, TEAMS[1 - p.team]);
    else if (p.pull) { rr(g, x - 25, y - 78, 50, 11, 5, INK); rr(g, x - 23, y - 76, Math.max(4, (46 * p.pull) / HAUL.pull), 7, 3, '#ffd447'); } else words(g, me ? T.you : this.names.get(p.id) ?? T.names[p.hero], x, y - 63, 13, me ? '#ffd447' : '#fff', INK, 'center', 4);
    g.restore();
  }
  /** Somebody who is out: their window folds up. */
  private leave(q: { p: Person; t: number }): void {
    const { g } = this, a = Math.min(1, q.t / 0.3);
    if (a >= 1) return;
    const x = q.p.x * C, y = q.p.y * C - 20, w = 58 * (1 - a * 0.3), h = 74 * (1 - a);
    rr(g, x - w / 2 - 2, y - h / 2 - 2, w + 4, h + 4, 5, INK); rr(g, x - w / 2, y - h / 2, w, h, 4, '#dfe4ee');
  }
  private air(dt: number): void {
    const { g } = this;
    for (const w of this.waves) w.t += dt;
    for (const q of this.gone) q.t += dt;
    for (const n of this.notes) n.t += dt;
    this.waves = this.waves.filter((w) => w.t < FLAME); this.gone = this.gone.filter((q) => q.t < 0.3); this.notes = this.notes.filter((n) => n.t < 1.1);
    this.bits = this.bits.filter((b) => {
      b.t -= dt; b.vz -= 420 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z = Math.max(0, b.z + b.vz * dt);
      g.fillStyle = b.color; g.globalAlpha = Math.min(1, b.t * 5); g.fillRect(b.x - b.size / 2, b.y - b.z - b.size / 2, b.size, b.size);
      return b.t > 0;
    });
    g.globalAlpha = 1;
    for (const n of this.notes) { g.globalAlpha = Math.min(1, (1.1 - n.t) * 3); words(g, n.text, n.x, n.y - n.t * 22, 16, n.color, INK, 'center', 4.5); }
    g.globalAlpha = 1;
  }
}
