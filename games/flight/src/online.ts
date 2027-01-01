// Airplane Mode with friends: every device has the whole match, and only what is done goes over the line.
import { Rng } from '../../../shared/engine';
import { FOUR, company, type MoveGame } from '../../../shared/online';
import { one, whole as int } from '../../../shared/online/check';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { SKILLS, choose } from './bots';
import { Game, type Act, type State } from './rules';

export interface Opts { level: number; sides: number; planes: number; take: number }
/** Which numbers take a plane out of the hangar. */
export const TAKES = [[6], [5, 6], [2, 4, 6]];
/**
 * Who sits where when so many play: two sit opposite each other. With three, one of the other sides stays empty, and it is another
 * one each time, because whoever has nobody close behind wins more often.
 */
export const seatsOf = (n: number, empty = 3): number[] => (n === 3 ? [0, 1, 2, 3].filter((p) => p !== empty) : FOUR.slice(0, n).sort((a, b) => a - b));
export interface Round { g: Game; who: HeroId[]; level: number }
export const online: MoveGame<Round, Act, HeroId, Opts> = {
  seats: [1, 4],
  pick: (raw) => one(raw, CAST) ?? 'badger',
  opts: (raw) => ({ level: int(raw?.level, 0, SKILLS.length - 1) ?? 1, sides: int(raw?.sides, 2, 4) ?? 4, planes: one(raw?.planes, [2, 4]) ?? 2, take: int(raw?.take, 0, TAKES.length - 1) ?? 1 }),
  start(seed, picks, { level, sides, planes, take }) {
    const n = Math.max(sides, picks.length), rng = new Rng(seed), all = seatsOf(n, 1 + rng.int(3)), seats = (n === 3 ? rng.shuffle(all) : FOUR).slice(0, picks.length);
    return { game: { g: Game.start(rng.int(2 ** 31), { seats: [...all].sort(), planes, off: TAKES[take] }), who: company(picks, seats, 4, CAST, rng), level }, seats };
  },
  mover: ({ g }) => (g.over ? -1 : g.s.turn),
  move: ({ g }, seat, a) => g.act(seat, a),
  bot: ({ g, level }) => (g.s.die ? { do: 'go', i: choose(g, level) } : { do: 'roll' }),
  save: ({ g }) => g.s,
  load: (r, s: State) => { r.g.s = structuredClone(s); r.g.heard = null; },
  over: ({ g }) => g.over,
  check(r) { if (r?.do === 'roll') return { do: 'roll' }; const i = r?.do === 'go' ? int(r.i, 0, 3) : null; return i === null ? null : { do: 'go', i }; },
};
