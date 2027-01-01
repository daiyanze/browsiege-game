// What a hand is worth by the Chinese official rules (Mahjong Competition Rules): 81 fans, and eight points to go out.
import { count, isEnd, rankOf, suitOf, KINDS, type Kind } from './tiles';
import { divide, missing, missingPairs, type Part } from './hands';

/** Points of every fan. `fans.ts` has the names. */
export const FANS = {
  bigWinds: 88, bigDragons: 88, allGreen: 88, nineGates: 88, fourKongs: 88, shiftedPairs: 88, orphans: 88,
  allEnds: 64, littleWinds: 64, littleDragons: 64, allHonors: 64, fourHidden: 64, pureDouble: 64,
  fourSameRows: 48, fourStepPungs: 48, fourStepRows: 32, threeKongs: 32, endsHonors: 32,
  sevenPairs: 24, greaterKnitted: 24, evenPungs: 24, fullFlush: 24, threeSameRows: 24, threeStepPungs: 24, upper: 24, middle: 24, lower: 24,
  straight: 16, mixedDouble: 16, threeStepRows: 16, allFives: 16, threePungs: 16, threeHidden: 16,
  lesserKnitted: 12, knittedStraight: 12, aboveFive: 12, belowFive: 12, threeWinds: 12,
  mixedStraight: 8, reversible: 8, mixedRows: 8, mixedStepPungs: 8, chicken: 8, lastDraw: 8, lastDiscard: 8, afterKong: 8, robKong: 8,
  allPungs: 6, halfFlush: 6, mixedStepRows: 6, allTypes: 6, melded: 6, twoHiddenKongs: 6, twoDragons: 6, mixedKongs: 5,
  outside: 4, selfHidden: 4, twoKongs: 4, lastTile: 4,
  dragon: 2, roundWind: 2, seatWind: 2, hidden: 2, allRows: 2, hog: 2, doublePung: 2, twoHidden: 2, hiddenKong: 2, simples: 2,
  doubleRow: 1, mixedDoubleRow: 1, shortStraight: 1, twoEnds: 1, endPung: 1, kong: 1, voided: 1, noHonors: 1, edge: 1, closed: 1, single: 1, selfDraw: 1, flower: 1,
} as const;
export type Fan = keyof typeof FANS;
export type Count = [fan: Fan, times: number];
export interface Laid extends Part { /** A kong nobody has seen the making of. */ hidden?: boolean }
export interface Going {
  melds: readonly Laid[];
  /** What is in the hand, without the last tile. */
  hand: readonly Kind[]; last: Kind;
  self: boolean;
  /** The other three of this kind lie open. */
  fourth?: boolean;
  /** The tile came after a kong, or was taken from somebody who made one. */
  kong?: boolean;
  /** It was the last of the wall, or thrown after that. */
  end?: boolean;
  seat: number; round: number; flowers?: number;
}
/** Those that are not counted beside another, because it cannot be without them. */
const WITHIN: Partial<Record<Fan, Fan[]>> = {
  bigWinds: ['threeWinds', 'roundWind', 'seatWind', 'allPungs', 'littleWinds'], bigDragons: ['twoDragons', 'dragon', 'littleDragons'], allGreen: ['halfFlush', 'voided'],
  nineGates: ['fullFlush', 'hidden', 'noHonors', 'voided'], fourKongs: ['allPungs', 'single', 'threeKongs'], shiftedPairs: ['sevenPairs', 'fullFlush', 'noHonors', 'single', 'hidden', 'voided'],
  orphans: ['endsHonors', 'allTypes', 'hidden', 'single'],
  allEnds: ['allPungs', 'outside', 'endsHonors', 'noHonors', 'doublePung'], littleWinds: ['threeWinds'], littleDragons: ['twoDragons', 'dragon'],
  allHonors: ['allPungs', 'outside', 'endsHonors'], fourHidden: ['allPungs', 'hidden', 'threeHidden', 'twoHidden'], pureDouble: ['fullFlush', 'allRows', 'noHonors', 'voided', 'sevenPairs'],
  fourSameRows: ['hog', 'threeStepPungs'], fourStepPungs: ['allPungs', 'threeStepPungs'], endsHonors: ['allPungs', 'outside'],
  sevenPairs: ['hidden', 'single'], greaterKnitted: ['allTypes', 'hidden', 'single', 'lesserKnitted'], evenPungs: ['allPungs', 'simples', 'noHonors'], fullFlush: ['noHonors', 'voided'],
  upper: ['aboveFive', 'noHonors'], middle: ['simples', 'noHonors'], lower: ['belowFive', 'noHonors'],
  mixedDouble: ['allRows', 'noHonors'], allFives: ['simples', 'noHonors'], threeHidden: ['twoHidden'],
  lesserKnitted: ['allTypes', 'hidden', 'single'], aboveFive: ['noHonors'], belowFive: ['noHonors'],
  reversible: ['voided'], lastDraw: ['selfDraw'], afterKong: ['selfDraw'], robKong: ['lastTile'],
  halfFlush: ['voided'], melded: ['single'], twoDragons: ['dragon'], selfHidden: ['selfDraw', 'hidden'], allRows: ['noHonors'], simples: ['noHonors'],
};
const GREEN = new Set([19, 20, 21, 23, 25, 32]), BOTH_WAYS = new Set([9, 10, 11, 12, 13, 16, 17, 19, 21, 22, 23, 25, 26, 33]);
/** The three suits in every order, for the tiles 1 4 7, 2 5 8 and 3 6 9. */
const ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
export const KNITTED: Kind[][] = ORDERS.map((o) => o.flatMap((s, i) => [0, 3, 6].map((n) => s * 9 + i + n)));

