// The card game with hidden partners: the rules on their own, then the page.
// Needs `bun build.mjs --partners` first. `rules`, `wasm` or `page` runs one part.
import { spawnSync } from 'node:child_process';
import { to, pick, rules, settings, shut } from '../../test/menu-way.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { carpetSeen } from '../../test/carpet.mjs';
import { steadyWrong, uprightWrong } from '../../test/upright.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/partners/src/rules'; export * from './games/partners/src/bots';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, read, beats, view, decide, foe, Mind, rounds, SKILLS, RANKS, isPublic, combos, RULES, mind } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
/** "10h 9s": hearts, diamonds, spades, clubs. */
const cards = (t) => (t ? t.split(' ').map((x) => RANKS.indexOf(x.slice(0, -1)) * 4 + 'hdsc'.indexOf(x.slice(-1))) : []);
const over = (a, b) => beats(read(cards(a)), read(cards(b)));
const kind = (t) => read(cards(t))?.kind ?? null;
/** Hands for four, past the questions before play. */
function table(hands, first = 0) { const g = Game.of(hands.map(cards), first); while (g.s.phase !== 'play') g.act(g.s.ask, { do: 'no' }); return g; }
const lay = (g, p, t) => g.act(p, { do: 'play', cards: cards(t) });
const no = (g, p) => g.act(p, { do: 'no' });

