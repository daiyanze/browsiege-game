// What a mod for the hall may bring, and how it becomes what the hall is built from (hall/made.ts). A .json file is only looked at,
// here on the page. A .js file runs in a frame of its own (mod-frame.ts), and whatever comes out of there is looked at here again.
// Nothing in here touches the page. How to write one: README.md, "大厅 Mod".
import { ModKind, color, flag, group, list, map, num, pick, run, textIn, texts, type Fault, type ModOf, type Shape, type Texts } from '../../shared/engine/mods';
import { MOST_MADE, SHAPES, UNIT, glowKey, madeKey, soundGlow, soundWeave, tidy, weaveKey, wrongMade, type Glow, type Made, type Part, type Weave } from './hall/made';

const one = color(), many = list(color(), 1, 6);
/** One colour, or some that take turns. */
const colors: Shape<string | string[]> = { check: (v, at, faults) => (Array.isArray(v) ? many : one).check(v, at, faults) };
const way = list(num(-MOST_MADE.side * 2, MOST_MADE.side * 2), 3, 3), yarn = list(color(), 3, 3), { side, high } = MOST_MADE;
const PART = group({ shape: pick(SHAPES), at: list(num(-side, high), 3, 3), size: list(num(0, side * 2), 2, 4), color: colors }, { top: color(), mirror: flag(), repeat: list(num(1, 12, true), 3, 3), step: way, from: num(-360, 720), to: num(-360, 720), thin: flag() });
/** What a tool gets to see, and what it may answer. Both are only numbers and names. */
export interface Item { kind: string; x: number; z: number; turn: number; size: number }
export interface ToolHall { house: { w: number; d: number }; middle: number; fountain: [number, number]; /** Decor and pillars, each with how much room it takes. */ things: (Item & { w: number; d: number })[]; /** The number in `things` of what one holds, or -1. */ at: number; /** For a brush: what has just been moved, put there or taken away. */ was: Item | null; now: Item | null }
export type ToolSays = { add?: Item[]; take?: number[] } | undefined;
const TOOL = group({ name: texts(40), run: run<(hall: ToolHall) => unknown>() }, { about: texts(160), brush: flag() });

export const HALL = new ModKind({
  call: 'Hall', api: 1,
  parts: {
    decor: map(group({ name: texts(40), parts: list(PART, 1, MOST_MADE.parts) }), 24),
    carpets: map(group({ name: texts(40), floor: yarn }, { front: yarn, back: yarn, small: yarn, sport: yarn }), 12),
    lights: map(group({ name: texts(40), air: color(), sky: color(), ground: color(), sun: color(), soft: num(0.5, 3.5), hard: num(0, 3) }), 12),
    tools: map(TOOL, 6),
  },
  check(mod): Fault[] {
    const said: Fault[] = [];
    for (const [id, d] of Object.entries(mod.decor ?? {})) {
      for (const [i, p] of d.parts.entries()) { const need = p.shape === 'tube' ? [2, 3] : p.shape === 'bow' ? [4, 4] : [3, 3]; if (p.size.length < need[0] || p.size.length > need[1]) said.push({ at: `decor.${id}.parts[${i}].size`, text: `a ${p.shape} needs ${need[0] === need[1] ? need[0] : need.join(' or ')} numbers` }); }
      if (said.length) continue;
      const w = wrongMade(madeOf(d, 'en'));
      if (w) said.push({ at: `decor.${id}.${w.at}`, text: { name: 'needs a name', paint: `has more than ${MOST_MADE.paint} colours`, parts: 'has no parts or too many', part: 'is out of range', pieces: `comes to more than ${MOST_MADE.pieces} boxes and tubes`, large: `is larger than ${side * 2} × ${side * 2} × ${high}` }[w.why] });
    }
    if (!Object.keys(mod.decor ?? {}).length && !Object.keys(mod.carpets ?? {}).length && !Object.keys(mod.lights ?? {}).length && !Object.keys(mod.tools ?? {}).length) said.push({ at: '', text: 'brings nothing: it needs decor, carpets, lights or tools' });
    return said;
  },
});
export type HallMod = NonNullable<ModOf<typeof HALL>>;
type Decor = NonNullable<HallMod['decor']>[string];

const unit = (v: number): number => Math.round(v * UNIT), nameIn = (t: Texts, lang: string): string => tidy(textIn(t, lang)) || 'Mod';
/** As the hall has it: in whole numbers, and with its colours in a list. */
export function madeOf(d: Decor, lang: string): Made {
  const paint: string[] = [], ink = (c: string): number => { const k = c.toLowerCase(), i = paint.indexOf(k); return i < 0 ? paint.push(k) - 1 : i; };
  const parts = d.parts.map((p): Part => {
    const s = SHAPES.indexOf(p.shape), size = p.size.map(unit); if (s === 2 && size.length === 2) size.push(size[0]);
    // Something thin is still there.
    if (s !== 2) for (let i = 0; i < size.length; i++) size[i] = Math.max(1, size[i]);
    return { s, at: p.at.map(unit), size, ink: [p.color].flat().map(ink), top: p.top ? ink(p.top) : -1, twin: !!p.mirror, thin: s === 3 && !!p.thin, grid: p.repeat ? [...p.repeat, ...(p.step ?? [1, 1, 1]).map(unit)] : null, ends: s === 3 ? [Math.round((p.from ?? 0) / 5), Math.round((p.to ?? 180) / 5)] : null };
  });
  return { name: nameIn(d.name, lang), paint, parts };
}

