// Twenty-one as a race: the rules and the computer players on their own, then the page with a mouse, keys, a gamepad and fingers.
// Needs `bun build.mjs --blackjack` first. `rules`, `bots`, `page`, `coins`, `keys`, `pad`, `touch` or `words` runs one part.
import { pick, rules, settings, shut } from '../../test/menu-way.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { carpetSeen } from '../../test/carpet.mjs';
import { uprightWrong } from '../../test/upright.mjs';
import { plug } from '../../test/gamepad.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const bundle = await build({ stdin: { contents: "export * from './games/blackjack/src/rules'; export * from './games/blackjack/src/bots'; export { Rng } from './shared/engine';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, HOUSE, PLAYERS, RANKS, STYLES, SKILLS, Rng, count, leastBet, view, decide, table, risk, safest, stays } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
/** "10h 9s": hearts, diamonds, spades, clubs. */
const cards = (t) => (t ? t.split(' ').map((x) => RANKS.indexOf(x.slice(0, -1)) * 4 + 'hdsc'.indexOf(x.slice(-1))) : []);
/** A table before its bets. The first to bet is `first`; the cards go around twice, the bank last, and then as they are asked for. */
function sit(stacks, hand, top, first = 0) {
  const g = Game.start(1), l = PLAYERS.filter((p) => stacks[p]);
  Object.assign(g.s, { stacks: [...stacks], hand: hand - 1, gone: PLAYERS.filter((p) => !stacks[p]), first: l.at(l.indexOf(first) - 1) });
  g.deal(cards(top));
  return g;
}
const bet = (n) => ({ do: 'bet', n }), hit = { do: 'hit' }, stand = { do: 'stand' }, double = { do: 'double' }, split = { do: 'split' };
const play = (g, ...acts) => acts.every(([p, a]) => (p < 0 ? (g.next(), true) : g.act(p, a)));
const NEXT = [-1], EVEN = [1000, 1000, 1000, 0, 1000, 1000], TWO = [1000, 1000, 0, 0, 0, 0];
const finish = (g) => { while (!g.s.end) g.next(); return g; };

