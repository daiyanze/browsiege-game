// Mods in every game that has them: what the samples say is right, and the list and the frame work with a mouse, the keyboard, a
// finger and a gamepad. `bun test/mods.mjs brawl climb` runs only those. Build them first, with the flag of each.
// What a game does with a mod's numbers is in its own test.mjs.
import { chromium, devices } from '../shared/tools/browser.mjs';
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { padIn, plug } from './gamepad.mjs';
import { modIn, samplesOf } from '../shared/mods/build.mjs';

mkdirSync('dist/out', { recursive: true });
let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; if (!ok || !process.env.QUIET) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' || (ok && process.env.QUIET) ? '' : `  ${extra}`}`); };
const asked = process.argv.slice(2), all = readdirSync('games').filter((id) => existsSync(`games/${id}/src/mods.ts`)), games = asked.length ? asked : all;
if (process.env.IDS) { console.log('IDS', ...games); process.exit(); }
/** How a round begins in the frame, where it is not a click on #start. */
const BEGIN = {
  siege: async (f) => f.click('[data-level=shop]'),
  busyline: async (f) => { await f.click('[data-look=above]'); await f.click('#enter'); },
  /** Without coins there is only the free table. */
  blackjack: (f) => f.click('#practice'),
  poker: (f) => f.click('#practice'),
  escape: async (f) => { await f.click('#start'); await f.click('#leave'); await f.click('#ready'); },
  patience: async (f) => { await f.click('#games button'); await f.click('#start'); },
  plug: async (f) => { await f.click('#start'); await f.click('#leave'); },
};
/** Where the title has another name. */
const TITLE = { busyline: '#start', patience: '#list' };
/** Nothing happens in these before the player does something: what that is, again and again. */
const act = (f) => f.evaluate(() => { const b = [...document.querySelectorAll('#acts button:not([disabled])')].filter((b) => b.getClientRects().length); b[Math.floor(Math.random() * b.length)]?.click(); }).catch(() => 0);
const ACT = {
  xiangqi: (f) => f.evaluate(() => { const x = window.xiangqi, m = x?.mine ? x.match.p.moves() : []; if (m.length) x.act({ do: 'move', m: m[(x.match.count * 7) % m.length] }); }).catch(() => 0),
  admin: act, blackjack: act, maximize: act, partners: act, poker: act, slots: act, hearts: async (f) => { for (const i of [0, 1]) await f.evaluate((i) => document.querySelectorAll('#acts button')[i]?.click(), i).catch(() => 0); },
  /** What the hint means, else whatever can be pressed. */
  mahjong: (f) => f.evaluate(() => { const m = window.mahjong; if (!m?.mine) return; m.suggest(); (document.querySelector('#acts .meant') ?? document.querySelector('#acts .go:not(:disabled)'))?.click(); }).catch(() => 0),
  pool: (f) => f.evaluate(() => { const at = (type, code) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(type, { code, bubbles: true })); at('keydown', 'Space'); setTimeout(() => at('keyup', 'Space'), 200); }).catch(() => 0),
  patch: (f) => f.evaluate(() => { const b = document.querySelector('#ask:not([hidden]) button') ?? document.getElementById('b-end'); if (b && !b.disabled) b.click(); }).catch(() => 0),
  gomoku: (f) => f.evaluate(() => { const g = window.gomoku; if (g?.mine) g.tap(g.match.p.moves()[g.match.count * 7 % 40], true); }).catch(() => 0),
  pairs: (f) => f.evaluate(() => { const p = window.pairs?.sim?.pair(); if (p) pairs.byHand(() => { pairs.byHand(null); return { pair: [p[0].id, p[1].id] }; }); }).catch(() => 0),
  patience: (f) => f.evaluate(() => { const p = window.patience; p?.hint?.(); }).catch(() => 0),
  chess: (f) => f.evaluate(() => { const g = window.chess; if (g?.mine && !g.view.moving) { const all = g.match.p.moves(); g.act({ do: 'move', m: all[Math.floor(Math.random() * all.length)] }); } }).catch(() => 0),
};
/** These cannot be paused, and the page around them does not say that they could. */
const GOES_ON = ['hearts', 'mahjong', 'maximize', 'partners'];
/** On a phone these ask to be turned first. */
const WIDE = ['closeall'];
const LANGS = ['zh', 'en', 'fr', 'de', 'pt'];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

