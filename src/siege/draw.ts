// Draws the board: the page as ground, its pieces as walls, the animals, the foes and what they do.
// A map lies on its side on an upright screen. `flip` swaps the two axes of everything that comes in,
// so all the drawing below knows only what is seen.
import { foePic } from '../game/tide/art';
import { ANIMALS, FOES, KINDS, type BlockKind, type Cell, type FoeKind, type Kind, type Level } from './data';
import { DIRS, type Bug, type Ev, type Pet, type Sim } from './sim';
import { T } from './words';

const INK = '#0b0f1a';
const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC",sans-serif';
const FW = 58;
const FH = 68;
/** The sheet is enlarged once, so that its pixels stay even at any size. */
const UP = 4;
export const RANK = ['#ffffff', '#35d0e8', '#ffd43b'];
/** Room above the first row for heads, in cells. */
export const HEAD = 0.55;
/** How big a foe's picture is drawn. */
const SIZE: Record<FoeKind, number> = { popup: 1, timer: 0.85, cookie: 0.72, crumb: 1, video: 0.76, note: 0.72, boss: 0.62 };

export interface Ghost { kind?: Kind; block?: { kind: BlockKind; w: number; h: number }; x: number; y: number; px: number; py: number; ok: boolean; roads: Cell[][]; dir: number }
const TURN = [1, 0, 3, 2];
const swap = <T extends { x: number; y: number }>(o: T): T => ({ ...o, x: o.y, y: o.x });
const turned = (c: Cell): Cell => [c[1], c[0]];

export interface Look { ghost: Ghost | null; picked: number; drag: number; build: boolean; flyers: boolean }

interface Fx { t: number; life: number; draw: (g: CanvasRenderingContext2D, k: number) => void; under?: boolean }

export class Board {
  c = 40;
  /** The map on its side. */
  flip = false;
  cols = 18;
  rows = 10;
  /** How far the picture is scrolled down, and how far it can be, in pixels. */
  cam = 0;
  slack = 0;
  private bugs: Bug[] = [];
  private g: CanvasRenderingContext2D;
  private art: HTMLCanvasElement;
  private fx: Fx[] = [];
  private flash = new Map<number, number>();
  private time = 0;
  private shake = 0;
  private dpr = 1;
  private calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

  constructor(private el: HTMLCanvasElement, sheet: HTMLImageElement) {
    this.g = el.getContext('2d')!;
    this.art = document.createElement('canvas');
    this.art.width = sheet.width * UP;
    this.art.height = sheet.height * UP;
    const a = this.art.getContext('2d')!;
    a.imageSmoothingEnabled = false;
    a.drawImage(sheet, 0, 0, this.art.width, this.art.height);
  }
  size(w: number, h: number, map: Level, flip: boolean): void {
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.flip = flip;
    [this.cols, this.rows] = flip ? [map.rows, map.cols] : [map.cols, map.rows];
    // All of it if the cells stay big enough for a finger, else as wide as the screen, to be scrolled.
    this.c = Math.max(16, Math.floor(Math.min(w / this.cols, h / (this.rows + HEAD))));
    if (flip && this.c < 38) this.c = Math.max(this.c, Math.min(38, Math.floor(w / this.cols)));
    const W = this.c * this.cols;
    const full = Math.round(this.c * (this.rows + HEAD));
    const H = Math.min(full, Math.floor(h));
    this.slack = full - H;
    this.cam = Math.max(0, Math.min(this.slack, this.cam));
    this.el.width = W * this.dpr;
    this.el.height = H * this.dpr;
    this.el.style.width = `${W}px`;
    this.el.style.height = `${H}px`;
  }
  scroll(by: number): void { this.cam = Math.max(0, Math.min(this.slack, this.cam + by)); }
  /** A place on the screen as a place on the map, with whole numbers in the middle of a cell. */
  toCell(x: number, y: number): [number, number] {
    const r = this.el.getBoundingClientRect();
    const [u, v] = [(x - r.left) / this.c - 0.5, (y - r.top + this.cam) / this.c - HEAD - 0.5];
    return this.flip ? [v, u] : [u, v];
  }
  /** The other way round: the middle of a cell, from the corner of the picture. */
  toPicture(x: number, y: number): [number, number] {
    if (this.flip) [x, y] = [y, x];
    return [(x + 0.5) * this.c, (y + 0.5 + HEAD) * this.c - this.cam];
  }
  clear(): void { this.fx = []; this.flash.clear(); }

