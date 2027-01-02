// The card game of one against two: the rules on their own, then the page.
// Needs `bun build.mjs --admin` first. `rules`, `wasm`, `page`, `keys`, `pad`, `touch` or `words` runs one part.
import { spawnSync } from 'node:child_process';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { carpetSeen } from '../../test/carpet.mjs';
import { steadyWrong, uprightWrong } from '../../test/upright.mjs';
import { plug } from '../../test/gamepad.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/admin/src/rules'; export * from './games/admin/src/bots';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, read, readings, beats, view, decide, hints, rounds, chance, SKILLS, RANKS, combos, mind } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
/** "10h 9s": hearts, diamonds, spades, clubs. GJ and CJ are the jokers. */
const cards = (t) => (t ? t.split(' ').map((x) => (x === 'GJ' ? 52 : x === 'CJ' ? 53 : RANKS.indexOf(x.slice(0, -1)) * 4 + 'hdsc'.indexOf(x.slice(-1)))) : []);
const kind = (t) => read(cards(t))?.kind ?? null;
const over = (a, b) => !!read(cards(a), read(cards(b)));
/** Hands for three, past the bidding. The kitty is part of the first hand already. */
function table(hands, admin = 0, bid = 1) { const g = Game.of(hands.map(cards), [], admin); g.act(admin, { do: 'bid', n: bid }); while (g.s.phase === 'bid') g.act(g.s.ask, { do: 'no' }); return g; }
const lay = (g, p, t) => g.act(p, { do: 'play', cards: cards(t) });
const no = (g, p) => g.act(p, { do: 'no' });

