// What a balance script shares with tools/auto/run.mjs.
// FROM=40 leaves out the first forty seeds, so that one long run can be split over several cores.
export const from = +process.env.FROM || 0;
/** Hands plain counts to the runner. Lots of one run are put together by adding up, so hand over sums, never averages. */
export const tell = (counts) => { if (process.env.TELL) console.log('@@' + JSON.stringify(counts)); };
/**
 * Counts the byte coins that the player's stand-in would have made, at normal difficulty. `end`: won, lost or draw. Hand `sum` over
 * as `pay`: the runner tells how many coins a minute that is.
 */
export const purse = () => {
  const sum = {};
  return { sum, add(end, coins, secs) { const e = (sum[end] ??= { n: 0, coins: 0, secs: 0 }); e.n++; e.coins += coins; e.secs += secs; } };
};
