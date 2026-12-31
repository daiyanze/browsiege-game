// What a mod may change in the shooter. No page in here: the tests look at mods with it too.
import { ModKind, group, list, num, pick, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { BOMBS, BOSS, CAR, FOES, GUNS, HERO, HZ, LEVELS, MOVE, SAFE, SCORE, SLAP, TIMER, tune, type FoeId, type GunId } from './data';
import { LEVEL, type Gift } from './level';
import type { Ev, Sim } from './sim';

const KINDS = ['popup', 'wall', 'timer', 'bell', 'scrap'] as const satisfies readonly FoeId[], GIFTS = ['pistol', 'rapid', 'spread', 'beam', 'rocket', 'bombs', 'heart'] as const satisfies readonly Gift[];
/** How big somebody is belongs to the picture. */
const fit = (k: string) => (k === 'w' || k === 'h' ? null : undefined);
const waves = list(list(group({ foe: pick(KINDS) }, { side: pick(['left', 'right']), wait: num(0, 30) }), 1, 20), 1, 8);
export const KIND = new ModKind({
  call: 'Run', api: 1,
  parts: {
    lives: num(1, 99, true), heroes: like(HERO), move: like(MOVE), levels: like(LEVELS), guns: like(GUNS), bombs: like(BOMBS), foes: like(FOES, fit), car: like(CAR, fit), boss: like(BOSS, fit), slap: like(SLAP), timer: like(TIMER), safe: like(SAFE), score: like(SCORE),
    /** Who waits along the way instead of the game's own, and how high above the ground. */
    posts: list(group({ foe: pick(KINDS), x: num(900, Math.floor(LEVEL.boss.stop - 1700)) }, { y: num(0, 600) }), 0, 150),
    /** The two fights at which the view stops. */
    fights: list(waves, 2, 2),
    /** What is in the cups and boxes, in the order of the way. */
    gifts: list(pick(GIFTS), 1, 40),
    on: hooks('start', 'second', 'dead', 'hurt', 'got'),
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  tune(m);
  for (const [table, part] of [[HERO, m.heroes], [MOVE, m.move], [LEVELS, m.levels], [GUNS, m.guns], [BOMBS, m.bombs], [FOES, m.foes], [CAR, m.car], [BOSS, m.boss], [SLAP, m.slap], [TIMER, m.timer], [SAFE, m.safe], [SCORE, m.score]] as const) change(table, part);
  if (m.posts) LEVEL.posts = [...m.posts].sort((a, b) => a.x - b.x);
  m.fights?.forEach((w, i) => { LEVEL.fights[i].waves = w.map((all) => all.map((f) => [f.foe, f.side === 'left' ? -1 : 1, f.wait ?? 0])); });
  // The folders keep their friends, who are what the round is about.
  LEVEL.props.filter((p) => p.gift !== 'folder' && p.kind !== 'folder').sort((a, b) => a.x - b.x).forEach((p, i) => { if (m.gifts) p.gift = m.gifts[i % m.gifts.length]; });
}

export const RULES: Ruling<Sim, Ev, object> = {
  hz: HZ,
  names: (e) => (e.e === 'dead' ? ['dead', e.kind] : e.e === 'hurt' ? ['hurt'] : e.e === 'got' ? ['got', e.gift] : null),
  game: (sim) => {
    const s = () => sim.s, up = () => s().phase === 'play' && !(s().p.out > 0);
    return {
      get score() { return s().score; }, get hearts() { return s().p.hearts; }, get lives() { return s().p.lives; }, get kills() { return s().kills; }, get foes() { return s().foes.length; }, get x() { return s().p.x; },
      /** It cannot take the last heart. */
      heal(n: number) { if (up()) s().p.hearts = Math.round(amount(s().p.hearts + amount(n, -9, 9), 1, 9)); },
      points(n: number) { s().score = Math.round(amount(s().score + amount(n, -1e5, 1e5), 0, 1e8)); },
      gun(id: GunId) { if (up() && Object.hasOwn(GUNS, id)) { s().p.gun = id; s().p.ammo = GUNS[id].ammo; } },
      bombs(n: number) { if (up()) s().p.bombs = Math.round(amount(s().p.bombs + amount(n, -99, 99), 0, BOMBS.most)); },
      send(foe: FoeId, n = 1) { if (up() && KINDS.includes(foe) && s().foes.length < 40) sim.call(foe, Math.round(amount(n, 0, 8))); },
    };
  },
};