if (part('wasm')) {
  check('mind.wasm.ts is made from mind.ts as it is now (else: bunx syndroo wasm games/admin/src/mind.ts)', spawnSync('bunx', ['syndroo', 'wasm', 'games/admin/src/mind.ts', '--check'], { stdio: 'inherit' }).status === 0);
  check('the computer thinks in WebAssembly', mind.fast);
  let same = 0, all = 0;
  for (let i = 0; i < 3; i++) {
    const g = Game.deal(i + 1); for (let n = 0; !g.s.end && n < 300; n++) { const p = g.s.ask, v = view(g, p), [x, y] = [true, false].map((plainly) => { mind.plainly = plainly; return decide(v, SKILLS[2], i * 100 + n); }); all++; if (JSON.stringify(x) === JSON.stringify(y)) same++; g.act(p, y); }
  }
  check('without WebAssembly it does the same', all > 60 && same === all, `${same} of ${all}`);
}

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
if (['page', 'keys', 'pad', 'touch', 'words'].some(part)) {
  const { chromium, devices } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
  const browser = await chromium.launch(), url = pathToFileURL('dist/admin/index.html').href;
  const desk = { viewport: { width: 1280, height: 760 } };
  const open = async (opts, where = url, before = null) => {
    const page = await (await browser.newContext({ locale: 'zh-CN', ...opts })).newPage();
    page.wrong = [];
    page.on('pageerror', (e) => page.wrong.push(e.message));
    if (before) page.more = await before(page);
    await page.goto(where);
    return page;
  };
  /** Puts a hand on the table: I am a guest and have to answer the admin on my right, who led a four; or I lead as the admin. */
  const stage = (page, how = 'answer') => page.evaluate((how) => {
    const c = (t) => t.split(' ').map((x) => (x === 'GJ' ? 52 : x === 'CJ' ? 53 : ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'].indexOf(x.slice(0, -1)) * 4 + 'hdsc'.indexOf(x.slice(-1))));
    const hands = { answer: ['3h 5h 6h 7h 8h 9h 9d Kh', '4h 10h Jh Qh', '4d 10d Jd Qd'], lead: ['3h 5h 6h 7h 8h 9h 9d Kh', '4h 10h Jh Qh', '4d 10d Jd Qd'], bid: ['3h 5h 6h 7h 8h 9h 9d Kh', '4h 10h Jh Qh', '4d 10d Jd Qd'], bomb: ['3h 9h', '4h 4d 4s 4c 5s', '5d GJ CJ'], long: ['3h 4h 5h 6h 7h 8h 9h 10h Jh Qh Kh Ah 2h 2d Ks 10s CJ', '3d 4d 5d 6d 7d 8d 9d 10d Jd Qd Kd Ad 2s 9s 8s 7s GJ', '3s 4s 5s 6s Js Qs As 2c Kc Qc Jc 10c 9c 8c 7c 6c 5c'], end: ['Kh', '3d 4d', '5d 6d'] }[how].map(c);
    const first = ['answer', 'bomb', 'long'].includes(how) ? 1 : 0, g = admin.Game.of(hands, c('3c 4c Ac'), first);
    if (how !== 'bid') g.act(first, { do: 'bid', n: 3 });
    if (how === 'answer') { g.act(1, { do: 'play', cards: c('4h') }); g.act(2, { do: 'no' }); }
    if (how === 'long') { g.act(1, { do: 'play', cards: c('3d 4d 5d 6d 7d 8d 9d 10d Jd Qd Kd Ad') }); g.act(2, { do: 'no' }); }
    if (how === 'end') g.s.hands[0] = c('Kh');
    admin.set(g, ['badger', 'elephant', 'chameleon']);
  }, how);
  const now = (page) => page.evaluate(() => { const s = admin.game.s, e = s.log.filter((e) => e.seat === 0).at(-1); return { up: [...document.querySelectorAll('#hand .up')].map((e) => +e.dataset.c).sort((a, b) => a - b).join(), hand: s.hands[0].length, act: e?.act, n: e?.n, phase: s.phase, bid: s.bid, admin: s.admin, laid: e?.cards?.join(), at: document.activeElement.dataset.c, paused: admin.paused }; });
  const ready = (page) => page.waitForFunction(() => admin.game?.s.end || (admin.resting && admin.game.s.ask === 0 && !document.querySelector('#hand.dealt')), null, { timeout: 60000 });
  /** What sticks out of the screen, or lies over something it must not cover. */
  const mess = (page) => page.evaluate(() => {
    const box = (e) => e.getBoundingClientRect(), all = (q) => [...document.querySelectorAll(q)].filter((e) => box(e).width), name = (e) => e.id || e.className || e.tagName, bad = [];
    for (const e of all('#hand .card, #acts button, #say, #bar > *, .who, .did em, .did .card, #pile .card, #pile p, #pile em, #kitty .card, #kitty small')) { const r = box(e); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push(`${name(e)} outside ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`); }
    const over = (a, b) => { for (const x of all(a)) for (const y of all(b)) { const p = box(x), q = box(y); if (p.left < q.right - 2 && p.right > q.left + 2 && p.top < q.bottom - 2 && p.bottom > q.top + 2) bad.push(`${name(x)} over ${name(y)}`); } };
    over('.seat .who', '#pile .card, #pile p, #pile em, #hand .card, #kitty .card'); over('#pile > *', '#hand .card, #kitty .card, #kitty small, #say'); over('.did em', '#pile .card, #pile em, #hand .card');
    for (const e of all('#bar > *, #acts button')) if (e.scrollWidth > e.clientWidth + 1) bad.push(`${name(e)} cut`);
    return [...new Set(bad)].join(', ');
  });

  if (part('page')) await Promise.all(Object.entries({ desk, upright: devices['iPhone 13'], lying: devices['iPhone 13 landscape'], small: devices['iPhone SE'], 'small lying': devices['iPhone SE landscape'] }).map(async ([name, opts]) => {
    const page = await open(opts), shot = (what) => page.screenshot({ path: `dist/out/admin-${name.replace(' ', '-')}-${what}.png` }), bad = [];
    const look = async (what) => { await page.waitForFunction(() => !document.querySelector('#hand.dealt') || admin.game.s.end); const m = await mess(page); if (m) bad.push(`${what}: ${m}`); await shot(what); };
    await shot('title');
    await page.evaluate(() => document.querySelector('#title [data-opens=rules]').click()); await shot('rules'); await page.click('.mn-foot button');
    await page.click('#start');
    check(`${name}: a hand is dealt, and the page says that a game is on`, await page.evaluate(() => document.body.classList.contains('playing') && admin.game.s.hands.every((h) => h.length === 17)));
    check(`${name}: the carpet of the hall lies under it`, await carpetSeen(page));
    await stage(page, 'bid'); await look('bid');
    await page.click('#acts button:last-child');
    await page.waitForTimeout(300); await look('admin');
    const won = await now(page);
    check(`${name}: three points make me the admin, with the kitty in my hand`, won.admin === 0 && won.bid === 3 && won.hand === 11 && (await page.locator('#kitty .card:not(.back)').count()) === 3);
    await page.evaluate(() => { const g = admin.Game.deal(12, 0); g.act(0, { do: 'bid', n: 3 }); admin.set(g, ['badger', 'elephant', 'chameleon']); });
    await look('twenty');
    await stage(page, 'long'); await look('long'); bad.push(...(await uprightWrong(page, 'admin')));
    // A click picks, the button plays. Two cards that are nothing cannot be played.
    await stage(page); await ready(page);
    const at = async (c) => { const b = await page.locator(`[data-c="${c}"]`).boundingBox(); return [b.x + 6, b.y + 8]; };
    await page.mouse.click(...(await at(40))); const one = await page.locator('#acts button').last().isEnabled();
    await page.mouse.click(...(await at(0))); const two = await page.locator('#acts button').last().isDisabled();
    await page.mouse.click(...(await at(0))); await page.locator('#acts button').last().click();
    check(`${name}: only what fits can be played, and is`, one && two && (await now(page)).laid === '40', JSON.stringify(await now(page)));
    // Real hands to the end, with the hints.
    await page.evaluate(() => admin.deal(11));
    for (let i = 0; i < 60; i++) {
      await ready(page);
      const phase = await page.evaluate(() => (admin.game.s.end ? 'over' : admin.game.s.phase));
      const m = await mess(page); if (m) bad.push(`step ${i}: ${m}`);
      if (phase === 'over' || i > 6) break;
      if (phase === 'bid') { await page.click('#acts button'); continue; }
      const hint = page.locator('#acts button').nth(-2);
      if (await hint.isEnabled()) { await hint.click(); await page.locator('#acts button').last().click(); } else await page.click('#acts button');
    }
    check(`${name}: nothing off the screen or in the way`, !bad.length, bad.join('; '));
    await page.click('#pause');
    const held = await page.evaluate(() => { const was = admin.game.s.log.length; for (let i = 0; i < 99; i++) admin.frame(0.1); return admin.paused && was === admin.game.s.log.length; });
    await shot('pause'); await page.click('#back');
    check(`${name}: the pause holds everything, and lets go`, held && !(await now(page)).paused);
    await stage(page, 'end'); await ready(page);
    await page.evaluate(() => { admin.game.s.hands[0] = [40]; admin.act(0, { do: 'play', cards: [40] }); });
    await page.waitForSelector('#done:not([hidden])', { timeout: 6000 }); await shot('end');
    { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'admin' && ['won', 'lost', 'draw'].includes(r.r) && !!r.n?.length, JSON.stringify(r)); }
    const end = await page.evaluate(() => [document.body.classList.contains('playing'), document.getElementById('done').scrollWidth > innerWidth, document.querySelectorAll('.end.win').length, ...[...document.querySelectorAll('.end i:nth-of-type(1)')].map((e) => parseInt(e.lastChild.textContent.replace('−', '-')))].join());
    check(`${name}: the end counts the points, doubled for the spring`, end === 'false,false,1,12,-6,-6', end);
    await page.click('#again');
    check(`${name}: another hand begins`, await page.evaluate(() => admin.game.s.first === 1 && admin.game.s.hands.flat().length === 51 && document.body.classList.contains('playing')) && !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }));

  if (part('page')) {
    const page = await open(desk);
    await page.click('#start');
    await page.evaluate(() => { admin.film(); }); await stage(page, 'bomb');
    const acts = await page.evaluate(() => {
      const all = [], m = admin.scene.move.bind(admin.scene), inside = [];
      admin.scene.move = (p, w) => { all.push(`${p} ${w}`); m(p, w); };
      for (const [p, cards] of [[1, [10]], [2, [9]], [0, null], [1, null], [2, [52, 53]]]) { while (!admin.resting) admin.frame(0.05); if (admin.game.s.end) break; admin.act(p, cards ? { do: 'play', cards } : { do: 'no' }); for (let i = 0; i < 20; i++) { admin.scene.tick(0.05); inside.push(...admin.scene.inside.filter((x) => x > 5)); } }
      return { all: all.join(), longest: admin.scene.longest, inside: inside.length };
    });
    check('the animals lay and knock, and no arm gets long or goes through a body', acts.all.startsWith('1 lay') && acts.longest > 5 && acts.longest < 42 && !acts.inside, JSON.stringify(acts));
    await page.context().close();
  }

  if (part('keys')) {
    const page = await open(desk);
    await page.click('#start'); await stage(page, 'bid');
    await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter');
    check('keys: the arrows and Enter bid', (await now(page)).bid === 1);
    await stage(page, 'bid'); await page.keyboard.press('2'); check('keys: a figure bids too', (await now(page)).bid === 2);
    await stage(page, 'bid'); await page.keyboard.press('0'); check('keys: nought is no', (await now(page)).act === 'no');
    await stage(page); await ready(page); await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowUp');
    check('keys: the arrows pick a card', (await now(page)).up === '0', (await now(page)).up); await page.keyboard.press('ArrowUp');
    await page.keyboard.press('h'); const up = (await now(page)).up; await page.keyboard.press('Enter');
    check('keys: H is a hint, Enter plays it', up !== '' && (await now(page)).laid === up, up);
    await stage(page); await page.keyboard.press('p'); check('keys: P passes', (await now(page)).act === 'no');
    await stage(page); await page.keyboard.press('Escape'); const held = (await now(page)).paused; await page.keyboard.press('h'); const still = (await now(page)).up === ''; await page.keyboard.press('Escape');
    check('keys: Escape pauses and goes on', held && still && !(await now(page)).paused);
    await page.keyboard.press('Escape'); await page.keyboard.press('u'); for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown'); for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Escape');
    check('keys: the look of the table, back to the pause', (await page.evaluate(() => admin.look.wood)) === 'maple' && (await now(page)).paused && !(await page.isVisible('#settings')));
    await page.click('#m-quit'); await page.reload();
    check('keys: and it is kept', (await page.evaluate(() => admin.look.wood)) === 'maple' && !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }

  if (part('pad')) {
    const page = await open(desk, url, (p) => plug(p, 'switch')), pad = page.more;
    await pad.press('up');
    check('pad: the title names its buttons', await page.evaluate(() => [...document.querySelectorAll('#title [data-mn-hint]')].filter((e) => e.checkVisibility()).map((e) => e.dataset.mnHint).join(' ')) === 'Y − X +', await page.evaluate(() => [...document.querySelectorAll('#title [data-mn-hint]')].filter((e) => e.checkVisibility()).map((e) => e.dataset.mnHint).join(' ')));
    check('pad: and starts at who is chosen', await page.evaluate(() => document.activeElement.matches('#heroes [aria-pressed=true]')), await pad.focus());
    await pad.press('east'); check('pad: the right button deals', await page.isVisible('#game'));
    await stage(page, 'bid'); await pad.frames(3); await pad.press('right', 'right', 'right', 'right');
    await page.screenshot({ path: 'dist/out/admin-pad-bid.png' });
    await pad.press('east'); check('pad: the cross and the right button bid', (await now(page)).bid === 3, JSON.stringify(await now(page)));
    await stage(page, 'bid'); await pad.frames(3); await pad.press('south'); check('pad: the lower one does not', (await now(page)).act === 'no');
    await stage(page); await ready(page); await pad.frames(3);
    await pad.press('right'); const a = (await now(page)).at; await pad.press('right'); const b = (await now(page)).at;
    await pad.press('east'); const up = (await now(page)).up; await pad.press('east');
    check('pad: the cross goes along the hand, the right button picks', a && b && a !== b && up === b && (await now(page)).up === '', `${a} ${b} ${up}`);
    await pad.press('west'); const hint = (await now(page)).up; check('pad: the left one is a hint, the buttons say which they are', hint !== '' && /B.*Y.*X/s.test(await page.textContent('#acts')), await page.textContent('#acts'));
    await page.screenshot({ path: 'dist/out/admin-pad.png' });
    await pad.press('north'); check('pad: the upper one plays', (await now(page)).laid === hint);
    await stage(page); await ready(page); await pad.frames(3); await pad.press('south'); check('pad: the lower one passes', (await now(page)).act === 'no');
    await pad.press('menu'); await pad.frames(2); const held = (await now(page)).paused, on = await pad.focus(); await pad.press('south'); await pad.frames(2);
    check('pad: the menu button pauses, the lower one goes on', held && on === 'back' && !(await now(page)).paused, `${held} ${on}`);
    await pad.press('menu'); await pad.frames(2); await page.focus('#paused [data-opens=rules]'); await pad.press('east'); await pad.frames(2); const rules = await page.isVisible('.mn-rules'); await pad.press('south'); await pad.frames(2);
    check('pad: the rules from there, and back', rules && !(await page.isVisible('.mn-rules')) && (await now(page)).paused);
    await pad.press('menu'); await pad.frames(2); const on2 = (await now(page)).paused; await pad.unplug(); check('pad: unplugging pauses', !on2 && (await now(page)).paused && !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }

  // Real touches, with the game inside a frame as on a shared page.
  if (part('touch')) await Promise.all(['iPhone SE', 'iPhone 13 landscape', 'iPhone 13'].map(async (name) => {
    const { viewport } = devices[name], frame = `dist/out/admin-frame-${viewport.width}.html`;
    writeFileSync(frame, `<meta name="viewport" content="width=device-width"><body style="margin:0"><iframe src="${url}" style="border:0;display:block;width:${viewport.width}px;height:${viewport.height}px"></iframe>`);
    const page = await open(devices[name], pathToFileURL(frame).href), f = page.frames()[1];
    await f.waitForSelector('#start');
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
    const tap = async (at) => { await touch('touchStart', at); await touch('touchEnd'); };
    const spot = async (sel) => { const b = await f.locator(sel).boundingBox(); return [b.x + Math.min(b.width / 2, 9), b.y + Math.min(b.height / 2, 11)]; };
    await tap(await spot('#start')); await stage(f, 'bid');
    await f.waitForFunction(() => !document.querySelector('#hand.dealt'));
    await tap(await spot('#acts button:nth-child(3)')); check(`${name}: a touch bids`, await f.waitForFunction(() => admin.game.s.bid === 2, null, { timeout: 4000 }).then(() => true, () => false));
    await stage(f, 'lead'); await ready(f);
    await tap(await spot('[data-c="40"]')); const one = (await now(f)).up; await tap(await spot('[data-c="40"]')); const none = (await now(f)).up;
    check(`${name}: a touch picks one card, another puts it back`, one === '40' && none === '', `${one} / ${none}`);
    const row = await f.evaluate(() => { const c = [...document.querySelectorAll('#hand .card')], y = c.at(-1).getBoundingClientRect().top; return c.filter((e) => Math.abs(e.getBoundingClientRect().top - y) < 14).slice(0, 3).map((e) => +e.dataset.c); });
    const a = await spot(`[data-c="${row[0]}"]`), b = await spot(`[data-c="${row[2]}"]`);
    await touch('touchStart', a); for (let i = 1; i <= 8; i++) await touch('touchMove', [a[0] + (b[0] - a[0]) * i / 8, a[1] + (b[1] - a[1]) * i / 8]); await touch('touchEnd');
    check(`${name}: a finger drawn over three cards picks those three`, (await now(f)).up === [...row].sort((x, y) => x - y).join(), `${(await now(f)).up} for ${row}, from ${a} to ${b}`);
    await f.evaluate(() => admin.choose([40])); await tap(await spot('#acts .go'));
    check(`${name}: a touch plays`, await f.waitForFunction(() => admin.game.s.played.includes(40), null, { timeout: 4000 }).then(() => true, () => false));
    await tap(await spot('#pause')); await f.waitForSelector('#paused:not([hidden])'); await tap(await spot('#paused [data-opens=settings]')); await f.evaluate(() => document.querySelector('#cloths').scrollIntoView()); await tap(await spot('#cloths [data-v=blue]')); await tap(await spot('#settings [data-do=close]')); await tap(await spot('#back'));
    check(`${name}: a finger pauses, changes the cloth and goes on`, await f.waitForFunction(() => admin.look.cloth === 'blue' && !admin.paused, null, { timeout: 3000 }).then(() => true, () => false) && !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }));

  // The website's page of every language: its own words everywhere, the way back to the list, nothing wider than the phone.
  if (part('words')) await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt'].flatMap((lang) => ['iPhone SE', 'iPhone SE landscape'].map(async (name) => {
    const lying = name.endsWith('landscape'), file = `dist/admin/test-${lang}-${+lying}.html`;
    writeFileSync(file, readFileSync('dist/admin/index.html', 'utf8').replace('<html lang="zh-CN">', `<html lang="${lang}" data-hall="games.html">`));
    const page = await open({ ...devices[name], locale: 'ja-JP' }, pathToFileURL(file).href), bad = [], shot = (what) => page.screenshot({ path: `dist/out/admin-${lang}-${lying ? 'lying-' : ''}${what}.png` });
    const wide = async (what) => { if (await page.evaluate(() => [...document.querySelectorAll('.mn-panel:not([hidden]),.mn-sheet:not([hidden])')].some((e) => e.scrollWidth > e.clientWidth))) bad.push(`${what} too wide`); if (await page.evaluate(() => document.body.innerText.includes('undefined'))) bad.push(`${what} undefined`); };
    const said = await page.evaluate(() => [document.documentElement.lang, document.querySelector('a.hall').getAttribute('href'), !document.getElementById('lang').checkVisibility()].join());
    await wide('title'); await page.evaluate(() => document.querySelector('#title [data-opens=rules]').click()); await wide('rules'); await shot('rules'); await page.click('.mn-foot button');
    await page.click('#start');
    for (const how of ['bid', 'answer', 'long']) { await stage(page, how); await page.waitForTimeout(250); await page.waitForFunction(() => !document.querySelector('#hand.dealt')); const m = [await mess(page), ...(await uprightWrong(page, 'admin'))].filter(Boolean).join(', '); if (m) bad.push(`${how}: ${m}`); await shot(how); }
    bad.push(...await steadyWrong(page, 'admin', lang));
    await page.click('#pause'); await wide('pause'); await page.click('#back');
    await stage(page, 'end'); await ready(page);
    await page.evaluate(() => { admin.game.s.hands[0] = [40]; admin.act(0, { do: 'play', cards: [40] }); });
    await page.waitForSelector('#done:not([hidden])'); await wide('end'); await shot('end');
    check(`${lang}, ${name}: its own page, the way back, nothing too wide or in the way`, said === `${lang},games.html,true` && !bad.length && !page.wrong.length, [said, ...bad, ...page.wrong].join('; '));
    rmSync(file);
    await page.context().close();
  })));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
