// Load More: the rules on their own, then whole days played by hand with fingers, the mouse, keys and a gamepad.
// Needs `bun build.mjs --patch` first. `rules`, `looks`, `touch`, `mouse`, `keys` or `pad` runs one part.
import { rules as read, settings as tune, shut as leave } from '../../test/menu-way.mjs';
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const only = process.argv[2], part = (name) => !only || only === name;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };

if (part('rules')) {
  await build({ stdin: { contents: "export * from './games/patch/src/rules'; export * from './games/patch/src/battle'; export * from './games/patch/src/data'; export * from './games/patch/src/world'; export * from './games/patch/src/hex'; export * from './games/patch/src/ai'; export * as words from './games/patch/src/words';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', outfile: 'dist/out/patch-rules.mjs' });
  const R = await import(pathToFileURL('dist/out/patch-rules.mjs').href);
  const { Game, newGame, Battle, newBattle, Mind, UNITS, BUILDS, KEYS, makeWorld, other, ways, STEP, WATER, TILES, gap, near, cell, real, count, empty } = R;
  { // Every text has all five languages, with the same numbers to fill in.
    const bad = [], seen = (v, at) => { if (typeof v === 'string') { if (!v) return; const p = v.split('|'), n = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join(); if (p.length !== 5 || p.some((s) => !s.trim() || n(s) !== n(p[0]))) bad.push(`${at}: ${v.slice(0, 40)}`); } else if (v && typeof v === 'object') for (const k in v) seen(v[k], `${at}.${k}`); };
    for (const k of ['UNIT', 'TRAIT', 'HERO', 'TOWN', 'RESN', 'STAT', 'SKILLN', 'KEYN', 'EXTN', 'EXTRA', 'BUILD', 'T', 'RULES']) seen(R.words[k], k);
    check('all texts are there in five languages', !bad.length, bad.slice(0, 3).join(' | '));
    check('everything has a name', Object.keys(UNITS).every((u) => R.words.UNIT[u]) && Object.keys(BUILDS).every((b) => R.words.BUILD[b]) && Object.keys(KEYS).every((k) => R.words.KEYN[k]), `${Object.keys(UNITS).length} troops, ${Object.keys(KEYS).length} hotkeys`);
  }
  { // The land.
    let ok = true, fair = true, stuck = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const w = makeWorld(seed), cost = (t) => (w.block[t] || w.ground[t] === WATER ? -1 : STEP[w.ground[t]]), { far } = ways(w.towns[0], cost);
      ok &&= w.nodes.every((n) => far[n.at] < Infinity) && far[w.towns[1]] < Infinity;
      stuck += new Set(w.nodes.map((n) => n.at)).size !== w.nodes.length;
      for (let t = 0; t < TILES; t++) fair &&= STEP[w.ground[t]] === STEP[w.ground[other(t)]] && (w.ground[t] === WATER) === (w.ground[other(t)] === WATER) && !!w.block[t] === !!w.block[other(t)];
      fair &&= w.nodes.every((n) => w.nodes.some((m) => m.k === n.k && m.at === other(n.at)));
    }
    check('on 40 maps everything can be reached, and no two things share a tile', ok && !stuck);
    check('both sides have the same land and the same things', fair);
  }
  { // The cells.
    let ok = near(cell(5, 3)).length === 6;
    for (let a = 0; a < 104; a++) if (real(a)) for (const b of near(a)) ok &&= gap(a, b) === 1 && near(b).includes(a);
    check('six cells lie around each', ok && gap(cell(0, 0), cell(12, 0)) === 12);
  }
  const army = (...l) => { const a = empty(); l.forEach(([unit, n, up = false], i) => { a[i] = { unit, n, up }; }); return a; };
  const lead = (o = {}) => ({ id: 'badger', level: 3, atk: 2, def: 2, pow: 3, mem: 60, full: 60, keys: Object.keys(KEYS), skills: {}, luck: 0, mood: 0, speed: 0, shoots: false, ...o });
  /** A battle where it is this one's turn, those two side by side. */
  const duel = (a, b, o = {}) => { const f = new Battle(newBattle(5, army(a), army(b), o.la ?? null, o.lb ?? null, o.how)); f.s.rocks = []; const x = f.s.stacks.find((s) => s.side === 0 && s.kind === a[0]), y = f.s.stacks.find((s) => s.side === 1 && s.kind === b[0]); if (o.close !== false) { x.at = cell(5, 3); y.at = cell(6, 3); } f.s.now = x.id; x.done = false; f.events = []; return { f, x, y }; };
  {
    const { f, x, y } = duel(['banner', 20], ['captcha', 20]), g = f.guess(x, y, false), n = y.n, m = x.n;
    f.act({ do: 'hit', t: y.id, from: x.at });
    check('a blow takes what was foretold, and the other strikes back', n - y.n >= g.dead[0] && n - y.n <= g.dead[1] && x.n < m && y.replied, `${g.dead} ${n - y.n}`);
    const { f: h, x: p, y: q } = duel(['popup', 30], ['captcha', 20], { close: false }); q.at = cell(6, 3); p.at = cell(3, 3); const home = p.at;
    h.act({ do: 'hit', t: q.id, from: h.spots(p, q)[0] });
    check('a popup runs back after it has hit', p.at === home && q.n < 20);
  }
  {
    const { f, x, y } = duel(['loudAd', 20], ['captcha', 20]);
    check('nobody shoots with a foe beside', !f.canShoot(x) && !f.act({ do: 'shoot', t: y.id }));
    y.at = cell(10, 3); const near8 = f.blow(x, y, true)[1]; y.at = cell(12, 0); x.at = cell(0, 7); const far = f.blow(x, y, true)[1];
    check('far shots count half', f.canShoot(x) && Math.abs(far * 2 - near8) <= 1, `${near8} ${far}`);
  }
  { // Each hotkey does something, costs memory and can be refused.
    const bad = [];
    for (const key of Object.keys(KEYS)) {
      const f = new Battle(newBattle(9, army(['banner', 20], ['popup', 30]), army(['captcha', 20], ['timer', 9]), lead(), lead({ id: 'shark' })));
      const h = f.s.stacks.find((s) => s.kind === 'hero' && s.side === 0), own = f.s.stacks[0], foe = f.s.stacks.find((s) => s.side === 1);
      f.s.now = h.id; h.done = false; own.n = 11; own.hp = 3;
      const was = JSON.stringify(f.s.stacks), on = KEYS[key].on, a = { do: 'cast', key, ...(on === 'own' ? { t: own.id } : on === 'foe' ? { t: foe.id } : on === 'cell' ? { to: foe.at } : on === 'jump' ? { t: own.id, to: cell(6, 6) } : {}) };
      f.s.rocks = [];
      if (on === 'own' && f.act({ ...a, t: foe.id })) bad.push(`${key} on a foe`);
      if (!f.act(a) || JSON.stringify(f.s.stacks) === was || f.s.lead[0].mem !== 60 - KEYS[key].cost) bad.push(key);
    }
    check('all 12 hotkeys work', !bad.length, bad.join());
  }
  { // Firewall.
    const f = new Battle(newBattle(3, army(['banner', 30], ['toolTip', 30]), army(['loudAd', 20]), null, null, { wall: 1, tower: 45 })), b = f.s.stacks[0], t = f.s.stacks[1];
    const over = (x) => [...f.reach(x).keys()].some((c) => c % 13 > 8);
    b.speed = t.speed = 12;
    check('a wall stops those on foot but not those who fly', !over(b) && over(t));
    f.finish(); check('and it comes down in time', f.s.over >= 0);
  }
  { // Days and the town.
    const g = new Game(newGame(4, { hero: 'badger', foe: 'shark' })), t = g.g.towns[0], bytes = g.g.players[0].res.bytes;
    check('one building a day', g.order({ do: 'build', what: 'd2a' }) && !g.order({ do: 'build', what: 'wall' }) && g.g.players[0].res.bytes === bytes - 1200);
    check('the other den is shut for good', g.bar(t, 'd2b') === 'shut');
    const h = g.hero('badger'), n = h.army[0].n;
    check('troops are hired for bytes', g.order({ do: 'buy', slot: 0, n: 10, to: 'hero' }) && h.army[0].n === n + 10 && t.stock[0] === 6);
    for (let d = 0; d < 7; d++) { g.order({ do: 'end' }); g.order({ do: 'end' }); }
    check('on the seventh day new ones come', g.g.day === 8 && t.stock[0] === 6 + g.growth(t, 0), `${t.stock[0]}`);
    g.order({ do: 'move', from: { hero: 'badger', slot: 1 }, to: { hero: null, slot: 0 } });
    check('troops can stay in the town', t.guard[0].n === 8 && !h.army[1]);
    const copy = new Game(JSON.parse(JSON.stringify(g.g)));
    for (const x of [g, copy]) { const m = new Mind(0); for (let i = 0; i < 60 && x.g.turn === 0; i++) { if (x.battle) { x.battle.finish(); x.settle(); } else x.order(m.next(x)); } }
    check('a kept game goes on the same way', JSON.stringify(g.g) === JSON.stringify(copy.g));
  }
  { // A courier.
    const g = new Game(newGame(4, { hero: 'badger', foe: 'shark' })), t = g.g.towns[0], h = g.hero('badger');
    t.built.push('post'); t.guard[0] = { unit: 'banner', up: false, n: 5 }; h.at += 4;
    check('a courier sets out', g.order({ do: 'send', to: 'badger' }) && !count(t.guard));
    g.order({ do: 'end' }); g.order({ do: 'end' });
    check('and arrives', h.army.some((x) => x?.unit === 'banner' && x.n === 8), JSON.stringify(h.army.filter((x) => x)));
  }
  { // Whole games.
    let wrong = '', days = [], wins = [0, 0];
    for (let i = 0; i < 12; i++) {
      const g = new Game(newGame(900 + i, { hero: ['badger', 'owl', 'shark', 'octopus'][i % 4] })), m = [new Mind(0), new Mind(1)];
      let n = 0;
      for (; n < 40000 && g.g.over < 0; n++) {
        if (g.battle) { g.battle.finish(); g.settle(); } else g.order(m[g.g.turn].next(g));
        for (const p of g.g.players) if (Object.values(p.res).some((v) => v < 0 || !Number.isFinite(v))) wrong ||= `${i}: res ${JSON.stringify(p.res)}`;
        const at = g.g.heroes.filter((h) => !h.rest).map((h) => h.at); if (new Set(at).size !== at.length) wrong ||= `${i}: two heroes on one tile`;
        if (g.g.heroes.some((h) => h.army.some((t) => t && !(t.n > 0)))) wrong ||= `${i}: an empty troop`;
      }
      if (g.g.over < 0) wrong ||= `${i}: no end by day ${g.g.day}`; else { wins[g.g.over]++; days.push(g.g.won); }
    }
    check('12 whole games come to an end', !wrong, wrong || `days ${days.sort((a, b) => a - b).join(' ')}, won ${wins.join(':')}`);
  }
}

const url = pathToFileURL('dist/patch/index.html').href;
const { chromium, devices } = only === 'rules' ? {} : await import('/opt/node22/lib/node_modules/playwright/index.mjs');
const browser = only === 'rules' ? null : await chromium.launch();
const phones = only === 'rules' ? {} : { upright: devices['iPhone 13'], small: { ...devices['iPhone SE'] }, lying: devices['iPhone 13 landscape'] };
const START = () => patch.open(new patch.Game(patch.newGame(500, { hero: 'badger', foe: 'shark', hard: 0 })));
/** A big battle between two heroes, with every hotkey. */
const CLASH = () => { const g = new patch.Game(patch.newGame(500, { hero: 'badger', foe: 'shark' })), h = g.hero('badger'), s = g.hero('shark'), T = (unit, n, up = false) => ({ unit, up, n }); h.keys = ['zoom', 'shrink', 'fresh', 'save', 'find', 'quit', 'undo', 'cut', 'paste', 'lock', 'copy', 'wipe']; h.stats.mem = 9; h.mem = 90; h.army = [T('popup', 86, true), T('banner', 24), T('loudAd', 15), T('lootBox', 9), T('popKing', 2), T('timer', 12), T('cookie', 30)]; s.army = [T('autoUpdate', 28), T('stuckBar', 12), T('payWall', 7), T('setupWizard', 2), T('lowPower', 44), T('toolTip', 30), T('blueScreen', 1)]; h.at += 4; s.at = h.at + 1; g.meet(h, { hero: 'shark' }); patch.open(new patch.Game(JSON.parse(JSON.stringify(g.g)))); };

if (part('looks')) {
  await Promise.all(Object.entries({ ...phones, desk: { viewport: { width: 1280, height: 720 } } }).map(async ([name, opts]) => {
    const page = await (await browser.newContext({ ...opts, locale: 'zh-CN' })).newPage(), wrong = [];
    page.on('pageerror', (e) => wrong.push(e.message));
    await page.goto(url);
    /** Buttons that are too small, out of the screen or above each other, and words that do not fit. */
    const look = async (where) => {
      await page.waitForTimeout(60);
      wrong.push(...(await page.evaluate(([where, touch]) => {
        const out = [], top = ['paused', 'ask', 'sheet', 'done', 'title'].map((i) => document.getElementById(i)).find((e) => !e.hidden) ?? document.body;
        const all = [...top.querySelectorAll('button')].filter((b) => b.offsetParent && b.getClientRects().length).map((b) => ({ b, r: b.getBoundingClientRect(), k: b.id || b.dataset.k }));
        const clip = (b) => { for (let e = b.parentElement; e && e !== document.body; e = e.parentElement) if (/auto|scroll|hidden/.test(getComputedStyle(e).overflow)) return e.getBoundingClientRect(); return null; };
        for (const { b, r, k } of all) {
          if (touch && (r.width < 41.5 || r.height < 41.5)) out.push(`${where}: ${k} is ${Math.round(r.width)}x${Math.round(r.height)}`);
          if (r.left < -1 || r.right > innerWidth + 1) { const c = clip(b); if (!c || (b.parentElement.id !== 'caps')) out.push(`${where}: ${k} sticks out`); }
          if (b.scrollWidth > b.clientWidth + 2 && !b.classList.contains('slot')) out.push(`${where}: ${k} is too narrow for “${b.textContent.slice(0, 20)}”`);
          if (!clip(b) && (r.top < -1 || r.bottom > innerHeight + 1)) out.push(`${where}: ${k} is off the screen`);
        }
        all.forEach((a, i) => all.slice(i + 1).forEach((c) => { const w = Math.min(a.r.right, c.r.right) - Math.max(a.r.left, c.r.left), h = Math.min(a.r.bottom, c.r.bottom) - Math.max(a.r.top, c.r.top); const p = clip(a.b), q = clip(c.b), shown = (r, c) => !c || (r.top < c.bottom - 4 && r.bottom > c.top + 4 && r.left < c.right - 4 && r.right > c.left + 4); if (w > 2 && h > 2 && shown(a.r, p) && shown(c.r, q) && p === q) out.push(`${where}: ${a.k} and ${c.k} overlap`); }));
        for (const e of document.querySelectorAll('#says>*,#hint,#date,.who b')) { const r = e.getBoundingClientRect(); if (r.width && (r.right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline')) out.push(`${where}: “${e.textContent.slice(0, 20)}” does not fit`); }
        if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`${where}: wider than the screen`);
        return out;
      }, [where, !!opts.hasTouch])));
    };
    for (const l of ['zh', 'en', 'fr', 'de', 'pt']) {
      const does = (f, a) => page.evaluate(f, a), tap = (k) => does((k) => document.querySelector(`[data-k="${k}"]`).click(), k);
      await tap(`l-${l}`); await look(`${l} title`);
      await read(page); await look(`${l} rules`); await leave(page);
      await does(START); await look(`${l} map`);
      if (l === 'de') await page.screenshot({ path: `dist/out/patch-${name}-map.png` });
      await does(() => { const g = patch.game.g; g.towns[0].built.push('market', 'post', 'd1b', 'd2a'); g.towns[0].stock[1] = 8; g.towns[0].stock[2] = 7; const h = g.heroes[0]; h.exts = ['blocker', 'admin']; h.keys = ['zoom', 'wipe', 'undo']; h.skills = { melee: 2, armor: 1, trade: 3 }; g.towns[0].guard[0] = { unit: 'banner', up: false, n: 12 }; patch.openTown(); });
      for (const t of ['build', 'recruit', 'troops', 'heroes', 'trade']) { await tap(`tab-${t}`); await look(`${l} ${t}`); }
      await tap('tab-troops'); await tap('g0'); await look(`${l} picked up`);
      if (l === 'de') await page.screenshot({ path: `dist/out/patch-${name}-town.png` });
      await tap('shut'); await does(() => patch.openHero()); await look(`${l} hero`); await tap('shut');
      await does(() => { patch.game.g.ask.push({ k: 'zip', hero: 'badger', n: 1500 }); }); await page.waitForSelector('#ask:not([hidden])'); await look(`${l} zip`); await tap('a1');
      await does(CLASH); await page.waitForFunction(() => patch.ready, null, { timeout: 9000 }); await look(`${l} battle`);
      await does(() => { const b = patch.game.battle, h = b.s.stacks.find((s) => s.kind === 'hero' && s.side === 0); b.s.now = h.id; h.done = false; patch.refresh(); }); await look(`${l} hero’s turn`);
      if (l === 'de') await page.screenshot({ path: `dist/out/patch-${name}-battle.png` });
      await does(() => document.getElementById('pause').click()); await look(`${l} pause`); await does(() => document.getElementById('home').click());
    }
    check(`${name}: everything fits in all five languages`, !wrong.length, [...new Set(wrong)].slice(0, 14).join(' | '));
  }));
}

/** Plays as the computer would, but with `hand` doing everything on the page. */
async function play(page, name, hand, ms) {
  const does = (f, a) => page.evaluate(f, a), ready = () => page.waitForFunction(() => patch.ready || ['ask', 'done', 'sheet'].some((i) => !document.getElementById(i).hidden), null, { timeout: 30000 });
  const errors = [], did = {}, until = Date.now() + ms;
  page.on('pageerror', (e) => errors.push(e.message));
  await does(START);
  await does(() => { globalThis.mind = new patch.Mind(0); patch.rate = 6; });
  let refused = '';
  for (let i = 0; i < 900 && !refused && (Date.now() < until || (!(did.end > 2) && Date.now() < until + ms)); i++) {
    await ready();
    const s = await does(() => ({ ask: !document.getElementById('ask').hidden, sheet: !document.getElementById('sheet').hidden, done: !document.getElementById('done').hidden, fight: !!patch.arena }));
    if (s.done) break;
    if (s.ask) { await hand.press('#ask button[data-first]'); did.ask = (did.ask ?? 0) + 1; await page.waitForTimeout(30); continue; }
    if (s.sheet) { await hand.press('[data-k=shut]'); continue; }
    const was = await does(() => JSON.stringify(patch.game.g));
    let o;
    if (s.fight) {
      // A long one is finished by the page itself, as people do.
      if ((did.blows ?? 0) % 24 === 23) { did.blows++; await hand.press('#auto'); await page.waitForTimeout(60); await hand.press('#flee').catch(() => {}); await page.waitForSelector('#ask:not([hidden])', { timeout: 9000 }); continue; }
      o = await does(() => patch.game.battle.think()); did.blows = (did.blows ?? 0) + 1;
      if (o.do === 'wait' || o.do === 'guard') await hand.press(`[data-k=${o.do}]`);
      else { if (o.do === 'cast') await hand.press(`[data-k=cap-${o.key}]`); const c = await does((o) => (o.do === 'go' || o.to !== undefined ? o.to : o.t !== undefined ? patch.game.battle.get(o.t).at : -1), o); if (c >= 0) await hand.cell(c); }
    } else {
      o = await does(() => mind.next(patch.game));
      const inTown = async (tab, then) => { await hand.press('#b-town'); await hand.press(`[data-k=tab-${tab}]`); await then(); await hand.press('[data-k=shut]'); };
      if (o.do === 'walk') { if (await does((o) => patch.sel !== o.hero, o)) await hand.press(`[data-k=who-${o.hero}]`); await hand.tile(o.to); }
      else if (o.do === 'end') await hand.press('#b-end');
      else if (o.do === 'build') await inTown('build', () => hand.press(`[data-k=build-${o.what}]`));
      else if (o.do === 'buy') await inTown('recruit', async () => hand.press(`[data-k=buy${o.slot}go${o.to === 'guard' && (await does(() => !!patch.game.guest(patch.game.town(0)[0]))) ? 1 : 0}]`));
      else if (o.do === 'move') { if (await does((o) => patch.sel !== o.to.hero && patch.sel !== o.from.hero, o)) await hand.press(`[data-k=who-${o.to.hero ?? o.from.hero}]`); await inTown('troops', async () => { await hand.press(`[data-k=${o.from.hero ? 'h' : 'g'}${o.from.slot}]`); await hand.press(`[data-k=${o.to.hero ? 'h' : 'g'}${o.to.slot}]`); }); }
      else if (o.do === 'hire') await inTown('heroes', () => hand.press(`[data-k=hire-${o.id}]`));
      else { await does((o) => { patch.order(o); patch.refresh(); }, o); }
      did[o.do] = (did[o.do] ?? 0) + 1;
    }
    await page.waitForTimeout(20);
    const now = await does(() => JSON.stringify(patch.game.g));
    if (now === was && o.do !== 'walk') { await page.screenshot({ path: `dist/out/patch-${name}-stuck.png` }); refused = JSON.stringify(o) + (await does(() => ` at ${patch.spot} ${JSON.stringify(patch.arena && patch.plan(patch.spot))} ${patch.game.battle?.s.now} ${JSON.stringify(patch.game.battle?.s.stacks.map((x) => [x.id, x.side, x.kind, x.at, x.n]))}`)); }
  }
  const day = await does(() => patch.game?.g.day);
  check(`${name}: days, town and battles go by hand`, !refused && did.walk > 5 && did.blows > 10 && did.end > 2, refused || `day ${day}, ${JSON.stringify(did)}`);
  // The end, both ways: the last blow before the other town, and the town that falls.
  await does(() => { patch.open(new patch.Game(patch.newGame(500, { hero: 'badger', foe: 'shark' }))); const g = patch.game.g, h = g.heroes[0]; g.heroes.splice(1); g.towns[1].guard[0] = { unit: 'crumb', up: false, n: 3 }; g.players[0].seen.fill(1); h.at = g.towns[1].at + 44; h.army[0].n = 400; patch.view.center(h.at); patch.refresh(); });
  await ready(); await hand.tile(await does(() => patch.game.g.towns[1].at));
  await page.waitForFunction(() => patch.arena, null, { timeout: 5000 });
  await ready(); await hand.press('#auto'); await page.waitForTimeout(60); await hand.press('#flee').catch(() => {});
  await page.waitForSelector('#ask:not([hidden])', { timeout: 9000 }); await page.waitForTimeout(100);
  await page.screenshot({ path: `dist/out/patch-${name}-won.png` });
  await hand.press('#ask button[data-first]');
  await page.waitForSelector('#done:not([hidden]), #ask:not([hidden])', { timeout: 9000 });
  check(`${name}: the other town falls and the game is won`, await does(() => patch.game.g.over === 0 && !document.getElementById('done').hidden));
  check(`${name}: the scoreboard hears of it`, await does(() => { const r = JSON.parse(localStorage.getItem('scores')).rounds; return r.length === 1 && r[0].g === 'patch' && r[0].r === 'won' && r[0].h === 'badger'; }));
  await hand.press('#done button[data-first]');
  check(`${name}: and one is back at the title`, await page.isVisible('#title') && !(await page.isVisible('[data-k=resume]')));
  check(`${name}: nothing went wrong`, !errors.length, errors.slice(0, 2).join(' | '));
}

if (part('touch')) await Promise.all(['upright', 'lying'].map(async (name) => {
  const context = await browser.newContext({ ...phones[name], locale: 'zh-CN' }), page = await context.newPage(), cdp = await context.newCDPSession(page);
  await page.goto(url);
  const finger = (type, ...p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p.map(([x, y], id) => ({ x, y, id })) });
  const drag = async (a, b) => { await finger('touchStart', a); for (let i = 1; i <= 4; i++) await finger('touchMove', [a[0] + ((b[0] - a[0]) * i) / 4, a[1] + ((b[1] - a[1]) * i) / 4]); await finger('touchEnd'); };
  const hand = {
    press: async (sel) => { await page.waitForSelector(sel, { timeout: 5000 }); await page.tap(sel, { timeout: 5000 }); },
    async tile(t) {
      for (let i = 0; i < 12; i++) {
        const { p, room } = await page.evaluate((t) => ({ p: patch.view.spot(t), room: patch.view.room }), t), [l, tp, r, b] = room, low = name === 'lying' ? b - 90 : b, mx = (l + r) / 2, my = (tp + low) / 2;
        if (p.x > l + 20 && p.x < r - 20 && p.y > tp + 20 && p.y < low - 20) break;
        const dx = Math.max(-(r - l) / 2 + 20, Math.min((r - l) / 2 - 20, mx - p.x)), dy = Math.max(-(low - tp) / 2 + 20, Math.min((low - tp) / 2 - 20, my - p.y));
        await drag([mx - dx / 2, my - dy / 2], [mx + dx / 2, my + dy / 2]);
      }
      const at = () => page.evaluate((t) => patch.view.spot(t), t); let p = await at();
      await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(30); if (await page.evaluate(() => patch.view.walk)) return; p = await at(); await page.touchscreen.tap(p.x, p.y);
    },
    async cell(c) { for (let i = 0; i < 2; i++) { const p = await page.evaluate((c) => (patch.arena ? patch.arena.pos(c) : null), c); if (p) await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(20); } },
  };
  await page.evaluate(START);
  const s = await page.evaluate(() => patch.view.s);
  await finger('touchStart', [150, 200], [220, 200]); await finger('touchMove', [120, 200], [260, 200]); await finger('touchEnd');
  check(`${name}: two fingers zoom`, (await page.evaluate(() => patch.view.s)) > s);
  await play(page, name, hand, 35000);
}));

if (part('mouse')) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'en-US' })).newPage();
  await page.goto(url);
  const at = async (f, c) => { const p = await page.evaluate(f, c); if (p) await page.mouse.move(p.x, p.y, { steps: 2 }); return p; };
  await play(page, 'mouse', {
    press: (sel) => page.click(sel, { timeout: 5000 }),
    async tile(t) { await page.evaluate((t) => patch.view.center(t), t); for (let i = 0; i < 2; i++) { const p = await at((t) => (patch.view.walk ? null : patch.view.spot(t)), t); if (p) await page.mouse.click(p.x, p.y); await page.waitForTimeout(20); } },
    async cell(c) { const p = await at((c) => patch.arena.pos(c), c); await page.mouse.click(p.x, p.y); },
  }, 30000);
  // Left in the middle, it is there again.
  await page.evaluate(START); await page.evaluate(() => { patch.order({ do: 'build', what: 'wall' }); }); const was = await page.evaluate(() => JSON.stringify(patch.game.g.towns));
  await page.reload(); await page.click('[data-k=resume]');
  check('mouse: a game is taken up where it was left', (await page.evaluate(() => JSON.stringify(patch.game.g.towns))) === was);
  // So is a battle, and one that is lost.
  await page.evaluate(CLASH); await page.waitForFunction(() => patch.ready, null, { timeout: 9000 }); await page.click('[data-k=guard]'); await page.waitForTimeout(50);
  const fight = () => page.evaluate(() => JSON.stringify(patch.game.g.fight.state.stacks.map((t) => [t.id, t.at, t.n]))), left = await fight();
  await page.reload(); await page.click('[data-k=resume]'); await page.waitForFunction(() => patch.arena, null, { timeout: 5000 });
  check('mouse: and so is a battle', (await fight()) === left);
  await page.evaluate(() => { patch.open(new patch.Game(patch.newGame(500, { hero: 'badger', foe: 'shark' }))); const g = patch.game.g, h = g.heroes[0], s = g.heroes[1]; patch.rate = 6; g.towns[0].side = 1; h.army = patch.empty(); h.army[0] = { unit: 'popup', up: false, n: 1 }; h.at += 4; s.at = h.at + 1; s.army[0].n = 200; patch.view.center(h.at); patch.refresh(); });
  await page.waitForFunction(() => patch.ready); await page.evaluate(() => { patch.order({ do: 'walk', hero: 'badger', to: patch.game.g.heroes[1].at }); });
  await page.waitForFunction(() => patch.arena, null, { timeout: 5000 }); await page.click('#auto'); await page.waitForSelector('#ask:not([hidden])', { timeout: 20000 }); await page.click('#ask button');
  await page.waitForSelector('#done:not([hidden])', { timeout: 9000 });
  await page.waitForTimeout(150); await page.screenshot({ path: 'dist/out/patch-mouse-lost.png' });
  check('mouse: without a town and heroes the game is lost', await page.evaluate(() => patch.game.g.over === 1));
  await page.close();
}