  /** An animal on its feet at (x, y) in pixels, `w` pixels wide. */
  pet(g: CanvasRenderingContext2D, kind: Kind, x: number, y: number, w: number, dir = 0, act = false, step = 0): void {
    // Its hammer has letters on it and so must not be mirrored; the round ones look the same from all sides.
    if (kind === 'badger' || kind === 'snail' || kind === 'puffer') dir = 0;
    const col = dir === 0 ? (act ? 2 : step) : dir === 3 ? (act ? 6 : 5) : act ? 4 : 3;
    const h = (w * FH) / FW;
    g.save();
    g.translate(x, y);
    if (dir === 2) g.scale(-1, 1);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(this.art, col * FW * UP, KINDS.indexOf(kind) * FH * UP, FW * UP, FH * UP, -w / 2, -h + w * 0.05, w, h);
    g.restore();
  }
  foe(g: CanvasRenderingContext2D, kind: FoeKind, x: number, y: number, k: number, walk = 0): number {
    const p = foePic(kind, 1 + (Math.floor(walk * 5) % 2), kind === 'timer' ? '00:09' : '');
    g.drawImage(p.img, x - (p.w * k) / 2, y - p.h * k, p.w * k, p.h * k);
    if (kind === 'boss') {
      g.fillStyle = '#fff';
      g.font = `900 ${20 * k}px ${FONT}`;
      g.textAlign = 'center';
      g.fillText(T.ad, x, y - 14 * k);
    }
    return p.h * k;
  }
  block(g: CanvasRenderingContext2D, kind: BlockKind, x: number, y: number, w: number, h = 1): void {
    const { c } = this;
    const [X, Y, W, H] = [x + c * 0.04, y - c * 0.12, w * c - c * 0.08, h * c - c * 0.18];
    const box = (yy: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.roundRect(X, yy, W, H, c * 0.12); g.fill(); };
    box(Y + c * 0.24, INK + '30');
    box(Y + c * 0.18, kind === 'button' ? '#b4540a' : '#5b6cc9');
    box(Y, kind === 'button' ? '#ff9f1c' : kind === 'image' ? '#8fdcff' : '#ffffff');
    g.save();
    g.beginPath();
    g.roundRect(X, Y, W, H, c * 0.12);
    g.clip();
    if (kind === 'image') {
      g.fillStyle = '#fff3b0';
      g.beginPath(); g.arc(X + W * 0.76, Y + H * 0.24, c * 0.13, 0, 7); g.fill();
      for (const [a, top, col] of [[0.3, 0.28, '#3b6fd8'], [0.6, 0.45, '#2b55b8']] as const) {
        g.fillStyle = col;
        g.beginPath(); g.moveTo(X + W * a - Math.min(H, c * 1.1), Y + H); g.lineTo(X + W * a, Y + H * top); g.lineTo(X + W * a + Math.min(H, c * 1.1), Y + H); g.fill();
      }
    } else if (kind === 'card') {
      g.fillStyle = '#ff3d7f'; g.fillRect(X + c * 0.16, Y + c * 0.16, W * 0.42, c * 0.13);
      g.fillStyle = '#b9c1de';
      for (let i = 0; Y + c * (0.39 + i * 0.17) < Y + H - c * 0.1; i++) g.fillRect(X + c * 0.16, Y + c * (0.39 + i * 0.17), (W - c * 0.32) * (i % 3 === 1 ? 0.65 : 1), c * 0.08);
    } else {
      g.fillStyle = '#fff'; g.font = `900 ${c * 0.28}px ${FONT}`; g.textAlign = 'center'; g.fillText('购买', X + W / 2, Y + H * 0.62);
    }
    g.restore();
    g.strokeStyle = '#27336b';
    g.lineWidth = Math.max(1.5, c * 0.035);
    g.beginPath(); g.roundRect(X, Y, W, H, c * 0.12); g.stroke();
  }

