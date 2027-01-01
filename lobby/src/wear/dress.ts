// What an animal can wear, drawn onto its nine pictures: from the front, from the side, from behind, with three steps each. One
// dot here is one dot of the animal, and everything has the same dark line around it, so that it looks as if it had always
// been there. Which things there are, and what they cost, is in goods.ts. Knows neither the hall nor the page.
import { FITS, type Fit } from './fits';

export const CELL = { w: 58, h: 68 };
export const SLOTS = ['hat', 'face', 'neck', 'coat', 'back', 'charm', 'pal'] as const;
export type Slot = (typeof SLOTS)[number];
export type Outfit = Partial<Record<Slot, string>>;
type View = 'front' | 'side' | 'behind';
type Ctx = CanvasRenderingContext2D;

const INK = '#17111d';
const PAINT: Record<string, string> = {
  k: '#2a2234', w: '#fff8ec', g: '#b8b3c6', G: '#6d6880', r: '#e8483f', R: '#a8283c', y: '#ffd23f', Y: '#d8932a', b: '#3f8ef0', B: '#2558b8', n: '#4cc46a', N: '#23804a',
  p: '#ff8fc0', P: '#d0508f', v: '#8f63e0', V: '#5a36a8', o: '#ff9430', O: '#c65f1c', c: '#7fe6f4', C: '#2c9bb8', t: '#d8995e', T: '#7c4a2c', s: '#ffe2b0',
};
/** A small picture: a letter for each dot, and nothing where there is a full stop. */
type Art = string[];
const make = (w: number, h: number, at: (x: number, y: number) => string | false | undefined): Art => Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => at(x, y) || '.').join(''));
const mirror = (a: Art): Art => a.map((r) => [...r].reverse().join(''));
/** Paints it with a line around it. `x` is its middle and `y` its lowest row. */
function put(g: Ctx, a: Art, x: number, y: number, line = true): void {
  const h = a.length, w = a[0].length, l = Math.round(x - w / 2), t = Math.round(y - h + 1), on = (i: number, j: number) => (a[j]?.[i] ?? '.') !== '.';
  if (line) { g.fillStyle = INK; for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) if (!on(i, j) && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))) g.fillRect(l + i, t + j, 1, 1); }
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (on(i, j)) { g.fillStyle = PAINT[a[j][i]]; g.fillRect(l + i, t + j, 1, 1); }
}

// ---- hats: the picture for each view, and how much higher than the forehead it floats -------------------
interface Hat { front: Art; side?: Art; behind?: Art; up?: number; /** Another picture for each step. */ steps?: Art[] }
const dome = (w: number, h: number, at: (x: number, y: number, dx: number) => string): Art => { const m = (w - 1) / 2; return make(w, h, (x, y) => { const dx = x - m; return (dx / (m + 0.4)) ** 2 + ((h - 0.5 - y) / h) ** 2 <= 1 && at(x, y, dx); }); };
const under = (a: Art, ...rows: Art): Art => { const w = Math.max(...[...a, ...rows].map((r) => r.length)); return [...a, ...rows].map((r) => { const l = (w - r.length) >> 1; return '.'.repeat(l) + r + '.'.repeat(w - r.length - l); }); };
const CAP = dome(19, 9, (x, y, dx) => (y < 1 && Math.abs(dx) < 2 ? 'w' : dx > 5 ? 'B' : dx < -4 && y < 5 && y > 2 ? 'c' : 'b'));
const spin = (n: number): Art => {
  const top = [['rrrrrr.yyyyyy', '......g......'], ['..rrrr.yyyy..', '......g......'], ['....rr.yy....', '......g......']][n];
  return under([...top, '......g......'], ...dome(17, 8, (_, y, dx) => (y > 6 ? 'Y' : dx < -4 ? 'r' : dx < 0 ? 'y' : dx < 5 ? 'n' : 'b')));
};
const ring = (n: number): Art => make(19, 9, (x, y) => { for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, d = Math.hypot(x - 9 - Math.cos(a) * 7.6, y - 4 - Math.sin(a) * 3); if (d < 1.15) return ['w', 'w', 'y', 'y', 'Y', 'Y', 'O', 'O'][(i + n * 3) % 8]; } return ''; });
const HATS: Record<string, Hat> = {
  party: { front: make(13, 14, (x, y) => (y < 3 ? Math.abs(x - 6) + Math.abs(y - 1) < 2 && 'w' : Math.abs(x - 6) <= (y - 2) * 0.55 && ((x + y) % 5 < 2 ? 'y' : x > 8 ? 'P' : 'p'))) },
  cap: { front: under(CAP, '..kkkkkkkkkkkkkkkkk..', 'BBBBBBBBBBBBBBBBBBBBB', '.BBBBBBBBBBBBBBBBBBB.'), side: [...CAP.map((r) => `${r}........`), 'bbbbbbbbbbbbbbbbbbbBBBBBBB.', '.................BBBBBBBBBB'].map((r) => r.padEnd(27, '.')), behind: [...CAP.slice(0, 6), ...CAP.slice(6).map((r) => r.replace(/^(.{6}).{7}/, '$1kkkkkkk'))] },
  beanie: { front: under(['..ww..', '.wwww.', '.wwgg.'], ...dome(19, 8, (_, y, dx) => (y % 4 === 1 ? 'w' : dx > 5 ? 'R' : 'r')), 'wgwwgwwgwwgwwgwwgww', 'wgwwgwwgwwgwwgwwgww', 'wgwwgwwgwwgwwgwwgww') },
  topper: { front: make(21, 14, (x, y) => (y > 11 ? 'k' : Math.abs(x - 10) <= (y < 3 ? 7 : 6) && (y > 7 && y < 11 ? (x > 13 ? 'R' : 'r') : x === 6 && y > 1 && y < 7 ? 'G' : 'k'))) },
  cone: { front: make(19, 15, (x, y) => (y > 12 ? (y > 13 ? 'O' : 'o') : Math.abs(x - 9) <= 1.2 + y * 0.44 && ((y > 3 && y < 6) || (y > 8 && y < 11) ? 'w' : x > 10 ? 'O' : 'o'))) },
  chef: { front: make(19, 14, (x, y) => (y > 7 ? Math.abs(x - 9) < 7 && (x % 3 === 0 ? 'g' : 'w') : Math.min(Math.hypot(x - 4, y - 5), Math.hypot(x - 9, y - 3.6), Math.hypot(x - 14, y - 5)) < 4.3 && (y > 6 && x % 4 === 1 ? 'g' : 'w'))) },
  propeller: { front: spin(0), steps: [spin(0), spin(1), spin(2)] },
  wizard: { front: make(25, 16, (x, y) => (y > 13 ? Math.abs(x - 12) < 12.5 - (y > 14 ? 2 : 0) && 'V' : y > 10 && y < 14 ? Math.abs(x - 12) < 8 && (y > 11 ? 'y' : 'v') : Math.abs(x - 12 - (y < 6 ? (6 - y) * 0.7 : 0)) <= 0.6 + y * 0.6 && ((x === 12 && y > 5 && y < 9) || (y === 7 && x > 10 && x < 14) ? 'y' : x > 14 + (y < 6 ? 2 : 0) ? 'V' : 'v'))) },
  antenna: { front: make(17, 15, (x, y) => { const dx = x - 8, dy = 10 - y, d = Math.hypot(dx, dy); return y > 12 ? Math.abs(dx) < 5 && 'G' : y > 9 ? Math.abs(dx) < 2 && (y < 12 ? 'c' : 'g') : dy > 0 && Math.abs(dx) <= dy * 1.05 && ((d > 4 && d < 6) || (d > 8 && d < 10)) && 'c'; }) },
  popup: { front: make(21, 15, (x, y) => (y < 4 ? (x > 16 && x < 20 && y > 0 && y < 3 ? 'r' : 'b') : x === 0 || x === 20 || y === 14 ? 'g' : (x === 4 || x === 5) && ((y > 5 && y < 10) || y === 11) ? 'r' : x > 7 && x < 18 && (y === 6 || (y === 8 && x < 16)) ? 'g' : x > 8 && x < 17 && y > 9 && y < 13 ? 'n' : 'w')) },
  crown: { front: make(19, 11, (x, y) => { const k = Math.abs(((x + 3) % 6) - 3), tall = 6 - k * 2; return x % 6 === 0 && y === 0 ? 'r' : y > 9 ? 'Y' : y >= 6 ? (y === 8 && x % 3 === 0 ? (x % 6 ? 'c' : 'r') : x > 13 ? 'Y' : 'y') : 6 - y <= tall && (x > 13 ? 'Y' : 'y'); }) },
  halo: { front: ring(0), steps: [ring(0), ring(1), ring(2)], up: 5 },
};