if (part('rules')) {
  const n = (t) => { const c = count(cards(t)); return `${c.n}${c.soft ? 's' : ''}`; };
  const c = ['Kh Qd', 'Ah Kd', 'Ah Ad', 'Ah 6d 10s', 'Ah Ad 9c', '10h 5d 7c', 'Ah Ad As Ac 7h'].map(n).join();
  check('cards are counted, an ace as eleven while it fits', c === '20,21s,12s,17,21s,22,21s', c);
  let g = sit(EVEN, 1, '10h 5h 6h 7h 9h 10d 9d 5d 6d 7d 9s 7s 3c');
  check('bets are made in turn and by the rules', g.s.ask === 0 && !g.act(1, bet(100)) && !g.act(0, hit) && !g.act(0, bet(10)) && !g.act(0, bet(110)) && !g.act(0, bet(1020)) && g.act(0, bet(100)) && g.s.ask === 1);
  play(g, [1, bet(20)], [2, bet(20)], [4, bet(20)], [5, bet(20)], NEXT);
  check('two cards each, the bank shows one', g.s.phase === 'play' && g.s.ask === 0 && g.s.hands[0][0].cards.join() === cards('10h 9d').join() && view(g, 0).bank.join() === cards('10d').join());
  check('who stands is done', g.act(0, stand) && g.s.ask === 1 && g.act(1, hit) && g.s.hands[1][0].cards.length === 3);
  play(g, [1, stand], [2, stand], [4, stand], [5, stand]);
  finish(g);
  check('the bank stops at 17 and pays as much as was bet', count(g.s.bank).n === 17 && g.s.stacks[0] === 1100 && g.s.stacks[1] === 980, g.s.stacks.join());
  g = sit(TWO, 16, 'Ah 9h 10d Kh 9d 6s 10s'); play(g, [0, bet(200)], [1, bet(160)], NEXT);
  check('21 at once needs no decision and pays half as much again', g.s.hands[0][0].how === 'natural' && g.s.ask === 1 && (g.act(1, stand), finish(g), g.s.stacks[0] === 1300 && g.s.stacks[1] === 1160), g.s.stacks.join());
  g = sit(TWO, 16, 'Ah 9h Ad Kh 9d Ks'); play(g, [0, bet(200)], [1, bet(160)], NEXT);
  check('a bank with 21 ends it at once, against 21 it is even', g.s.phase === 'bank' && (finish(g), g.s.stacks[0] === 1000 && g.s.stacks[1] === 840), g.s.stacks.join());
  g = sit(TWO, 16, '6h 10h 6d 5h 9d 10s 10c 4d 10d'); play(g, [0, bet(200)], [1, bet(160)], NEXT);
  check('double: one card for twice the bet', g.can().double && g.act(0, double) && g.s.hands[0][0].bet === 400 && g.s.hands[0][0].cards.length === 3 && g.s.ask === 1);
  g = sit(TWO, 16, '8h 10h 6d 8d 9d 10s 3h 10c 10d 10h'); play(g, [0, bet(200)], [1, bet(160)], NEXT);
  check('split: two hands, and only once', g.can().split && g.act(0, split) && g.s.hands[0].length === 2 && !g.can().split && g.can().double && g.s.stacks[0] === 600);
  play(g, [0, double]); check('then one after the other', g.s.at === 1 && g.s.hands[0][0].how === 'full' && g.s.stacks[0] === 400); play(g, [0, stand], [1, stand]); finish(g);
  check('each paid on its own', g.s.stacks[0] === 1600, `${g.s.stacks} bank ${count(g.s.bank).n}`);
  g = sit(TWO, 16, '10h 10d 6d 6h 9d 10s 10c 9c'); play(g, [0, bet(200)], [1, bet(160)], NEXT, [0, hit]);
  check('over 21 is lost, whatever the bank does', g.s.hands[0][0].how === 'bust' && g.s.ask === 1 && (g.act(1, stand), finish(g), g.s.stacks[0] === 800));
  g = sit([1000, 1000, 1000, 0, 1000, 900], 5, '10h 10d 9h 9d 7h 10s 10c 9c 9s 9h 10h 8c'); check('the fifth hand is the last before somebody leaves', g.until === 1);
  play(g, [0, bet(20)], [1, bet(20)], [2, bet(20)], [4, bet(20)], [5, bet(20)], NEXT); while (g.s.ask >= 0) g.act(g.s.ask, stand); finish(g);
  check('the one with the least leaves', g.s.end.out.join() === '5' && g.place(5) === 5 && g.left.length === 4, JSON.stringify(g.s.end));
  g.deal(); check('and the least bet goes up', g.s.hand === 6 && g.least === 40);
  g = sit([1000, 1000, 1000, 0, 980, 980], 5, '10h 10d 10s 9h 9d 10s 10c 9c 9s 9h 9c 8c'); play(g, [0, bet(20)], [1, bet(20)], [2, bet(20)], [4, bet(20)], [5, bet(20)], NEXT); while (g.s.ask >= 0) g.act(g.s.ask, stand); finish(g);
  check('with the same, nobody leaves and one more hand is played', g.s.end.tie && !g.s.end.out.length && (g.deal(), g.s.extra && g.s.hand === 5 && g.until === 1), JSON.stringify(g.s.end));
  g = sit([1000, 60, 1000, 0, 1000, 1000], 2, '10h 10d 9h 9d 7h 10s 10c 6c 9s 9h 10h 10c'); play(g, [0, bet(20)], [1, bet(60)], [2, bet(20)], [4, bet(20)], [5, bet(20)], NEXT); while (g.s.ask >= 0) g.act(g.s.ask, stand); finish(g);
  check('who has nothing left is out at once', g.s.end.out.join() === '1', g.s.stacks.join());
  g = sit([1000, 60, 1000, 0, 1000, 1000], 11, ''); g.act(0, bet(80)); check('who has less than the least bets it all', g.range().least === 60 && g.act(1, bet(60)));
  check('the least only goes up', Array.from({ length: 40 }, (_, i) => leastBet(i + 2) >= leastBet(i + 1)).every(Boolean) && leastBet(16) === 160);
  g = sit(EVEN, 1, ''); for (const p of PLAYERS) g.act(p, bet(20)); g.next(); const v = view(g, 0);
  check('a seat does not know the hidden card or the shoe', g.s.open || (v.bank.length === 1 && !('shoe' in v) && !('seed' in v)));
}

if (part('bots')) {
  const t = (c, b, d = true, s = false) => table(cards(c), b, d, s);
  check('the table is the known one', [t('10h 6d', 10), t('10h 6d', 6), t('6h 5d', 10), t('8h 8d', 10, true, true), t('Ah 7d', 9), t('Ah 7d', 8), t('10h 2d', 3), t('10h 2d', 4), t('10h Kd', 6, true, true), t('6h 5d', 10, false)].join() === 'hit,stand,double,split,hit,stand,hit,stand,stand,hit');
  check('how likely one more is too much', Math.round(risk(cards('10h 5d')) * 13) === 7 && risk(cards('Ah 5d')) === 0 && Math.round(risk(cards('10h Kd')) * 13) === 12);
  // The same view must give the same act, whatever the bank hides and the shoe holds.
  let blindly = true, n = 0;
  for (let i = 0; i < 30; i++) {
    const g = Game.start(i);
    for (let k = 0; !g.s.end && k < 60; k++) {
      if (g.s.ask < 0) { g.next(); continue; }
      const p = g.s.ask, style = STYLES[i % 5], a = decide(view(g, p), style, SKILLS[2], k), h = new Game(structuredClone(g.s));
      h.s.shoe.reverse(); h.s.seed = 999; if (!h.s.open && h.s.bank.length > 1) h.s.bank[1] = (h.s.bank[1] + 17) % 52;
      if (JSON.stringify(decide(view(h, p), style, SKILLS[2], k)) !== JSON.stringify(a)) blindly = false;
      n++; g.act(p, a);
    }
  }
  check('nobody looks at the hidden card or the shoe', blindly, `${n} decisions`);
  let g = sit([1000, 900, 0, 0, 0, 0], 20, '10h 10d 9h 6d 10s 8c', 1); g.act(1, bet(900)); g.act(0, bet(160)); g.next(); g.act(1, stand);
  const sure = safest(view(g, 0), 200, new Rng(3));
  check('a last hand is judged by staying, not by winning', sure.stays > 0.2 && sure.stays < 0.95 && stays(view(g, 0), stand, 200, new Rng(3)) > 0, JSON.stringify(sure));
  let whole = true, longest = 0;
  for (let i = 0; i < 24; i++) {
    const g = Game.start(i * 31 + 5);
    for (; g.s.dealt < 80; g.deal()) {
      for (let k = 0; !g.s.end && k < 200; k++) { if (g.s.ask < 0) g.next(); else if (!g.act(g.s.ask, decide(view(g, g.s.ask), STYLES[g.s.ask % 5], SKILLS[i % 3], i * 999 + g.s.dealt * 77 + k))) whole = false; }
      if (!g.s.end || g.s.stacks.some((x) => x < 0 || x !== Math.floor(x))) whole = false;
      if (g.over) break;
    }
    if (!g.over || PLAYERS.map((p) => g.place(p)).sort().join() !== '1,2,3,4,5') whole = false;
    longest = Math.max(longest, g.s.dealt);
  }
  check('24 whole games end with one winner', whole && longest < 45, `the longest took ${longest} hands`);
}

