// The rules of the main line, an arcade of one's own: who comes, what they play and pay, what it costs, and what people say of it.
// Only numbers: no page, no clock and no chance but that of the day, so that a day always goes the same way from where it is.
// Money is counted in parts of a coin here; only what is shown, kept in a bill or paid out is whole.
// The lobby shows it (own.ts), and `bun lobby/tools/own.mjs` has the computer run a shop for a hundred days to see whether the numbers are fair.
import { MADE } from '../hall/made';
import { flat, roomFor, type Layout, type Zone } from '../hall/plan';

/** A day is this many steps, one for each minute. */
export const DAY = 1440;
/** So many steps go by in a second of a fast day, which is then three minutes long. */
export const FAST = DAY / 180;
/** What it costs to begin: a part of it is the first rent, the rest goes into the shop. */
export const FOUND = { price: 300, fund: 200 };
/** The most that the shop pays out in one real day. */
export const DRAW = 100;
/** What is given for something that is sold, for all that was paid for it. */
export const USED = 0.7;

export interface Stage { id: 'nook' | 'front' | 'street' | 'mall' | 'grand'; w: number; d: number; /** The most games. */ games: number; /** For a day. */ rent: number; /** What it takes to move in here. */ cost: number; fame: number; /** How many people a day pass by who might come in. */ passers: number; /** The most guests at once. */ crowd: number; /** How much of what looks nice it takes to fill it. */ nice: number; /** What those who help get for a day. */ staff: number }
export const STAGES: Stage[] = [
  { id: 'nook', w: 25, d: 19, games: 2, rent: 9, cost: 0, fame: 0, passers: 54, crowd: 28, nice: 13.3, staff: 13 },
  { id: 'front', w: 40, d: 27, games: 6, rent: 34, cost: 350, fame: 28, passers: 64, crowd: 28, nice: 30.2, staff: 13 },
  { id: 'street', w: 58, d: 38, games: 14, rent: 90, cost: 1800, fame: 45, passers: 130, crowd: 50, nice: 42, staff: 30 },
  { id: 'mall', w: 78, d: 46, games: 24, rent: 190, cost: 5000, fame: 55, passers: 220, crowd: 80, nice: 54, staff: 50 },
  { id: 'grand', w: 110, d: 60, games: 36, rent: 340, cost: 12000, fame: 65, passers: 330, crowd: 120, nice: 66, staff: 80 },
];
/** What a game costs, by what kind it is. The dearer ones bring in more with every round, and more people want them. */
export const GAME: Record<Zone, { price: number; fee: number; power: number; /** How many of those who come like this kind best. */ loved: number }> = {
  table: { price: 80, fee: 0.7, power: 1.2, loved: 0.2 }, puzzle: { price: 90, fee: 0.75, power: 1.4, loved: 0.2 }, adventure: { price: 110, fee: 0.9, power: 2, loved: 0.22 }, sport: { price: 120, fee: 0.95, power: 2.2, loved: 0.18 }, versus: { price: 120, fee: 0.95, power: 2.2, loved: 0.2 },
};
export const ZONES = Object.keys(GAME) as Zone[];
/** What else there is. `from` is the stage from which on one can have it. `wage` is for a day. */
export const GOODS: Record<string, { price: number; wage?: number; from?: number; seats?: number; charm?: number; /** What a guest pays there at once. */ sells?: number; /** How many of them, and one more from the fourth stage on if it sells something. */ most?: number }> = {
  sofa: { price: 42, seats: 7, charm: 3 }, sofa2: { price: 42, seats: 7, charm: 3 }, snack: { price: 48, wage: 4.5, sells: 0.7, most: 2 }, bar: { price: 150, wage: 17, from: 1, sells: 1.3, seats: 5, charm: 3, most: 1 },
  gifts: { price: 320, wage: 20, from: 2, sells: 1.6, charm: 4, most: 1 }, spring: { price: 260, from: 2, charm: 16, most: 1 },
  palm: { price: 6, charm: 1.6 }, ball: { price: 5, charm: 1.3 }, cactus: { price: 3, charm: 0.8 }, fern: { price: 5, charm: 1.2 }, flowers: { price: 8, charm: 2 }, hedge: { price: 8, charm: 1.8 }, tree: { price: 13, charm: 3 },
  bench: { price: 12, seats: 2, charm: 0.8 }, lamp: { price: 7, charm: 1.7 }, ropes: { price: 6, charm: 1.1 }, stand: { price: 9, charm: 1.9 }, tank: { price: 30, charm: 5.5 }, statue: { price: 36, charm: 6.5 }, divider: { price: 11, charm: 2 }, rug: { price: 10, charm: 2.2 }, pillar: { price: 15, charm: 2 },
};
/** The same for what comes from a mod: the larger, the dearer, and as nice as what else there is for that money. */
export function goodOf(of: string): (typeof GOODS)[string] | undefined { const m = MADE.get(of); if (!m) return GOODS[of]; const [w, d, h] = m.size, price = Math.round(Math.max(5, Math.min(60, 4 + w * d * 0.7 + w * h * 0.9))); return { price, charm: Math.round(price * 1.8) / 10 }; }
/** Whether something in it comes from a mod. */
export const modded = (l: Layout): boolean => !!l.weave || !!l.glow || !!l.decor?.some(([k]) => MADE.has(k) || k.startsWith('made:'));
/** Somebody who helps: what is broken goes again within the hour, and guests are looked after. */
export const CLERK = { from: 1, mood: 4 };
/** A day on which one game is played for a cup: more people come in the evening, twice as many can play it, and they pay more. */
export const MATCH = { cost: 40, from: 3, every: 5, more: 1.5, seats: 6, fee: 1.5, hours: [16, 23] };
/** How many of this one may have. */
export const mostOf = (of: string, stage: number): number => { const g = GOODS[of]; return g?.most ? g.most + (g.sells && stage >= 3 ? 1 : 0) : Infinity; };
const FIX = 5, TWO = 2;

