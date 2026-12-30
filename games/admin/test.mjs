// The card game of one against two: the rules on their own, then the page.
// Needs `bun build.mjs --admin` first. `rules` or `page` runs one part.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

mkdirSync('test/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/admin/src/rules'; export * from './games/admin/src/bots';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, read, readings, beats, view, decide, hints, rounds, chance, SKILLS, RANKS, combos } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
/** "10h 9s": hearts, diamonds, spades, clubs. GJ and CJ are the jokers. */
const cards = (t) => (t ? t.split(' ').map((x) => (x === 'GJ' ? 52 : x === 'CJ' ? 53 : RANKS.indexOf(x.slice(0, -1)) * 4 + 'hdsc'.indexOf(x.slice(-1)))) : []);
const kind = (t) => read(cards(t))?.kind ?? null;
const over = (a, b) => !!read(cards(a), read(cards(b)));
/** Hands for three, past the bidding. The kitty is part of the first hand already. */
function table(hands, admin = 0, bid = 1) { const g = Game.of(hands.map(cards), [], admin); g.act(admin, { do: 'bid', n: bid }); while (g.s.phase === 'bid') g.act(g.s.ask, { do: 'no' }); return g; }
const lay = (g, p, t) => g.act(p, { do: 'play', cards: cards(t) });
const no = (g, p) => g.act(p, { do: 'no' });

