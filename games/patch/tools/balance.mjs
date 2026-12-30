// The computer plays both sides: who wins, how long it takes, and what the player's side makes in byte coins.
// bun games/patch/tools/balance.mjs [games] [level 0-2] [turns: the two sides take turns at being first | still: the player only ends its days]
import { build } from 'esbuild';
import { from, purse, tell } from '../../../tools/auto/tell.mjs';
const res = await build({ stdin: { contents: "export * from './games/patch/src/rules';export * from './games/patch/src/data';export * from './games/patch/src/ai';export * from './games/patch/src/coins'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, newGame, Mind, HEROES, made, prize } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
const [n = 24, hard = 1, how = ''] = process.argv.slice(2);
const ids = Object.keys(HEROES), t0 = Date.now(), pay = purse();
const told = { rounds: 0, won: 0, first: 0, stuck: 0, days: 0, secs: 0, longest: { max: 0 }, shortest: { min: 999 }, towns: {}, heroes: {} };
const mark = (o, k, won) => { const t = (o[k] ??= { n: 0, won: 0 }); t.n++; t.won += +won; };
/** Seconds that a person takes, guessed: for a walk, for something in the town, for an order in a fight, to see one of the others hit, and for a day of the other side. */
const TIME = { walk: 4, town: 3, blow: 3, foe: 0.8, day: 5 };
for (let i = from; i < from + +n; i++) {
  const hero = ids[i % 8], foes = ids.filter((h) => HEROES[h].side !== HEROES[hero].side), foe = foes[(i >> 2) % 4], me = how === 'turns' && (i >> 3) % 2 ? 1 : 0;
  const game = new Game(newGame(500 + i * 37, { hero, hard: +hard, human: me, foe })), minds = [new Mind(0), new Mind(1)];
  let secs = 0;
  while (game.g.over < 0 && game.g.day < 150) {
    const mine = game.g.turn === me;
    if (game.battle) {
      const { a, b } = game.g.fight, side = (p) => (p.hero ? game.hero(p.hero).side : p.town !== undefined ? game.townAt(p.town).side : -1), at = side(a) === me ? 0 : side(b) === me ? 1 : -1;
      if (at < 0) game.battle.finish(); else while (game.battle.s.over < 0) { secs += game.battle.now.side === at ? TIME.blow : TIME.foe; if (!game.battle.act(game.battle.think())) game.battle.act({ do: 'guard' }); }
      game.settle();
      continue;
    }
    const o = mine && how === 'still' && !game.g.ask.length ? { do: 'end' } : minds[game.g.turn].next(game);
    if (mine) secs += o.do === 'walk' ? TIME.walk : o.do === 'end' ? TIME.day : TIME.town;
    game.order(o);
    game.news = [];
  }
  told.rounds++;
  if (game.g.over < 0) { told.stuck++; continue; }
  const won = game.g.over === me, d = game.g.won;
  told.won += +won; told.first += +(game.g.over === 0); told.days += d; told.secs += secs;
  told.longest.max = Math.max(told.longest.max, d); told.shortest.min = Math.min(told.shortest.min, d);
  mark(told.towns, game.g.players[me].town, won); mark(told.towns, game.g.players[1 - me].town, !won);
  mark(told.heroes, hero, won); mark(told.heroes, foe, !won);
  pay.add(won ? 'won' : 'lost', made(game.g) + prize(game.g), secs);
}
const share = (o) => Object.entries(o).map(([k, t]) => `${k} ${t.won}/${t.n}`).join('  '), done = told.rounds - told.stuck;
console.log(`level ${hard} ${how}: the player wins ${told.won}/${done}, whoever is first ${told.first}/${done}, not decided ${told.stuck}\n${share(told.towns)}  |  ${share(told.heroes)}`);
console.log(`${(told.days / done).toFixed(0)} days (${told.shortest.min} to ${told.longest.max}), about ${(told.secs / done / 60).toFixed(0)} minutes; coins a minute: ${Object.entries(pay.sum).map(([k, e]) => `${k} ${((e.coins / e.secs) * 60).toFixed(0)} (${(e.coins / e.n).toFixed(0)} a round)`).join(', ')}; ${((Date.now() - t0) / told.rounds / 1000).toFixed(2)} s each`);
tell({ pay: pay.sum, ...told });