if (part('rules')) {
  const g = Game.deal(5);
  check('52 cards, 13 each, no jokers', new Set(g.s.hands.flat()).size === 52 && g.s.hands.every((h) => h.length === 13) && Math.max(...g.s.hands.flat()) === 51);
  check('the three of hearts leads the first hand', g.s.hands[g.s.first].includes(0) && Game.deal(5, 2).s.first === 2);
  check('kinds', kind('3h') === 'single' && kind('3h 3s') === 'pair' && kind('3h 4s 5s') === 'run' && kind('3h 3s 4h 4s 5h 5s') === 'runs' && kind('3h 3s 3d') === 'bomb' && kind('4h 4s Ah') === 'bomb' && kind('3h 3s 3d 3c') === 'four' && kind('10h 10d') === 'reds');
  check('not kinds', !kind('3h 4s') && !kind('Kh As 2s') && !kind('As 2s 3s') && !kind('3h 3s 4h 4s') && !kind('4h As Ah') && !kind('3h 3s 3d 4d'));
  check('a run reaches the ace', kind('Qh Ks As') === 'run' && kind('8s 9s 10h Jd Qs Ks') === 'run');
  check('single: the two, then the ace', over('2s', 'As') && over('As', 'Ks') && !over('As', '2s') && !over('10h', 'Js'));
  check('pairs: the two is highest', over('2s 2h', 'As Ah') && !over('10h 10s', 'Js Jh'));
  check('runs only of one length', over('4h 5h 6h', '3h 4s 5s') && !over('4h 5h 6h 7h', '3h 4s 5s'));
  check('three beat single, pair, run, not double runs', over('3h 3s 3d', 'As') && over('3h 3s 3d', '2s 2h') && over('3h 3s 3d', 'Qh Ks As') && !over('2h 2s 2d', '3h 3s 4h 4s 5h 5s'));
  check('4 4 A is the highest of three', over('4h 4s As', '2h 2s 2d') && !over('2h 2s 2d', '4h 4s As'));
  check('four beat 4 4 A and double runs, 2222 is highest', over('3h 3s 3d 3c', '4h 4s As') && over('3h 3s 3d 3c', 'Qh Qs Kh Ks Ah As') && over('2h 2s 2d 2c', 'Ah As Ad Ac'));
  check('red tens beat four twos', over('10h 10d', '2h 2s 2d 2c'));
  check('only black tens beat red tens', over('10s 10c', '10h 10d') && !over('10s 10h', '10h 10d') && !over('2h 2s 2d 2c', '10h 10d'));
  check('black tens are else a plain pair', !over('10s 10c', 'Js Jh') && !over('10s 10c', '3h 3s 3d 3c') && over('Js Jh', '10s 10c') && over('3h 3s 3d', '10s 10c'));

  {
    const t = table(['5h 9h 10h', '8s 8c 3c 10d', '8d 2h', '7h 7s'].map((x, i) => (i ? x : `8h ${x}`)));
    lay(t, 0, '8h');
    check('a pair may cut in on a single', t.s.phase === 'fork' && t.s.ask === 1 && !no(t, 2));
    t.act(1, { do: 'fork' });
    check('the fourth card may cut back', t.s.phase === 'hook' && t.s.ask === 2);
    t.act(2, { do: 'hook' });
    check('and then leads', t.s.phase === 'play' && t.s.ask === 2 && !t.s.top && t.s.hands[2].length === 1);
  }
  {
    const t = table(['8h 5h 10h', '3c 10d', '8s 8c 9s', '9h 7s']);
    lay(t, 0, '8h'); no(t, 2);
    check('who does not cut in leaves the turn as it was', t.s.phase === 'play' && t.s.ask === 1);
    const u = table(['8h 5h 10h', '3c 10d', '8s 8c 9s', '9h 7s']);
    lay(u, 0, '8h'); u.act(2, { do: 'fork' });
    check('a cut nobody can answer wins the round', u.s.phase === 'play' && u.s.ask === 2 && !u.s.top);
  }
  {
    // Seat 2 holds two bombs that would beat a plain pair of tens.
    const hands = ['10h 10d 3s', '10s 10c 5h', '2h 2s 2d 2c 9s 9h 9d', 'Kh Ks 4s'];
    const t = table(hands);
    lay(t, 0, '10h 10d'); lay(t, 1, '10s 10c');
    check('black tens on red tens win the round at once', t.s.phase === 'play' && t.s.ask === 1 && !t.s.top && !lay(t, 2, '2h 2s 2d 2c') && lay(t, 1, '5h'));
    const u = table(hands, 1);
    lay(u, 1, '10s 10c');
    check('black tens led as a pair can still be beaten', u.s.ask === 2 && lay(u, 2, '9s 9h 9d'));
    const w = table(['10h 10d 3s', '10s 10c', '7h 7s', 'Kh 4s']);
    lay(w, 0, '10h 10d'); lay(w, 1, '10s 10c');
    check('if they were the last cards, the next player leads', w.s.phase === 'play' && w.s.ask === 2 && !w.s.top);
  }
  {
    const t = table(['5h 10h', '6h 10d', 'Kh 3s', '9h 9s']);
    lay(t, 0, '5h'); lay(t, 1, '6h'); no(t, 2);
    check('who has passed may still play later', lay(t, 3, '9h') && no(t, 0) && lay(t, 1, '10d') && t.s.ask === 2 && lay(t, 2, 'Kh'));
  }
  {
    const t = table(['Ah', '5h 10h 10d', '6h 3s', '9h 9s']);
    lay(t, 0, 'Ah'); no(t, 1); no(t, 2); no(t, 3);
    check('after somebody who is out, the next with cards leads', !t.s.end && t.s.ask === 1 && !t.s.top && t.s.out[0] === 0);
  }
  {
    const t = table(['10h', '5h 5s', '10d', '9h 9s 3s']);
    lay(t, 0, '10h'); no(t, 1);
    check('one partner out decides nothing yet', lay(t, 2, '10d') === false && !t.s.end);
    no(t, 2); no(t, 3); lay(t, 1, '5h'); lay(t, 2, '10d');
    check('two partners out: both opponents left, two points', t.s.end?.won.join() === '0,2' && t.s.end.points.join() === '2,-2,2,-2', t.s.end?.points.join());
  }
  {
    const t = table(['10h 10d', '5h 5s', '3d 6h', '9h 9s 3s']);
    check('alone and out first: all three are caught, and spring doubles', t.solo && lay(t, 0, '10h 10d') && t.s.end.points.join() === '6,-2,-2,-2' && t.s.end.spring && t.s.end.times === 2, t.s.end?.points.join());
  }
  {
    // Nobody holds what the others lead, so that the hand can be ended in any order.
    const PAIR = ['10h', '10d', '3s', '4s'], ALONE = ['10h 10d', '5s', '3s', '4s'];
    /** Lets the seats go out in this order, as far as it goes, and says how it ended. */
    const ends = (hands, order, times = 1, rule = 'classic') => {
      const t = Game.of(hands.map(cards), order[0], 0, rule); while (t.s.phase !== 'play') no(t, t.s.ask); t.s.times = times;
      for (const p of order) { if (t.s.end) break; t.s.top = null; t.s.ask = p; t.s.phase = 'play'; t.act(p, { do: 'play', cards: [...t.s.hands[p]] }); }
      return `${t.s.end.won.join('')}|${t.s.end.caught.join('')}|${t.s.end.points.join()}`;
    };
    // Seats 0 and 1 hold the red tens. All six ways in which their places can fall.
    const said = { '1 2': ends(PAIR, [0, 1, 2, 3]), '1 3': ends(PAIR, [0, 2, 1, 3]), '2 3': ends(PAIR, [2, 0, 1, 3]), '1 4': ends(PAIR, [0, 2, 3, 1]), '2 4': ends(PAIR, [2, 0, 3, 1]), '3 4': ends(PAIR, [2, 3, 0, 1]) };
    check('a red ten each: they win unless one of them is last', said['1 2'] === '01|23|2,2,-2,-2' && said['1 3'] === '01|3|1,1,-1,-1' && said['2 3'] === '01|3|1,1,-1,-1', JSON.stringify(said));
    check('first or second and last is a draw', said['1 4'] === '||0,0,0,0' && said['2 4'] === '||0,0,0,0');
    check('third and fourth lose', said['3 4'] === '23|01|-2,-2,2,2');
    const pairs = (rule) => [[0, 1, 2, 3], [0, 2, 1, 3], [2, 0, 1, 3], [0, 2, 3, 1], [2, 0, 3, 1], [2, 3, 0, 1]].map((o) => ends(PAIR, o, 1, rule).split('|')[2].split(',')[0]).join();
    const single = (rule) => [[0, 1, 2, 3], [1, 0, 2, 3], [1, 2, 0, 3], [1, 2, 3, 0]].map((o) => ends(ALONE, o, 1, rule).split('|')[2]).join(' ');
    check('bounty: who beats the red tens gets twice as much, alone four times', pairs('bounty') === '2,1,1,0,0,-4' && single('bounty') === '6,-2,-2,-2 2,0,-1,-1 1,0,0,-1 -12,4,4,4', `${pairs('bounty')} ${single('bounty')}`);
    check('even: the places added up', pairs('even') === '2,1,0,0,-1,-2' && single('even') === '6,-2,-2,-2 0,0,0,0 -3,1,1,1 -6,2,2,2', `${pairs('even')} ${single('even')}`);
    check('even: the places are known as soon as it is over', ends(PAIR, [2, 0, 3, 1], 1, 'even') === '23|01|-1,-1,1,1');
    const alone = [[0, 1, 2, 3], [1, 0, 2, 3], [1, 2, 0, 3], [1, 2, 3, 0]].map((o) => ends(ALONE, o));
    check('both red tens: only the last place loses, and who got away owes nothing', alone.join(' ') === '0|123|6,-2,-2,-2 0|23|2,0,-1,-1 0|3|1,0,0,-1 123|0|-3,1,1,1', alone.join(' '));
    check('spring comes on top of the other doublings', ends(ALONE, [0, 1, 2, 3], 4) === '0|123|24,-8,-8,-8' && ends(PAIR, [0, 1, 2, 3], 4) === '01|23|8,8,-8,-8');
  }
  {
    const start = () => Game.of(['10h 3h 4c', '7h 7s 7c 5s', '10d 3s 6c', '9h 9s 3c'].map(cards));
    const a = start();
    check('before play a red ten may be shown', a.s.phase === 'show' && a.s.ask === 0 && a.act(0, { do: 'show' }) && a.s.open && a.s.times === 2 && a.s.phase === 'raise' && a.s.ask === 1);
    a.act(1, { do: 'raise' });
    check('and doubled again by the others', a.s.times === 4 && a.s.phase === 'play' && a.s.ask === 0);
    const b = start(); no(b, 0);
    check('a bomb may call them out', b.s.ask === 1 && !b.act(1, { do: 'show' }) && b.act(1, { do: 'call', cards: cards('7h 7s 7c') }) && b.s.open && b.s.phase === 'raise' && b.s.ask === 0 && b.s.hands[1].length === 4);
    const c = Game.of(['10h 10d 3h', '7h 7s 7c', '3s 6c', '9h 9s 3c'].map(cards)); no(c, 0); c.act(1, { do: 'call', cards: cards('7h 7s 7c') });
    check('the holder of both may give up when called', c.s.phase === 'yield' && c.act(0, { do: 'yield' }) && c.s.end.points.join() === '-3,1,1,1');
  }
  {
    const t = Game.of(['10h 3h', '10d 5s', '3s 6c', '9h 3c'].map(cards));
    const v = view(t, 2);
    check('a seat sees only its own cards and nobody’s side', !('hands' in v) && v.reds.join() === '-1,-1' && foe(v, 0) > 0 && foe(v, 0) < 1 && JSON.stringify(v.hand) === JSON.stringify(t.s.hands[2]));
    while (t.s.phase !== 'play') no(t, t.s.ask);
    lay(t, 0, '10h');
    check('a red ten on the table tells', view(t, 2).reds.join() === '0,-1' && foe(view(t, 2), 0) === 1 && foe(view(t, 1), 0) === 0);
    check('a quiet no stays quiet', t.s.log.filter((e) => e.phase === 'show').every((e) => !isPublic(e)));
  }
  {
    const three = Array.from({ length: 1500 }, (_, i) => Game.deal(i).s.hands).flat().filter((h) => combos(h).some((c) => ['bomb', 'four'].includes(read(c).kind) && c.every((x) => x >> 2 === c[0] >> 2))).length / 6000;
    const seats = [0, 1, 2, 3].map((p) => Array.from({ length: 1500 }, (_, i) => +(combos(Game.deal(i).s.hands[p]).some((c) => read(c).kind === 'bomb'))).reduce((a, b) => a + b));
    check('three of a kind in about a third of hands, alike for all seats', three > 0.28 && three < 0.4 && Math.max(...seats) - Math.min(...seats) < 130, `${(three * 100).toFixed(0)}%  ${seats}`);
  }
  {
    // The sides are open. 0 and 1 hold the red tens.
    const open = (hands, first = 0) => { const t = Game.of(hands.map(cards), first); no(t, t.s.ask); while (t.s.phase === 'show') no(t, t.s.ask); t.s.phase = 'play'; t.s.ask = first; t.s.open = true; return t; };
    const does = (t, k) => decide(view(t, t.s.ask), SKILLS[k], 5);
    for (const k of [1, 2, 3]) {
      const a = open(['10h 4s 9s 9c', '10d', 'Ks 7c 7h Jc 5s', 'Kc 8s 8d Jh 3c']);
      const fed = does(a, k); check(`level ${k}: leads one low card when the partner has one left`, fed.do === 'play' && fed.cards.length === 1 && RANKS[fed.cards[0] >> 2] === '4', JSON.stringify(fed));
      const b = open(['10h Kd 9s 9c 6d 6h', '10d Qs', '7s 7c 7h Jc 5s', '5c 8s 8d Jh 3c'], 1); lay(b, 1, 'Qs'); while (b.s.ask !== 0) no(b, b.s.ask);
      check(`level ${k}: does not take the round from a partner who is nearly out`, does(b, k).do === 'no');
      const c = open(['10h 9s 9c 2s', '10d Js Jd 6s 7c', '5s', '5c 8s 8d Jh 3c']);
      const shut = does(c, k); check(`level ${k}: leads no low single before a foe with one card`, shut.cards?.length === 2 || RANKS[shut.cards?.[0] >> 2] === '2', JSON.stringify(shut));
    }
    const d = Game.deal(77);
    while (d.s.phase !== 'play') no(d, d.s.ask);
    const me = d.s.ask, mind = new Mind(); let waits = 0, act;
    while (!(act = mind.ask(d, me, SKILLS[3], 0))) waits++;
    check('the expert thinks a little at a time and comes to the same', waits > 50 && JSON.stringify(act) === JSON.stringify(decide(view(d, me), SKILLS[3], (d.s.seed ^ (d.s.log.length * 7919 + me)) | 0)) && mind.ask(d, me, SKILLS[3], 0) === act, `${waits} times`);
    // The others' cards dealt anew: what it may know is the same, so what it does is too.
    const e = new Game(structuredClone(d.s)), rest = [1, 2, 3].map((i) => (me + i) % 4), pool = rest.flatMap((p) => e.s.hands[p]).reverse();
    for (const p of rest) e.s.hands[p] = pool.splice(0, 13);
    e.s.reds = [0, 1].map((i) => e.s.hands.findIndex((h) => h.includes(28 + i)));
    check('no level looks at the cards of others', SKILLS.every((s) => JSON.stringify(decide(view(d, me), s, 9)) === JSON.stringify(decide(view(e, me), s, 9))));
    check('one red ten in hand is not taken for another card', rounds(cards('10h 5s')) !== rounds(cards('3s 10h 5s')) && Math.abs(rounds(cards('10h Js')) - rounds(cards('10s Js'))) < 1e-9);
  }
  let kinds = new Set();
  let hold = true;
  const results = new Set();
  let same = true;
  for (let i = 0; i < 300; i++) {
    const play = () => { const q = Game.deal(i, i % 4, RULES[i % 3]); for (let n = 0; !q.s.end && n < 900; n++) { const p = q.s.ask; if (!q.act(p, decide(view(q, p), SKILLS[i % 2], i + n))) return null; if (q.s.top) kinds.add(read(q.s.top.cards).kind); if (q.s.hands.flat().length + q.s.played.length !== 52) return null; } return q; };
    const q = play();
    if (!q?.s.end || q.s.end.points.reduce((x, y) => x + y) !== 0) hold = false;
    else { results.add(q.s.end.won.length); if (i < 20 && JSON.stringify(play().s) !== JSON.stringify(q.s)) same = false; }
  }
  check('300 hands between computers all end, with every card where it should be', hold, [...kinds].join(' '));
  check('with wins for one, two and three, and draws', [0, 1, 2, 3].every((n) => results.has(n)), [...results].join());
  check('the same seed plays the same hand', same);
}

