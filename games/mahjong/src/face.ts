// What a tile looks like: every face is drawn once, and each tile on the page shows it. Small ones have a large number and a plain sign instead.
import FACES from 'virtual:faces';
import type { HeroId } from '../../../shared/content/cast';
import { kindOf, rankOf, suitOf, BAMBOO, CHARS, DOTS, FLOWER, HONOR, type Kind, type Tile } from './tiles';

const BLUE = '#1f3fb5', GREEN = '#0d7d55', RED = '#d81e46', INK = '#141b4d';
const FONT = 'font-family="Songti SC,Noto Serif CJK SC,Noto Serif SC,SimSun,STSong,serif" font-weight="900" text-anchor="middle"', PLAIN = 'font-family="system-ui,sans-serif" font-weight="900" text-anchor="middle"';
/** The bamboo bird, and who is on the flowers: four that come with the seasons and four that live among plants. */
const BIRD: HeroId = 'rooster', FLOWERS: HeroId[] = ['squirrel', 'frog', 'fox', 'penguin', 'panda', 'armadillo', 'sloth', 'goat'];
const picture = (h: HeroId, y: number, w: number) => `<image href="${(FACES[h] ?? FACES.badger)[0]}" x="${30 - w / 2}" y="${y}" width="${w}" height="${w * 1.16}" style="image-rendering:pixelated"/>`;
/** Where the signs of one to nine stand. */
const SPOTS: [number, number][][] = [
  [[30, 43]], [[30, 25], [30, 60]], [[15, 22], [30, 43], [45, 64]], [[18, 26], [42, 26], [18, 60], [42, 60]], [[16, 23], [44, 23], [30, 43], [16, 63], [44, 63]],
  [[19, 21], [41, 21], [19, 43], [41, 43], [19, 65], [41, 65]], [[14, 15], [30, 22], [46, 29], [19, 47], [41, 47], [19, 67], [41, 67]],
  [[19, 15], [41, 15], [19, 34], [41, 34], [19, 53], [41, 53], [19, 71], [41, 71]], [[13, 20], [30, 20], [47, 20], [13, 43], [30, 43], [47, 43], [13, 66], [30, 66], [47, 66]],
];
const TINT = [[RED], [GREEN, BLUE], [BLUE, RED, GREEN], [BLUE, GREEN, GREEN, BLUE], [BLUE, GREEN, RED, GREEN, BLUE], [GREEN, GREEN, RED, RED, RED, RED], [GREEN, GREEN, GREEN, RED, RED, RED, RED], [BLUE], [GREEN, GREEN, GREEN, RED, RED, RED, BLUE, BLUE, BLUE]];
const dot = (x: number, y: number, r: number, c: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="none" stroke="#fffaf0" stroke-width="${r * 0.2}"/><circle cx="${x}" cy="${y}" r="${r * 0.2}" fill="#fffaf0"/>`;
const stick = (x: number, y: number, h: number, c: string, w = 7) => `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${w * 0.45}" fill="${c}"/><path d="M${x - w * 0.62} ${y}h${w * 1.24}" stroke="${c}" stroke-width="3" stroke-linecap="round"/><path d="M${x} ${y - h * 0.36}v${h * 0.2}M${x} ${y + h * 0.16}v${h * 0.2}" stroke="#fffaf0" stroke-width="1.4" stroke-linecap="round"/>`;
const NUMBERS = '一二三四五六七八九', HONORS = '東南西北中發';
const LETTERS: Record<string, string> = { en: 'ESWNCFP', fr: 'ESONCFP', de: 'OSWNCFP', pt: 'LSONCFP' };

function sign(k: Kind, lang: string, small: boolean): string {
  const s = suitOf(k), r = rankOf(k), letter = LETTERS[lang]?.[k - 27];
  if (s === FLOWER) { const n = k - 34, c = n < 4 ? RED : GREEN; return `${picture(FLOWERS[n], small ? 24 : 20, 46)}<text x="${small ? 30 : 12}" y="${small ? 25 : 20}" font-size="${small ? 28 : 19}" fill="${c}" ${PLAIN}>${(n % 4) + 1}</text>`; }
  if (s === HONOR) {
    const c = k === 31 ? RED : k === 32 ? GREEN : k === 33 ? BLUE : INK, at = letter ? 58 : 57;
    const main = k === 33 ? `<rect x="13" y="${letter ? 24 : 15}" width="34" height="${letter ? 44 : 50}" rx="4" fill="none" stroke="${c}" stroke-width="5"/>` : `<text x="30" y="${at + 3}" font-size="${letter ? 42 : 48}" fill="${c}" ${FONT}>${HONORS[k - 27]}</text>`;
    return main + (letter ? `<text x="12" y="19" font-size="${small ? 21 : 17}" fill="${c}" ${PLAIN}>${letter}</text>` : '');
  }
  if (small) {
    const c = s === CHARS ? RED : s === DOTS ? BLUE : GREEN, n = `<text x="30" y="42" font-size="47" fill="${c}" ${PLAIN}>${r + 1}</text>`;
    return n + (s === CHARS ? `<text x="30" y="73" font-size="29" fill="${c}" ${FONT}>萬</text>` : s === DOTS ? dot(30, 62, 12, c) : [18, 30, 42].map((x) => stick(x, 62, 25, c, 7)).join(''));
  }
  const n = `<text x="8.500" y="16" font-size="15" fill="${s === CHARS ? RED : s === DOTS ? BLUE : GREEN}" ${PLAIN}>${r + 1}</text>`;
  if (s === CHARS) return `${n}<text x="32" y="39" font-size="32" fill="${INK}" ${FONT}>${NUMBERS[r]}</text><text x="31" y="73" font-size="34" fill="${RED}" ${FONT}>萬</text>`;
  if (s === BAMBOO && !r) return n + picture(BIRD, 18, 50);
  // The number has a corner of its own, so the signs move a little to the right and down.
  const spots = SPOTS[r], tint = TINT[r], tight = r > 5, k2 = r ? (tight ? 0.86 : 0.9) : 1;
  return `${n}<g transform="translate(${r ? (tight ? 7 : 5) : 0} ${r ? (tight ? 9 : 6) : 0}) scale(${k2})">${spots.map(([x, y], i) => { const c = tint[i % tint.length]; return s === DOTS ? dot(x, y, r ? (r < 2 ? 14 : r < 5 ? 11 : r === 7 ? 8.6 : r === 6 ? 8.8 : 9.2) : 21, c) : stick(x, y, r < 2 ? 30 : r < 5 ? 25 : r === 7 || r === 6 ? 16 : 19, s === BAMBOO && c === BLUE && r !== 8 ? GREEN : c, 8); }).join('')}</g>`;
}
/** Draws all faces, with the letters of this language. Tiles that are there already change with it. */
export function drawFaces(lang: string): void {
  let all = document.getElementById('faces');
  if (!all) { all = document.createElement('div'); all.id = 'faces'; all.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'; all.setAttribute('aria-hidden', 'true'); document.body.append(all); }
  all.innerHTML = `<svg width="0" height="0">${Array.from({ length: 42 }, (_, k) => `<symbol id="f${k}" viewBox="0 0 60 80">${sign(k, lang, false)}</symbol><symbol id="m${k}" viewBox="0 0 60 80">${sign(k, lang, true)}</symbol>`).join('')}</svg>`;
}
const images = new Map<string, HTMLImageElement>();
/** A face as a picture, for a canvas. Null until it has come, then `come` is called. */
export function faceOf(k: Kind, lang: string, small: boolean, come: () => void): HTMLImageElement | null {
  const key = `${k} ${lang} ${+small}`, known = images.get(key);
  if (known) return known.complete && known.naturalWidth ? known : null;
  const i = new Image();
  i.onload = come;
  i.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="180" height="240" viewBox="0 0 60 80">${sign(k, lang, small)}</svg>`)}`;
  images.set(key, i);
  return null;
}
/** A tile, face down when it is -1. */
export function tile(c: Tile, name: string, button = false): HTMLElement {
  const e = document.createElement(button ? 'button' : 'span'), k = kindOf(c);
  e.className = `card mj${k < 0 ? ' back' : ''}`;
  if (k >= 0) { e.innerHTML = `<svg class="full"><use href="#f${k}"/></svg><svg class="mini"><use href="#m${k}"/></svg>`; e.setAttribute('aria-label', name); if (!button) e.setAttribute('role', 'img'); }
  return e;
}
