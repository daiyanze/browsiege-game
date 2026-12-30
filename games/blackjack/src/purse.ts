// The cookies of a game come out of the purse that all games share, and go back into it at the end.
import { coins, cookies, leave, seatAt, setLeft, sitDown, toCoins, topUp, watchCoins } from '../../../shared/content/coins';
import { HOUSE } from './rules';

const GAME = 'blackjack';
export { coins, cookies, toCoins, watchCoins };
/** What there would be to sit down with: a table that was left is paid back first. */
export const funds = (): number => coins() + cookies() + (seatAt(GAME)?.left ?? 0);
/** How many coins will be changed because the cookies do not reach. null: they do not reach either. */
export const missing = (): number | null => topUp(GAME, HOUSE.stack);
/** Takes the cookies for one game. Gives the number of the seat, or 0 if there are not enough. */
export const buyIn = (): number => sitDown(GAME, HOUSE.stack)?.id ?? 0;
/** Whether a kept game is still paid for. The practice table is number 0, and free. */
export const holds = (id: number): boolean => !id || seatAt(GAME)?.id === id;
/** What is left, without what lies on the table: who walks away from a bet has lost it. */
export const remain = (id: number, left: number): void => { if (id) setLeft(GAME, id, left); };
/** Takes back what is left. `over` is beyond the limit of the day. */
export const cashOut = (id: number): { paid: number; over: number } => (id ? leave(GAME, id) : { paid: 0, over: 0 });
/** Gives back a seat that nobody came back to. */
export const clear = (): void => { leave(GAME); };
