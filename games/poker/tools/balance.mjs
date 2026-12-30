// Whole tournaments between computer players: who wins, how long it takes, and how everybody plays.
// bun games/poker/tools/balance.mjs [tournaments] [skill] [rock,hunter,caller,liar,reader,reader:2]   (a style may have a skill of its own)
import { build } from 'esbuild';
import { from, tell } from '../../../tools/auto/tell.mjs';
const [n = 100, skill = 1, who = 'rock,hunter,caller,liar,reader,reader'] = process.argv.slice(2);
const out = await build({ stdin: { contents: "export * from './games/poker/src/rules'; export * from './games/poker/src/bots';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, HOUSE, view, decide, SKILLS, STYLES } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].contents).toString('base64'));
const names = who.split(',');
const sum = names.map(() => ({ won: 0, place: 0, hands: 0, came: 0, raised: 0, bets: 0, calls: 0, folds: 0 }));
const hands = []; let acts = 0, slow = 0, shown = 0, all = 0;
for (let t = from; t < from + +n; t++) {
  const g = Game.start(t * 7919 + 1), at = (seat) => (seat + t) % names.length;
  for (;;) {
    for (let k = 0; !g.s.end; k++) {
      if (k > 400) throw new Error(`tournament ${t}, hand ${g.s.hand} never ends`);
      const p = g.s.ask;
      if (p < 0) { g.next(); continue; }
      const [style, own] = names[at(p)].split(':'), began = performance.now();
      const a = decide(view(g, p), STYLES[style], SKILLS[own ?? skill], t * 1e5 + g.s.hand * 100 + k);
      slow = Math.max(slow, performance.now() - began); acts++;
      if (!g.act(p, a)) throw new Error(`not allowed: ${JSON.stringify(a)} ${JSON.stringify(g.can(p))}`);
    }
    all++; if (g.s.end.shown) shown++;
    if (g.s.stacks.reduce((a, b) => a + b) !== HOUSE.seats * HOUSE.stack) throw new Error(`Cookies are missing in tournament ${t}, hand ${g.s.hand}`);
    if (g.over) break;
    g.deal();
  }
  hands.push(g.s.hand);
  for (let p = 0; p < 6; p++) { const s = sum[at(p)], place = g.place(p); s.place += place; if (place === 1) s.won++; for (const k in g.s.seen[p]) s[k] += g.s.seen[p][k]; }
}
hands.sort((a, b) => a - b);
console.table(sum.map((s, i) => ({ who: names[i], 'won %': +(s.won / n * 100).toFixed(1), place: +(s.place / n).toFixed(2), 'came %': +(s.came / s.hands * 100).toFixed(0), 'raised %': +(s.raised / s.hands * 100).toFixed(0), 'bets per call': +(s.bets / s.calls).toFixed(1), 'folds %': +(s.folds / (s.folds + s.calls + s.bets) * 100).toFixed(0) })));
console.log(`hands: half end by ${hands[hands.length >> 1]}, the longest ${hands.at(-1)}; ${(acts / all).toFixed(1)} decisions a hand, ${(shown / all * 100).toFixed(0)}% shown; slowest decision ${slow.toFixed(0)} ms`);
tell({ games: +n, hands: hands.reduce((a, b) => a + b, 0), most: { max: hands.at(-1) }, seats: Object.fromEntries(sum.map((s, i) => [`${i} ${names[i]}`, { n: +n, won: s.won, came: s.came, hands: s.hands }])) });