/** Whether these fourteen are honors and tiles of a knitted straight, all different. */
const knits = (n: readonly number[]): boolean => n.every((x) => x < 2) && KNITTED.some((w) => n.every((x, k) => !x || k >= 27 || w.includes(k)));
const orphaned = (n: readonly number[]): boolean => n.every((x, k) => (isEnd(k) ? x > 0 : !x));
/** Whether it is complete at all, whatever it is worth. */
export function complete(n: readonly number[], melds: number): boolean {
  if (!missing(n, 4 - melds)) return true;
  if (melds < 2 && KNITTED.some((w) => w.every((k) => n[k]) && !missing(n.map((x, k) => x - +w.includes(k)), 1 - melds))) return true;
  return !melds && (!missingPairs(n) || orphaned(n) || knits(n));
}
/** The kinds that would complete it. `even` counts those too of which one holds all four. */
export function waits(hand: readonly Kind[], melds: number, even = false): Kind[] {
  const n = count(hand), out: Kind[] = [];
  for (let k = 0; k < KINDS; k++) { if (n[k] > 3 && !even) continue; n[k]++; if (n[k] > 4 ? divide(n, 4 - melds).length : complete(n, melds)) out.push(k); n[k]--; }
  return out;
}

type Tally = Map<Fan, number>;
const step = (a: Kind, b: Kind) => rankOf(b) - rankOf(a);
/** What two rows make together. */
function rows2(a: Kind, b: Kind): Fan | null {
  if (a > b) [a, b] = [b, a];
  if (a === b) return 'doubleRow';
  if (suitOf(a) !== suitOf(b)) return step(a, b) ? null : 'mixedDoubleRow';
  return step(a, b) === 3 ? 'shortStraight' : step(a, b) === 6 ? 'twoEnds' : null;
}
function rows3(r: Kind[]): Fan | null {
  const [a, b, c] = r.sort((x, y) => rankOf(x) - rankOf(y)), suits = new Set(r.map(suitOf)).size, d = step(a, b), e = step(b, c);
  if (d !== e) return null;
  if (suits === 1) return d === 0 ? 'threeSameRows' : d === 3 ? 'straight' : d < 3 ? 'threeStepRows' : null;
  if (suits === 3) return d === 0 ? 'mixedRows' : d === 3 ? 'mixedStraight' : d === 1 ? 'mixedStepRows' : null;
  return null;
}
function pungs3(r: Kind[]): Fan | null {
  if (r.some((k) => k >= 27)) return null;
  const [a, b, c] = r.sort((x, y) => rankOf(x) - rankOf(y)), suits = new Set(r.map(suitOf)).size, d = step(a, b), e = step(b, c);
  if (d !== e) return null;
  return suits === 1 && d === 1 ? 'threeStepPungs' : suits === 3 && d === 0 ? 'threePungs' : suits === 3 && d === 1 ? 'mixedStepPungs' : null;
}
const pungs2 = (a: Kind, b: Kind): Fan | null => (a < 27 && b < 27 && a !== b && !step(a, b) ? 'doublePung' : null);
/**
 * The best that sets of one sort make with each other. Three may make one fan, and a set that is left over may be put together
 * with those only once. Where there are no three, every pair of sets has to bring in one that was not used before.
 */
