// What a solved deal is worth in byte coins: see shared/content/pay.ts. Nobody has timed people at it. The figures go by how long
// the way of the solver is (tools/balance.mjs), at some four seconds a move, and by about 200 coins a minute.
const WORTH: Record<string, number[]> = {
  klondike: [600, 750], spider: [1000, 1600, 1800], freecell: [700, 800, 800], peaks: [350], pyramid: [450, 450], golf: [300],
  yukon: [700], scorpion: [650], canfield: [700], forty: [1800], baker: [600],
};
export const solved = (game: string, mode: number): number => WORTH[game]?.[mode] ?? 500;
/** For the deal of the day, once a day in every game. */
export const DAILY = 200;
/** How many deals are remembered as paid for in each mode, the last ones. */
export const REMEMBER = 300;
