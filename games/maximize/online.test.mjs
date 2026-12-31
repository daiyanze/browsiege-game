import { secrets as cards, table } from '../../test/cards.mjs';
export const picks = ['badger', 'fox'];
export const { play, ends } = table('maximize');
export const opts = { level: 0, long: true };
export const secrets = cards;