// ---- the rest is painted by what it does ---------------------------------------------------------------
interface On { g: Ctx; f: Fit; view: View; step: number; /** Whether there is some of the animal at this dot, and whether that is its outline. */ skin(x: number, y: number): boolean; edge(x: number, y: number): boolean; /** The neck from side to side. */ l: number; r: number }
type Paint = (o: On) => void;
const dot = (g: Ctx, c: string, x: number, y: number, w = 1, h = 1): void => { g.fillStyle = PAINT[c] ?? c; g.fillRect(Math.round(x), Math.round(y), w, h); };
const earpiece = ({ g, f }: On, c = INK): void => dot(g, c, f.eyes[0] - 11, f.eye - 1, 8, 1);
/** The same for each eye, and a bridge between the two. */
const glasses = (lens: Art, bridge: string, line = true): Paint => (o) => {
  if (o.view === 'behind') return;
  const { g, f } = o;
  if (o.view === 'side') earpiece(o); else dot(g, bridge, f.eyes[0], f.eye - 1, f.eyes[1] - f.eyes[0], 1);
  for (const x of f.eyes) put(g, lens, x + 0.5, f.eye + (lens.length >> 1), line);
};
const FACES: Record<string, Paint> = {
  shades: glasses(['kkkkkkkkk', 'kGGkkkkkk', 'kGkkkkkkk', '.kkkkkkk.', '..kkkkk..'], INK),
  round: glasses(make(11, 11, (x, y) => { const d = Math.hypot(x - 5, y - 5); return d > 4 && d < 5.4 && 'y'; }), PAINT.y, false),
  hearts: glasses(['.rr...rr.', 'rprr.rrrr', 'rrrrrrrrr', 'rrrrrrrrr', '.rrrrrrr.', '..rrrrr..', '...rrr...', '....r....'], INK),
  pixel: (o) => {
    if (o.view === 'behind') return;
    const { g, f } = o, lens = ['kkkkkkkkk', 'kwkwkkkkk', '.kwkwkkk.', '..kkkkk..'];
    if (o.view === 'side') { dot(g, INK, f.eyes[0] - 12, f.eye - 3, 17, 2); put(g, lens, f.eyes[0] + 0.5, f.eye + 2, false); return; }
    dot(g, INK, f.eyes[0] - 7, f.eye - 3, f.eyes[1] - f.eyes[0] + 14, 2);
    for (const x of f.eyes) put(g, lens, x + 0.5, f.eye + 2, false);
  },
  patch: ({ g, f, view }) => {
    if (view === 'behind') return;
    const x = f.eyes[f.eyes.length - 1];
    for (let i = 0; i < (view === 'side' ? 14 : f.eyes[1] - f.eyes[0] + 8); i++) dot(g, INK, x - i, f.eye - 3 - Math.floor(i / 4), 1, 2);
    put(g, ['kkkkkkk', 'kkkkkkk', 'kGGkkkk', 'kkkkkkk', '.kkkkk.', '..kkk..'], x + 0.5, f.eye + 3);
  },
  moustache: ({ g, f, view }) => { if (view !== 'behind') put(g, ['..TTT...TTT..', '.TTTTT.TTTTT.', 'TTTTTTTTTTTTT', 'TT..TTTTT..TT', '.T...........'].map((r) => (view === 'side' ? r.slice(3) : r)), view === 'side' ? f.eyes[0] + 3 : (f.eyes[0] + f.eyes[1]) / 2 + 0.5, f.eye + 9); },
  vr: ({ g, f, view, step }) => {
    if (view === 'behind') { dot(g, 'k', f.eyes[0] - 7, f.eye - 2, f.eyes[1] - f.eyes[0] + 14, 4); return; }
    const l = view === 'side' ? f.eyes[0] - 4 : f.eyes[0] - 6, w = view === 'side' ? 12 : f.eyes[1] - f.eyes[0] + 13;
    if (view === 'side') dot(g, 'k', l - 12, f.eye - 2, 12, 4);
    put(g, make(w, 11, (x, y) => ((x === 0 || x === w - 1) && (y === 0 || y === 10) ? '' : y > 3 && y < 7 && x > 1 && x < w - 2 ? ((x + step * 3) % 7 < 2 ? 'w' : 'c') : y > 7 ? 'g' : 'w')), l + w / 2, f.eye + 5);
  },
};
/** Something around the neck, as wide as that is. */
function band(o: On, y0: number, y1: number, c: (x: number, y: number) => string): void {
  const { g, f, l, r } = o, y = f.neck[1];
  dot(g, INK, l - 1, y + y0 - 1, r - l + 3, y1 - y0 + 3); dot(g, INK, l - 2, y + y0, r - l + 5, y1 - y0 + 1);
  for (let j = y0; j <= y1; j++) for (let x = l - 1; x <= r + 1; x++) dot(g, c(x, j), x, y + j);
}
/** Where something hangs at the front. */
const chest = (o: On): number => (o.view === 'side' ? o.r - 1 : o.f.neck[0]);
const NECKS: Record<string, Paint> = {
  scarf: (o) => {
    band(o, -1, 2, (x, y) => (y > 1 ? 'R' : (x + 60) % 5 === 0 ? 'y' : 'r'));
    const tail = make(5, 11, (x, y) => (y > 9 ? (x % 2 ? '' : 'y') : y % 4 === 3 ? 'y' : x > 3 ? 'R' : 'r'));
    if (o.view === 'side') put(o.g, make(10, 5, (x, y) => (x < 2 ? (y % 2 ? '' : 'y') : x % 4 === 3 ? 'y' : 'r')), o.l - 4, o.f.neck[1] + 3 - (o.step ? 2 : 0));
    else put(o.g, tail, o.f.neck[0] + (o.view === 'front' ? 5 : -5), o.f.neck[1] + 12);
  },
  bow: (o) => { band(o, 0, 0, () => 'R'); if (o.view !== 'behind') put(o.g, ['rr.......rr', 'rrrr...rrrr', 'rrrrRRRrrrr', 'rrRRRrRRRrr', 'rrrrRRRrrrr', 'rrrr...rrrr', 'rr.......rr'], chest(o) + 0.5, o.f.neck[1] + 4); },
  tie: (o) => { band(o, -1, 0, () => 'w'); if (o.view !== 'behind') put(o.g, ['.bBb.', '.bbb.', '..b..', '.yyb.', '.bby.', 'bbbbb', 'yybbb', 'bbyyb', 'bbbby', '.bbb.', '..b..'], chest(o) + 0.5, o.f.neck[1] + 10); },
  garland: (o) => {
    band(o, 0, 1, () => 'n');
    // Whole flowers, each a little lower than the one before, up to the middle and up again.
    const n = Math.max(2, Math.round((o.r - o.l + 2) / 5));
    for (let i = 0; i <= n; i++) { const c = 'pwyv'[i % 4], low = o.view === 'side' ? 0 : Math.round(Math.sin((i / n) * Math.PI) * 3); put(o.g, [`.${c}${c}.`, `${c}Y${c}${c}`, `${c}${c}${c}${c}`, `.${c}${c}.`], o.l + ((o.r - o.l) * i) / n + 0.5, o.f.neck[1] + 2 + low); }
  },
  medal: (o) => {
    const { g, f } = o, y = f.neck[1], x = chest(o);
    if (o.view === 'behind') return band(o, 0, 0, () => 'b');
    for (let i = 0; i < 7; i++) for (const s of o.view === 'side' ? [-1] : [-1, 1]) { dot(g, INK, x + s * (7 - i) - 1, y + i - 1, 4, 3); }
    for (let i = 0; i < 7; i++) for (const s of o.view === 'side' ? [-1] : [-1, 1]) { dot(g, s < 0 ? 'b' : 'r', x + s * (7 - i), y + i - 1, 2, 2); }
    put(g, ['.yyyyy.', 'yywYyyY', 'ywYYYyY', 'yyyYyyY', 'yyyYyyY', 'yyYYYyY', '.YYYYY.'], x + 0.5, y + 12);
  },
  cable: (o) => {
    band(o, 0, 1, (x) => ((x + 60) % 4 ? 'c' : 'C'));
    if (o.view === 'behind') return;
    const x = chest(o), y = o.f.neck[1];
    dot(o.g, INK, x - 1, y + 2, 4, 4); dot(o.g, 'c', x, y + 2, 2, 4);
    put(o.g, ['..www..', 'wwwwwww', 'wgwgwgw', 'wyyyyyw', 'wyyyyyw'], x + 1, y + 10);
  },
};
/** Clothes are cut out of the animal itself, so that they fit whoever puts them on. `u` counts from the middle, `v` from the neck. */
type Cloth = (u: number, v: number, o: { view: View; half: number; h: number }) => string | null;
const COATS: Record<string, Cloth> = {
  stripes: (_, v, { h }) => (v > h - 3 ? 'B' : v % 4 < 2 ? 'w' : 'B'),
  safety: (u, v, { view, h, half }) => (view === 'front' && u === 0 ? 'O' : (v > 3 && v < 6) || (v === h - 3) ? 'g' : Math.abs(u) === Math.round(half * 0.55) ? 'g' : 'o'),
  aloha: (u, v) => { const x = (u + 60 + (Math.floor((v + 1) / 6) % 2) * 4) % 8, y = (v + 1) % 6, d = Math.abs(x - 3) + Math.abs(y - 2); return d === 0 ? 'y' : d === 1 ? 'w' : d === 2 && x === y + 1 ? 'n' : 'P'; },
  jersey: (u, v, { view, h, half }) => (v < 1 ? 'w' : v > h - 3 ? 'w' : view !== 'side' && v > 2 && v < 9 && (u === 0 || (u === -1 && v === 3) || (v === 8 && Math.abs(u) < 2)) ? 'w' : Math.abs(u) > half - 2 ? 'N' : 'n'),
  code: (u, v, { half }) => (v % 2 ? 'k' : u + half < 1 + (v % 4) || ((u + 40) * 7 + v * 11) % 9 < 3 || u > half - 1 - (v % 6) ? 'k' : v % 6 ? 'n' : 'c'),
  tuxedo: (u, v, { view, h, half }) => { const front = view === 'side' ? u - half + 3 : u; return view !== 'behind' && Math.abs(front) <= (h - v) * 0.32 ? (front === 0 && v % 3 === 2 ? 'k' : v < 2 && Math.abs(front) < 3 ? 'r' : 'w') : Math.abs(front) <= (h - v) * 0.32 + 1.5 && view !== 'behind' ? 'G' : 'k'; },
  space: (u, v, { view, h, half }) => (v < 2 ? 'o' : v > h - 3 ? 'g' : view === 'front' && v > 3 && v < 8 && Math.abs(u) < 5 ? (v === 5 && u === -3 ? 'r' : v === 5 && u === -1 ? 'n' : v === 5 && u > 0 && u < 4 ? 'c' : 'G') : Math.abs(u) > half - 2 ? 'g' : 'w'),
  gold: (u, v, { view, half }) => (view === 'front' && Math.abs(u) <= 4 - v * 0.5 ? 'w' : view === 'front' && u === 0 ? 'O' : (u * 3 + v * 5 + 300) % 11 === 0 ? 'w' : Math.abs(u) > half - 2 ? 'Y' : (u + v + 60) % 6 === 0 ? 'Y' : 'y'),
};
function coat(o: On, c: Cloth, dy: number): void {
  const { l, r, t, b } = o.f.body, m = Math.round((l + r) / 2), h = b - t;
  for (let y = t; y <= b; y++) for (let x = l; x <= r; x++) {
    if (!o.skin(x, y + dy) || o.edge(x, y + dy)) continue;
    // Sleeves end, and so does the hem, with a line.
    const side = (x === l && o.skin(x - 1, y + dy)) || (x === r && o.skin(x + 1, y + dy)), p = side || y === b ? INK : c(x - m, y - t, { view: o.view, half: (r - l) / 2, h });
    if (p) dot(o.g, p, x, y + dy);
  }
}
/** What one has on one's back: `low` is painted before the animal, `high` after it. */
interface Pack { low?: Paint; high?: Paint }
const cape = (c: string, dark: string, edge: string) => (o: On): void => {
  const { f, step, view } = o, t = f.neck[1] - 1, b = Math.min(65, f.body.b + 2), h = b - t, l = f.body.l - 1, w = f.body.r - f.body.l + 3;
  if (view === 'side') { put(o.g, make(20, h, (x, y) => { const to = 15 - (y / h) * 2, from = 11 - (y / h) * (step ? 11 : 6); return x >= from && x <= to && (y > h - 3 ? edge : x < from + 2 ? dark : c); }), l + 4, b); return; }
  const wide = w + 8;
  put(o.g, make(wide, h, (x, y) => { const d = Math.abs(x - (wide - 1) / 2), half = w / 2 - 2 + (y / h) * 6; return d <= half && (y > h - 3 ? edge : (x + (step ? 1 : 0)) % 6 === 0 && y > 4 ? dark : c); }), l + w / 2, b);
};
const wing = (step: number): Art => (step ? ['........www', '......wwwww', '....wwwwwgw', '..wwwwwgwww', 'wwwwwgwwww.', '.wwwwwwww..', '...wwwww...', '.....ww....'] : ['ww.........', 'wwww.......', 'wwwwww.....', '.wwwgwww...', '.wwwwwwwww.', '..wwgwwwwww', '..wwwwwgwww', '...wwwwwwww', '....wwwwww.', '......www..']);
const BACKS: Record<string, Pack> = {
  cape: { low: (o) => { if (o.view === 'front') cape('r', 'R', 'y')(o); }, high: (o) => { if (o.view !== 'front') cape('r', 'R', 'y')(o); else for (const x of [o.l, o.r]) put(o.g, ['yy', 'yY'], x + 1, o.f.neck[1] + 1); } },
  pack: {
    low: (o) => { if (o.view === 'front') put(o.g, make(o.f.body.r - o.f.body.l + 7, 13, (x) => (x % 5 ? 'n' : 'N')), (o.f.body.l + o.f.body.r) / 2 + 0.5, o.f.neck[1] + 13); },
    high: (o) => {
      const { l, r } = o.f.body, y = o.f.neck[1];
      if (o.view === 'front') for (const x of [l + 3, r - 4]) { dot(o.g, INK, x - 1, y, 4, 9); dot(o.g, 'N', x, y, 2, 9); }
      else if (o.view === 'side') put(o.g, ['..nnnnn..', '.nnnnnnn.', 'nnnnnnnnn', 'nnnnnnnnN', 'NNNNNNNNN', 'nnnnnnnnN', 'nyynnnnnN', 'nyynnnnnN', 'nnnnnnnnN', 'nnnnnnnNN', '.NNNNNNN.'], l - 1, y + 12);
      else put(o.g, make(17, 15, (x, yy) => ((x < 2 || x > 14) && (yy < 2 || yy > 12) && (x === 0 || x === 16 || yy === 0) ? '' : yy === 5 ? 'N' : yy > 7 && yy < 13 && x > 3 && x < 13 ? (yy === 8 ? 'N' : x === 8 && yy === 10 ? 'y' : 'n') : x > 14 ? 'N' : 'n')), (l + r) / 2 + 0.5, y + 14);
    },
  },
  wings: {
    low: (o) => { if (o.view === 'front') { put(o.g, wing(o.step), o.f.body.l - 4, o.f.neck[1] + 7); put(o.g, mirror(wing(o.step)), o.f.body.r + 5, o.f.neck[1] + 7); } },
    high: (o) => { if (o.view === 'side') put(o.g, wing(o.step), o.f.body.l + 1, o.f.neck[1] + 8); if (o.view === 'behind') { const m = (o.f.body.l + o.f.body.r) / 2; put(o.g, wing(o.step), m - 8, o.f.neck[1] + 8); put(o.g, mirror(wing(o.step)), m + 9, o.f.neck[1] + 8); } },
  },
  key: {
    low: (o) => { if (o.view === 'front') put(o.g, ['..yyyy.', '.yy..yY', '.y....Y', 'yyy..yY', 'Y.yyyY.'], o.f.body.r + 4, o.f.neck[1] + 4); },
    high: (o) => {
      const y = o.f.neck[1] + 6;
      if (o.view === 'side') { put(o.g, o.step ? ['.yy.....', 'yyyy....', 'yyyyyyyy', 'YYYYYYYY', 'YYYY....', '.YY.....'] : ['yyy.....', 'y.yy....', 'y..yyyyy', 'Y..YYYYY', 'Y.YY....', 'YYY.....'], o.f.body.l - 2, y + 3); }
      if (o.view === 'behind') put(o.g, o.step === 1 ? ['.yyy.', 'yy.yy', 'y...Y', 'yy.YY', '.yYY.', '.yYY.', 'yy.YY', 'y...Y', 'yy.YY', '.YYY.'] : ['.yyy...yyy.', 'yy.yyyyy.yY', 'y...yYY...Y', 'yy.YYYYY.YY', '.YYY...YYY.'], (o.f.body.l + o.f.body.r) / 2 + 0.5, y + 3);
    },
  },
  jet: {
    low: (o) => { if (o.view === 'front') for (const x of [o.f.body.l - 2, o.f.body.r + 3]) jet(o, x, o.f.neck[1] + 11); },
    high: (o) => { if (o.view === 'side') jet(o, o.f.body.l - 2, o.f.neck[1] + 12); if (o.view === 'behind') { const m = (o.f.body.l + o.f.body.r) / 2 + 0.5; jet(o, m - 4, o.f.neck[1] + 12); jet(o, m + 4, o.f.neck[1] + 12); } },
  },
};
function jet(o: On, x: number, y: number): void {
  if (o.step) put(o.g, o.step > 1 ? ['yyyy', 'yyyo', '.oo.'] : ['yyyy', 'ywyo', 'oyoo', '.oo.', '.o..'], x, y + (o.step > 1 ? 3 : 5), false);
  put(o.g, ['..rr..', '.rrrR.', '.wwwg.', 'wwwwgg', 'wcwwgg', 'wcwwgg', 'wwwwgg', 'wwwwgg', 'rrrrRR', '.GGGG.'], x, y);
}

