// The menus that are the same in every game (shared/content/menu.ts), in the games that have them: each option with keys and with a
// gamepad, a key of its own for what is used often, what fits on which screen, and the letters of the headings.
// Needs the builds: `bun build.mjs --climb --unpack --admin`. `bun test/menus.mjs climb` tries one game.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { plug } from './gamepad.mjs';

const PAGES = { climb: ['hero', 'race'], unpack: ['hero', 'map', 'match', 'view'], hearts: ['hero', 'match'], partners: ['hero', 'match'], maximize: ['hero', 'match'], mahjong: ['hero', 'match'], poker: ['hero', 'match'], blackjack: ['hero', 'match'], slots: ['hero', 'match'], patience: ['kind', 'match'], patch: ['hero'], pinball: ['table'], bubbles: ['hero', 'skill', 'match'], cache: ['hero', 'mode'], slide: ['hero'], pairs: ['level'], chess: ['hero', 'match'], gomoku: ['hero', 'match'], xiangqi: ['hero', 'match'], admin: ['hero'], brawl: ['hero'], run: ['hero'], history: ['mode'], closeall: ['hero'], combo: ['hero'], fighter: ['team'], escape: ['hero', 'map'], blockade: ['ship', 'match', 'flag', 'coat'], plug: ['hero'], busyline: ['hero', 'match', 'view'], football: ['match'], hoops: ['hero', 'skill', 'match', 'cup', 'drill'], pool: ['kind', 'hero'], siege: ['road', 'team'], legion: ['squad', 'match'] };
const SIZES = [[1280, 720], [960, 600], [390, 740], [375, 553], [844, 390], [667, 325], [568, 320]], LANGS = ['zh-CN', 'en', 'fr', 'de', 'pt-BR'];
const only = process.argv[2], LETTERS = new Set(readFileSync('shared/assets/fonts/menu.txt', 'utf8'));
let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });

/** What the page shows: the screen in front, where one is, and what is chosen. The panel of Busy Line before one comes in belongs to the round. */
const now = (page) => page.evaluate(() => {
  const seen = (e) => e.checkVisibility({ visibilityProperty: true }), sheet = [...document.querySelectorAll('.mn-sheet')].find(seen), panel = sheet ?? [...document.querySelectorAll('.mn-panel:not(#deploy)')].reverse().find(seen);
  const at = document.activeElement, id = (e) => (e.dataset.stop ??= String(globalThis.stops = (globalThis.stops ?? 0) + 1));
  return {
    front: !panel ? 'play' : sheet ? `sheet ${panel.querySelector('[role=tab][aria-selected=true]')?.dataset.tab}` : panel.querySelector('.mn-deck') ? 'title' : panel.querySelector('[data-do-hot=back]') ? 'paused' : 'done',
    page: panel?.querySelector('[role=tab][aria-selected=true]')?.dataset.tab, at: panel?.contains(at) ? id(at) : null,
    picked: panel ? [...panel.querySelectorAll('[aria-pressed=true],input,output')].filter(seen).map((e) => e.value || e.textContent || e.getAttribute('aria-label')).join() : '',
    armed: !!document.querySelector('[data-mn-armed]'),
  };
});
/** What on the screen that is open nobody comes to with the arrows or the cross, from where one is at first. */
async function reached(page, press) {
  if (!(await now(page)).at) await press('down');
  const first = (await now(page)).at, seen = new Set([first]), todo = [first];
  while (todo.length) {
    const from = todo.shift();
    for (const way of ['down', 'right', 'up', 'left']) {
      const line = await page.evaluate((id) => { const e = document.querySelector(`[data-stop="${id}"]`); e?.focus(); return !!e?.hasAttribute('data-line'); }, from);
      if (line && (way === 'left' || way === 'right')) continue;
      await press(way);
      const { at } = await now(page);
      if (at && !seen.has(at)) { seen.add(at); todo.push(at); }
    }
  }
  return page.evaluate((seen) => [...document.querySelectorAll('.mn-sheet,.mn-panel')].filter((p) => p.checkVisibility()).slice(-1).flatMap((p) => [...p.querySelectorAll('button,a,[data-line]')]
    .filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.disabled && !e.closest('.mn-tabs') && !(e.closest('[data-line]') && !e.hasAttribute('data-line')) && !e.matches('.mn-next') && !seen.includes(e.dataset.stop)).map((e) => (e.textContent || e.ariaLabel).trim().slice(0, 20))), [...seen]);
}

