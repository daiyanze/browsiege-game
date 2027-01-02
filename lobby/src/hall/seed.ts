// A whole hall as a short line of letters, which one can send to somebody else. It says in what the hall differs from a master copy.
// The master copies are in here for good and have a number, and none follows the hall of the house, so an old seed still gives the
// same hall when that one has changed since. What is the same costs next to nothing, as how likely everything is decides how long it gets.
// It comes from others, so nothing in it is believed: there are only numbers in it, and each is looked at before it is used.
// Nothing in here draws or touches the page.
import { MADE, MOST_MADE, OWN, GLOWS, WEAVES, madeKey, reachOf, soundGlow, soundWeave, wrongMade, type Glow, type Made, type Part, type Weave } from './made';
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
/**
 * The master copies, as seeds of the first kind, which had all of a hall in them. Seeds name theirs by its place in this list, so
 * here too: never change one. When the hall of the house has become quite another, add it at the end, and seeds of halls like it
 * are short again. A seed is made from whichever gives the shortest.
 */
const MASTERS = ['BH1-AZxMHKUnE3oAwFGfLGCydmuBhnzeg0naCAcZ9C4PJ2mIINDLGEXTmuCTQzehN06CAo0NC4VPAMMLGBHMFyTkZDA3i0hkYp1w0wIYYbbCOYOO7IyHYCFpD0HTrh89QUxAYYOAhJSJcRDSGcIxGkTEgYCyiUIZzBMvgKYna4HAUO5EuKYIDOFUVSJiuQRZRZJ85gITiEEAn5LmAlwpXAZ-0loRcZywKu9aAGP6c0DnzWgCT9kuBK5yXAAz6cQA6dMQAaGnEEgCM1FkAFXqLIAIzXKQAVeuUgQjRW4whVytxgB00DjwGHoHHgHPMOPAYmYceMW1YwwZuqxhghJ1jDBHdrGGDDhVaMGgCq0YAJhGpACJSNSAomEMihYlIZFDIlGuLGV6NcWMiEFo0ZYILRoBsRWDQGYisGgFNGqNAcqNUaAPwjQ0B8xGhoBrQgjQGahBGgE+DSNAdGGkaAOEUY0CAIoxoAAmgvnU'];
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-+';
/** The most that a hall can have: decor and pillars together, and places. The house is never longer than `HOUSE`. */
export const MOST = { decor: 300, places: 90, house: 160 };
/** Why a text is no hall: there is none in it, a part is missing or wrong, it comes from a newer game, something is where nothing can be, or there is too much. */
export type No = 'none' | 'broken' | 'newer' | 'range' | 'many';
export interface Got { layout: Layout; /** Games that there were not yet when it was made, now in an empty bay or where they usually are. */ added: string[]; /** How much of it this version does not know and leaves out. */ lost: number }

/** Everything that can be told from the numbers alone. */
const sum = (b: number[]): number => { let h = 0x811c9dc5; for (const v of b) h = Math.imul(h ^ v, 0x01000193); return (h ^ (h >>> 15)) >>> 0; };

/** A hall in whole numbers: tenths of a step, and the numbers of OF and of KIND. A pillar is decor of kind 0, and the others come after it. */
interface Raw { house: number[]; fountain: number[]; carpet: number; light: number; places: number[][]; decor: number[][];
  /** What of it comes from mods. The kinds in `extra` are numbers in `made`. */ mods: Mods | null }
interface Mods { made: Made[]; extra: number[][]; weave: Weave | null; glow: Glow | null }

/**
 * Yes or no after yes or no, each of which makes the line longer by as little as it was likely (arithmetic coding). How likely is
 * counted along the way, by what is asked (`of`), and the reader counts the same. `bit` takes what to write and gives what it is,
 * so one and the same description of a hall both writes and reads.
 */
