// The usual pieces: our animals, each with what its piece is known by. White is the browser's light mode, in the animals' own
// colours; black is dark mode, night blue with eyes that glow. Everything is put together from pixels, so nothing looks glued on.
import FACES from 'virtual:heroes';
import { BISHOP, KING, KNIGHT, PAWN, QUEEN, ROOK } from './rules';

/** Pixels that make one cell of the board. The feet stand at FLOOR. */
export const SIDE = 68;
const FLOOR = 64;
const INK = '#14102b';
const COLORS: Record<string, string> = { k: INK, y: '#ffd23f', o: '#e2971c', w: '#fffaf0', g: '#d9cfe6', r: '#e0483e', b: '#4fb7ff', s: '#c9bfd8', d: '#9d90b5' };
const CROWN = [
  '..........kkk..........',
  '..........kyk..........',
  '........kkkykkk........',
  '........kyyyyyk........',
  '........kkkykkk........',
  '.kkk......kyk......kkk.',
  'kyyyk....kyyyk....kyyyk',
  'kyyyk...kyyyyyk...kyyyk',
  '.kyyyk.kyyyyyyyk.kyyyk.',
  '.kyyyykyyyyyyyyykyyyyk.',
  '.kyyyyyyyyyyyyyyyyyyyk.',
  '.kyyrryyyybbbyyyyrryyk.',
  '.kyyrryyyybbbyyyyrryyk.',
  '.kyyyyyyyyyyyyyyyyyyyk.',
  '.koooooooooooooooooook.',
  '..kkkkkkkkkkkkkkkkkkk..',
];
const TIARA = [
  '........kkk........',
  '.......kwwwk.......',
  '.kkk...kwwwk...kkk.',
  'kwwwk...kkk...kwwwk',
  'kwwwk..kyyyk..kwwwk',
  '.kkk..kyyyyyk..kkk.',
  '.kyykkyyyyyyykkyyk.',
  '.kyyyyyyrrryyyyyyk.',
  '..kyyyyyrrryyyyyk..',
  '..kooooooooooooook..',
  '...kkkkkkkkkkkkk...',
];
const MITRE = [
  '.........k.........',
  '........kyk........',
  '........kyk........',
  '.......kyyyk.......',
  '......kwyyygk......',
  '......kwyyygk......',
  '.....kwwyyyggk.....',
  '....kwwwyyywggk....',
  '....kwwwyyywggk....',
  '...kwwwwyyywwggk...',
  '...kwyyyyyyyyygk...',
  '..kwyyyyyyyyyyygk..',
  '..kwwwwwyyywwwggk..',
  '..kwwwwwyyywwwggk..',
  '.kwwwwwwyyywwwwggk.',
  '.kwwwwwwyyywwwwggk.',
  '.kyyyyyyyyyyyyyyyk.',
  '.kyyyyyyyyyyyyyyyk.',
  '.koooooooooooooook.',
  '.kkkkkkkkkkkkkkkkk.',
];
interface Made { /** Of `virtual:heroes`. */ who: string; /** Both eyes: x, y, width, height. They glow at night. */ eyes: number[][]; /** What is taken off its picture first: x, y, width, height. */ off?: number[][]; /** Something on its head: the picture, and where its middle and its lower edge are. */ hat?: [string[], number, number]; /** Stands in a tower up to here. */ tower?: number; /** How much is between its feet and the ground. */ up?: number; /** How many steps lead up to it: the higher in rank, the more. */ steps?: number }
const MADE: Record<number, Made> = {
  [PAWN]: { who: 'duck', eyes: [[21, 32, 7, 6], [33, 32, 7, 6]], off: [[33, 0, 25, 27]] },
  [ROOK]: { who: 'rhino', eyes: [[18, 33, 6, 5], [35, 33, 6, 5]], tower: 25, up: 6 },
  [KNIGHT]: { who: 'horse', eyes: [[20, 26, 6, 5], [34, 26, 6, 5]] },
  [BISHOP]: { who: 'elephant', eyes: [[19, 33, 7, 5], [32, 33, 7, 5]], hat: [MITRE, 27, 28] },
  [QUEEN]: { who: 'squirrel', eyes: [[20, 36, 6, 5], [32, 36, 6, 5]], off: [[21, 19, 16, 9]], hat: [TIARA, 29, 31], steps: 1 },
  [KING]: { who: 'lion', eyes: [[20, 38, 7, 4], [31, 38, 7, 4]], off: [[22, 0, 18, 24]], hat: [CROWN, 29, 29], steps: 2 },
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** From dark to light in dark mode. */
const NIGHT = ['#0c081c', '#241b4d', '#3b2f7a', '#5546a3', '#9a8ce6'].map(rgb), GLOW = rgb('#ffd94a');
/** An animal's colours at night: how light each was says what it turns into, with a little of its own left. */
function night(px: Uint8ClampedArray, eyes: number[][]): void {
  for (let i = 0; i < px.length; i += 4) {
    if (!px[i + 3]) continue;
    const [r, g, b] = [px[i], px[i + 1], px[i + 2]], l = ((r * 0.3 + g * 0.59 + b * 0.11) / 255) * (NIGHT.length - 1), n = Math.min(NIGHT.length - 2, Math.floor(l));
    const x = (i / 4) % 58, y = Math.floor(i / 4 / 58), eye = l > 0.7 && eyes.some(([ex, ey, w, h]) => x >= ex && x < ex + w && y >= ey && y < ey + h);
    for (let c = 0; c < 3; c++) px[i + c] = eye ? GLOW[c] : (NIGHT[n][c] + (NIGHT[n + 1][c] - NIGHT[n][c]) * (l - n)) * 0.88 + px[i + c] * 0.12;
  }
}
const canvas = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })!]; };
function rows(g: CanvasRenderingContext2D, map: string[], x: number, y: number): void {
  map.forEach((row, j) => [...row].forEach((c, i) => { if (COLORS[c]) { g.fillStyle = COLORS[c]; g.fillRect(x + i, y + j, 1, 1); } }));
}
/** The slab under every piece, in the colour of its side, or the whole tower. */
function stand(g: CanvasRenderingContext2D, white: boolean, tower: number, steps: number): void {
  const [top, side, trim] = white ? ['#fffaf0', '#e6d3ae', '#e0483e'] : ['#5a4da0', '#2f2660', '#ffc93c'], m = SIDE / 2;
  const box = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  if (tower) {
    const y = FLOOR - tower;
    box(m - 21, y, 42, tower, INK); box(m - 19, y + 2, 38, tower - 2, side);
    for (const x of [-21, -6, 9]) { box(m + x, y - 6, 12, 8, INK); box(m + x + 2, y - 4, 8, 8, top); }
    box(m - 19, y + 2, 38, 5, top);
    box(m - 19, y + 7, 38, 2, INK);
    for (const [x, d] of [[-14, 12], [5, 12], [-5, 17]]) box(m + x, y + d, 7, 2, white ? '#c8b083' : '#4a3f86');
  }
  for (let i = steps; i > 0; i--) { const w = 40 - i * 5, y = FLOOR - 7 - i * 4; box(m - w / 2, y, w, 7, INK); box(m - w / 2 + 2, y + 2, w - 4, 3, i % 2 ? side : trim); box(m - w / 2 + 2, y + 2, w - 4, 1, top); }
  box(m - 21, FLOOR - 7, 42, 9, INK); box(m - 23, FLOOR - 5, 46, 7, INK);
  box(m - 19, FLOOR - 5, 38, 2, top); box(m - 21, FLOOR - 3, 42, 3, trim); box(m - 21, FLOOR, 42, 1, side);
}
const pictures = new Map<number, HTMLCanvasElement>();
function make(made: Made, white: boolean, face: HTMLImageElement): HTMLCanvasElement {
  const { eyes, off = [], hat, tower = 0, steps = 0, up = steps * 4 } = made, [a, ag] = canvas(58, 68);
  ag.drawImage(face, 0, 0);
  for (const [x, y, w, h] of off) ag.clearRect(x, y, w, h);
  if (!white) { const d = ag.getImageData(0, 0, 58, 68); night(d.data, eyes); ag.putImageData(d, 0, 0); }
  const [c, g] = canvas(SIDE, SIDE + 8);
  // The pixels of an animal stand on row 65 of its picture.
  const x = (SIDE - 58) / 2, y = FLOOR - 5 - 65 - up + 8;
  g.save(); g.translate(0, 8); if (!tower) stand(g, white, 0, steps); g.restore();
  g.drawImage(a, x, y);
  if (hat) rows(g, hat[0], x + hat[1] - Math.floor(hat[0][0].length / 2), y + hat[2] - hat[0].length);
  if (tower) { g.save(); g.translate(0, 8); stand(g, white, tower, 0); g.restore(); }
  // A rim around all of it, so that it stands out on both squares. Four times as large, so that it is sharp at any size.
  const k = 4, [o, og] = canvas((SIDE + 6) * k, (SIDE + 14) * k), [m, mg] = canvas(c.width, c.height);
  mg.drawImage(c, 0, 0); mg.globalCompositeOperation = 'source-in'; mg.fillStyle = white ? '#ffffff' : '#a99cf0'; mg.fillRect(0, 0, m.width, m.height);
  og.imageSmoothingEnabled = false;
  for (let i = 0; i < 12; i++) { const r = white ? 1.6 : 1.1, t = (i / 12) * Math.PI * 2; og.drawImage(m, (3 + Math.cos(t) * r) * k, (3 + Math.sin(t) * r) * k, m.width * k, m.height * k); }
  og.drawImage(c, 3 * k, 3 * k, c.width * k, c.height * k);
  return o;
}
const pieces = [PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING];
/** Who stands in where the usual animal is the king already. */
const SPARE: Record<number, string> = { [PAWN]: 'hamster', [KNIGHT]: 'llama', [BISHOP]: 'owl', [ROOK]: 'gorilla', [QUEEN]: 'peacock' };
const faces = new Map<string, HTMLImageElement>();
/** Waits until all animals are put together. */
export const animals = Promise.all([...pieces.map((p) => MADE[p].who), ...Object.values(SPARE)].map((who) => new Promise<void>((done) => {
  const i = new Image();
  i.onload = () => { faces.set(who, i); done(); };
  i.onerror = () => done();
  i.src = FACES[who][0];
}))).then(() => { for (const p of pieces) for (const s of [1, -1]) put(p, s > 0, MADE[p].who); });
/** Where the middle of a head and its upper edge are: the first row that is wide enough around the middle. */
function head(face: HTMLImageElement): [number, number] {
  const [, g] = canvas(58, 68);
  g.drawImage(face, 0, 0);
  const px = g.getImageData(0, 0, 58, 68).data, full = (x: number, y: number) => px[(y * 58 + x) * 4 + 3] > 0;
  const span = (y: number): [number, number] => { let l = 29, r = 29; while (l > 0 && full(l, y)) l--; while (r < 57 && full(r, y)) r++; return [l, r]; };
  let top = 12;
  while (top < 40 && span(top)[1] - span(top)[0] < 16) top++;
  const [l, r] = span(Math.min(60, top + 9));
  return [Math.max(26, Math.min(32, Math.round((l + r) / 2))), top];
}
/** Puts one piece of one side together from any animal. */
function put(piece: number, white: boolean, who: string, face = faces.get(who)): void {
  if (!face) return;
  const usual = MADE[piece];
  let made = usual;
  if (who !== usual.who) {
    const [mid, top] = head(face);
    made = { ...usual, who, eyes: [], off: [], hat: usual.hat && [usual.hat[0], mid, Math.max(usual.hat[0].length + 9, top + 5)] };
  }
  pictures.set(white ? piece : -piece, make(made, white, face));
}
/** The king of a side is the animal that plays it, and no other piece of that side is the same animal. */
export function crown(who: string, white: boolean, face: HTMLImageElement): void {
  put(KING, white, who, face);
  for (const p of pieces) if (p !== KING) put(p, white, MADE[p].who === who ? SPARE[p] : MADE[p].who);
}
/** One animal with the middle of its cell at 0, 0. */
export function animal(g: CanvasRenderingContext2D, code: number, u: number): void {
  const c = pictures.get(code);
  if (!c) return;
  const s = (u * 1.02) / (SIDE + 2) / 4;
  g.imageSmoothingQuality = 'high';
  g.drawImage(c, (-c.width / 2) * s, u * 0.5 - c.height * s, c.width * s, c.height * s);
}