function together(k: Kind[], two: typeof rows2, three: typeof rows3): Fan[] {
  let best: Fan[] = [];
  const worth = (f: Fan[]) => f.reduce((n, x) => n + FANS[x], 0), take = (f: Fan[]) => { if (worth(f) > worth(best)) best = f; };
  const group = k.map((_, i) => i), pairs: Fan[] = [];
  for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) {
    const f = two(k[i], k[j]);
    if (f && group[i] !== group[j]) { const [a, b] = [group[i], group[j]]; group.forEach((g, x) => { if (g === b) group[x] = a; }); pairs.push(f); }
  }
  take(pairs);
  for (let i = 0; i < k.length; i++) for (let j = i + 1; j < k.length; j++) for (let h = j + 1; h < k.length; h++) {
    const f = three([k[i], k[j], k[h]]);
    if (!f) continue;
    const rest = k.find((_, x) => x !== i && x !== j && x !== h), more = rest === undefined ? null : [i, j, h].map((x) => two(rest, k[x])).find(Boolean);
    take(more ? [f, more] : [f]);
  }
  return best;
}
function four(k: Kind[], rows: boolean): Fan | null {
  const s = [...k].sort((a, b) => a - b), d = s[1] - s[0];
  if (k.length < 4 || s[3] >= 27 || suitOf(s[0]) !== suitOf(s[3]) || s[2] - s[1] !== d || s[3] - s[2] !== d) return null;
  return rows ? (d === 0 ? 'fourSameRows' : d < 3 ? 'fourStepRows' : null) : d === 1 ? 'fourStepPungs' : null;
}

