// Draws the board: the game gives the pictures of the board and of a piece, and everything that is the same in every game is here,
// such as where one can go, what was moved last, and how a piece gets from one cell to another.
import { picture } from '../engine';
import type { HeroId } from '../content/cast';
import type { BoardGame, Position } from './game';
import { hyp } from '../content/hyp';

/** Where a board that fills the window lies, in CSS pixels: a cell is `ux` by `uy`, and `left`, `top`, `right` and `bottom` are the edges of the window seen from the corner of the first cell. `high` and `low` are where the free place begins and ends. */
export interface Field { ux: number; uy: number; left: number; top: number; right: number; bottom: number; high: number; low: number }
/** The hand of a player, with its fingers up, and the colour of the arm. */
export type Hand = [HTMLCanvasElement, string];
export interface Look {
  /** How much there is around the outer cells, in cells. */
  edge: number;
  /** The whole board, once for each size. The corner of the first cell is at 0, 0, `u` is how wide a cell is. `flip`: seen from the other side, for letters and numbers along the edge. */
  board(g: CanvasRenderingContext2D, u: number, flip: boolean, field?: Field): void;
  /** One piece with its middle at 0, 0. Not higher or wider than 1.3 cells. */
  piece(g: CanvasRenderingContext2D, code: number, u: number): void;
  /** Shows what won, such as a line through five in a row: the middles of `Position.row()`, `t` goes from 0 to 1, and `code` is what lies there. Without it each gets a ring. */
  row?(g: CanvasRenderingContext2D, spots: [number, number][], u: number, t: number, code: number): void;
  /** Colours of the marks. */
  last: string; may: string; pick: string; cursor: string; danger: string;
  /** How much of a cell a piece covers, 0.9 unless said. */
  size?: number;
  /** How much of a cell a piece covers with all that sticks out of it. Not more than 1.6. */
  reach?: number;
  /** Hears who plays, side 0 first, when a match begins and when an animal is chosen on the title, with two pictures of each: as usual, and hit. They are ready to be drawn, and every piece is drawn anew after that. */
  sides?(who: [HeroId, HeroId], faces: [HTMLImageElement[], HTMLImageElement[]]): void;
  /** Draws something on the board below the pieces, every time. What is still on its way is not there yet for `at`. */
  under?(g: CanvasRenderingContext2D, at: (cell: number) => number, spot: (cell: number) => [number, number], u: number): void;
  /** Fills the window: how much wider than high a cell may get, and the other way round. `boardPage` has to be told `full` too. */
  stretch?: number;
}
/** What is marked besides the pieces. */
export interface Marks { last: number[]; may: number[]; pick: number; /** Shown as if it lay there already. */ ghost: { cell: number; code: number } | null; cursor: number; danger: number; /** Those that won. */ row: number[]; /** Where one may not go. */ barred: number[] }
interface Slide { from: number; to: number; code: number }
/** Seconds that a piece is on its way. */
const WAY = 0.24;
/** With hands: until one is at the piece, until the piece is there, and until the hand is gone. */
const REACH = 0.22, CARRY = 0.32, LEAVE = 0.3;
/** And that it takes to show what won. */
const ROW = 0.6;

