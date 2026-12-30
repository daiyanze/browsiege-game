// The cookies of a game are changed from the byte coins that all games share, and back at the end.
import { coins, leave, seatAt, setLeft, sitDown } from '../content/coins';
import { HOUSE } from './rules';

const GAME = 'blackjack';
/** What there would be to sit down with: a table that was left is paid back first. */
export const funds = (): number => coins() + (seatAt(GAME)?.left ?? 0);
export const have = coins;
/** Changes coins for one game. Gives the number of the seat, or 0 if there are not enough. */
export const buyIn = (): number => sitDown(GAME, HOUSE.stack)?.id ?? 0;
/** Whether a kept game is still paid for. The practice table is number 0, and free. */
export const holds = (id: number): boolean => !id || seatAt(GAME)?.id === id;
/** What is left, without what lies on the table: who walks away from a bet has lost it. */
export const remain = (id: number, cookies: number): void => { if (id) setLeft(GAME, id, cookies); };
/** Changes back what is left. `over` is beyond the limit of the day. */
export const cashOut = (id: number): { paid: number; over: number } => (id ? leave(GAME, id) : { paid: 0, over: 0 });
/** Gives back a seat that nobody came back to. */
export const clear = (): void => { leave(GAME); };