/** What only the tiles say, and how the last one came. */
function common(g: Going, n: readonly number[], add: (f: Fan, times?: number) => void): void {
  const suits = [0, 1, 2].filter((s) => n.slice(s * 9, s * 9 + 9).some(Boolean)).length, honors = n.slice(27).some(Boolean);
  const each = (ok: (k: Kind) => boolean) => n.every((x, k) => !x || ok(k)), num = (low: number, high: number) => each((k) => k < 27 && rankOf(k) >= low && rankOf(k) <= high);
  if (suits === 1) add(honors ? 'halfFlush' : 'fullFlush');
  if (suits === 2) add('voided');
  if (!suits) add('allHonors');
  if (suits === 3 && n.slice(27, 31).some(Boolean) && n.slice(31).some(Boolean)) add('allTypes');
  if (!honors) add('noHonors');
  if (each((k) => !isEnd(k))) add('simples');
  if (num(6, 8)) add('upper'); else if (num(5, 8)) add('aboveFive');
  if (num(0, 2)) add('lower'); else if (num(0, 3)) add('belowFive');
  if (num(3, 5)) add('middle');
  if (each((k) => GREEN.has(k))) add('allGreen');
  if (each((k) => BOTH_WAYS.has(k))) add('reversible');
  if (g.melds.every((m) => m.hidden)) add(g.self ? 'selfHidden' : 'hidden');
  if (g.self) add('selfDraw');
  if (g.end) add(g.self ? 'lastDraw' : 'lastDiscard');
  if (g.kong) add(g.self ? 'afterKong' : 'robKong');
  if (g.fourth) add('lastTile');
}
/** Four sets and a pair, or a knitted straight with one set and a pair. `at` is the set that the last tile completed, -1 for the pair. */
function regular(g: Going, n: readonly number[], sets: readonly (Laid & { open: boolean })[], pair: Kind, at: number, knitted: boolean, only: boolean): Tally {
  const t: Tally = new Map(), add = (f: Fan, times = 1) => { if (times) t.set(f, (t.get(f) ?? 0) + times); };
  common(g, n, add);
  const rows = sets.filter((s) => s.t === 'chow').map((s) => s.k), pungs = sets.filter((s) => s.t !== 'chow'), kinds = pungs.map((s) => s.k);
  const has = (k: Kind) => kinds.includes(k), winds = [27, 28, 29, 30].filter(has), dragons = [31, 32, 33].filter(has);
  if (winds.length === 4) add('bigWinds'); else if (winds.length === 3) add(pair >= 27 && pair < 31 ? 'littleWinds' : 'threeWinds');
  if (dragons.length === 3) add('bigDragons'); else if (dragons.length === 2) add(pair >= 31 ? 'littleDragons' : 'twoDragons'); else add('dragon', dragons.length);
  if (has(27 + g.round)) add('roundWind');
  if (has(27 + g.seat)) add('seatWind');
  if (kinds.length === 4) {
    add('allPungs');
    const all = [...kinds, pair];
    if (all.every((k) => k < 27 && isEnd(k))) add('allEnds'); else if (all.every(isEnd) && all.some((k) => k < 27) && all.some((k) => k >= 27)) add('endsHonors');
    if (all.every((k) => k < 27 && rankOf(k) % 2)) add('evenPungs');
  }
  const kongs = sets.filter((s) => s.t === 'kong'), dark = kongs.filter((s) => s.hidden).length, light = kongs.length - dark;
  if (kongs.length === 4) add('fourKongs'); else if (kongs.length === 3) add('threeKongs');
  else if (kongs.length === 2) add(dark === 2 ? 'twoHiddenKongs' : dark ? 'mixedKongs' : 'twoKongs'); else { add('hiddenKong', dark); add('kong', light); }
  // A pung that was completed with somebody else's tile is not hidden.
  const hidden = pungs.filter((s) => (s.t === 'kong' ? s.hidden : !s.open) && !(!g.self && sets[at] === s)).length;
  if (hidden === 4) add('fourHidden'); else if (hidden === 3) add('threeHidden'); else if (hidden === 2 && !(dark === 2 && kongs.length === 2)) add('twoHidden');
  const has5 = (s: Laid) => s.k < 27 && (s.t === 'chow' ? rankOf(s.k) > 1 && rankOf(s.k) < 5 : rankOf(s.k) === 4), hasEnd = (s: Laid) => isEnd(s.k) || (s.t === 'chow' && rankOf(s.k) === 6);
  if (!knitted) {
    if (sets.every(has5) && pair < 27 && rankOf(pair) === 4) add('allFives');
    if (sets.every(hasEnd) && isEnd(pair)) add('outside');
    if (g.melds.length === 4 && !g.self && g.melds.every((m) => !m.hidden)) add('melded');
    // Two rows at each end, and a pair of fives.
    if (rows.length === 4 && pair < 27 && rankOf(pair) === 4 && rows.every((k) => k % 9 === 0 || k % 9 === 6)) {
      const by = [0, 1, 2].map((s) => [rows.filter((k) => k === s * 9).length, rows.filter((k) => k === s * 9 + 6).length]), p = suitOf(pair);
      if (by[p].join() === '2,2') add('pureDouble');
      if (by.every((x, s) => x.join() === (s === p ? '0,0' : '1,1'))) add('mixedDouble');
    }
  }
  if (rows.length === (knitted ? 1 : 4) && pair < 27) add('allRows');
  if (t.has('pureDouble') || t.has('mixedDouble')) { /* That says it all. */ } else {
    const r = four(rows, true), p = four(kinds, false);
    for (const f of r ? [r] : together(rows, rows2, rows3)) add(f);
    for (const f of p ? [p] : together(kinds, pungs2, pungs3)) add(f);
  }
  if (knitted) add('knittedStraight');
  // Ends and winds that count for nothing else.
  if (!t.has('allEnds') && !t.has('endsHonors') && !t.has('allHonors')) add('endPung', kinds.filter((k) => isEnd(k) && k < 31 && (k < 27 || (winds.length < 3 && k !== 27 + g.round && k !== 27 + g.seat))).length);
  add('hog', n.filter((x, k) => x === 4 && !kongs.some((s) => s.k === k)).length);
  if (only) {
    const s = sets[at];
    if (at < 0) add('single'); else if (s.t === 'chow') { const d = g.last - s.k; if (d === 1) add('closed'); else if ((d === 2 && rankOf(s.k) === 0) || (d === 0 && rankOf(s.k) === 6)) add('edge'); }
  }
  if (nine(g)) { add('nineGates'); const e = (t.get('endPung') ?? 0) - 1; if (e > 0) t.set('endPung', e); else t.delete('endPung'); }
  return t;
}
/** 1112345678999 in one suit, and then any of it. */
function nine(g: Going): boolean {
  if (g.melds.length) return false;
  const s = suitOf(g.hand[0]), n = count(g.hand);
  return s < 3 && suitOf(g.last) === s && [3, 1, 1, 1, 1, 1, 1, 1, 3].every((x, i) => n[s * 9 + i] === x);
}
function without(t: Tally): Tally {
  // Where a closed hand goes without saying, only the draw is left of one that was drawn.
  if (t.has('selfHidden') && [...t.keys()].some((f) => WITHIN[f]?.includes('hidden') && f !== 'selfHidden')) { t.delete('selfHidden'); t.set('selfDraw', 1); }
  for (const f of [...t.keys()]) for (const x of WITHIN[f] ?? []) t.delete(x);
  return t;
}
export const points = (t: Iterable<Count>): number => { let n = 0; for (const [f, x] of t) n += FANS[f] * x; return n; };

