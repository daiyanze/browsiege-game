// All In with friends: up to six at the table, for cookies that are for nothing. Everybody sees it from their own chair and knows
// only their own cards until they are turned up.
import { Rng } from '../../../shared/engine';
import { company, from, seen, type TurnGame } from '../../../shared/online';
import { one, whole } from '../../../shared/online/check';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { SKILLS, STYLES, decide, type StyleId } from './bots';
import { Game, HOUSE, view, type Act, type State } from './rules';

export interface Opts { level: number }
/** A person has no style. Whoever leaves is played for with care. */
export type Player = { hero: HeroId; style: StyleId | '' };
export interface Table { g: Game; who: Player[]; level: number; people: number[] }
/** As one of them may know it, with themselves as seat 0. A card that is not known is -1. */
export interface Sight { s: State; who: Player[]; /** Nobody plays on. */ over: boolean }
/** Where people sit, so that they are not all side by side. */
const CHAIRS = [0, 3, 1, 4, 2, 5], N = HOUSE.seats;
const over = ({ g, people }: Table) => !!g.s.end && (g.over || people.every((p) => g.s.gone.includes(p)));

export const online: TurnGame<Table, Act, Sight, HeroId, Opts> = {
  seats: [1, N],
  pick: (raw) => one(raw, CAST) ?? 'badger',
  opts: (raw) => ({ level: whole(raw?.level, 0, SKILLS.length - 1) ?? 1 }),
  start(seed, picks, { level }) {
    const seats = CHAIRS.slice(0, picks.length), rng = new Rng(seed), ways = rng.shuffle(Object.keys(STYLES) as StyleId[]);
    const who = company(picks, seats, N, CAST, rng).map((hero, p): Player => ({ hero, style: seats.includes(p) ? '' : ways.pop()! }));
    return { game: { g: Game.start(rng.int(2 ** 31)), who, level, people: seats }, seats };
  },
  turn: ({ g: { s } }) => (s.end || s.ask < 0 ? [] : [s.ask]),
  act: ({ g }, seat, a) => g.act(seat, a),
  flow({ g }) { if (g.s.end || g.s.ask >= 0) return false; g.next(); return true; },
  bot({ g, who, level }, p) {
    const a = decide(view(g, p), STYLES[who[p].style || 'rock'], SKILLS[level], (Math.imul(g.s.seed, 31) ^ (g.s.hand * 8191 + g.s.log.length * 131 + p)) | 0);
    // Never allowed to stand still, whatever a player comes up with.
    return new Game(structuredClone(g.s)).act(p, a) ? a : { do: 'call' };
  },
  view(t, me) {
    const { g, who } = t, { s } = g, at = (p: number) => seen(p, me, N);
    return {
      who: from(me, who), over: over(t),
      s: {
        ...s, seed: 0, deck: [], button: at(s.button), ask: at(s.ask), stacks: from(me, s.stacks), before: from(me, s.before), bets: from(me, s.bets), put: from(me, s.put),
        folded: from(me, s.folded), faced: from(me, s.faced), seen: from(me, s.seen), gone: s.gone.map(at), log: s.log.map((e) => ({ ...e, seat: at(e.seat) })),
        hole: from(me, s.hole.map((h, p) => (p === me || (s.open && g.live.includes(p)) ? h : h.map(() => -1)))),
        end: s.end && { ...s.end, out: s.end.out.map(at), pots: s.end.pots.map((p) => ({ ...p, seats: p.seats.map(at), won: p.won.map(at) })) },
      },
    };
  },
  as: (_, seat, me) => seen(seat, me, N),
  next(t) { if (!t.g.s.end || over(t)) return false; t.g.deal(); return true; },
  over,
  check(r) {
    if (r?.do === 'fold' || r?.do === 'call') return { do: r.do };
    const to = r?.do === 'raise' ? whole(r.to, 1, N * HOUSE.stack) : null;
    return to === null ? null : { do: 'raise', to };
  },
};