/** With the cross or the arrows: along until it is there. */
const along = (page, step, now, size) => async (to) => { let was = -1, turn = false; for (let i = 0; i < 90; i++) { const c = await page.evaluate(now); if (c === to) return true; turn = c === was && !turn; was = c; const dx = (to % size) - (c % size), dy = Math.floor(to / size) - Math.floor(c / size); await step((!dy || (turn && !!dx)) ? (dx > 0 ? 'Right' : 'Left') : dy > 0 ? 'Down' : 'Up'); } return false; };
/** Moves the focus through a panel to the wanted button, as eyes and thumbs would. */
const focusTo = async (page, sel, step) => {
  for (let i = 0; i < 70; i++) {
    const way = await page.evaluate((sel) => { const b = document.querySelector(sel), a = document.activeElement; if (!b) return 'none'; if (a === b) return ''; const p = a && a !== document.body ? a.getBoundingClientRect() : null, q = b.getBoundingClientRect(); if (!p) return 'Down'; const dx = q.left + q.width / 2 - p.left - p.width / 2, dy = q.top + q.height / 2 - p.top - p.height / 2; const tries = (globalThis.tries = (globalThis.last === a ? (globalThis.tries ?? 0) + 1 : 0)); globalThis.last = a; const vert = Math.abs(dy) > 14; return (tries % 2 ? !vert : vert) ? (dy > 0 ? 'Down' : 'Up') : dx > 0 ? 'Right' : 'Left'; }, sel);
    if (!way) return true; if (way === 'none') return false;
    await step(way);
  }
  return false;
};