/** What hangs at one's side, so small that one has to look twice. */
const CHARMS: Record<string, Art> = {
  cactus: ['..n..', '..n.n', 'n.nnn', 'nnn..', '..n..', 'TtttT', '.TTT.'],
  pinwheel: ['rr.bb', '.rrb.', 'yywnn', '.ynn.', 'yy.nn', '..T..', '..T..'],
  clock: ['.yyy.', 'ywkwy', 'ywkkY', 'ywwwY', '.YYY.'],
  marble: ['.ccc.', 'cwvcC', 'cvpvC', 'ccvcC', '.CCC.'],
  clover: ['.n.n.', 'nnnnn', '.nNn.', 'nnnnn', '.nNn.', '...N.'],
};
/** On a short string from the hip: in front on the right, and from behind on the left, as one turns round. */
const charm = (o: On, a: Art): void => {
  const { l, r, b } = o.f.body, x = o.view === 'behind' ? l + 2 : o.view === 'side' ? Math.round((l + r) / 2) - 1 : r - 2, y = Math.min(CELL.h - 12, b - 5), sway = o.step === 1 ? -1 : o.step === 2 ? 1 : 0;
  dot(o.g, INK, x - 1, y - 1, 3, 3); dot(o.g, 'y', x, y, 1, 2);
  put(o.g, a, x + sway + 0.5, y + 1 + a.length);
};