abstract class Coder {
  protected low = 0; protected high = 0xffffffff;
  /** How many bits there are so far that do not change any more. */
  protected done = 0;
  private seen = new Map<string, [no: number, yes: number]>();
  abstract readonly reads: boolean;
  /** Where the two parts meet: below is yes. Gives the answer. */
  protected abstract side(yes: boolean, middle: number): boolean;
  protected abstract shift(top: number): void;
  bit(of: string, yes = false): boolean {
    let c = this.seen.get(of); if (!c) this.seen.set(of, (c = [0, 0]));
    const middle = this.low + Math.floor(((this.high - this.low) * (2 * c[1] + 1)) / (2 * (c[0] + c[1] + 1)));
    yes = this.side(yes, middle); if (yes) this.high = middle; else this.low = middle + 1;
    c[yes ? 1 : 0]++;
    for (;;) {
      const top = this.high < 2 ** 31 ? 0 : this.low >= 2 ** 31 ? 1 : this.low >= 2 ** 30 && this.high < 3 * 2 ** 30 ? 2 : 3; if (top === 3) return yes;
      const less = [0, 2 ** 31, 2 ** 30][top]; this.shift(top); this.done++;
      this.low = (this.low - less) * 2; this.high = (this.high - less) * 2 + 1;
    }
  }
  /** A number in so many bits, each as likely as the other. */
  flat(bits: number, v = 0): number { let got = 0; for (let i = bits - 1; i >= 0; i--) { got = got * 2 + (this.bit('', Math.floor(v / 2 ** i) % 2 === 1) ? 1 : 0); this.seen.delete(''); } return got; }
  /** A number from 0 that is mostly small: how many digits it has, and then those. */
  small(of: string, v = 0): number { let n = 0; while (n < 12 && this.bit(`${of}${n}`, v + 1 >= 2 ** (n + 1))) n++; return 2 ** n + this.flat(n, v + 1 - 2 ** n) - 1; }
}
class Writer extends Coder {
  readonly reads = false; private bits: number[] = []; private held = 0;
  protected side(yes: boolean): boolean { return yes; }
  private put(b: number): void { this.bits.push(b); for (; this.held; this.held--) this.bits.push(1 - b); }
  protected shift(top: number): void { if (top === 2) this.held++; else this.put(top); }
  /** All of it as letters. Whatever comes after them does not matter to the reader. */
  text(): string { this.held++; this.put(this.low < 2 ** 30 ? 0 : 1); while (this.bits.length % 6) this.bits.push(0); let t = ''; for (let i = 0; i < this.bits.length; i += 6) t += LETTERS[this.bits.slice(i, i + 6).reduce((v, b) => v * 2 + b, 0)]; return t; }
}
class Reader extends Coder {
  readonly reads = true; private v = 0; private n = 0;
  constructor(private bits: number[]) { super(); for (let i = 0; i < 32; i++) this.v = this.v * 2 + this.next(); }
  private next(): number { return this.bits[this.n++] ?? 0; }
  protected side(_: boolean, middle: number): boolean { return this.v <= middle; }
  protected shift(top: number): void { this.v = (this.v - [0, 2 ** 31, 2 ** 30][top]) * 2 + this.next(); }
  /** How many letters it was. */
  get letters(): number { return Math.ceil((this.done + 2) / 6); }
}

const same = (a: number[], b: number[]): boolean => a.every((v, i) => v === b[i]);
/** Pairs what is in the master copy with what is here: first what is just the same, then what is of the same kind and was moved. The rest is new. */
function pair(old: number[][], now: number[][]): { was: (number[] | null)[]; rest: number[][] } {
  const rest = [...now].sort((a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; });
  const take = (is: (p: number[]) => boolean): number[] | null => { const i = rest.findIndex(is); return i < 0 ? null : rest.splice(i, 1)[0]; };
  const was = old.map((o) => take((p) => same(p, o)));
  return { was: was.map((p, i) => p ?? take((q) => q[0] === old[i][0])), rest };
}
/**
 * Says to `c` in what `hall` differs from `old`, or hears it and gives the hall. Null if what it hears makes no sense, and 'newer'
 * if there is more to come than this version knows. Seeds are out there for good, so nothing in here ever changes: what a hall has
 * later on, like another shape or more floors, goes behind the 0 at the end. 1 there is the next thing, and so on, and old seeds have none.
 */
