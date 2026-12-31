// Whole games of twenty-one between computer players: who wins, how long it takes, and what the bank keeps.
// bun games/blackjack/tools/balance.mjs [games] [level] [miser,steady,gambler,copycat,reader:2]   (a style may have a level of its own)
import { build } from 'esbuild';
import { from, tell } from '../../../tools/auto/tell.mjs';
const [n = 300, skill = 1, who = 'miser,steady,gambler,copycat,reader'] = process.argv.slice(2);
const out = await build({ stdin: { contents: "export * from './games/blackjack/src/rules'; export * from './games/blackjack/src/bots';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, HOUSE, PLAYERS, view, decide, SKILLS } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const names = who.split(','), sum = names.map(() => ({ won: 0, place: 0, bet: 0, got: 0, first: 0 })), dealt = [];
let acts = 0, slow = 0, ties = 0, early = 0;
for (let t = from; t < from + +n; t++) {
  const g = Game.start(t * 7919 + 1), at = (p) => (PLAYERS.indexOf(p) + t) % names.length;
  for (;;) {
    for (let k = 0; !g.s.end; k++) {
      if (k > 300) throw new Error(`game ${t}, hand ${g.s.hand} never ends`);
      const p = g.s.ask;
      if (p < 0) { g.next(); continue; }
      const [style, own] = names[at(p)].split(':'), began = performance.now(), a = decide(view(g, p), style, SKILLS[own ?? skill], t * 1e5 + g.s.dealt * 100 + k);
      slow = Math.max(slow, performance.now() - began); acts++;
      if (!g.act(p, a)) throw new Error(`not allowed: ${JSON.stringify(a)}`);
    }
    for (const p of PLAYERS) { const s = sum[at(p)]; s.got += g.s.end.back[p]; s.bet += g.s.hands[p].reduce((a, h) => a + h.bet, 0); }
    if (g.s.end.tie) ties++;
    if (g.s.stacks.some((x) => x < 0 || x !== Math.floor(x))) throw new Error(`broken cookies in game ${t}`);
    if (g.over) break;
    if (g.s.dealt > 200) throw new Error(`game ${t} never ends`);
    g.deal();
  }
  dealt.push(g.s.dealt); if (g.s.hand < HOUSE.every * 4) early++;
  for (const p of PLAYERS) { const s = sum[at(p)], place = g.place(p); s.place += place; if (place === 1) s.won++; if (place === PLAYERS.length) s.first++; }
}
dealt.sort((a, b) => a - b);
console.table(sum.map((s, i) => ({ who: names[i], 'won %': +(s.won / n * 100).toFixed(1), place: +(s.place / n).toFixed(2), 'first out %': +(s.first / n * 100).toFixed(0), 'gain per 100 bet': +((s.got / s.bet - 1) * 100).toFixed(1) })));
console.log(`hands: half end by ${dealt[dealt.length >> 1]}, from ${dealt[0]} to ${dealt.at(-1)}; ${(early / n * 100).toFixed(0)}% before the last cut, ${(ties / n * 100).toFixed(0)}% with a tie; ${(acts / dealt.reduce((a, b) => a + b)).toFixed(1)} decisions a hand, slowest ${slow.toFixed(0)} ms`);
tell({ games: +n, hands: dealt.reduce((a, b) => a + b, 0), bet: sum.reduce((a, s) => a + s.bet, 0), got: sum.reduce((a, s) => a + s.got, 0), most: { max: dealt.at(-1) }, seats: Object.fromEntries(sum.map((s, i) => [`${i} ${names[i]}`, { n: +n, won: s.won }])) });