async function play(id) {
  const file = `dist/${id}/menus-test.html`, url = pathToFileURL(file).href, wrong = [];
  writeFileSync(file, readFileSync(`dist/${id}/index.html`, 'utf8').replace('<html lang="zh-CN"', '<html lang="zh-CN" data-hall="about:blank"'));
  const open = async (options, pad, where = url) => {
    const page = await (await browser.newContext(options)).newPage();
    page.on('pageerror', (e) => wrong.push(e.message));
    await page.addInitScript(() => { Element.prototype.requestFullscreen = undefined; }); // a full screen cannot be given another size
    const p = pad ? await plug(page, 'xbox') : null;
    await page.goto(where);
    // What lies behind a title in depth takes this machine most of its time, and is not looked at here.
    await page.evaluate(() => { if (globalThis.blockade) blockade.view.draw = () => {}; });
    await page.waitForFunction(() => document.querySelector('#title .mn-deck')?.checkVisibility());
    return [page, p];
  };
  // A mouse right after a finger or a gamepad: the names of the keys must not push the button away from under it.
  for (const [kind, what] of [['touch', '.mn-more'], ['touch', '[data-line] button'], ['pad', '[data-opens=guide]']]) {
    if (what[0] === '[' && id === 'siege' && kind === 'touch') continue; // no lines of options there
    const [page, pad] = await open({ viewport: { width: 1000, height: 640 }, hasTouch: kind === 'touch' }, kind === 'pad');
    if (pad) await pad.press('down'); else await page.touchscreen.tap(500, 110);
    await page.waitForTimeout(80);
    await page.evaluate((s) => { const p = document.querySelector(`#title [data-page] ${s}`)?.closest('[hidden][data-page]'); if (p) document.querySelector(`#title [data-tab=${p.dataset.page}]`).click(); }, what);
    const [x, y] = await page.evaluate((s) => { const e = [...document.querySelectorAll(`#title ${s}`)].find((b) => b.checkVisibility()), r = e.getBoundingClientRect(); e.addEventListener('click', () => { window.hit = true; }, true); return [r.left + 5, r.top + r.height / 2]; }, what);
    await page.mouse.move(x, y); await page.mouse.down(); await page.waitForTimeout(40); await page.mouse.up();
    const hit = await page.evaluate(() => !!window.hit);
    await page.mouse.move(500, 3); await page.waitForTimeout(40);
    check(`${id}, mouse after ${kind}: ${what} is hit, and the keys are named afterwards`, hit && await page.evaluate(() => document.body.dataset.hands === 'keys'), String(hit));
    await page.context().close();
  }
  for (const kind of ['keys', 'pad']) {
    const [page, pad] = await open({ viewport: { width: 1000, height: 640 } }, kind === 'pad'), KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
    const press = async (b) => { if (pad) await pad.press(b); else { await page.keyboard.press(KEYS[b] ?? b); } }, hit = async (key, button) => { await press(pad ? button : key); await page.waitForTimeout(pad ? 0 : 30); };
    const is = async (what, want) => { const s = await now(page); check(`${id}, ${kind}: ${what}`, Object.entries(want).every(([k, v]) => s[k] === v), JSON.stringify(s)); return s; };
    if (pad) await pad.press('down');
    for (const at of PAGES[id]) {
      const left = await reached(page, press);
      check(`${id}, ${kind}: everything on "${at}" can be reached`, !left.length, left.join(', '));
      const lines = await page.locator('[data-page]:not([hidden]) [data-line]').count();
      for (let n = 1; n <= lines; n++) { if (await page.evaluate((n) => { const l = [...document.querySelectorAll('[data-page]:not([hidden]) [data-line]')][n - 1]; l.focus(); return !l.checkVisibility() || !l.querySelector('input,[data-by]') && l.querySelectorAll('button:enabled').length < 2; }, n)) continue; const was = (await now(page)).picked; await hit(`${n}`, ['west', 'l2', 'r2'][n - 1]); check(`${id}, ${kind}: line ${n} of "${at}" has a key`, (await now(page)).picked !== was); }
      if (at !== PAGES[id].at(-1)) { await hit('e', 'r1'); await is(`the next page after "${at}"`, { front: 'title', page: PAGES[id][PAGES[id].indexOf(at) + 1] }); }
    }
    if (PAGES[id].length > 1) { await hit('e', 'r1'); await is('and after the last the first', { page: PAGES[id][0] }); await hit('q', 'l1'); await is('and back', { page: PAGES[id].at(-1) }); await hit('e', 'r1'); }
    // The yes button goes on from page to page.
    for (const at of PAGES[id].slice(1)) { await page.evaluate(() => document.querySelector('[data-page]:not([hidden]) :is([data-follow] [aria-pressed=true],[data-line])').focus()); await hit('Enter', 'south'); await is(`yes leads to "${at}"`, { front: 'title', page: at }); }
    const marks = await page.evaluate(() => [...document.querySelectorAll('#title [data-mn-hint]')].filter((e) => e.checkVisibility()).map((e) => e.dataset.mnHint));
    check(`${id}, ${kind}: each key is named once`, marks.length > 1 && new Set(marks).size === marks.length, marks.join(' '));
    const loud = await page.evaluate(() => [...document.querySelectorAll('[data-mn-hint]')].filter((e) => e.matches('[data-line],.mn-util,.mn-list *')).map((e) => e.textContent.trim().slice(0, 20)));
    check(`${id}, ${kind}: no key stands on what the arrows lead to`, !loud.length, loud.join(', '));
    // Settings, rules, controls.
    await hit('u', 'view'); await is('settings', { front: 'sheet settings' });
    { const left = await reached(page, press); check(`${id}, ${kind}: all settings can be reached`, !left.length, left.join(', ')); }
    if (await page.evaluate(() => { const b = document.querySelector('#settings [data-set=muted]'); b?.closest('[data-line]').focus(); return !!b; })) {
      const muted = () => page.evaluate(() => document.querySelector('#settings [data-set=muted]').getAttribute('aria-pressed') ?? document.querySelector('#settings [data-set=muted]').getAttribute('aria-checked')), was = await muted();
      await hit('Enter', 'south'); const on = await muted(); await hit('Enter', 'south');
      check(`${id}, ${kind}: yes changes a line of the settings`, on !== was && await muted() === was, `${was} ${on}`);
    }
    await hit('e', 'r1'); await is('then the rules', { front: 'sheet rules' });
    await hit('e', 'r1'); await is('then the controls', { front: 'sheet guide' });
    const listed = await page.evaluate(() => [...document.querySelectorAll('[data-guide-row]')].map((e) => e.textContent).filter((s) => s.includes('菜单：')));
    check(`${id}, ${kind}: but the page of the controls lists them`, listed.length > 4 && (pad ? listed.some((s) => s.includes('设置')) : ['F', 'U', 'I', 'R', 'T'].every((k) => listed.some((s) => s.startsWith(k)))), listed.join(' | '));
    await hit('Escape', 'east'); await is('and back to the title', { front: 'title' });
    if (!pad) { await press('i'); await is('the rules have a key', { front: 'sheet rules' }); await press('Escape'); await press('o'); await is('the controls too', { front: 'sheet guide' }); await press('Escape'); }
    else { await press('north'); await is('the controls have a button', { front: 'sheet guide' }); await press('east'); }
    // A round. Where two at one computer were chosen nobody is picked yet.
    await page.evaluate(() => { if (document.querySelector('#start').disabled) document.querySelector('#title [data-page]:not([hidden]) [data-line] button').click(); });
    await hit('f', 'menu'); await page.waitForTimeout(700); await is('one key begins', { front: 'play' });
    await hit('Escape', 'menu'); await is('and pauses', { front: 'paused' });
    { const left = await reached(page, press); check(`${id}, ${kind}: everything on the pause can be reached`, !left.length, left.join(', ')); }
    if (await page.evaluate(() => { const e = document.querySelector('.mn-over:not([hidden]) .mn-side'); return !!e?.checkVisibility() && e.scrollHeight > e.clientHeight + 9; })) {
      if (pad) { await pad.stick(0, 1, true, 15); await pad.stick(0, 0, true); } else await press('PageDown');
      check(`${id}, ${kind}: what there is to read beside it scrolls`, await page.evaluate(() => document.querySelector('.mn-over:not([hidden]) .mn-side').scrollTop > 4));
    }
    await hit('r', 'west'); await is('once asks', { front: 'paused', armed: true });
    await hit('r', 'west'); await page.waitForTimeout(400); await is('twice begins anew', { front: 'play' });
    await hit('Escape', 'menu'); await hit('u', 'view'); await is('settings from the pause', { front: 'sheet settings' });
    await hit('Escape', 'east'); await is('and back to the pause', { front: 'paused' }); await hit('Escape', 'east'); await is('and on', { front: 'play' });
    await hit('Escape', 'menu'); await hit('t', 'l2'); await is('another round', { front: 'title' });
    if (pad) await pad.hold('east').catch(() => {}); else await press('Escape');
    await page.waitForURL('about:blank', { timeout: 3000 }).then(() => check(`${id}, ${kind}: and back to the list of games`, true), () => check(`${id}, ${kind}: and back to the list of games`, false));
    await page.context().close();
  }
  // Every screen in every language: nothing sticks out, lies over its neighbour, or is written in a letter that is not there.
  await Promise.all(LANGS.map(async (lang) => {
    const own = file.replace('.html', `-${lang}.html`), bad = [], letters = new Set();
    writeFileSync(own, readFileSync(file, 'utf8').replace('<html lang="zh-CN"', `<html lang="${lang}"`));
    for (const touch of [false, true]) {
      const sizes = SIZES.filter(([w]) => (w >= 900) !== touch), [page] = await open({ viewport: { width: sizes[0][0], height: sizes[0][1] }, hasTouch: touch, isMobile: touch }, false, pathToFileURL(own).href);
      const look = async (what) => {
        for (const [width, height] of sizes) {
          await page.setViewportSize({ width, height }); await page.waitForTimeout(50);
          const r = await page.evaluate(({ whole, touch }) => {
            const panel = [...document.querySelectorAll('.mn-panel,.mn-sheet')].filter((e) => e.checkVisibility()).at(-1), box = (e) => e.getBoundingClientRect(), out = [], name = (e) => (e.textContent || e.ariaLabel || e.id).trim().slice(0, 18);
            const seen = [...panel.querySelectorAll('button,a,h1,h2,b,[data-line]')].filter((e) => e.checkVisibility({ visibilityProperty: true }));
            for (const e of seen) {
              const r = box(e);
              if (r.left < -1 || r.right > innerWidth + 1) out.push(`${name(e)} beside the screen`);
              else if (e.scrollWidth > e.clientWidth + 2 && e.clientWidth && !e.matches('h1,h2')) out.push(`${name(e)} cut`);
              if (touch && e.matches('button,a') && !e.closest('.mn-side') && (r.height < 40 || r.width < 38)) out.push(`${name(e)} too small ${Math.round(r.width)}x${Math.round(r.height)}`);
              if (touch && e.dataset.mnHint) out.push(`${name(e)} names a key`);
            }
            for (const row of panel.querySelectorAll('.mn-tabs nav,.mn-deck,.mn-top')) { const all = [...row.children].filter((e) => e.checkVisibility()).map((e) => [box(e), e]).sort((a, b) => a[0].left - b[0].left); all.forEach(([r, e], n) => { const next = all[n + 1]; if (next && r.right > next[0].left + 2 && r.bottom > next[0].top + 2 && next[0].bottom > r.top + 2) out.push(`${name(e)} over ${name(next[1])}`); }); }
            // The first page needs no scrolling.
            if (whole) { const p = panel.querySelector('[data-page]:not([hidden])'); if (p.scrollHeight > p.clientHeight + 2) out.push(`scrolls by ${p.scrollHeight - p.clientHeight}`); }
            const poster = [...panel.querySelectorAll('*')].filter((e) => e.checkVisibility() && /^"?Poster/.test(getComputedStyle(e).fontFamily)).map((e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join('')).join('') + [...panel.querySelectorAll('[data-mn-sure]')].map((e) => e.dataset.mnSure).join('');
            return { out, poster };
          }, { whole: what.startsWith('title'), touch });
          bad.push(...r.out.map((x) => `${width}x${height} ${what}: ${x}`));
          for (const c of r.poster) if (c > '\u2e80' && !LETTERS.has(c)) letters.add(c);
        }
      };
      const tab = (t) => page.evaluate((t) => [...document.querySelectorAll(`[data-tab=${t}]`)].find((e) => e.checkVisibility()).click(), t);
      for (const at of PAGES[id]) { if (PAGES[id].length > 1) await tab(at); await look(`title ${at}`); }
      await page.evaluate(() => document.querySelector('#title .mn-util').click()); await look('settings'); await tab('rules'); await look('rules'); await tab('guide'); await look('guide');
      await page.evaluate(() => document.querySelector('[data-guide-foot]>:last-child').click());
      await page.evaluate(() => document.querySelector('#start').click()); await page.waitForTimeout(500);
      if (await page.evaluate(() => { const b = document.querySelector('#hold,#pause'); b?.click(); return !b; })) await page.keyboard.press('Escape'); await page.waitForTimeout(100); await look('pause');
      await page.context().close();
    }
    rmSync(own);
    check(`${id}, ${lang}: every screen has its place on ${SIZES.length} sizes`, !bad.length, [...new Set(bad)].slice(0, 12).join(' | '));
    check(`${id}, ${lang}: the letters of the menus are in menu.txt`, !letters.size, [...letters].join(''));
  }));
  // Names of animals and results are not all seen above.
  rmSync(file);
  check(`${id}: nothing went wrong`, !wrong.length, [...new Set(wrong)].join(' | '));
}
for (const id of Object.keys(PAGES)) if (!only || only === id) await play(id);
await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