/** What the page knows of a mod: everything as it is used, and of its tools only what they are called. */
export interface Brought { id: string; version: string; name: Texts; about: Texts; author: string; decor: [id: string, key: string, name: Texts, made: Made][]; carpets: [key: string, name: Texts, weave: Weave][]; lights: [key: string, name: Texts, glow: Glow][]; tools: { id: string; name: Texts; about: Texts; brush: boolean }[] }
export function broughtBy(mod: HallMod, lang: string): Brought {
  const low = (y: readonly string[]): string[] => y.map((c) => c.toLowerCase());
  return {
    id: mod.id, version: mod.version, name: mod.name, about: mod.about ?? '', author: mod.author ?? '',
    decor: Object.entries(mod.decor ?? {}).map(([id, d]) => { const made = madeOf(d, lang); return [id, madeKey(made), d.name, made]; }),
    carpets: Object.values(mod.carpets ?? {}).map((c) => { const weave: Weave = { name: nameIn(c.name, lang), yarns: [c.floor, c.front ?? c.floor, c.back ?? c.floor, c.small ?? c.floor, c.sport ?? c.floor].map(low) }; return [weaveKey(weave), c.name, weave] as Brought['carpets'][number]; }).filter((c) => soundWeave(c[2])),
    lights: Object.values(mod.lights ?? {}).map((l) => { const glow: Glow = { name: nameIn(l.name, lang), air: l.air.toLowerCase(), sky: l.sky.toLowerCase(), ground: l.ground.toLowerCase(), sun: l.sun.toLowerCase(), soft: unit(l.soft), hard: unit(l.hard) }; return [glowKey(glow), l.name, glow] as Brought['lights'][number]; }).filter((l) => soundGlow(l[2])),
    tools: Object.entries(mod.tools ?? {}).map(([id, t]) => ({ id, name: t.name, about: t.about ?? '', brush: !!t.brush })),
  };
}
/** Reads a .json mod, or says what is wrong with it. */
export function readMod(text: string): HallMod | Fault[] {
  let raw: unknown; try { raw = JSON.parse(text); } catch (e) { return [{ at: '', text: String((e as Error).message) }]; }
  const faults = HALL.check(raw); return faults.length ? faults : raw as HallMod;
}
/** For what a frame says it has: the same again, but that its functions cannot be seen from here. */
export function hearMod(raw: unknown): HallMod | null {
  if (!raw || typeof raw !== 'object') return null;
  const { tools, ...rest } = raw as { tools?: unknown } & Record<string, unknown>, all: Record<string, unknown> = {};
  if (tools && typeof tools === 'object') for (const [k, t] of Object.entries(tools)) all[k] = { ...(t as object), run: () => undefined };
  try { const mod = Object.keys(all).length ? { ...rest, tools: all } : rest; return HALL.check(mod).length ? null : mod as unknown as HallMod; } catch { return null; }
}

/** What a tool wants to have changed, as far as it makes sense. `kinds` turns its own names of decor into those of the hall. Null if it is nothing. */
export function heard(says: unknown, hall: ToolHall, kinds: (kind: string) => string | null, most: number): { add: Item[]; take: number[] } | null {
  if (!says || typeof says !== 'object') return null;
  const o = (Array.isArray(says) ? { add: says } : says) as { add?: unknown; take?: unknown }, add: Item[] = [], fine = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  const take = [...new Set(Array.isArray(o.take) ? o.take.slice(0, 1000).filter((n) => Number.isInteger(n) && n >= 0 && n < hall.things.length) as number[] : [])];
  for (const raw of Array.isArray(o.add) ? o.add.slice(0, most) : []) {
    const t = raw as Partial<Item> | null; if (!t || typeof t !== 'object' || typeof t.kind !== 'string' || !fine(t.x) || !fine(t.z)) continue;
    const kind = kinds(t.kind), x = Math.round(t.x * 10) / 10, z = Math.round(t.z * 10) / 10; if (!kind || x < 0 || z < 0 || x > hall.house.w || z > hall.house.d) continue;
    add.push({ kind, x, z, turn: fine(t.turn) ? ((Math.round(t.turn) % 4) + 4) % 4 : 0, size: fine(t.size) ? Math.round(Math.max(0.5, Math.min(2.5, t.size)) * 10) / 10 : 1 });
  }
  return add.length || take.length ? { add, take } : null;
}