/** Little ones that run after whoever has them. All look to the right. */
export const PALS: Record<string, Art> = {
  cursor: ['w.........', 'ww........', 'www.......', 'wwww......', 'wwwww.....', 'wwwwww....', 'wkwwkww...', 'wkwwkwww..', 'wwwwwwwww.', 'wpwkwpw...', 'www.www...', 'ww...www..', '......ww..'],
  folder: ['.yyyyy........', 'yyyyyyy.......', 'YYYYYYYYYYYYY.', 'yyyyyyyyyyyyyy', 'yyyyyyyyyyyyyy', 'yyyyykyyykyyyy', 'yyyyykyyykyyyy', 'yyyypyyyyypyyy', 'yyyyyykkkyyyyy', 'YYYYYYYYYYYYYY', '...TT....TT...'],
  plane: ['..............ww', '...........wwwww', '........wwwwwgw.', '.....wwwwwwgww..', '..wwwwwwkwgwww..', 'wwwwwwwkgwwww...', '...wwggwwwww....', '....gg.wwww.....', '....g...ww......'],
  cloud: ['.....wwww.....', '...wwwwwww....', '..wwwwwwwwww..', '.wwwwkwwwkwww.', 'wwwwwkwwwkwwww', 'wwwwpwwwwwpwww', '.wwwwwkkkwwwc.', '..ccccccccc...'],
  sweeper: ['.....rr......', '...GGGGGGG...', '.wwwwwwwwwww.', 'wwwwwwwwwwwww', 'wwwwwkwwwkwww', 'wwwwwkwwwkwww', 'ggggggggggggg', 'GGGGGGGGGGGGG', '.kk..nnn..kk.'],
  crumb: ['....tttt.....', '..ttttTtt....', '.tTttttttt...', '.ttttktttkt..', 'tttTtktttkt..', 'ttttttttttttt', 'tTttptkkktp..', '.tttttttTtt..', '.ttTtttttt...', '..tttttttt...', '...tt..tt....', '...TT..TT....'],
};
/** Things that are carried or ridden in the hall. */
export const PROPS: Record<string, Art> = {
  balloon: [...make(21, 21, (x, y) => { const d = Math.hypot(x - 10, (y - 9.5) * 0.95); return d < 9.8 && (x > 14 && d > 7 ? 'R' : x < 7 && y < 8 && y > 4 && d < 8 && d > 5.6 ? 'p' : y > 6 && y < 14 && x > 2 && x < 18 ? (['w.w.www.w.w', 'w.w.w.w.w.w', 'www.w.w.www', '..w.w.w...w', '..w.www...w'][Math.floor(y - 7.5)]?.[x - 5] === 'w' ? 'w' : 'r') : 'r'); }), ...Array.from({ length: 2 }, () => '.........RRR.........'), ...Array.from({ length: 25 }, (_, i) => (Math.sin(i / 4) > 0 ? '..........g..........' : '.........g...........'))],
  board: make(46, 7, (x, y) => (y < 2 ? (x > 40 && x < 44 ? 'r' : x > 35 && x < 39 ? 'y' : 'b') : y > 5 ? 'G' : x < 2 || x > 43 ? 'g' : y === 3 && x > 5 && x < 30 ? 'g' : 'w')),
  arrow: ['w.......', 'ww......', 'www.....', 'wwww....', 'wwwww...', 'wwwwww..', 'wwwwwww.', 'wwwwwwww', 'wwwww...', 'ww.ww...', 'w...ww..', '....ww..'],
};
/** Pictures of what is used up in the hall, and of the two things that only the wheel shows. */
const TOOLS: Record<string, Art> = {
  // What one takes along into a game: to eat, and to use.
  burger: ['.....tttttt.....', '...tttttsttttt..', '..ttsttttttsttt.', '.tttttttttttttt.', '.nnNnnnnNnnnnNn.', 'nnnnNnnnnnNnnnnn', '.yyyyyyyyyyyyyy.', '.rrrrRrrrrrRrrr.', '.pppppppppppppp.', '.ssssssssssssss.', '.tttttttttttttt.', '..TTTTTTTTTTTT..'],
  fries: ['..y..y....y.y..', '..y.yy.y..y.yy.', '.yy.yY.yy.yYyy.', '.yYyyYyyYyyYyY.', '.yYyyYyyYyyYyY.', '.rryYyyYyyYyrr.', '.rrrrrrrrrrrrr.', '.rrrwwwwwwwrrR.', '.rrrwrrwrrwrrR.', '..rrwwwwwwwrR..', '..rrrrrrrrrrR..', '..rrrrrrrrrrR..', '...RRRRRRRRR...'],
  granola: ['.nnnnnn.........', '.nwnnnnn........', '.nnwnnnnnt......', '.nnnwnnnttst....', '..nnnwntttttt...', '..nnnntttrttst..', '...nnttsttttttt.', '....ttttttsttTt.', '.....tttrtttttT.', '......ttttttrtT.', '.......tsttttT..', '........tttTT...'],
  popcorn: ['....ww..yy......', '..wwwwwwwww.ww..', '.wwywwywwwwwwww.', '.wwwwwwwwywwwyw.', '..wywwwwwwwwww..', '..rrwwrrwwrrww..', '..rrwwrrwwrrww..', '..rrwwrrwwrrww..', '..rrwwrrwwrrww..', '...rwwrrwwrrw...', '...rwwrrwwrrw...', '...rwwrrwwrrw...', '...RRRRRRRRRR...'],
  fortune: ['..........wwww..', '.........wwrww..', '........wwwww...', '...ttttwwww.....', '..tttsttwtttt...', '.ttstttttttttt..', '.ttttttYttttttt.', 'tttttttYYtttttt.', 'ttttttY.YYttttT.', '.ttttT...YtttT..', '..TTT.....TTT...'],
  plaster: ['...........ttt..', '.........ttsttt.', '........ttttsttt', '.......ttttttstt', '......sssttttttt', '.....ssTsstttttt', '....ssssTstttt..', '..ttssTsssttt...', '.ttttssssstt....', 'ttstttsssttt....', 'tttstttttt......', 'ttttsttt........', '.ttttt..........', '..ttt...........'],
  battery: ['.....GGGG.....', '....gggggg....', '..kkkkkkkkkk..', '..kkkkkkkkkG..', '..nnnnnynnnN..', '..nnnnyynnnN..', '..nnnyyynnnN..', '..nnyyyyyynN..', '..nnnnyyynnN..', '..nnnnyynnnN..', '..nnnnynnnnN..', '..kkkkkkkkkG..', '..GGGGGGGGGG..'],
  magnet: ['.rrrr....rrrr.', '.rrrrr..rrrrR.', '.wwwwg..wwwwg.', '.rrrrr..rrrrR.', '.rrrrr..rrrrR.', '.rrrrr..rrrrR.', '.rrrrr..rrrrR.', '.rrrrrrrrrrrR.', '..rrrrrrrrrR..', '...rrrrrrrR...', '....RRRRRR....'],
  dice: ['....wwwwwwwwwww.', '...wwwkwwwwwkwg.', '..wwwwwwwkwwwgg.', '.wwwkwwwwwkwggg.', 'vvvvvvvvvvvVgkg.', 'vwwvvvvvwwvVggg.', 'vwwvvvvvwwvVggk.', 'vvvvvwwvvvvVgkg.', 'vvvvvwwvvvvVggg.', 'vwwvvvvvwwvVgg..', 'vwwvvvvvwwvVg...', 'VVVVVVVVVVVV....'],
  // The tabs next to the mirror.
  paw: ['...oo..oo...', '..ooo..ooo..', '..ooo..ooo..', 'oo.oo..oo.oo', 'ooo......ooo', 'ooo.oooo.ooo', '...oooooo...', '..oooooooo..', '.oooooooooo.', '.oooooooooo.', '..ooo..ooo..'],
  glasses: ['kkkkkkk.kkkkkkk', 'kGGkkkkkkGGkkkk', 'kGkkkkkkkGkkkkk', 'kkkkkkk.kkkkkkk', '.kkkkk...kkkkk.', '..kkk.....kkk..'],
  bow: ['rr.........rr', 'rrrr.....rrrr', 'rrrrr.R.rrrrr', 'rrrrrRRRrrrrr', 'rrrrrRRRrrrrr', 'rrrrr.R.rrrrr', 'rrrr.....rrrr', 'rr.........rr'],
  backpack: ['....nnnn....', '...n....n...', '..nnnnnnnn..', '.nnnnnnnnnN.', '.nnnnnnnnnN.', '.NNNNyNNNNN.', '.nnnnnnnnnN.', 'NnNNNNNNNnNN', 'NnNnnnnnNnNN', 'NnNnnnnnNnNN', 'NnNNNNNNNnNN', '.nnnnnnnnnN.', '..NNNNNNNN..'],
  confetti: ['..r.....y....b..', '....b.....p.....', '.y....n.......r.', '......r..y..n...', '...p....b.......', '.......yyyy..p..', '..n..yyvvvyy....', '.....yvvvvvy..y.', '....vYvvvvYy....', '....vvYYYYy...b.', '...yyvvvvv......', '...vyyvvv.......', '..vvvyyv........', '..vvvvy.........', '.yyvv...........', '.vyy............', 'vv..............'],
  rocket: ['........r.......', '.......rrr......', '......rrrrr.....', '.....rrrrrrr....', '......wwwww.....', '......bbbbb.....', '......wwwww.....', '......bbbbb.....', '......wwwww.....', '......bbbbb.....', '......RRRRR.....', '........T.......', '........T.......', '.....y..T..y....', '......o.T.o.....', '....y.oyyyo.y...', '.......ooo......'],
  soap: ['...........bbbb.', '..........b..cb.', '..cccc....b...b.', '.cwwccc...b...b.', '.cwcccc....bbb..', '.cccccc.....b...', '.cccccc....bb...', '..cccc.....b....', '.........cc.....', '........cwcc....', '........cccc....', '.........cc.....', '...cc....b......', '..cwcc..bb......', '..cccc..b.......', '...cc..bb.......'],
  trail: ['............w.....', '............ww....', 'rrrrrrr.....www...', 'rrrrrrrrrr..wwww..', 'oooooooooooowwwww.', 'ooooooooooooowwwww', 'yyyyyyyyyyyyywww..', 'yyyyyyyyyyyywwww..', 'nnnnnnnnnnnn..ww..', 'nnnnnnnnnnn...ww..', 'bbbbbbbbb.........', 'bbbbbbb...........', 'vvvvvv............', 'vvvv..............'],
  big: ['...gggggg.......', '..gccccccg......', '.gcccwwcccg.....', 'gccccwwccccg....', 'gccccwwccccg....', 'gcwwwwwwwwcg....', 'gcwwwwwwwwcg....', 'gccccwwccccg....', 'gccccwwccccg....', '.gcccwwcccg.....', '..gccccccgGG....', '...gggggg.TTT...', '...........TTT..', '............TTT.', '.............TT.'],
  small: ['...gggggg.......', '..gccccccg......', '.gccccccccg.....', 'gccccccccccg....', 'gccccccccccg....', 'gcwwwwwwwwcg....', 'gcwwwwwwwwcg....', 'gccccccccccg....', 'gccccccccccg....', '.gccccccccg.....', '..gccccccgGG....', '...gggggg.TTT...', '...........TTT..', '............TTT.', '.............TT.'],
  shirt: ['...ppp....ppp...', '..pppPPPPPPppp..', '.pppppPPPPppppp.', 'pppppppPPpppppPP', 'pppppppppppppPPP', 'pppppppyppppPPPP', '.pp.pppyppppP.P.', '....pyyyyyppP...', '....ppyyypppP...', '....ppyypyppP...', '....ppppppppP...', '....ppppppppP...', '....ppppppppP...', '....PPPPPPPPP...'],
  ticket: ['yyyyyyyyyyyyyyyyyy', 'yyyyyYyyyyyrryyyyy', '.yyyyyyyyyyrryyyy.', '.yyyyYyyrrrrrrrry.', '.yyyyyyyyrrrrrryy.', '.yyyyYyyyyrrrryyy.', '.yyyyyyyyyrryrryy.', 'yyyyyYyyyrryyyrryy', 'YYYYYYYYYYYYYYYYYY'],
};
const canvas = (w: number, h: number): [HTMLCanvasElement, Ctx] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })!]; };
/** One of them alone, in the middle of a picture or standing on its lower edge. */
export function alone(a: Art, w = a[0].length + 2, h = a.length + 2, stands = false): HTMLCanvasElement { const [c, g] = canvas(w, h); put(g, a, w / 2, stands ? h - 2 : (h + a.length) / 2 - 1); return c; }
/** One of the things of the bag or the wheel, for the page. */
export const icon = (id: string): HTMLCanvasElement => alone(TOOLS[id] ?? CHARMS[id] ?? HATS[id]?.front ?? (id === 'balloon' ? PROPS.balloon.slice(0, 27) : PALS[id] ?? PROPS[id]));
/** A row of nine pictures for the hall: the little ones, and then what is carried. */
export const EXTRAS = [...Object.keys(PALS), ...Object.keys(PROPS)];
export function extras(): HTMLCanvasElement { const [c, g] = canvas(CELL.w * 9, CELL.h); EXTRAS.forEach((id, i) => put(g, PALS[id] ?? PROPS[id], i * CELL.w + CELL.w / 2, CELL.h - 2)); return c; }

