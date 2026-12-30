// The pictures on the reels: small ones of our own in sixteen by sixteen pixels, and four of the animals.
import FACES from 'virtual:faces';
import { image } from '../../../shared/content/image';
import { SIZE, STRIPS, type Sym } from './rules';

const INK = '#1a1530';
type Dot = (x: number, y: number) => string | undefined;
const rows = (r: string[], pal: Record<string, string>): Dot => (x, y) => pal[r[y]?.[x]];
const CHIPS = [[4, 5], [5, 5], [4, 6], [9, 4], [10, 4], [10, 5], [7, 8], [8, 8], [7, 9], [11, 9], [11, 10], [4, 10], [5, 11], [5, 10], [8, 12]];
const DOTS: Partial<Record<Sym, Dot>> = {
  C: (x, y) => { const d = Math.hypot(x - 7.5, y - 7.5); return d > 7.6 ? undefined : d > 6.5 ? INK : CHIPS.some(([a, b]) => a === x && b === y) ? '#6b3a12' : x + y > 18 ? '#c98434' : x + y < 9 ? '#f6c67c' : '#e8a94f'; },
  P: rows(['..kk............', '..kwk...........', '..kwwk..........', '..kwwwk.........', '..kwwwwk........', '..kwwwwwk.......', '..kwwwwwwk......', '..kwwwwwwwk.....', '..kwwwwwwwwk....', '..kwwwwwwwwwk...', '..kwwwwwwkkkkk..', '..kwwkwwwk......', '..kwk.kwwwk.....', '..kk..kwwwk.....', '.......kwwwk....', '.......kkkkk....'], { k: INK, w: '#ffffff' }),
  D: rows(['................', '.kkkkkk.........', 'kyyyyyyk........', 'kyyyyyyykkkkkkk.', 'kyyyyyyyyyyyyyyk', 'kooooooooooooook', 'kllllllllllllllk', 'kbbbbbbbbbbbbbbk', 'kbbbbbbbbbbbbbbk', 'kbbbbbbbbbbbbbbk', 'kbbbbbbbbbbbbbbk', 'kbbbbbbbbbbbbbbk', 'kbbbbbbbbbbbbbbk', 'kddddddddddddddk', '.kkkkkkkkkkkkkk.', '................'], { k: INK, y: '#2f7be8', o: '#1d55b0', l: '#a5d0ff', b: '#5aa5ff', d: '#3c86e4' }),
  R: rows(['.....kkkkk..kk..', '...kkgggggkkgk..', '..kgggggggggggk.', '.kggglllggggggk.', '.kgglkkkkkgggggk', 'kgglk....kggggk.', 'kgggk...kggggk..', 'kggk....kkkkk...', 'kggk.........kk.', 'kgggk.......kggk', '.kggk......kgggk', '.kgggkk...kggggk', '..kggggkkkgggdk.', '...kggggggggdk..', '....kkgggddkk...', '......kkkkk.....'], { k: INK, g: '#19b56b', l: '#8ef0bb', d: '#0e8a4e' }),
};
const HEROES = { W: 'badger', L: 'lion', F: 'fox', G: 'frog' } as Partial<Record<Sym, string>>;
function icon(s: Sym): string {
  const c = document.createElement('canvas'), k = c.getContext('2d')!;
  c.width = c.height = 16;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const p = DOTS[s]!(x, y); if (p) { k.fillStyle = p; k.fillRect(x, y, 1, 1); } }
  return c.toDataURL();
}
/** One picture for each, as an address. */
export const PICTURE = Object.fromEntries([...'WLFGCPDR'].map((s) => [s, HEROES[s as Sym] ? FACES[HEROES[s as Sym]!][0] : icon(s as Sym)])) as Record<Sym, string>;
/** The three reels, each as one long picture. A place on it is 72 by 72, an animal 58 by 68. */
export async function strips(): Promise<string[]> {
  const pics = Object.fromEntries(await Promise.all(Object.entries(PICTURE).map(async ([s, src]) => [s, await image(src)] as const)));
  return STRIPS.map((strip) => {
    const c = document.createElement('canvas'), k = c.getContext('2d')!;
    c.width = 72; c.height = 72 * SIZE;
    k.imageSmoothingEnabled = false;
    [...strip].forEach((s, i) => { const p = pics[s], own = p.width > 16; k.drawImage(p, own ? (72 - p.width) >> 1 : 12, i * 72 + (own ? 72 - p.height - 1 : 12), own ? p.width : 48, own ? p.height : 48); });
    return c.toDataURL();
  });
}
