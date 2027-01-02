// Whose Side with friends: up to four at the table. Everybody sees it from their own chair and knows only their own cards.
import { Rng } from '../../../shared/engine';
import { FOUR, company, from, seen, type TurnGame } from '../../../shared/online';
import { one, whole } from '../../../shared/online/check';
import { CAST, type HeroId } from '../../../shared/content/cast';
import { Mind, SKILLS } from './bots';
import { Game, RULES, isPublic, view, type Act, type Phase, type Rule, type Said, type State } from './rules';

export interface Opts { level: number; rule: Rule }
export interface Table { g: Game; who: HeroId[]; level: number; rule: Rule; chance: Rng }
/** As one of them may know it, with themselves as seat 0. A card or a holder that is not known is -1. */
export interface Sight { s: State; who: HeroId[] }
/** What the others are told while somebody is asked something that is nobody else's business. */
const COVER: Partial<Record<Phase, Phase>> = { fork: 'play', hook: 'play', yield: 'raise' };

const mind = new Mind();
export const online: TurnGame<Table, Act, Sight, HeroId, Opts> = {
  seats: [1, 4],
  pick: (raw) => one(raw, CAST) ?? 'badger',
  opts: (raw) => ({ level: whole(raw?.level, 0, SKILLS.length - 1) ?? 1, rule: one(raw?.rule, RULES) ?? 'classic' }),
  start(seed, picks, { level, rule }) {
    const seats = FOUR.slice(0, picks.length), chance = new Rng(seed);
    return { game: { g: Game.deal(chance.int(2 ** 31), -1, rule), who: company(picks, seats, 4, CAST, chance), level, rule, chance }, seats };
  },
  turn: ({ g: { s } }) => (s.end ? [] : [s.ask]),
  act: ({ g }, seat, a) => g.act(seat, a),
  bot: ({ g, level }, p) => mind.ask(g, p, SKILLS[level])!,
  ready: ({ g, level }, p) => mind.ask(g, p, SKILLS[level], 6) !== null,
  /** Who could have shown, doubled or cut in and did not. */
  quiet({ g: { s } }) { const e = s.log[s.log.length - 1], said = e?.act === 'lead' ? s.log[s.log.length - 2] : e; return !!said && !isPublic(said); },
  view({ g, who }, me) {
    const { s } = g, at = (p: number) => seen(p, me, 4), turned = <T extends { seat: number }>(x: T): T => ({ ...x, seat: at(x.seat) }), secret = s.phase !== 'play' && !s.end && s.ask !== me;
    const reds = s.end ? s.reds : view(g, me).reds;
    return {
      who: from(me, who),
      s: {
        ...s, seed: 0, reds: [at(reds[0]), at(reds[1])], phase: secret ? COVER[s.phase] ?? s.phase : s.phase, ask: secret ? -1 : at(s.ask), queue: [], first: at(s.first),
        hands: from(me, s.hands).map((h, i) => (i && !s.end ? h.map(() => -1) : h)),
        top: s.top && turned(s.top), called: s.called && turned(s.called), out: s.out.map(at), beat: from(me, s.beat).map((b) => from(me, b)), met: from(me, s.met),
        log: s.log.filter((e: Said) => isPublic(e) || e.seat === me).map(turned), end: s.end && { ...s.end, won: s.end.won.map(at), caught: s.end.caught.map(at), points: from(me, s.end.points) },
      },
    };
  },
  as: (_, seat, me) => seen(seat, me, 4),
  next(t) {
    const { end, first, out } = t.g.s;
    if (!end) return false;
    t.g = Game.deal(t.chance.int(2 ** 31), end.gave ? first : out[0], t.rule);
    return true;
  },
  // One hand after the other, as long as they like.
  over: () => false,
  check(r) {
    if (['no', 'show', 'raise', 'yield', 'fork', 'hook'].includes(r?.do)) return { do: r.do };
    return (r?.do === 'play' || r?.do === 'call') && Array.isArray(r.cards) && r.cards.length > 0 && r.cards.length < 14 && r.cards.every((c: unknown) => whole(c, 0, 51) !== null) ? { do: r.do, cards: [...r.cards] } : null;
  },
};
