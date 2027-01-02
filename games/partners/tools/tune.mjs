// Looks for better weights for the computer players (`W` in src/sense.ts): sets a little to both sides of the best so far play
// in teams against it, over all three rules, and it moves towards those that do well.
// bun games/partners/tools/tune.mjs [steps] [deals for each set]   About ten seconds a step on four cores. Prints the weights, changes nothing.
import { build } from 'esbuild';
const ask = process.argv[2] === 'play' && JSON.parse(process.argv[3]);
const out = await build({ stdin: { contents: "export * from './games/partners/src/rules'; export * from './games/partners/src/bots';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, RULES, view, decide, SKILLS, W } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const names = Object.keys(W);

/** Points a hand for `a`, with the red tens and without them in every deal. */
function match(a, b, from, deals) {
  let sum = 0;
  for (let i = from; i < from + deals; i++) for (const side of [0, 1]) {
    const g = Game.deal(i * 7919 + 1, -1, RULES[i % 3]), mine = [0, 1, 2, 3].filter((p) => g.team(p) === side);
    for (let n = 0; !g.s.end && n < 1000; n++) { const p = g.s.ask; Object.assign(W, mine.includes(p) ? a : b); g.act(p, decide(view(g, p), SKILLS[1], i * 1000 + n)); }
    sum += mine.reduce((x, p) => x + g.s.end.points[p], 0) / mine.length;
  }
  return sum / deals / 2;
}
if (ask) { console.log(JSON.stringify(ask.sets.map((s) => match(s, ask.best, ask.from, ask.deals)))); process.exit(); }

const [steps = 12, deals = 1200] = process.argv.slice(2).map(Number), best = { ...W }, reach = names.map((k) => Math.max(0.03, Math.abs(W[k]) * 0.35));
const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
for (let step = 0, from = 1e6; step < steps; step++, from += deals) {
  const ways = Array.from({ length: 12 }, () => names.map(normal)), fade = 0.96 ** step;
  const gains = (await Promise.all([0, 3, 6, 9].map(async (at) => {
    const sets = ways.slice(at, at + 3).flatMap((w) => [1, -1].map((d) => Object.fromEntries(names.map((k, i) => [k, best[k] + d * fade * reach[i] * w[i]]))));
    return JSON.parse(await new Response(Bun.spawn(['bun', import.meta.path, 'play', JSON.stringify({ sets, best, from, deals })], { stdout: 'pipe', stderr: 'inherit' }).stdout).text());
  }))).flat();
  const edge = ways.map((_, i) => gains[2 * i] - gains[2 * i + 1]), size = Math.hypot(...edge) / Math.sqrt(edge.length) || 1;
  names.forEach((k, j) => { best[k] += fade * reach[j] * ways.reduce((sum, w, i) => sum + edge[i] / size * w[j], 0) / ways.length; });
  console.log(step + 1, `those around it get ${(gains.reduce((a, b) => a + b) / gains.length).toFixed(3)} a hand against it`, JSON.stringify(Object.fromEntries(names.map((k) => [k, +best[k].toFixed(3)]))));
}