/** What of a shop counts, out of its layout. */
export interface Room { stage: number; games: { id: string; of: string; zone: Zone }[]; seats: number; /** What sells something, by the name of the place. */ sells: { id: string; of: string }[]; charm: number; /** How many people there is room for. */ room: number; clerk: boolean }
const sizeOf = (of: string): number => (of.startsWith('sofa') ? 47 : of === 'bar' ? 67 : of === 'snack' ? 18 : of === 'gifts' ? 64 : of === 'spring' ? 72 : roomFor(of) ? roomFor(of)![0] * roomFor(of)![1] * (flat(of) ? 0 : 1) : of === 'pillar' ? 2 : 47);
/** `zones` says what kind every game is. */
export function roomOf(stage: number, l: Layout, clerk: boolean, zones: Record<string, Zone>): Room {
  const { w, d } = STAGES[stage], r: Room = { stage, games: [], seats: 0, sells: [], charm: 0, room: 0, clerk }; let space = w * d, charm = 0;
  const had: Record<string, number> = {};
  const add = (of: string, id: string, k = 1): void => {
    space -= sizeOf(of) * k * k; if (zones[of]) { r.games.push({ id, of, zone: zones[of] }); return; }
    const g = goodOf(of); if (!g) return; r.seats += g.seats ?? 0; if (g.sells) r.sells.push({ id, of });
    // The fifth of the same plant says less than the first.
    const n = (had[of] = (had[of] ?? 0) + 1); charm += (g.charm ?? 0) / (1 + (n - 1) * 0.25);
  };
  (l.more ?? []).forEach(([of], i) => add(of, `${of}~${i}`)); (l.decor ?? []).forEach(([kind], i) => add(kind, `decor${i}`)); (l.pillars ?? []).forEach((_, i) => add('pillar', `pillar${i}`));
  // A large room needs more of it. It never gets to all of it.
  r.charm = 1 - Math.exp(-charm / STAGES[stage].nice); r.room = Math.max(4, Math.round(space / 15));
  return r;
}
/** What everything in it has cost. */
export function worth(l: Layout, zones: Record<string, Zone>): number {
  const of = (id: string): number => (zones[id] ? GAME[zones[id]].price : goodOf(id)?.price ?? 0);
  return [...(l.more ?? []), ...(l.decor ?? [])].reduce((n, [id]) => n + of(id as string), 0) + (l.pillars?.length ?? 0) * of('pillar');
}

/** Why somebody goes: content, or what was wrong. */
export type Why = 'glad' | 'full' | 'taste' | 'thirst' | 'crowd' | 'broken' | 'dull';
export const WHYS: Why[] = ['glad', 'full', 'taste', 'thirst', 'crowd', 'broken', 'dull'];
export type Act = 'come' | 'play' | 'wait' | 'sit' | 'buy';
export interface Guest { id: number; look: number; zone: Zone; purse: number; mood: number; act: Act; /** The place they are at. */ at: string; /** When they are done with it. */ till: number; n: number; dry: number; /** Has been to the gift shop. */ gift?: boolean; last: string; idle: number; sore: Partial<Record<Why, number>> }
/** What a day has brought and cost so far. */
export interface Bill { day: number; play: number; snack: number; rent: number; power: number; wages: number; repair: number; guests: number; why: Record<Why, number>; mood: number; fame: number; /** What the cup has cost. */ match?: number; /** What each game has taken. */ by: Record<string, number> }
export interface Today { t: number; seed: number; next: number; guests: Guest[]; down: Record<string, number>; bill: Bill; /** The game that is played for a cup today. */ match?: string }

