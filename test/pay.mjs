// What rounds pay, in every game that pays byte coins: one page of each is played with a deed of the player's own and an end put in place.
// Needs the games built (`bun build.mjs --all`, or `--<game>` one by one). `bun test/pay.mjs [game ...]` runs some of them, `rules` only the sums.
import { build } from 'esbuild';
import { existsSync, mkdirSync } from 'node:fs';
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const only = process.argv.slice(2), part = (name) => !only.length || only.includes(name);

if (part('rules')) {
  const code = (await build({ stdin: { contents: "export * from './shared/content/coins';export * from './shared/content/pay'", resolveDir: '.', loader: 'ts' }, bundle: true, write: false, format: 'esm' })).outputFiles[0].text;
  const box = {}; globalThis.localStorage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = String(v); } };
  const { Pay, coins, earn, purseIn, purseOf } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
  const p = new Pay(); p.begin('normal');
  check('what is made is paid at once, and once', p.made(100) === 10 && p.made(100) === 0 && p.made(257) === 15 && coins() === 55 && p.got === 25);
  check('going back to an earlier save pays nothing twice', p.made(50) === 0 && p.made(257) === 0 && p.made(300) === 5);
  check('a prize is paid once', p.prize(1000) === 100 && p.prize(1000) === 0 && p.got === 130 && coins() === 160);
  p.begin('normal'); check('no prize for whoever did nothing', p.prize(1000) === 0 && coins() === 160);
  p.begin('easy'); check('easy pays half', p.made(100) === 5 && p.prize(1000) === 50);
  p.begin('hard'); check('hard pays half as much again', p.made(100) === 15 && p.prize(1000) === 150);
  { const had = coins(); p.begin('practice'); check('practice pays nothing', p.made(1000) === 0 && p.prize(1000) === 0 && coins() === had && p.got === 0); }
  p.begin('normal', 2000); check('a round that goes on is paid from where it was', p.made(2000) === 0 && p.made(2400) === 40);
  p.begin('easy'); { let n = 0; for (let i = 1; i <= 1010; i++) n += p.made(i); check('parts of a coin are not lost on the way', n === 50, String(n)); }
  const page = box['byte-purse']; let kept = '';
  const hear = purseIn(purseOf(40), (t) => { kept = t; });
  check('a purse kept elsewhere is used instead', coins() === 40 && earn(5) === 45 && JSON.parse(kept).n === 45);
  check('and the storage of the page is left alone', box['byte-purse'] === page);
  hear(purseOf(7)); check('what changes there is heard here', coins() === 7);
}

/**
 * How each round goes: what the player does, the coins for that alone in tenths, the end put in place, and the prize with it. At the difficulty of a first visit: easy in
 * bubbles, legion and plug, normal elsewhere. `idle`: what the round is worth to somebody who has done nothing when the end is put in place, if that can be told.
 */
