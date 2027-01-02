// What a balance script shares with tools/auto/run.mjs.
// FROM=40 leaves out the first forty seeds, so that one long run can be split over several cores.
export const from = +process.env.FROM || 0;
/** Hands plain counts to the runner. Lots of one run are put together by adding up, so hand over sums, never averages. */
export const tell = (counts) => { if (process.env.TELL) console.log('@@' + JSON.stringify(counts)); };
/**
 * Counts the byte coins that the player's stand-in would have made, at normal difficulty. `end`: won, lost or draw. Hand `sum` over
 * as `pay`: the runner tells how many coins a minute that is. `tenths` are the figures of the game's src/coins.ts.
 */
export const purse = () => {
  const sum = {};
  return { sum, add(end, tenths, secs) { const e = (sum[end] ??= { n: 0, coins: 0, secs: 0 }); e.n++; e.coins += tenths / 10; e.secs += secs; } };
};
/**
 * What the player's stand-in brings along from the lobby, to see how much it changes: `KIT=burger,dice,cactus`, or `KIT=most` for
 * as much of everything as a game allows, which is more than anybody can carry. Without it, nothing.
 */
export const kitOf = (kind, goods) => (process.env.KIT === 'most' ? Object.fromEntries(Object.entries(kind.def.stats).map(([k, s]) => [k, s.most])) : kind.sum((process.env.KIT ?? '').split(',').flatMap((id) => goods.filter((g) => g.id === id))));
