// Draws the board: the game gives the pictures of the board and of a piece, and everything that is the same in every game is here,
// such as where one can go, what was moved last, and how a piece gets from one cell to another.
import { picture } from '../engine';
import type { HeroId } from '../content/cast';
import type { BoardGame, Position } from './game';

export interface Look {
  /** How much there is around the outer cells, in cells. */
  edge: number;
  /** The whole board, once for each size. The corner of the first cell is at 0, 0, `u` is how wide a cell is. `flip`: seen from the other side, for letters and numbers along the edge. */
  board(g: CanvasRenderingContext2D, u: number, flip: boolean): void;
  /** One piece with its middle at 0, 0. Not higher or wider than 1.3 cells. */
  piece(g: CanvasRenderingContext2D, code: number, u: number): void;
  /** Shows what won, such as a line through five in a row: the middles of `Position.row()`, and `t` goes from 0 to 1. Without it each gets a ring. */
  row?(g: CanvasRenderingContext2D, spots: [number, number][], u: number, t: number, code: number): void;
  sides?(who: [HeroId, HeroId], faces: [HTMLImageElement[], HTMLImageElement[]]): void;
  under?(g: CanvasRenderingContext2D, at: (cell: number) => number, spot: (cell: number) => [number, number], u: number): void;
  /** Colours of the marks. */
  last: string; may: string; pick: string; cursor: string; danger: string;
  /** How much of a cell a piece covers, 0.9 unless said. */
  size?: number;
}
/** What is marked besides the pieces. */
export interface Marks { last: number[]; may: number[]; pick: number; /** Shown as if it lay there already. */ ghost: { cell: number; code: number } | null; cursor: number; danger: number; /** Those that won. */ row: number[]; /** Where one may not go. */ barred: number[] }
interface Slide { from: number; to: number; code: number }
/** Seconds that a piece is on its way. */
const WAY = 0.24;
/** And that it takes to show what won. */
const ROW = 0.6;

export class BoardView {
  /** How wide a cell is and where the first one begins, in CSS pixels of the canvas. */
  u = 40; x = 0; y = 0;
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
    this.u = Math.min(w / (cols + e), h / (rows + e));
    this.x = (w - this.u * cols) / 2; this.y = (h - this.u * rows) / 2;
    if (this.canvas.width !== pw || this.canvas.height !== ph) { this.canvas.width = pw; this.canvas.height = ph; }
    this.back = null; this.pieces.clear();
    this.draw();
  }
  /** The middle of a cell. */
  spot(cell: number): [number, number] {
    const { cols, rows } = this.game, at = this.flip ? cols * rows - 1 - cell : cell;
    return [this.x + ((at % cols) + 0.5) * this.u, this.y + (Math.floor(at / cols) + 0.5) * this.u];
  }
  /** The cell at a place of the canvas, or -1 beside the board. */
  cell(x: number, y: number): number {
    const { cols, rows } = this.game, c = Math.floor((x - this.x) / this.u), r = Math.floor((y - this.y) / this.u);
    if (c < 0 || r < 0 || c >= cols || r >= rows) return -1;
    const at = r * cols + c;
    return this.flip ? cols * rows - 1 - at : at;
  }
  /** Shows the board as it is now. What has changed since the last time moves there, unless `still`. `way` is where the piece of the last move went. */
  show(p: Position, still = false, way: [number, number] = [-1, -1]): void {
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
  tick(dt: number): void {
    if (this.t < 1) this.t = Math.min(1, this.t + dt / WAY);
    else if (!this.marks.row.length) { this.won = 0; return; }
    else if (this.won < 1) this.won = this.quiet.matches ? 1 : Math.min(1, this.won + dt / ROW); else return;
    this.draw();
  }

  private sprite(code: number): HTMLCanvasElement {
    let c = this.pieces.get(code);
    if (!c) {
      c = document.createElement('canvas'); c.width = c.height = Math.ceil(this.u * 1.4 * this.d);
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
    this.look.piece(g, code, size / (this.look.size ?? 0.9) / 1.06);
    return c;
  }
  draw(): void {
    const g = this.canvas.getContext('2d')!, { u, d, look, marks } = this, { cols, rows } = this.game, size = look.size ?? 0.9;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (!this.back) {
      this.back = document.createElement('canvas'); this.back.width = this.canvas.width; this.back.height = this.canvas.height;
      const b = this.back.getContext('2d')!;
      b.setTransform(d, 0, 0, d, this.x * d, this.y * d);
      look.board(b, u, this.flip);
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
    look.under?.(g, (c) => (this.t < 1 && this.slides.some((s) => s.to === c) ? 0 : this.now[c]), (c) => this.spot(c), u);
    for (const c of marks.last) corners(c, u * 0.46, look.last, Math.max(2, u * 0.055));
    if (marks.danger >= 0) { const [x, y] = this.spot(marks.danger), f = g.createRadialGradient(x, y, u * 0.3, x, y, u * 0.72); f.addColorStop(0, look.danger); f.addColorStop(1, `${look.danger}00`); g.fillStyle = f; g.fillRect(x - u, y - u, u * 2, u * 2); }
    const e = 1 - (1 - this.t) ** 3, moving = this.t < 1, to = moving ? new Set(this.slides.map((s) => s.to)) : null;
    if (moving) for (const { cell, code } of this.gone) { const [x, y] = this.spot(cell); put(code, x, y, 1, 1 - e); }
    for (let c = 0; c < cols * rows; c++) {
      const code = this.now[c];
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
    if (moving) for (const s of this.slides) {
      const [x, y] = this.spot(s.to), [fx, fy] = s.from < 0 ? [x, y] : this.spot(s.from);
      if (s.from < 0) put(s.code, x, y, 1.35 - 0.35 * e, Math.min(1, e * 2)); else put(s.code, fx + (x - fx) * e, fy + (y - fy) * e, 1 + Math.sin(e * Math.PI) * 0.12);
    }
    if (marks.cursor >= 0) corners(marks.cursor, u * 0.5, look.cursor, Math.max(3, u * 0.09));
    if (this.held) put(this.now[this.held.cell], this.held.x, this.held.y - u * 0.15, 1.25);
  }
}
