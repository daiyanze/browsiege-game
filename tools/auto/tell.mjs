// What a balance script shares with tools/auto/run.mjs.
// FROM=40 leaves out the first forty seeds, so that one long run can be split over several cores.
export const from = +process.env.FROM || 0;
/** Hands plain counts to the runner. Lots of one run are put together by adding up, so hand over sums, never averages. */
export const tell = (counts) => { if (process.env.TELL) console.log('@@' + JSON.stringify(counts)); };
