// The computer plays both sides: who wins, how long it takes and how the armies grow.
// bunx esbuild tools/patch/balance.ts --bundle --format=esm --outfile=/tmp/balance.mjs && bun /tmp/balance.mjs [games] [level] [first one, or talk]
import { HEROES, type HeroId } from '../../src/patch/data';
import { Mind } from '../../src/patch/ai';
import { Game, newGame, powerOf } from '../../src/patch/rules';
declare const process: { argv: string[] };
const games = +(process.argv[2] ?? 24), hard = +(process.argv[3] ?? 1), talk = process.argv[4] === 'talk', from = talk ? 0 : +(process.argv[4] ?? 0);
const tally: Record<string, [number, number]> = {}, days: number[] = [];
const mark = (k: string, won: boolean) => { const t = (tally[k] ??= [0, 0]); t[1]++; if (won) t[0]++; };
const ids = Object.keys(HEROES) as HeroId[], t0 = Date.now();
let open = 0;
for (let i = from; i < from + games; i++) {
  const hero = ids[i % 8], foes = ids.filter((h) => HEROES[h].side !== HEROES[hero].side), human = (i >> 3) % 2 === 0 ? 0 : 1;
  const game = new Game(newGame(500 + i * 37, { hero, hard, human, foe: foes[(i >> 2) % 4] })), minds = [new Mind(0), new Mind(1)];
  let day = 0, n = 0;
  while (game.g.over < 0 && game.g.day < 150) {
    if (game.battle) { game.battle.finish(); game.settle(); continue; }
    const m = minds[game.g.turn], o = m.next(game);
    if (!game.order(o)) { if (talk && n++ < 20) console.log('  refused', JSON.stringify(o)); }
    if (talk) for (const e of game.news) if (['take', 'beaten', 'town', 'level'].includes(e.k)) console.log(game.g.day, game.g.turn, JSON.stringify(e).slice(0, 150));
    game.news = [];
    if (talk && game.g.day !== day && game.g.day % 7 === 0) { day = game.g.day; for (const s of [0, 1] as const) console.log(`day ${day} side ${s} ${game.g.players[s].town} res ${Object.values(game.g.players[s].res)} built ${game.town(s)[0]?.built} | ${game.mine(s).map((h) => `${h.id}${h.level} ${Math.round(powerOf(h.army))} @${h.at % 44},${Math.floor(h.at / 44)}`).join('; ')}`); }
  }
  if (game.g.over < 0) { open++; continue; }
  const won = game.g.over === human;
  days.push(game.g.won); mark('player', won); mark(`side ${game.g.over}`, true); mark(game.g.players[human].town, won); mark(game.g.players[1 - human].town, !won); mark(hero, won); mark(foes[(i >> 2) % 4], !won);
}
days.sort((a, b) => a - b);
console.log(Object.entries(tally).map(([k, [w, n]]) => `${k} ${w}/${n}`).join('  '));
console.log(`days ${days[0]} ${days[days.length >> 1]} ${days[days.length - 1]}, not decided ${open}, ${((Date.now() - t0) / games / 1000).toFixed(2)} s each`);
