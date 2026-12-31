// Shapes made from a game's own tables, so that a mod may bring whatever is in them, and the game does not list it all again.
// No page in here, and no engine but its shapes: the tools and tests look at mods with it too.
import { flag, group, list, num, type Shape, type Texts } from '../engine/mods';

/** Any part of `T`. Lists come whole. */
export type Some<T> = T extends readonly unknown[] ? T : T extends object ? { -readonly [K in keyof T]?: Some<T[K]> } : T;
type Fit = (key: string, value: unknown) => Shape<any> | null | undefined;

/** The game divides by many of its numbers, counts up to others and waits for the rest: so far from the usual a mod may go. */
const FAR = 10;
const near = (v: number): Shape<number> => (v ? num(Math.min(v / FAR, v * FAR), Math.max(v / FAR, v * FAR), false) : num(0, 0));
const whole = (v: number): Shape<number> => num(Math.min(v * FAR, Math.sign(v)), Math.max(v * FAR, Math.sign(v)), true);

/** Seconds, paces and shares, which only happen to be whole in some places. Counts and ticks have other names. */
const PARTS = /^(reload|cd|cool|secs|rate|speed|pace|knots|range|crowd|hard)$/;
/**
 * What stands there may be changed, and nothing else can be added: numbers up to ten times as much or as little and whole ones
 * stay whole, true and false, and lists of as many. What is nought, texts and functions are left out. `fit` has the last word on a key: a shape of
 * its own, or null for one that a mod may not touch, such as what is derived from others.
 */
export function like<T extends object>(from: T, fit: Fit = () => undefined): Shape<Some<T>> { return (shapeOf('', from, fit) ?? group({})) as Shape<Some<T>>; }
function shapeOf(key: string, v: unknown, fit: Fit): Shape<any> | null {
  const own = fit(key, v);
  if (own !== undefined) return own;
  if (typeof v === 'number') return !Number.isFinite(v) || !v ? null : Number.isInteger(v) && !PARTS.test(key) ? whole(v) : near(v);
  if (typeof v === 'boolean') return flag();
  if (Array.isArray(v) && v.length && v.length <= 60 && v.every((x) => x && typeof x === 'object')) {
    // A list of different things, such as levels: each is looked at by itself, and {} leaves it as it is.
    const all = v.map((x) => shapeOf(key, x, fit) ?? group({}));
    return { check(x, at, faults) {
      if (!Array.isArray(x) || x.length !== all.length) return void faults.push({ at, text: `needs a list of ${all.length}` });
      all.forEach((s, i) => s.check(x[i], `${at}[${i}]`, faults));
    } };
  }
  if (Array.isArray(v)) {
    if (!v.length || !v.every((x) => typeof x === 'number' && Number.isFinite(x))) return null;
    const most = Math.max(...v.map(Math.abs)) * FAR || 1;
    return list(num(v.some((x) => x < 0) ? -most : 0, most, v.every(Number.isInteger)), v.length, v.length);
  }
  if (!v || typeof v !== 'object') return null;
  const may = Object.entries(v).flatMap(([k, x]): [string, Shape<any>][] => { const s = shapeOf(k, x, fit); return s ? [[k, s]] : []; });
  return may.length ? group({}, Object.fromEntries(may)) : null;
}

/** For each of these the same. */
export const each = <K extends string, T>(keys: readonly K[], of: (k: K) => Shape<T>): Shape<Partial<Record<K, T>>> => group({}, Object.fromEntries(keys.map((k) => [k, of(k)]))) as unknown as Shape<Partial<Record<K, T>>>;

/** Writes the mod's part over the game's table. Lists are filled anew and not replaced: somebody may have taken hold of them. */
export function change(table: object, part: object | undefined): void {
  for (const [k, v] of Object.entries(part ?? {})) {
    const t = table as Record<string, unknown>, was = t[k];
    if (Array.isArray(v) && Array.isArray(was) && !(was.length === v.length && was.every((x) => x && typeof x === 'object'))) was.splice(0, was.length, ...(v as unknown[]));
    else if (v && typeof v === 'object' && was && typeof was === 'object') change(was, v);
    else if (v !== undefined) t[k] = v;
  }
}
export type { Texts };