const bill = (day: number): Bill => ({ day, play: 0, snack: 0, rent: 0, power: 0, wages: 0, repair: 0, guests: 0, why: { glad: 0, full: 0, taste: 0, thirst: 0, crowd: 0, broken: 0, dull: 0 }, mood: 0, fame: 0, by: {} });
export const taken = (b: Bill): number => b.play + b.snack;
export const spent = (b: Bill): number => b.rent + b.power + b.wages + b.repair + (b.match ?? 0);
export const open = (day: number, seed: number): Today => ({ t: 0, seed: seed >>> 0 || 1, next: 1, guests: [], down: {}, bill: bill(day) });
function dice(d: Today): number { d.seed = (d.seed + 0x6d2b79f5) >>> 0; let t = d.seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

/** How many come at which hour, next to an even day. The evening is the busiest, and a few never sleep. */
const HOURS = [0.5, 0.35, 0.25, 0.2, 0.2, 0.25, 0.4, 0.6, 0.75, 0.85, 1, 1.1, 1.25, 1.2, 1.1, 1.15, 1.3, 1.5, 1.75, 2, 2.05, 1.8, 1.4, 0.95], EVEN = HOURS.reduce((a, b) => a + b) / 24;
/** One more minute. `hour` is what time it is then, from 0 to 24. Gives what came in, by the place. */
export function step(d: Today, r: Room, fame: number, hour: number): [place: string, n: number][] {
  const b = d.bill, got: [string, number][] = [], t = d.t++;
  for (const id of Object.keys(d.down)) if (d.down[id] <= t) delete d.down[id];
  const working = r.games.filter((g) => !d.down[g.id]), kinds = new Set(working.map((g) => g.zone)).size, sorts = new Set(working.map((g) => g.of)).size;
  const cup = (h: number): boolean => !!d.match && h >= MATCH.hours[0] && h < MATCH.hours[1];
  // Who passes by comes in the sooner, the more is said of it and the more there is to play.
  const draw = sorts ? (0.42 + (fame / 100) * 0.75) * (0.62 + 0.1 * kinds + 0.05 * sorts + 0.16 * r.charm) : 0;
  if (dice(d) < (STAGES[r.stage].passers / DAY) * (HOURS[Math.floor(hour) % 24] / EVEN) * draw * (cup(hour) ? MATCH.more : 1) && d.guests.length < STAGES[r.stage].crowd) {
    let n = dice(d), zone = ZONES[0]; for (const z of ZONES) { zone = z; if ((n -= GAME[z].loved) < 0) break; }
    d.guests.push({ id: d.next, look: d.next, zone, purse: 1.6 + dice(d) * 3.4, mood: 59 + (r.clerk ? CLERK.mood : 0) + r.charm * 14, act: 'come', at: '', till: t + 6, n: 0, dry: 0, last: '', idle: 0, sore: {} });
    d.next++; b.guests++;
  }
  // Something breaks now and then, mostly when it is played much.
  for (const g of working) if (dice(d) < 0.045 / DAY) { d.down[g.id] = r.clerk ? t + 60 : t + 600; b.repair += FIX; got.push([g.id, -FIX]); for (const o of d.guests) if (o.at === g.id) { o.till = t; o.mood -= 8; o.sore.broken = (o.sore.broken ?? 0) + 8; } }
  const busy = new Map<string, number>(); let sitting = 0;
  for (const g of d.guests) if (g.act === 'play') busy.set(g.at, (busy.get(g.at) ?? 0) + 1); else if (g.act === 'sit') sitting++;
  const packed = d.guests.length > r.room;
  const upset = (g: Guest, why: Why, n: number): void => { g.mood -= n; g.sore[why] = (g.sore[why] ?? 0) + n; };
  const gone: Guest[] = [];
  for (const g of d.guests) {
    if (packed) upset(g, 'crowd', 0.12);
    if (g.act === 'wait' || g.act === 'sit') { g.idle++; upset(g, 'full', g.act === 'sit' ? 0.12 : 0.36); }
    g.dry++;
    const waits = g.act === 'wait' || g.act === 'sit'; if (!waits && g.till > t) continue;
    if (g.act === 'play') busy.set(g.at, busy.get(g.at)! - 1); else if (g.act === 'sit') sitting--;
    // Done for today, or had enough of it.
    if (g.purse < 0.7 || g.mood < 26 || g.n >= 6 || (waits && g.idle > 75)) {
      // Whoever liked it takes something home.
      const shop = g.gift || g.mood < 58 ? undefined : r.sells.find((s) => s.of === 'gifts');
      if (shop && dice(d) < 0.45) { const pays = GOODS.gifts.sells! * (0.7 + dice(d) * 0.6); b.snack += pays; got.push([shop.id, pays]); g.gift = true; g.purse = 0; g.act = 'buy'; g.at = shop.id; g.till = t + 12; continue; }
      gone.push(g); continue;
    }
    if (g.dry > 75) { // Thirsty.
      const shop = r.sells.find((s) => s.of === 'bar') ?? r.sells.find((s) => s.of === 'snack');
      if (shop && g.act !== 'buy') { const pays = Math.min(g.purse, GOODS[shop.of].sells! * (0.8 + dice(d) * 0.4)); g.purse -= pays * 0.6; b.snack += pays; got.push([shop.id, pays]); g.mood += shop.of === 'bar' ? 9 : 6; g.dry = -30; g.act = 'buy'; g.at = shop.id; g.till = t + 14; continue; }
      if (!shop) { upset(g, 'thirst', 5); g.dry = 20; }
    }
    // The kind one likes best, and rather another one than the same again.
    const free = working.filter((p) => (busy.get(p.id) ?? 0) < (p.of === d.match && cup(hour) ? MATCH.seats : TWO)).sort((p, q) => score(g, q, d.match) - score(g, p, d.match))[0];
    if (!free) {
      if (!waits) { g.idle = 0; if (!working.length) upset(g, 'broken', 12); }
      const sits = g.act === 'sit' || sitting < r.seats; if (sits) sitting++; g.act = sits ? 'sit' : 'wait'; g.at = ''; g.till = t + 1; continue;
    }
    const fee = GAME[free.zone].fee * (free.of === d.match && cup(hour) ? MATCH.fee : 1); if (g.purse < fee) { gone.push(g); continue; }
    g.purse -= fee; b.play += fee; b.by[free.of] = (b.by[free.of] ?? 0) + fee; got.push([free.id, fee]);
    if (free.zone === g.zone) g.mood += 7; else if (free.of !== g.last) { g.mood += 2; if (!g.n) upset(g, 'taste', 4); } else upset(g, g.n > 1 ? 'dull' : 'taste', 5);
    busy.set(free.id, (busy.get(free.id) ?? 0) + 1); g.act = 'play'; g.at = free.id; g.last = free.of; g.n++; g.till = t + 28 + Math.floor(dice(d) * 26);
  }
  for (const g of gone) leave(d, g);
  if (gone.length) d.guests = d.guests.filter((g) => !gone.includes(g));
  // What runs all day is paid bit by bit, so that one who stops in between has paid for what there was.
  b.rent += STAGES[r.stage].rent / DAY; b.power += r.games.reduce((n, g) => n + GAME[g.zone].power, 0) / DAY; b.wages += (r.sells.reduce((n, s) => n + (GOODS[s.of].wage ?? 0), 0) + (r.clerk ? STAGES[r.stage].staff : 0)) / DAY;
  return got;
}
const score = (g: Guest, p: { of: string; zone: Zone }, match?: string): number => (p.of === match && g.last !== match ? 2.5 : 0) + (p.zone === g.zone ? 3 : 0) - (p.of === g.last ? 2 : 0);
function leave(d: Today, g: Guest): void {
  const b = d.bill, mood = Math.max(0, Math.min(100, g.mood)); b.mood += mood;
  const worst = (Object.entries(g.sore) as [Why, number][]).sort((p, q) => q[1] - p[1])[0];
  b.why[mood >= 58 || !worst ? 'glad' : worst[0]]++;
}
/** The day is over: everybody goes home, and the word gets around. Gives the new fame. */
export function close(d: Today, fame: number): number {
  for (const g of d.guests) leave(d, g);
  d.guests = [];
  const b = d.bill, mood = b.guests ? b.mood / b.guests : 50, to = Math.max(0, Math.min(100, (mood - 30) * 2)), by = (to - fame) * 0.09 * Math.min(1, b.guests / 12);
  b.mood = mood; b.fame = Math.max(0, Math.min(100, fame + by)) - fame;
  for (const k of ['play', 'snack', 'rent', 'power', 'wages', 'repair'] as const) b[k] = Math.round(b[k]);
  for (const k of Object.keys(b.by)) b.by[k] = Math.round(b.by[k]);
  return fame + b.fame;
}
/** Whether one may move on to the next stage. */
export const ready = (stage: number, fund: number, fame: number): boolean => { const s = STAGES[stage + 1]; return !!s && fund >= s.cost && fame >= s.fame; };
