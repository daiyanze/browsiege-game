// Where the cookies of a game come from and go to. For now everybody just gets them; the wallet that all games share will be asked here.
import { HOUSE } from './rules';

/** Asks for what one game costs. Gives what somebody sits down with, or 0 if they cannot. */
export const buyIn = (): number => HOUSE.stack;
/** Hands back what is left, once for each game that was bought. */
export const cashOut = (_cookies: number): void => {};