function tell(c: Coder, old: Raw, hall: Raw): Raw | 'newer' | null {
  const out: Raw = { house: [], fountain: [], carpet: 0, light: 0, places: [], decor: [], mods: null };
  // A place along one side. Nearly everything stands on a half step, which is where the maker puts it.
  const fine = (of: string, v = 0): number => (c.bit(`${of}half`, v % 5 === 0) ? 0 : 1 + c.flat(2, (v % 5) - 1)), spot = (v = 0): number => c.flat(9, Math.floor(v / 5)) * 5 + fine('', v);
  const moved = (of: string, a: number, v = a): number => (c.bit(`${of}still`, v === a) ? a : spot(v));
  const turned = (of: string, a: number, v = a): number => (c.bit(`${of}turn`, v === a) ? a : c.flat(2, v));
  const list = (of: string, a: number[][], b: number[][], more: (rest: number[][]) => number[][] | null): number[][] | null => {
    const { was, rest } = pair(a, b), all: number[][] = [];
    a.forEach((o, i) => {
      const p = was[i]; if (c.bit(`${of}same`, !!p && same(p, o))) { all.push(o); return; }
      if (c.bit(`${of}gone`, !p)) return;
      all.push([o[0], moved(of, o[1], p?.[1]), moved(of, o[2], p?.[2]), turned(of, o[3], p?.[3]), ...(o.length > 4 ? [c.bit(`${of}size`, p?.[4] === o[4]) ? o[4] : c.flat(5, p?.[4])] : [])]);
    });
    const news = more(rest); return news && [...all, ...news];
  };
  const ask = (a: number[], b: number[]): number[] => (c.bit('house', same(a, b)) ? a : a.map((_, i) => c.flat(11, b[i])));
  out.house = ask(old.house, hall.house); out.fountain = ask(old.fountain, hall.fountain);
  out.carpet = c.flat(4, hall.carpet); out.light = c.flat(4, hall.light);
  const places = list('p', old.places, hall.places, (rest) => { const n = c.small('pn', rest.length); return n > 999 ? null : Array.from({ length: n }, (_, i) => { const p = rest[i] ?? []; return [c.flat(7, p[0]), spot(p[1]), spot(p[2]), c.flat(2, p[3])]; }); });
  // By kind, and then from left to right and from the back to the front: a row of the same needs little more than how far they are apart.
  const row = (rest: number[][], own = ''): number[][] | null => {
    const n = c.small(`${own}dn`, rest.length); if (n > 999) return null;
    let last = [0, 0, 0, 0, 10]; const all: number[][] = [];
    for (let i = 0; i < n; i++) {
      const p = rest[i] ?? [], kind = last[0] + c.small(`${own}kind`, p[0] - last[0]), [x, z] = kind === last[0] ? [last[1], last[2]] : [0, 0];
      const nx = (Math.floor(x / 5) + c.small('x', Math.floor(p[1] / 5) - Math.floor(x / 5))) * 5 + fine('x', p[1]);
      const nz = nx === x ? (Math.floor(z / 5) + c.small('z', Math.floor(p[2] / 5) - Math.floor(z / 5))) * 5 + fine('z', p[2]) : c.bit('row', p[2] === last[2]) ? last[2] : spot(p[2]);
      all.push((last = [kind, nx, nz, turned('n', last[3], p[3]), c.bit('k', p[4] === last[4]) ? last[4] : c.flat(5, p[4])]));
    }
    return all;
  };
  const decor = places && list('d', old.decor, hall.decor, row);
  if (!places || !decor) return null;
  if (c.small('more', hall.mods ? 1 : 0)) {
    const made = tellMade(c, hall.mods?.made ?? []), extra = made && row(hall.mods?.extra ?? [], 'own'); if (!made || !extra) return null;
    out.mods = { made, extra, ...tellLook(c, hall.mods) };
    if (c.small('more', 0)) return 'newer';
  }
  out.places = places; out.decor = decor; return out;
}

