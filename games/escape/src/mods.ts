// What a mod may change in the escape. No page in here: the tests look at mods with it too.
import { ModKind, num, type ModOf } from '../../../shared/engine/mods';
import { change, like } from '../../../shared/mods/like';
import { amount, hooks } from '../../../shared/mods/rules';
import type { Ruling } from '../../../shared/mods/ruled';
import { CRAWLER, GUNS, KINDS, NADE, PIN, type GunKind } from './guns';
import { HEROES, HZ, RAM, SAVINGS, TAIL } from './heroes';
import { MAP_IDS, STAGES } from './map';
import { WAY_COUNT, mapOf } from './maps';
import { BYTE, DROPS, PRICES, isItem, tune as shop, type Goods } from './shop';
import { POPUPS, tune, type GameEvent, type Sim } from './sim';
import { hyp } from '../../../shared/content/hyp';

/** What goes too fast goes through walls. */
const pace = (k: string) => (k === 'r' || k === 'zone' || k === 'post' || k === 'gate' || k === 'vents' || k === 'crash' || k === 'ring' || k === 'bridge' || k === 'rooms' || k === 'bars' || k === 'say' || k === 'rest' || k === 'look' ? null : k === 'speed' ? num(20, 420) : k === 'cap' ? num(1, 45, true) : k === 'rate' ? num(0.1, 12) : undefined);
export const KIND = new ModKind({
  call: 'Exit404', api: 1,
  parts: {
    /** Of people and of those who have turned, in dots a second. */
    speed: num(60, 420), turnedSpeed: num(20, 420), turnedHp: num(20, 6000),
    /** Seconds until somebody turns, of boarding, of getting ready and down in a hole. */
    fuse: num(2, 300), boarding: num(2, 60), prep: num(3, 120), pit: num(0.2, 10),
    /** How thick the popups come, how much longer teammates wait for their gifts, and the bytes that a turned one leaves. */
    tide: num(0.2, 9), lag: num(0.2, 20), dropTurned: num(0, 500, true),
    guns: like(GUNS, (k) => (k === 'pellets' ? num(1, 24, true) : k === 'pace' ? num(0.3, 3) : k === 'mag' ? num(1, 999, true) : undefined)), heroes: like(HEROES, (k) => (k === 'speed' || k === 'dmg' ? num(0.3, 3) : undefined)), popups: like(POPUPS, pace), stages: like(STAGES, pace),
    pin: like(PIN), crawler: like(CRAWLER, pace), nade: like(NADE), ram: like(RAM, (k) => (k === 'speed' ? num(0.5, 3) : undefined)), tail: like(TAIL, (k) => (k === 'gap' ? null : k === 'most' || k === 'links' ? num(0, 20, true) : undefined)), savings: like(SAVINGS), prices: like(PRICES), drops: like(DROPS), bytes: like(BYTE, (k) => (k === 'most' ? num(5, 300, true) : undefined)),
    on: hooks('start', 'second', 'go', 'pop', 'turned', 'floor', 'hold', 'open', 'board'),
  },
});
export function apply(m: ModOf<typeof KIND>): void {
  tune(m);
  shop(m);
  for (const [table, part] of [[GUNS, m.guns], [HEROES, m.heroes], [POPUPS, m.popups], [PIN, m.pin], [CRAWLER, m.crawler], [NADE, m.nade], [RAM, m.ram], [TAIL, m.tail], [SAVINGS, m.savings], [PRICES, m.prices], [BYTE, m.bytes]] as const) change(table, part);
  // The first four holds of every map; the longer ones go on as they are.
  for (const id of MAP_IDS) for (let way = 0; way < (id === 'jump' ? WAY_COUNT : 1); way++) {
    const { stages } = mapOf(id, way).plan;
    change(stages, m.stages?.slice(0, stages.length));
  }
  if (m.drops) DROPS.splice(0, DROPS.length, ...m.drops);
}

export const RULES: Ruling<Sim, GameEvent, object> = {
  hz: HZ,
  names: (e) => (e.t === 'go' ? (e.stage ? null : ['go']) : e.t === 'pop' ? ['pop', e.kind] : e.t === 'turned' ? ['turned', e.id === 0, e.how] : e.t === 'floor' ? ['floor'] : e.t === 'hold' || e.t === 'open' || e.t === 'board' ? [e.t, e.stage + 1] : null),
  game: (sim) => {
    // Without others at the table the player is always the first.
    const me = () => sim.s.people[0], up = () => sim.s.phase !== 'over';
    return {
      get stage() { return sim.s.stage + 1; }, get phase() { return sim.s.prep ? 'prep' : sim.s.phase; }, get human() { return me().human; }, get humans() { return sim.humans().length; }, get popups() { return sim.s.popups.length; },
      get bytes() { return me().bytes; }, get kills() { return me().kills; }, get gun() { return me().gun; }, get item() { return me().item; },
      pay(n: number) { if (up()) me().bytes = Math.round(amount(me().bytes + amount(n, -1e5, 1e5), 0, 1e5)); },
      /** A gun for the hand, or something for the pocket. */
      give(what: Goods | 'rifle') {
        const p = me();
        if (!up() || !p.human) return;
        if (isItem(what)) p.item = what;
        else if (KINDS.includes(what as GunKind)) { p.gun = what; p.ammo = GUNS[what].mag; p.reload = 0; }
      },
      /** Everybody who is after the people stands still. */
      freeze(secs: number) { if (up()) for (const z of sim.zombies()) z.ice = Math.max(z.ice, amount(secs, 0, 10)); },
      /** Everybody who is after the people and near the player is hurt. */
      hurt(n: number, r = 200) { if (up()) for (const z of sim.zombies()) if (hyp(z.x - me().x, z.y - me().y) < amount(r, 0, 2000)) sim.hurt(z, amount(n, 0, 1e4), 0, 0, me()); },
      send(n = 1) { if (up() && !sim.s.prep) for (let i = Math.round(amount(n, 0, 20)); i > 0 && sim.s.popups.length < 60; i--) sim.popup(...sim.vent()); },
    };
  },
};