export class BoardView {
  /** How wide a cell is and where the first one begins, in CSS pixels of the canvas. */
  u = 40; x = 0; y = 0;
  /** How wide and how high a cell is. Both are `u`, unless the board fills the window. */
  ux = 40; uy = 40;
  /** What is free for the cells where the board lies behind everything else. */
  space: HTMLElement | null = null;
  /** Whose hand moves the pieces of a side, if any does. */
  hand: ((side: number) => Hand) | null = null;
  /** Done once as soon as the piece that is on its way has arrived. */
  private then: (() => void) | null = null;
  /** The hand that holds something just now, and the one that goes away. */
  private grip: { side: number; x: number; y: number } | null = null;
  private off: { side: number; x: number; y: number; t: number } | null = null;
  flip = false;
  marks: Marks = { last: [], may: [], pick: -1, ghost: null, cursor: -1, danger: -1, row: [], barred: [] };
  /** A piece that hangs on a finger, in CSS pixels of the canvas. */
  held: { cell: number; x: number; y: number } | null = null;
  private now: number[];
  private slides: Slide[] = [];
  private gone: { cell: number; code: number }[] = [];
  private t = 1;
  /** How far what won is shown. */
  private won = 0;
  private back: HTMLCanvasElement | null = null;
  private pieces = new Map<number, HTMLCanvasElement>();
  private d = 1;
  private quiet = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(readonly canvas: HTMLCanvasElement, private game: BoardGame, private look: Look) {
    this.now = new Array(game.cols * game.rows).fill(0);
    new ResizeObserver(() => this.fit()).observe(canvas);
    addEventListener('resize', () => this.fit());
  }
  /** As large as it can be in its place. */
  fit(): void {
    const { clientWidth: w, clientHeight: h } = this.canvas, { cols, rows } = this.game, e = this.look.edge * 2;
    if (!w || !h) return;
    this.d = picture.scale();
    const [pw, ph] = [Math.round(w * this.d), Math.round(h * this.d)];
    if (this.space) {
      const o = this.canvas.getBoundingClientRect(), r = this.space.getBoundingClientRect(), most = this.look.stretch ?? 1, ux = r.width / (cols + e), uy = r.height / (rows + e);
      if (ux <= 0 || uy <= 0) return;
      this.ux = Math.min(ux, uy * most); this.uy = Math.min(uy, ux * most); this.u = Math.min(this.ux, this.uy);
      this.x = r.left - o.left + (r.width - this.ux * cols) / 2; this.y = r.top - o.top + (r.height - this.uy * rows) / 2;
    } else {
      this.u = this.ux = this.uy = Math.min(w / (cols + e), h / (rows + e));
      this.x = (w - this.u * cols) / 2; this.y = (h - this.u * rows) / 2;
    }
    if (this.canvas.width !== pw || this.canvas.height !== ph) { this.canvas.width = pw; this.canvas.height = ph; }
    this.back = null; this.pieces.clear();
    this.draw();
  }
  /** The middle of a cell. */
  spot(cell: number): [number, number] {
    const { cols, rows } = this.game, at = this.flip ? cols * rows - 1 - cell : cell;
    return [this.x + ((at % cols) + 0.5) * this.ux, this.y + (Math.floor(at / cols) + 0.5) * this.uy];
  }
  /** The cell at a place of the canvas, or -1 beside the board. */
  cell(x: number, y: number): number {
    const { cols, rows } = this.game, c = Math.floor((x - this.x) / this.ux), r = Math.floor((y - this.y) / this.uy);
    if (c < 0 || r < 0 || c >= cols || r >= rows) return -1;
    const at = r * cols + c;
    return this.flip ? cols * rows - 1 - at : at;
  }
  /** Shows the board as it is now. What has changed since the last time moves there, unless `still`. `way` is where the piece of the last move went. */
  show(p: Position, still = false, way: [number, number] = [-1, -1]): void {
    this.arrive();
    const was = this.now, now = was.map((_, c) => p.at(c));
    this.now = now; this.slides = []; this.gone = []; this.t = 1;
    if (still || this.quiet.matches) return this.draw();
    const left = was.flatMap((code, cell) => (code && now[cell] !== code ? [{ cell, code }] : [])), came = now.flatMap((code, cell) => (code && was[cell] !== code ? [{ cell, code }] : []));
    // A piece may turn into another on its way: then only the move says where it comes from.
    came.sort((a, b) => +(b.cell === way[1]) - +(a.cell === way[1]));
    for (const c of came) {
      let i = c.cell === way[1] ? left.findIndex((l) => l.cell === way[0]) : -1;
      if (i < 0) i = left.findIndex((l) => l.code === c.code);
      if (i >= 0) { const [l] = left.splice(i, 1); this.slides.push({ from: l.cell, to: c.cell, code: l.code }); } else this.slides.push({ from: -1, to: c.cell, code: c.code });
    }
    this.gone = left;
    this.t = this.slides.length || this.gone.length ? 0 : 1;
    this.draw();
  }
  get moving(): boolean { return this.t < 1; }
  /** Does it when the piece has arrived, or at once if none is on its way. */
  after(f: () => void): void { if (this.moving && this.hand) this.then = f; else f(); }
  private arrive(): void { const f = this.then; this.then = null; f?.(); }
  tick(dt: number): void {
    if (this.off && (this.off.t += dt / LEAVE) >= 1) { this.off = null; this.draw(); }
    if (this.t < 1) { this.t = Math.min(1, this.t + dt / (this.hand ? REACH + CARRY : WAY)); if (this.t >= 1) this.arrive(); }
    else if (this.off) { /* Only the hand moves. */ }
    else if (!this.marks.row.length) { this.won = 0; return; }
    else if (this.won < 1) this.won = this.quiet.matches ? 1 : Math.min(1, this.won + dt / ROW); else return;
    this.draw();
  }