if (part('wasm')) {
  check('mind.wasm.ts is made from mind.ts as it is now (else: bunx syndroo wasm games/partners/src/mind.ts)', spawnSync('bunx', ['syndroo', 'wasm', 'games/partners/src/mind.ts', '--check'], { stdio: 'inherit' }).status === 0);
  check('the computer thinks in WebAssembly', mind.fast);
  let same = 0, all = 0;
  for (let i = 0; i < 3; i++) {
    const g = Game.deal(i + 1, i % 4, RULES[i % 3]); for (let n = 0; !g.s.end && n < 300; n++) { const p = g.s.ask, v = view(g, p), [x, y] = [true, false].map((plainly) => { mind.plainly = plainly; return decide(v, { ...SKILLS[3], dreams: 24 }, i * 100 + n); }); all++; if (JSON.stringify(x) === JSON.stringify(y)) same++; g.act(p, y); }
  }
  check('without WebAssembly it does the same', all > 60 && same === all, `${same} of ${all}`);
}

if (part('page')) {
  const { chromium, devices } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
  const browser = await chromium.launch();
  const url = pathToFileURL('dist/partners/index.html').href;
  const views = { desk: { viewport: { width: 1280, height: 760 } }, upright: devices['iPhone 13'], lying: devices['iPhone 13 landscape'] };
  await Promise.all(Object.entries(views).map(async ([name, opts]) => {
    const page = await (await browser.newContext({ ...opts, locale: name === 'lying' ? 'en-US' : 'zh-CN' })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    await page.screenshot({ path: `dist/out/partners-${name}-title.png` });
    await rules(page);
    await page.screenshot({ path: `dist/out/partners-${name}-rules.png` });
    await shut(page);
    await page.click('#start');
    const ready = () => page.waitForFunction(() => partners.game?.s.end || (partners.resting && partners.game.s.ask === 0 && !document.querySelector('#hand.dealt')), null, { timeout: 60000 });
    const outside = () => page.evaluate(() => [...document.querySelectorAll('#hand .card, #acts button, #bar > *, .who, .did .card, .did em, #pile .card, #pile em')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || (e.closest('#table') && r.bottom > document.getElementById('table').getBoundingClientRect().bottom + 1)); }).length);
    await ready(); check(`${name}: the carpet of the hall lies under it`, await carpetSeen(page));
    let off = 0;
    let shot = 0;
    await page.evaluate(() => partners.deal(11));
    for (let n = 0; n < 6; n++) {
      await ready();
      const phase = await page.evaluate(() => partners.game.s.end ? 'over' : partners.game.s.phase);
      if (phase === 'over') break;
      off += await outside();
      if (phase !== 'play') { await page.click('#acts button'); continue; }
      const hint = page.locator('#acts button').nth(-2);
      if (await hint.isEnabled()) { await hint.click(); if (!shot++) await page.screenshot({ path: `dist/out/partners-${name}-play.png` }); await page.locator('#acts button').last().click(); } else await page.click('#acts button');
    }
    check(`${name}: hint and play work, nothing off the screen`, off === 0 && (await page.evaluate(() => partners.game.s.played.length)) > 3, `${off} outside`);
    // Tap single cards, and one that cannot go together.
    await page.evaluate(() => { const c = (t) => t; const g = partners.Game.of([[28, 24, 20, 16, 12, 5, 49], [29, 25, 21], [30, 26, 22], [31, 27, 23]].map((h) => h.map(c)), 0); while (g.s.phase !== 'play') g.act(g.s.ask, { do: 'no' }); partners.set(g, ['badger', 'fox', 'owl', 'pig']); });
    await ready();
    const at = async (c) => { const b = await page.locator(`[data-c="${c}"]`).boundingBox(); return [b.x + 6, b.y + 8]; };
    await page.mouse.move(...(await at(28))); await page.mouse.down(); await page.mouse.move(...(await at(20)), { steps: 12 }); await page.mouse.up();
    check(`${name}: a sweep picks several`, (await page.locator('#hand .up').count()) >= 3);
    for (const e of await page.locator('#hand .up').all().then((l) => Promise.all(l.map((x) => x.getAttribute('data-c'))))) await page.mouse.click(...(await at(e)));
    await page.click('[data-c="5"]'); await page.click('[data-c="49"]');
    const bad = await page.locator('#acts button').last().isDisabled();
    await page.click('[data-c="49"]');
    const good = await page.locator('#acts button').last().isEnabled();
    check(`${name}: cards that do not go together cannot be played`, bad && good);
    if (name === 'desk') { await page.keyboard.press('Enter'); check('desk: Enter plays', await page.evaluate(() => partners.game.s.played.includes(5))); }
    // The busiest table: long runs everywhere, then the end.
    await page.evaluate(() => { const run = (s, a = 0) => Array.from({ length: 11 }, (_, i) => (i + a) * 4 + s); const g = partners.Game.of([[...run(1, 1), 0, 48], [...run(0, 1), 1, 49], [...run(2), 46, 50], [...run(3), 47, 51]], 2); while (g.s.phase !== 'play') g.act(g.s.ask, { do: 'no' }); g.act(2, { do: 'play', cards: run(2) }); g.act(3, { do: 'no' }); partners.set(g, ['chameleon', 'elephant', 'capybara', 'kangaroo']); });
    await ready();
    await page.screenshot({ path: `dist/out/partners-${name}-long.png` });
    // What is laid never hides a name, and everybody sits outside the frame, seen from above or at a slant.
    const hides = await page.evaluate(() => { const box = (e) => e.getBoundingClientRect(), pile = box(document.querySelector('#pile .fan')), hand = box(document.querySelector('#hand .card')); return [...document.querySelectorAll('.seat .who')].filter((e) => { const r = box(e); return r.left < pile.right - 2 && r.right > pile.left + 2 && r.top < pile.bottom - 2 && r.bottom > pile.top + 2; }).length + +(pile.bottom > hand.top); });
    if (name === 'upright') { const bad = await uprightWrong(page, 'partners'); check('upright: faces above, every card on the cloth', !bad.length, bad.join('; ')); }
    check(`${name}: nothing laid hides a name or my cards`, hides === 0, `${hides}`);
    const deep = [];
    for (const tilt of [false, true]) { await page.evaluate((tilt) => { partners.dress({ tilt }); for (let i = 0; i < 12; i++) partners.scene.tick(0.05); }, tilt); deep.push(...(await page.evaluate(() => partners.scene.inside))); }
    check(`${name}: nobody sits in the frame of the table`, Math.max(...deep) <= 5, deep.map((x) => x.toFixed(1)).join());
    check(`${name}: a run of eleven fits`, (await outside()) === 0, `${await outside()} outside`);
    await page.evaluate(() => { const g = partners.game; g.s.hands[0] = [48]; g.s.hands[1] = []; g.s.out = [1]; g.s.top = null; g.s.ask = 0; g.act(0, { do: 'play', cards: [48] }); partners.set(g, ['chameleon', 'elephant', 'capybara', 'kangaroo']); });
    await page.waitForSelector('#done:not([hidden])', { timeout: 5000 });
    { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'partners' && ['won', 'lost', 'draw', 'done'].includes(r.r), JSON.stringify(r)); }
    await page.screenshot({ path: `dist/out/partners-${name}-end.png` });
    const wide = await page.evaluate(() => [...document.querySelectorAll('.mn-panel,.mn-sheet')].filter((e) => e.checkVisibility()).some((e) => e.scrollWidth > e.clientWidth + 1));
    check(`${name}: the end shows, no sideways scrolling, no errors`, !wide && !errors.length, errors.join('; '));
    await page.click('#again');
    check(`${name}: another hand begins`, await page.evaluate(() => partners.game.s.hands.flat().length === 52 && partners.game.s.first === 1));
  }));
  // What the animals do, and the look of the table with the mouse and the keyboard.
  {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 } })).newPage();
    await page.goto(url);
    // The rules: chosen with the mouse and the keyboard, kept, told on the page of rules, and played by.
    const now = () => page.evaluate(() => [document.querySelector('#ruleset [aria-pressed=true]').dataset.value, document.getElementById('about').textContent].join('|'));
    const first = await now();
    await pick(page, '#ruleset [data-value=bounty]'); const second = await now();
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); const third = await now();
    check('mouse and keys: the rules', first.startsWith('classic|') && second.startsWith('bounty|') && third.startsWith('even|') && new Set([first, second, third].map((x) => x.split('|')[1])).size === 3, [first, second, third].join(' / '));
    await page.reload(); check('and they are kept', (await now()).startsWith('even|'));
    await rules(page); check('the page of rules tells those that are chosen', /less than 5/i.test(await page.textContent('#list'))); await shut(page);
    const level = () => page.evaluate(() => document.querySelector('#levels [aria-pressed=true]').dataset.value);
    await pick(page, '#levels [data-value="2"]'); const clicked = await level(); await page.keyboard.press('ArrowRight');
    check('mouse and keys: the level, up to the expert', clicked === '2' && (await level()) === '3', `${clicked} ${await level()}`);
    await page.click('#start');
    check('and the hand is played by them', await page.evaluate(() => partners.game.s.rule === 'even'));
    const acts = await page.evaluate(() => {
      partners.film();
      const g = partners.Game.of([[0, 40, 41], [1, 5, 9], [24, 25, 26, 27, 28], [12, 13, 14, 15, 30]], 0), all = [], m = partners.scene.move.bind(partners.scene);
      while (g.s.phase !== 'play') g.act(g.s.ask, { do: 'no' });
      partners.set(g, ['badger', 'fox', 'owl', 'pig']);
      partners.scene.move = (p, w) => { all.push(`${p} ${w}`); m(p, w); };
      for (const [p, cards] of [[0, [0]], [1, null], [2, [28]], [3, [12, 13, 14]]]) { while (!partners.resting) partners.frame(0.05); partners.act(p, cards ? { do: 'play', cards } : { do: 'no' }); for (let i = 0; i < 20; i++) partners.scene.tick(0.05); }
      return { all: all.join(), busy: partners.scene.busy, longest: partners.scene.longest };
    });
    check('the animals lay, knock and slam', acts.all === '0 lay,1 pass,2 lay,3 slam' && !acts.busy, acts.all);
    check('and no arm gets very long', acts.longest > 5 && acts.longest < 42, acts.longest.toFixed(1));
    const steady = await page.evaluate(() => { const at = () => [...document.querySelectorAll('#hand .card')].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y].join(); }).join(' '), was = at(); partners.frame(5); partners.scene.move(0, 'pass'); partners.scene.tick(0.2); return was === at(); });
    check('my cards keep still while others play', steady);
    await page.click('#pause'); await settings(page); await pick(page, '#cloths [data-v=red]'); await pick(page, '#views [data-v=false]');
    await page.screenshot({ path: 'dist/out/partners-look.png' });
    await shut(page); await page.click('#back');
    const look = () => page.evaluate(() => [partners.look.cloth, partners.look.wood, partners.look.tilt, document.getElementById('settings').hidden].join());
    check('mouse: the look of the table', (await look()) === 'red,walnut,false,true', await look());
    await page.keyboard.press('Escape'); await page.keyboard.press('u'); await page.evaluate(() => document.querySelector('#woods').closest('[data-line]').focus()); for (let i = 0; i < 9 && !(await look()).includes('maple'); i++) await page.keyboard.press('Enter'); await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
    check('keys: the look of the table', (await look()) === 'red,maple,false,true', await look());
    await page.reload();
    check('and it is kept', (await look()) === 'red,maple,false,true', await look());
    await page.context().close();
  }
  // Real touches, with the game inside a frame as on a shared page.
  await Promise.all(['iPhone SE', 'iPhone SE landscape', 'iPhone 13'].map(async (name) => {
    const { viewport } = devices[name];
    const page = await (await browser.newContext(devices[name])).newPage();
    const frame = `dist/out/partners-frame-${viewport.width}.html`;
    writeFileSync(frame, `<meta name="viewport" content="width=device-width"><body style="margin:0"><iframe src="${url}" style="border:0;display:block;width:${viewport.width}px;height:${viewport.height}px"></iframe>`);
    await page.goto(pathToFileURL(frame).href);
    const f = page.frames()[1];
    await f.waitForSelector('#start');
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
    const tap = async (at) => { await touch('touchStart', at); await touch('touchEnd'); };
    const spot = async (sel) => { const b = await f.locator(sel).boundingBox(); return [b.x + Math.min(b.width / 2, 9), b.y + Math.min(b.height / 2, 11)]; };
    const up = () => f.evaluate(() => [...document.querySelectorAll('#hand .up')].map((e) => +e.dataset.c));
    await f.evaluate(() => document.querySelector('.mn-tabs [data-tab=match]').click()); await tap(await spot('#ruleset [data-value=bounty]'));
    check(`${name}: a finger chooses the rules`, await f.evaluate(() => document.querySelector('#ruleset [aria-pressed=true]').dataset.value === 'bounty'));
    await f.evaluate(() => document.querySelector('.mn-tabs [data-tab=hero]').click()); await tap(await spot('#levels [data-value="3"]'));
    check(`${name}: and the expert`, await f.evaluate(() => document.querySelector('#levels [aria-pressed=true]').dataset.value === '3'));
    await tap(await spot('#start'));
    await f.evaluate(() => { const g = partners.Game.of([[28, 24, 20, 16, 12, 5, 49, 8, 0], [29, 25, 21], [30, 26, 22], [31, 27, 23]], 0); while (g.s.phase !== 'play') g.act(g.s.ask, { do: 'no' }); partners.set(g, ['badger', 'fox', 'owl', 'pig']); });
    await f.waitForFunction(() => partners.resting && partners.game.s.ask === 0 && !document.querySelector('#hand.dealt'));
    await tap(await spot('[data-c="5"]')); const one = await up();
    await tap(await spot('[data-c="5"]')); const none = await up();
    check(`${name}: a touch picks one card, another puts it back`, one.join() === '5' && !none.length, `${one} / ${none}`);
    const [a, b] = [await spot('[data-c="28"]'), await spot('[data-c="20"]')];
    await touch('touchStart', a); for (let i = 1; i <= 8; i++) await touch('touchMove', [a[0] + (b[0] - a[0]) * i / 8, a[1] + (b[1] - a[1]) * i / 8]); await touch('touchEnd');
    const swept = await up();
    check(`${name}: a finger drawn over three cards picks those three`, swept.length === 3 && [28, 24, 20].every((c) => swept.includes(c)), swept.join());
    // At once: Chrome gives no click this soon after a drag.
    await tap(await spot('#acts .go'));
    check(`${name}: a touch plays them straight away`, await f.waitForFunction(() => partners.game.s.played.length >= 3, null, { timeout: 5000 }).then(() => true, () => false));
    await tap(await spot('#pause')); await tap(await spot('#paused [data-opens=settings]')); await to(f, '#cloths [data-v=blue]'); await tap(await spot('#cloths [data-v=blue]')); await tap(await spot('#settings [data-do=close]')); await tap(await spot('#back'));
    check(`${name}: a finger changes the cloth`, await f.evaluate(() => partners.look.cloth === 'blue' && document.getElementById('paused').hidden));
    await page.context().close();
  }));
  // The expert thinks while the picture goes on, also on a phone six times as slow as this computer.
  {
    const page = await (await browser.newContext({ ...devices['iPhone 13'], locale: 'zh-CN' })).newPage();
    await page.goto(url);
    await pick(page, '#levels [data-value="3"]');
    await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 6 });
    await page.click('#start');
    const r = await page.evaluate(() => new Promise((done) => {
      partners.film(); partners.deal(11);
      const long = [], slow = []; let at = 0, n = -1, took = 0;
      for (let i = 0; i < 6000 && !partners.game.s.end && long.length < 60; i++) {
        const s = partners.game.s;
        if (s.ask === 0) { if (!partners.resting) { partners.frame(0.016); continue; } const top = s.top, go = partners.game.moves(); partners.act(0, s.phase !== 'play' || top ? { do: 'no' } : { do: 'play', cards: go[0] }); n = -1; continue; }
        if (s.log.length !== n) { if (n >= 0) { long.push(took); } n = s.log.length; took = 0; }
        at = performance.now(); partners.frame(0.016); at = performance.now() - at; slow.push(at); took++;
      }
      done({ most: Math.max(...long), long: long.sort((a, b) => a - b), slow: slow.sort((a, b) => a - b) });
    }));
    const usual = r.slow[Math.floor(r.slow.length * 0.95)];
    check('the expert never holds up the picture on a slow phone', usual < 34, `19 of 20 pictures within ${usual.toFixed(0)} ms, the slowest ${r.slow.at(-1).toFixed(0)}; a move takes ${r.long[r.long.length >> 1]} pictures, at most ${r.most}`);
    await page.context().close();
  }
  // The website's page of every language: its own words everywhere, the way back to the list, nothing wider than the phone.
  await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt'].map(async (lang) => {
    const file = `dist/partners/test-${lang}.html`;
    writeFileSync(file, readFileSync('dist/partners/index.html', 'utf8').replace('<html lang="zh-CN">', `<html lang="${lang}" data-hall="games.html">`));
    const page = await (await browser.newContext({ ...devices['iPhone SE'], locale: 'ja-JP' })).newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(pathToFileURL(file).href);
    await pick(page, '#ruleset [data-value=even]'); await page.screenshot({ path: `dist/out/partners-${lang}-title.png` });
    const said = await page.evaluate(() => [document.documentElement.lang, document.querySelector('a.hall').getAttribute('href'), !document.getElementById('lang').checkVisibility(), document.body.innerText.includes('undefined')]);
    await rules(page);
    const wide = () => page.evaluate(() => [...document.querySelectorAll('.mn-panel,.mn-sheet')].filter((e) => e.checkVisibility()).some((e) => e.scrollWidth > e.clientWidth));
    let over = await wide();
    await page.screenshot({ path: `dist/out/partners-${lang}-rules.png` });
    await shut(page);
    await page.click('#start');
    await page.evaluate(() => { partners.set(partners.game, ['badger', 'flamingo', 'capybara', 'chameleon']); }); const tight = [...await uprightWrong(page, 'partners'), ...await steadyWrong(page, 'partners', lang)]; await page.screenshot({ path: `dist/out/partners-${lang}-upright.png` });
    await page.evaluate(() => { const g = partners.Game.of([[28], [21, 22, 23, 5, 9], [29, 18], [41, 45, 46]], 0); while (g.s.phase !== 'play') g.act(g.s.ask, { do: 'no' }); g.act(0, { do: 'play', cards: [28] }); while (!g.s.end) { const c = g.s.top ? null : g.s.hands[g.s.ask][0]; g.act(g.s.ask, c === null || g.s.phase !== 'play' ? { do: 'no' } : { do: 'play', cards: [c] }); } partners.set(g, ['badger', 'flamingo', 'capybara', 'chameleon']); });
    await page.waitForSelector('#done:not([hidden])');
    over ||= await wide();
    // A draw and a spring say so, too, on the smallest phone.
    const tell = async (hands, order, shot) => {
      await page.evaluate(([hands, order]) => { const g = partners.Game.of(hands, order[0]); while (g.s.phase !== 'play') g.act(g.s.ask, { do: 'no' }); g.s.times = 4; for (const p of order) { if (g.s.end) break; g.s.top = null; g.s.ask = p; g.s.phase = 'play'; g.act(p, { do: 'play', cards: [...g.s.hands[p]] }); } document.getElementById('done').hidden = true; partners.set(g, ['badger', 'flamingo', 'capybara', 'chameleon']); }, [hands, order]);
      await page.waitForSelector('#done:not([hidden])');
      over ||= await wide();
      await page.screenshot({ path: `dist/out/partners-${lang}-${shot}.png` });
      return page.evaluate(() => [document.getElementById('result').textContent, document.getElementById('why').firstChild.textContent, JSON.parse(localStorage.getItem('scores')).rounds.at(-1).r]);
    };
    const places = await page.evaluate(() => { const g = partners.Game.of([[28], [0], [29], [4]], 0, 0, 'even'); while (g.s.phase !== 'play') g.act(g.s.ask, { do: 'no' }); g.s.times = 4; for (const p of [0, 1, 2]) { if (g.s.end) break; g.s.top = null; g.s.ask = p; g.s.phase = 'play'; g.act(p, { do: 'play', cards: [...g.s.hands[p]] }); } document.getElementById('done').hidden = true; partners.set(g, ['badger', 'flamingo', 'capybara', 'chameleon']); return new Promise((f) => { const look = () => (document.getElementById('done').hidden ? requestAnimationFrame(look) : f(document.getElementById('why').firstChild.textContent)); look(); }); });
    check(`${lang}: with even rules the places are told`, places.includes(lang === 'en' ? 'third' : '3') && places.includes('×4'), places);
    over ||= await wide();
    const drawn = await tell([[28], [0], [29], [4]], [0, 1, 3, 2], 'draw'), spring = await tell([[28, 29], [0, 8], [4, 12], [1]], [0], 'spring');
    check(`${lang}: a draw and a spring are told`, drawn[2] === 'draw' && spring[2] === 'won' && /×8/.test(spring[1]) && drawn[0] !== spring[0] && ![...drawn, ...spring].some((t) => t.includes('undefined')), JSON.stringify([drawn, spring]));
    await page.screenshot({ path: `dist/out/partners-${lang}-end.png` });
    check(`${lang}: its own page, the way back, nothing too wide`, said.join() === `${lang},games.html,true,false` && !over && !errors.length && !tight.length, [...said, over, ...errors, ...tight].join(' '));
    rmSync(file);
    await page.context().close();
  }));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
