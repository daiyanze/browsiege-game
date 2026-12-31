// Patch Day with a friend: each has a town, and a day of one follows a day of the other. In a fight between the two each moves its
// own troops; what one does with the ones on the map happens on that one's page, and the other's follows quietly.
import type { MoveGame } from '../../../shared/online';
import { one, whole } from '../../../shared/online/check';
import { Mind } from './ai';
import type { Act, Side } from './battle';
import { CELLS } from './hex';
import { BUILD_IDS, HEROES, KEY_IDS, RES, SLOTS, type HeroId, type Res } from './data';
import { Game, newGame, type Order, type Spot } from './rules';
import { TILES } from './world';
import { Rng } from '../../../shared/engine';

export interface Opts { hard: number }
/** An order on the map, one in a fight, the rest of a fight all at once, or to go on after it. */
export type Move = { o: Order } | { a: Act } | { do: 'finish' | 'settle' };

/** Whether two sides fight each other, and not the ones of the map. */
export const duel = (g: Game): boolean => !!g.g.fight && g.sideAt(g.g.fight.a) !== null && g.sideAt(g.g.fight.b) !== null;
export function move(g: Game, m: Move): boolean {
  if ('o' in m) return g.order(m.o);
  const b = g.battle;
  if (!b) return false;
  if ('a' in m) return b.act(m.a);
  if (m.do === 'settle') { if (b.s.over < 0) return false; g.settle(); return true; }
  if (b.s.over >= 0 || (g.g.both && duel(g))) return false;
  b.finish();
  return true;
}

const HERO = Object.keys(HEROES) as HeroId[], MOST = 9999;
const spot = (r: any): Spot | null => { const slot = whole(r?.slot, 0, SLOTS - 1), hero = r?.hero === null ? null : one(r?.hero, HERO) ?? undefined; return slot === null || hero === undefined ? null : { hero, slot }; };
function order(r: any): Order | null {
  const hero = one(r?.hero, HERO), n = whole(r?.n, 1, MOST), to = whole(r?.to, 0, TILES - 1);
  switch (r?.do) {
    case 'end': return { do: 'end' };
    case 'walk': return hero && to !== null ? { do: 'walk', hero, to } : null;
    case 'build': { const what = one(r.what, BUILD_IDS); return what && { do: 'build', what }; }
    case 'buy': { const slot = whole(r.slot, 0, 7), into = one(r.to, ['hero', 'guard'] as const); return slot !== null && n && into ? { do: 'buy', slot, n, to: into } : null; }
    case 'camp': return hero && n ? { do: 'camp', hero, n } : null;
    case 'better': { const at = spot(r); return at && { do: 'better', ...at }; }
    case 'move': { const a = spot(r.from), b = spot(r.to); return a && b ? { do: 'move', from: a, to: b, ...(r.half === true && { half: true }) } : null; }
    case 'drop': { const at = spot(r.at); return at && { do: 'drop', at }; }
    case 'hire': { const id = one(r.id, HERO); return id && { do: 'hire', id }; }
    case 'trade': { const goods = RES.filter((k) => k !== 'bytes') as Exclude<Res, 'bytes'>[], buy = one(r.buy, goods), sell = one(r.sell, goods); return !n || (!buy && !sell) ? null : { do: 'trade', n, ...(buy ? { buy } : { sell: sell! }) }; }
    case 'send': { const who = one(r.to, HERO); return who && { do: 'send', to: who }; }
    case 'choose': { const k = whole(r.n, 0, 1); return k === null ? null : { do: 'choose', n: k }; }
    default: return null;
  }
}
function act(r: any): Act | null {
  const t = whole(r?.t, 0, MOST), to = whole(r?.to, 0, CELLS - 1), from = whole(r?.from, 0, CELLS - 1), key = one(r?.key, KEY_IDS);
  switch (r?.do) {
    case 'wait': case 'guard': case 'flee': return { do: r.do };
    case 'go': return to === null ? null : { do: 'go', to };
    case 'hit': return t === null || from === null ? null : { do: 'hit', t, from };
    case 'shoot': return t === null ? null : { do: 'shoot', t };
    case 'cast': return key && { do: 'cast', key, ...(t !== null && { t }), ...(to !== null && { to }) };
    default: return null;
  }
}

const minds = new WeakMap<Game, [Mind, Mind]>();
export const online: MoveGame<Game, Move, HeroId, Opts> = {
  seats: [1, 2],
  pick: (raw) => one(raw, HERO) ?? 'badger',
  opts: (raw) => ({ hard: whole(raw?.hard, 0, 2) ?? 1 }),
  start(seed, picks, { hard }) {
    const [hero, other] = picks;
    if (!other) return { game: new Game(newGame(seed, { hero, hard })), seats: [0] };
    // There is only one of each hero: whoever came second gets another one of the same town.
    const foe = other !== hero ? other : new Rng(seed).pick(HERO.filter((h) => h !== hero && HEROES[h].side === HEROES[hero].side));
    return { game: new Game(newGame(seed, { hero, foe, both: true })), seats: [0, 1] };
  },
  mover: (g) => (g.g.over >= 0 ? -1 : g.now ?? g.g.turn),
  move: (g, _, m) => move(g, m),
  bot(g, seat) {
    if (g.battle) return g.battle.s.over >= 0 ? { do: 'settle' } : { a: g.battle.think() };
    if (!minds.has(g)) minds.set(g, [new Mind(0), new Mind(1)]);
    return { o: minds.get(g)![seat as Side].next(g) };
  },
  // Which side is at this device is nobody else's business.
  save: (g) => ({ ...g.g, human: 0 }),
  load: (g, s) => g.adopt({ ...s, human: g.g.human }),
  over: (g) => g.g.over >= 0,
  check(raw) {
    if (raw?.do === 'finish' || raw?.do === 'settle') return { do: raw.do };
    if (raw?.o) { const o = order(raw.o); return o && { o }; }
    const a = act(raw?.a);
    return a && { a };
  },
};
