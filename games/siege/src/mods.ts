// What a mod may change in the siege, and how that is done. No page in here: tools/mod.mjs looks at mods with it too.
// A mod runs with a whole game of its own in a frame, see modpage.ts, so the numbers of data.ts are simply overwritten there.
import { ModKind, group, list, map, num, pick, run, text, textIn, texts, within, type ModOf, type Shape, type Texts } from '../../../shared/engine/mods';
import { ANIMALS, FOES, KINDS, LEVELS, draw, type Animal, type Foe, type FoeKind, type Kind, type Level } from './data';
import { Sim } from './sim';
import type { Words } from './words';

const FOE_KINDS = Object.keys(FOES) as FoeKind[];

/** What a mod's own rules get to work with. */
export interface SiegeGame {
  readonly wave: number;
  readonly bytes: number;
  readonly lives: number;
  /** Foes that are on the map now. */
  readonly foes: number;
  /** Bytes for the player, or fewer with a number below 0. */
  give(bytes: number): void;
  /** Lives for the home page, up to 99. It cannot take the last one. */
  heal(lives: number): void;
  /** More foes from the ways in, up to 20 at once. Does nothing between two waves. */
  send(foe: FoeKind, count?: number): void;
  /** Hurts every foe on the map. */
  hit(damage: number): void;
  /** Shows a line in the middle of the map. */
  say(line: Texts): void;
}
interface Rules {
  /** A wave begins, the first being 1. */
  wave?(game: SiegeGame, wave: number): void;
  /** A wave is over and paid. */
  clear?(game: SiegeGame, wave: number): void;
  /** Once a second while a wave is on. */
  second?(game: SiegeGame): void;
  /** Somebody was knocked out, `fell` being true for the pits. */
  died?(game: SiegeGame, foe: FoeKind, fell: boolean): void;
  /** Somebody reached the home page. */
  leak?(game: SiegeGame, foe: FoeKind): void;
}
type Named = { name?: Texts; does?: Texts };
type AnimalPart = Partial<Pick<Animal, 'cost' | 'dmg' | 'cd' | 'range' | 'power' | 'n' | 'wide'>> & Named;
type FoePart = Partial<Foe> & { name?: Texts };

const three = (low: number, high: number, whole = false) => list(num(low, high, whole), 3, 3);
/** Only what this animal has: a number that nothing looks at would leave the author wondering. */
function animal(a: Animal): Shape<AnimalPart> {
  const may: Record<string, Shape<any>> = { name: texts(16), does: texts(80), cost: num(1, 9999, true), dmg: three(0, 5000), cd: three(0.1, 30), range: three(1, 12) };
  if (a.power) may.power = three(0, 30);
  // A share or a speed left, or else a count or seconds.
  if (a.n) may.n = Math.max(...a.n) <= 0.9 ? three(0.05, 1) : three(1, 20, a.n.every(Number.isInteger));
  if (a.wide) may.wide = num(0.2, 5);
  return group({}, may) as Shape<AnimalPart>;
}
const each = <K extends string, T>(keys: readonly K[], of: (k: K) => Shape<T>) => group({}, Object.fromEntries(keys.map((k) => [k, of(k)]))) as unknown as Shape<Partial<Record<K, T>>>;

export const SIEGE = new ModKind({
  call: 'Siege',
  api: 1,
  parts: {
    lives: num(1, 99, true),
    animals: each<Kind, AnimalPart>(KINDS, (k) => animal(ANIMALS[k])),
    foes: each<FoeKind, FoePart>(FOE_KINDS, () => group({}, { name: texts(20), hp: num(1, 1e5), speed: num(0.1, 5), weight: num(0.1, 99), pay: num(0, 999, true), bite: num(1, 99, true), hide: num(0, 999) })),
    levels: map(group({
      name: texts(20),
      map: list(text(26), 5, 14),
      waves: list(list(group({ foe: pick(FOE_KINDS), n: num(1, 99, true) }, { gap: num(0.05, 20), wait: num(0, 90) }), 1, 8), 1, 30),
    }, { about: texts(60), tips: list(texts(100), 0, 30), money: num(0, 99999, true), hard: num(0.05, 20) }), 6, LEVELS.map((l) => l.id)),
    on: group({}, {
      wave: run<NonNullable<Rules['wave']>>(), clear: run<NonNullable<Rules['clear']>>(), second: run<NonNullable<Rules['second']>>(),
      died: run<NonNullable<Rules['died']>>(), leak: run<NonNullable<Rules['leak']>>(),
    }),
  },
  check(mod) {
    return Object.entries(mod.levels ?? {}).flatMap(([id, l]) => badMap(l.map).map((text) => ({ at: `levels.${id}.map`, text })));
  },
});
export type SiegeMod = ModOf<typeof SIEGE>;