/** How far the head of picture `b` has moved against picture `a` of the same view. */
function moved(d: Uint8ClampedArray, a: number, b: number, f: Fit): [number, number] {
  const W = CELL.w * 9, x0 = Math.max(3, Math.min(f.hat[0], ...f.eyes) - 12), x1 = Math.min(CELL.w - 4, Math.max(f.hat[0], ...f.eyes) + 12), y0 = Math.max(4, f.hat[1] - 8), y1 = Math.min(CELL.h - 5, f.eye + 6);
  let best: [number, number] = [0, 0], least = Infinity;
  for (let dy = -4; dy <= 4; dy++) for (let dx = -3; dx <= 3; dx++) {
    let off = (Math.abs(dx) + Math.abs(dy)) * 40;
    for (let y = y0; y <= y1 && off < least; y++) for (let x = x0; x <= x1; x++) { const p = (y * W + a * CELL.w + x) * 4, q = ((y + dy) * W + b * CELL.w + x + dx) * 4; for (let i = 0; i < 4; i++) off += Math.abs(d[p + i] - d[q + i]); }
    if (off < least) { least = off; best = [dx, dy]; }
  }
  return best;
}
const shift = (f: Fit, [dx, dy]: [number, number]): Fit => ({ hat: [f.hat[0] + dx, f.hat[1] + dy], eyes: f.eyes.map((x) => x + dx), eye: f.eye + dy, neck: [f.neck[0] + dx, f.neck[1] + dy], body: { l: f.body.l + dx, r: f.body.r + dx, t: f.body.t + dy, b: f.body.b + Math.min(0, dy) } });
const flip = (f: Fit): Fit => ({ hat: [CELL.w - 1 - f.hat[0] + 1, f.hat[1]], eyes: f.eyes.map((x) => CELL.w - x).reverse(), eye: f.eye, neck: [CELL.w - f.neck[0], f.neck[1]], body: { ...f.body, l: CELL.w - 1 - f.body.r, r: CELL.w - 1 - f.body.l } });