const hex = (c: Coder, v = '#000000'): string => `#${c.flat(24, parseInt(v.slice(1), 16)).toString(16).padStart(6, '0')}`;
function tellName(c: Coder, name = ''): string { const n = Math.min(c.small('name', name.length), MOST_MADE.name); let s = ''; for (let i = 0; i < n; i++) { const v = name.charCodeAt(i); s += String.fromCharCode(c.bit('plain', v < 128) ? c.flat(7, v) : c.flat(16, v)); } return s; }
/** A number that may be below 0. */
const signed = (c: Coder, of: string, v = 0): number => { const n = c.small(of, Math.abs(v)); return n && c.bit(`${of}-`, v < 0) ? -n : n; };
/** What decor out of mods is made of. As with everything in a seed this never changes. */
function tellMade(c: Coder, all: Made[]): Made[] | null {
  const n = c.small('made', all.length); if (n > MOST_MADE.kinds) return null;
  const out: Made[] = [];
  for (let i = 0; i < n; i++) {
    const m = all[i], name = tellName(c, m?.name), colours = c.small('paint', m?.paint.length), many = c.small('parts', m?.parts.length); if (colours > MOST_MADE.paint || many > MOST_MADE.parts) return null;
    const paint = Array.from({ length: colours }, (_, j) => hex(c, m?.paint[j])), parts: Part[] = [];
    for (let j = 0; j < many; j++) {
      const p = m?.parts[j], s = c.flat(2, p?.s), at = ['x', 'y', 'z'].map((k, q) => signed(c, `at${k}`, p?.at[q])), size = Array.from({ length: s === 3 ? 4 : 3 }, (_, q) => c.small(`size${s}${q}`, p?.size[q]));
      const inks = c.small('inks', p && p.ink.length - 1) + 1; if (inks > 6) return null;
      const ink = Array.from({ length: inks }, (_, q) => c.small('ink', p?.ink[q])), top = c.small('top', p && p.top + 1) - 1, twin = c.bit('twin', p?.twin), thin = s === 3 && c.bit('thin', p?.thin);
      const grid = c.bit('grid', !!p?.grid) ? Array.from({ length: 6 }, (_, q) => signed(c, `grid${q}`, p?.grid?.[q])) : null, ends = s === 3 ? [signed(c, 'from', p?.ends?.[0]), signed(c, 'to', p?.ends?.[1])] : null;
      parts.push({ s, at, size, ink, top, twin, thin, grid, ends });
    }
    out.push({ name, paint, parts });
  }
  return out;
}
/** Carpets and a light out of mods. What is the same as below needs no colours of its own. */
function tellLook(c: Coder, m: Mods | null): { weave: Weave | null; glow: Glow | null } {
  let weave: Weave | null = null, glow: Glow | null = null;
  if (c.bit('weave', !!m?.weave)) { const name = tellName(c, m?.weave?.name), yarns: string[][] = []; for (let i = 0; i < 5; i++) { const y = m?.weave?.yarns[i], first = yarns[0]; yarns.push(i && c.bit('sameYarn', !!y && y.join() === first.join()) ? [...first] : [0, 1, 2].map((q) => hex(c, y?.[q]))); } weave = { name, yarns }; }
  if (c.bit('glow', !!m?.glow)) { const g = m?.glow; glow = { name: tellName(c, g?.name), air: hex(c, g?.air), sky: hex(c, g?.sky), ground: hex(c, g?.ground), sun: hex(c, g?.sun), soft: c.flat(7, g?.soft), hard: c.flat(7, g?.hard) }; }
  return { weave, glow };
}

