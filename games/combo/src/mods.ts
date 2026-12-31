// What a mod may change in the combo game. No page in here: the tests look at mods with it too.
import { ModKind, group, list, num, pick, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { BOSS, BOSSES, FOES, HZ, KEYS, OWN, POWER, SHOT, SKILLS, tune, type FoeKind, type Key, type Move } from './data';
import type { GameEvent, Sim } from './sim';

const KINDS = ['popup', 'video', 'banner'] as const satisfies readonly FoeKind[];
const MOVES = ['dots', 'spin', 'bars', 'lock', 'rush', 'tiles', 'rain', 'pull', 'spiral', 'call'] as const satisfies readonly Move[];
export const KIND = new ModKind({
  call: 'Combo', api: 1,
  parts: {
    hp: num(10, 1000), speed: num(60, 500), favour: num(1, 5), bot: num(0.1, 3),
    /** Seconds next to somebody who has fallen or is locked, to get ready, and between levels. */
    raise: num(0.2, 20), unlock: num(0.2, 10), prep: num(3, 120), rest: num(2, 60),
    skills: like(SKILLS), power: like(POWER), shot: like(SHOT), foes: like(FOES), boss: like(BOSS, (k) => (k === 'w' || k === 'h' ? null : undefined)),
    bosses: like(BOSSES, (k) => (k === 'moves' ? list(pick(MOVES), 1, 12) : undefined)),
    /** Who comes in the first levels, in how many seconds and with how many keycaps. The others stay as they are. */
    waves: list(group({}, { foes: group({}, { popup: num(0, 80, true), video: num(0, 40, true), banner: num(0, 20, true) }), secs: num(2, 60), keys: num(0, 40, true) }), 1, 30),
    on: hooks('start', 'second', 'level', 'boss', 'pop', 'fall', 'key', 'made'),
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  tune(m);
  for (const [table, part] of [[SKILLS, m.skills], [SHOT, m.shot], [FOES, m.foes], [BOSS, m.boss], [BOSSES, m.bosses]] as const) change(table, part);
  if (m.power) POWER.splice(0, POWER.length, ...m.power);
  if (m.waves) OWN.push(...m.waves);
}

export const RULES: Ruling<Sim, GameEvent, object> = {
  hz: HZ,
  names: (e) => (e.t === 'stage' ? ['level', e.n + 1] : e.t === 'boss' ? ['boss'] : e.t === 'pop' ? ['pop', e.kind] : e.t === 'fall' ? ['fall'] : e.t === 'key' ? ['key', e.key, e.id === 0] : e.t === 'made' ? ['made', e.combo, e.level, e.id === 0] : null),
  game: (sim) => {
    const s = () => sim.s, me = () => s().people[0], up = () => s().phase !== 'won' && s().phase !== 'lost';
    return {
      get level() { return s().stage + 1; }, get foes() { return s().foes.length; }, get hp() { return me().hp; }, get keys() { return [...me().keys]; }, get skills() { return me().skills.map((k) => k.id); },
      /** Everybody who stands. */
      heal(n: number) { if (up()) for (const p of sim.up()) sim.heal(p, amount(n, 0, 1000), 0); },
      /** Drops a keycap next to the player. */
      cap(key: Key) { if (up() && KEYS.includes(key) && s().caps.length < 60) sim.addCap(key, me().x + 50, me().y); },
      send(kind: FoeKind, n = 1) { if (up()) for (let i = Math.round(amount(n, 0, 20)); i > 0 && KINDS.includes(kind) && s().foes.length < 90; i--) sim.enter(kind); },
      /** All skills are ready at once. */
      ready() { for (const k of me().skills) k.cd = 0; },
    };
  },
};