/** The nine pictures of an animal with what it has on. `cast` is the sheet of all of them. With `only`, just that picture is dressed. */
export function dress(cast: CanvasImageSource, row: number, id: string, on: Outfit, only = -1): HTMLCanvasElement {
  const [out, g] = canvas(CELL.w * 9, CELL.h), fit = FITS[id];
  g.drawImage(cast, 0, -row * CELL.h);
  if (!fit || !SLOTS.some((s) => s !== 'pal' && on[s])) return out;
  const bare = g.getImageData(0, 0, out.width, CELL.h).data, [plain, p] = canvas(out.width, CELL.h);
  p.drawImage(out, 0, 0); g.clearRect(0, 0, out.width, CELL.h);
  for (let col = 0; col < 9; col++) {
    if (only >= 0 && col !== only) continue;
    const view = (['front', 'side', 'behind'] as const)[Math.floor(col / 3)], step = col % 3, first = col - step, base = view === 'side' ? fit.side : view === 'front' ? fit.front : flip(fit.front);
    const by = step ? moved(bare, first, col, base) : ([0, 0] as [number, number]), f = shift(base, by);
    const skin = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < CELL.w && y < CELL.h && bare[((y * CELL.w * 9 + col * CELL.w + x) << 2) + 3] > 128;
    let [l, r] = [f.neck[0], f.neck[0]];
    while (l > f.neck[0] - 12 && skin(l - 1, f.neck[1])) l--;
    while (r < f.neck[0] + 12 && skin(r + 1, f.neck[1])) r++;
    g.save(); g.beginPath(); g.rect(col * CELL.w, 0, CELL.w, CELL.h); g.clip(); g.translate(col * CELL.w, 0);
    const o: On = { g, f, view, step, skin, edge: (x, y) => !skin(x - 1, y) || !skin(x + 1, y) || !skin(x, y - 1) || !skin(x, y + 1), l: l + 1, r: r - 1 };
    const pack = on.back ? BACKS[on.back] : undefined, hat = on.hat ? HATS[on.hat] : undefined;
    pack?.low?.(o);
    g.drawImage(plain, col * CELL.w, 0, CELL.w, CELL.h, 0, 0, CELL.w, CELL.h);
    if (on.coat && COATS[on.coat]) coat(o, COATS[on.coat], 0);
    if (view === 'side') pack?.high?.(o);
    if (on.neck) NECKS[on.neck]?.(o);
    if (view !== 'side') pack?.high?.(o);
    if (on.charm && CHARMS[on.charm]) charm(o, CHARMS[on.charm]);
    if (on.face) FACES[on.face]?.(o);
    if (hat) put(g, hat.steps?.[step] ?? (view === 'side' ? hat.side : view === 'behind' ? hat.behind : undefined) ?? hat.front, f.hat[0] + (view === 'side' && hat.side ? 4.5 : 0.5), f.hat[1] - (hat.up ?? 0));
    g.restore();
  }
  return out;
}
/** Everything there is to wear, for the list in goods.ts to be checked against. */
export const DRAWN: Record<Slot, string[]> = { hat: Object.keys(HATS), face: Object.keys(FACES), neck: Object.keys(NECKS), coat: Object.keys(COATS), back: Object.keys(BACKS), charm: Object.keys(CHARMS), pal: Object.keys(PALS) };
