// The page of controls in every game: opened the same way by keyboard, finger and gamepad, in five languages, with keys that can be changed.
// Needs `bun build.mjs --<game>` for each first. `bun test/guide.mjs [game...]`; SHOTS=dir keeps pictures.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

/** What opens a round, how to tell what is going on, and the title and pause pages, where they are not called so. */
/** Its menus are made of other parts, and games/climb/menu.test.mjs asks the same of them. */
const OTHER = ['climb'];
const GAMES = readdirSync('games').filter((id) => !OTHER.includes(id) && existsSync(`games/${id}/page.html`) && readFileSync(`games/${id}/src/main.ts`, 'utf8').match(/gameGuide|guideButtons|boardPage/));
const asked = process.argv.slice(2), ids = asked.length ? asked : GAMES;
let failures = 0;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const LANGS = { zh: '操作', en: 'Controls', fr: 'Commandes', de: 'Steuerung', 'pt-BR': 'Controles' };

/** Some games go by the language of the browser. */
const LOCALES = { zh: 'zh-CN', en: 'en-US', fr: 'fr-FR', de: 'de-DE', 'pt-BR': 'pt-BR' };
/** A gamepad that the test holds. */
const fakePad = () => {
  const pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), timestamp: 0 };
  window.padIn = false;
  window.padSet = (i, on) => { window.padIn = true; pad.buttons[i] = { pressed: on, value: +on }; pad.timestamp++; };
  navigator.getGamepads = () => [window.padIn ? pad : null, null, null, null];
};

