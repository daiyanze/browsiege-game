// Pictures of cards, plugins and cookies, made of a few shapes on a small grid. One unit is one pixel.
import type { CardId } from './cards';
import type { CookieId, PlugId } from './rules';

const C = { k: '#141b4d', w: '#ffffff', r: '#ff3d7f', y: '#ffd43b', b: '#4b7bff', g: '#2fc98a', o: '#ff8a3c', s: '#c4cdf2', d: '#7d89c4', v: '#8a5cf0', n: '#a8672c', t: '#f0c98a', m: '#9fe8d0' } as const;
type Ink = keyof typeof C;
type Draw = (p: Pen) => void;

/** Something to draw the shapes with. */
class Pen {
  constructor(private c: CanvasRenderingContext2D) {}
  r(x: number, y: number, w: number, h: number, k: Ink): this { this.c.fillStyle = C[k]; this.c.fillRect(x, y, w, h); return this; }
  /** Nothing at all there. */
  gap(x: number, y: number, w: number, h: number): this { this.c.clearRect(x, y, w, h); return this; }
  box(x: number, y: number, w: number, h: number, k: Ink): this { return this.r(x, y, w, h, 'k').r(x + 1, y + 1, w - 2, h - 2, k); }
  /** A window: bar, body and the red button. */
  win(x: number, y: number, w: number, h: number, bar: Ink = 'b', body: Ink = 'w'): this { return this.box(x, y, w, h, body).r(x + 1, y + 1, w - 2, 2, bar).r(x + w - 3, y + 1, 2, 2, 'r'); }
  key(x: number, y: number, w: number, h: number, k: Ink = 'w', low: Ink = 's'): this { return this.box(x, y, w, h, k).r(x + 1, y + h - 3, w - 2, 2, low); }
  lines(x: number, y: number, w: number, n: number, k: Ink = 'd'): this { for (let i = 0; i < n; i++) this.r(x, y + i * 2, i === n - 1 ? w - 2 : w, 1, k); return this; }
  x(x: number, y: number, n: number, k: Ink = 'r', t = 2): this { for (let i = 0; i < n; i++) this.r(x + i, y + i, t, 1, k).r(x + n - 1 - i, y + i, t, 1, k); return this; }
  /** Which way: 0 up, 1 right, 2 down, 3 left. x and y are the point of it. */
  arrow(x: number, y: number, way: 0 | 1 | 2 | 3, n: number, k: Ink = 'y', head = 4): this {
    for (let i = 0; i < n; i++) {
      const w = i < head ? i * 2 + 2 : 2, a = -w / 2;
      if (way === 0) this.r(x + a, y + i, w, 1, k); else if (way === 2) this.r(x + a, y - i, w, 1, k); else if (way === 1) this.r(x - i, y + a, 1, w, k); else this.r(x + i, y + a, 1, w, k);
    }
    return this;
  }
  disc(x: number, y: number, n: number, k: Ink, rim: Ink | '' = 'k'): this {
    const fill = (m: number, c: Ink) => { for (let i = -m; i < m; i++) { const w = Math.round(Math.sqrt(m * m - (i + 0.5) ** 2)); this.r(x - w, y + i, w * 2, 1, c); } };
    if (rim) fill(n + 1, rim);
    fill(n, k);
    return this;
  }
  burst(x: number, y: number, k: Ink = 'y'): this { for (const [a, b, w, h] of [[-1, -5, 2, 3], [-1, 3, 2, 3], [-5, -1, 3, 2], [3, -1, 3, 2], [-4, -4, 2, 2], [2, -4, 2, 2], [-4, 2, 2, 2], [2, 2, 2, 2]]) this.r(x + a, y + b, w, h, k); return this; }
  shield(x: number, y: number, k: Ink = 'b'): this { for (const [i, w] of [10, 10, 10, 10, 10, 10, 8, 6, 4, 2].entries()) this.r(x + 5 - w / 2 - 1, y + i, w + 2, 1, 'k'); for (const [i, w] of [8, 10, 10, 10, 8, 6, 4, 2].entries()) if (i) this.r(x + 5 - w / 2, y + i, w, 1, k); return this.r(x + 2, y + 2, 2, 3, 'w'); }
  clip(x: number, y: number): this { return this.box(x, y + 1, 11, 13, 'n').r(x + 2, y + 3, 7, 9, 'w').box(x + 3, y, 5, 3, 's').lines(x + 3, y + 5, 5, 3); }
  bolt(x: number, y: number, k: Ink = 'y'): this { for (const [a, b, w] of [[3, 0, 4], [2, 1, 4], [2, 2, 3], [1, 3, 6], [3, 4, 3], [2, 5, 3], [2, 6, 2], [1, 7, 2]]) this.r(x + a - 1, y + b, w + 2, 1, 'k').r(x + a, y + b, w, 1, k); return this; }
  heart(x: number, y: number, k: Ink = 'r'): this { for (const [i, [a, w]] of ([[1, 3], [0, 9], [0, 9], [0, 9], [1, 7], [2, 5], [3, 3], [4, 1]] as const).entries()) this.r(x + a, y + i, w, 1, k); return this.r(x + 5, y, 3, 1, k).r(x + 2, y + 2, 2, 1, 'w'); }
  bricks(x: number, y: number, w: number, h: number): this {
    this.r(x, y, w, h, 'k');
    for (let j = 0; j * 4 + 1 < h - 1; j++) for (let a = j % 2 ? -2 : 1; a < w - 1; a += 6) { const l = Math.max(1, a), e = Math.min(w - 1, a + 5); if (e > l) this.r(x + l, y + 1 + j * 4, e - l, 3, 'o'); }
    return this;
  }
  /** The pointer of a mouse. */
  mouse(x: number, y: number, k: Ink = 'w'): this { for (let i = 0; i < 9; i++) this.r(x, y + i, Math.min(i + 2, 8), 1, 'k'); for (let i = 1; i < 8; i++) this.r(x + 1, y + i, Math.max(0, Math.min(i - 0, 6) - 0), 1, k); return this.r(x + 3, y + 8, 4, 4, 'k').r(x + 4, y + 7, 2, 4, k); }
  /** Eyes that are not amused. */
  glare(x: number, y: number, k: Ink = 'k'): this { return this.r(x, y, 4, 1, k).r(x + 1, y + 1, 3, 2, k).r(x + 8, y, 4, 1, k).r(x + 8, y + 1, 3, 2, k); }
  turn(x: number, y: number, k: Ink = 'g'): this { return this.disc(x, y, 6, k).disc(x, y, 3, 'k', '').gap(x - 2, y - 2, 4, 4).gap(x + 1, y - 7, 7, 6).arrow(x + 5, y - 4, 1, 5, k, 4); }
}

