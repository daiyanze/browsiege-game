// The first level, the plain of keys: what stands where. Nothing in here moves by itself.
import type { Platform } from '../engine';
import type { FoeId, GunId } from './data';

export const KEY = 210;
/** Ground level. */
const G = 690;
const LETTERS = 'QWERTYUIOPASDFGHJKLZXCVBNM';

export type Look = 'key' | 'ruler' | 'note' | 'cable' | 'space';
export interface Piece extends Platform { look: Look; text?: string; tint?: number }

/** What a box, a cup or a folder gives. */
export type Gift = GunId | 'bombs' | 'heart' | 'folder' | '';
export interface Prop { kind: 'cup' | 'box' | 'folder'; x: number; y?: number; gift: Gift; who?: string }
/** A foe waits at `x` until the view gets there. `y` is its height above the ground there, for those that fly or stand high. */
export interface Post { foe: FoeId; x: number; y?: number }
/** From -1 the left and from 1 the right edge of the view; the number after it is a wait in seconds. */
export type Wave = [FoeId, -1 | 1, number][];
/** The view stops with its right end at `stop` until all of it is beaten. */
export interface Fight { stop: number; waves: Wave[] }

const pieces: Piece[] = [];
let keys = 0;
/** A row of keys from `x`, one for each height above the ground. `~` before it makes the key sink. */
function row(x: number, tops: (number | [number, 'sinks'])[]): number {
  for (const t of tops) {
    const up = typeof t === 'number' ? t : t[0];
    const sinks = typeof t !== 'number';
    pieces.push({ look: 'key', text: LETTERS[keys++ % LETTERS.length], tint: sinks ? 1 : 0, x, y: G - up, w: KEY, h: 900, ...(sinks ? { sink: { by: 70, speed: 70, back: 60 } } : {}) });
    x += KEY;
  }
  return x;
}