const numbers = (letters: string): number[] => { const bits: number[] = []; for (const l of letters) { const v = LETTERS.indexOf(l); if (v < 0) break; for (let i = 5; i >= 0; i--) bits.push((v >> i) & 1); } return bits; };
/** What tells whether a letter is missing or another one: three letters in front of the others. */
const three = (h: number): string => [0, 6, 12].map((i) => LETTERS[(h >>> i) & 63]).join(''), guard = (letters: string): string => three(sum([...letters].map((l) => l.charCodeAt(0))));
/** Whether it is right for the text up to somewhere. */
const ends = (text: string, own: string): boolean => { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) { h = Math.imul(h ^ text.charCodeAt(i), 0x01000193); if (three((h ^ (h >>> 15)) >>> 0) === own) return true; } return false; };
let masters: Raw[] | null = null;
const copies = (): Raw[] => (masters ??= MASTERS.map((m) => first(m.slice(4)) as Raw));

/** The hall that plan.ts has now. */
export function seedOf(): string {
  const tenth = (v: number): number => Math.max(0, Math.min(2047, Math.round(v * 10)));
  // Only what stands there, always in the same order, so that the same hall is the same seed.
  const own = [...new Set(DECOR.map((p) => p.kind as string).filter((k) => MADE.has(k)))].sort(), weave = WEAVES[LOOK.carpet - OWN] ?? null, glow = GLOWS[LOOK.light - OWN] ?? null;
  const mods = own.length || weave || glow ? { made: own.map((k) => { const { name, paint, parts } = MADE.get(k)!; return { name, paint, parts }; }), weave, glow, extra: DECOR.filter((p) => own.includes(p.kind)).map((p) => [own.indexOf(p.kind), tenth(p.x), tenth(p.z), p.turn, Math.round(p.k * 10)]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3] || a[4] - b[4]) } : null;
  return write({
    mods, house: [W, D, D - MIDZ].map(tenth), fountain: [ATRIUM.x, ATRIUM.z].map(tenth), carpet: weave ? 0 : LOOK.carpet, light: glow ? 0 : LOOK.light,
    places: [...PLACES, ...VACANT].filter((p) => OF.includes(p.of)).map((p) => [OF.indexOf(p.of), tenth(p.x), tenth(p.z), p.turn]),
    decor: [...PILLARS.map((p) => [0, tenth(p.x), tenth(p.z), 0, 10]), ...DECOR.filter((p) => !own.includes(p.kind)).map((p) => [KIND.indexOf(p.kind) + 1, tenth(p.x), tenth(p.z), p.turn, Math.round(p.k * 10)])],
  });
}
function write(hall: Raw): string {
  const all = copies().map((old, i) => { const c = new Writer(); c.small('master', i); tell(c, old, hall); return c.text(); }), best = all.reduce((a, b) => (b.length < a.length ? b : a));
  return `BH2-${guard(best)}${best}`;
}

/** The same hall as a seed of today, for one that has been kept since the first kind. */
export function renew(seed: string): string { const hall = seed.startsWith('BH1-') ? first(seed.slice(4)) : 'newer'; return typeof hall === 'string' ? seed : write(hall); }

/** A seed of the second kind, without its head. */
function second(letters: string): Raw | 'broken' | 'newer' {
  const text = letters.slice(3), c = new Reader(numbers(text)), which = c.small('master'), old = copies()[which];
  const hall = old ? tell(c, old, old) : 'newer', own = text.slice(0, c.letters);
  // It has a master copy or something else that is not here. Where it ends cannot be told, but at its end the guard is right.
  if (hall === 'newer') return ends(text, letters.slice(0, 3)) ? 'newer' : 'broken';
  return hall && own.length === c.letters && guard(own) === letters.slice(0, 3) ? hall : 'broken';
}