// ---- the page --------------------------------------------------------------------------------------
if (['page', 'coins', 'keys', 'pad', 'touch', 'words'].some(part)) {
  const { chromium, devices } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
  const browser = await chromium.launch();
  const url = pathToFileURL('dist/blackjack/index.html').href;
  const FOES = [['octopus', 'reader'], ['pig', 'miser'], ['fox', ''], ['turtle', 'steady'], ['shark', 'gambler']];
  const LONG = [['chameleon', 'reader'], ['capybara', 'miser'], ['kangaroo', ''], ['armadillo', 'steady'], ['elephant', 'gambler']];
  /** Sets the table, plays `acts`, and shows it. Only what the page does itself moves on from there. */
  const stage = (page, stacks, hand, top, acts = [], first = 0, foes = FOES, still = false) => page.evaluate(([stacks, hand, top, acts, first, foes, still]) => {
    const g = blackjack.Game.start(1), all = [0, 1, 2, 4, 5], l = all.filter((p) => stacks[p]);
    Object.assign(g.s, { stacks, hand: hand - 1, gone: all.filter((p) => !stacks[p]), first: l.at(l.indexOf(first) - 1) });
    g.deal(top);
    for (const [p, a] of acts) if (p < 0) g.next(); else if (!g.act(p, a)) throw new Error(`${p} may not ${JSON.stringify(a)}, ${g.s.ask} is asked`);
    blackjack.sit(g, [{ hero: 'badger', style: '' }, ...foes.map(([hero, style]) => ({ hero, style }))]);
    if (still) blackjack.film();
  }, [stacks, hand, cards(top), acts, first, foes, still]);
  /** I bet first. Then I have 15 against a ten, and can split or double in the second one. */
  const DEAL = '9h 10h 6h 7h 9s 10d 6s 9d 5d 10s 9c 7s 2h 2d 2s 3h 3d', PAIR = '8h 10h 6h 7h 9s 6d 8s 9d 5d 10s 9c 10s 3h 2d 2s 3h 3d 10h';
  const BETS = [[0, bet(100)], [1, bet(100)], [2, bet(100)], [4, bet(100)], [5, bet(100)], NEXT];
  const now = (page) => page.evaluate(() => { const g = blackjack.game, s = g?.s; return s && { ask: s.ask, hand: s.hand, phase: s.phase, end: !!s.end, mine: s.stacks[0], bet: s.bets[0], hands: s.hands[0], last: s.log.filter((e) => e.seat === 0).at(-1), to: blackjack.to, paused: blackjack.paused, seat: blackjack.seat, armed: document.querySelectorAll('.sure').length }; });
  /** What is off the screen, on top of something else, cut off, or too small for a finger. */
  const wrong = (page, finger = false) => page.evaluate((finger) => {
    const bad = [], box = (e) => e.getBoundingClientRect(), name = (e) => `${e.id || e.className || e.tagName}${e.closest('.seat') ? ` of ${e.closest('.seat').id}` : ''}`;
    const seen = (q) => [...document.querySelectorAll(q)].filter((e) => { const r = box(e); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden'; });
    const all = seen('.who, .seat em, .seat .card, #hand .card, #board .card, #say, #help, #stack, #mine em, #four button, #two button, #size button, #range, #b-go, #pause, #bar > *');
    for (const e of all) { const r = box(e); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push(`${name(e)} is off the screen`); }
    for (const e of seen('.who b, .who .coins, .seat em, #four button, #two button, #size button, #b-go, #help, #say, #bar > *, .plain, .big')) if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).display !== 'inline') bad.push(`${name(e)} is cut off: ${e.textContent}`);
    for (const e of seen('.who')) { const r = box(e); for (const t of e.querySelectorAll('b, .coins')) if (box(t).right > r.right + 1) bad.push(`${t.textContent} does not fit its seat`); }
    for (const e of seen('.lay')) for (const t of e.closest('.seat').querySelectorAll('.who b, .who .coins')) { const a = box(e), b = box(t); if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3) bad.push(`the cards are on ${t.textContent}`); }
    if (finger) for (const e of seen('#four button, #two button, #size button, #range, #b-go')) { const r = box(e); if (r.width < 42 || r.height < 42) bad.push(`${name(e)} is small: ${r.width.toFixed()} by ${r.height.toFixed()}`); }
    // Upright, a face is on its own plate, and what was said hangs from the lower edge of it.
    const plates = getComputedStyle(document.getElementById('table')).getPropertyValue('--plates').trim() === '1', own = (a, b, h) => plates && a.closest('.seat') && a.closest('.seat') === b.closest('.seat') && [a, b].some((e) => e.matches('.who')) && ([a, b].some((e) => e.matches('.body')) || h < 7);
    const parts = seen('.who, .seat em, .seat .body, .lay, #board, #say:not(:empty), #help, #hand, #stack, #mine em, #acts, #bar');
    for (let i = 0; i < parts.length; i++) for (let j = 0; j < i; j++) { const a = box(parts[i]), b = box(parts[j]), w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 3 && h > 3 && !own(parts[i], parts[j], h) && !parts[j].contains(parts[i]) && !parts[i].contains(parts[j])) bad.push(`${name(parts[i])} is on ${name(parts[j])} by ${w.toFixed()} by ${h.toFixed()}`); }
    return bad;
  }, finger);
  const open = async (opts, address = url) => { const page = await (await browser.newContext({ locale: 'zh-CN', ...opts })).newPage(); page.wrong = []; page.on('pageerror', (e) => page.wrong.push(e.message)); await page.goto(address); return page; };
  const settle = (page) => page.waitForTimeout(420);
  const DESK = { viewport: { width: 1280, height: 760 } };

  if (part('page')) {
    const page = await open(DESK);
    await page.click('#practice');
    check('a game begins', (await now(page)).hand === 1 && (await page.evaluate(() => document.body.classList.contains('playing'))));
    check('the carpet of the hall lies under it', await carpetSeen(page));
    await stage(page, EVEN, 1, DEAL);
    let s = await now(page);
    check('a tenth is on offer', s.ask === 0 && s.to === 100 && /100/.test(await page.textContent('#b-bet')), `${s.to}`);
    await page.click('#b-half'); check('half', (await now(page)).to === 500);
    const r = await page.locator('#range').boundingBox();
    await page.mouse.click(r.x + r.width - 3, r.y + r.height / 2); check('the slider ends at everything', (await now(page)).to === 1000);
    await page.click('#b-min'); check('least', (await now(page)).to === 20);
    await page.click('#b-bet'); s = await now(page); check('the bet is made', s.bet === 20 && s.mine === 980);
    await stage(page, EVEN, 1, DEAL); await page.click('#b-all'); s = await now(page); check('everything asks first', s.mine === 1000 && s.armed === 1);
    await page.waitForTimeout(3300); check('and forgets it after a while', !(await now(page)).armed);
    await page.click('#b-all'); await page.click('#b-all'); s = await now(page); check('then goes in', s.mine === 0 && s.last.all);
    await stage(page, EVEN, 1, DEAL, BETS);
    check('the bar says where I am, and what is wise', /15 \/ 21/.test(await page.textContent('#help')) && /54%/.test(await page.textContent('#help')) && /要牌/.test(await page.textContent('#help')), await page.textContent('#help'));
    check('one card of the bank is hidden, and named nowhere', (await page.locator('#board .back').count()) === 1 && (await page.locator('#board .card').count()) === 2);
    await page.click('#b-hit'); s = await now(page); check('one more card', s.hands[0].cards.length === 3 && s.ask === 0 && (await page.locator('#hand .card').count()) === 3);
    await page.click('#b-stand'); s = await now(page); check('and enough', s.hands[0].how === 'stand' && s.ask !== 0);
    await page.click('#b-go'); s = await now(page); check('the rest can be skipped', s.end && /下一手/.test(await page.textContent('#b-go')));
    await page.click('#b-go'); await page.waitForFunction(() => blackjack.game.s.hand === 2); check('and the next hand comes', true);
    await stage(page, EVEN, 1, PAIR, BETS); await page.click('#b-split'); s = await now(page);
    check('a pair is split', s.hands.length === 2 && s.mine === 800 && (await page.locator('#hand .set').count()) === 2 && (await page.locator('#hand .lit').count()) === 1);
    await page.click('#b-double'); s = await now(page); check('and doubled', s.hands[0].bet === 200 && s.mine === 700);
    await stage(page, EVEN, 5, PAIR, BETS); check('before somebody leaves, the chance to stay is told', /%/.test(await page.locator('#help .tip').last().textContent()) && (await page.locator('#help .tip').count()) === 3 && (await page.locator('#cut.near').count()) === 1, await page.textContent('#help'));
    // My cards come in once and then lie still while the others play.
    await stage(page, EVEN, 1, DEAL, [...BETS, [0, stand]]);
    await page.waitForTimeout(900);
    const still = await page.evaluate(async () => {
      const g = blackjack.game, cards = [...document.querySelectorAll('#hand .card')], at = () => JSON.stringify(cards.map((c) => { const r = c.getBoundingClientRect(); return [r.x, r.y, r.width]; })), first = at();
      let same = true, steps = 0;
      for (; !g.s.end && steps < 30; steps++) { if (g.s.ask < 0) g.next(); else g.act(g.s.ask, { do: 'stand' }); blackjack.redraw(); await new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))); if (at() !== first || cards.some((c) => !c.isConnected)) same = false; }
      return { same, steps };
    });
    check('my cards lie still while the others play', still.same && still.steps > 4, JSON.stringify(still));
    await page.click('#view'); check('the view changes', (await page.textContent('#view')) === '2D');
    await stage(page, EVEN, 1, DEAL, BETS);
    await page.evaluate(() => { window.scenes = []; for (const n of ['move', 'bank']) { const m = blackjack.scene[n].bind(blackjack.scene); blackjack.scene[n] = (p, w) => { scenes.push(n === 'bank' ? 'bank' : `${p} ${w}`); m(p, w); }; } });
    const acts = await page.evaluate(() => { blackjack.film(); const g = blackjack.game, all = [], act = (p, a) => { scenes.length = 0; if (p < 0) g.next(); else g.act(p, a); blackjack.redraw(); all.push(scenes.filter((x) => !x.includes('rake')).join()); for (let i = 0; i < 60; i++) blackjack.scene.tick(0.05); }; act(0, { do: 'hit' }); act(0, { do: 'stand' }); act(1, { do: 'stand' }); act(2, { do: 'double' }); while (g.s.ask > 0) act(g.s.ask, { do: 'stand' }); while (!g.s.end) act(-1); return { all: all.join(' / '), busy: blackjack.scene.busy, longest: blackjack.scene.longest }; });
    check('the animals do what is done', acts.all.startsWith('0 check,3 turn / 0 fold / 1 fold / 2 bet,3 turn / ') && acts.all.endsWith('bank') && !acts.busy && acts.longest < 40, JSON.stringify(acts));
    // Left in the middle and taken up again.
    await page.reload(); await page.click('#practice'); await stage(page, EVEN, 7, DEAL, BETS);
    await page.click('#pause'); check('the menu stops the game', (await now(page)).paused);
    await pick(page, '#helps [aria-pressed=false]'); await shut(page); await page.click('#back'); check('the helper can be switched off', (await page.locator('#help .tip').count()) === 0);
    await page.click('#pause'); await pick(page, '#helps [aria-pressed=false]'); await shut(page); await rules(page); check('the rules say who bets how', (await page.locator('#list .foe img').count()) === 4); await shut(page); await page.click('#m-quit');
    const was = await page.evaluate(() => JSON.parse(localStorage.getItem('blackjack')).table.s.hands.join());
    await page.reload(); await page.click('#resume');
    check('a game goes on after the page was closed', (await page.evaluate(() => blackjack.game.s.hands.join())) === was && (await now(page)).hand === 7);
    await page.evaluate(() => { const k = JSON.parse(localStorage.getItem('blackjack')); k.table.s.stacks[2] = -5; localStorage.setItem('blackjack', JSON.stringify(k)); Storage.prototype.setItem = () => {}; });
    await page.reload(); check('a broken one is left out', !(await page.isVisible('#resume')) && (await page.isVisible('#practice')));
    // Out, and the winner of all.
    await page.reload(); await page.click('#practice');
    await stage(page, [500, 1000, 0, 0, 0, 0], 20, '10h 10d 9s 5h 9h 10c', [[0, bet(160)], [1, bet(160)], NEXT, [0, stand], [1, stand], NEXT, NEXT]);
    await page.evaluate(() => blackjack.hurry()); await page.waitForSelector('#done:not([hidden])');
    { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'blackjack' && ['won', 'lost', 'draw'].includes(r.r) && !!r.n?.length, JSON.stringify(r)); }
    check('who has the least at the end is second', /第 2 名/.test(await page.textContent('#result')) && /练习桌/.test(await page.textContent('#returned')), await page.textContent('#result'));
    await page.click('#again'); check('and plays again', (await now(page)).hand === 1);
    await stage(page, [1500, 1000, 0, 0, 0, 0], 20, '10h 10d 9s 10c 9h 10c', [[0, bet(160)], [1, bet(160)], NEXT, [0, stand], [1, stand], NEXT, NEXT]);
    await page.evaluate(() => blackjack.hurry()); await page.waitForSelector('#done:not([hidden])');
    check('or first', (await page.evaluate(() => blackjack.game.over && blackjack.game.place(0) === 1)), await page.textContent('#result'));
    check('no errors', !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }

  if (part('coins')) {
    const page = await open(DESK);
    const purse = () => page.evaluate(() => JSON.parse(localStorage.getItem('byte-coins'))), rich = async (n) => { await page.evaluate((n) => { const p = JSON.parse(localStorage.getItem('byte-coins')); p.n = n; localStorage.setItem('byte-coins', JSON.stringify(p)); }, n); await page.reload(); };
    check('coins: too few, so only the practice table', !(await page.isVisible('#start')) && /700/.test(await page.textContent('#coins')), await page.textContent('#coins'));
    await page.click('#practice'); await page.click('#b-all').catch(() => {}); check('coins: which costs nothing', (await purse()).n === 300 && (await now(page)).seat === 0);
    await rich(2500); await page.click('#start');
    let p = await purse(); check('coins: a seat costs 1,000', p.n === 1500 && p.seats.blackjack.left === 1000 && (await now(page)).seat > 0);
    await page.waitForFunction(() => blackjack.game.s.ask === 0, null, { timeout: 15000 }); await page.click('#b-half'); await page.click('#b-bet');
    check('coins: a bet that lies on the table is not left', (await purse()).seats.blackjack.left === 500);
    await page.reload(); await page.click('#resume'); p = await purse(); check('coins: going on costs nothing again', p.n === 1500 && (await now(page)).seat === p.seats.blackjack.id);
    await page.evaluate(() => { const g = blackjack.game; for (let i = 0; !g.s.end && i < 99; i++) { if (g.s.ask < 0) g.next(); else g.act(g.s.ask, g.s.phase === 'bet' ? { do: 'bet', n: g.range().least } : { do: 'stand' }); } blackjack.redraw(); });
    p = await purse(); const left = (await now(page)).mine; check('coins: after a hand the seat has what I have', p.seats.blackjack.left === left, `${left}`);
    // To the end: everything I have comes back.
    const mine = await page.evaluate(() => { const g = blackjack.game; g.s.gone = [5, 4, 2, 1]; const n = g.s.stacks[0]; blackjack.hurry(); return n; });
    await page.waitForSelector('#done:not([hidden])'); p = await purse();
    check('coins: they come back at the end, once', p.n === 1500 && p.c === mine && !p.seats.blackjack && (await page.textContent('#returned')).includes(mine.toLocaleString('zh-CN')), `${p.n} ${mine} ${await page.textContent('#returned')}`);
    await page.click('#swap'); p = await purse(); check('coins: and are changed on a press', p.n === 1500 + mine && p.c === 0 && !(await page.isVisible('#swap')) && (await page.isVisible('#again')));
    await page.click('#again'); check('coins: again is a new seat', (await purse()).n === 500 + mine && (await purse()).c === 0);
    await page.click('#pause'); await page.click('#m-quit'); await page.click('#practice'); p = await purse(); check('coins: a table that was given up is paid back', p.n + p.c === 1500 + mine && !p.seats.blackjack, JSON.stringify(p));
    // The same table twice: the second page finds its seat gone.
    await rich(3000); await page.click('#start'); await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('byte-coins')); delete p.seats.blackjack; localStorage.setItem('byte-coins', JSON.stringify(p)); }); await page.reload();
    check('coins: a table without its seat cannot go on', !(await page.isVisible('#resume')));
    check('coins: no errors', !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }

  if (part('keys')) {
    const page = await open(DESK), key = (k) => page.keyboard.press(k);
    await page.focus('#practice'); await key('Enter'); check('keys: Enter starts', (await now(page))?.hand === 1);
    await stage(page, EVEN, 1, DEAL); let a = await now(page);
    await key('ArrowRight'); let b = await now(page); await key('ArrowLeft'); check('keys: the arrows change the bet', b.to > a.to && (await now(page)).to === a.to, `${a.to} ${b.to}`);
    await key('Enter'); check('keys: Enter bets', (await now(page)).bet === 100);
    await stage(page, EVEN, 1, DEAL); await key('a'); await page.waitForTimeout(200); check('keys: a short A does nothing', (await now(page)).mine === 1000);
    await page.keyboard.down('a'); await page.waitForTimeout(1100); check('keys: a long one is everything', (await now(page)).mine === 0); await page.keyboard.up('a');
    await stage(page, EVEN, 1, DEAL); await key('Space'); check('keys: space makes no bet', (await now(page)).bet === 0);
    await stage(page, EVEN, 1, DEAL, BETS); await key('Space'); check('keys: space takes a card', (await now(page)).hands[0].cards.length === 3);
    await key('s'); check('keys: S stands', (await now(page)).hands[0].how === 'stand');
    await key('Space'); check('keys: space skips the rest', (await now(page)).end); await key('Space'); await page.waitForFunction(() => blackjack.game.s.hand === 2, null, { timeout: 2000 });
    await stage(page, EVEN, 1, PAIR, BETS); await key('p'); check('keys: P splits', (await now(page)).hands.length === 2); await key('d'); check('keys: D doubles', (await now(page)).hands[0].bet === 200);
    await key('v'); check('keys: V changes the view', !(await page.evaluate(() => blackjack.look.tilt)));
    await key('Escape'); a = await now(page); await key('Escape'); check('keys: Escape opens and closes the menu', a.paused && !(await now(page)).paused);
    check('keys: no errors', !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }

  if (part('pad')) {
    const page = await (await browser.newContext({ ...DESK, locale: 'zh-CN' })).newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const pad = await plug(page, 'switch');
    await page.goto(url); await page.waitForTimeout(300); await pad.press('up');
    check('pad: the title names its buttons', /^[XY]$/.test(await page.getAttribute('#title [data-opens=guide]', 'data-mn-hint')));
    await page.evaluate(() => document.getElementById('practice').focus()); await pad.press('east'); check('pad: the right button starts', (await now(page))?.hand === 1);
    await stage(page, EVEN, 1, DEAL); await pad.frames(2);
    let a = await now(page); await pad.press('right'); check('pad: the cross changes the bet', (await now(page)).to > a.to);
    await pad.press('east'); check('pad: the right one bets', (await now(page)).bet > 100);
    await stage(page, EVEN, 1, DEAL); await pad.press('north'); check('pad: a short press is not everything', (await now(page)).mine === 1000);
    await pad.hold('north'); await page.waitForTimeout(1100); check('pad: a long one is', (await now(page)).mine === 0); await pad.hold('north', false);
    await stage(page, EVEN, 1, PAIR, BETS); await pad.frames(2);
    check('pad: the buttons say which they are', /A/.test(await page.textContent('#b-hit')) && /B/.test(await page.textContent('#b-stand')) && /X/.test(await page.textContent('#b-split')));
    await pad.press('north'); check('pad: the upper one splits', (await now(page)).hands.length === 2); await pad.press('west'); check('pad: the left one doubles', (await now(page)).hands[0].bet === 200);
    await stage(page, EVEN, 1, DEAL, BETS); await pad.press('east'); check('pad: the right one takes a card', (await now(page)).hands[0].cards.length === 3); await pad.press('south'); check('pad: the lower one stands', (await now(page)).hands[0].how === 'stand');
    await pad.frames(3); await pad.press('east'); check('pad: the rest is skipped', (await now(page)).end); await pad.press('east'); await page.waitForFunction(() => blackjack.game.s.hand === 2, null, { timeout: 2000 });
    await pad.press('view'); check('pad: View changes the view', !(await page.evaluate(() => blackjack.look.tilt)));
    await pad.press('menu'); a = await now(page); await pad.press('south'); check('pad: the menu', a.paused && !(await now(page)).paused);
    await pad.press('menu'); await page.evaluate(() => document.getElementById('m-quit').focus()); await pad.press('east'); check('pad: and home', await page.isVisible('#title'));
    check('pad: no errors', !errors.length, errors.join('; '));
    await page.context().close();
  }

  if (part('touch')) await Promise.all(['iPhone SE', 'iPhone SE landscape', 'iPhone 13', 'iPhone 13 landscape'].map(async (name) => {
    // With the game inside a frame, as on a shared page.
    const { viewport } = devices[name], frame = `dist/out/blackjack-frame-${viewport.width}.html`;
    writeFileSync(frame, `<meta name="viewport" content="width=device-width"><body style="margin:0"><iframe src="${url}" style="border:0;display:block;width:${viewport.width}px;height:${viewport.height}px"></iframe>`);
    const page = await open(devices[name], pathToFileURL(frame).href), f = page.frames()[1];
    await f.waitForSelector('#practice');
    const cdp = await page.context().newCDPSession(page), touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
    const spot = async (sel, x = 0.5) => { const b = await f.locator(sel).boundingBox(); return [b.x + b.width * x, b.y + b.height / 2]; };
    const tap = async (sel) => { await touch('touchStart', await spot(sel)); await touch('touchEnd'); await page.waitForTimeout(60); };
    check(`${name}: no words about keys`, !(await f.locator('#title [data-mn-hint]').count()));
    await tap('#practice'); check(`${name}: a finger starts`, (await now(f))?.hand === 1);
    await stage(f, EVEN, 1, DEAL);
    const s = await now(f), at = await spot('#range', 0.3), end = await spot('#range', 0.7);
    await touch('touchStart', at); for (let i = 1; i <= 8; i++) await touch('touchMove', [at[0] + (end[0] - at[0]) * i / 8, at[1]]); await touch('touchEnd');
    const t = await now(f); check(`${name}: a finger draws the slider`, t.to > s.to && t.to < 1000, `${s.to} ${t.to}`);
    // At once: Chrome gives no click this soon after a drag.
    await tap('#b-bet'); check(`${name}: and bets straight away`, (await now(f)).bet === t.to);
    await stage(f, EVEN, 1, DEAL); await tap('#b-all'); const one = await now(f); await tap('#b-all'); check(`${name}: two touches for everything`, one.mine === 1000 && (await now(f)).mine === 0);
    await stage(f, EVEN, 1, DEAL, BETS); await tap('#b-hit'); check(`${name}: takes a card`, (await now(f)).hands[0].cards.length === 3); await tap('#b-stand'); await tap('#b-go'); check(`${name}: stands and skips`, (await now(f)).end);
    await stage(f, EVEN, 1, PAIR, BETS); await tap('#b-split'); await tap('#b-double'); check(`${name}: splits and doubles`, (await now(f)).hands[0].bet === 200 && (await now(f)).hands.length === 2);
    await tap('#view'); check(`${name}: the view`, !(await f.evaluate(() => blackjack.look.tilt)));
    await tap('#pause'); await tap('#back'); check(`${name}: the menu`, !(await now(f)).paused && !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }));

  // Every language on the website's own page, on every kind of screen: nothing cut off or on top of something else.
  if (part('words')) await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt'].filter((l) => !process.argv[3] || l === process.argv[3]).map(async (lang) => {
    const file = `dist/blackjack/test-${lang}.html`;
    writeFileSync(file, readFileSync('dist/blackjack/index.html', 'utf8').replace('<html lang="zh-CN">', `<html lang="${lang}" data-hall="games.html">`));
    const RICH = [3260, 2310, 1460, 0, 1980, 2100], LAST = [...[0, 1, 2, 4, 5].map((p) => [p, bet(p === 2 ? 1460 : 320)]), NEXT];
    // Everybody takes many small cards: five for each seat, six for me, five for the bank.
    const SMALL = '2h 2d 2s 2c 2h 2d 3h 3d 3s 3c 3h 3s Ah Ad As 4c Ah Ad 9s Ah Ad 9s Ah Ad 9s Ah Ad 9s Ac As Ac 5h 5d', MANY = [...LAST, ...[0, 0, 0, 0].map((p) => [p, hit]), [0, stand], ...[1, 2, 4, 5].flatMap((p) => [[p, hit], [p, hit], [p, hit], [p, stand]])];
    const PAIRS = '8h 8d 10s 9c 9h 6d 8s 8c 10h 9d 9s 10c 3h 2h 2d 2s 3c 3d 3s 2c 2h 2s 4h 4d 4s 4c 10s 10h', SPLIT = [...LAST, [0, split]], SPLITS = [...SPLIT, [0, stand], [0, stand], ...[1, 5].flatMap((p) => p === 1 ? [[1, split], [1, stand], [1, stand], [2, stand], [4, split], [4, stand], [4, stand]] : [[5, split], [5, stand], [5, stand]])];
    for (const [size, opts] of Object.entries({ desk: { viewport: { width: 1280, height: 720 } }, small: { viewport: { width: 1024, height: 640 } }, tablet: { viewport: { width: 768, height: 1024 } }, 'iPhone SE': devices['iPhone SE'], 'iPhone SE landscape': devices['iPhone SE landscape'], 'iPhone 13': devices['iPhone 13'], 'iPhone 13 landscape': devices['iPhone 13 landscape'], 'iPhone 15 Pro Max': devices['iPhone 15 Pro Max'] })) {
      const page = await open({ ...opts, locale: 'ja-JP' }, pathToFileURL(file).href), finger = !!opts.hasTouch, bad = []; let lies;
      const shot = (what) => page.screenshot({ path: `dist/out/blackjack-${lang}-${size.replaceAll(' ', '')}-${what}.png` });
      const look = async (what) => { await page.waitForTimeout(what === 'many' ? 1400 : 500); await page.evaluate(() => { for (let i = 0; i < 40; i++) blackjack.scene.tick(0.1); }); bad.push(...[...(await wrong(page, finger)), ...(await uprightWrong(page, 'blackjack'))].map((x) => `${what}: ${x}`)); const here = await page.evaluate(() => { const b = document.getElementById('hand').getBoundingClientRect(); return `${b.x.toFixed(1)} ${b.y.toFixed(1)} ${b.width.toFixed(1)}`; }); if (here !== (lies ??= here)) bad.push(`${what}: my cards moved from ${lies} to ${here}`); await shot(what); };
      const wide = async (what) => { if (await page.evaluate(() => [...document.querySelectorAll('.mn-panel,.mn-sheet')].filter((e) => e.checkVisibility()).some((e) => e.scrollWidth > e.clientWidth))) bad.push(`${what} is too wide`); await shot(what); };
      if (await page.evaluate(() => document.querySelector('a.hall').getAttribute('href') !== 'games.html' || document.getElementById('lang').checkVisibility() || document.body.innerText.includes('undefined'))) bad.push('not the page of the website');
      await wide('title'); await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('byte-coins')); p.n = 12345; p.c = 640; localStorage.setItem('byte-coins', JSON.stringify(p)); }); await page.reload(); await wide('title-rich');
      await rules(page); await wide('rules'); await shut(page); await settings(page); await wide('look'); await shut(page);
      await stage(page, RICH, 12, SMALL, LAST.slice(1, 5), 1, LONG, true); await look('bet'); await page.click('#b-all'); await look('sure');
      await stage(page, RICH, 5, SMALL, LAST, 0, LONG, true); await look('play');
      await stage(page, RICH, 5, PAIRS, SPLIT, 0, LONG, true); await look('split');
      await stage(page, RICH, 5, PAIRS, SPLITS, 0, LONG, true); await page.evaluate(() => { blackjack.game.next(); blackjack.redraw(); }); await look('splits');
      await stage(page, RICH, 5, SMALL, MANY, 0, LONG, true); await look('many'); await page.evaluate(() => { const g = blackjack.game; while (!g.s.end) g.next(); blackjack.redraw(); }); await look('end');
      await page.click('#pause'); await wide('menu'); await page.click('#back');
      await page.evaluate(() => { const g = blackjack.game; g.s.gone = [4, 5, 1, 0]; blackjack.hurry(); blackjack.frame(1); });
      await wide('done');
      check(`${lang}, ${size}: everything fits`, !bad.length && !page.wrong.length, [...new Set([...bad, ...page.wrong])].slice(0, 12).join('; '));
      await page.context().close();
    }
    rmSync(file);
  }));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
