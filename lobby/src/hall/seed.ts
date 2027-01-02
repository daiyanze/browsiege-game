// A whole hall as a short line of letters, which one can send to somebody else. It has everything that stands there and not only
// what differs from the hall of the house, so an old one still gives the same hall when that one has changed since.
// It comes from others, so nothing in it is believed: there are only numbers in it, and each is looked at before it is used.
// Nothing in here draws or touches the page.
import { ATRIUM, BASE, D, DECOR, DECOR_SIZES, LOOK, LOOKS, MIDZ, PILLARS, PLACES, RULES, VACANT, W, type DecorKind, type Layout } from './plan';

/**
 * What has which number. Seeds are out there for good, so a number never changes what it stands for: whatever is new goes to
 * the end. `bun lobby/seed.test.mjs` has old seeds that must still be read.
 */
const OF = ['free', 'sofa', 'sofa2', 'bar', 'gifts', 'mirror', 'bank', 'scores', 'wheel', 'slots',
  'partners', 'admin', 'hearts', 'maximize', 'xiangqi', 'gomoku', 'poker', 'blackjack', 'patience', 'mahjong', 'chess',
  'patch', 'pinball', 'pairs', 'cache', 'slide', 'bubbles', 'legion', 'pool', 'hoops', 'football',
  'escape', 'tide', 'combo', 'closeall', 'run', 'siege', 'history', 'fighter', 'brawl', 'climb', 'unpack', 'busyline', 'plug', 'blockade'];
const KIND: DecorKind[] = ['palm', 'ball', 'cactus', 'fern', 'flowers', 'hedge', 'tree', 'bench', 'lamp', 'ropes', 'stand', 'tank', 'statue', 'divider', 'rug'];
const HEAD = 'BH1-', VERSION = 1, LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-+';
/** The most that a hall can have: decor and pillars together, and places. The house is never longer than `HOUSE`. */
export const MOST = { decor: 300, places: 90, house: 160 };
/** Why a text is no hall: there is none in it, a part is missing or wrong, it comes from a newer game, something is where nothing can be, or there is too much. */
export type No = 'none' | 'broken' | 'newer' | 'range' | 'many';
export interface Got { layout: Layout; /** Games that there were not yet when it was made, now in an empty bay or where they usually are. */ added: string[]; /** How much of it this version does not know and leaves out. */ lost: number }

/** Everything that can be told from the numbers alone. */
const sum = (b: number[]): number => { let h = 0x811c9dc5; for (const v of b) h = Math.imul(h ^ v, 0x01000193); return (h ^ (h >>> 15)) >>> 0; };

/** The hall that plan.ts has now. */
export function seedOf(): string {
  const out: number[] = []; let n = 0;
  const put = (v: number, bits: number): void => { for (let i = bits - 1; i >= 0; i--) { if (n % 8 === 0) out.push(0); out[n >> 3] |= (Math.floor(v / 2 ** i) & 1) << (7 - (n % 8)); n++; } };
  const at = (...all: number[]): void => { for (const v of all) put(Math.max(0, Math.min(2047, Math.round(v * 10))), 11); };
  put(VERSION, 8); at(W, D, D - MIDZ, ATRIUM.x, ATRIUM.z); put(LOOK.carpet, 4); put(LOOK.light, 4);
  const places = [...PLACES, ...VACANT].filter((p) => OF.includes(p.of));
  put(places.length, 7); for (const p of places) { put(OF.indexOf(p.of), 7); at(p.x, p.z); put(p.turn, 2); }
  put(DECOR.length, 9); for (const p of DECOR) { put(KIND.indexOf(p.kind), 6); at(p.x, p.z); put(p.turn, 2); put(Math.round(p.k * 10), 5); }
  put(PILLARS.length, 9); for (const p of PILLARS) at(p.x, p.z);
  // To whole bytes, and then what tells whether a letter is missing.
  n = out.length * 8; const check = sum(out); put(check, 32);
  let text = ''; for (let i = 0; i < out.length * 8; i += 6) { let v = 0; for (let j = 0; j < 6; j++) v = v * 2 + (i + j < out.length * 8 ? (out[(i + j) >> 3] >> (7 - ((i + j) % 8))) & 1 : 0); text += LETTERS[v]; }
  return HEAD + text;
}

