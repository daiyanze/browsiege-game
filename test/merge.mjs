// Three lords and eight cities: the rules on their own, then the page with every kind of hands.
// Needs `node build.mjs --merge` first. `rules`, `page`, `keys`, `touch`, `pad`, `words` or `sizes` runs one part.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

mkdirSync('test/out', { recursive: true });
let failures = 0;
const only = process.argv[2];
const part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };

if (part('rules')) {
  const out = await build({ stdin: { contents: "export * from './src/merge/sim'; export * from './src/merge/bots'; export * from './src/merge/data';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', write: false });
  writeFileSync('test/out/merge-rules.mjs', out.outputFiles[0].contents);
  const { Sim, think, near, isLord, CITIES, PEOPLE, FORMS, SKILLS, CALM, EXTRA, WAR, TICKS, CARRY } = await import(pathToFileURL('test/out/merge-rules.mjs').href);
  const run = (g) => { g.begin(); while (g.step()); };
  const free = (g, c) => g.free(0, 'lead', c);
  {
    const g = Sim.start(1);
    check('eight cities, three lords with two each, 24 officers', CITIES.length === 8 && [0, 1, 2].every((i) => g.cities(i).length === 2) && PEOPLE.length === 24 && new Set(PEOPLE.map((p) => p.hero)).size === 24);
    check('every city can be reached by road', [...CITIES.keys()].every((c) => near(c).length > 1));
    const who = g.free(0, 'craft', 1)[0], was = JSON.stringify(g.s.sides), o = { do: 'work', city: 1, who, job: 'shop' };
    check('an order costs bytes and busies its officer', g.give(0, o) && g.s.sides[0].bytes === 800 && g.busy(who) && g.left(0) === 5);
    check('not twice, not with somebody busy, not in somebody else’s city', !g.give(0, o) && !g.give(0, { ...o, job: 'plant' }) && !g.give(0, { ...o, city: 3 }) && !g.give(1, { ...o, job: 'plant' }));
    check('taken back it costs nothing', g.cancel(0, (x) => x.do === 'work') && JSON.stringify(g.s.sides) === was && !g.busy(who));
    const m = { do: 'march', city: 1, who: free(g, 1).slice(0, 2), form: 'arrow', troops: 5000, to: 4 };
    check('no march without soldiers, over someone’s land, or with too many', !g.give(0, { ...m, troops: 100 }) && !g.give(0, { ...m, to: 7 }) && !g.give(0, { ...m, troops: 99999 }) && !g.give(0, { ...m, who: [] }));
    check('a march takes its power along and gives it back when called off', g.give(0, m) && g.s.sides[0].power === 9000 - 5000 * CARRY.cost && g.cancel(0, () => true) && g.s.sides[0].power === 9000);
    const shop = g.s.cities[1].shop, more = g.brings('shop', who, 1);
    g.give(0, o); run(g);
    check('a job brings what it said', g.s.cities[1].shop === shop + more && g.s.turn === 1 && g.s.orders.length === 0, `${shop} + ${more} = ${g.s.cities[1].shop}`);
  }
  {
    const g = Sim.start(3, 0, 2);
    g.s.cities[1].troops = 12000;
    const who = free(g, 1), days = g.days(0, 1, 2, 'arrow');
    g.give(0, { do: 'march', city: 1, who, form: 'arrow', troops: 9000, to: 2 }); g.begin();
    let came = 0;
    while (g.step()) if (!came && g.s.log.some((e) => e.kind === 'siege')) came = g.s.tick / TICKS;
    for (let i = 0; i < 3 && g.s.cities[2].side !== 0; i++) run(g);
    check('an army arrives on the day it said and takes a weak city', Math.abs(came - days) <= 1 && g.s.cities[2].side === 0 && who.every((i) => g.s.people[i].city === 2), `said ${days}, came ${came.toFixed(1)}`);
  }
  {
    const g = Sim.start(4, 0, 1);
    check('the levels say what they do', CALM.join() === '6,3,0' && [0, 1, 2].every((l) => Sim.start(1, 0, l).most(1) === 6 + EXTRA[l]) && Sim.start(1, 0, 0).income(1).bytes < Sim.start(1, 0, 2).income(1).bytes);
    check('no attack during a truce', g.peace(0, 1) && !g.goals(0, 0).includes(3) && !g.give(0, { do: 'march', city: 0, who: free(g, 0), form: 'arrow', troops: 2000, to: 3 }));
    g.s.truce[0][1] = g.s.truce[1][0] = 0;
    g.give(0, { do: 'march', city: 0, who: free(g, 0), form: 'ring', troops: 3000, to: 3 }); g.begin();
    for (let i = 0; i < 30; i++) g.step();
    g.s.offers = [1]; g.answer(1, true); while (g.step()); run(g);
    check('a truce sends armies home', g.peace(0, 1) && g.s.armies.length === 0 && g.s.cities[3].side === 1 && !g.s.offers.length);
  }
  {
    const make = (kind) => { const g = Sim.start(8, 0, 2); g.s.people[4].city = 0; g.s.cities[3].troops = 9000; g.s.sides[1].power = 9e4; g.give(1, { do: 'march', city: 3, who: g.free(1, 'lead', 3).filter((i) => PEOPLE[i].wit < 60).slice(0, 1).concat(g.free(1, 'lead', 3).slice(0, 1)).filter((x, i, l) => l.indexOf(x) === i).slice(0, 1), form: 'ring', troops: 5000, to: 0 }); g.begin(); while (g.step()); return g; };
    let fake = 0, froze = 0, n = 0, said = 0;
    for (let i = 0; i < 60; i++) for (const kind of ['fake', 'freeze']) {
      const g = make(kind), a = g.s.armies.find((x) => x.side === 1);
      if (!a) continue;
      const h = new Sim({ ...g.save(), seed: i * 991 + 7 }), o = { do: 'plot', who: h.free(0, 'wit')[0], kind, army: a.id };
      if (kind === 'fake') said = h.chance(o);
      if (!h.give(0, o)) continue;
      n++; h.begin(); let still = false; while (h.step()) still ||= h.s.armies.some((x) => x.id === a.id && x.frozen > 0);
      const ok = h.s.log.find((e) => e.kind === 'plot')?.ok;
      if (kind === 'fake' && ok) fake += +!h.s.armies.some((x) => x.id === a.id && !x.home);
      if (kind === 'freeze' && ok) froze += +still;
    }
    check('false news sends an army home, freezing stops it, both about as often as said', n > 60 && fake > 2 && froze > 5 && Math.abs(fake / (n / 2) * 100 - said) < 22, `${n} tries, ${fake} home, ${froze} frozen, said ${said}%`);
  }
  {
    let ends = 0, whole = true, same = true, kinds = true, more = true, blind = true;
    const chains = [0, 0, 0, 0, 0], won = [0, 0, 0];
    for (let n = 0; n < 60; n++) {
      const play = (keepIt) => { let g = Sim.start(n * 77 + 3, n % 3, n % 3); while (g.s.phase !== 'over' && g.s.turn < 150) {
        if (keepIt) g = new Sim(g.save()); else g.save();
        for (const i of [0, 1, 2]) {
          if (n < 6 && !keepIt && i !== g.s.me) { const h = new Sim(JSON.parse(JSON.stringify(g.s))), k = new Sim(JSON.parse(JSON.stringify(g.s))); k.s.orders = []; think(h, i); think(k, i); const t = (x) => JSON.stringify(x.s.orders.filter((o) => o.side === i).map((o) => ({ ...o, day: 0 }))); blind &&= t(h) === t(k); }
          think(g, i);
        }
        g.begin();
        while (g.step()) { if (g.s.tick % 40 === 0) { whole &&= g.s.people.length === 24 && g.s.cities.every((c) => c.troops >= 0 && c.wall > 0 && Number.isFinite(c.troops)) && g.s.armies.every((a) => a.troops > 0 && a.who.length && a.who.every((i) => g.s.people[i].side === a.side && g.s.people[i].city === -1)) && new Set(g.s.armies.flatMap((a) => a.who)).size === g.s.armies.flatMap((a) => a.who).length; } }
        for (const c of g.chains) { chains[c.hits.length - 1]++; kinds &&= new Set(c.hits.map((h) => h.skill)).size === 1 && new Set(c.hits.map((h) => h.who)).size === c.hits.length; }
        g.chains = [];
        whole &&= g.s.people.every((o, i) => !isLord(i) || o.jail < 0) && g.s.sides.every((x) => x.bytes >= 0 && x.power >= 0);
      } return g; };
      const g = play(false);
      if (n < 6) same &&= JSON.stringify(play(true).s) === JSON.stringify(g.s);
      if (g.s.phase === 'over') ends++;
      if (g.s.won >= 0) won[g.s.won]++;
    }
    check('60 games between computers end, and nothing gets lost on the way', ends >= 57 && whole, `${ends} ended, won ${won}`);
    check('the same seed plays the same game, also when kept and opened every turn', same);
    check('the computer does not look at anybody’s orders', blind);
    check('chains are of one kind and of up to five', kinds && chains[1] > 200 && chains[2] > 50 && chains[4] > 0 && WAR.chain.every((v, i, l) => !i || v > l[i - 1]) && Object.values(FORMS).every((f) => f.skills.length === 2 && f.skills.every((k) => SKILLS.includes(k))), chains.join(' '));
  }
}

if (process.argv.length < 3 || only !== 'rules') {
  const { chromium, devices } = await import('/opt/node22/lib/node_modules/playwright/index.mjs');
  const browser = await chromium.launch();
  const url = pathToFileURL('dist-merge/index.html').href;
  const open = async (opts = {}, at = url) => { const page = await (await browser.newContext({ locale: 'zh-CN', ...opts })).newPage(); page.errors = []; page.on('pageerror', (e) => page.errors.push(e.message)); if (at) await page.goto(at); return page; };
  /** Buttons that are too small, off the screen, or lie on each other. What scrolls in the panel only has to be big enough. */
  const wrong = () => {
    const seen = [...document.querySelectorAll('button, a[href]')].filter((e) => e.getClientRects().length && (!document.querySelector('.page:not([hidden])') || e.closest('.page:not([hidden])'))), out = [];
    const box = (e) => e.getBoundingClientRect();
    for (const e of seen) { const r = box(e); if (r.height < 43.5 || r.width < 43.5) out.push(`small ${e.id || e.dataset.k} ${r.width | 0}x${r.height | 0}`); if (r.left < -1 || r.right > innerWidth + 1 || (!e.closest('#sheet, .page') && (r.top < -1 || r.bottom > innerHeight + 1))) out.push(`outside ${e.id || e.dataset.k}`); if (e.scrollWidth > e.clientWidth + 2) out.push(`cut ${e.id || e.dataset.k}`); }
    const flat = seen.filter((e) => !e.closest('#sheet, .page'));
    for (const a of flat) for (const b of flat) if (a !== b) { const p = box(a), q = box(b); if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) out.push(`${a.id || a.dataset.k} on ${b.id || b.dataset.k}`); }
    for (const e of document.querySelectorAll('#sheet, .page:not([hidden]), #bar')) if (e.scrollWidth > e.clientWidth + 1) out.push(`wide ${e.id}`);
    return out;
  };
  const jobs = [];

  if (part('page')) jobs.push(async () => {
    const page = await open({ viewport: { width: 1280, height: 760 } });
    await page.click('[data-k=level1]'); await page.click('[data-k=lord0]');
    await page.click('#start');
    check('mouse: a game begins with the lord and level chosen', await page.evaluate(() => merge.sim.s.me === 0 && merge.sim.s.level === 1 && document.body.classList.contains('playing')));
    await page.evaluate(() => merge.start(5));
    await page.waitForTimeout(700);
    await page.click('[data-k=job-shop]');
    const one = await page.evaluate(() => merge.sim.s.orders.filter((o) => o.side === 0).length);
    await page.click('[data-k=job-shop]');
    check('mouse: a job is ordered and taken back', one === 1 && await page.evaluate(() => !merge.sim.s.orders.some((o) => o.side === 0)));
    await page.click('[data-k=swap-recruit]'); await page.click('.pick .who:nth-child(2)');
    check('mouse: another officer does it', await page.evaluate(() => { const o = merge.sim.s.orders.find((x) => x.side === 0); return o.job === 'recruit' && o.who !== merge.sim.free(0, 'lead', 1)[0]; }));
    await page.click('[data-k=tab-march]');
    const at = (c) => page.evaluate((c) => { const [x, y] = { 0: [150, 190], 2: [455, 540], 4: [500, 330] }[c]; return merge.view.page(x, y - 8); }, c);
    await page.waitForTimeout(500);
    await page.mouse.click(...(await at(2)));
    check('mouse: a click on the map says where to', await page.evaluate(() => merge.state.march.to === 2));
    await page.click('[data-k=form-ring]'); await page.click('[data-k=less]');
    const plan = await page.evaluate(() => ({ ...merge.state.march }));
    await page.click('[data-k=send]');
    check('mouse: the army is sent as planned', await page.evaluate((p) => { const o = merge.sim.s.orders.find((x) => x.do === 'march' && x.side === 0); return o.to === 2 && o.form === 'ring' && o.troops === p.troops; }, plan), JSON.stringify(plan));
    await page.screenshot({ path: 'test/out/merge-plan.png' });
    const x0 = await page.evaluate(() => merge.state.x);
    await page.mouse.move(500, 600); await page.mouse.down(); await page.mouse.move(350, 560, { steps: 5 }); await page.mouse.up();
    const z0 = await page.evaluate(() => merge.state.zoom); await page.mouse.wheel(0, -300); await page.waitForTimeout(100);
    check('mouse: the map is dragged and zoomed', await page.evaluate(([x, z]) => merge.state.x > x + 20 && merge.state.zoom > z, [x0, z0]));
    await page.click('#go'); await page.click('#speed'); await page.click('#speed');
    await page.waitForFunction(() => merge.sim.s.tick > 30);
    await page.click('#pause');
    const tick = await page.evaluate(() => merge.sim.s.tick); await page.waitForTimeout(400);
    check('mouse: a pause stops the days', await page.evaluate((t) => merge.sim.s.tick === t && !document.querySelector('#paused').hidden && !document.body.classList.contains('playing'), tick));
    await page.click('#resume');
    await page.waitForFunction(() => merge.sim.s.turn === 1 && merge.sim.s.phase === 'plan', null, { timeout: 15000 });
    check('mouse: after ten days there are orders to give again', true);
    // The panel of an army.
    await page.waitForTimeout(300);
    const army = await page.evaluate(() => { const g = merge.sim; g.s.armies = []; const a = { id: 900, side: 1, who: [6], form: 'slash', troops: 4000, first: 4000, spirit: 60, days: 20, x: 330, y: 300, path: [[215, 415]], from: 3, to: 1, frozen: 0, home: false, fights: false, foe: 0, a: 2 }; g.s.people[6].city = -1; g.s.armies.push(a); g.s.truce[0][1] = g.s.truce[1][0] = 0; merge.view.zoom = 1; merge.view.cam.x = 330; merge.view.cam.y = 300; merge.draw(); return new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(() => f(merge.view.page(330, 286))))); });
    await page.mouse.click(...army);
    await page.click('[data-k=plot-freeze]');
    check('mouse: an army on the road can be schemed against', await page.evaluate(() => merge.state.army === 900 && merge.sim.s.orders.some((o) => o.side === 0 && o.do === 'plot' && o.kind === 'freeze')));
    await page.screenshot({ path: 'test/out/merge-army.png' });
    // Left and opened again.
    await page.click('#skip', { timeout: 200 }).catch(() => {});
    const kept = await page.evaluate(() => [merge.sim.s.turn, merge.sim.s.sides[0].bytes]);
    await page.reload(); await page.click('#carry');
    check('mouse: a game goes on after the page was closed', (await page.evaluate(() => [merge.sim.s.turn, merge.sim.s.sides[0].bytes])).join() === kept.join(), kept.join());
    // To the end, with the computer giving my orders.
    let looks = '';
    for (let n = 0; n < 200 && !looks; n++) looks = await page.evaluate(() => { if (!document.querySelector('#done').hidden) return document.querySelector('#result').textContent; merge.think(merge.sim, 0); document.querySelector('#go').click(); document.querySelector('#skip').click(); return ''; });
    check('mouse: a game goes to its end, and an ended one is not kept', looks.length > 3 && await page.evaluate(() => !JSON.parse(localStorage.merge).game && merge.sim.s.phase === 'over'), looks);
    await page.screenshot({ path: 'test/out/merge-end.png' });
    await page.evaluate(() => { merge.sim.s.won = 0; merge.finish(); });
    await page.screenshot({ path: 'test/out/merge-won.png' });
    check('mouse: no errors', !page.errors.length, page.errors.join(' '));
    await page.context().close();
  });

  if (part('keys')) jobs.push(async () => {
    const page = await open({ viewport: { width: 1280, height: 760 } });
    const press = async (...k) => { for (const x of k) await page.keyboard.press(x); };
    const focus = () => page.evaluate(() => document.activeElement?.dataset.k ?? document.activeElement?.id ?? '');
    await press('ArrowDown');
    for (let i = 0; i < 6 && (await focus()) !== 'start'; i++) await press('ArrowDown');
    await press('Enter');
    check('keys: arrows and Enter begin a game', await page.evaluate(() => !!merge.sim));
    await page.evaluate(() => merge.start(5));
    await press('ArrowDown');
    for (let i = 0; i < 5 && (await focus()) !== 'job-plant'; i++) await press('ArrowDown');
    await press('Enter');
    check('keys: a job is ordered, the focus stays', (await focus()) === 'job-plant' && await page.evaluate(() => merge.sim.s.orders.some((o) => o.side === 0 && o.job === 'plant')), await focus());
    await press('e'); const other = await page.evaluate(() => merge.state.city); await press('q');
    check('keys: Q and E go from city to city', other === 0 && await page.evaluate(() => merge.state.city === 1));
    await press('2'); const march = await page.evaluate(() => merge.state.tab);
    for (let i = 0; i < 30 && (await focus()) !== 'send'; i++) await press('ArrowDown');
    await press('Enter');
    check('keys: an army is sent', march === 'march' && await page.evaluate(() => merge.sim.s.orders.some((o) => o.side === 0 && o.do === 'march')), await focus());
    const was = await page.evaluate(() => merge.state); await page.keyboard.down('d'); await page.waitForTimeout(250); await page.keyboard.up('d'); await page.keyboard.down('Equal'); await page.waitForTimeout(250); await page.keyboard.up('Equal');
    check('keys: WASD moves the map, + zooms', await page.evaluate((w) => merge.state.x > w.x + 5 && merge.state.zoom > w.zoom, was));
    await press('3', '4'); check('keys: numbers change the page', await page.evaluate(() => merge.state.tab === 'lords')); await press('Escape');
    const orders = await page.evaluate(() => merge.sim.s.orders.filter((o) => o.side === 0).length);
    await press('Space');
    const run = await page.evaluate(() => merge.sim.s.phase); await press('f', 'Escape');
    const paused = await page.evaluate(() => merge.state.covered); await press('Enter', 'Space');
    check('keys: Space starts the ten days and skips them, Esc pauses', orders === 2 && run === 'run' && paused === 'paused' && await page.evaluate(() => merge.sim.s.turn === 1 && merge.state.speed === 1), `${orders} ${run} ${paused}`);
    check('keys: no errors', !page.errors.length, page.errors.join(' '));
    await page.context().close();
  });

  // Real touches, with the game inside a frame as on a shared page.
  if (part('touch')) for (const name of ['iPhone SE', 'iPhone SE landscape', 'iPhone 13']) jobs.push(async () => {
    const { viewport } = devices[name], frame = `test/out/merge-frame-${viewport.width}.html`;
    writeFileSync(frame, `<meta name="viewport" content="width=device-width"><body style="margin:0"><iframe src="${url}" style="border:0;display:block;width:${viewport.width}px;height:${viewport.height}px"></iframe>`);
    const page = await open(devices[name], pathToFileURL(frame).href), f = page.frames()[1];
    await f.waitForSelector('#start');
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, ...at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at.map(([x, y], id) => ({ x, y, id })) });
    const tap = async (at) => { await touch('touchStart', at); await touch('touchEnd'); await page.waitForTimeout(60); };
    const on = async (sel) => { await f.locator(sel).scrollIntoViewIfNeeded(); const b = await f.locator(sel).boundingBox(); await tap([b.x + b.width / 2, b.y + b.height / 2]); };
    await on('#start');
    await f.evaluate(() => merge.start(5)); await page.waitForTimeout(700);
    await on('[data-k=job-shop]');
    check(`${name}: a tap gives an order`, await f.evaluate(() => merge.sim.s.orders.some((o) => o.side === 0 && o.job === 'shop')));
    await on('[data-k=tab-march]');
    const room = await f.evaluate(() => merge.view.room), mid = [room.x + room.w / 2, room.y + room.h / 2], from = await f.evaluate(() => merge.state);
    await touch('touchStart', mid); for (let i = 1; i <= 6; i++) await touch('touchMove', [mid[0] - i * 12, mid[1] - i * 4]); await touch('touchEnd');
    const moved = await f.evaluate(() => merge.state);
    await touch('touchStart', [mid[0] - 25, mid[1]], [mid[0] + 25, mid[1]]); for (let i = 1; i <= 6; i++) await touch('touchMove', [mid[0] - 25 - i * 6, mid[1]], [mid[0] + 25 + i * 6, mid[1]]); await touch('touchEnd');
    const wide = await f.evaluate(() => merge.state);
    check(`${name}: one finger moves the map, two zoom it`, moved.x > from.x + 20 && wide.zoom > moved.zoom * 1.3, `${from.x | 0} ${moved.x | 0}, ${moved.zoom.toFixed(2)} ${wide.zoom.toFixed(2)}`);
    await f.evaluate(() => { merge.view.zoom = 0.9; merge.view.cam.x = 420; merge.view.cam.y = 420; }); await page.waitForTimeout(80);
    await tap(await f.evaluate(() => merge.view.page(500, 322)));
    check(`${name}: a tap on a city says where to`, await f.evaluate(() => merge.state.march.to === 4));
    await on('[data-k=send]');
    await on('#go'); await page.waitForTimeout(300); await on('#pause'); await on('#resume'); await on('#speed'); await on('#skip');
    check(`${name}: the days run, pause and are skipped`, await f.evaluate(() => merge.sim.s.turn === 1 && merge.sim.s.armies.some((a) => a.side === 0 || merge.sim.s.log.length)));
    check(`${name}: no errors`, !page.errors.length, page.errors.join(' '));
    await page.context().close();
  });

  if (part('pad')) for (const kind of ['xbox', 'switch']) jobs.push(async () => {
    const { plug } = await import('./gamepad.mjs');
    const page = await open({ viewport: { width: 1280, height: 760 } }, null), pad = await plug(page, kind), yes = kind === 'switch' ? 'east' : 'south', no = kind === 'switch' ? 'south' : 'east';
    await page.goto(url); await page.waitForTimeout(300);
    const focus = () => page.evaluate(() => document.activeElement?.dataset.k ?? document.activeElement?.id ?? '');
    await pad.press('down'); const first = await focus(); await pad.press(yes);
    check(`${kind}: begins a game`, first === 'start' && await page.evaluate(() => !!merge.sim), first);
    await page.evaluate(() => merge.start(5));
    for (let i = 0; i < 12 && (await focus()) !== 'job-shop'; i++) await pad.press('down');
    await pad.press(yes);
    check(`${kind}: orders a job`, await page.evaluate(() => merge.sim.s.orders.some((o) => o.side === 0 && o.job === 'shop')), await focus());
    const said = await page.textContent('#keys');
    check(`${kind}: the hints carry this gamepad’s names`, kind === 'xbox' ? /Ⓛ.*A .*LB RB.*X .*LT RT.*Y / .test(said) : /Ⓛ.*A .*L R.*Y .*ZL ZR.*X /.test(said), said);
    await pad.press('r1'); const city = await page.evaluate(() => merge.state.city); await pad.press('l1');
    await pad.press('west');
    check(`${kind}: shoulders change the city, the left button the page`, city === 0 && await page.evaluate(() => merge.state.city === 1 && merge.state.tab === 'march'));
    for (let i = 0; i < 40 && (await focus()) !== 'send'; i++) await pad.press('down');
    await pad.press(yes);
    check(`${kind}: sends an army`, await page.evaluate(() => merge.sim.s.orders.some((o) => o.side === 0 && o.do === 'march')), await focus());
    await pad.press(no); check(`${kind}: goes back a page`, await page.evaluate(() => merge.state.tab === 'city'));
    const was = await page.evaluate(() => merge.state); await pad.stick(1, 0, true); await page.waitForTimeout(250); await pad.stick(0, 0, true); await pad.hold('r2', true, 15); await pad.hold('r2', false);
    check(`${kind}: the right stick moves the map, a trigger zooms`, await page.evaluate((w) => merge.state.x > w.x + 5 && merge.state.zoom > w.zoom, was));
    await pad.press('north'); const run = await page.evaluate(() => merge.sim.s.phase); await pad.press('west'); await pad.press('menu'); const p = await page.evaluate(() => merge.state.covered); await pad.press('menu'); await pad.press('north');
    check(`${kind}: runs, pauses and skips the ten days`, run === 'run' && p === 'paused' && await page.evaluate(() => merge.sim.s.turn === 1));
    check(`${kind}: no errors`, !page.errors.length, page.errors.join(' '));
    await page.context().close();
  });

  // The website's page of every language on small phones: its own words, the way back, nothing cut off.
  if (part('words')) {
    const letters = (await import('../tools/merge/letters.mjs')).default;
    for (const lang of ['zh-CN', 'en', 'fr', 'de', 'pt']) for (const device of ['iPhone SE', 'iPhone SE landscape', 'desk']) jobs.push(async () => {
      const file = `dist-merge/test-${lang}-${device.replace(/ /g, '')}.html`;
      writeFileSync(file, readFileSync('dist-merge/index.html', 'utf8').replace('<html lang="zh-CN">', `<html lang="${lang}" data-hall="games.html">`));
      const page = await open(device === 'desk' ? { viewport: { width: 1280, height: 760 }, locale: 'ja-JP' } : { ...devices[device], locale: 'ja-JP' }, pathToFileURL(file).href);
      await page.waitForFunction(() => document.fonts.check('20px sm'));
      const said = await page.evaluate(() => [document.documentElement.lang, document.querySelector('a.hall').getAttribute('href'), document.getElementById('lang').hidden]);
      const bad = [], look = async (where) => { const l = await page.evaluate(wrong); if (l.length) bad.push(`${where}: ${l.join(', ')}`); if (/undefined|\{\w+\}|NaN/.test(await page.evaluate(() => document.body.innerText))) bad.push(`${where}: a hole in the words`); };
      await look('title'); await page.click('#read'); await look('rules'); await page.click('#close');
      // Some turns in, with everything going on.
      await page.evaluate(() => { merge.start(5); for (let t = 0; t < 9; t++) { const g = merge.sim; merge.think(g, 0); g.begin(); while (g.step()); g.chains = []; merge.closeTurn(); } const g = merge.sim; g.s.offers = [1]; g.s.people[7].jail = 0; g.s.people[7].side = 1; g.s.people[13].loyal = 40; merge.draw(); });
      await page.waitForTimeout(150);
      for (const t of ['city', 'march', 'people', 'lords']) { await page.click(`[data-k=tab-${t}]`); if (t === 'march') await page.evaluate(() => { for (let i = 0; i < 6 && !document.querySelector('[data-k=send]'); i++) document.querySelector('#next').click(); }); await look(t); }
      await page.screenshot({ path: `test/out/merge-${lang}-${device.replace(/ /g, '')}.png` });
      await page.evaluate(() => { merge.think(merge.sim, 0); merge.draw(); }); await look('given');
      await page.click('#go'); await page.waitForTimeout(200); await look('run'); await page.click('#pause'); await look('pause'); await page.click('#resume'); await page.evaluate(() => merge.finish()); await look('end');
      check(`${lang}, ${device}: its own words, the way back, nothing cut, small or outside`, said.join() === `${lang},games.html,true` && !bad.length && !page.errors.length, [...bad, ...page.errors].join(' | '));
      rmSync(file);
      await page.context().close();
    });
    jobs.push(async () => {
      const page = await open();
      const data = readFileSync('assets/merge/font.woff2').toString('base64');
      // A letter the font does not have is as wide as the one drawn without it.
      const none = await page.evaluate(async ([text, data]) => { const f = new FontFace('probe', `url(data:font/woff2;base64,${data})`); await f.load(); document.fonts.add(f); const g = document.createElement('canvas').getContext('2d'); const ink = (font, c) => { g.canvas.width = g.canvas.height = 60; g.font = `40px ${font}`; g.fillText(c, 8, 44); return g.canvas.toDataURL(); }; return [...text].filter((c) => c.trim() && ink('probe, serif', c) === ink('serif', c)).join(''); }, [letters, data]);
      check('every letter is in the font', [...none].every((c) => '≡\u202f'.includes(c)), none);
      await page.context().close();
    });
  }

  if (part('sizes')) for (const [w, h] of [[320, 568], [360, 640], [412, 915], [768, 1024], [568, 320], [844, 390], [932, 430], [1024, 768], [1920, 1080]]) jobs.push(async () => {
    const page = await open({ viewport: { width: w, height: h }, locale: 'de-DE' });
    const bad = await page.evaluate(wrong);
    await page.evaluate(() => merge.start(5)); await page.waitForTimeout(100);
    bad.push(...(await page.evaluate(wrong)));
    const room = await page.evaluate(() => merge.view.room);
    if (room.w < 150 || room.h < 130) bad.push(`map ${room.w | 0}x${room.h | 0}`);
    await page.click('#go'); await page.waitForTimeout(80); bad.push(...(await page.evaluate(wrong)));
    await page.screenshot({ path: `test/out/merge-${w}x${h}.png` });
    check(`${w}x${h}: everything fits`, !bad.length && !page.errors.length, bad.join(', '));
    await page.context().close();
  });

  // A few at a time.
  await Promise.all(Array.from({ length: 4 }, async () => { for (let j; (j = jobs.shift());) await j().catch((e) => check('a part broke off', false, String(e.message).split('\n').slice(0, 3).join(' '))); }));
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