/** A seed of the first kind, without its head: everything one after the other, each in as many bits as it can need. Nothing writes these any more. */
function first(letters: string): Raw | 'broken' | 'newer' {
  const bits = numbers(letters); let n = 0, short = false;
  const get = (many: number): number => { if (n + many > bits.length) { short = true; return 0; } let v = 0; for (let i = 0; i < many; i++) v = v * 2 + bits[n++]; return v; };
  const list = (many: number, one: () => number[]): number[][] => Array.from({ length: many }, () => (short ? [] : one())), at = (): number => get(11);
  const version = get(8); if (short) return 'broken'; if (version > 1) return 'newer';
  const house = [at(), at(), at()], fountain = [at(), at()], carpet = get(4), light = get(4);
  const places = list(get(7), () => [get(7), at(), at(), get(2)]), decor = list(get(9), () => [get(6) + 1, at(), at(), get(2), get(5)]), pillars = list(get(9), () => [0, at(), at(), 0, 10]);
  n = Math.ceil(n / 8) * 8; const bytes: number[] = []; for (let i = 0; i < n; i += 8) { let v = 0; for (let j = 0; j < 8; j++) v = v * 2 + bits[i + j]; bytes.push(v); }
  const check = get(32); if (short || check !== sum(bytes)) return 'broken';
  return { house, fountain, carpet, light, places, decor: [...pillars, ...decor], mods: null };
}

/** The hall in a text, in which there may be other words too, or why there is none. */
export function readSeed(text: string): Got | No {
  // A letter or a page may have broken the line.
  const tight = text.slice(0, 200000).replace(/\s+/g, ''), from = tight.search(/BH[12]-/); if (from < 0) return /BH[3-9]-/.test(tight) ? 'newer' : 'none';
  const letters = tight.slice(from + 4, from + 12000), raw = tight[from + 2] === '1' ? first(letters) : second(letters); if (typeof raw === 'string') return raw;
  const [w, d, near] = raw.house.map((v) => v / 10), fountain = raw.fountain.map((v) => v / 10), { carpet, light } = raw, places = raw.places.map(([of, x, z, turn]) => [of, x / 10, z / 10, turn]);
  const decor = raw.decor.filter((p) => p[0]).map(([kind, x, z, turn, k]) => [kind - 1, x / 10, z / 10, turn, k / 10]), pillars = raw.decor.filter((p) => !p[0]).map(([, x, z]) => [x / 10, z / 10]);

  const own = raw.mods, extra = (own?.extra ?? []).map(([kind, x, z, turn, k]) => [kind, x / 10, z / 10, turn, k / 10]);
  if (own && (own.made.some(wrongMade) || (own.weave && !soundWeave(own.weave)) || (own.glow && !soundGlow(own.glow)) || extra.some((p) => !own.made[p[0]] || p[4] < 0.5 || p[4] > 2.5))) return 'range';
  if (own && extra.reduce((n, p) => n + reachOf(own.made[p[0]]).pieces, 0) > MOST_MADE.drawn) return 'many';
  if (decor.length + extra.length + pillars.length > MOST.decor || places.length > MOST.places) return 'many';
  const inside = ([x, z]: number[]): boolean => x >= 0 && x <= w && z >= 0 && z <= d;
  if (w < BASE.w || w > MOST.house || d > MOST.house || near < BASE.near || d - near < BASE.d - BASE.near || carpet >= LOOKS.carpet || light >= LOOKS.light) return 'range';
  if (![fountain, ...pillars, ...places.map((p) => p.slice(1)), ...[...decor, ...extra].map((p) => p.slice(1))].every(inside) || decor.some((p) => p[4] < 0.5 || p[4] > 2.5)) return 'range';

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
  if (own) {
    if (own.made.length) { const keys = own.made.map(madeKey); layout.made = own.made; for (const [kind, x, z, turn, k] of extra) layout.decor!.push([keys[kind], x, z, turn, k]); }
    if (own.weave) layout.weave = own.weave; if (own.glow) layout.glow = own.glow;
  }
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