  /** A part of the page that stays where it is. */
  private wall(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    const { c } = this;
    const [X, Y, W, H] = [x + c * 0.03, y - c * 0.16, w * c - c * 0.06, h * c - c * 0.1];
    g.fillStyle = '#141b4d'; g.beginPath(); g.roundRect(X, Y + c * 0.2, W, H, c * 0.1); g.fill();
    g.fillStyle = '#3a4590'; g.beginPath(); g.roundRect(X, Y, W, H, c * 0.1); g.fill();
    g.fillStyle = '#5663b8';
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) { g.beginPath(); g.roundRect(X + (u + 0.2) * c, Y + (v + 0.24) * c, c * 0.54, c * 0.42, c * 0.07); g.fill(); }
    g.strokeStyle = '#141b4d'; g.lineWidth = Math.max(1.5, c * 0.035); g.beginPath(); g.roundRect(X, Y, W, H, c * 0.1); g.stroke();
  }
  private house(g: CanvasRenderingContext2D, x: number, y: number): void {
    const { c } = this;
    g.fillStyle = '#1b2a8a'; g.beginPath(); g.roundRect(x + c * 0.04, y + c * 0.12, c * 0.92, c * 0.86, c * 0.12); g.fill();
    g.fillStyle = '#2f49e0'; g.beginPath(); g.roundRect(x + c * 0.04, y, c * 0.92, c * 0.84, c * 0.12); g.fill();
    g.fillStyle = '#ff3d7f'; g.strokeStyle = '#141b4d'; g.lineWidth = c * 0.05; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x - c * 0.06, y + c * 0.12); g.lineTo(x + c * 0.5, y - c * 0.42); g.lineTo(x + c * 1.06, y + c * 0.12); g.closePath(); g.stroke(); g.fill();
    g.fillStyle = '#fff'; g.font = `900 ${c * 0.36}px ${FONT}`; g.textAlign = 'center'; g.fillText(T.home, x + c * 0.5, y + c * 0.6);
  }
  /** A small picture of a whole level, for the list. */
  static mini(map: Level, k: number): HTMLCanvasElement {
    const el = document.createElement('canvas');
    el.width = map.cols * k;
    el.height = map.rows * k;
    const g = el.getContext('2d')!;
    const box = (x: number, y: number, w: number, h: number, color: string) => { g.fillStyle = color; g.fillRect(x * k + 1, y * k + 1, w * k - 2, h * k - 2); };
    g.fillStyle = '#fffaf0'; g.fillRect(0, 0, el.width, el.height);
    g.fillStyle = '#fbedd4'; for (let y = 0; y < map.rows; y++) for (let x = y % 2; x < map.cols; x += 2) g.fillRect(x * k, y * k, k, k);
    for (const w of map.walls) box(...w, '#3a4590');
    for (const [kind, x, y, w, h] of map.blocks) { box(x, y, w, h, '#27336b'); g.fillStyle = kind === 'button' ? '#ff9f1c' : kind === 'image' ? '#8fdcff' : '#fff'; g.fillRect(x * k + 3, y * k + 3, w * k - 6, h * k - 6); }
    for (const [x, y] of map.pits) box(x, y, 1, 1, INK);
    for (const [x, y] of map.starts) box(x, y, 1, 1, '#ff3d7f');
    box(...map.home, 1, 1, '#2f49e0');
    return el;
  }

  private float(x: number, y: number, s: string, color: string, size = 0.32): void {
    this.fx.push({ t: 0, life: 0.8, draw: (g, k) => {
      const { c } = this;
      g.globalAlpha = Math.min(1, (1 - k) * 2);
      g.font = `900 ${c * size}px ${FONT}`;
      g.textAlign = 'center';
      g.lineWidth = c * 0.09;
      g.lineJoin = 'round';
      g.strokeStyle = INK;
      g.fillStyle = color;
      const [X, Y] = [(x + 0.5) * c, (y + 0.1 - k * 0.6) * c];
      g.strokeText(s, X, Y);
      g.fillText(s, X, Y);
    } });
  }
  take(sim: Sim, events: Ev[]): void {
    const ring = (x: number, y: number, r: number, color: string, life: number) => this.fx.push({ t: 0, life, under: true, draw: (g, k) => {
      const { c } = this;
      g.globalAlpha = 0.55 * (1 - k);
      g.fillStyle = color;
      g.beginPath(); g.arc((x + 0.5) * c, (y + 0.6) * c, r * c * (0.4 + 0.6 * Math.sqrt(k)), 0, 7); g.fill();
    } });
    if (this.flip) events = events.map((e) => ('x' in e ? { ...swap(e), ...('dir' in e ? { dir: TURN[e.dir] } : {}), ...('bx' in e ? { bx: e.by, by: e.bx } : {}) } : e));
    const where = (id: number) => this.bugs.find((b) => b.id === id);
    const home = this.flip ? turned(sim.map.home) : sim.map.home;
    for (const e of events) {
      if (e.t === 'hurt') this.flash.set(e.bug, 0.09);
      else if (e.t === 'smash') ring(e.x, e.y, e.r + 0.3, '#ffb02e', 0.3);
      else if (e.t === 'spikes') this.fx.push({ t: 0, life: 0.22, draw: (g, k) => {
        const { c } = this;
        g.strokeStyle = '#0fa3a3'; g.lineWidth = c * 0.07; g.lineCap = 'round';
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * 6.283;
          const [r1, r2] = [0.3 + (e.r - 0.3) * k, 0.55 + (e.r - 0.3) * k];
          g.beginPath(); g.moveTo((e.x + 0.5 + Math.cos(a) * r1) * c, (e.y + 0.4 + Math.sin(a) * r1) * c); g.lineTo((e.x + 0.5 + Math.cos(a) * r2) * c, (e.y + 0.4 + Math.sin(a) * r2) * c); g.stroke();
        }
      } });
      else if (e.t === 'heart') this.fx.push({ t: 0, life: 0.14, draw: (g, k) => {
        const { c } = this;
        const b = where(e.bug) ?? { x: e.bx, y: e.by };
        const [x, y, s] = [(e.x + (b.x - e.x) * k + 0.5) * c, (e.y - 0.3 + (b.y - e.y + 0.3) * k + 0.4) * c, c * 0.15];
        g.fillStyle = '#ff3d7f';
        g.beginPath(); g.moveTo(x, y + s); g.bezierCurveTo(x - s * 2, y - s * 0.4, x - s * 0.8, y - s * 1.5, x, y - s * 0.4); g.bezierCurveTo(x + s * 0.8, y - s * 1.5, x + s * 2, y - s * 0.4, x, y + s); g.fill();
      } });
      else if (e.t === 'punch' || e.t === 'heavy') {
        if (e.t === 'heavy') this.float(e.x, e.y, T.heavy, '#ffffff', 0.27);
        this.fx.push({ t: 0, life: 0.2, draw: (g, k) => {
          const { c } = this;
          g.globalAlpha = 1 - k;
          g.strokeStyle = '#e8263d'; g.lineWidth = c * 0.08; g.lineCap = 'round';
          for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.4; const r = (0.2 + k * 0.3) * c; g.beginPath(); g.moveTo((e.x + 0.5) * c + Math.cos(a) * r, (e.y + 0.4) * c + Math.sin(a) * r); g.lineTo((e.x + 0.5) * c + Math.cos(a) * r * 1.6, (e.y + 0.4) * c + Math.sin(a) * r * 1.6); g.stroke(); }
        } });
      } else if (e.t === 'hook') this.fx.push({ t: 0, life: 0.42, draw: (g) => {
        const b = where(e.bug);
        if (!b) return;
        const { c } = this;
        g.strokeStyle = '#5a3a1c'; g.lineWidth = c * 0.05;
        g.beginPath(); g.moveTo((e.x + 0.5) * c, (e.y + 0.1) * c); g.quadraticCurveTo(((e.x + b.x) / 2 + 0.5) * c, ((e.y + b.y) / 2 + 0.6) * c, (b.x + 0.5) * c, (b.y + 0.4) * c); g.stroke();
      } });
      else if (e.t === 'slam') { ring(e.x, e.y, 0.7, '#ffffff', 0.25); this.shake = Math.max(this.shake, 0.08); }
      else if (e.t === 'die') { if (e.pay) this.float(e.x, e.y, `+${e.pay}`, '#ffd43b'); ring(e.x, e.y, 0.55, '#3f7be0', 0.25); if (e.kind === 'boss') this.shake = 0.5; }
      else if (e.t === 'fall') {
        this.float(e.x, e.y - 0.3, e.pay ? `+${e.pay}` : '404', '#ffd43b', 0.36);
        this.fx.push({ t: 0, life: 0.45, draw: (g, k) => {
          const { c } = this;
          g.translate((e.x + 0.5) * c, (e.y + 0.55) * c); g.rotate(k * 7); g.scale(1 - k, 1 - k); g.globalAlpha = 1 - k * 0.6;
          this.foe(g, e.kind, 0, c * 0.4, (c / 56) * SIZE[e.kind]);
        } });
      } else if (e.t === 'leak') { this.float(home[0] - (this.flip ? 0 : 0.4), home[1] - 0.6, `-${e.bite}`, '#ff5470', 0.5); this.shake = 0.25; }
    }
    if (this.fx.length > 160) this.fx.splice(0, this.fx.length - 160);
  }

  private dots(g: CanvasRenderingContext2D, road: Cell[], color: string, alpha: number): void {
    const { c } = this;
    if (road.length < 2) return;
    g.save();
    g.globalAlpha = alpha;
    g.strokeStyle = color;
    g.lineWidth = c * 0.14;
    g.lineCap = g.lineJoin = 'round';
    g.setLineDash([0.01, c * 0.34]);
    g.lineDashOffset = this.calm ? 0 : -((this.time * 0.8) % 0.34) * c;
    g.beginPath();
    road.forEach(([x, y], i) => (i ? g.lineTo((x + 0.5) * c, (y + 0.5) * c) : g.moveTo((x + 0.5) * c, (y + 0.5) * c)));
    g.stroke();
    g.restore();
  }
  private arrow(g: CanvasRenderingContext2D, x: number, y: number, dir: number): void {
    const { c } = this;
    const [dx, dy] = DIRS[dir];
    g.save();
    g.translate((x + 0.5 + dx * 0.95) * c, (y + 0.5 + dy * 0.95) * c);
    g.rotate(Math.atan2(dy, dx));
    g.fillStyle = '#e8263d';
    g.strokeStyle = '#fff';
    g.lineWidth = c * 0.07;
    g.beginPath(); g.moveTo(-c * 0.24, -c * 0.1); g.lineTo(0, -c * 0.1); g.lineTo(0, -c * 0.24); g.lineTo(c * 0.26, 0); g.lineTo(0, c * 0.24); g.lineTo(0, c * 0.1); g.lineTo(-c * 0.24, c * 0.1); g.closePath(); g.stroke(); g.fill();
    g.restore();
  }
  private range(g: CanvasRenderingContext2D, kind: Kind, x: number, y: number, lv: number): void {
    const { c } = this;
    const r = ANIMALS[kind].range[lv];
    if (kind === 'kangaroo') return;
    g.fillStyle = '#ffd43b44';
    g.strokeStyle = '#d99a00';
    g.lineWidth = 1.5;
    g.beginPath();
    if (kind === 'fox') { g.rect((x - r) * c, y * c, (2 * r + 1) * c, c); g.rect(x * c, (y - r) * c, c, (2 * r + 1) * c); g.fill(); return; }
    g.arc((x + 0.5) * c, (y + 0.5) * c, (r + 0.25) * c, 0, 7);
    g.fill();
    g.stroke();
  }

  draw(sim: Sim, dt: number, look: Look): void {
    const { g, c } = this;
    const { flip, cols, rows } = this;
    const way = (c: Cell): Cell => (flip ? turned(c) : c);
    const { map } = sim;
    const pets = flip ? sim.s.pets.map((p) => ({ ...swap(p), dir: TURN[p.dir] })) : sim.s.pets;
    const blocks = flip ? sim.s.blocks.map((b) => ({ ...swap(b), w: b.h, h: b.w })) : sim.s.blocks;
    this.bugs = flip ? sim.s.bugs.map(swap) : sim.s.bugs;
    const roads = (all: Cell[][]) => (flip ? all.map((r) => r.map(turned)) : all);
    let { ghost } = look;
    if (ghost && flip) ghost = { ...ghost, x: ghost.y, y: ghost.x, px: ghost.py, py: ghost.px, dir: TURN[ghost.dir], roads: roads(ghost.roads), block: ghost.block && { ...ghost.block, w: ghost.block.h, h: ghost.block.w } };
    const home = way(map.home);
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = '#fffaf0';
    g.fillRect(0, 0, c * cols, c * (rows + HEAD));
    const j = this.calm ? 0 : this.shake * c * 0.25;
    g.translate((Math.random() - 0.5) * j, c * HEAD - this.cam + (Math.random() - 0.5) * j);
    g.fillStyle = '#fbedd4';
    for (let y = 0; y < rows; y++) for (let x = y % 2; x < cols; x += 2) g.fillRect(x * c, y * c, c, c);

    // The ways in, and the home page.
    g.textAlign = 'center';
    for (const [x, y] of map.starts.map(way)) {
      g.fillStyle = '#ff3d7f';
      g.beginPath(); g.roundRect((x + 0.03) * c, (y + 0.03) * c, c * 0.94, c * 0.94, c * 0.2); g.fill();
      g.fillStyle = '#fff'; g.font = `900 ${c * 0.34}px ${FONT}`;
      g.fillText(T.enter, (x + 0.5) * c, (y + 0.62) * c);
    }

    for (const [x, y] of map.pits.map(way)) {
      g.fillStyle = '#c9b48f'; g.beginPath(); g.roundRect((x + 0.03) * c, (y + 0.03) * c, c * 0.94, c * 0.94, c * 0.2); g.fill();
      g.fillStyle = INK; g.beginPath(); g.roundRect((x + 0.08) * c, (y + 0.13) * c, c * 0.84, c * 0.81, c * 0.16); g.fill();
      g.fillStyle = '#ffd43b'; g.font = `900 ${c * 0.34}px ${FONT}`; g.fillText('404', (x + 0.5) * c, (y + 0.66) * c);
    }
    for (const p of pets) if (p.kind === 'snail') {
      const r = ANIMALS.snail.range[p.lv] + 0.25;
      g.fillStyle = '#a6e22e66';
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if ((flip ? sim.dist[x * map.cols + y] : sim.dist[y * map.cols + x]) >= 0 && Math.hypot(x - p.x, y - p.y) <= r) { g.beginPath(); g.ellipse((x + 0.5) * c, (y + 0.55) * c, c * 0.42, c * 0.34, (x * 3 + y) % 3, 0, 7); g.fill(); }
    }
    const now = roads(sim.paths());
    for (const r of now) this.dots(g, r, '#7a6cf0', look.build ? (ghost?.ok ? 0.25 : 0.9) : 0.3);
    if (ghost?.ok) for (const r of ghost.roads) this.dots(g, r, '#ff3d7f', 0.95);
    if (look.flyers) {
      g.strokeStyle = '#1a9fd6'; g.lineWidth = c * 0.07; g.setLineDash([c * 0.3, c * 0.2]);
      for (const k of [0.1, 0.5, 0.9]) { const [x, y] = way([sim.airSide, k * (map.rows - 1)]); g.beginPath(); g.moveTo((x + 0.5) * c, (y + 0.5) * c); g.lineTo((home[0] + 0.5) * c, (home[1] + 0.5) * c); g.stroke(); }
      g.setLineDash([]);
    }
    const picked = pets.find((p) => p.id === look.picked);
    if (picked && !ghost) this.range(g, picked.kind, picked.x, picked.y, picked.lv);
    for (const f of this.fx) if (f.under) this.effect(f);

    // Everything that stands, from the back to the front.
    const things: [number, () => void][] = [];
    things.push([home[1] + 0.25, () => this.house(g, home[0] * c, home[1] * c)]);
    for (const [x, y, w, h] of map.walls) things.push([(flip ? x + w : y + h) - 0.8, () => (flip ? this.wall(g, y * c, x * c, h, w) : this.wall(g, x * c, y * c, w, h))]);
    for (const b of blocks) things.push([b.y + b.h - 0.8, () => { g.globalAlpha = b.id === look.drag ? 0.3 : 1; this.block(g, b.kind, b.x * c, b.y * c, b.w, b.h); g.globalAlpha = 1; }]);
    for (const p of pets) things.push([p.y + 0.3, () => this.stand(p, look)]);
    for (const b of this.bugs) if (b.kind !== 'note') things.push([b.y + 0.31, () => this.bug(sim, b, dt)]);
    things.sort((a, b) => a[0] - b[0]).forEach((t) => t[1]());
    for (const b of this.bugs) if (b.kind === 'note') this.bug(sim, b, dt);
    if (picked && picked.kind === 'kangaroo' && !ghost) this.arrow(g, picked.x, picked.y, picked.dir);
    for (const f of this.fx) if (!f.under) this.effect(f);
    for (const f of this.fx) f.t += dt;
    this.fx = this.fx.filter((f) => f.t < f.life);

    if (ghost) {
      const [w, h] = [ghost.block?.w ?? 1, ghost.block?.h ?? 1];
      g.fillStyle = ghost.ok ? '#2fbf7155' : '#e8263d66';
      g.fillRect(ghost.x * c, ghost.y * c, w * c, h * c);
      if (ghost.kind && ghost.ok) this.range(g, ghost.kind, ghost.x, ghost.y, 0);
      g.globalAlpha = 0.85;
      if (ghost.block) this.block(g, ghost.block.kind, ghost.px * c, ghost.py * c, w, h);
      else this.pet(g, ghost.kind!, (ghost.px + 0.5) * c, (ghost.py + 0.9) * c, c * 1.3, ghost.dir);
      g.globalAlpha = 1;
      if (ghost.kind === 'kangaroo' && ghost.ok) this.arrow(g, ghost.x, ghost.y, ghost.dir);
    }
  }
  private effect(f: Fx): void {
    this.g.save();
    f.draw(this.g, Math.min(1, f.t / f.life));
    this.g.restore();
  }
  private stand(p: Pet, look: Look): void {
    const { g, c } = this;
    const [x, y] = [(p.x + 0.5) * c, (p.y + 0.9) * c];
    g.globalAlpha = p.id === look.drag ? 0.3 : 1;
    // The disc under its feet has the colour of its level.
    g.fillStyle = INK;
    g.beginPath(); g.ellipse(x, y - c * 0.06, c * 0.46, c * 0.2, 0, 0, 7); g.fill();
    g.fillStyle = RANK[p.lv];
    g.beginPath(); g.ellipse(x, y - c * 0.08, c * 0.41, c * 0.155, 0, 0, 7); g.fill();
    if (p.id === look.picked) { g.strokeStyle = '#ff3d7f'; g.lineWidth = c * 0.08; g.beginPath(); g.ellipse(x, y - c * 0.07, c * 0.5, c * 0.24, 0, 0, 7); g.stroke(); }
    const bob = p.act > 0 || this.calm ? 0 : Math.floor(this.time * 2 + p.id * 0.37) % 2;
    this.pet(g, p.kind, x, y - c * 0.04, c * 1.3, p.dir, p.act > 0, bob);
    g.globalAlpha = 1;
  }
  private bug(sim: Sim, b: Bug, dt: number): void {
    const { g, c } = this;
    const fly = b.kind === 'note';
    const lane = b.kind === 'boss' || b.kind === 'video' || b.kind === 'cookie' ? 0 : b.lane * 0.3;
    let up = fly ? 0.7 + Math.sin(this.time * 5 + b.id) * 0.08 : 0;
    if (b.air) up += Math.sin(Math.min(1, b.air.t / b.air.secs) * Math.PI) * 0.45;
    const [x, y] = [(b.x + 0.5 + (fly ? 0 : lane)) * c, (b.y + 0.82 + lane * 0.6) * c];
    const k = (c / 56) * SIZE[b.kind];
    g.fillStyle = INK + '33';
    g.beginPath(); g.ellipse(x, y, c * (b.kind === 'boss' ? 0.9 : 0.34), c * 0.12, 0, 0, 7); g.fill();
    if (fly) {
      const f = Math.sin(this.time * 22 + b.id) * c * 0.16;
      g.fillStyle = '#d8f3ff'; g.strokeStyle = INK; g.lineWidth = 1.5;
      for (const q of [-1, 1]) { g.beginPath(); g.ellipse(x + q * c * 0.44, y - up * c - c * 0.4 - f * 0.5, c * 0.26, c * 0.13, q * (-0.4 - f / c), 0, 7); g.fill(); g.stroke(); }
    }
    const h = this.foe(g, b.kind, x, y - up * c, k, b.walk);
    const left = this.flash.get(b.id) ?? 0;
    if (left > 0) {
      this.flash.set(b.id, left - dt);
      g.globalAlpha = 0.6; g.fillStyle = '#fff';
      const w = foePic(b.kind, 1, b.kind === 'timer' ? '00:09' : '').w * k;
      g.fillRect(x - w / 2, y - up * c - h, w, h * 0.85); g.globalAlpha = 1;
    } else this.flash.delete(b.id);
    if (b.hp < b.max) {
      // Yellow: light enough by now to be shoved about.
      const power = sim.s.pets.reduce((n, p) => Math.max(n, ANIMALS[p.kind].power?.[p.lv] ?? 0), 1);
      const w = c * (b.kind === 'boss' ? 2 : 0.7);
      const Y = y - up * c - h - c * 0.14;
      g.fillStyle = INK; g.fillRect(x - w / 2 - 1.5, Y - 1.5, w + 3, c * 0.09 + 3);
      g.fillStyle = FOES[b.kind].weight > 1 && b.kind !== 'note' && sim.heft(b) <= power ? '#ffd43b' : '#ff5470';
      g.fillRect(x - w / 2, Y, w * Math.max(0, b.hp / b.max), c * 0.09);
    }
  }
}
