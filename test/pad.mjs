// Every game on a page of its own, from the title into a round and out again with nothing but a
// gamepad. Build first with --siege, --escape and --test. The name of a game runs only that one.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { existsSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { plug } from './gamepad.mjs';

mkdirSync('test/out', { recursive: true });
let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const only = process.argv[2];

async function game(name, kind, run, size = { width: 1280, height: 760 }) {
  if (only && only !== name) return;
  if (!existsSync(`dist-${name}/index.html`)) { check(`${name} is built`, false); return; }
  const page = await browser.newPage({ viewport: size });
  const wrong = [];
  page.on('pageerror', (e) => wrong.push(String(e)));
  const pad = await plug(page, kind);
  await page.goto(pathToFileURL(`dist-${name}/index.html`).href);
  await page.waitForTimeout(400);
  const hidden = (sel) => page.evaluate((s) => !document.querySelector(s)?.getClientRects().length, sel);
  await run(page, pad, { hidden, shot: (n) => page.screenshot({ path: `test/out/pad-${name}-${n}.png` }), check: (what, ok, extra) => check(`${name}: ${what}`, ok, extra) });
  check(`${name}: nothing went wrong`, !wrong.length, wrong.join(' | '));
  await page.close();
}

await game('siege', 'switch', async (page, pad, { check, shot, hidden }) => {
  const now = () => page.evaluate(() => { const s = __siege; return { mode: s.mode, shop: s.shop, picked: s.picked, phase: s.sim.s.phase, pets: s.sim.s.pets.map((p) => ({ id: p.id, x: p.x, y: p.y, lv: p.lv, dir: p.dir, kind: p.kind })), blocks: s.sim.s.blocks.map((b) => ({ id: b.id, x: b.x, y: b.y })) }; });
  await pad.press('up');
  check('the words on the title are for this gamepad', /L R .*A .*B .*Y .*X .*ZL .*ZR/.test(await page.textContent('#keys')), await page.textContent('#keys'));
  await shot('title');
  await page.evaluate(() => document.querySelector('[data-level]').focus());
  await pad.press('east');
  check('the button on the right starts a level', (await now()).mode === 'play');
  await page.evaluate(() => { __siege.sim.s.money = 999; });
  /** Walks the frame to a cell. */
  const go = async (x, y) => { for (let i = 0; i < 40; i++) { const at = await page.evaluate(() => { const c = document.querySelector('#cell').getBoundingClientRect(); return __siege.board.toCell(c.x + c.width / 2, c.y + c.height / 2).map(Math.round); }); if (at[0] === x && at[1] === y) return; await pad.press(at[0] < x ? 'right' : at[0] > x ? 'left' : at[1] < y ? 'down' : 'up'); } };
  const free = (n) => page.evaluate((n) => { const s = __siege.sim, out = []; for (let y = 1; y < s.map.rows - 1; y++) for (let x = 2; x < s.map.cols - 2; x++) if (typeof s.fits([[x, y]], 0) !== 'string' || Array.isArray(s.fits([[x, y]], 0))) out.push([x, y]); return out[n]; }, n);
  await pad.press('r1');
  const first = (await now()).shop;
  await pad.press('r1');
  check('the shoulder buttons go through the shop', first && (await now()).shop && (await now()).shop !== first, `${first} ${(await now()).shop}`);
  await pad.press('l1');
  const spot = await page.evaluate(() => { const s = __siege.sim, c = document.querySelector('#cell').getBoundingClientRect(); return __siege.board.toCell(c.x + c.width / 2, c.y + c.height / 2).map(Math.round); });
  await go(spot[0], spot[1] + 1);
  let s = await now();
  for (let i = 0; i < 12 && !s.pets.length; i++) { await pad.press('east'); s = await now(); if (!s.pets.length) await pad.press('left'); }
  check('an animal is put down', s.pets.length === 1, JSON.stringify(s.pets));
  await pad.press('south'); await pad.press('south');
  const pet = s.pets[0];
  await pad.press('east'); s = await now();
  check('pressed again it is picked', s.picked === pet.id);
  await pad.press('north'); s = await now();
  check('the upper button upgrades it', s.pets[0].lv === 1);
  await shot('picked');
  await pad.press('east');
  let moved = pet;
  for (const way of ['right', 'up', 'left', 'down', 'down']) { await pad.press(way); }
  await shot('carry');
  await pad.press('east'); s = await now(); moved = s.pets[0];
  check('and taken along when pressed once more', moved.x !== pet.x || moved.y !== pet.y, `${pet.x},${pet.y} ${moved.x},${moved.y}`);
  const block = s.blocks[0];
  if (block) { await pad.press('south'); await go(block.x, block.y); await pad.press('east'); for (const way of ['right', 'right', 'down']) await pad.press(way); await shot('block'); await pad.press('south'); }
  await pad.press('r2'); check('the lower right shoulder starts the wave', (await now()).phase !== 'build');
  await pad.press('menu'); check('the menu button pauses', (await now()).mode === 'pause' && !(await hidden('#paused')));
  await pad.press('south'); check('the lower one goes on', (await now()).mode === 'play');
});
await game('escape', 'playstation', async (page, pad, { check, shot, hidden }) => {
  const now = () => page.evaluate(() => { const e = __escape, p = e.sim.s.people[0]; return { mode: e.mode, view: e.view, shopping: e.shopping, x: p.x, y: p.y, aim: p.aim, gun: p.gun, up: p.up, ammo: p.ammo, bytes: p.bytes, yaw: e.deep?.yaw, prep: e.sim.s.prep, input: { ...e.input } }; });
  await page.waitForFunction(() => window.__escape);
  check('at first the keys of the keyboard are listed', await hidden('#how .gp'));
  await pad.press('up');
  check('then those of the gamepad', (await hidden('#how .pc')) && /ⓁⓇR2✕L2 或 ○□△Options/.test(await page.evaluate(() => [...document.querySelectorAll('#how .gp b')].map((b) => b.textContent).join(''))));
  await shot('title');
  const play = async (view) => {
    await pad.press('south');
    check(`${view}: the start button opens the choice`, (await now()).mode === 'pick');
    const name = await page.textContent('#name');
    await pad.press('right');
    check(`${view}: moving on chooses the next one`, (await page.textContent('#name')) !== name);
    await page.evaluate((v) => document.querySelector(`[data-view=${v}]`).focus(), view);
    await pad.press('south'); await shot(`pick-${view}`);
    await pad.press('menu');
    let s = await now();
    check(`${view}: the menu button goes in, the shop is open`, s.mode === 'play' && s.shopping && s.view === view);
    await page.evaluate(() => { __escape.sim.s.people[0].bytes = 5000; });
    await pad.press('right'); await pad.press('right'); await pad.press('right');
    await shot(`shop-${view}`);
    await pad.press('south'); await pad.frames(4);
    check(`${view}: one press buys what is in focus`, (await now()).bytes < 5000, `${s.gun} ${(await now()).gun}`);
    await pad.press('east'); check(`${view}: back closes the shop`, !(await now()).shopping);
    await pad.press('north'); check(`${view}: the upper button opens it`, (await now()).shopping);
    await pad.press('view'); await pad.frames(4);
    s = await now(); check(`${view}: ready opens the door`, !s.shopping && !s.prep);
    const a = await now(); await pad.stick(0, -1, false, 20); await pad.stick(0, 0); const b = await now();
    check(`${view}: the stick walks on`, b.y < a.y - 20, (b.y - a.y).toFixed(0));
    await pad.stick(1, 0, true, 14); await pad.hold('r2', true, 10); s = await now(); await shot(`shoot-${view}`);
    check(`${view}: the right stick turns, the trigger shoots`, s.input.fire && (view === 'above' ? Math.abs(s.aim) < 0.25 : s.yaw > b.yaw + 0.3), `${s.aim.toFixed(2)} ${s.yaw?.toFixed(2)}`);
    await pad.hold('r2', false); await pad.stick(0, 0, true);
    const yaw = (await now()).yaw; await pad.frames(10); check(`${view}: let go, the view rests`, (await now()).yaw === yaw && !(await now()).input.fire);
    await pad.hold('south', true, 6); check(`${view}: the lower button jumps`, (await now()).up > 0 || await page.evaluate(() => __escape.input.jump)); await pad.hold('south', false);
  };
  await play('above');
  await pad.press('menu'); check('the menu button pauses', (await now()).mode === 'pause'); await shot('pause');
  await pad.press('east'); check('and back goes on', (await now()).mode === 'play');
  await pad.unplug(); check('unplugging pauses', (await now()).mode === 'pause');
  await page.reload(); await page.waitForFunction(() => window.__escape); await pad.press('up');
  await play('behind');
});
// The city and the popup tide, on a page of somebody else.
if (!only || only === 'city') {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1280, height: 760 } });
  const wrong = [];
  page.on('pageerror', (e) => wrong.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && wrong.push(m.text()));
  const pad = await plug(page, 'xbox');
  await page.goto(pathToFileURL('test/fixtures/article.html').href);
  await page.evaluate(() => { const attach = Element.prototype.attachShadow; Element.prototype.attachShadow = function (o) { return (window.__sr = attach.call(this, { ...o, mode: 'open' })); }; });
  await page.addScriptTag({ path: 'dist-test/game.js' });
  await page.waitForFunction(() => window.__browsiege?.mode === 'play');
  const say = (what, ok, extra) => check(`city: ${what}`, ok, extra);
  const shot = (n) => page.screenshot({ path: `test/out/pad-city-${n}.png` });
  const now = () => page.evaluate(() => { const g = __browsiege, p = g.player, l = g.layer; return { x: p.x, y: p.y, a: p.angle, weapon: p.weapon, car: !!p.car, speed: p.car?.speed, title: g.dialogState?.spec.title ?? null, bullets: g.bullets.length, ammo: g.profile.ammo, muted: g.audio.muted, cross: g.hand.cross, tide: l && { phase: l.phase, hero: l.hero, arms: l.arms.length, bytes: l.bytes, items: l.owned().length, wave: l.wave } }; });
  const words = (sel) => page.evaluate((s) => [...__sr.querySelectorAll(s)].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map((e) => e.textContent).join('|'), sel);
  await pad.press('left');
  say('the help is for the gamepad', /Ⓛ.*Ⓡ.*RT/.test(await words('.dialog p')) && (await words('.dialog kbd')) === 'A', await words('.dialog kbd'));
  await shot('help');
  await pad.press('south'); say('the lower button closes it', (await now()).title === null);
  let a = await now(); await pad.stick(1, 0, false, 20); await pad.stick(0, 0); let b = await now();
  say('the stick walks', Math.hypot(b.x - a.x, b.y - a.y) > 20, (b.x - a.x).toFixed(0));
  await pad.stick(0, 1, true, 4); a = await now();
  say('the other one aims', Math.abs(a.a - Math.PI / 2) < 0.3 && !!a.cross, a.a.toFixed(2));
  await pad.hold('r2', true, 12); await shot('shoot'); await pad.hold('r2', false); await pad.stick(0, 0, true); b = await now();
  say('the trigger shoots', b.ammo < a.ammo, `${a.ammo} ${b.ammo}`);
  await pad.press('r1'); const w = (await now()).weapon; await pad.press('l1');
  say('the shoulders change the weapon', w !== a.weapon && (await now()).weapon === a.weapon);
  await page.evaluate(() => { const g = __browsiege, c = g.cars[0] ?? g.addCar(g.player.x + 20, g.player.y); c.x = g.player.x + 20; c.y = g.player.y; });
  await pad.frames(3);
  const hint = await words('.prompt kbd');
  await pad.press('north'); say('the upper button gets into a car', (await now()).car && /^[AY]$/.test(hint), hint);
  await pad.hold('r2', true, 15); a = await now(); await pad.hold('r2', false); say('the trigger is the gas', Math.abs(a.speed ?? 0) > 20, `${a.speed}`);
  await pad.press('north'); say('and out again', !(await now()).car);
  await pad.press('menu'); await pad.press('down', 'down'); await shot('menu');
  say('the menu marks one line', /英雄|角色/.test(await words('.dialog .over')), await words('.dialog .over'));
  await pad.press('south'); const who = await page.evaluate(() => __browsiege.hero);
  await pad.press('right'); await shot('heroes');
  say('heroes change with the cross', (await page.evaluate(() => __browsiege.hero)) !== who);
  await pad.press('east'); await pad.press('east'); say('back and back again', (await now()).title === null);
  await pad.press('menu'); await pad.press('down'); await pad.press('south'); await pad.frames(3);
  let s = await now(); say('the tide begins with a hero', s.tide?.phase === 'pick');
  await pad.press('right'); say('the next hero', (await now()).tide.hero !== s.tide.hero); await shot('tide-heroes');
  await pad.press('south'); await pad.press('right'); await shot('tide-arms');
  await pad.press('south'); s = await now(); say('a card is taken', s.tide.phase === 'fight' && s.tide.arms === 1);
  a = await now(); await pad.stick(-1, 0, false, 15); await pad.stick(0, 0); b = await now(); say('the stick moves', b.x < a.x - 10);
  await pad.press('menu'); s = await now(); say('the menu button pauses', s.title !== null); await pad.press('up'); await shot('tide-pause');
  await pad.press('menu'); say('and goes on', (await now()).title === null);
  await page.evaluate(() => { const l = __browsiege.layer; l.bytes = 500; l.openShop(); });
  await pad.frames(3); await pad.press('right'); await shot('tide-shop');
  await pad.press('south'); s = await now(); say('the shop sells what is marked', s.tide.bytes < 500);
  await pad.press('north'); say('the upper button brings new goods', (await now()).tide.bytes < s.tide.bytes);
  await pad.press('view'); await shot('tide-sheet'); await pad.press('east'); say('all values, and back', (await now()).tide.phase === 'shop' && (await now()).title === null);
  await pad.press('r2'); say('the trigger starts the next wave', (await now()).tide.wave === 1 && (await now()).tide.phase === 'fight');
  await page.mouse.move(300, 300); await page.keyboard.press('KeyM'); await pad.frames(3);
  say('a key brings back the keys', !(await page.evaluate(() => __browsiege.hand.active || document.documentElement.className.includes('-pad'))));
  await pad.press('up'); await pad.unplug(); say('unplugging pauses', (await now()).title !== null && (await words('.dialog kbd')).startsWith('E'), await words('.dialog kbd'));
  await page.evaluate(() => __browsiege.exit()); await pad.frames(3);
  say('nothing is left behind', !(await page.evaluate(() => document.documentElement.className)) );
  say('nothing went wrong', !wrong.length, wrong.join(' | '));
  await page.close();
}
await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
