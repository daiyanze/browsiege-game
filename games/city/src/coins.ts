// What the open world and the popup tide pay in byte coins: see shared/content/pay.ts. The money of the city (◈) and the bytes of a
// tide are something else and stay where they are. Passers-by and moderators pay nothing.
export const CITY_COINS = { mission: 60, chapter: 60, gang: 3 };
/** Later waves are longer and harder. */
export const waveCoins = (wave: number): number => 40 + 3 * wave;
export const TIDE_COINS = { special: 10, boss: 100, won: 600 };
