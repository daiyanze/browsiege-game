// Texas hold'em: the hands, the rules and the computer players on their own, then the page with a mouse, keys, a gamepad and fingers.
// Needs `bun build.mjs --poker` first. `rules`, `bots`, `page`, `keys`, `pad`, `touch`, `purse` or `words` runs one part.
import { pick, rules, settings, shut, to } from '../../test/menu-way.mjs';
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
const bundle = await build({ stdin: { contents: "export * from './games/poker/src/rules'; export * from './games/poker/src/bots'; export * from './games/poker/src/hand';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
const { Game, HOUSE, bigBlind, view, decide, chance, blind, better, score, kindOf, made, draws, KINDS, RANKS, STYLES, SKILLS } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
/** "10h 9s": hearts, diamonds, spades, clubs. */
const cards = (t) => (t ? t.split(' ').map((x) => RANKS.indexOf(x.slice(0, -1)) * 4 + 'hdsc'.indexOf(x.slice(-1))) : []);
const kind = (t) => KINDS[kindOf(score(cards(t)))];
const over = (a, b) => score(cards(a)) > score(cards(b));
const call = { do: 'call' }, fold = { do: 'fold' }, raise = (to) => ({ do: 'raise', to });
/** A table before its next hand: what everybody has, who had the button, the hand to come, and the cards from the top. */
function table(stacks, button = 5, hand = 1, top = '') {
  const g = Game.start(1);
  Object.assign(g.s, { stacks: [...stacks], button: (button + 5) % 6, hand: hand - 1, gone: stacks.flatMap((n, p) => (n ? [] : [p])) });
  g.deal(cards(top));
  return g;
}
const play = (g, ...acts) => acts.every(([p, a]) => (p < 0 ? (g.next(), true) : g.act(p, a)));
const NEXT = [-1];
const DEAL = 'Ah Jh 9s 9c Kd Qd 7h 6h 10s 10c 8c 8d Qh 10h 4s 2h 9d';

if (part('rules')) {
  check('every kind of hand', ['As Jd 8h 5c 2d', '10h 10c Ad 6s 3c', 'Ah As 9d 9c 5h', '7h 7s 7d Kc 2s', '6d 7s 8c 9h 10s', '3h 7h 9h Jh Ah', 'Kh Kd Kc 8s 8d', 'Qh Qd Qs Qc 4d', '5s 6s 7s 8s 9s'].map(kind).join() === KINDS.join());
  check('five of seven', kind('Ah 2d 3c 4s 5h Kd Kc') === 'straight' && kind('Kh Kd Kc 8s 8d 8c 2h') === 'full' && kind('2h 4h 6h 8h 10h 9h As') === 'flush' && kind('Ah Ad Kc Kd Qs Qh 2c') === 'pairs');
  check('the ace is high and low, and never in the middle', kind('10h Jd Qs Kc Ah') === 'straight' && kind('Ah 2d 3s 4c 5h') === 'straight' && kind('Qh Kd As 2c 3h') === 'high' && over('2d 3s 4c 5h 6h', 'Ah 2d 3s 4c 5h'));
  check('the rest decides', over('Ah Ad Kc 5s 3d', 'As Ac Qc Js 10d') && over('Kh Kd 2c 2s Ad', 'Ks Kc 2h 2d Qd') && over('3h 7h 9h Kh Ah', '2s 7s 9s Ks As') && over('Kh Kd Kc 2s 2d', 'Qh Qd Qc As Ad'));
  check('and is the same when only the suits differ', score(cards('Ah Kd 9c 5s 3d')) === score(cards('As Kc 9d 5h 3h')));
  check('two pair out of three', score(cards('Ah Ad Kc Kd Qs Qh Jc')) === score(cards('Ah Ad Kc Kd Qs 2h 3c')));
  // Against a slow and simple judge, on many hands.
  const slow = (five) => { const r = five.map((c) => c >> 2).sort((a, b) => b - a), n = (x) => r.filter((y) => y === x).length, by = [...r].sort((a, b) => n(b) - n(a) || b - a), shape = [...new Set(by)].map(n).join(''), fl = five.every((c) => (c & 3) === (five[0] & 3)), low = r.join() === '12,3,2,1,0', st = low || (shape === '11111' && r[0] - r[4] === 4); const k = st && fl ? 8 : shape === '41' ? 7 : shape === '32' ? 6 : fl ? 5 : st ? 4 : shape === '311' ? 3 : shape === '221' ? 2 : shape === '2111' ? 1 : 0; return [k, ...(low && st ? [3, 2, 1, 0, -1] : by)].reduce((a, x) => a * 20 + x + 1, 0); };
  const five = (seven) => { let best = 0; for (let i = 0; i < 7; i++) for (let j = 0; j < i; j++) best = Math.max(best, slow(seven.filter((_, k) => k !== i && k !== j))); return best; };
  let same = true, shows = true, x = 12345;
  const rnd = () => (x = (Math.imul(x, 1103515245) + 12345) >>> 0) / 2 ** 32;
  for (let n = 0; n < 6000; n++) {
    const d = Array.from({ length: 52 }, (_, i) => i); for (let i = 0; i < 12; i++) { const j = i + Math.floor(rnd() * (52 - i)); [d[i], d[j]] = [d[j], d[i]]; }
    // Half of them share a board, so that close ones come up.
    const a = d.slice(0, 7), b = n % 2 ? [...d.slice(2, 7), d[8], d[9]] : d.slice(5, 12);
    if (Math.sign(score(a) - score(b)) !== Math.sign(five(a) - five(b))) same = false;
    if (n < 800) { const m = made(a); if (m.cards.length !== 5 || score(m.cards) !== m.score) shows = false; }
  }
  check('6,000 pairs of hands come out as a slow judge has it', same);
  check('the five that count are found', shows);
  const d = (h, b) => JSON.stringify(draws(cards(h), cards(b)));
  check('what is missing to a flush or a straight', d('Ah Jh', 'Qh 10h 4s') === '{"flush":true,"straight":1}' && d('8s 7d', '6h 5c Ks') === '{"flush":false,"straight":2}' && d('2s 3d', '9h Jh Qh 10h') === '{"flush":false,"straight":0}', d('2s 3d', '9h Jh Qh 10h'));

  let g = table([2000, 2000, 2000, 2000, 2000, 2000]);
  check('the two after the button pay the blinds, the next speaks', g.s.button === 5 && g.s.bets.join() === '10,20,0,0,0,0' && g.s.ask === 2);
  check('52 cards, two each, all different', new Set([...g.s.deck, ...g.s.hole.flat()]).size === 52 && g.s.hole.every((h) => h.length === 2));
  check('nobody speaks out of turn', !g.act(3, call) && !g.act(2, raise(30)) && !g.act(2, raise(39)) && !g.act(2, raise(2001)) && !g.act(2, raise(50.5)));
  play(g, [2, call], [3, call], [4, call], [5, call], [0, call]);
  check('the big blind may still raise', g.s.ask === 1 && g.can().call === 0 && g.can().least === 40);
  play(g, [1, call]);
  check('then three cards follow, and the small blind speaks first', g.s.ask === -1 && (g.next(), g.s.board.length === 3) && g.s.ask === 0 && g.s.put.join() === '20,20,20,20,20,20');
  play(g, [0, call], [1, raise(60)]);
  check('a raise has to be as large as the last one', g.can().call === 60 && g.can().least === 120);
  play(g, [2, raise(200)]);
  check('or larger, if that was', g.can().least === 340);
  play(g, [3, fold], [4, fold], [5, fold], [0, fold], [1, fold]);
  g.next();
  check('who is left alone gets it all, and shows nothing', g.s.end && !g.s.end.shown && g.s.end.pots[0].won.join() === '2' && g.s.stacks.join() === '1980,1920,2160,1980,1980,1980' && view(g, 0).shown.every((h) => !h), g.s.stacks.join());

  g = table([2000, 2000, 2000, 500, 2000, 2000]);
  play(g, [2, raise(400)], [3, raise(500)], [4, call], [5, fold], [0, fold], [1, fold]);
  check('a small all-in does not let the first raise again', g.s.ask === 2 && g.can().call === 100 && g.can().most === 0 && !g.act(2, raise(2000)) && g.act(2, call));
  g = table([2000, 2000, 2000, 500, 700, 2000]);
  play(g, [2, raise(300)], [3, raise(500)], [4, raise(700)], [5, call], [0, fold], [1, fold]);
  check('two small ones that make a whole one do', g.s.ask === 2 && g.can().most === 2000);

  g = table([3260, 2310, 1450, 1980, 900, 2100], 5, 30, DEAL);
  play(g, [2, call], [3, call], [4, call], [5, fold], [0, call], [1, call], NEXT, [0, raise(3160)], [1, call], [2, fold], [3, call], [4, call]);
  g.next();
  check('hands are open once nobody can bet', g.s.open && g.s.ask === -1 && view(g, 0).shown[4]?.length === 2 && !view(g, 0).shown[2]);
  play(g, NEXT, NEXT);
  check('side pots: everybody plays for what they have paid', g.s.end.pots.map((p) => `${p.amount}:${p.seats.join('')}`).join(' ') === '3700:0134 3240:013 660:01' && g.s.stacks[0] === 3260 - 2310 + 7600, `${g.s.end.pots.map((p) => `${p.amount}:${p.seats.join('')}`).join(' ')} ${g.s.stacks}`);
  check('who had more is placed better', g.s.gone.join() === '4,3,1' && g.place(4) === 6 && g.place(1) === 4 && g.place(0) === 0);
  g = table([1000, 3000, 2000, 2000, 2000, 2000], 5, 1, 'Ah Ad Kh Kd Qh Qd 2c 3d 4c 5d 7h 8d As Ks Qs 9c 6d');
  play(g, [2, raise(2000)], [3, fold], [4, fold], [5, fold], [0, call], [1, call], NEXT, NEXT, NEXT, NEXT);
  check('the best hand wins only its share, the second the rest', g.s.stacks.join() === '3000,3000,0,2000,2000,2000', g.s.stacks.join());
  g = table([2000, 2000, 2000, 2000, 2000, 2000], 5, 1, '2h 3d Ah Kd As Kc 2c 3c 4c 5d 7h 8d Qs Js 10s 9h 9d');
  play(g, [2, call], [3, fold], [4, fold], [5, fold], [0, raise(45)], [1, call], [2, call], NEXT, [0, fold], [1, call], [2, call], NEXT, [1, call], [2, call], NEXT, [1, call], [2, call], NEXT);
  check('a pot that does not divide: the odd one goes to the first after the button', g.s.end.pots[0].won.join() === '1,2' && g.s.stacks[1] === 1955 + 68 && g.s.stacks[2] === 1955 + 67, g.s.stacks.join());

  g = table([1000, 0, 0, 1000, 0, 0], 3);
  check('two left: the button is the small blind and speaks first', g.s.button === 3 && g.s.bets.join() === '20,0,0,10,0,0'.replace('20,0,0,10', '20,0,0,10') && g.s.ask === 3);
  play(g, [3, call], [0, call], NEXT);
  check('and last after the flop', g.s.ask === 0);
  g = table([5, 0, 0, 1000, 0, 0], 3);
  check('who cannot pay the big blind is in with all they have, and the other need not act', g.s.stacks[0] === 0 && g.s.ask === -1);
  play(g, NEXT, NEXT, NEXT, NEXT);
  check('what nobody met comes back', g.s.end && g.s.stacks.reduce((a, b) => a + b) === 1005 && g.s.end.pots.reduce((n, p) => n + p.amount, 0) === 10);
  g = table([2000, 2000, 5, 2000, 2000, 2000], 5);
  play(g, [2, call]);
  check('all in for less than the blind', g.s.stacks[2] === 0 && g.s.ask === 3 && g.can().call === 20);
  check('the blinds only go up', Array.from({ length: 140 }, (_, i) => bigBlind(i + 2) >= bigBlind(i + 1) && bigBlind(i + 1) % 2 === 0).every(Boolean) && bigBlind(8) === 20 && bigBlind(9) === 40);
  const v = view(g, 3), told = JSON.stringify(v);
  check('a seat knows its own cards only', !('deck' in v) && !('seed' in v) && v.hole.join() === g.s.hole[3].join() && v.shown.every((h) => !h) && !told.includes('"deck"'));
}

if (part('bots')) {
  const hand = (t) => better(...cards(t));
  check('aces are the best to start with, 3-2 the worst', hand('Ah Ad') < 0.005 && hand('2h 3d') > 0.98 && hand('Ah Kh') < hand('Ah Kd') && hand('10h 9h') < hand('10h 2d'));
  const near = (a, b, d = 0.02) => Math.abs(a - b) < d;
  check('odds as known: aces 85% against one, 49% against five', near(blind(cards('Ah Ad'), [], 1, 1, 6000), 0.852) && near(blind(cards('Ah Ad'), [], 5, 1, 6000), 0.492), `${blind(cards('Ah Ad'), [], 1, 1, 6000)} ${blind(cards('Ah Ad'), [], 5, 1, 6000)}`);
  check('certain ones too', blind(cards('Ah Kh'), cards('Qh Jh 10h 2c 3d'), 5, 1) === 1 && near(blind(cards('2c 3d'), cards('Ah Kh Qh Jh 10h'), 2, 1), 1 / 3, 1e-9));
  // The same view must give the same act, whatever is in the other hands and in the deck.
  let blindly = true, n = 0;
  for (let i = 0; i < 60; i++) {
    const g = Game.start(i);
    for (let k = 0; !g.s.end && k < 40; k++) {
      if (g.s.ask < 0) { g.next(); continue; }
      const p = g.s.ask, style = Object.values(STYLES)[i % 5], a = decide(view(g, p), style, SKILLS[2], k), h = new Game(structuredClone(g.s));
      const hidden = [...h.s.deck, ...h.s.hole.flatMap((c, q) => (q === p ? [] : c))].reverse();
      h.s.hole = h.s.hole.map((c, q) => (q === p ? c : hidden.splice(0, c.length))); h.s.deck = hidden; h.s.seed = 999;
      if (JSON.stringify(decide(view(h, p), style, SKILLS[2], k)) !== JSON.stringify(a)) blindly = false;
      n++; g.act(p, a);
    }
  }
  check('nobody looks at other cards or the deck', blindly, `${n} decisions`);
  let whole = true, longest = 0; const ids = Object.keys(STYLES), came = {}, raised = {}, hands = {};
  for (let t = 0; t < 24; t++) {
    const g = Game.start(t * 31 + 5);
    for (; !g.over && g.s.hand < 300; g.deal()) {
      for (let k = 0; !g.s.end && k < 500; k++) { if (g.s.ask < 0) g.next(); else if (!g.act(g.s.ask, decide(view(g, g.s.ask), STYLES[ids[g.s.ask % 5]], SKILLS[t % 3], t * 9999 + g.s.hand * 77 + k))) { whole = false; g.act(g.s.ask, fold); } }
      if (!g.s.end || g.s.stacks.some((x) => x < 0 || x !== Math.floor(x)) || g.s.stacks.reduce((a, b) => a + b) !== HOUSE.seats * HOUSE.stack) whole = false;
      if (g.over) break;
    }
    if (!g.over) whole = false;
    longest = Math.max(longest, g.s.hand);
    g.s.seen.slice(0, 5).forEach((s, p) => { const id = ids[p]; came[id] = (came[id] ?? 0) + s.came; raised[id] = (raised[id] ?? 0) + s.raised; hands[id] = (hands[id] ?? 0) + s.hands; });
  }
  check('24 whole games end with one winner and every cookie', whole, `the longest took ${longest} hands`);
  const r = (o, id) => o[id] / hands[id];
  check('the five can be told apart', r(came, 'rock') < 0.27 && r(came, 'caller') > 0.5 && r(raised, 'caller') < 0.18 && r(raised, 'liar') > 0.28 && r(raised, 'hunter') > r(raised, 'rock') * 1.6, ids.map((id) => `${id} ${(r(came, id) * 100).toFixed(0)}/${(r(raised, id) * 100).toFixed(0)}`).join(', '));
}

// ---- the page --------------------------------------------------------------------------------------
if (['page', 'keys', 'pad', 'touch', 'purse', 'words'].some(part)) {
  const { chromium, devices } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
  const browser = await chromium.launch();
  const url = pathToFileURL('dist/poker/index.html').href;
  const FOES = [['octopus', 'reader'], ['pig', 'caller'], ['fox', 'liar'], ['turtle', 'rock'], ['shark', 'hunter']];
  const LONG = [['chameleon', 'reader'], ['capybara', 'caller'], ['kangaroo', 'liar'], ['armadillo', 'rock'], ['elephant', 'hunter']];
  /** Sets the table, plays `acts`, and shows it. Only what the page does itself moves on from there. */
  const stage = (page, stacks, acts, foes = FOES, still = false, hand = 30) => page.evaluate(([stacks, acts, deal, foes, still, hand]) => {
    const g = poker.Game.start(1);
    Object.assign(g.s, { stacks, button: 4, hand: hand - 1, gone: stacks.flatMap((n, p) => (n ? [] : [p])) });
    for (const x of g.s.seen) Object.assign(x, { hands: 29, came: 9, raised: 4, bets: 6, calls: 4, folds: 5 });
    g.deal(deal);
    for (const [p, a] of acts) if (p < 0) g.next(); else if (!g.act(p, a)) throw new Error(`${p} may not ${JSON.stringify(a)}, ${g.s.ask} is asked`);
    poker.sit(g, [{ hero: 'badger', style: '' }, ...foes.map(([hero, style]) => ({ hero, style }))]);
    if (still) poker.film();
    poker.redraw();
  }, [stacks, acts, cards(DEAL), foes, still, hand]);
  const FULL = [2000, 2000, 2000, 2000, 2000, 2000];
  /** My turn before the flop with 100 to call, after the flop with nothing, and with everybody in. */
  const FIRST = [[2, call], [3, call], [4, call], [5, fold]], FLOP = [...FIRST, [0, call], [1, call], NEXT];
  const now = (page) => page.evaluate(() => { const g = poker.game, s = g?.s; return s && { ask: s.ask, hand: s.hand, street: s.street, end: !!s.end, folded: s.folded[0], mine: s.stacks[0], bet: s.bets[0], put: s.put[0], last: s.log.filter((e) => e.seat === 0).at(-1), to: poker.to, paused: poker.paused, most: g.can(0).most, least: g.can(0).least, armed: document.querySelectorAll('.sure').length }; });
  /** What is off the screen, on top of something else, cut off, or too small for a finger. */
  const wrong = (page, finger = false) => page.evaluate((finger) => {
    const bad = [], box = (e) => e.getBoundingClientRect(), name = (e) => `${e.id || e.className || e.tagName}${e.closest('.seat') ? ` of ${e.closest('.seat').id}` : ''}`;
    const seen = (q) => [...document.querySelectorAll(q)].filter((e) => { const r = box(e); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden'; });
    const all = seen('.who, .seat em, .seat .card, #hand .card, #board .card, #board .none, #pot, #say, #help, #stack, #mine em, #four button, #size button, #range, #b-go, #pause, #bar > *');
    for (const e of all) { const r = box(e); if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) bad.push(`${name(e)} is off the screen`); }
    for (const e of seen('.who b, .who .coins, .seat em, #four button, #size button, #b-go, #help, #say, #bar > *, .plain, .big')) if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).display !== 'inline') bad.push(`${name(e)} is cut off: ${e.textContent}`);
    for (const e of seen('.who')) { const r = box(e); for (const t of e.querySelectorAll('b, .coins')) if (box(t).right > r.right + 1) bad.push(`${t.textContent} does not fit its seat`); }
    for (const e of seen('.two')) for (const t of e.closest('.who').querySelectorAll('b, .coins')) { const a = box(e), b = box(t); if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3) bad.push(`the cards are on ${t.textContent}`); }
    if (finger) for (const e of seen('#four button, #size button, #range, #b-go')) { const r = box(e); if (r.width < 42 || r.height < 42) bad.push(`${name(e)} is small: ${r.width.toFixed()} by ${r.height.toFixed()}`); }
    // Upright, a face is on its own plate, and what was said hangs from the lower edge of it.
    const plates = getComputedStyle(document.getElementById('table')).getPropertyValue('--plates').trim() === '1', own = (a, b, h) => plates && a.closest('.seat') && a.closest('.seat') === b.closest('.seat') && [a, b].some((e) => e.matches('.who')) && ([a, b].some((e) => e.matches('.body')) || h < 7);
    const parts = seen('.who, .seat em, .seat .body, #board, #pot, #say:not(:empty), #help, #hand, #stack, #mine em, #acts, #bar');
    for (let i = 0; i < parts.length; i++) for (let j = 0; j < i; j++) { const a = box(parts[i]), b = box(parts[j]), w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); if (w > 3 && h > 3 && !own(parts[i], parts[j], h)) bad.push(`${name(parts[i])} is on ${name(parts[j])} by ${w.toFixed()} by ${h.toFixed()}`); }
    return bad;
  }, finger);
  /** Coins enough for every table of a test. */
  const rich = (n) => { try { if (!localStorage.getItem('byte-coins')) localStorage.setItem('byte-coins', JSON.stringify({ n })); } catch { /* none */ } };
  const open = async ({ purse, ...opts }, address = url) => { const page = await (await browser.newContext({ locale: 'zh-CN', ...opts })).newPage(); page.wrong = []; page.on('pageerror', (e) => page.wrong.push(e.message)); await page.addInitScript(rich, purse ?? 100000); await page.goto(address); return page; };
  const settle = (page) => page.waitForTimeout(420);
  const BUSY = [...FLOP, [0, call], [1, raise(360)], [2, call], [3, raise(1000)], [4, call]];
  const SHOWN = [...BUSY, [0, raise(3160)], [1, call], [2, call], [3, call], NEXT, NEXT, NEXT];
  const RICH = [3260, 2310, 1450, 1980, 900, 2100];

  if (part('page')) {
    const page = await open({ viewport: { width: 1280, height: 760 } });
    await page.click('#start');
    check('a game begins', (await now(page)).hand === 1 && (await page.evaluate(() => document.body.classList.contains('playing') && poker.game.s.stacks.reduce((a, b) => a + b) + poker.game.s.put.reduce((a, b) => a + b) === 12000)));
    await stage(page, FULL, FIRST);
    check('the carpet of the hall lies under it', await carpetSeen(page));
    let s = await now(page);
    check('half a pot is on offer', s.ask === 0 && s.to >= s.least && s.to < 500 && /50/.test(await page.textContent('#b-call')), `${s.to}`);
    await page.click('#b-full'); s = await now(page);
    check('a raise of the pot', s.to === 600, `${s.to}`);
    const r = await page.locator('#range').boundingBox();
    await page.mouse.click(r.x + r.width - 3, r.y + r.height / 2); s = await now(page);
    check('the slider ends at everything', s.to === s.most, `${s.to} ${s.most}`);
    await page.click('#b-half'); s = await now(page); const want = s.to;
    await page.click('#b-raise'); s = await now(page);
    check('and is made', s.last.act === 'raise' && s.last.to === want);
    await stage(page, FULL, FLOP);
    await page.click('#b-fold'); s = await now(page);
    check('folding for nothing asks first', !s.folded && s.armed === 1);
    await page.click('#b-call'); s = await now(page);
    check('and a check is no fold', s.last.act === 'check' && !s.armed);
    await stage(page, FULL, FLOP);
    await page.click('#b-all'); s = await now(page);
    check('everything asks first', s.mine > 0 && s.armed === 1);
    await page.waitForTimeout(3300); check('and forgets it after a while', !(await now(page)).armed);
    await page.click('#b-all'); await page.click('#b-all'); s = await now(page);
    check('then goes in', s.mine === 0 && s.last.all);
    await stage(page, FULL, FIRST);
    await page.click('#b-fold'); check('a fold is quick when there is something to pay', (await now(page)).folded);
    await page.click('#b-go'); s = await now(page);
    check('the rest can be skipped', s.end && /下一手/.test(await page.textContent('#b-go')));
    await page.click('#b-go'); await page.waitForFunction(() => poker.game.s.hand === 31 && !poker.game.s.end);
    check('and the next hand comes', true);
    // My cards come in once a hand and then lie still, whatever the others do.
    await page.waitForTimeout(400); // Until those of the hand before have come in, or they are counted too.
    await page.evaluate(() => { window.moved = 0; document.addEventListener('animationstart', (e) => { if (e.target.closest('#hand')) moved++; }, true); });
    await stage(page, FULL, FIRST);
    await page.waitForTimeout(500);
    const still = await page.evaluate(async () => {
      const g = poker.game, cards = [...document.querySelectorAll('#hand .card')], at = () => JSON.stringify(cards.map((c) => { const r = c.getBoundingClientRect(); return [r.x, r.y, r.width]; })), first = at(), came = moved;
      let same = true, steps = 0;
      const next = () => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f)));
      for (; !g.s.end && steps < 40; steps++) { if (g.s.ask < 0) g.next(); else { const c = g.can(); g.act(g.s.ask, g.s.ask === 1 && !g.s.street && c.most && g.s.log.length < 6 ? { do: 'raise', to: c.least } : { do: 'call' }); } poker.redraw(); await next(); if (at() !== first || cards.some((c) => !c.isConnected)) same = false; }
      return { same, steps, came, again: moved - came };
    });
    check('my cards come in once and then lie still', still.same && still.came === 2 && !still.again && still.steps > 15, JSON.stringify(still));
    // How the table looks, and what the animals do.
    await page.click('#view');
    check('the view changes', (await page.textContent('#view')) === '2D' && (await page.evaluate(() => poker.look.tilt)) === false);
    const paint = () => page.evaluate(() => { const c = document.getElementById('under'), f = document.getElementById('felt').getBoundingClientRect(), t = document.getElementById('table').getBoundingClientRect(), d = c.width / t.width, at = (x, y) => [...c.getContext('2d').getImageData((f.x - t.x + x) * d, (f.y - t.y + y) * d, 1, 1).data].slice(0, 3); return { wood: at(f.width / 2, f.height - 17), cloth: at(f.width * 0.5, f.height * 0.62) }; });
    await page.waitForTimeout(700);
    const green = await paint();
    await page.click('#pause'); await pick(page, '#cloths [data-v=red]'); await pick(page, '#woods [data-v=maple]'); await shut(page); await page.click('#back');
    await page.waitForTimeout(200);
    const red = await paint();
    check('cloth and wood can be chosen', green.cloth[1] > green.cloth[0] && red.cloth[0] > red.cloth[1] * 1.5 && red.wood[0] > green.wood[0] * 1.4, JSON.stringify([green, red]));
    await page.evaluate(() => { window.scenes = []; const m = poker.scene.move.bind(poker.scene); poker.scene.move = (p, w) => { scenes.push(`${p} ${w}`); m(p, w); }; });
    await stage(page, FULL, FIRST, FOES, true);
    const acts = await page.evaluate(() => {
      const g = poker.game, all = [], act = (p, a) => { scenes.length = 0; if (p < 0) g.next(); else g.act(p, a); poker.redraw(p < 0); all.push(scenes.filter((x) => !x.includes('peek')).join()); for (let i = 0; i < 60; i++) poker.scene.tick(0.05); };
      act(0, { do: 'raise', to: 300 }); act(1, { do: 'fold' }); act(2, { do: 'call' }); act(3, { do: 'fold' }); act(4, { do: 'fold' }); act(-1); act(0, { do: 'call' }); act(2, { do: 'raise', to: 1700 }); act(0, { do: 'call' }); act(-1);
      return { all, busy: poker.scene.busy, longest: poker.scene.longest };
    });
    check('the animals do what is done', acts.all.join(' / ') === '0 bet / 1 fold / 2 bet / 3 fold / 4 fold / 5 turn / 0 check / 2 all / 0 all / 5 turn,2 show' && !acts.busy, acts.all.join(' / '));
    const signs = await page.evaluate(async () => {
      const s = poker.scene.figures, i = s.picture('llama', 2); await i.decode();
      const read = (p, x, y, w, h) => { const c = document.createElement('canvas'); c.width = 58; c.height = 68; const q = c.getContext('2d'); q.drawImage(p, 0, 0); return q.getImageData(x, y, w, h).data.join(); };
      const over = s.turnOver(i, [12, 24, 10, 6]);
      return [read(over, 58 - 22, 24, 10, 6) === read(i, 12, 24, 10, 6), read(over, 0, 50, 58, 10) !== read(i, 0, 50, 58, 10)];
    });
    check('those on the right look at the table, and their signs can be read', signs.every(Boolean), JSON.stringify(signs));
    check('and no arm is long', acts.longest > 8 && acts.longest < 30, acts.longest.toFixed(1));
    // A page from a file sometimes still finds what was there before, when it is loaded again at once. Pages from a server never do.
    let same = false; for (let i = 0; i < 4 && !same; i++) { await page.reload(); same = await page.evaluate(() => poker.look.cloth === 'red' && poker.look.wood === 'maple' && !poker.look.tilt); }
    check('and the look is kept', same);
    await page.click('#start');
    await stage(page, FULL, FIRST);
    // Left in the middle and taken up again.
    await stage(page, FULL, FLOP);
    await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); });
    await page.click('#pause');
    check('the menu stops the game and knows the others', (await now(page)).paused && (await page.locator('#notes tr').count()) === 7 && /33%/.test(await page.textContent('#notes')));
    await pick(page, '#helps [aria-pressed=false]'); await shut(page); await page.click('#back');
    check('the helper can be switched off', !(await page.isVisible('#help')));
    await page.click('#pause'); await rules(page);
    check('the rules say who plays how', (await page.locator('#list .foe img').count()) === 5);
    await shut(page); await page.click('#back');
    const drawn = await page.evaluate(() => Array.from({ length: 60 }, () => { poker.begin(); return JSON.parse(localStorage.getItem('poker')).table.who.slice(1); }));
    const came = new Set(drawn.flat().map((w) => w.hero));
    check('every game has five others by chance, each with its own way', drawn.every((w) => new Set(w.map((x) => x.hero)).size === 5 && new Set(w.map((x) => x.style)).size === 5) && !came.has('badger') && came.size > 30 && new Set(drawn.map((w) => w.find((x) => x.style === 'rock').hero)).size > 15, `${came.size}`);
    await stage(page, FULL, FLOP);
    await page.click('#pause'); await pick(page, '#helps [aria-pressed=false]'); await shut(page); await page.click('#m-quit');
    const was = await page.evaluate(() => JSON.parse(localStorage.getItem('poker')).table.s.hole.join());
    await page.reload();
    await page.click('#resume');
    check('a game goes on after the page was closed', (await page.evaluate(() => poker.game.s.hole.join())) === was && (await now(page)).hand === 30);
    await page.evaluate(() => { const k = JSON.parse(localStorage.getItem('poker')); k.table.s.stacks[2] = 99999; localStorage.setItem('poker', JSON.stringify(k)); Storage.prototype.setItem = () => {}; });
    await page.reload();
    check('a broken one is left out', !(await page.isVisible('#resume')) && (await page.isVisible('#start')));
    // Out, and the winner of all.
    await stage(page, [500, 11500, 0, 0, 0, 0], []);
    await page.evaluate(() => { const g = poker.game; g.s.hole[0] = [0, 5]; g.s.hole[1] = [48, 49]; g.s.deck = [50, 44, 32, 22, 13]; });
    await page.waitForFunction(() => poker.game.s.ask === 0);
    await page.click('#b-all'); await page.click('#b-all');
    await page.evaluate(() => { const g = poker.game; if (!g.s.end && g.s.ask === 1) { g.act(1, { do: 'call' }); poker.redraw(); } });
    for (let i = 0; i < 9 && !(await page.isVisible('#done')); i++) { await page.evaluate(() => poker.hurry()); await page.waitForTimeout(60); }
    check('who has lost everything is out', /第 2 名/.test(await page.textContent('#result')) && !(await page.evaluate(() => document.body.classList.contains('playing'))), await page.textContent('#result'));
    await page.click('#again'); s = await now(page);
    check('and plays again', s.hand === 1 && s.mine + s.put === 2000);
    await stage(page, [11500, 500, 0, 0, 0, 0], []);
    await page.evaluate(() => { const g = poker.game; g.s.hole[1] = [0, 5]; g.s.hole[0] = [48, 49]; g.s.deck = [50, 44, 32, 22, 13]; for (let i = 0; i < 9 && !g.s.end; i++) { if (g.s.ask < 0) g.next(); else { const c = g.can(); g.act(g.s.ask, c.most ? { do: 'raise', to: c.most } : { do: 'call' }); } } poker.redraw(); poker.hurry(); });
    await page.waitForSelector('#done:not([hidden])');
    { const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'poker' && ['won', 'lost', 'draw', 'done'].includes(r.r), JSON.stringify(r)); }
    check('or has them all', /归你/.test(await page.textContent('#result')) && (await page.evaluate(() => poker.game.over)));
    check('no errors', !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }

  if (part('keys')) {
    const page = await open({ viewport: { width: 1280, height: 760 } });
    const key = (k) => page.keyboard.press(k);
    await page.focus('#start'); await key('Enter');
    check('keys: Enter starts', (await now(page))?.hand === 1);
    await stage(page, FULL, FIRST); let a = await now(page);
    await key('ArrowRight'); let b = await now(page); await key('ArrowLeft'); const c = await now(page);
    check('keys: the arrows change the raise', b.to > a.to && c.to === a.to, `${a.to} ${b.to} ${c.to}`);
    await key('2'); const pot = (await now(page)).to; await key('1'); check('keys: 1 and 2 are half and whole', pot === 600 && (await now(page)).to < pot);
    await key('r'); check('keys: R raises', (await now(page)).last.act === 'raise');
    await stage(page, FULL, FIRST); await key('c'); check('keys: C calls', (await now(page)).last.act === 'call');
    await stage(page, FULL, FIRST); await key('Space'); check('keys: so does space', (await now(page)).last.act === 'call');
    await stage(page, FULL, FLOP); await key('a'); await page.waitForTimeout(200); check('keys: a short A does nothing', (await now(page)).mine > 0);
    await page.keyboard.down('a'); await page.waitForTimeout(1100); check('keys: a long one is everything', (await now(page)).mine === 0); await page.keyboard.up('a');
    await stage(page, FULL, FLOP); await key('f'); a = await now(page); await key('f'); b = await now(page);
    check('keys: F asks when checking is free, then folds', !a.folded && b.folded);
    await key('Space'); check('keys: space skips the rest', (await now(page)).end); await key('Space'); await page.waitForFunction(() => poker.game.s.hand === 31, null, { timeout: 2000 });
    await key('v'); check('keys: V changes the view', !(await page.evaluate(() => poker.look.tilt)));
    await key('Escape'); a = await now(page); await key('Escape'); check('keys: Escape opens and closes the menu', a.paused && !(await now(page)).paused);
    check('keys: no errors', !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }

  if (part('pad')) {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 760 }, locale: 'zh-CN' })).newPage();
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(rich, 100000);
    const pad = await plug(page, 'switch');
    await page.goto(url);
    await page.waitForTimeout(300);
    await pad.press('up');
    check('pad: the title names its buttons', /^[XY]$/.test(await page.getAttribute('#title [data-opens=guide]', 'data-mn-hint')));
    await page.evaluate(() => document.getElementById('start').focus());
    await pad.press('east'); check('pad: the right button starts', (await now(page))?.hand === 1);
    await stage(page, FULL, FIRST); await pad.frames(2);
    let a = await now(page); await pad.press('right'); let b = await now(page); check('pad: the cross changes the raise', b.to > a.to);
    await pad.press('r1'); check('pad: the shoulder is the pot', (await now(page)).to === 600);
    check('pad: the buttons say which they are', /B/.test(await page.textContent('#b-fold')) && /X/.test(await page.textContent('#b-all')));
    await page.screenshot({ path: 'dist/out/poker-pad.png' });
    await pad.press('west'); check('pad: the left one raises', (await now(page)).last.act === 'raise');
    await stage(page, FULL, FIRST); await pad.press('east'); check('pad: the right one calls', (await now(page)).last.act === 'call');
    await stage(page, FULL, FLOP); await pad.press('north'); check('pad: a short press is not everything', (await now(page)).mine > 0);
    await pad.hold('north'); await page.waitForTimeout(1100); check('pad: a long one is', (await now(page)).mine === 0); await pad.hold('north', false);
    await stage(page, FULL, FIRST); await pad.press('south'); check('pad: the lower one folds', (await now(page)).folded);
    await pad.frames(3); await pad.press('east'); check('pad: the rest is skipped', (await now(page)).end); await pad.press('east'); await page.waitForFunction(() => poker.game.s.hand === 31, null, { timeout: 2000 });
    await pad.press('view'); check('pad: View changes the view', !(await page.evaluate(() => poker.look.tilt)));
    await pad.press('menu'); a = await now(page); await pad.press('south'); check('pad: the menu', a.paused && !(await now(page)).paused);
    await pad.press('menu'); await pad.press('down', 'down', 'down', 'down'); await page.evaluate(() => document.getElementById('m-quit').focus()); await pad.press('east'); check('pad: and home', await page.isVisible('#title'));
    check('pad: no errors', !errors.length, errors.join('; '));
    await page.context().close();
  }

  if (part('touch')) await Promise.all(['iPhone SE', 'iPhone SE landscape', 'iPhone 13', 'iPhone 13 landscape'].map(async (name) => {
    // With the game inside a frame, as on a shared page.
    const { viewport } = devices[name], frame = `dist/out/poker-frame-${viewport.width}.html`;
    writeFileSync(frame, `<meta name="viewport" content="width=device-width"><body style="margin:0"><iframe src="${url}" style="border:0;display:block;width:${viewport.width}px;height:${viewport.height}px"></iframe>`);
    const page = await open(devices[name], pathToFileURL(frame).href), f = page.frames()[1];
    await f.waitForSelector('#start');
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
    const spot = async (sel, x = 0.5) => { const b = await f.locator(sel).boundingBox(); return [b.x + b.width * x, b.y + b.height / 2]; };
    const tap = async (sel) => { await touch('touchStart', await spot(sel)); await touch('touchEnd'); await page.waitForTimeout(60); };
    check(`${name}: no words about keys`, !(await f.locator('#title [data-mn-hint]').count()));
    await tap('#start'); check(`${name}: a finger starts`, (await now(f))?.hand === 1);
    await stage(f, FULL, FIRST);
    const s = await now(f), at = await spot('#range', 0.2), end = await spot('#range', 0.7);
    await touch('touchStart', at); for (let i = 1; i <= 8; i++) await touch('touchMove', [at[0] + (end[0] - at[0]) * i / 8, at[1]]); await touch('touchEnd');
    const t = await now(f); check(`${name}: a finger draws the slider`, t.to > s.to && t.to < s.most, `${s.to} ${t.to}`);
    // At once: Chrome gives no click this soon after a drag.
    await tap('#b-raise'); check(`${name}: and raises straight away`, (await now(f)).last.to === t.to, `${(await now(f)).last.to}`);
    await stage(f, FULL, FLOP); await tap('#b-all'); const one = await now(f); await tap('#b-all'); check(`${name}: two touches for everything`, one.mine > 0 && (await now(f)).mine === 0);
    await stage(f, FULL, FIRST); await tap('#b-fold'); await tap('#b-go'); check(`${name}: folds and skips`, (await now(f)).end);
    await tap('#view'); check(`${name}: the view`, !(await f.evaluate(() => poker.look.tilt)));
    await tap('#pause'); await tap('#paused [data-opens=settings]'); await to(f, '#cloths [data-v=blue]'); await tap('#cloths [data-v=blue]'); check(`${name}: the cloth`, (await f.evaluate(() => poker.look.cloth)) === 'blue'); await tap('#settings [data-do=close]'); await tap('#back'); check(`${name}: the menu`, !(await now(f)).paused && !page.wrong.length, page.wrong.join('; '));
    await page.context().close();
  }));

  // Cookies are brought to the table and taken home again, by hand, by key and by button.
  if (part('purse')) {
    const own = (f) => f.evaluate(() => { const p = JSON.parse(localStorage.getItem('byte-coins')); return { n: p.n, c: p.c ?? 0, left: p.seats?.poker?.left ?? null }; });
    /** The last hand: I have everything and so win, or have nothing and lose. */
    const end = async (f, won) => {
      await f.evaluate((won) => { const g = poker.game; g.s.gone = won ? [5, 4, 3, 2, 1] : [4, 3, 1, 0]; g.s.stacks = won ? [12000, 0, 0, 0, 0, 0] : [0, 0, 7000, 0, 0, 5000]; g.s.end = { pots: [{ n: 12000, seats: [0, 2], won: [won ? 0 : 2] }], out: [], shown: false }; poker.hurry(); poker.frame(1); }, won);
      await f.waitForSelector('#done:not([hidden])');
    };
    const poor = await open({ ...devices['iPhone 13'], purse: 300 });
    check('purse: too few coins leave the practice table', !(await poor.isVisible('#start')) && /还差 1,700 字节币/.test(await poor.textContent('#stake')) && await poor.isVisible('#practice'), await poor.textContent('#stake'));
    await poor.screenshot({ path: 'dist/out/poker-poor.png' });
    await poor.tap('#practice'); check('purse: a finger sits down there for nothing', (await now(poor)).hand === 1 && (await own(poor)).n === 300 && (await own(poor)).left === null);
    await end(poor, true);
    check('purse: and nothing comes of it', /练习桌/.test(await poor.textContent('#paid')) && !(await poor.isVisible('#swap')) && (await own(poor)).c === 0);
    await poor.context().close();

    const page = await open({ viewport: { width: 1280, height: 760 }, purse: 5000 });
    check('purse: what it costs is said before', /2,000 块 Cookie 上桌.*2,000 块现在用字节币换/.test(await page.textContent('#stake')), await page.textContent('#stake'));
    await page.focus('#start'); await page.keyboard.press('Enter');
    check('purse: a key sits down with 2,000 of the own', (await now(page)).hand === 1 && (await own(page)).n === 3000, JSON.stringify(await own(page)));
    await stage(page, FULL, FLOP); await page.click('#b-all'); await page.click('#b-all');
    check('purse: a bet has left the own cookies at once', (await own(page)).left === 0, JSON.stringify(await own(page)));
    await page.keyboard.press('Escape'); await page.click('#m-quit');
    check('purse: a table left behind can be taken up', await page.isVisible('#resume'));
    await page.click('#start'); let a = await own(page);
    check('purse: a new table ends the old one, without the bet', a.n === 1000 && a.left > 0, JSON.stringify(a));
    await end(page, true); a = await own(page);
    check('purse: who wins takes all home', a.c === 12000 && a.left === null && /12,000/.test(await page.textContent('#paid')), JSON.stringify(a));
    await page.screenshot({ path: 'dist/out/poker-paid.png' });
    check('purse: the button to change them is as big as the others', await page.evaluate(() => { const h = (id) => document.getElementById(id).getBoundingClientRect(); return h('swap').height <= h('again').height + 8 && h('swap').top >= h('again').bottom; }));
    await page.click('#swap'); a = await own(page);
    check('purse: and may change them into coins, once', a.c === 0 && a.n === 13000 && await page.isDisabled('#swap'), JSON.stringify(a));
    await page.click('#again'); await end(page, true); a = await own(page);
    // 10,000 was won before, but 4,000 were lost at the first tables.
    check('purse: no more than 10,000 a day', a.c === 4000 && /今天赢到上限/.test(await page.textContent('#paid')), `${JSON.stringify(a)} ${await page.textContent('#paid')}`);
    await page.click('#again'); await end(page, false);
    check('purse: who loses has nothing to change', !(await page.isVisible('#swap')) && (await own(page)).c === 2000, JSON.stringify(await own(page)));
    check('purse: no errors', !page.wrong.length, page.wrong.join('; '));
    await page.context().close();

    const c = await browser.newContext({ viewport: { width: 1280, height: 760 }, locale: 'zh-CN' }), q = await c.newPage(); await q.addInitScript(rich, 300);
    const pad = await plug(q, 'xbox'); await q.goto(url); await q.waitForTimeout(300); await pad.press('up');
    await q.evaluate(() => document.getElementById('practice').focus()); await pad.press('south');
    check('purse: a gamepad reaches the practice table', (await now(q))?.hand === 1 && (await own(q)).n === 300);
    await c.close();
  }

  // Every language on the website's own page, on every kind of screen: nothing cut off or on top of something else.
  if (part('words')) await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt'].filter((l) => !process.argv[3] || l === process.argv[3]).map(async (lang) => {
    const file = `dist/poker/test-${lang}.html`;
    writeFileSync(file, readFileSync('dist/poker/index.html', 'utf8').replace('<html lang="zh-CN">', `<html lang="${lang}" data-hall="games.html">`));
    for (const [size, opts] of Object.entries({ desk: { viewport: { width: 1280, height: 720 } }, small: { viewport: { width: 1024, height: 640 } }, tablet: { viewport: { width: 768, height: 1024 } }, 'iPhone SE': devices['iPhone SE'], 'iPhone SE landscape': devices['iPhone SE landscape'], 'iPhone 13': devices['iPhone 13'], 'iPhone 13 landscape': devices['iPhone 13 landscape'], 'iPhone 15 Pro Max': devices['iPhone 15 Pro Max'] })) {
      const page = await open({ ...opts, locale: 'ja-JP' }, pathToFileURL(file).href), finger = !!opts.hasTouch, bad = []; let lies;
      const look = async (what) => { await settle(page); bad.push(...[...(await wrong(page, finger)), ...(await uprightWrong(page, 'poker'))].map((x) => `${what}: ${x}`)); const here = await page.evaluate(() => { const b = document.getElementById('hand').getBoundingClientRect(); return `${b.x.toFixed(1)} ${b.y.toFixed(1)} ${b.width.toFixed(1)}`; }); if (here !== (lies ??= here)) bad.push(`${what}: my cards moved from ${lies} to ${here}`); await page.screenshot({ path: `dist/out/poker-${lang}-${size.replaceAll(' ', '')}-${what}.png` }); };
      const wide = async (what) => { if (await page.evaluate(() => [...document.querySelectorAll('.mn-panel,.mn-sheet')].filter((e) => e.checkVisibility()).some((e) => e.scrollWidth > e.clientWidth))) bad.push(`${what} is too wide`); await page.screenshot({ path: `dist/out/poker-${lang}-${size.replaceAll(' ', '')}-${what}.png` }); };
      if (await page.evaluate(() => document.querySelector('a.hall').getAttribute('href') !== 'games.html' || document.getElementById('lang').checkVisibility() || document.body.innerText.includes('undefined'))) bad.push('not the page of the website');
      await wide('title');
      await rules(page); await wide('rules'); await shut(page); await settings(page); await wide('look'); await shut(page);
      await stage(page, RICH, [...FLOP, [0, raise(400)], [1, raise(900)], [2, call], [3, call], [4, fold]], LONG, true); await look('play');
      await page.click('#b-all'); await look('sure');
      // Nobody beside the table is cut by its frame. On an upright phone the two nearest sit in front of it.
      for (const tilt of [true, false]) { await page.evaluate((tilt) => { poker.dress({ tilt }); poker.scene.snap(); poker.scene.tick(0.1); }, tilt); const deep = await page.evaluate(() => poker.scene.inside.map((x) => Math.round(x))); if (deep.some((x, p) => x > 5 && !(opts.hasTouch && page.viewportSize().height > page.viewportSize().width && (p === 1 || p === 5)))) bad.push(`the table cuts through a seat: ${deep}`); }
      await page.evaluate(() => poker.dress({ tilt: true }));
      await stage(page, RICH, FLOP, LONG, true); await page.click('#b-fold'); await look('fold');
      await stage(page, RICH, SHOWN, LONG, true); await look('end');
      await page.click('#pause'); await wide('menu'); await page.click('#back');
      await page.evaluate(() => { const g = poker.game; g.s.gone = [4, 3, 1, 0]; g.s.stacks = [0, 0, 7000, 0, 0, 5000]; poker.hurry(); poker.frame(1); });
      await wide('done');
      check(`${lang}, ${size}: everything fits`, !bad.length && !page.wrong.length, [...new Set([...bad, ...page.wrong])].slice(0, 9).join('; '));
      await page.context().close();
    }
    rmSync(file);
  }));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