if (part('keys')) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'de-DE' })).newPage();
  await page.goto(url);
  const step = (d) => page.keyboard.press(`Arrow${d}`), key = (k) => page.keyboard.press(k), map = along(page, step, () => patch.cursor, 44), field = along(page, step, () => patch.spot, 13);
  await key('Enter'); await page.waitForTimeout(100);
  check('keys: Enter starts', await page.evaluate(() => !!patch.game));
  const quick = { '#b-town': 't', '#b-end': 'e', '#auto': 'q', '#flee': 'x', '[data-k=shut]': 'Escape', '[data-k=wait]': 'w', '[data-k=guard]': 'g' };
  await play(page, 'keys', {
    async press(sel) {
      if (quick[sel]) return key(quick[sel]);
      const who = /who-(\w+)/.exec(sel), cap = /cap-/.test(sel);
      if (who) { for (let i = 0; i < 4 && (await page.evaluate(() => patch.sel)) !== who[1]; i++) await key('Tab'); return; }
      if (cap) return key(String((await page.evaluate((sel) => [...document.querySelectorAll('#caps button')].indexOf(document.querySelector(sel)), sel)) + 1));
      const tab = /tab-(\w+)/.exec(sel); if (tab) return key(String(['build', 'recruit', 'troops', 'heroes', 'trade'].indexOf(tab[1]) + 1));
      if (!(await focusTo(page, sel, step))) console.log('  keys cannot reach', sel);
      await key('Enter');
    },
    async tile(t) { await map(t); await key('Enter'); },
    async cell(c) { await field(c); await key('Enter'); },
  }, 40000);
  await page.evaluate(START); await key('p'); check('keys: P pauses', await page.isVisible('#paused')); await key('Escape'); check('keys: Escape goes on', !(await page.isVisible('#paused')));
  await key('f'); check('keys: F finds something', await page.evaluate(() => patch.game.nodeAt(patch.cursor) !== undefined));
  await page.close();
}