/** The best that this hand is worth, or nothing if it is not complete. Flowers are counted, but do not help to reach eight. */
export function score(g: Going): { points: number; fans: Count[] } | null {
  const own = count([...g.hand, g.last]), n = [...own], open = g.melds.length, all: Tally[] = [];
  for (const m of g.melds) for (let i = 0; i < 3 + +(m.t === 'kong'); i++) n[m.t === 'chow' ? m.k + i : m.k]++;
  if (!complete(own, open)) return null;
  const only = waits(g.hand, open, true).length === 1, laid = g.melds.map((m) => ({ ...m, open: true }));
  const special = (...fans: Fan[]) => { const t: Tally = new Map(), add = (f: Fan, times = 1) => { if (times) t.set(f, (t.get(f) ?? 0) + times); }; common(g, n, add); fans.forEach((f) => add(f)); add('hog', fans.includes('sevenPairs') ? n.filter((x) => x === 4).length : 0); all.push(t); };
  if (!open) {
    if (orphaned(own)) special('orphans');
    if (knits(own)) special(own.slice(27).every(Boolean) ? 'greaterKnitted' : 'lesserKnitted', ...(KNITTED.some((w) => w.every((k) => own[k])) ? (['knittedStraight'] as Fan[]) : []));
    if (!missingPairs(own)) {
      const pairs = own.flatMap((x, k) => (x ? [k] : [])), ends = pairs.every(isEnd);
      special('sevenPairs', ...(pairs.length === 7 && pairs[6] < 27 && suitOf(pairs[0]) === suitOf(pairs[6]) && pairs[6] - pairs[0] === 6 ? (['shiftedPairs'] as Fan[]) : []), ...(ends && pairs.some((k) => k < 27) ? ([pairs.some((k) => k >= 27) ? 'endsHonors' : 'allEnds'] as Fan[]) : []));
    }
  }
  const tryAll = (from: number[], sets: number, knitted: boolean, straight: Kind[]) => {
    for (const d of divide(from, sets)) {
      const parts = [...laid, ...d.parts.map((p) => ({ ...p, open: false }))], at: number[] = [];
      if (d.pair === g.last) at.push(-1);
      parts.forEach((p, i) => { if (!p.open && (p.t === 'chow' ? g.last >= p.k && g.last < p.k + 3 : p.k === g.last)) at.push(i); });
      // It completed the knitted straight, and so no other set.
      if (straight.includes(g.last)) at.push(9);
      for (const i of at) all.push(i === 9 ? regular(g, n, parts, d.pair, 9, true, false) : regular(g, n, parts, d.pair, i, knitted, only));
    }
  };
  tryAll(own, 4 - open, false, []);
  if (open < 2) for (const w of KNITTED) if (w.every((k) => own[k])) tryAll(own.map((x, k) => x - +w.includes(k)), 1 - open, true, w);
  let best: Tally | null = null;
  for (const t of all.map(without)) { if (!t.size) t.set('chicken', 1); if (!best || points(t) > points(best)) best = t; }
  if (!best) return null;
  if (g.flowers) best.set('flower', g.flowers);
  return { points: points(best), fans: [...best].sort((a, b) => FANS[b[0]] - FANS[a[0]]) };
}
