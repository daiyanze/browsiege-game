// What a hand is worth in Sichuan: a few points that are doubled, up to a limit. After the competition rules of 2024 (T/TFMJ 01-2024).
import { count, suitOf, type Kind } from './tiles';
import { divide, missing, missingPairs } from './hands';
import type { Laid } from './gb';

/** The first four are what a hand is, and give its points. Each of the others doubles them. */
export const LOTS = { plain: 1, pungs: 2, pairs: 4, flush: 4, root: 2, oneLeft: 2, afterKong: 2, onKong: 2, robKong: 2, end: 2 } as const;
export type Lot = keyof typeof LOTS;
export interface Try {
  melds: readonly Laid[]; hand: readonly Kind[]; last: Kind; self: boolean;
  /** The suit this player does without, or -1. */
  without: number;
  /** After a kong: one's own, somebody's who threw this tile right after, or one that is robbed. */
  kong?: 'own' | 'theirs' | 'rob'; end?: boolean;
}
const clean = (n: readonly number[], without: number, melds: readonly Laid[]) => {
  const suits = [0, 1, 2].filter((s) => n.slice(s * 9, s * 9 + 9).some(Boolean) || melds.some((m) => suitOf(m.k) === s));
  return suits.length < 3 && !suits.includes(without);
};
export function complete(n: readonly number[], without: number, melds: readonly Laid[]): boolean {
  return clean(n, without, melds) && (!missing(n, 4 - melds.length) || (!melds.length && !missingPairs(n)));
}
export function waits(hand: readonly Kind[], without: number, melds: readonly Laid[]): Kind[] {
  const n = count(hand), out: Kind[] = [];
  for (let k = 0; k < 27; k++) { if (n[k] > 3 || suitOf(k) === without) continue; n[k]++; if (complete(n, without, melds)) out.push(k); n[k]--; }
  return out;
}
/** Points without what a draw adds, never more than `most`, and what they are for. Nothing if it is not complete. */
export function score(g: Try, most: number): { points: number; fans: [Lot, number][] } | null {
  const own = count([...g.hand, g.last]), all = [...own], open = g.melds.length;
  for (const m of g.melds) all[m.k] += m.t === 'kong' ? 4 : 3;
  if (!complete(own, g.without, g.melds)) return null;
  const flush = new Set(all.flatMap((x, k) => (x ? [suitOf(k)] : []))).size === 1, fans: [Lot, number][] = [];
  const pungs = divide(own, 4 - open).some((d) => d.parts.every((p) => p.t === 'pung')), pairs = !open && !missingPairs(own);
  // Four pairs of one kind each are also three and a row, but as pairs they are worth more than plain.
  if (pairs) fans.push(['pairs', 1]); else if (pungs) fans.push(['pungs', 1]);
  if (flush) fans.push(['flush', 1]);
  if (!fans.length) fans.push(['plain', 1]);
  const roots = all.filter((x) => x === 4).length;
  if (roots) fans.push(['root', roots]);
  if (open === 4) fans.push(['oneLeft', 1]);
  if (g.kong) fans.push([g.kong === 'own' ? 'afterKong' : g.kong === 'theirs' ? 'onKong' : 'robKong', 1]);
  if (g.end) fans.push(['end', 1]);
  let points = 1;
  for (const [f, n] of fans) points *= LOTS[f] ** n;
  return { points: Math.min(most, points), fans };
}