  private sprite(code: number): HTMLCanvasElement {
    let c = this.pieces.get(code);
    if (!c) {
      c = document.createElement('canvas'); c.width = c.height = Math.ceil(this.u * Math.max(1.4, this.look.reach ?? 0) * this.d);
      const g = c.getContext('2d')!;
      g.translate(c.width / 2, c.height / 2); g.scale(this.d, this.d);
      this.look.piece(g, code, this.u);
      this.pieces.set(code, c);
    }
    return c;
  }
  /** A picture of one piece, for the page. */
  icon(code: number, size: number): HTMLCanvasElement {
    const c = document.createElement('canvas'), d = picture.scale(), g = c.getContext('2d')!;
    c.width = c.height = Math.ceil(size * d); c.style.width = c.style.height = `${size}px`;
    g.translate(c.width / 2, c.height / 2); g.scale(d, d);
    this.look.piece(g, code, size / (this.look.reach ?? (this.look.size ?? 0.9) * 1.06));
    return c;
  }
  draw(): void {
    const g = this.canvas.getContext('2d')!, { u, d, look, marks } = this, { cols, rows } = this.game, size = look.size ?? 0.9;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.back) {
      this.back = document.createElement('canvas'); this.back.width = this.canvas.width; this.back.height = this.canvas.height;
      const b = this.back.getContext('2d')!;
      b.setTransform(d, 0, 0, d, this.x * d, this.y * d);
      const { x, y, ux, uy, space } = this, o = this.canvas.getBoundingClientRect(), r = space?.getBoundingClientRect();
      look.board(b, u, this.flip, r && { ux, uy, left: -x, top: -y, right: o.width - x, bottom: o.height - y, high: r.top - o.top - y, low: r.bottom - o.top - y });
    }
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.drawImage(this.back, 0, 0);
    g.setTransform(d, 0, 0, d, 0, 0);
    const put = (code: number, x: number, y: number, k = 1, a = 1) => { const s = this.sprite(code), w = (s.width / d) * k; g.globalAlpha = a; g.drawImage(s, x - w / 2, y - w / 2, w, w); g.globalAlpha = 1; };
    /** Four corners around a cell. */
    const corners = (cell: number, r: number, color: string, wide: number) => {
      const [x, y] = this.spot(cell), l = r * 0.45;
      g.strokeStyle = color; g.lineWidth = wide; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(x + sx * r, y + sy * (r - l)); g.lineTo(x + sx * r, y + sy * r); g.lineTo(x + sx * (r - l), y + sy * r); }
      g.stroke();
    };
    const coming = this.t < 1 ? new Set(this.slides.map((s) => s.to)) : null;
    if (look.under) { g.save(); look.under(g, (c) => (coming?.has(c) ? 0 : this.now[c]), (c) => this.spot(c), u); g.restore(); }
    for (const c of marks.last) corners(c, u * 0.46, look.last, Math.max(2, u * 0.055));
    if (marks.danger >= 0) { const [x, y] = this.spot(marks.danger), f = g.createRadialGradient(x, y, u * 0.3, x, y, u * 0.72); f.addColorStop(0, look.danger); f.addColorStop(1, `${look.danger}00`); g.fillStyle = f; g.fillRect(x - u, y - u, u * 2, u * 2); }
    // With a hand nothing moves until the hand is there.
    const part = this.hand ? Math.max(0, (this.t * (REACH + CARRY) - REACH) / CARRY) : this.t, near = Math.min(1, (this.t * (REACH + CARRY)) / REACH);
    const e = this.hand ? part * part * (3 - 2 * part) : 1 - (1 - part) ** 3, moving = this.t < 1, to = coming;
    if (moving) for (const { cell, code } of this.gone) { const [x, y] = this.spot(cell); put(code, x, y, 1, this.hand ? Math.min(1, (1 - e) * 3) : 1 - e); }
    for (let i = 0; i < cols * rows; i++) {
      // From the top of the window down, so that what sticks out of a piece lies over the one behind it.
      const c = this.flip ? cols * rows - 1 - i : i, code = this.now[c];
      if (!code || to?.has(c) || this.held?.cell === c) continue;
      const [x, y] = this.spot(c);
      put(code, x, y - (marks.pick === c ? u * 0.07 : 0), marks.pick === c ? 1.08 : 1);
    }
    for (const c of marks.barred) { const [x, y] = this.spot(c), r = u * 0.17; g.strokeStyle = look.danger; g.lineWidth = Math.max(2, u * 0.07); g.lineCap = 'round'; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); g.stroke(); }
    if (!moving && marks.row.length && look.row) { g.save(); look.row(g, marks.row.map((c) => this.spot(c)), u, this.won, this.now[marks.row[0]]); g.restore(); }
    else if (!moving) for (const c of marks.row) { const [x, y] = this.spot(c); g.strokeStyle = look.pick; g.lineWidth = Math.max(3, u * 0.1); g.beginPath(); g.arc(x, y, u * size * 0.54, 0, 7); g.stroke(); }
    if (marks.pick >= 0) { const [x, y] = this.spot(marks.pick); g.strokeStyle = look.pick; g.lineWidth = Math.max(2.5, u * 0.07); g.beginPath(); g.arc(x, y - u * 0.07, u * size * 0.55, 0, 7); g.stroke(); }
    if (marks.ghost) { const [x, y] = this.spot(marks.ghost.cell); put(marks.ghost.code, x, y, 1, 0.55); }
    for (const c of marks.may) {
      const [x, y] = this.spot(c);
      if (this.now[c]) { g.strokeStyle = look.may; g.lineWidth = Math.max(2.5, u * 0.08); g.setLineDash([u * 0.2, u * 0.12]); g.beginPath(); g.arc(x, y, u * size * 0.53, 0, 7); g.stroke(); g.setLineDash([]); }
      else { g.fillStyle = look.may; g.beginPath(); g.arc(x, y, u * 0.14, 0, 7); g.fill(); }
    }
    /** A piece in a hand. That of the upper side holds it from behind, so that one sees the piece. */
    const carry = (code: number, x: number, y: number, k: number, hx = x, hy = y) => {
      const side = +(code < 0), low = this.below(side);
      this.grip = { side, x: hx, y: hy };
      if (!low) this.arm(g, side, hx, hy);
      put(code, x, y, k);
      if (low) this.arm(g, side, hx, hy);
    };
    if (moving) for (const s of this.slides) {
      const [x, y] = this.spot(s.to), [fx, fy] = s.from < 0 ? [x, y] : this.spot(s.from);
      if (s.from < 0 && this.hand && s === this.slides[0]) {
        const side = +(s.code < 0), [hx, hy] = this.home(side, x), k = 1 - (1 - this.t) ** 2, px = hx + (x - hx) * k, py = hy + (y - hy) * k;
        carry(s.code, px, py, 1.25 - 0.25 * k);
      } else if (s.from < 0) put(s.code, x, y, 1.35 - 0.35 * e, Math.min(1, e * 2)); else {
        const up = this.hand ? Math.sin(e * Math.PI) ** 0.5 : 0, px = fx + (x - fx) * e, py = fy + (y - fy) * e;
        if (up) { g.fillStyle = '#0003'; g.beginPath(); g.ellipse(px, py + u * 0.3, u * 0.45, u * 0.3, 0, 0, 7); g.fill(); }
        if (!this.hand || s !== this.slides[0]) put(s.code, px, py - up * u * 0.16, 1 + (this.hand ? up : Math.sin(e * Math.PI)) * 0.12);
        else {
          const side = +(s.code < 0), [hx, hy] = this.home(side, fx), k = 1 - (1 - near) ** 2;
          carry(s.code, px, py - up * u * 0.16, 1 + up * 0.12, part ? px : hx + (fx - hx) * k, part ? py - up * u * 0.16 : hy + (fy - hy) * k);
        }
      }
    }
    if (marks.cursor >= 0) corners(marks.cursor, u * 0.5, look.cursor, Math.max(3, u * 0.09));
    if (this.held) {
      const { cell, x, y } = this.held;
      if (this.hand && !this.quiet.matches) carry(this.now[cell], x, y - u * 0.15, 1.25); else put(this.now[cell], x, y - u * 0.15, 1.25);
    } else if (!moving && this.grip) { this.off = { ...this.grip, t: 0 }; this.grip = null; }
    if (this.off && !this.grip) { const { side, x, y, t } = this.off, [hx, hy] = this.home(side, x), k = t * t; this.arm(g, side, x + (hx - x) * k, y + (hy - y) * k); }
  }
  /** Whether that side sits at the lower edge. */
  private below(side: number): boolean { return (side === 0) !== this.flip; }
  /** Where a hand waits, just out of sight. */
  private home(side: number, x: number): [number, number] { const w = this.canvas.clientWidth, h = this.canvas.clientHeight; return [w / 2 + (x - w / 2) * 0.7, this.below(side) ? h + this.u * 0.4 : -this.u * 0.4]; }
  /** A hand whose fingers are on the piece at that place, and the arm from there to where its owner sits. */
  private arm(g: CanvasRenderingContext2D, side: number, x: number, y: number): void {
    const [picture, colour] = this.hand!(side), { u } = this, down = this.below(side) ? 1 : -1, w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const dot = (u * 1.7) / picture.width, ox = w / 2 + (x - w / 2) * 0.55 + u * 1.2 * down, oy = (down > 0 ? h : 0) + u * 3 * down, far = hyp(ox - x, oy - y) + u, at = u * 0.1, wrist = at + dot * (picture.height - 1);
    g.save();
    g.translate(x, y); g.rotate(Math.atan2(y - oy, x - ox) + Math.PI / 2);
    g.fillStyle = '#1b1626'; g.fillRect(-dot * 4, wrist, dot * 8, far);
    g.fillStyle = colour; g.fillRect(-dot * 3, wrist, dot * 6, far);
    g.fillStyle = '#0002'; g.fillRect(dot * 1.4, wrist, dot * 1.6, far);
    g.imageSmoothingEnabled = false;
    g.drawImage(picture, -dot * 7, at, dot * picture.width, dot * picture.height);
    g.restore();
  }
}