const GAMES = {
  brawl: { deed: () => { brawl.sim.s.fighters[0].kos = 2; }, made: 80, end: () => { const s = brawl.sim.s; s.lives = [3, 1]; Object.assign(s.fighters[6], { out: 0, y: 2000 }); }, prize: 310, idle: true },
  fighter: { deed: () => { fighter.sim.s.teams[0].dealt = 1000; }, made: 30, end: () => { const s = fighter.sim.s; s.won = 0; s.phase = 'over'; s.t = 0; }, prize: 270 },
  bubbles: { deed: () => { bubbles.sim.s.people[0].hits = 1; }, made: 45, end: () => { const s = bubbles.sim.s; s.goods = [0, 0]; s.won = s.people[0].team; s.wins[s.won] = 1; bubbles.end(); }, prize: 310, idle: true },
  hoops: { deed: () => { hoops.sim.s.players[hoops.me].pts = 4; }, made: 100, end: () => { const s = hoops.sim.s; Object.assign(s, { phase: 'live', left: 3, score: [9, 3] }); s.ball.held = hoops.me; s.players[hoops.me].act.do = 'free'; }, prize: 700, idle: true },
  football: { key: 's', deed: () => { football.sim.s.score[0] = 1; }, made: 150, end: () => { const s = football.sim.s; s.players.forEach((p) => { p.off = false; }); s.half = 2; s.clock = 180 * 60 + 1500; s.phase = 'play'; s.set = null; football.sim.whistleEnd(); }, prize: 750 },
  // The first move, and then a game of seven moves that ends in mate with the next one.
  chess: { deed: () => { chess.act({ do: 'move', m: 12 | (28 << 6) }); }, made: 15, end: () => { const m = (t) => { const at = (i) => t.charCodeAt(i) - 97 + (t[i + 1] - 1) * 8; return at(0) | (at(2) << 6); }; chess.set({ log: ['e2e4', 'e7e5', 'd1h5', 'b8c6', 'f1c4', 'g8f6'].map(m) }, 0); chess.act({ do: 'move', m: m('h5f7') }); }, prize: 105 },
  climb: { deed: () => { const { s, tower } = climb.sim, r = s.racers[0]; r.y = tower.y(3); r.vy = 0; }, made: 12, end: () => { const s = climb.sim.s; s.racers[0].done = true; s.left = 1; }, prize: 338 },
  run: { deed: () => { run.sim.s.p.own = 1000; }, made: 40, end: () => { const step = run.sim.step.bind(run.sim); run.sim.step = (i) => { step(i); run.sim.step = step; run.sim.s.phase = 'won'; run.sim.events.push({ e: 'won', x: 0, y: 0 }); }; }, prize: 100, idle: true },
  cache: { ready: 'gems', deed: () => { gems.sim.s.people[0].cleared = 200; }, made: 120, end: () => { Object.assign(gems.sim.s, { phase: 'over', won: 0 }); gems.end(); }, prize: 200, idle: true },
  pairs: { deed: () => { pairs.sim.s.left -= 20; pairs.byHand(() => ({ hint: true })); }, made: 45, end: () => { const { s } = pairs.sim; s.at.fill(null); s.at[0] = { id: 900, k: 1, cover: false, pin: false }; s.at[1] = { id: 901, k: 1, cover: false, pin: false }; s.left = 2; pairs.byHand(() => ({ pair: [900, 901] })); }, prize: 159 },
  pinball: { deed: () => { pinball.sim.s.hits = 400; }, made: 120, end: () => { const { s } = pinball.sim; s.clears = 1; s.left = 1; s.save = s.feed = 0; s.balls[0].hole = s.balls[0].rail = -1; s.balls[0].y = 999; }, prize: 330, idle: true },
  slide: { deed: () => { Object.assign(slide.sim.s, { coins: 100, things: [], foes: [] }); }, made: 100, end: () => { const { sim } = slide, step = sim.step.bind(sim); sim.step = (i) => { step(i); sim.step = step; sim.s.phase = 'won'; sim.events.push({ e: 'won' }); }; }, prize: 170, idle: true },
  combo: { ready: '__combo', key: 'd', deed: () => { __combo.sim.s.stage = 2; }, made: 180, end: () => { __combo.sim.jump(9); __combo.sim.startBoss(); __combo.sim.bossFoe().hp = 1; for (const q of __combo.sim.s.people) q.x = 400; }, prize: 1640 },
  closeall: { deed: () => { closeall.sim.s.bodies[0].score.own = 100; }, made: 70, end: () => { closeall.stop(); const s = closeall.sim.s; s.over = 'won'; s.ending = 1; for (let i = 0; i < 900 && closeall.mode === 'play'; i++) closeall.tick(); }, prize: 200, idle: true },
  slash: { deed: () => { Object.assign(slash.sims[0].s, { cuts: 50, notes: [], sent: 1e6 }); }, made: 100, end: () => { const [sim] = slash.sims; sim.s.tick = sim.chart.end - 2; }, prize: 170, idle: true },
  siege: { ready: '__siege', start: () => __siege.start(0), deed: () => { const s = __siege.sim.s; s.wave = 3; s.owed = []; }, made: 180, end: () => { const s = __siege.sim.s; s.lives = 10; const step = __siege.sim.step.bind(__siege.sim); __siege.sim.step = () => { step(); __siege.sim.step = step; s.phase = 'won'; __siege.sim.events.push({ t: 'won' }); }; }, prize: 300 },
  legion: { ready: '__legion', deed: () => { __legion.sim.s.players[__legion.ME].kills = 6; }, made: 30, end: () => { const s = __legion.sim.s; s.teams[1].hp = -50; s.left = 0; }, prize: 1450, idle: true },
  plug: { start: () => plug.start(5), deed: () => { plug.me.hero.kills = 2; }, made: 60, end: () => { plug.sim.s.won = 0; plug.end(); }, prize: 850, idle: true },
  // The admin lays the last of twenty cards.
  admin: { deed: null, made: 100, end: () => { const g = admin.Game.of([[40], [1, 5], [9, 13]], [3, 7, 47], 0); g.act(0, { do: 'bid', n: 3 }); g.s.hands[0] = [40]; admin.set(g, ['badger', 'elephant', 'chameleon']); admin.act(0, { do: 'play', cards: [40] }); }, prize: 110 },
  pool: { deed: () => { pool.match.s.potted[0] = 2; }, made: 0, end: () => { const s = pool.match.s; s.winner = 0; s.frames[0] = 1; s.phase = 'match'; pool.finish(); }, prize: 500 },
  unpack: { start: () => unpack.begin('eyes', 5), deed: () => { unpack.sim.s.people[0].kills = 2; }, made: 80, end: () => { const s = unpack.sim.s; s.score = [4, 1]; s.phase = 'end'; s.t = 0.05; }, prize: 540, idle: true },
  busyline: { start: () => busyline.begin('eyes', 5), deed: () => { busyline.sim.s.people[0].kills = 2; }, made: 80, end: () => { const s = busyline.sim.s; s.tick = 10 * 3600; s.traffic[1] = 0.001; s.posts.forEach((q) => { q.team = 0; q.own = 1; }); }, prize: 1100, idle: true },
  patch: { deed: () => { const g = patch.game.g; g.players[g.human].beat = 1000; patch.order({ do: 'build', what: 'wall' }); }, made: 200, end: () => { const g = patch.game.g; g.heroes.splice(1); g.towns[1].side = 0; patch.order({ do: 'end' }); }, prize: 4200 },
  blockade: { deed: () => { blockade.sim.ships[0].did.sunk = 1; }, made: 80, end: () => { const { sim } = blockade; for (const s of sim.ships) if (s.team) sim.hurt(s, 1e9, -1); }, prize: 700, idle: true },
  history: { ready: 'island', deed: () => { island.sim.kills = 5; }, made: 40, end: () => { const { sim } = island, step = sim.step.bind(sim); sim.step = (i) => { step(i); sim.step = step; sim.phase = 'won'; sim.events.push({ e: 'won' }); }; }, prize: 500, idle: true },
  maximize: { deed: null, made: 78, end: () => { const g = maximize.Game.of([[51], [1, 2], [20, 30], [21, 31]], 0); maximize.set(g, ['badger', 'flamingo', 'capybara', 'chameleon'], [0, 0, 0, 0], 1); maximize.act(0, { do: 'play', cards: [51] }); }, prize: 130 },
  hearts: { deed: null, made: 140, end: () => { const g = hearts.Game.start(1); while (g.s.phase !== 'scored') { const p = g.s.phase === 'pass' ? g.s.given.findIndex((x) => !x) : g.s.ask; g.act(p, g.s.phase === 'pass' ? { do: 'pass', cards: g.s.hands[p].slice(0, 3) } : { do: 'play', card: g.moves(p)[0] }); } g.s.rounds[0].points = [3, 9, 9, 5]; g.s.total = [3, 59, 59, 55]; g.s.phase = 'over'; hearts.set(g, ['badger', 'opossum', 'owl', 'fox']); }, prize: 200 },
  // Two chariots are left, and one of them mates.
  xiangqi: { deed: null, made: 17, end: () => { const p = xiangqi.rules.start(), log = [], put = (c, k) => { p.set(c, k); log.push(-1 - (c * 64 + k + 32)); }; put(9, 5); put(26, 5); for (let c = 0; c < 90; c++) if (p.at(c) && ![9, 26, 58, 4, 85].includes(c)) put(c, 0); xiangqi.set({ log }, 0); xiangqi.act({ do: 'move', m: 26 * 90 + 8 }); }, prize: 17 },
  mahjong: { deed: null, made: 840, end: () => { const g = mahjong.Game.start(1, 'gb', 4); while (g.s.phase !== 'scored') { const p = g.turns()[0]; g.act(p, g.s.phase === 'turn' ? { do: 'drop', tile: g.may(p).drops.at(-1) } : { do: 'pass' }); } Object.assign(g.s, { phase: 'over', hand: 3, total: [90, -40, -30, -20], won: [1, 0, 0, 0] }); mahjong.set(g, ['badger', 'opossum', 'owl', 'fox']); }, prize: 800 },
  partners: { deed: null, made: 60, end: () => { const g = partners.Game.of([[28, 29], [0, 21], [4, 22], [8, 23]], 0); while (g.s.phase !== 'play') g.act(g.s.ask, { do: 'no' }); g.act(0, { do: 'play', cards: [28, 29] }); partners.set(g, ['badger', 'flamingo', 'capybara', 'chameleon']); }, prize: 480 },
};
const purse = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('byte-purse') ?? '{"n":30}').n - 30);
const names = Object.keys(GAMES).filter(part).filter((g) => { const there = existsSync(`dist/${g}/index.html`); if (!there) check(`${g}: is built`, false); return there; });
if (names.length) {
  const browser = await chromium.launch();
  /** Plays one round with or without the deed. */
  const round = async (name, idle) => {
    const g = GAMES[name], c = await browser.newContext({ viewport: { width: 1280, height: 760 }, locale: 'en-US' }), page = await c.newPage(), wrong = [], tag = `${name}${idle ? ' (doing nothing)' : ''}`;
    page.on('pageerror', (e) => wrong.push(e.message));
    try {
      await page.goto(new URL(`../dist/${name}/index.html`, import.meta.url).href);
      if (g.start) { await page.waitForFunction((k) => globalThis[k]?.begin ? globalThis[k].view : globalThis[k], g.ready ?? name); await page.evaluate(g.start); } else await page.click('#start:not([disabled])', { timeout: 40000 });
      await page.waitForFunction((k) => { const g = globalThis[k], s = g?.sim?.s ?? g?.match?.s ?? g?.game?.s ?? g?.game?.g ?? g?.sim; return s && !['count', 'tip'].includes(s.phase) && !['title', 'load', 'loading'].includes(g.mode); }, g.ready ?? name, { timeout: 40000 });
      await page.waitForTimeout(300);
      if (!idle) {
        if (g.key) { await page.keyboard.down(g.key); await page.waitForTimeout(200); await page.keyboard.up(g.key); }
        if (g.deed) await page.evaluate(g.deed);
        if (g.deed && g.made) {
          const paid = await page.waitForFunction((n) => JSON.parse(localStorage.getItem('byte-purse') ?? '{"n":30}').n - 30 >= n, Math.floor(g.made / 10), { timeout: 5000 }).then(() => true, () => false);
          check(`${tag}: a deed is paid while the round goes on`, paid && await purse(page) < g.made / 10 + 6, `${await purse(page)} for ${g.made / 10}`);
        }
      }
      await page.evaluate(g.end);
      await page.waitForSelector('.coins-got', { timeout: 20000 });
      const got = await purse(page), text = (await page.textContent('.coins-got')).trim(), least = Math.floor((g.made + g.prize) / 10) - 1;
      if (idle) check(`${tag}: a win of the others pays nothing`, got === 0, `${got}`);
      else check(`${tag}: the prize comes with the end`, got >= least && got <= least * 1.25 + 7, `${got}, at least ${least}`);
      check(`${tag}: the last page tells it`, text.replace(/[^\d ]/g, '').trim().split(/ +/)[0] === String(got) && text.replace(/\D/g, '').endsWith(String(got + 30)), text);
      check(`${tag}: and the line can be read`, await page.evaluate(() => { const e = document.querySelector('.coins-got'); e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return r.height > 10 && r.height < 70 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }));
      if (!idle) await page.screenshot({ path: `dist/out/pay-${name}.png` });
    } catch (e) { check(`${tag}: the round can be played`, false, String(e.message).split('\n').slice(0, 2).join(' ')); }
    check(`${tag}: no errors`, !wrong.length, wrong.join('; '));
    await c.close();
  };
  const jobs = names.flatMap((n) => (GAMES[n].idle ? [[n, false], [n, true]] : [[n, false]]));
  await Promise.all([0, 1, 2].map(async () => { for (let j; (j = jobs.shift());) await round(...j); }));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