/** What is wrong with a map drawn with letters. The first thing is enough. */
function badMap(rows: string[]): string[] {
  const cols = rows[0].length;
  if (cols < 8) return ['needs rows of 8 to 26 letters'];
  for (const [y, r] of rows.entries()) {
    if (r.length !== cols) return [`row ${y + 1} has ${r.length} letters and the first has ${cols}. All need the same`];
    const odd = /[^.>Ho#icbICB]/.exec(r);
    if (odd) return [`row ${y + 1} has "${odd[0]}". Known are . > H o # i c b I C B`];
  }
  const found = draw(rows.join('\n')), homes = rows.join('').split('H').length - 1;
  if (homes !== 1) return [`needs one H, the home page, and has ${homes}`];
  if (!found.starts.length || found.starts.length > 4) return [`needs 1 to 4 ways in, >, and has ${found.starts.length}`];
  if (found.starts.some(([x, y]) => x && y && x < cols - 1 && y < rows.length - 1)) return ['has a > that is not at the edge'];
  const level: Level = { id: '', ...found, money: 0, hard: 1, waves: [] };
  const shut = new Sim(level).paths().findIndex((p) => !p.length);
  return shut < 0 ? [] : [`has no way from the > in row ${found.starts[shut][1] + 1} to the H`];
}

const levelOf = (id: string, l: NonNullable<SiegeMod['levels']>[string], lives?: number): Level => ({
  id, ...draw(l.map.join('\n')), money: l.money ?? 300, hard: l.hard ?? 1, lives, waves: l.waves.map((w) => w.map((f) => [f.foe, f.n, f.gap ?? 1, f.wait ?? 0])),
});

/** Changes the numbers and puts the mod's levels before the game's own. Once, and only where nothing else is played. */
export function apply(mod: SiegeMod, words: Words, lang: string): void {
  const say = (t: Texts) => textIn(t, lang);
  for (const [k, part] of Object.entries(mod.animals ?? {}) as [Kind, AnimalPart][]) {
    const { name, does, ...rest } = part, was = words.animals[k];
    Object.assign(ANIMALS[k], rest);
    words.animals[k] = [name ? say(name) : was[0], does ? say(does) : was[1]];
  }
  for (const [k, part] of Object.entries(mod.foes ?? {}) as [FoeKind, FoePart][]) {
    const { name, ...rest } = part;
    Object.assign(FOES[k], rest);
    if (name) words.foes[k] = say(name);
  }
  if (mod.lives) for (const l of LEVELS) l.lives = mod.lives;
  LEVELS.unshift(...Object.entries(mod.levels ?? {}).map(([id, l]) => {
    words.levels[id] = [say(l.name), l.about ? say(l.about) : ''];
    words.tips[id] = (l.tips ?? []).map(say);
    return levelOf(id, l, mod.lives);
  }));
}

/** Runs the mod's own rules. `call` is the engine's `Door.run`. */
export class ModRules {
  constructor(private mod: SiegeMod, private call: (at: string, fn: () => void) => void, private say: (line: string) => void, private lang: string) {}

  private game(sim: Sim): SiegeGame {
    const { s } = sim, { say, lang } = this, over = () => s.phase === 'won' || s.phase === 'lost';
    return {
      get wave() { return s.wave; }, get bytes() { return s.money; }, get lives() { return s.lives; }, get foes() { return s.bugs.filter((b) => b.hp > 0).length; },
      give(n) { s.money = Math.round(within(s.money + within(n, -1e6, 1e6, 0), 0, 1e6, s.money)); },
      heal(n) { if (!over()) s.lives = Math.round(within(s.lives + within(n, -99, 99, 0), 1, 99, s.lives)); },
      send(foe, n = 1) { if (FOE_KINDS.includes(foe)) sim.send(foe, Math.round(within(n, 0, 20, 1))); },
      hit(n) { if (!over()) sim.strike(within(n, 0, 1e5, 0)); },
      say(line) { if (typeof line === 'string' || (line && typeof line === 'object')) say(String(textIn(line, lang)).slice(0, 80)); },
    };
  }
  /** After every step, before anybody else looks at what has happened: what the rules do is added to it. */
  heard(sim: Sim): void {
    const { on } = this.mod;
    if (!on) return;
    const game = this.game(sim), e = sim.events;
    // A rule that hurts may set off itself. At some point that is enough.
    for (let i = 0; i < e.length && i < 2000; i++) {
      const it = e[i];
      if (it.t === 'wave') { const { wave } = on; if (wave) this.call('on.wave', () => wave(game, it.n)); }
      else if (it.t === 'clear') { const { clear } = on; if (clear) this.call('on.clear', () => clear(game, it.n)); }
      else if (it.t === 'die' || it.t === 'fall') { const { died } = on; if (died) this.call('on.died', () => died(game, it.kind, it.t === 'fall')); }
      else if (it.t === 'leak') { const { leak } = on; if (leak) this.call('on.leak', () => leak(game, it.kind)); }
    }
    if (sim.s.phase !== 'wave' || sim.s.tick % 60) return;
    const { second } = on;
    if (second) this.call('on.second', () => second(game));
  }
}