// ---- 1: getting started -----------------------------------------------------------------------------------
let x = row(0, [0, 0, 0, 50, 0, 0, 80, 80, 0, [70, 'sinks'], 0, 0]); // to 2520
// ---- 2: the fork, a ruler above and keys below ---------------------------------------------------------------
const fork = x;
x = row(x, [70, 130, 0, 0, 60, 60, 0, 0, 110, 0, 0, 50]); // to 5040
pieces.push(
  { look: 'note', tint: 0, x: fork + 250, y: G - 270, w: 130 },
  { look: 'ruler', x: fork + 420, y: G - 400, w: 640 },
  { look: 'note', tint: 1, x: fork + 1110, y: G - 420, w: 110, path: { dx: 0, dy: 90, secs: 3.4 } },
  { look: 'ruler', x: fork + 1270, y: G - 390, w: 720 },
  { look: 'note', tint: 2, x: fork + 2050, y: G - 260, w: 130 },
);
// ---- 3: the mouse ------------------------------------------------------------------------------------------------
const drive = x;
x = row(x, [0, 0, 0, 45, 45, 0, 0, 70, 70, 0, 0, 0, 60, 60, 0]); // to 8190
// ---- 4: the broken bridge -------------------------------------------------------------------------------------------
const gap = x;
pieces.push(
  { look: 'note', tint: 1, x: gap + 130, y: G - 20, w: 150 },
  { look: 'cable', x: gap + 370, y: G - 60, w: 170, path: { dx: 210, dy: 0, secs: 4.4 } },
);
const mid = row(gap + 810, [40, [90, 'sinks']]); // to gap + 1230
pieces.push(
  { look: 'note', tint: 2, x: mid + 110, y: G - 110, w: 130, sink: { by: 500, speed: 105, back: 180 } },
  { look: 'note', tint: 0, x: mid + 330, y: G - 120, w: 130, sink: { by: 500, speed: 105, back: 180 } },
  { look: 'cable', x: mid + 560, y: G - 40, w: 170, path: { dx: 0, dy: -110, secs: 3.6 } },
);
const far = mid + 860;
x = row(far, [0, 60, 0]);
// ---- 5: the printer -------------------------------------------------------------------------------------------------------
const last = x;
x = row(last, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

export const LEVEL = {
  ground: G,
  pieces,
  /** The end of the world. */
  width: x,
  /** Below this one has fallen off. */
  pit: G + 330,
  fork: { x: fork + 200 },
  car: { x: drive + 260 },
  boss: { from: last + 330, stop: last + 1880 },
  props: [
    { kind: 'cup', x: 1160, gift: 'bombs' },
    { kind: 'folder', x: 1500, gift: 'rapid', who: 'panda' },
    { kind: 'box', x: 2210, gift: 'heart' },
    { kind: 'folder', x: fork + 900, y: 400, gift: 'spread', who: 'frog' },
    { kind: 'folder', x: fork + 1850, y: 390, gift: 'beam', who: 'rabbit' },
    { kind: 'cup', x: fork + 760, gift: 'bombs' },
    { kind: 'box', x: fork + 1360, gift: 'rocket' },
    { kind: 'cup', x: fork + 1980, gift: 'heart' },
    { kind: 'box', x: fork + 2230, gift: 'rapid' },
    { kind: 'cup', x: drive + 1500, gift: 'bombs' },
    { kind: 'cup', x: drive + 2700, gift: 'heart' },
    { kind: 'box', x: drive + 2960, gift: 'rapid' },
    { kind: 'cup', x: mid - 330, gift: 'bombs' },
    { kind: 'box', x: mid - 90, gift: 'folder', who: 'owl' },
    { kind: 'cup', x: far + 330, gift: 'heart' },
    { kind: 'box', x: far + 520, gift: 'rocket' },
    { kind: 'cup', x: last + 150, gift: 'bombs' },
  ] as Prop[],
  posts: [
    { foe: 'popup', x: 1000 }, { foe: 'popup', x: 1330 }, { foe: 'popup', x: 1720 }, { foe: 'popup', x: 1840 }, { foe: 'timer', x: 2050 }, { foe: 'popup', x: 2300 },
    // The upper way.
    { foe: 'popup', x: fork + 760, y: 400 }, { foe: 'bell', x: fork + 1130, y: 560 }, { foe: 'popup', x: fork + 1500, y: 390 }, { foe: 'popup', x: fork + 1720, y: 390 },
    // The lower way.
    { foe: 'popup', x: fork + 560 }, { foe: 'wall', x: fork + 900 }, { foe: 'popup', x: fork + 1090 }, { foe: 'popup', x: fork + 1240 }, { foe: 'timer', x: fork + 1420 }, { foe: 'popup', x: fork + 1560 }, { foe: 'wall', x: fork + 1800 }, { foe: 'popup', x: fork + 1900 }, { foe: 'timer', x: fork + 2150 }, { foe: 'popup', x: fork + 2360 },
    // On wheels.
    { foe: 'popup', x: drive + 900 }, { foe: 'popup', x: drive + 1000 }, { foe: 'timer', x: drive + 1180 }, { foe: 'popup', x: drive + 1300 },
    { foe: 'popup', x: drive + 2000 }, { foe: 'wall', x: drive + 2100 }, { foe: 'bell', x: drive + 2150, y: 420 }, { foe: 'popup', x: drive + 2250 }, { foe: 'popup', x: drive + 2380 },
    // Over the gap.
    { foe: 'bell', x: gap + 500, y: 330 }, { foe: 'popup', x: mid - 150 }, { foe: 'bell', x: mid + 420, y: 380 }, { foe: 'popup', x: far + 110 }, { foe: 'wall', x: far + 330 }, { foe: 'popup', x: far + 540 },
  ] as Post[],
  fights: [
    { stop: drive + 1900, waves: [
      [['popup', 1, 0], ['popup', 1, 0.5], ['popup', -1, 1.2], ['timer', 1, 1.8]],
      [['wall', 1, 0], ['popup', 1, 0.7], ['bell', -1, 1], ['timer', -1, 1.8], ['popup', 1, 2.2]],
    ] },
    { stop: drive + 3050, waves: [
      [['popup', 1, 0], ['timer', 1, 0.6], ['timer', -1, 1.4], ['bell', 1, 1.8], ['popup', 1, 2]],
      [['wall', 1, 0], ['popup', -1, 0.8], ['bell', 1, 1.6], ['timer', 1, 2.4], ['popup', 1, 2.6]],
    ] },
  ] as Fight[],
  /** Where one comes back after all lives are gone. */
  checks: [120, fork - 160, drive + 60, far + 60, last + 60],
};
