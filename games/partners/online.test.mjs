import { secrets as cards, table } from '../../test/cards.mjs';
export const picks = ['badger', 'fox'];
export const { play, ends } = table('partners');
export const opts = { level: 0, rule: 'even' };
export const hands = 12;
/** Beside the cards: who holds the red tens, who is being asked, and who kept quiet about what. */
export const secrets = (t, me, v) => [
  ...cards(t, me, v),
  ...(v.s.end || v.s.open ? [] : v.s.reds.filter((p, i) => p > 0 && !v.s.seen[i]).map((p) => 'red ten at ' + p)),
  ...(v.s.phase !== 'play' && !v.s.end && v.s.ask > 0 ? ['who is asked'] : []),
  ...v.s.log.filter((e) => e.seat && e.act === 'no' && e.phase !== 'play').map(() => 'a quiet no'),
];
