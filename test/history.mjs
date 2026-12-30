// The island: the rules on their own, then the page with keys, a gamepad and thumbs.
// Needs `node build.mjs --history` first. `rules`, `page` or `words` runs one part.
import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { plug } from './gamepad.mjs';

mkdirSync('test/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };

if (part('rules')) {
  const bundle = await build({ stdin: { contents: "export * from './src/history/sim';export * from './src/history/bots';export * from './src/history/land';export * from './src/history/data'", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  const { Sim, Bot, idle, shore, CAMP, HZ, DAY, CALL } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
  const fresh = (more = {}) => { const s = new Sim({ seed: 3, mode: 'rescue', level: 1, ...more }); s.beasts = []; return s; };
  const go = (s, input = {}, n = 1) => { const all = []; for (let i = 0; i < n; i++) { s.step({ ...idle(), ...input }); all.push(...s.events); } return all; };
  {
    const bad = [];
    for (let seed = 1; seed <= 40; seed++) { const s = new Sim({ seed, mode: 'rescue', level: 1 }); if (s.nodes.length < 180 || s.parts.length !== 3 || [...s.nodes, ...s.parts].some((p) => shore(p.x, p.y) > 0.9) || s.beasts.some((b) => b.kind === 'quick' && Math.hypot(b.x - s.me.x, b.y - s.me.y) < 400)) bad.push(seed); }
    check('40 islands: everything on land, nobody dangerous at the camp', !bad.length, bad.join());
  }
  {
    const s = fresh(), n = s.nodes.find((q) => q.kind === 'tree'); Object.assign(s.me, { x: n.x + 24, y: n.y }); const w = s.bag.wood;
    go(s, { hit: true }, 5 * 25); check('a tree gives wood and is gone after five blows', s.bag.wood === w + 10 && n.left === 0, `${s.bag.wood - w}`);
    s.me.x += 200; s.me.full = 100; n.back = 0.01; go(s); check('and grows again', n.left === 5);
  }
  {
    const s = fresh(); s.bag = { wood: 30, stone: 30, food: 1 }; s.me.a = 0; s.me.x = CAMP.x + 200;
    check('a wall can be chosen', s.choose('wall')); go(s, { place: true }); const w = s.builds.at(-1);
    check('and stands in front of the player', w.kind === 'wall' && s.bag.wood === 26);
    const b = s.beast('quick', w.x + 60, w.y, { raid: true, mood: 'hunt' }); s.me.x = w.x - 60; s.me.y = w.y; s.choose(null);
    const seen = go(s, {}, 60); check('a dinosaur is stopped by it and bites it', b.x > w.x && w.hp < w.max && seen.some((e) => e.e === 'bitten'));
    const x = s.me.x; go(s, { x: 1 }, 20); check('the player walks through it', s.me.x > x + 40);
    s.bag.wood = 0; check('without wood there is no choosing', !s.choose('wall'));
  }
  {
    const s = fresh(); s.me.full = 0; const hp = s.me.hp; go(s, {}, 2 * HZ); check('hunger hurts', s.me.hp < hp - 3); go(s, { eat: true }); check('eating helps', s.me.full > 20 && s.bag.food === 1);
  }
  {
    const s = fresh(); s.me.x = CAMP.x + 100; go(s, {}, Math.round(DAY * HZ) + 5 * HZ); check('night falls and they come', s.dark && s.beasts.some((b) => b.raid));
  }
  {
    const s = fresh(); for (const p of s.parts) { s.me.x = p.x; s.me.y = p.y; go(s); } check('parts are picked up', s.parts.every((p) => p.at === 'hand'));
    s.me.x = CAMP.x; s.me.y = CAMP.y; const e = go(s); check('and mend the mast, which calls for help', s.call > CALL - 1 && e.some((q) => q.e === 'call'));
    let boss = false; for (let i = 0; i < CALL * HZ + 10; i++) { s.me.hp = 100; s.builds[0].hp = 420; s.step(); boss ||= s.beasts.some((b) => b.kind === 'cache'); }
    check('the big one comes, and then help', boss && s.phase === 'won');
  }
  { const s = fresh(); s.parts.forEach((p) => (p.at = 'mast')); s.call = 50; s.builds[0].hp = 0; go(s); check('without the mast all is lost', s.phase === 'lost'); }
  {
    const play = (seed, mode = 'rescue') => { const s = new Sim({ seed, mode, level: 1 }), b = new Bot(1); while (s.phase === 'play' && s.tick < 15 * 60 * HZ && !(mode === 'endless' && s.day > 4)) s.step(b.read(s)); return s; };
    const a = play(97), b = play(97); check('the same island ends the same way twice', a.tick === b.tick && a.me.hp === b.me.hp); check('a round can be won by playing', a.phase === 'won', `${(a.tick / 3600).toFixed(1)} min`);
    const e = play(97, 'endless'); check('without end there are no parts, and nights go on', !e.parts.length && e.day > 4 && e.phase === 'play', `day ${e.day}`);
  }
}

if (part('page') || part('words')) {
  const browser = await chromium.launch();
  const url = pathToFileURL('dist-history/index.html').href;
  const wrong = [];
  const open = async (options, at = url, before) => { const { defaultBrowserType, ...o } = options; const c = await browser.newContext(o); const page = await c.newPage(); page.on('pageerror', (e) => wrong.push(String(e))); const more = before && await before(page); await page.goto(at); await page.waitForFunction(() => globalThis.island?.screen === 'title' && document.querySelector('#things button')); return [c, page, more]; };
  const state = (page) => page.evaluate(() => { const { sim, screen } = island; return { screen, x: sim?.me.x, y: sim?.me.y, plan: sim?.plan, builds: sim?.builds.length, wood: sim?.bag.wood, food: sim?.bag.food, full: sim?.me.full, bow: sim?.gear.bow, shots: sim?.shots.length, mode: sim?.set.mode, level: sim?.set.level }; });
  /** Nobody around, plenty of everything, and a tree to the right. */
  const calm = (page) => page.evaluate(() => { const { sim } = island; sim.beasts = []; Object.assign(sim.bag, { wood: 60, stone: 60, food: 5 }); sim.me.full = 50; sim.nodes = []; });

  if (part('page')) {
    {
      const [c, page] = await open({ viewport: { width: 1280, height: 760 } });
      await page.click('#modes button:nth-child(2)'); await page.click('#levels button:nth-child(3)'); await page.focus('#start'); await page.keyboard.press('Enter');
      let s = await state(page); check('keys: settings are what is played', s.screen === 'play' && s.mode === 'endless' && s.level === 2);
      await calm(page); const at = s.x; await page.keyboard.down('d'); await page.waitForTimeout(300); await page.keyboard.up('d'); s = await state(page); check('keys walk', s.x > at + 20, `${Math.round(s.x - at)}`);
      await page.keyboard.press('b'); await page.waitForFunction(() => island.screen === 'shop'); await page.screenshot({ path: 'test/out/history-shop.png' });
      await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); s = await state(page); check('arrows and Enter choose what to build', s.plan === 'spikes' && s.screen === 'play', s.plan);
      const n = s.builds; await page.waitForTimeout(80); await page.keyboard.press('Space'); await page.waitForTimeout(80); s = await state(page); check('Space puts it down', s.builds === n + 1);
      await page.keyboard.press('x'); await page.waitForTimeout(60); check('X puts it away', (await state(page)).plan === null);
      await page.keyboard.press('6'); await page.keyboard.down('k'); await page.waitForTimeout(150); s = await state(page); await page.keyboard.up('k'); check('a bow by number, and it shoots', s.bow && s.shots > 0);
      const f = s.full; await page.keyboard.press('e'); await page.waitForTimeout(60); check('E eats', (await state(page)).full > f + 10);
      await page.keyboard.press('Escape'); check('Escape pauses', (await state(page)).screen === 'paused'); await page.keyboard.press('Escape'); check('and goes on', (await state(page)).screen === 'play');
      await page.evaluate(() => { island.sim.day = 6; island.sim.me.hp = 0; }); await page.waitForFunction(() => island.screen === 'done'); check('the end tells how many nights', /5/.test(await page.textContent('#mark')), await page.textContent('#mark'));
      await page.click('#other'); check('and it is kept', /5/.test(await page.textContent('#best'))); await c.close();
    }
    {
      let pad; const [c, page] = await open({ viewport: { width: 1280, height: 760 } }, url, async (p) => { pad = await plug(p, 'playstation'); });
      await pad.press('up'); check('gamepad: its names are on the title', /✕/.test(await page.textContent('#title .keys')) && (await pad.focus()) === 'start', await pad.focus());
      await pad.press('south'); await calm(page); let s = await state(page); const at = s.x; await pad.stick(1, 0, false, 15); await pad.stick(0, 0); s = await state(page); check('a gamepad starts and walks', s.screen === 'play' && s.x > at + 15, `${Math.round(s.x - at)}`);
      await pad.press('north'); check('its upper button opens what to build', (await state(page)).screen === 'shop'); await pad.press('right'); await pad.press('south'); s = await state(page); check('the cross chooses', s.plan === 'spikes', s.plan);
      const n = s.builds; await pad.press('south'); check('the lower button puts it down', (await state(page)).builds === n + 1); await pad.press('east'); check('the right one puts it away', (await state(page)).plan === null);
      const f = (await state(page)).full; await pad.press('l1'); check('L1 eats', (await state(page)).full > f + 10);
      await pad.press('menu'); check('and pauses', (await state(page)).screen === 'paused'); await pad.press('east'); check('and back', (await state(page)).screen === 'play'); await pad.unplug(); check('unplugging pauses', (await state(page)).screen === 'paused'); await c.close();
    }
    for (const [name, device] of [['upright', 'iPhone 13'], ['lying', 'iPhone 13 landscape']]) {
      const [c, page] = await open(devices[device]); await page.tap('#start'); await calm(page);
      const cdp = await c.newCDPSession(page), send = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
      const spot = async (b, id) => { const r = await page.locator(`#${b}`).boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, id }; };
      const at = await state(page), a = await spot('stick', 1); await send('touchStart', a); const far = { ...a, x: a.x + 45 }; await send('touchMove', far); await page.waitForTimeout(300); const hit = await spot('b-hit', 2); await send('touchStart', far, hit); await page.waitForTimeout(100);
      let s = await state(page); check(`${name}: a thumb walks while the other hits`, s.x > at.x + 15 && await page.evaluate(() => island.sim.me.wait > 0), `${Math.round(s.x - at.x)}`); await send('touchEnd');
      const press = async (b) => { const p = await spot(b, 3); await send('touchStart', p); await page.waitForTimeout(60); await send('touchEnd'); await page.waitForTimeout(80); };
      await press('b-build'); check(`${name}: "build" opens the list`, (await state(page)).screen === 'shop'); await page.tap('#things button:nth-child(3)'); s = await state(page); await page.waitForTimeout(100); const n = s.builds; await press('b-hit'); const t = await state(page); check(`${name}: chosen and put down`, s.plan === 'fire' && t.builds === n + 1, `${s.plan} ${t.builds - n}`);
      await page.screenshot({ path: `test/out/history-${name}.png` }); await press('b-eat'); check(`${name}: put away`, (await state(page)).plan === null); const f = (await state(page)).full; await press('b-eat'); check(`${name}: and eaten`, (await state(page)).full > f + 10);
      await page.tap('#pause'); check(`${name}: paused`, (await state(page)).screen === 'paused'); await c.close();
    }
    {
      const [c, page] = await open(devices['iPhone 13']); await page.tap('#start');
      const ms = await page.evaluate(() => { const { sim, stage } = island; island.hold(); sim.dark = true; for (let i = 0; i < 30; i++) sim.beast('quick', sim.me.x + 100 + i * 5, sim.me.y + (i % 7) * 20, { raid: true, mood: 'hunt' }); sim.beast('cache', sim.me.x - 200, sim.me.y, { raid: true, mood: 'hunt' }); const g = document.querySelector('#stage').getContext('2d'); const t = performance.now(); for (let i = 0; i < 100; i++) { sim.me.hp = 100; stage.remember(sim); sim.step(); stage.events(sim.events, sim); stage.draw(sim, 1, 1 / 60); } g.getImageData(0, 0, 1, 1); return (performance.now() - t) / 100; });
      check('a step and a picture at night with 31 dinosaurs take less than 10 ms here', ms < 10, `${ms.toFixed(1)} ms`); await c.close();
    }
  }

  if (part('words')) {
    const html = readFileSync('dist-history/index.html', 'utf8');
    await Promise.all(['zh-CN', 'en', 'fr', 'de', 'pt-BR'].map(async (lang) => {
      const file = `dist-history/test-${lang}.html`, cut = []; writeFileSync(file, html.replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
      for (const [width, height] of [[320, 568], [390, 664], [568, 320], [750, 342], [820, 1106], [1280, 720]]) {
        const [c, page] = await open({ viewport: { width, height }, isMobile: width < 1000, hasTouch: width < 1000 }, pathToFileURL(file).href); const phone = width < 1000;
        const tag = `${width}x${height}`;
        /** What is cut off, too small, or lies on something else. */
        const see = async (where, what, all = true) => cut.push(...(await page.evaluate(([what, all]) => { const list = [...document.querySelectorAll(what)].filter((e) => e.getClientRects().length && getComputedStyle(e).display !== 'none').map((e) => [e.id || e.textContent.trim().slice(0, 20), e.getBoundingClientRect(), e]); const bad = []; for (const [n, r, e] of list) { if (r.left < -1 || r.right > innerWidth + 1 || (all && (r.top < -1 || r.bottom > innerHeight + 1))) bad.push(`${n} off`); if (e.matches('button,a,[data-b]') && (r.height < 42 || r.width < 42)) bad.push(`${n} small`); if (e.scrollWidth > e.clientWidth + 2) bad.push(`${n} text`); } for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) { const [a, p] = list[i], [b, q] = list[j]; const round = list[i][2].matches('[data-b]') && list[j][2].matches('[data-b]'); if (round ? Math.hypot(p.x + p.width / 2 - q.x - q.width / 2, p.y + p.height / 2 - q.y - q.height / 2) < (p.width + q.width) / 2 : p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) bad.push(`${a} on ${b}`); } return bad; }, [what, all])).map((b) => `${tag} ${where}: ${b}`));
        if (phone) await page.touchscreen.tap(3, 3);
        await see('title', '#title button,#title a'); await page.click('#start');
        await page.evaluate(() => { const { sim } = island; sim.beasts = []; sim.gear.bow = true; Object.assign(sim.bag, { wood: 188, stone: 166, food: 44 }); sim.parts[0].at = 'hand'; }); await page.waitForTimeout(150);
        await see('island', '#me,#mid,#bag,#pause,#pad [data-b]'); await page.evaluate(() => { island.sim.call = 88; }); await page.waitForTimeout(100); await see('call', '#me,#mid,#bag,#pause');
        await page.waitForTimeout(1700); await see('tip', '#mid,#tip,#news,#pad [data-b]'); if (tag === '320x568' || tag === '568x320') await page.screenshot({ path: `test/out/history-${lang}-${tag}.png` });
        if (await page.evaluate(() => island.screen !== 'play')) cut.push(`${tag}: not playing`);
        await page.click('#pause'); await see('pause', '#paused button,#paused a'); await page.click('#on'); await page.keyboard.press('b'); await page.waitForFunction(() => island.screen === 'shop'); await see('shop', '#things button', false); await see('shop', '#shop h2,#shut,#have');
        await page.click('#shut'); await page.evaluate(() => { island.sim.me.hp = 0; }); await page.waitForFunction(() => island.screen === 'done'); await see('done', '#done button,#done a,#result');
        if (lang !== 'zh-CN' && await page.evaluate(() => /[\u3000-\u9fff\uff00-\uffef]/.test(document.body.innerText))) cut.push('Chinese');
        await c.close();
      }
      rmSync(file); check(`${lang}: all in its language and on the screen, on six sizes`, !cut.length, cut.join('; '));
    }));
  }
  check('nothing went wrong', !wrong.length, wrong.join(' | '));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
