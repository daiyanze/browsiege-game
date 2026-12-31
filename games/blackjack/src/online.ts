// One More Tab with friends: up to five against the bank and each other, for cookies that are for nothing. The bank sits opposite of
// everybody, and what it holds face down is known to nobody before it is turned over.
import { Rng } from '../../../shared/engine';
import { company, type TurnGame } from '../../../shared/online';
import { one, whole } from '../../../shared/online/check';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { SKILLS, STYLES, decide, type StyleId } from './bots';
import { Game, HOUSE, PLAYERS, view, type Act, type State } from './rules';

export interface Opts { level: number }
/** A person has no style, and neither has the bank. */
export type Player = { hero: HeroId; style: StyleId | '' };
export interface Table { g: Game; who: Player[]; level: number; people: number[] }
/** As one of them sees it, with themselves as seat 0. The card face down is -1. */
export interface Sight { s: State; who: Player[]; /** Nobody plays on. */ over: boolean }
/** Where people sit, so that they are not all side by side. */
const CHAIRS = [0, 4, 2, 5, 1], N = PLAYERS.length;
/** The table turned round for `me`, with the bank where it is. */
const as = (p: number, me: number) => (p < 0 || p === HOUSE.bank ? p : PLAYERS[(PLAYERS.indexOf(p) - PLAYERS.indexOf(me) + N) % N]);
const turned = <T>(me: number, list: readonly T[]): T[] => { const to: T[] = []; list.forEach((x, p) => { to[as(p, me)] = x; }); return to; };
const over = ({ g, people }: Table) => !!g.s.end && (g.over || people.every((p) => g.s.gone.includes(p)));

export const online: TurnGame<Table, Act, Sight, HeroId, Opts> = {
  seats: [1, N],
  pick: (raw) => one(raw, CAST) ?? 'badger',
  opts: (raw) => ({ level: whole(raw?.level, 0, SKILLS.length - 1) ?? 1 }),
  start(seed, picks, { level }) {
    const seats = CHAIRS.slice(0, picks.length), rng = new Rng(seed), ways = rng.shuffle([...STYLES]);
    const who = company(picks, seats, HOUSE.seats, CAST, rng).map((hero, p): Player => ({ hero, style: p === HOUSE.bank || seats.includes(p) ? '' : ways.pop()! }));
    return { game: { g: Game.start(rng.int(2 ** 31)), who, level, people: seats }, seats };
  },
  turn: ({ g: { s } }) => (s.end || s.ask < 0 ? [] : [s.ask]),
  act: ({ g }, seat, a) => g.act(seat, a),
  flow({ g }) { if (g.s.end || g.s.ask >= 0) return false; g.next(); return true; },
  bot({ g, who, level }, p) {
    const a = decide(view(g, p), who[p].style || 'steady', SKILLS[level], (Math.imul(g.s.seed, 31) ^ (g.s.dealt * 8191 + g.s.log.length * 131 + p)) | 0);
    // Never allowed to stand still, whatever a player comes up with.
    return new Game(structuredClone(g.s)).act(p, a) ? a : g.s.phase === 'bet' ? { do: 'bet', n: g.range().least } : { do: 'stand' };
  },
  view(t, me) {
    const { s } = t.g, at = (p: number) => as(p, me);
    return {
      who: turned(me, t.who), over: over(t),
      s: {
        ...s, seed: 0, shoe: [], first: at(s.first), ask: at(s.ask), stacks: turned(me, s.stacks), before: turned(me, s.before), bets: turned(me, s.bets), hands: turned(me, s.hands),
        bank: s.bank.map((c, i) => (i && !s.open ? -1 : c)), log: s.log.map((e) => ({ ...e, seat: at(e.seat) })), gone: s.gone.map(at), end: s.end && { ...s.end, back: turned(me, s.end.back), out: s.end.out.map(at) },
      },
    };
  },
  as: (_, seat, me) => as(seat, me),
  next(t) { if (!t.g.s.end || over(t)) return false; t.g.deal(); return true; },
  over,
  check(r) {
    if (['hit', 'stand', 'double', 'split'].includes(r?.do)) return { do: r.do };
    const n = r?.do === 'bet' ? whole(r.n, 1, HOUSE.seats * HOUSE.stack * 100) : null;
    return n === null ? null : { do: 'bet', n };
  },
};