/** Cards are 24 wide and 16 high. */
const CARD_ART: Record<CardId, Draw> = {
  tap: (p) => p.key(6, 1, 12, 10).r(9, 4, 2, 4, 'r').r(11, 4, 1, 1, 'r').r(11, 7, 1, 1, 'r').r(13, 4, 2, 4, 'r').burst(19, 11).arrow(12, 15, 2, 4, 'k', 3),
  wall: (p) => p.bricks(3, 1, 18, 14),
  slam: (p) => p.burst(7, 11).key(3, 1, 13, 9).r(6, 4, 7, 2, 'r').r(14, 9, 2, 2, 'n').r(16, 11, 2, 2, 'n').r(18, 13, 3, 2, 'n').r(2, 15, 14, 1, 'k'),
  shrug: (p) => p.disc(12, 8, 6, 'w').r(6, 7, 12, 7, 'k').glare(6, 8, 'y').r(9, 12, 6, 1, 'w'),
  double: (p) => p.mouse(3, 2).mouse(12, 3).burst(20, 4),
  closeAll: (p) => p.win(1, 0, 11, 8).win(6, 4, 11, 8, 'v').win(11, 8, 12, 8, 'o').x(14, 11, 4),
  drag: (p) => p.win(1, 2, 10, 8, 'g').r(12, 6, 2, 1, 'd').r(15, 6, 2, 1, 'd').r(18, 6, 2, 1, 'd').mouse(13, 4),
  enter: (p) => p.key(3, 1, 18, 14).r(15, 4, 2, 5, 'r').r(8, 7, 9, 2, 'r').arrow(6, 8, 3, 4, 'r', 4),
  shove: (p) => p.shield(2, 3).arrow(22, 8, 1, 8, 'r').r(20, 1, 3, 1, 'k').r(20, 14, 3, 1, 'k'),
  probe: (p) => p.win(2, 1, 13, 12, 'd').r(6, 6, 2, 2, 'r').disc(15, 9, 4, 'm').r(14, 8, 2, 2, 'r').r(18, 12, 2, 2, 'k').r(20, 14, 2, 2, 'k'),
  bite: (p) => p.r(3, 2, 18, 12, 'k').r(4, 3, 16, 10, 'r').r(5, 3, 3, 4, 'w').r(9, 3, 2, 3, 'w').r(13, 3, 2, 3, 'w').r(16, 3, 3, 4, 'w').r(6, 10, 3, 3, 'w').r(11, 11, 2, 2, 'w').r(15, 10, 3, 3, 'w'),
  rightClick: (p) => p.box(4, 1, 11, 14, 'w').r(9, 2, 1, 5, 'k').r(10, 2, 4, 5, 'r').r(5, 7, 9, 1, 'k').box(14, 6, 9, 9, 'w').lines(16, 8, 5, 3),
  hold: (p) => p.key(2, 5, 13, 10, 'y', 'o').arrow(8, 8, 2, 8, 'k').disc(19, 5, 3, 'w').r(18, 3, 1, 3, 'k').r(18, 5, 3, 1, 'k'),
  curl: (p) => p.disc(12, 8, 7, 'd').disc(12, 9, 4, 's', '').r(8, 8, 3, 1, 'k').r(13, 8, 3, 1, 'k').r(5, 3, 3, 2, 'w').r(16, 3, 3, 2, 'w').r(11, 0, 2, 2, 'w'),
  isolate: (p) => { p.win(8, 4, 9, 8, 'r'); for (const x of [2, 6, 10, 14, 18]) p.r(x, 0, 3, 2, 'b').r(x, 14, 3, 2, 'b'); for (const y of [3, 7, 11]) p.r(1, y, 2, 3, 'b').r(21, y, 2, 3, 'b'); },
  saveAs: (p) => p.box(2, 1, 14, 14, 'b').r(5, 2, 8, 5, 's').r(10, 3, 2, 3, 'k').r(5, 9, 8, 5, 'w').lines(6, 10, 6, 2).r(18, 7, 5, 2, 'y').r(19, 5, 2, 6, 'y').r(18, 7, 5, 2, 'y'),
  grudge: (p) => p.box(3, 0, 13, 16, 'w').r(3, 0, 2, 16, 'r').x(7, 3, 3).lines(11, 4, 4, 1).x(7, 7, 3).lines(11, 8, 4, 1).x(7, 11, 3).lines(11, 12, 4, 1).r(18, 2, 2, 9, 'y').r(18, 11, 2, 2, 'k'),
  reload: (p) => p.turn(12, 9),
  search: (p) => p.box(1, 4, 22, 8, 'w').lines(4, 7, 9, 1).disc(17, 8, 2, 'm').r(19, 10, 2, 2, 'k'),
  unlock: (p) => p.r(5, 1, 7, 2, 'k').r(4, 2, 2, 5, 'k').r(11, 2, 2, 2, 'k').box(4, 7, 14, 9, 'y').r(10, 10, 2, 4, 'k').x(18, 2, 4),
  mash: (p) => p.key(0, 3, 8, 7).key(8, 6, 8, 7, 'y', 'o').key(16, 3, 8, 7).r(3, 0, 2, 2, 'r').r(11, 2, 2, 3, 'r').r(19, 0, 2, 2, 'r').r(2, 13, 4, 1, 'd').r(18, 13, 4, 1, 'd'),
  sweep: (p) => p.r(15, 0, 2, 2, 'n').r(13, 2, 2, 2, 'n').r(11, 4, 2, 2, 'n').r(6, 6, 7, 3, 'r').r(4, 9, 9, 3, 'y').r(2, 12, 11, 3, 'y').win(16, 8, 7, 6, 'b').r(14, 5, 2, 1, 'd').r(18, 4, 2, 1, 'd'),
  charge: (p) => p.box(2, 4, 19, 9, 'w').r(21, 7, 2, 3, 'k').r(4, 6, 4, 5, 'g').r(9, 6, 4, 5, 'y').r(14, 6, 5, 5, 'r'),
  snapBack: (p) => p.r(8, 4, 10, 2, 'r').r(17, 5, 2, 6, 'r').r(6, 10, 12, 2, 'r').arrow(4, 5, 3, 5, 'r', 4).burst(5, 12, 'y'),
  forceQuit: (p) => p.win(2, 1, 20, 14, 'd').r(4, 5, 8, 1, 'd').box(5, 8, 14, 5, 'r').r(8, 10, 8, 1, 'w'),
  headbutt: (p) => p.disc(8, 9, 6, 's').glare(3, 8).r(5, 3, 7, 2, 'w').burst(19, 7).r(17, 6, 4, 3, 'r'),
  copy: (p) => p.box(3, 1, 10, 11, 'w').lines(5, 4, 6, 3).box(10, 4, 10, 12, 'y').lines(12, 7, 6, 3, 'k'),
  paste: (p) => p.clip(3, 1).arrow(22, 8, 1, 6, 'g'),
  breathe: (p) => p.r(2, 4, 13, 2, 'b').r(15, 2, 2, 3, 'b').r(12, 1, 4, 1, 'b').r(2, 8, 18, 2, 'b').r(20, 6, 2, 3, 'b').r(17, 5, 4, 1, 'b').r(2, 12, 10, 2, 'b').r(12, 13, 2, 2, 'b'),
  plugIn: (p) => p.r(1, 7, 7, 2, 'k').box(7, 4, 8, 8, 'g').r(15, 5, 3, 2, 'k').r(15, 9, 3, 2, 'k').bolt(17, 4),
  hush: (p) => p.r(3, 6, 4, 5, 'k').r(7, 4, 2, 9, 'k').r(9, 2, 2, 13, 'k').x(14, 5, 6),
  backup: (p) => p.box(2, 2, 12, 5, 'b').box(2, 6, 12, 5, 'b').box(2, 10, 12, 5, 'b').r(4, 4, 2, 1, 'g').r(4, 8, 2, 1, 'g').r(4, 12, 2, 1, 'g').arrow(19, 3, 0, 10, 'y'),
  stand: (p) => p.shield(7, 3, 'r').r(2, 2, 3, 2, 'y').r(1, 7, 4, 2, 'y').r(19, 2, 3, 2, 'y').r(19, 7, 4, 2, 'y').r(10, 7, 4, 1, 'w'),
  preload: (p) => p.box(1, 5, 22, 6, 'w').r(3, 7, 9, 2, 'g').r(12, 7, 4, 2, 'm').r(6, 13, 2, 2, 'k').r(11, 13, 2, 2, 'd').r(16, 13, 2, 2, 's'),
  autoUpdate: (p) => p.turn(9, 9, 'r').arrow(20, 4, 0, 9, 'k', 3),
  resident: (p) => p.box(1, 11, 22, 5, 'k').r(3, 13, 2, 1, 'g').r(6, 13, 2, 1, 'y').r(9, 13, 2, 1, 'r').shield(7, 0),
  thick: (p) => p.box(3, 3, 14, 12, 's').box(5, 1, 14, 12, 'd').box(7, 0, 14, 12, 'k').glare(8, 5, 'y'),
  overclock: (p) => p.box(5, 2, 14, 12, 'k').r(8, 5, 8, 6, 'r').bolt(8, 4).r(2, 4, 3, 1, 'y').r(2, 8, 3, 1, 'y').r(2, 12, 3, 1, 'y').r(19, 4, 3, 1, 'y').r(19, 8, 3, 1, 'y').r(19, 12, 3, 1, 'y'),
  blocker: (p) => p.win(3, 1, 15, 13, 'v').disc(15, 9, 5, 'r').r(12, 8, 6, 2, 'w'),
  erase: (p) => p.r(8, 0, 8, 2, 'k').box(4, 2, 16, 3, 's').box(6, 5, 12, 11, 'b').r(9, 7, 1, 7, 'k').r(12, 7, 1, 7, 'k').r(15, 7, 1, 7, 'k').r(20, 7, 2, 2, 'y').r(1, 9, 2, 2, 'y'),
  frenzy: (p) => { for (const [x, y] of [[1, 9], [6, 3], [12, 8], [17, 1]] as const) p.x(x, y, 5, 'r', 2); p.burst(21, 12).r(2, 2, 2, 2, 'y'); },
  cloud: (p) => p.disc(8, 8, 4, 'w').disc(14, 6, 5, 'w').r(5, 8, 15, 4, 'w').r(4, 12, 16, 1, 'k').arrow(12, 6, 0, 9, 'b'),
  awake: (p) => p.disc(12, 7, 7, 'y').disc(12, 7, 4, 'w').r(11, 5, 3, 4, 'k').r(1, 2, 2, 1, 'k').r(21, 2, 2, 1, 'k'),
  restore: (p) => p.heart(3, 4).turn(17, 8),
  ad: (p) => p.win(2, 1, 20, 14, 'r', 'y').r(6, 6, 2, 6, 'k').r(9, 6, 2, 6, 'k').r(7, 5, 3, 1, 'k').r(7, 8, 3, 1, 'k').r(13, 5, 2, 7, 'k').r(15, 5, 2, 1, 'k').r(15, 11, 2, 1, 'k').r(17, 6, 1, 5, 'k'),
  bundle: (p) => p.box(3, 4, 18, 12, 'n').r(11, 4, 2, 12, 'y').r(3, 8, 18, 2, 'y').r(8, 1, 3, 3, 'y').r(13, 1, 3, 3, 'y').r(6, 11, 3, 2, 'k').r(15, 11, 3, 2, 'k'),
};
/** Plugins are 16 by 16. */
const PLUG_ART: Record<PlugId, Draw> = {
  dark: (p) => p.disc(8, 8, 6, 'y').disc(11, 6, 5, 'k', ''),
  adblock: (p) => p.shield(3, 3, 'r'),
  passwords: (p) => p.disc(5, 6, 3, 'y').r(4, 5, 2, 2, 'k').r(8, 6, 7, 2, 'y').r(11, 8, 1, 2, 'y').r(13, 8, 1, 3, 'y'),
  autofill: (p) => p.box(1, 4, 14, 8, 'w').heart(3, 4),
  keyboard: (p) => { p.box(0, 3, 16, 10, 'd'); for (let i = 0; i < 4; i++) p.r(2 + i * 3, 5, 2, 2, 'w').r(3 + i * 3, 8, 2, 2, i === 2 ? 'r' : 'w'); },
  speaker: (p) => p.r(1, 6, 4, 5, 'y').r(5, 4, 2, 9, 'y').r(7, 2, 2, 13, 'y').r(11, 5, 1, 7, 'w').r(13, 3, 1, 11, 'w'),
  eraser: (p) => p.box(2, 4, 12, 8, 'r').r(8, 5, 5, 6, 'w').r(2, 14, 12, 1, 's'),
  coupons: (p) => p.box(1, 3, 14, 10, 'y').r(4, 5, 2, 2, 'r').r(10, 9, 2, 2, 'r').r(5, 10, 1, 1, 'r').r(6, 9, 1, 1, 'r').r(7, 8, 1, 1, 'r').r(8, 7, 1, 1, 'r').r(9, 6, 1, 1, 'r').r(10, 5, 1, 1, 'r'),
  screenshot: (p) => p.box(1, 4, 14, 10, 's').r(5, 2, 5, 2, 's').disc(8, 9, 3, 'b').r(7, 7, 1, 1, 'w'),
  disk: (p) => p.box(2, 1, 12, 14, 's').disc(8, 6, 3, 'w').r(7, 5, 2, 2, 'k').r(4, 12, 5, 1, 'g'),
  spelling: (p) => p.r(2, 3, 2, 6, 'w').r(5, 3, 2, 6, 'w').r(3, 2, 3, 1, 'w').r(3, 5, 3, 1, 'w').r(7, 11, 2, 2, 'g').r(9, 13, 2, 2, 'g').r(11, 10, 2, 3, 'g').r(13, 7, 2, 3, 'g'),
  mug: (p) => p.box(2, 5, 10, 10, 'w').box(11, 7, 4, 5, 'w').r(3, 6, 8, 2, 'n').r(5, 1, 1, 3, 's').r(8, 1, 1, 3, 's'),
  history: (p) => p.clip(2, 1).disc(11, 11, 3, 'y').r(10, 9, 1, 3, 'k').r(10, 11, 2, 1, 'k'),
  counter: (p) => p.box(1, 3, 14, 10, 'k').r(3, 5, 4, 6, 'w').r(4, 6, 2, 1, 'k').r(4, 8, 2, 2, 'k').r(9, 5, 4, 6, 'r').r(10, 6, 3, 1, 'k').r(10, 8, 2, 2, 'k'),
  headphones: (p) => p.r(3, 2, 10, 2, 'b').r(1, 4, 3, 5, 'b').r(12, 4, 3, 5, 'b').box(0, 8, 5, 7, 'm').box(11, 8, 5, 7, 'm'),
  jar: (p) => p.r(4, 1, 8, 2, 'r').box(3, 3, 10, 12, 'm').r(5, 8, 3, 3, 'n').r(8, 10, 3, 3, 'n').r(5, 12, 3, 2, 'n'),
  translator: (p) => p.box(1, 1, 9, 9, 'b').r(4, 3, 3, 1, 'w').r(3, 4, 1, 4, 'w').r(7, 4, 1, 4, 'w').r(4, 6, 3, 1, 'w').box(7, 7, 8, 8, 'g').r(9, 10, 4, 1, 'w').r(10, 9, 1, 4, 'w'),
  redButton: (p) => p.box(1, 10, 14, 5, 's').r(3, 6, 10, 4, 'k').r(4, 5, 8, 5, 'r').r(5, 5, 3, 1, 'w'),
  shaker: (p) => p.win(4, 3, 9, 10, 'v').r(1, 4, 1, 3, 'y').r(1, 9, 1, 3, 'y').r(14, 4, 1, 3, 'y').r(14, 9, 1, 3, 'y'),
  pinned: (p) => p.r(5, 1, 7, 3, 'r').r(6, 4, 5, 3, 'r').r(4, 7, 9, 2, 'r').r(8, 9, 1, 6, 'w'),
  saver: (p) => p.box(2, 4, 12, 9, 'k').r(14, 7, 1, 3, 's').r(4, 6, 3, 5, 'g').r(8, 6, 2, 5, 'g').r(3, 1, 9, 1, 'g'),
  battery: (p) => p.box(4, 2, 8, 13, 'w').r(6, 0, 4, 2, 's').r(6, 10, 4, 3, 'r').bolt(4, 2),
};
const COOKIE: Record<CookieId, [Ink, Ink]> = { chocolate: ['n', 'k'], mint: ['m', 'g'], chili: ['r', 'y'], oat: ['t', 'n'], espresso: ['n', 't'], cream: ['w', 'r'], sour: ['y', 'g'], crumbs: ['t', 'o'], lucky: ['v', 'y'] };

const made = new Map<string, HTMLCanvasElement>();
/** A picture of its own, to be put into the page. */
function paint(key: string, w: number, h: number, draw: Draw): HTMLCanvasElement {
  let from = made.get(key);
  if (!from) { from = document.createElement('canvas'); from.width = w; from.height = h; draw(new Pen(from.getContext('2d')!)); made.set(key, from); }
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.className = 'px';
  c.getContext('2d')!.drawImage(from, 0, 0);
  return c;
}
export const cardArt = (id: CardId) => paint(`c${id}`, 24, 16, CARD_ART[id]);
export const plugArt = (id: PlugId) => paint(`p${id}`, 16, 16, PLUG_ART[id]);
export const cookieArt = (id: CookieId) => paint(`k${id}`, 16, 16, (p) => {
  const [a, b] = COOKIE[id];
  p.disc(8, 8, 6, a);
  for (const [x, y] of [[5, 4], [9, 5], [6, 8], [10, 9], [4, 10], [8, 11]]) p.r(x, y, 2, 2, b);
  // Everybody has had a bite.
  p.gap(11, 0, 5, 4).r(10, 1, 1, 3, 'k').r(11, 4, 3, 1, 'k');
});