if (part('pad')) {
  const { plug } = await import('../../test/gamepad.mjs');
  await Promise.all(['xbox', 'switch'].map(async (kind) => {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: 'fr-FR' })).newPage(), pad = await plug(page, kind), yes = kind === 'switch' ? 'east' : 'south', no = kind === 'switch' ? 'south' : 'east';
    await page.goto(url); await page.waitForTimeout(200);
    const step = (d) => pad.press(d.toLowerCase()), map = along(page, step, () => patch.cursor, 44), field = along(page, step, () => patch.spot, 13);
    await pad.press('menu'); await page.waitForTimeout(100);
    check(`${kind}: a button starts the game`, await page.evaluate(() => !!patch.game));
    check(`${kind}: the hints name its buttons`, /ZR|RT/.test(await page.textContent('#hint')), (await page.textContent('#hint')).slice(0, 60));
    const quick = { '#b-town': 'l2', '#b-end': 'north', '#auto': 'view', '#flee': 'r3', '[data-k=shut]': no, '[data-k=wait]': 'north', '[data-k=guard]': 'west' };
    if (kind === 'xbox') await play(page, kind, {
      async press(sel) {
        if (quick[sel]) return pad.press(quick[sel]);
        const who = /who-(\w+)/.exec(sel), tab = /tab-(\w+)/.exec(sel);
        if (who) { for (let i = 0; i < 4 && (await page.evaluate(() => patch.sel)) !== who[1]; i++) await pad.press('r1'); return; }
        if (tab) { for (let i = 0; i < 6 && !(await page.evaluate((s) => document.querySelector(s).classList.contains('on'), sel)); i++) await pad.press('r1'); return; }
        if (/cap-/.test(sel)) await pad.press('l2');
        if (!(await focusTo(page, sel, step))) console.log('  pad cannot reach', sel);
        await pad.press(yes);
      },
      async tile(t) { await map(t); await pad.press(yes); },
      async cell(c) { await field(c); await pad.press(yes); },
    }, 45000);
    await page.evaluate(START); await pad.press('menu'); check(`${kind}: the menu button pauses`, await page.isVisible('#paused')); await pad.press('menu'); await pad.frames(2); check(`${kind}: and goes on`, !(await page.isVisible('#paused')));
    await page.evaluate(START); await pad.frames(3); await pad.press('right'); await pad.unplug(); check(`${kind}: it pauses when the gamepad is gone`, await page.isVisible('#paused'));
    await page.close();
  }));
}
await browser?.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
