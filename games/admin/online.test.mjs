import { secrets as cards, table } from '../../test/cards.mjs';
export const picks = ['badger', 'fox'];
export const { play, ends } = table('admin', ['s1', 's2']);
export const opts = { level: 0 };
export const hands = 6;
/** Beside the cards: the three on the table while nobody is the admin. */
export const secrets = (t, me, v) => [...cards(t, me, v), ...(v.s.phase === 'bid' ? v.s.kitty.filter((c) => c >= 0) : [])];