async function game(id) {
  /** The games with the shared menus (shared/content/menu.ts): their buttons are in the bar below, on a phone behind the three dots. test/menus.mjs measures them. */
  const mn = id !== 'city', OPENS = mn ? '[data-opens=guide],.mn-more' : '[data-guide-open]';
  const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}: ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
  const html = readFileSync(`dist/${id}/index.html`, 'utf8');
  const ready = (page) => page.waitForFunction((s) => document.querySelector('[data-guide]') && [...document.querySelectorAll(s)].some((b) => b.offsetParent), OPENS, { timeout: 40000 });
  const open = async (lang, w, h, touch) => {
    const context = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce', deviceScaleFactor: 1, locale: LOCALES[lang] });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(fakePad);
    await page.route('**/index.html', (r) => r.fulfill({ contentType: 'text/html', body: html.replace(/<html[^>]*>/, (t) => t.replace(/ lang="[^"]*"/, '').replace('<html', `<html lang="${lang}"`)) }));
    await page.goto(`file://${process.cwd()}/dist/${id}/index.html`);
    await ready(page);
    return { page, errors, context };
  };
  const seen = (page) => page.evaluate(() => { const g = document.querySelector('[data-guide]'); return { open: !g.hidden, title: g.querySelector('h2').textContent, text: g.innerText.replace(/\s+/g, ' '), rows: g.querySelectorAll('[data-guide-row]').length, asks: [...g.querySelectorAll('[data-ask]')].map((b) => [b.dataset.ask, b.textContent]), wide: g.scrollWidth > g.clientWidth + 1 }; });
  // Held for a few pictures and let go for a few, however slow this machine is.
  const press = async (page, i) => { for (const on of [true, false]) await page.evaluate(([i, on]) => new Promise((done) => { padSet(i, on); let n = 5; const next = () => (n-- ? requestAnimationFrame(next) : done()); next(); }), [i, on]); };
  const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${id}-${name}.png` }); };

  { // The keyboard, and the gamepad after it.
    const { page, errors, context } = await open('zh', 1280, 720, false);
    const label = await page.evaluate((mn) => [...document.querySelectorAll(mn ? '[data-opens=guide]' : '[data-guide-open]')].map((b) => mn ? `${b.textContent} (${b.dataset.mnHint})` : b.textContent), mn);
    check('a button on the title and one on the pause page, with the key', label.length >= 2 && label.every((s) => s === '操作 (O)'), JSON.stringify(label));
    await shot(page, 'title');
    await page.keyboard.press('KeyO');
    let s = await seen(page);
    check('O opens the page', s.open && s.rows >= 3, JSON.stringify(s));
    check('no key twice and every one with a name', new Set(s.asks.filter(([a], i, all) => all.findIndex(([b]) => a === b) === i).map(([, k]) => k)).size === new Set(s.asks.map(([a]) => a)).size && !s.asks.some(([, k]) => !k || k === '–'), JSON.stringify(s.asks));
    await shot(page, 'keys');
    const [first, was] = s.asks[0];
    await page.click(`[data-ask="${first}"]`); await page.keyboard.press('F9'); s = await seen(page);
    check('another key is chosen', s.asks.find(([a]) => a === first)[1] === 'F9', JSON.stringify(s.asks));
    await page.reload(); await ready(page); await page.keyboard.press('KeyO');
    check('and it stays', (await seen(page)).asks.find(([a]) => a === first)?.[1] === 'F9');
    await page.click('[data-guide-foot] button:first-child');
    check('one button brings the old one back', (await seen(page)).asks.find(([a]) => a === first)[1] === was);
    await page.keyboard.press('Escape');
    check('Escape closes it', !(await seen(page)).open);
    await press(page, 3); s = await seen(page);
    check('the upper button of a gamepad opens it, with its names', s.open && /Y/.test(s.text) && s.rows >= 2 && !s.asks.some(([, k]) => !k || k === '–'), JSON.stringify(s));
    await shot(page, 'pad');
    await press(page, 1);
    check('and the one that goes back closes it', !(await seen(page)).open);
    check('no errors', !errors.length, errors.join(' | '));
    await context.close();
  }
  for (const [w, h, name] of [[390, 844, 'upright'], [740, 360, 'lying']]) {
    const { page, context } = await open('zh', w, h, true);
    await shot(page, `title-${name}`);
    // Some ask to turn the phone first.
    if (await page.evaluate((s) => { const r = [...document.querySelectorAll(s)].find((b) => b.offsetParent).getBoundingClientRect(); return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('#turn'); }, OPENS)) { await context.close(); continue; }
    if (mn) await page.locator('.mn-more').tap();
    const button = page.locator(mn ? '#settings [data-tab=guide]' : '[data-guide-open]').filter({ visible: true }).first();
    check(`${name}: the button has no key in its name`, await button.textContent() === '操作', await button.textContent());
    await button.tap(); const s = await seen(page);
    check(`${name}: a finger opens it, and it fits in width`, s.open && s.rows >= 2 && !s.asks.length && !s.wide, JSON.stringify(s));
    await shot(page, `touch-${name}`);
    await page.tap('[data-guide-foot] button:last-child');
    check(`${name}: and closes it`, !(await seen(page)).open);
    await context.close();
  }
  if (!mn) for (const lang of ['zh', 'de', 'fr']) for (const [w, h, touch] of [[390, 844, true], [360, 640, true], [667, 325, true], [1024, 600, false]]) {
    const { page, context } = await open(lang, w, h, touch);
    await page.waitForTimeout(120);
    const on = await page.evaluate(() => {
      if (document.querySelector('#turn')?.checkVisibility() && innerWidth < innerHeight) return null;
      const b = [...document.querySelectorAll('[data-guide-open]')].find((e) => e.offsetParent), r = b.getBoundingClientRect(), hits = [];
      const over = (q) => q.width && q.left < r.right - 1 && q.right > r.left + 1 && q.top < r.bottom - 1 && q.bottom > r.top + 1;
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = walk.nextNode()); ) { const e = n.parentElement; if (!n.data.trim() || b.contains(e) || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.closest('style,script')) continue; const g = document.createRange(); g.selectNodeContents(n); if ([...g.getClientRects()].some(over)) hits.push(n.data.trim().slice(0, 30)); }
      for (const e of document.querySelectorAll('button,a,input,select,img,canvas')) if (!e.contains(b) && e !== b && e.checkVisibility({ visibilityProperty: true }) && e.tagName !== 'CANVAS' && over(e.getBoundingClientRect())) hits.push(e.id || e.tagName);
      return { hits, inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, mine: b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) };
    });
    check(`${lang} ${w}x${h}: the button lies on nothing and can be hit`, !on || (!on.hits.length && on.inside && on.mine), JSON.stringify(on));
    if (lang !== 'zh' && w < 700 && on) {
      const paused = await page.evaluate(() => {
        const all = [...document.querySelectorAll('[data-guide-open]')], b = all.findLast((e) => !e.offsetParent), page = b?.closest('[hidden]'), first = all.find((e) => e.offsetParent).parentElement;
        if (!page) return 'no page';
        first.hidden = true; page.hidden = false;
        const r = b.getBoundingClientRect(), wide = [...page.querySelectorAll('button,a')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && (q.left < 0 || q.right > innerWidth); }).map((e) => e.id || e.className);
        const out = b.scrollWidth > b.clientWidth + 1;
        page.hidden = true; first.hidden = false;
        return r.width && !wide.length && !out ? '' : JSON.stringify({ r, wide, out });
      });
      check(`${lang} ${w}x${h}: the pause page has room for it`, !paused, paused);
    }
    if (process.env.SHOTS && on && (on.hits.length || !on.inside || !on.mine)) await shot(page, `bad-${lang}-${w}`);
    await context.close();
  }
  for (const [lang, title] of Object.entries(LANGS).slice(1)) {
    const { page, context } = await open(lang, 1280, 720, false);
    await page.keyboard.press('KeyO'); const keys = await seen(page); await page.keyboard.press('KeyO');
    const texts = [keys]; await press(page, 3); texts.push(await seen(page));
    check(`${lang}: said in this language`, texts.every((s) => s.open && s.title === title && !/[\u4e00-\u9fff]|undefined|\{|\[/.test(s.text) && !s.wide), JSON.stringify(texts));
    await context.close();
  }
}
// A few at a time: more of them and the pictures come too late.
const list = [...ids];
await Promise.all([1, 2, 3].map(async () => { for (let id; (id = list.shift()); ) try { await game(id); } catch (e) { failures++; console.log(`FAIL  ${id}: ${e.message.split('\n').slice(0, 3).join(' ')}`); } }));
await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
