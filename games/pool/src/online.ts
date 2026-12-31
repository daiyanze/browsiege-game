// Empty the Bin with a friend: two at one table, and whoever comes third waits for the next match. Everybody sees all of it, so
// nothing is hidden. A shot is played on both devices at once, and where the balls lie in the end is what the first device says.
import { Rng } from '../../../shared/engine';
import { company, from, seen, type TurnGame } from '../../../shared/online';
import { num, one, whole } from '../../../shared/online/check';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { pick, think, type Plan } from './bots';
import { KINDS, RACES, STEEP, type Kind } from './data';
import type { Shot } from './physics';
import { Match, type News, type Option, type State } from './rules';

export interface Opts { kind: Kind; race: number; reds: number; level: number }
export type Act = { do: 'shoot'; shot: Shot; push: boolean; /** Which colour is meant. */ call: number; /** Where the white one was put first. */ at: [number, number] | null } | { do: 'choose'; o: Option } | { do: 'give' };
export interface Table { m: Match; who: HeroId[]; level: number; rng: Rng }
/** As one of them sees it, with themselves as number 0. */
export interface Sight { s: State; news: News[]; who: HeroId[] }
const OPTIONS: Option[] = ['accept', 'back', 'mine', 'theirs', 'place', 'spot', 'break', 'play', 'again', 'replay'];
const turned = <T>(me: number, two: [T, T]) => from(me, two) as [T, T];

export const online: TurnGame<Table, Act, Sight, HeroId, Opts> = {
  seats: [1, 2],
  patience: 60000,
  pick: (raw) => one(raw, CAST) ?? 'badger',
  opts(raw) { const kind = one(raw?.kind, KINDS) ?? 'nine'; return { kind, race: one(raw?.race, RACES[kind]) ?? RACES[kind][0], reds: raw?.reds === 6 ? 6 : 15, level: whole(raw?.level, 0, 2) ?? 1 }; },
  start(seed, picks, { kind, race, reds, level }) {
    const seats = [0, 1].slice(0, picks.length), rng = new Rng(seed);
    return { game: { m: Match.start({ kind, race, reds, seed: rng.int(2 ** 31) }), who: company(picks, seats, 2, CAST, rng), level, rng }, seats };
  },
  turn: ({ m: { s } }) => (s.phase === 'aim' || s.phase === 'choose' ? [s.turn] : []),
  act({ m }, seat, a) {
    const { s } = m;
    if (s.turn !== seat || (s.phase !== 'aim' && s.phase !== 'choose')) return false;
    if (a.do === 'give') { m.concede(seat); return true; }
    if (a.do === 'choose') { if (s.phase !== 'choose' || !s.options.includes(a.o)) return false; m.choose(a.o); return true; }
    if (s.phase !== 'aim') return false;
    if (a.at) m.place(...a.at);
    if (a.call) m.call(a.call);
    m.play(a.shot, a.push);
    return true;
  },
  bot({ m, level, rng }) {
    if (m.s.phase === 'choose') return { do: 'choose', o: pick(m, level) };
    const mind = think(m, level, rng);
    let r: IteratorResult<undefined, Plan>;
    do r = mind.next(); while (!r.done);
    return { do: 'shoot', ...r.value };
  },
  view({ m: { s, news }, who }, me) {
    const at = (p: number) => seen(p, me, 2);
    return {
      who: from(me, who),
      news: news.map((e) => (e.n === 'foul' ? { ...e, by: at(e.by) } : 'who' in e ? { ...e, who: at(e.who) } : e)),
      s: {
        ...s, rng: 0, breaker: at(s.breaker), turn: at(s.turn), winner: at(s.winner), frames: turned(me, s.frames), potted: turned(me, s.potted), fouls: turned(me, s.fouls),
        groups: turned(me, s.groups), score: turned(me, s.score), best: turned(me, s.best),
      },
    };
  },
  as: (_, seat, me) => seen(seat, me, 2),
  next({ m }) { if (m.s.phase !== 'frame') return false; m.nextFrame(); return true; },
  over: ({ m }) => m.s.phase === 'match',
  check(r) {
    if (r?.do === 'give') return { do: 'give' };
    if (r?.do === 'choose') { const o = one(r.o, OPTIONS); return o && { do: 'choose', o }; }
    const { angle, force, side, high, lift } = r?.do === 'shoot' && r.shot ? r.shot : {} as Record<string, unknown>, all = [num(angle, -1e4, 1e4), num(force, 0, 1), num(side, -1, 1), num(high, -1, 1)] as number[];
    if (all.includes(null as never)) return null;
    const x = num(r.at?.[0], -3, 3), y = num(r.at?.[1], -3, 3);
    return { do: 'shoot', shot: { angle: all[0], force: all[1], side: all[2], high: all[3], lift: num(lift, 0, STEEP) ?? 0 }, push: r.push === true, call: whole(r.call, 1, 21) ?? 0, at: x === null || y === null ? null : [x, y] };
  },
};
