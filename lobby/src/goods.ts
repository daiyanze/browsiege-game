// What there is to win, to buy and to wear in the hall, what it costs, and what a player has of it. Knows neither the page
// nor the hall, so that test/goods can play it a hundred thousand times.
//
// The prize wheel (转盘) turns for tickets only. There is one every day, and one for every few rounds played to their end.
// Tickets are never sold, not even for coins: paying for something that is drawn by lot is what makes a game of chance.
// Whoever wants a certain thing buys just that, for a price that is written on it.
import { earn, spend, toCookies } from '../../shared/content/coins';
import { scores } from '../../shared/content/scores';
import { GOODS, take } from '../../shared/content/kit';
import { keep, kept } from '../../shared/engine';
import { SLOTS, type Outfit, type Slot } from './wear/dress';

export type Tier = 0 | 1 | 2;
/** A win at normal difficulty is about 200 coins a minute, so these are three, eight and twenty minutes. */
export const TIERS = [600, 1500, 4000] as const;
export interface Wear { id: string; slot: Slot; tier: Tier; /** What it costs, where that does not go by its tier. */ price?: number }
const LIST: Record<Slot, [string, Tier][]> = {
  hat: [['party', 0], ['cap', 0], ['beanie', 0], ['cone', 0], ['chef', 0], ['topper', 1], ['propeller', 1], ['popup', 1], ['antenna', 1], ['wizard', 1], ['crown', 2], ['halo', 2]],
  face: [['round', 0], ['shades', 0], ['moustache', 0], ['patch', 0], ['hearts', 1], ['pixel', 1], ['vr', 2]],
  neck: [['scarf', 0], ['bow', 0], ['tie', 0], ['cable', 0], ['garland', 1], ['medal', 2]],
  coat: [['stripes', 0], ['safety', 0], ['jersey', 0], ['aloha', 1], ['code', 1], ['tuxedo', 1], ['space', 2], ['gold', 2]],
  back: [['pack', 0], ['key', 1], ['cape', 1], ['wings', 2], ['jet', 2]],
  // These do a little in the games too, see shared/content/kit.ts, so they are never won by lot.
  charm: [],
  pal: [['cursor', 1], ['folder', 1], ['plane', 1], ['crumb', 1], ['cloud', 2], ['sweeper', 2]],
};
export const WEARS: Wear[] = SLOTS.flatMap((slot) => (slot === 'charm' ? GOODS.filter((g) => g.sort === 'charm').map((g): Wear => ({ id: g.id, slot, tier: 1, price: g.price })) : LIST[slot].map(([id, tier]): Wear => ({ id, slot, tier }))));
export const priceOf = (w: Wear): number => w.price ?? TIERS[w.tier];
export const wearOf = (id: string): Wear | undefined => WEARS.find((w) => w.id === id);

/** What is used up in the hall. `secs`: how long it lasts, 0 for a single moment. The three drinks are only sold at the bar. */
export const TOOLS = [
  { id: 'confetti', price: 20, secs: 0 }, { id: 'rocket', price: 60, secs: 0 }, { id: 'soap', price: 30, secs: 40 }, { id: 'trail', price: 40, secs: 60 },
  { id: 'balloon', price: 50, secs: 60 }, { id: 'board', price: 60, secs: 60 }, { id: 'big', price: 40, secs: 60 }, { id: 'small', price: 40, secs: 60 },
] as const;
export type Tool = (typeof TOOLS)[number]['id'];
export const toolOf = (id: string) => TOOLS.find((t) => t.id === id);
export const LASTING: Tool[] = TOOLS.filter((t) => t.secs).map((t) => t.id);
const SACK = [...TOOLS.map((t) => t.id as string), 'drink1', 'drink2', 'drink3'];

// ---- the wheel -------------------------------------------------------------------------------------------
export type Kind = 'coins' | 'cookies' | 'tool' | 'drink' | 'wear' | 'jackpot';
/** Each field is as wide as its chance, in hundredths of the wheel, so what one sees is what one gets. */
export const FIELDS: { kind: Kind; n: number; share: number; paint: string }[] = [
  { kind: 'coins', n: 100, share: 20, paint: '#3f7fd0' }, { kind: 'tool', n: 2, share: 17, paint: '#e8483f' }, { kind: 'cookies', n: 100, share: 14, paint: '#2f9e77' }, { kind: 'wear', n: 1, share: 14, paint: '#8a5bd0' },
  { kind: 'coins', n: 300, share: 10, paint: '#225a9a' }, { kind: 'drink', n: 1, share: 14, paint: '#e07a2c' }, { kind: 'cookies', n: 300, share: 7, paint: '#1f6f58' }, { kind: 'jackpot', n: 2000, share: 4, paint: '#ffd23f' },
];
/** How likely each tier is when the wheel stops at something to wear, in hundredths. */
export const ODDS = [70, 25, 5] as const;
/** What there is instead once somebody has everything. */
export const INSTEAD = 500;
/** So many tickets for whoever comes for the first time, and so many rounds for one more. */
export const FIRST = 3, ROUNDS = 3;
/** A round shorter than this many seconds does not count. */
export const SHORT = 30;

