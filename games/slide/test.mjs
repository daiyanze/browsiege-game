// The lane shooter: the rules on their own, then the page with keys and mouse, on an emulated phone and with a gamepad.
// Needs `bun build.mjs --slide` first. `rules`, `keys`, `touch`, `pad` or `words` runs one part.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { plug } from '../../test/gamepad.mjs';

let failures = 0;
const only = process.argv[2], part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };

if (part('rules')) {
  const res = await build({ stdin: { contents: "export * from './games/slide/src/sim';export * from './games/slide/src/bot';export * from './games/slide/src/data';export * from './games/slide/src/coins'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { Sim, Bot, GOOD, idle, made, FOES, PART, PARTS, HEALTH, BOSS, ARMS, GUNS, GUN_TOP, UPS, FINDS, OWN, LEVEL, need, HEROES } = await import('data:text/javascript;base64,' + Buffer.from(res.outputFiles[0].contents).toString('base64'));
  const run = (sim, n, i = {}) => { const all = []; while (n-- > 0) { sim.step({ ...idle(), ...i }); all.push(...sim.events); } return all; };
  /** An empty road. */
  const bare = (hero = 'croc') => { const sim = new Sim(3, hero); sim.s.things = []; return sim; };
  {
    const a = new Sim(5), b = new Sim(5), p = new Bot(GOOD, 1), q = new Bot(GOOD, 1);
    for (let i = 0; i < 2400; i++) { a.step(p.think(a)); b.step(q.think(b)); }
    check('same seed, same keys, same round', JSON.stringify(a.s) === JSON.stringify(b.s));
    const c = Sim.from(JSON.parse(JSON.stringify(a.s)));
    run(a, 300, { mx: 1 }); run(c, 300, { mx: 1 });
    check('a kept round goes on the same', JSON.stringify(a.s) === JSON.stringify(c.s));
  }
  {
    const sim = bare(); run(sim, 60, { mx: 1 }); const right = sim.s.x; run(sim, 120, { to: -3 });
    check('it moves to the side and to a place, and stays on the road', right > 5 && right < 6 && Math.abs(sim.s.x + 3) < 0.01, `${right}, ${sim.s.x}`);
  }
  {
    const sim = bare(); sim.s.things.push({ is: 'card', y: 12, x: 0, hero: 'fox', hp: 5, max: 5, hit: 0, done: false });
    check('a card that is shot open brings a friend', run(sim, 180).some((e) => e.e === 'joined') && sim.has('fox') && sim.s.team.length === 2);
    const p = bare(); p.s.things.push({ is: 'wall', y: 12, x: 0, gun: 'rocket', hp: 8, max: 8, hit: 0, done: false }); run(p, 240);
    check('a wall that is shot open gives its gun', p.s.arms.at(-1).gun === 'rocket' && p.s.arms.length === 2 && p.s.arms[0].gun === 'spread');
  }
  {
    // Every gun hits what comes, and each does it in its own way.
    const at = (n, more = {}) => ({ id: 900 + n, kind: 'cookie', x: 0, y: 13 + n * 1.5, ox: 0, oy: 13, hp: 900, max: 900, ice: 0, hit: 0, ...more });
    const armed = (gun, foes = [at(0), at(1, { x: 3 }), at(2, { x: -3 })], lv = 1) => { const sim = bare(); sim.s.arms = [{ gun, lv, cd: 0, n: 0 }]; sim.s.foes = foes; sim.s.safe = 99; return sim; };
    const hurt = (sim) => sim.s.foes.map((f) => f.max - f.hp), idleGuns = ARMS.filter((g) => { const sim = armed(g); run(sim, 130, { to: 0 }); return !(Math.max(...hurt(sim)) > 2); });
    check('all 17 guns hit', ARMS.length === 17 && !idleGuns.length, idleGuns.join());
    const ways = ARMS.map((g) => JSON.stringify({ ...GUNS[g], dmg: 0, rate: 0, speed: 0, range: 0 }) + (GUNS[g].speed > 40)); check('no two of them do the same', new Set(ways).size === 17);
    const one = (g, n, test) => { const sim = armed(g); let ok = false; for (let i = 0; i < n && !ok; i++) { sim.step({ ...idle(), to: 0 }); ok = test(sim.s, sim); } return ok; };
    check('the dart comes home', one('dart', 200, (s) => s.shots.some((q) => q.now === 'home')));
    check('the mail splits', one('massMail', 200, (s) => s.shots.some((q) => q.now === 'part')));
    check('the pin lies in wait', one('pinMine', 200, (s) => s.shots.some((q) => q.now === 'lies')));
    check('the wave gets wider', one('wifiRouter', 60, (s) => s.shots.some((q) => q.r > GUNS.wifiRouter.r * 2)));
    check('lag slows, the firewall burns', one('lagGun', 90, (s) => s.foes.some((f) => f.slow > 0)) && one('firewall', 90, (s) => s.foes.some((f) => f.burn > 0)));
    check('the beam is there at once, and shown', one('loadBeam', 3, (s) => s.beams.length && s.foes[0].hp < s.foes[0].max));
    const crawl = armed('webCrawler', [at(0, { x: 4 })]); run(crawl, 130, { to: 0 }); check('the crawler finds its way', hurt(crawl)[0] > 0);
    const saw = armed('scrollSaw', []); let wide = 0; for (let i = 0; i < 200; i++) { run(saw, 1, { to: 0 }); wide = Math.max(wide, ...saw.s.shots.map((q) => Math.abs(q.x))); } check('the saw stays on the road', wide > 4 && wide <= 6, wide.toFixed(1));
    const sum = (lv) => { const sim = armed('pistol', [at(0)], lv); run(sim, 120, { to: 0 }); return hurt(sim)[0]; }; check('a gun of a higher level hits harder', sum(5) > sum(1) * 1.8);
  }
  {
    // A third gun makes the oldest go, the same one again rises.
    const wall = (sim, gun) => { sim.s.things = [{ is: 'wall', y: sim.s.at + 6, x: sim.s.x, gun, hp: 0.1, max: 8, hit: 0, done: false }]; run(sim, 60); return sim.s.arms.map((a) => a.gun).join(); };
    const sim = bare(), two = wall(sim, 'rocket'), three = wall(sim, 'lagGun'), lv = sim.s.arms.at(-1).lv, same = wall(sim, 'lagGun');
    check('two guns are carried, the oldest makes room', two === 'spread,rocket' && three === 'rocket,lagGun' && same === three && sim.s.arms.at(-1).lv > lv, `${two} ${three} ${same}`);
    const dock = bare(); dock.s.ups.dockStation = 1; wall(dock, 'rocket'); check('the docking station holds a third', wall(dock, 'lagGun') === 'spread,rocket,lagGun');
  }
  {
    // Animals: the player's rises by what is shot, a friend by being freed again.
    const sim = bare(); sim.s.xp = need(1) - 0.5; sim.s.foes = [{ id: 9, kind: 'popup', x: 0, y: 4, ox: 0, oy: 4, hp: 0.1, max: 1, ice: 0, hit: 0 }];
    check('the hero levels up', run(sim, 60).some((e) => e.e === 'level' && e.hero === 'croc') && sim.s.team[0].lv === 2);
    const card = () => { sim.s.things = [{ is: 'card', y: sim.s.at + 6, x: sim.s.x, hero: 'fox', hp: 0.1, max: 5, hit: 0, done: false }]; return run(sim, 60); };
    card(); const again = card(); check('the same friend again levels up', again.some((e) => e.e === 'level' && e.hero === 'fox') && sim.s.team.length === 2 && sim.mate('fox').lv === 2);
    for (let i = 0; i < 8; i++) card(); check('up to the highest', sim.mate('fox').lv === LEVEL.top); check('everybody has a gun of their own', new Set(HEROES.map((h) => OWN[h])).size === 8);
    sim.s.things = [{ is: 'card', y: sim.s.at + 6, x: sim.s.x, hero: null, hp: 0.1, max: 5, hit: 0, done: false }]; const got = run(sim, 60); check('a download holds a gun or an item', got.some((e) => e.e === 'armed' || e.e === 'up'));
  }
  {
    // Everything on the road and every item does something.
    const take = (kind) => { const sim = bare(); sim.s.hp = 50; sim.s.foes = [{ id: 9, kind: 'popup', x: 5, y: 9, ox: 5, oy: 9, hp: 9, max: 9, ice: 0, hit: 0 }]; sim.s.finds = [{ id: 8, kind, x: 0, y: sim.s.at + 0.5 }]; run(sim, 12); return sim.s; };
    const did = { patch: (s) => s.hp > 70, coffee: (s) => s.coffee > 5, copy: (s) => s.copy > 5, ghost: (s) => s.safe > 3, freeze: (s) => s.foes[0].ice > 2, clear: (s) => !s.foes.length, update: (s) => s.team[0].lv === 2 }, dull = Object.keys(FINDS).filter((k) => !did[k](take(k)));
    check('all 7 things on the road work', Object.keys(FINDS).length === 7 && !dull.length, dull.join());
    const used = (u) => { const a = new Sim(4), b = new Sim(4), p = new Bot(GOOD, 4), q = new Bot(GOOD, 4); a.s.ups[u] = UPS[u].top; if (u === 'backupDisk') a.s.hp = b.s.hp = 1; if (u === 'saleCode') { a.s.ups = {}; a.gain('saleCode'); } if (u === 'hotKey') for (const s of [a, b]) s.s.team.push({ ...s.s.team[0], hero: 'fox', x: 1 }); if (u === 'deskLink') for (const s of [a, b]) s.s.team.push({ ...s.s.team[0], hero: 'duck', x: 1 });
      for (let i = 0; i < 2400; i++) { for (const [s, h] of [[a, p], [b, q]]) { if (s.s.phase === 'pick') s.s.phase = 'run'; if (u !== 'backupDisk') s.s.hp = Math.max(20, s.s.hp); s.step(h.think(s)); } } const strip = (s) => JSON.stringify({ ...s, ups: 0, offer: 0 }); return strip(a.s) !== strip(b.s); };
    const bar = (ups) => { const sim = bare(); sim.s.ups = ups; sim.s.things = [{ is: 'bar', y: 1, from: -6, to: 6, done: false }]; return [run(sim, 40), sim.s.hp]; };
    check('the sandbox softens obstacles, incognito dodges', bar({ sandBox: 2 })[1] > bar({})[1] && bar({ dodge: 10 })[0].some((e) => e.e === 'dodge') && bar({ dodge: 10 })[1] === HEALTH);
    const idleUps = Object.keys(UPS).filter((u) => !['dockStation', 'sandBox', 'dodge'].includes(u) && !used(u)); check('every item changes the round', Object.keys(UPS).length === 26 && !idleUps.length, idleUps.join());
  }
  {
    const shots = (gate) => { const sim = bare(); if (gate) sim.s.things.push({ is: 'gate', id: 99, y: 8, x: 0, t: 0, done: false }); let most = 0; for (let i = 0; i < 60; i++) { run(sim, 1); most = Math.max(most, sim.s.shots.length); } return most; };
    check('the gate doubles shots', shots(true) > shots(false) * 1.4, `${shots(false)} -> ${shots(true)}`);
  }
  {
    const sim = bare(); sim.s.things.push({ is: 'bar', y: 6, from: -6, to: -2, done: false });
    const hit = Sim.from(JSON.parse(JSON.stringify(sim.s)));
    run(sim, 140, { to: 4 }); run(hit, 140, { to: -4 });
    check('a bar hurts only in its lane', sim.s.hp === HEALTH && hit.s.hp < HEALTH);
  }
  {
    const sim = bare(); sim.s.hp = 1; sim.s.team.push({ ...sim.s.team[0], hero: 'fox', x: 1, y: -1 }); sim.s.things.push({ is: 'bar', y: 1, from: -6, to: 6, done: false });
    const e = run(sim, 30);
    check('the last friend falls before the player', e.some((q) => q.e === 'fell' && q.hero === 'fox') && sim.s.phase === 'run' && sim.s.team.length === 1);
    sim.s.hp = 1; sim.s.safe = 0; sim.s.things.push({ is: 'bar', y: sim.s.at + 1, from: -6, to: 6, done: false });
    check('and alone it is lost', run(sim, 30).some((q) => q.e === 'lost') && sim.s.phase === 'lost');
  }
  {
    // Coins: about as often as the numbers say, never always.
    const sim = new Sim(9), b = new Bot(GOOD, 9); let drops = 0, sum = 0;
    for (let i = 0; i < 6000 && sim.s.phase !== 'lost'; i++) { sim.s.hp = HEALTH; sim.step(b.think(sim)); for (const e of sim.events) if (e.e === 'coin') { drops++; sum += e.n; } }
    check('foes drop coins now and then', drops > 5 && drops < sim.s.kills * 0.5 && sum === made(sim.s) && Object.values(FOES).every((f) => f.odds < 1 || f.hp > 20), `${drops} of ${sim.s.kills}`);
  }
  {
    const sim = bare(); sim.s.at = sim.s.was = PART - 0.05; run(sim, 5);
    const first = [...sim.s.offer]; check('after a part there are three upgrades', sim.s.phase === 'pick' && first.length === 3);
    run(sim, 1, { pick: 3 }); const second = [...sim.s.offer]; run(sim, 1, { pick: 3 });
    check('they can be drawn again once', second.every((u, i) => u !== first[i]) && sim.s.offer.join() === second.join());
    run(sim, 1, { pick: 0 }); check('one of them is taken', sim.s.phase === 'run' && sim.s.ups[second[0]] === 1 && sim.s.part === 1);
  }
  {
    const boss = (off) => { const sim = bare(); sim.s.arms[0].gun = 'pistol'; sim.s.part = PARTS - 1; sim.s.at = sim.s.was = PART * PARTS - 0.05; run(sim, 3); run(sim, 1, { pick: 0 }); sim.s.ups = {}; run(sim, 120); const b = sim.s.boss, hp = b.hp; for (let i = 0; i < 100; i++) sim.step({ ...idle(), to: b.x + b.slot + (b.slot > 0 ? -off : off) }); return [sim, hp - b.hp]; };
    const [sim, best] = boss(0), [, other] = boss(2.6);
    check('the knob of the boss is where it hurts', best > other * 1.6 && other > 0, `${best.toFixed(0)} against ${other.toFixed(0)}`);
    sim.s.boss.hp = 0.5; sim.s.hp = HEALTH; run(sim, 120, { to: sim.s.boss.x });
    check('it can be beaten', sim.s.phase === 'won' && BOSS.hp > 0);
  }
  { // What is brought along from the lobby.
    const play = (kit) => { const s = new Sim(6, 'fox', 'normal', kit), b = new Bot(GOOD, 6); while (s.s.phase !== 'won' && s.s.phase !== 'lost' && s.s.tick < 90 * 60) s.step(b.think(s)); return JSON.stringify([s.s.tick, s.s.hp, s.s.kills, s.s.coins]); };
    check('kit: with nothing everything is as before', play() === play({}));
    const a = bare(), b = new Sim(3, 'croc', 'normal', { health: 0.1, heal: 1 }); b.s.things = [];
    check('kit: more health', Math.abs(b.health / a.health - 1.1) < 0.001 && b.s.hp === b.health, `${a.health} ${b.health}`);
    b.s.hp = b.health * 0.3; b.s.things = [{ is: 'bar', y: b.s.at + 0.6, from: -6, to: 6, done: false }];
    const all = run(b, 60).filter((e) => e.e === 'used');
    check('kit: a plaster heals once', all.length === 1 && all[0].what === 'heal' && !b.s.boosts.heal, JSON.stringify(all));
  }
}

const URL0 = pathToFileURL(resolve('dist/slide/index.html')).href;
const browser = only === 'rules' || (only && !['keys', 'touch', 'pad', 'settings', 'words', 'kit'].includes(only)) ? null : await chromium.launch();
const open = async (opts, url = URL0, kind) => {
  const page = await (await browser.newContext(opts)).newPage(), errors = [], pad = kind ? await plug(page, kind) : null;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForSelector('#title:not([hidden])');
  return { page, errors, pad };
};
const x = (page) => page.evaluate(() => slide.sim.s.x);
/** An empty road, so that nothing comes in between. */
const clear = (page) => page.evaluate(() => { slide.sim.s.things = []; slide.sim.s.foes = []; });
const toPick = async (page) => { await page.evaluate(() => { const s = slide.sim.s; s.at = s.was = 81.95; }); await page.waitForSelector('#pick:not([hidden])'); await page.waitForTimeout(500); };
const toEnd = async (page) => { await page.evaluate(() => { const s = slide.sim.s; s.hp = 0.1; s.safe = 0; s.ups = {}; s.team.length = 1; s.things = [{ is: 'bar', y: s.at + 0.6, from: -6, to: 6, done: false }]; }); await page.waitForSelector('#done:not([hidden])'); };
const phase = (page) => page.evaluate(() => `${slide.mode} ${slide.sim.s.phase} ${Object.keys(slide.sim.s.ups).length}`);

/** As somebody who has been to the shop in the lobby. */
const BAG = { bag: { burger: 2, dice: 1 }, take: { food: 'burger', item: 'dice', charm: 'cactus' } };
if (part('kit')) await Promise.all([['keys', { viewport: { width: 960, height: 600 } }], ['touch', devices['iPhone 13']], ['pad', { viewport: { width: 960, height: 600 } }, 'xbox']].map(async ([how, opts, kind]) => {
  const { page, pad } = await open(opts, URL0, kind), kit = () => page.evaluate(() => JSON.parse(localStorage['byte-kit'])), last = () => page.evaluate(() => JSON.parse(localStorage.scores).rounds.at(-1));
  const go = async () => { if (how === 'touch') await page.tap('#start'); else if (how === 'pad') await pad.press('menu'); else await page.click('#start'); await page.waitForFunction(() => slide.mode === 'play'); await clear(page); };
  const other = () => (how === 'touch' ? page.tap('#redraw') : how === 'pad' ? pad.press('north') : page.keyboard.press('KeyR'));
  await page.evaluate((b) => { localStorage['byte-kit'] = JSON.stringify(b); }, BAG);
  await go();
  check(`${how}: a burger is eaten at the start, the dice wait`, JSON.stringify((await kit()).bag) === '{"burger":1,"dice":1}' && await page.evaluate(() => slide.sim.s.boosts.health > 0.07), JSON.stringify(await kit()));
  await toPick(page); await other(); await page.waitForTimeout(150);
  check(`${how}: with dice there is another go at the choice`, !(await page.isDisabled('#redraw')) && (await kit()).bag.dice === 1);
  await other(); await page.waitForTimeout(150);
  check(`${how}: and then they are gone`, await page.isDisabled('#redraw') && !(await kit()).bag.dice, JSON.stringify(await kit()));
  await page.evaluate(() => { document.querySelector('#ups button').click(); }); await page.waitForFunction(() => slide.mode === 'play'); await toEnd(page);
  check(`${how}: the round is marked`, (await last()).k === true);
  await page.evaluate(() => { localStorage['byte-kit'] = '{"bag":{"plaster":1},"take":{"item":"plaster"}}'; slide.start(); }); await clear(page);
  await page.evaluate(() => { const s = slide.sim.s; s.hp = slide.sim.health * 0.3; s.safe = 0; s.things = [{ is: 'bar', y: s.at + 0.6, from: -6, to: 6, done: false }]; });
  await page.waitForFunction(() => !JSON.parse(localStorage['byte-kit']).bag.plaster, null, { timeout: 4000 }).catch(() => {});
  if (how === 'keys') await page.screenshot({ path: '/tmp/k-slide.png' });
  check(`${how}: a plaster is used up when it helps`, !(await kit()).bag.plaster);
  await page.evaluate(() => { slide.sim.s.phase = 'run'; }); await clear(page); await page.evaluate(() => { localStorage['byte-kit'] = '{}'; slide.start(); }); await clear(page); await toEnd(page);
  check(`${how}: without anything there is no mark`, !(await last()).k);
  await page.close();
}));

if (part('keys')) {
  const { page, errors } = await open({ viewport: { width: 960, height: 600 } });
  await page.keyboard.press('ArrowDown'); await page.click('#heroes [data-value=fox]'); await page.click('#levels [data-value=hard]'); check('the animal and the level are marked', await page.evaluate(() => Array.from(document.querySelectorAll('#title [aria-pressed=true]'), (b) => b.dataset.value).join()) === 'fox,hard'); await page.click('#levels [data-value=normal]'); await page.click('#start'); await clear(page);
  await page.keyboard.down('KeyD'); await page.waitForTimeout(350); await page.keyboard.up('KeyD');
  const a = await x(page); check('D goes right', a > 1, a.toFixed(1));
  await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(500); await page.keyboard.up('ArrowLeft');
  check('the left arrow goes left', (await x(page)) < a - 1);
  await page.mouse.move(300, 400); await page.mouse.move(700, 400); await page.waitForTimeout(900);
  const [at, want] = await page.evaluate(() => [slide.view.spot(slide.sim.s.x, 0)[0], slide.sim.s.x]);
  check('the team goes to the mouse', Math.abs(at - 700) < 40 || want > 5.3, `${at.toFixed(0)}`);
  await page.keyboard.press('Escape'); const t = await page.evaluate(() => slide.sim.s.tick); await page.waitForTimeout(150);
  check('Escape stops the clock', await page.evaluate((k) => slide.mode === 'paused' && slide.sim.s.tick === k, t));
  await page.keyboard.press('Enter'); check('Enter goes on', (await phase(page)).startsWith('play'));
  await page.evaluate(() => { const s = slide.sim.s; s.foes = Array.from({ length: 30 }, (_, i) => ({ id: 900 + i, kind: i % 6 ? 'popup' : 'unread', x: s.x, y: s.at + 6 + i * 0.3, ox: s.x, oy: s.at + 6, hp: 0.1, max: 1, ice: 0, hit: 0 })); s.safe = 9; });
  const had = await page.evaluate(() => JSON.parse(localStorage.getItem('byte-purse') ?? '{"n":30}').n);
  await page.waitForFunction(() => slide.sim.s.coins >= 10, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(80);
  const got = await page.evaluate(() => ({ made: slide.sim.s.coins, n: JSON.parse(localStorage.getItem('byte-purse') ?? '{"n":30}').n, seen: !document.querySelector('.coin-drops').hidden, hud: +document.querySelector('#bytes').textContent }));
  check('coins fall, are paid and are seen', got.made > 0 && got.n - had === Math.floor(got.made / 10 + 1e-6) && got.seen && got.hud === got.n - had, JSON.stringify(got));
  await toPick(page); await page.keyboard.press('KeyR'); await page.waitForTimeout(120);
  check('R shows others, once', await page.isDisabled('#redraw')); await page.keyboard.press('Digit2'); await page.waitForTimeout(120);
  check('2 takes the second', (await phase(page)) === 'play run 1', await phase(page));
  await toPick(page); await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); delete document.hidden; });
  check('another tab pauses the choice too', (await phase(page)).startsWith('paused')); await page.keyboard.press('Escape'); check('and Escape leads back to it', (await phase(page)).startsWith('pick'));
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await page.waitForTimeout(120);
  check('so do the arrows and Enter', (await phase(page)).startsWith('play run'), await phase(page));
  await toEnd(page);
  const r = await page.evaluate(() => JSON.parse(localStorage.getItem('scores'))?.rounds.at(-1)); check('the round is on the scoreboard', r?.g === 'slide' && r.r === 'lost' && r.h === 'fox', JSON.stringify(r));
  await page.keyboard.press('Enter'); await page.waitForTimeout(100); check('Enter plays again', (await phase(page)) === 'play run 0');
  check('no errors', !errors.length, errors.join(' | ')); await page.close();
}
if (part('touch')) for (const [name, device] of [['upright', 'iPhone 13'], ['on its side', 'iPhone SE landscape']]) {
  const { page, errors } = await open({ ...devices[device] });
  await page.tap('#start'); await clear(page);
  const cdp = await page.context().newCDPSession(page), touch = (type, list) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: list.map(([x, y], id) => ({ x, y, id })) });
  check(`${name}: no words about keys`, !(await page.locator('kbd:visible').count()));
  const { width, height } = page.viewportSize(), y = height * 0.7;
  await touch('touchStart', [[width / 2, y]]); await touch('touchMove', [[width / 2 + 60, y]]); await page.waitForTimeout(700); const a = await x(page);
  await touch('touchMove', [[width / 2 - 60, y]]); await page.waitForTimeout(1000); const b = await x(page); await touch('touchEnd', []);
  await page.waitForTimeout(150); check(`${name}: the finger drags the team`, a > 0.6 && b < -0.6 && Math.abs((await x(page)) - b) < 0.2, `${a.toFixed(1)} ${b.toFixed(1)}`);
  await page.tap('#pause'); check(`${name}: the button pauses`, (await phase(page)).startsWith('paused')); await page.tap('#on');
  await toPick(page);
  const small = await page.evaluate(() => [...document.querySelectorAll('#pick button')].filter((e) => { const r = e.getBoundingClientRect(); return r.height < 42 || r.top < 0 || r.bottom > innerHeight || r.right > innerWidth; }).length);
  check(`${name}: upgrades fit`, !small); await page.tap('#ups button:nth-child(3)'); await page.waitForTimeout(120); check(`${name}: a tap takes one`, (await phase(page)) === 'play run 1');
  await toEnd(page); await page.tap('#again'); await page.waitForTimeout(100); check(`${name}: and again`, (await phase(page)) === 'play run 0');
  check(`${name}: no errors`, !errors.length, errors.join(' | ')); await page.close();
}
if (part('pad')) {
  const { page, errors, pad } = await open({ viewport: { width: 960, height: 600 } }, URL0, 'playstation');
  await pad.press('right'); await pad.press('menu'); await clear(page);
  await pad.stick(1, 0, false, 20); await page.waitForTimeout(200); const a = await x(page); await pad.stick(0, 0);
  await pad.hold('left', true); await page.waitForTimeout(500); await pad.hold('left', false); const b = await x(page);
  check('stick and cross steer', a > 0.6 && b < a - 0.6, `${a.toFixed(1)} ${b.toFixed(1)}`);
  await pad.press('menu'); check('the menu button pauses', (await phase(page)).startsWith('paused'));
  const said = await page.locator('#paused .gp').innerText(); check('and the page says so with its own names', !/[{}[\]]/.test(said) && !(await page.locator('#paused .pc').isVisible()), said);
  await pad.press('south'); check('the yes button goes on', (await phase(page)).startsWith('play'));
  await toPick(page); await pad.press('north'); await page.waitForTimeout(100); check('north shows others', await page.isDisabled('#redraw'));
  await pad.press('right'); await pad.press('south'); await page.waitForTimeout(100); check('an upgrade is taken', (await phase(page)) === 'play run 1', await phase(page));
  await toEnd(page); await pad.press('south'); await page.waitForTimeout(100); check('and it starts again', (await phase(page)) === 'play run 0');
  await pad.unplug(); check('pulled out, it waits', (await phase(page)).startsWith('paused'));
  check('no errors', !errors.length, errors.join(' | ')); await page.close();
}
if (part('settings')) {
  // How loud, other keys, and what the lobby has set for all games, with its own script in front as in the lobby.
  const level = (page) => page.evaluate(() => +slide.sound.level.toFixed(2)), row = (page, act) => page.locator(`#settings [data-ask=${act}]:not([data-on])`);
  const { page, errors } = await open({ viewport: { width: 960, height: 600 } });
  await page.click('#start'); await clear(page); await page.keyboard.press('Escape'); await page.click('#sound');
  for (let i = 0; i < 5; i++) await page.click('#settings [data-set=sound][data-by="-1"]');
  check('settings: half as loud', (await level(page)) === 0.25 && (await page.locator('#settings output[data-set=sound]').innerText()) === '50%', String(await level(page)));
  await row(page, 'left').click(); await page.keyboard.press('KeyJ');
  await page.screenshot({ path: 'dist/out/slide-settings.png' });
  await page.keyboard.press('Escape'); check('Escape closes only them', (await phase(page)).startsWith('paused') && await page.isHidden('#settings'));
  const hint = () => page.evaluate(() => document.querySelector('#paused .pc').textContent);
  check('the hint has the new key, and not the arrows that are gone', (await hint()).startsWith('J D 移动'), await hint()); await page.keyboard.press('Escape');
  await page.waitForTimeout(100); check('so has the one while playing', (await page.locator('#help').textContent()).startsWith('J D 移动'), await page.locator('#help').textContent());
  const a = await x(page); await page.keyboard.down('KeyJ'); await page.waitForTimeout(300); await page.keyboard.up('KeyJ'); check('and it steers', (await x(page)) < a - 0.6);
  await page.reload(); await page.waitForSelector('#title:not([hidden])'); check('all is kept', (await level(page)) === 0.25 && (await row(page, 'left').textContent()) === 'J');
  check('and so is the hint', (await hint()).startsWith('J D 移动'), await hint());
  check('no errors', !errors.length, errors.join(' | '));

  const { outputFiles: [tune] } = await build({ entryPoints: ['lobby/src/tune.ts'], bundle: true, format: 'iife', write: false }), file = resolve('dist/slide/in-lobby.html');
  writeFileSync(file, readFileSync('dist/slide/index.html', 'utf8').replace('<html lang="zh-CN"', '<html lang="zh-CN" data-hall="lobby:"').replace('<meta charset="utf-8">', () => `<meta charset="utf-8"><script>${tune.text}</script>`));
  await page.evaluate(() => { localStorage.setItem('lobby', JSON.stringify({ games: 5, buzz: true, keys: { up: 'KeyW', left: 'KeyQ', down: 'KeyS', right: 'KeyK' } })); });
  const inside = await page.context().newPage(); await inside.goto(pathToFileURL(file).href); await inside.waitForSelector('#title:not([hidden])');
  check('in the lobby its volume comes on top, once', await inside.evaluate(() => { const c = new AudioContext(), g = c.createGain(), knob = [], make = AudioContext.prototype.createGain; AudioContext.prototype.createGain = function () { knob.push(1); return make.call(this); }; g.connect(c.destination); AudioContext.prototype.createGain = make; return !knob.length && +slide.sound.level.toFixed(4) === 0.0625; }), String(await level(inside)));
  check('its keys are there, but the own ones go first', (await row(inside, 'left').textContent()) === 'J' && (await row(inside, 'right').textContent()) === 'K');
  await inside.click('#start'); await clear(inside); const b = await x(inside); await inside.keyboard.down('KeyK'); await inside.waitForTimeout(300); await inside.keyboard.up('KeyK'); check('and steer', (await x(inside)) > b + 0.6);
  await page.evaluate(() => localStorage.setItem('lobby', JSON.stringify({ games: 0 }))); await inside.waitForTimeout(150); check('what is changed out there counts at once', (await level(inside)) === 0 && (await row(inside, 'right').textContent()) === 'D');
  rmSync(file); await page.context().close();
}
if (part('words')) {
  const html = readFileSync('dist/slide/index.html', 'utf8');
  const tight = (page) => page.evaluate(() => [...document.querySelectorAll('.panel:not([hidden]),.panel:not([hidden]) :is(button,a,h1,h2),#slider b,#state,#gun,.bag,#goal')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1 || e.scrollWidth > e.clientWidth + 1 && !e.matches('#slider b,#goal,.bag') || (e.matches('.panel') && e.scrollHeight > e.clientHeight + 1)); }).map((e) => e.id || e.textContent));
  await Promise.all(['zh', 'en', 'fr', 'de', 'pt'].map(async (lang) => {
    const file = resolve(`dist/slide/words-${lang}.html`), bad = [];
    writeFileSync(file, html.replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
    for (const [kind, opts] of [['pc', { viewport: { width: 1000, height: 640 } }], ['upright', { ...devices['iPhone SE'], deviceScaleFactor: 1 }], ['side', { ...devices['iPhone SE landscape'], deviceScaleFactor: 1 }]]) {
      const { page, errors } = await open(opts, pathToFileURL(file).href), look = async (at) => { for (const w of await tight(page)) bad.push(`${kind} ${at}: ${w}`); };
      await look('title'); if (await page.getAttribute('#title a.hall', 'href') !== 'games.html') bad.push('no way back');
      await page.evaluate(() => { document.querySelector('#start').click(); slide.sim.s.things = []; }); await page.waitForTimeout(150); await look('play');
      await page.evaluate(() => document.querySelector('#pause').click()); await look('paused'); await page.evaluate(() => document.querySelector('#on').click());
      await toPick(page); await look('pick');
      // All items, three at a time, then all guns in the pause.
      for (let i = 0; i < 9; i++) { const n = await page.evaluate((i) => { const all = Object.keys(slide.words.ups), three = [0, 1, 2].map((k) => all[(i * 3 + k) % all.length]); slide.sim.draw = () => three; slide.sim.s.redraws = 1; document.querySelector('#redraw').disabled = false; document.querySelector('#redraw').click(); return three[0]; }, i); await page.waitForFunction((n) => document.querySelector('#ups button').dataset.up === n, n); await page.waitForTimeout(60); await look(`pick ${n}`); }
      await page.waitForTimeout(400); await page.evaluate(() => document.querySelector('#ups button').click()); await page.waitForFunction(() => slide.mode === 'play');
      for (let i = 0; i < 17; i += 3) { await page.evaluate((i) => { const all = Object.keys(slide.words.guns); slide.sim.s.arms = [0, 1, 2].map((k) => ({ gun: all[(i + k) % 17], lv: 5, cd: 9, n: 0 })); document.querySelector('#pause').click(); }, i); await look(`guns ${i}`); await page.evaluate(() => document.querySelector('#on').click()); }
      await page.evaluate(() => { const s = slide.sim.s; for (const hero of ['fox', 'duck', 'penguin', 'rabbit', 'lion', 'panda', 'owl']) s.team.push({ ...s.team[0], hero }); s.hp = 90; }); await page.waitForTimeout(150); await look('team');
      await toEnd(page); await look('done');
      if (kind === 'pc') {
        const said = () => page.evaluate(() => document.querySelector('#title .pc').textContent), before = await said(), both = `${lang === 'fr' ? 'Q' : 'A'} D${{ zh: ' 或', en: ' or' }[lang] ?? ','} ← →`;
        await page.evaluate(() => { slide.controls.ask('left', 'keys'); }); await page.keyboard.press('KeyJ'); const after = await said();
        await page.evaluate(() => slide.settings.reset());
        if (!before.startsWith(both) || after !== before.replace(both, 'J D') || await said() !== before) bad.push(`hint: ${before} / ${after} / ${await said()}`);
      }
      if (lang !== 'zh' && /[\u4e00-\u9fff]/.test(await page.evaluate(() => document.body.textContent))) bad.push('Chinese left over');
      bad.push(...errors); await page.close();
    }
    rmSync(file); check(`${lang}: everything is said and fits`, !bad.length, bad.join(' | '));
  }));
}
await browser?.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