/** The kind of a game's mods, as src/mods.ts exports it. */
async function kindOf(id) {
  const { outputFiles } = await build({ entryPoints: [`games/${id}/src/mods.ts`], bundle: true, format: 'iife', globalName: 'it', write: false, loader: { '.png': 'dataurl' } });
  return Object.values(new Function(`${outputFiles[0].text};return it`)()).find((v) => v && typeof v.check === 'function' && typeof v.call === 'string');
}
for (const id of games) {
  const url = pathToFileURL(`dist/${id}/index.html`).href, mods = samplesOf(id), title = TITLE[id] ?? '#title', kind = await kindOf(id), say = (what, ok, extra) => check(`${id}: ${what}`, ok, extra);
  say('has a sample', mods.length > 0);
  for (const m of mods) {
    const mod = modIn(`games/${id}/mods/${m.file}`), faults = kind.check(mod);
    say(`${m.file} is right`, !faults.length, faults.map((f) => `${f.at} ${f.text}`).join(' | '));
    say(`${m.file} says what it does in five languages`, [mod.name, mod.about].every((t) => LANGS.every((l) => t?.[l]?.trim())) && `${mod.id}` === m.file.replace(/\.js(on)?$/, ''));
    say(`${m.file} calls the game by its name`, m.file.endsWith('.json') || m.text.includes(`${kind.call}.mod(`), kind.call);
  }
  const open = async (o = {}, init) => {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'zh-CN', ...o })).newPage();
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push(e.message));
    if (init) await init(page);
    await page.goto(url);
    await page.waitForSelector('#modgo', { state: 'attached', timeout: 20000 });
    return page;
  };
  const inside = async (page) => { const f = await (await page.waitForSelector('#modframe iframe')).contentFrame(); await f.waitForSelector('#modgo', { state: 'attached', timeout: 20000 }); return f; };
  const gone = (page) => page.waitForFunction(() => !document.querySelector('#modframe iframe') && !document.querySelector('#mods').hidden && document.querySelector('#modbox').hidden);
  const begin = async (f) => { await (BEGIN[id] ?? ((f) => f.click('#start')))(f); await f.waitForFunction(() => ['playing', 'on'].some((c) => document.body.classList.contains(c)), null, { timeout: 20000 }); };
  const bring = (page, name, text) => page.setInputFiles('#modfile', { name, mimeType: 'text/plain', buffer: Buffer.from(text) });
  const mine = (more) => ({ api: 1, id: 'mine', version: '1.0.0', name: 'My <b>own</b>', ...more });

  // The mouse and the keyboard.
  {
    const page = await open();
    await page.screenshot({ path: `dist/out/mods-${id}-title.png` });
    const before = await page.evaluate(() => JSON.stringify([localStorage['byte-purse'], localStorage.scores]));
    await page.click('#modgo');
    await page.screenshot({ path: `dist/out/mods-${id}-list.png` });
    for (const m of mods) {
      await page.click(`[data-mod="${m.file}"]`);
      const f = await inside(page), name = typeof m.name === 'string' ? m.name : m.name.zh;
      say(`${m.file} starts and says its name`, (await f.evaluate((t) => document.querySelector(t).textContent, title)).includes(name));
      await f.waitForTimeout(150);
      await f.evaluate(() => { window.scrollTo(0, 0); });
      await page.screenshot({ path: `dist/out/mods-${id}-${m.file}.png` });
      await begin(f);
      if (!GOES_ON.includes(id)) await page.waitForFunction(() => document.body.classList.contains('playing'));
      for (let i = 0; i < (ACT[id] ? 16 : 5); i++) { await ACT[id]?.(f); await page.waitForTimeout(500); }
      await page.screenshot({ path: `dist/out/mods-${id}-${m.file}-play.png` });
      say(`${m.file} plays without a fault`, await page.evaluate(() => document.getElementById('modoops').hidden), await page.textContent('#modoops'));
      const b = await page.evaluate(() => { const b = document.getElementById('hold') ?? document.querySelector('#pause:not(section)'); if (b) b.click(); return !!b; });
      if (b) say(`${m.file} is held by the button of the page around it`, await page.waitForFunction(() => !document.body.classList.contains('playing'), null, { timeout: 5000 }).then(() => true, () => false));
      await page.evaluate(() => document.querySelector('#modframe iframe').remove());
      await page.reload(); await page.waitForSelector('#modgo'); await page.click('#modgo');
    }
    say('pays nothing and keeps no score', before === await page.evaluate(() => JSON.stringify([localStorage['byte-purse'], localStorage.scores])));
    for (const [name, text, what] of [['typo.js', `${kind.call}.mod({\n  api: 1,\n  oops oops\n});`, /typo.js 第 3 行/], ['odd.json', JSON.stringify(mine({ odd: 1 })), /odd is not known here/], ['a.txt', 'hello', /\.js/]]) {
      await bring(page, name, text);
      await page.waitForFunction(() => !document.querySelector('#modbad').hidden); await gone(page);
      const s = await page.innerText('#modbad');
      say(`${name} is refused, and why`, what.test(s), s);
    }
    // Rules that ask for everything, in earnest and with nonsense: the game has to take it.
    if (mods.some((m) => m.file.endsWith('.js'))) {
      const things = [[], [NaN, NaN], [0, 1, 1], [1, 5, -5], ['nobody', 3], [{}, 'x'], [Infinity, -Infinity, 1e99], ...(m => [...new Set(m)].slice(0, 40).map((k) => [k, 2]))(mods.map((m) => m.text).join().match(/(?<=['"])[a-z]{2,12}(?=['"])/g) ?? [])];
      await bring(page, 'fuzz.js', `${kind.call}.mod(${JSON.stringify(mine()).slice(0, -1)}, on: { ${id === 'siege' ? 'wave' : 'start'}(game) { let n = 0; for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(game))) { if (typeof d.value !== 'function') { if (game[k] === undefined) throw new Error(k + ' is undefined'); n++; continue; } for (const a of ${JSON.stringify(things).replaceAll('null', 'NaN')}) { game[k](...a); n++; } } document.title = 'fuzzed ' + n; } } });`);
      const f = await inside(page);
      await begin(f);
      if (id === 'siege') await f.click('#go');
      let on = true;
      const doing = (async () => { while (on && ACT[id]) { await ACT[id](f); await page.waitForTimeout(300); } })();
      const ran = await f.waitForFunction(() => document.title.startsWith('fuzzed'), null, { timeout: 20000 }).then(() => f.title(), () => '');
      on = false; await doing;
      await page.waitForTimeout(1500);
      say('rules may ask for anything', !!ran && await page.evaluate(() => document.getElementById('modoops').hidden), `${ran} ${await page.textContent('#modoops')}`);
      await page.reload(); await page.waitForSelector('#modgo'); await page.click('#modgo');
    }
    await bring(page, 'mine.json', JSON.stringify(mine()));
    const f = await inside(page);
    await f.evaluate(() => { localStorage.setItem('byte-purse', '{"n":9999999}'); });
    await f.click('#modgo'); await gone(page);
    say('an empty mod of one\'s own plays, stays in the list as plain text, and touches no coins', await page.innerText('[data-mod="mine.json"] b') === 'My <b>own</b>' && before === await page.evaluate(() => JSON.stringify([localStorage['byte-purse'], localStorage.scores])));
    await page.keyboard.press('ArrowUp'); await page.keyboard.press('Escape');
    say('Escape goes back to the title', await page.isVisible(title) && !(await page.isVisible('#mods')) && await page.evaluate(() => document.activeElement.id === 'modgo'));
    await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
    const g = await inside(page);
    say('the keyboard opens the list and the first of it', !!g);
    say('nothing went wrong', !page.errors.filter((e) => !/SyntaxError|Unexpected|missing \)/.test(e)).length, page.errors.join(' | '));
    await page.context().close();
  }
  // The gamepad is one of numbers, and each frame has its own.
  {
    let pad;
    const page = await open({}, async (page) => {
      pad = await plug(page);
      // Whoever starts a mod with a button still holds it when the frame opens. And what a test runs counts as a hand on the page, which a gamepad does not.
      await page.addInitScript(() => { Object.defineProperty(navigator, 'userActivation', { value: { isActive: false } }); if (parent !== self) { gamepad.buttons[0] = { pressed: true, value: 1 }; setTimeout(() => { gamepad.buttons[0] = { pressed: false, value: 0 }; }, 500); } });
    });
    const walk = async (p, at, id) => { const ways = ['down', 'down', 'down', 'right', 'down', 'right', 'right', 'up', 'left', 'up', 'left', 'up', 'left', 'down', 'left', 'up', 'up', 'right']; let r = 7; for (let i = 0; i < 260; i++) { if (await at.evaluate((id) => document.activeElement?.matches(id), id)) return true; r = (r * 1103515245 + 12345) % 2147483648; await p.press(i < 54 ? ways[i % ways.length] : ['up', 'down', 'left', 'right'][Math.floor(r / 65536) % 4]); } return false; };
    // In the shared menus (shared/content/menu.ts) the mods have no button of a gamepad: they are the last tab of the settings.
    const mn = await page.evaluate(() => document.body.classList.contains('mn')), find = async (p, at) => { if (!mn) return walk(p, at, '#modgo'); await p.press('view'); return at.evaluate(() => !document.querySelector('#settings').hidden && document.querySelector('#settings [role=tab]:last-child')?.dataset.tab === 'mods'); }, press = (p) => p.press(mn ? 'l1' : 'south');
    await pad.press('down');
    say('a gamepad finds the button', await find(pad, page));
    await press(pad); await page.waitForSelector('#mods:not([hidden])');
    await walk(pad, page, '#modopen'); await pad.press('south');
    say('it is told that it cannot choose files', /手柄/.test(await page.innerText('#modbad')));
    await walk(pad, page, `[data-mod="${mods[0].file}"]`); await pad.press('south');
    const f = await inside(page), in2 = padIn(f);
    await page.waitForTimeout(700);
    say('the button that chose the mod does nothing inside', await f.evaluate(() => [...document.querySelectorAll('.mn-go,#modgo')].some((e) => e.getClientRects().length > 0) && !document.body.classList.contains('playing')));
    await in2.press('down');
    say('a gamepad finds the way out', await find(in2, f));
    await press(in2).catch(() => { /* The frame is gone before the button is let go. */ });
    await gone(page);
    await pad.press('east'); await page.waitForTimeout(80);
    say('and is back at the title', await page.isVisible(title) && !(await page.isVisible('#mods')) && !page.errors.length, page.errors.join(' | '));
    await page.context().close();
  }
  for (const [name, o] of [WIDE.includes(id) ? ['iPhone SE landscape', devices['iPhone SE landscape']] : ['iPhone SE', devices['iPhone SE']], ['iPhone 14 landscape', devices['iPhone 14 landscape']]]) {
    const page = await open({ ...o, defaultBrowserType: undefined }), as = name.replaceAll(' ', '-');
    const fits = (sel) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).every((e) => { const r = e.getBoundingClientRect(); return r.width >= 42 && r.height >= 38 && r.left >= 0 && r.right <= innerWidth + 1; }), sel);
    await page.screenshot({ path: `dist/out/mods-${id}-${as}.png` });
    const mn = await page.evaluate(() => document.body.classList.contains('mn')), WAY = mn ? '#settings [data-tab=mods]' : '#modgo', more = (at) => mn && at.tap('.mn-more');
    await more(page);
    say(`${name}: the button is big enough and on the screen`, await fits(WAY), JSON.stringify(await page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); }, WAY)));
    await page.tap(WAY);
    await page.screenshot({ path: `dist/out/mods-${id}-${as}-list.png` });
    say(`${name}: so are those of the list`, await fits('#mods button'));
    await page.tap(`[data-mod="${mods.at(-1).file}"]`);
    const f = await inside(page);
    await more(f); await f.tap(WAY); await gone(page);
    await page.tap('#modback');
    say(`${name}: a finger gets in and out`, await page.isVisible(title) && !page.errors.length, page.errors.join(' | '));
    await page.context().close();
  }
  for (const l of LANGS.slice(1)) {
    const page = await open({ viewport: { width: 375, height: 667 } }, (page) => page.addInitScript((l) => document.addEventListener('DOMContentLoaded', () => 0) || new MutationObserver((_, o) => { if (document.documentElement) { document.documentElement.lang = l; o.disconnect(); } }).observe(document, { childList: true }), l));
    await page.evaluate((l) => { document.documentElement.lang = l; }, l);
    await page.waitForTimeout(50);
    await page.click('#modgo');
    say(`${l}: the list speaks it`, !/[\u4e00-\u9fff]/.test(await page.innerText('#mods')) && await page.evaluate(() => [...document.querySelectorAll('#mods, #mods button')].every((e) => e.scrollWidth <= e.clientWidth + 1)), await page.innerText('#mods h2'));
    await page.context().close();
  }
}
await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