export interface Stuff { own: string[]; on: Outfit; bag: Record<string, number>; tickets: number; /** The gadget at hand in the hall, if there is any. */ held: string; /** The day of the last daily ticket. */ day: string; /** The last round that was counted, and how many are on the way to the next ticket. */ seen: number; part: number }
const whole = (v: unknown): number => (typeof v === 'number' && Number.isSafeInteger(v) && v > 0 ? v : 0);
/** Always read afresh, like the purse. */
export function stuff(): Stuff {
  const v = kept('hall-goods') as Partial<Record<keyof Stuff, unknown>>, own = (Array.isArray(v.own) ? v.own : []).filter((id, i, all): id is string => !!wearOf(String(id)) && all.indexOf(id) === i), bag: Stuff['bag'] = {};
  for (const id of SACK) { const n = Math.min(99, whole((v.bag as Stuff['bag'] | undefined)?.[id])); if (n) bag[id] = n; }
  const held = bag[String(v.held)] && toolOf(String(v.held)) ? String(v.held) : TOOLS.find((t) => bag[t.id])?.id ?? '';
  return { own, on: outfit(v.on, own), bag, held, tickets: v.day === undefined ? FIRST : whole(v.tickets), day: typeof v.day === 'string' ? v.day : '', seen: whole(v.seen), part: whole(v.part) % ROUNDS };
}
/** Only what there is, each where it belongs. Also for what other people's pages say. */
export function outfit(v: unknown, own?: string[]): Outfit {
  const on: Outfit = {};
  if (v && typeof v === 'object') for (const s of SLOTS) { const w = wearOf(String((v as Outfit)[s])); if (w?.slot === s && (!own || own.includes(w.id))) on[s] = w.id; }
  return on;
}
/** The games look for a charm among what is taken along, and that is the one that is worn. */
const save = (s: Stuff): void => { keep('hall-goods', s); take('charm', s.on.charm); };
const today = (): string => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

/** Hands out the tickets that are due. Says how many of each sort were new. */
export function collect(): { first: boolean; day: number; rounds: number } {
  const s = stuff(), first = !s.day, all = scores().rounds, out = { first, day: 0, rounds: 0 };
  if (first) s.seen = all[all.length - 1]?.t ?? 0;
  else if (s.day !== today()) { s.tickets++; out.day = 1; }
  for (const r of all) if (r.t > s.seen) { s.seen = r.t; if (r.s !== undefined && r.s < SHORT) continue; if (++s.part >= ROUNDS) { s.part = 0; s.tickets++; out.rounds++; } }
  s.day = today();
  save(s);
  return out;
}

/** What was won. `at` is where the wheel stops, from 0 to 1 all the way round. */
export interface Won { field: number; at: number; kind: Kind; n: number; /** Which thing it is, if it is one. */ id?: string; /** There was nothing new left to wear. */ instead?: boolean }
const oneOf = <T>(all: readonly T[], dice: () => number): T => all[Math.min(all.length - 1, Math.floor(dice() * all.length))];
/** Something to wear that one does not have yet. Where a tier has nothing new left, the nearest one steps in. */
function fresh(own: string[], tier: number, dice: () => number): Wear | null {
  for (const t of [tier, tier - 1, tier + 1, tier - 2, tier + 2]) { const all = WEARS.filter((w) => w.tier === t && !w.price && !own.includes(w.id)); if (all.length) return oneOf(all, dice); }
  return null;
}
/** Takes a ticket and turns the wheel. What was won is one's own at once, however long the wheel goes on turning. */
export function turn(dice: () => number = Math.random): Won | null {
  const s = stuff();
  if (!s.tickets) return null;
  s.tickets--;
  const at = Math.min(0.999999, dice());
  let field = 0, sum = FIELDS[0].share;
  while (at * 100 >= sum) sum += FIELDS[++field].share;
  const { kind, n } = FIELDS[field], won: Won = { field, at, kind, n };
  if (kind === 'coins') earn(n);
  if (kind === 'cookies') { earn(n); toCookies(n); }
  if (kind === 'tool') { won.id = oneOf(TOOLS, dice).id; s.bag[won.id] = (s.bag[won.id] ?? 0) + n; s.held = won.id; }
  if (kind === 'drink') { won.id = `drink${1 + Math.floor(dice() * 3)}`; s.bag[won.id] = (s.bag[won.id] ?? 0) + n; }
  if (kind === 'wear' || kind === 'jackpot') {
    const d = dice() * 100, w = fresh(s.own, kind === 'jackpot' ? 2 : d < ODDS[0] ? 0 : d < ODDS[0] + ODDS[1] ? 1 : 2, dice);
    if (kind === 'jackpot') earn(n);
    if (w) { won.id = w.id; s.own.push(w.id); } else { won.instead = true; if (kind === 'wear') { won.n = INSTEAD; earn(INSTEAD); } }
  }
  save(s);
  return won;
}

// ---- buying, wearing, using --------------------------------------------------------------------------------
export function buyWear(id: string): boolean {
  const s = stuff(), w = wearOf(id);
  if (!w || s.own.includes(id) || !spend(priceOf(w))) return false;
  s.own.push(id); s.on[w.slot] = id;
  save(s);
  return true;
}
/** Puts on what one has. Without an `id`, takes off whatever is there. */
export function putOn(slot: Slot, id?: string): void { const s = stuff(); if (id && s.own.includes(id) && wearOf(id)?.slot === slot) s.on[slot] = id; else delete s.on[slot]; save(s); }
export function buyTool(id: string): boolean {
  const s = stuff(), t = toolOf(id);
  if (!t || (s.bag[id] ?? 0) >= 99 || !spend(t.price)) return false;
  s.bag[id] = (s.bag[id] ?? 0) + 1; s.held = id;
  save(s);
  return true;
}
/** Takes another gadget along. */
export function hold(id: string): void { const s = stuff(); if (toolOf(id) && s.bag[id]) { s.held = id; save(s); } }
export function useUp(id: string): boolean {
  const s = stuff();
  if (!s.bag[id]) return false;
  if (!--s.bag[id]) delete s.bag[id];
  save(s);
  return true;
}