if (part('rules')) {
  const g = Game.deal(5);
  check('54 cards, 17 each and three over', new Set([...g.s.hands.flat(), ...g.s.kitty]).size === 54 && g.s.hands.every((h) => h.length === 17) && g.s.kitty.length === 3);
  const is = { '3h': 'single', 'CJ': 'single', '3h 3s': 'pair', 'GJ CJ': 'rocket', '3h 3s 3d': 'three', '2h 2s 2d': 'three', '3h 3s 3d CJ': 'three1', '3h 3s 3d 4h 4s': 'three2', '3h 3s 3d 3c': 'bomb', '3h 4s 5s 6h 7d': 'run', '10h Js Qs Kh Ad': 'run', '3h 3s 4h 4s 5h 5s': 'runs',
    '3h 3s 3d 4h 4s 4d': 'plane', '3h 3s 3d 4h 4s 4d 9h GJ': 'plane1', '3h 3s 3d 4h 4s 4d 9h 9s': 'plane1', '3h 3s 3d 4h 4s 4d 9h 9s 2h 2s': 'plane2', '9h 9s 9d 9c 3h 5s': 'four1', '9h 9s 9d 9c 5h 5s': 'four1', '9h 9s 9d 9c 5h 5s 2h 2s': 'four2' };
  const wrong = Object.entries(is).filter(([t, k]) => kind(t) !== k);
  check('kinds', !wrong.length, wrong.map(([t]) => `${t}: ${kind(t)}`).join(', '));
  const not = ['3h 4s', '3h 3s 4h', '3h 4s 5s 6h', 'Jh Qs Ks Ah 2d', '3h 3s 4h 4s', 'Kh Ks Ah As 2h 2s', 'Ah As Ad 2h 2s 2d', '3h 3s 3d GJ CJ', '9h 9s 9d 9c GJ CJ', '3h 3s 3d 4h 4s 4d 9h', '9h 9s 9d 9c 8h 8s 8d 8c', '3h 3s 3d 3c 4h', '3h 3s 3d 4h 4s 4d 9h 9s 5h 6h', '4h 5s 6s 7h CJ'];
  check('not kinds', not.every((t) => !kind(t)), not.filter(kind).join(', '));
  check('order: joker in colour, grey joker, two, ace', over('CJ', 'GJ') && over('GJ', '2s') && over('2s', 'As') && over('As', 'Kh') && !over('2s', 'GJ') && !over('Ks', 'Kh'));
  check('only the same kind and number', over('4h 5h 6h 7h 8h', '3h 4s 5s 6h 7d') && !over('4h 5h 6h 7h 8h 9s', '3h 4s 5s 6h 7d') && !over('4h 4s', '3h') && !over('4h 4s 4d', '3h 3s 3d 5h'));
  check('threes count by the three', over('4h 4s 4d 3h', '3s 3d 3c 2h') && !over('4h 4s 4d 3h 3s', '5s 5d 5c 6h 6s'));
  check('bombs beat all, higher ones lower ones, the rocket everything', over('3h 3s 3d 3c', '2h 2s') && over('3h 3s 3d 3c', '9h 9s 9d 9c 3h 5s') && over('4h 4s 4d 4c', '3h 3s 3d 3c') && !over('3h 3s 3d 3c', '4h 4s 4d 4c') && over('GJ CJ', '2h 2s 2d 2c') && !over('2h 2s 2d 2c', 'GJ CJ') && !over('9h 9s 9d 9c 3h 5s', '4h 4s 4d 4c'));
  const twelve = '3h 3s 3d 4h 4s 4d 5h 5s 5d 6h 6s 6d';
  check('twelve cards that are a plane of four or of three with its cards answer both', readings(cards(twelve)).map((c) => c.kind).join() === 'plane,plane1' && over(twelve.replaceAll('3', '7'), '3h 3s 3d 4h 4s 4d 5h 5s 5d 9h 10s Kd') === !!read(cards(twelve.replaceAll('3', '7')), read(cards('3h 3s 3d 4h 4s 4d 5h 5s 5d 9h 10s Kd'))) && over(twelve, '3h 3s 3d 4h 4s 4d 5h 5s 5d 9h 10s Kd'));

  {
    const t = Game.deal(7, 1);
    check('bids go up', t.s.ask === 1 && t.act(1, { do: 'bid', n: 2 }) && t.s.ask === 2 && !t.act(2, { do: 'bid', n: 2 }) && !t.act(2, { do: 'bid', n: 1 }) && !t.act(0, { do: 'no' }) && t.s.phase === 'bid');
    const kitty = [...t.s.kitty];
    check('nobody sees the kitty before', view(t, 1).kitty.length === 0 && view(t, 1).admin === -1);
    no(t, 2); no(t, 0);
    check('the highest bidder takes the kitty and leads', t.s.phase === 'play' && t.s.admin === 1 && t.s.ask === 1 && t.s.hands[1].length === 20 && kitty.every((c) => t.s.hands[1].includes(c)) && view(t, 0).kitty.length === 3);
    const u = Game.deal(7, 1); u.act(1, { do: 'bid', n: 3 });
    check('three ends the bidding', u.s.phase === 'play' && u.s.admin === 1 && u.s.bid === 3);
    const w = Game.deal(7, 1), old = JSON.stringify(w.s.hands); no(w, 1); no(w, 2); no(w, 0);
    check('when nobody bids there is a new deal', w.s.phase === 'bid' && JSON.stringify(w.s.hands) !== old && w.s.ask === 2 && w.s.bid === 0 && w.s.log.at(-1).act === 'again');
  }
  {
    const t = table(['3h 9h 8s', '5h 6h', '7h Kh']);
    check('who leads cannot pass, others must beat or pass', !no(t, 0) && lay(t, 0, '3h') && !lay(t, 1, '7h') && lay(t, 1, '5h') && no(t, 2) && lay(t, 0, '9h') && no(t, 1) && lay(t, 2, 'Kh'));
  }
  {
    const t = table(['3h 9h 8s', '5h 6h', '7h Kh']);
    lay(t, 0, '9h'); no(t, 1); no(t, 2);
    check('after two passes the last to play leads', !t.s.top && t.s.ask === 0 && t.s.log.at(-1).act === 'lead');
  }
  {
    const t = table(['3h 9h', '5h 6h', '7h Kh'], 0, 2);
    lay(t, 0, '3h'); lay(t, 1, '5h'); no(t, 2); lay(t, 0, '9h');
    check('the admin is out first and gets the bid from both', t.s.end?.points.join() === '4,-2,-2' && !t.s.end.spring);
    const u = table(['3h 9h 8s', '5h', '7h Kh'], 0, 2);
    lay(u, 0, '3h'); lay(u, 1, '5h');
    check('one guest is out: both win, doubled because the admin laid only once', u.s.end?.points.join() === '-8,4,4' && u.s.end.spring);
    const w = table(['3h 9h', '5h', '7h Kh'], 0, 1);
    lay(w, 0, '9h'); no(w, 1); no(w, 2); lay(w, 0, '3h');
    check('guests that never laid a card: doubled', w.s.end?.points.join() === '4,-2,-2' && w.s.end.spring);
    const b = table(['3h 3s 3d 3c 9h 10h', '5h 6h', 'GJ CJ 4s 4h'], 0, 1);
    lay(b, 0, '3h 3s 3d 3c'); no(b, 1); lay(b, 2, 'GJ CJ'); no(b, 0); no(b, 1); lay(b, 2, '4s'); lay(b, 0, '9h'); no(b, 1); no(b, 2); lay(b, 0, '10h');
    check('a bomb and the rocket double twice', b.s.end?.points.join() === '8,-4,-4', b.s.end?.points.join());
  }
  {
    // What a computer player decides must not change when the cards it cannot see do.
    let honest = true, hinted = true;
    for (let i = 0; i < 12; i++) {
      const t = Game.deal(i); while (t.s.phase === 'bid') t.act(t.s.ask, { do: 'bid', n: 3 });
      const lead = hints(view(t, t.s.ask))[0]; t.act(t.s.ask, { do: 'play', cards: lead });
      const me = t.s.ask, one = JSON.stringify(decide(view(t, me), SKILLS[1], 5)), other = 3 - me - t.s.admin;
      const known = new Set(t.s.kitty), a = t.s.hands[other], b = t.s.hands[t.s.admin], at = b.findIndex((c) => !known.has(c));
      [a[0], b[at]] = [b[at], a[0]];
      honest &&= JSON.stringify(decide(view(t, me), SKILLS[1], 5)) === one;
      hinted &&= hints(view(t, me)).every((c) => t.fits(c));
    }
    const v = view(Game.deal(3), 1);
    check('computers and hints know only their own cards', honest && hinted && !('hands' in v) && !('seed' in v));
    check('a hand with jokers and twos is worth more', chance(cards('CJ GJ 2h 2s 2d As Ah 3h 3s 3d 4h 4s 5h 6h 7h 8h 9h')) > 0.7 && chance(cards('3h 4h 6s 7d 9s 10h Jd Qc 3s 4s 6h 7h 9d 10c Js Kd Kc')) < 0.45 && rounds(cards('3h 4s 5h 6h 7h')) < 1);
  }
  let hold = true, same = true, asked = 0;
  const kinds = new Set();
  for (let i = 0; i < 300; i++) {
    const play = () => { const q = Game.deal(i); for (let n = 0; !q.s.end && n < 900; n++) { const p = q.s.ask; if (!q.act(p, decide(view(q, p), SKILLS[i % 2], i + n))) return null; asked++; if (q.s.top) kinds.add(q.s.top.as.kind); if (q.s.hands.flat().length + q.s.played.length + (q.s.phase === 'bid' ? 3 : 0) !== 54) return null; } return q; };
    const q = play();
    if (!q?.s.end || q.s.end.points.reduce((x, y) => x + y) !== 0) hold = false;
    else if (i < 20 && JSON.stringify(play().s) !== JSON.stringify(q.s)) same = false;
  }
  check('300 hands between computers all end, with every card where it should be', hold, [...kinds].join(' '));
  check('the same seed plays the same hand', same);
  check('every combination of a hand is one', Array.from({ length: 200 }, (_, i) => Game.deal(i).s.hands[0]).every((h) => combos(h).every((c) => read(c) && new Set(c).size === c.length)));
}
//PAGE
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