/** The hall in a text, in which there may be other words too, or why there is none. */
export function readSeed(text: string): Got | No {
  // A letter or a page may have broken the line.
  const tight = text.slice(0, 200000).replace(/\s+/g, ''), from = tight.indexOf(HEAD); if (from < 0) return /BH[2-9]-/.test(tight) ? 'newer' : 'none';
  const bits: number[] = []; for (const c of tight.slice(from + HEAD.length, from + 12000)) { const v = LETTERS.indexOf(c); if (v < 0) break; for (let i = 5; i >= 0; i--) bits.push((v >> i) & 1); }
  let n = 0, short = false;
  const get = (many: number): number => { if (n + many > bits.length) { short = true; return 0; } let v = 0; for (let i = 0; i < many; i++) v = v * 2 + bits[n++]; return v; };
  const at = (): number => get(11) / 10;
  const version = get(8); if (short) return 'broken'; if (version > VERSION) return 'newer';
  const w = at(), d = at(), near = at(), fountain = [at(), at()], carpet = get(4), light = get(4), list = (many: number, one: () => number[]): number[][] => Array.from({ length: many }, () => (short ? [] : one()));
  const places = list(get(7), () => [get(7), at(), at(), get(2)]), decor = list(get(9), () => [get(6), at(), at(), get(2), get(5) / 10]), pillars = list(get(9), () => [at(), at()]);
  n = Math.ceil(n / 8) * 8; const bytes: number[] = []; for (let i = 0; i < n; i += 8) { let v = 0; for (let j = 0; j < 8; j++) v = v * 2 + bits[i + j]; bytes.push(v); }
  const check = get(32); if (short || check !== sum(bytes)) return 'broken';

  if (decor.length + pillars.length > MOST.decor || places.length > MOST.places) return 'many';
  const inside = ([x, z]: number[]): boolean => x >= 0 && x <= w && z >= 0 && z <= d;
  if (w < BASE.w || w > MOST.house || d > MOST.house || near < BASE.near || d - near < BASE.d - BASE.near || carpet >= LOOKS.carpet || light >= LOOKS.light) return 'range';
  if (![fountain, ...pillars, ...places.map((p) => p.slice(1)), ...decor.map((p) => p.slice(1))].every(inside) || decor.some((p) => p[4] < 0.5 || p[4] > 2.5)) return 'range';

  // By name again. What a place is called decides which one moves there; further ones of the same kind are more of them.
  const layout: Layout = { house: { w, d, near }, move: { fountain }, gone: [], more: [], decor: [], pillars, carpet, light }, wait = new Map<string, string[]>(), added: string[] = []; let lost = 0;
  for (const p of RULES) wait.set(p.of, [...(wait.get(p.of) ?? []), p.id]);
  const open: [x: number, z: number, turn: number][] = [];
  for (const [of, x, z, turn] of places) {
    const name = OF[of], id = wait.get(name)?.shift();
    // The bay of a game that is not here is an empty one.
    if (name === 'free' || !RULES.some((p) => p.of === name)) { if (name !== 'free') lost++; if (id) wait.get(name)!.unshift(id); open.push([x, z, turn]); } else if (id) layout.move![id] = [x, z, turn]; else layout.more!.push([name, x, z, turn]);
  }
  for (const [name, ids] of wait) for (const id of ids) {
    if (name === 'free') continue;
    // A sofa is there or not. The second of something is not missed either.
    if (name.startsWith('sofa') || id !== name) { layout.gone!.push(id); continue; }
    added.push(name); const bay = open.shift(); if (bay) layout.move![id] = bay;
  }
  const bays = [...(wait.get('free') ?? [])];
  for (const [x, z, turn] of open) { const id = bays.shift(); if (id) layout.move![id] = [x, z, turn]; else layout.more!.push(['free', x, z, turn]); }
  layout.gone!.push(...bays);
  for (const [kind, x, z, turn, k] of decor) if (KIND[kind] && KIND[kind] in DECOR_SIZES) layout.decor!.push([KIND[kind], x, z, turn, k]); else lost++;
  return { layout, added, lost };
}

/** A layout as the first version of the editor wrote it, out of whatever text it is in. Null if there is none, or something in it is no number. */
export function readLayout(text: string): Layout | null {
  try {
    const l = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as Layout, h = l.house;
    const nums = (a: unknown, least: number): boolean => Array.isArray(a) && a.length >= least && a.every((n) => Number.isFinite(n) && Math.abs(n) <= MOST.house), named = (a: unknown, least: number): boolean => Array.isArray(a) && typeof a[0] === 'string' && nums(a.slice(1), least);
    const good = [...Object.values(l.move ?? {}), ...(l.plants ?? []), ...(l.pillars ?? [])].every((a) => nums(a, 2)) && (l.more ?? []).every((a) => named(a, 3)) && (l.decor ?? []).every((a) => named(a, 4)) && (l.gone ?? []).every((a) => typeof a === 'string');
    if (!good || (h && !(h.w >= BASE.w && h.w <= MOST.house && h.d <= MOST.house && h.near >= BASE.near && h.d - h.near >= BASE.d - BASE.near))) return null;
    if ((l.decor?.length ?? 0) + (l.plants?.length ?? 0) + (l.pillars?.length ?? 0) > MOST.decor || (l.more?.length ?? 0) > MOST.places - RULES.length) return null;
    const some = Object.fromEntries((['house', 'move', 'gone', 'more', 'plants', 'decor', 'pillars'] as const).filter((k) => l[k]).map((k) => [k, l[k]]));
    return Object.keys(some).length ? some : null;
  } catch { return null; }
}
