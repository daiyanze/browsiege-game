// The page of settings in the games that have it from `hands` (shared/content/inputs.ts): reached from the pause page by mouse, finger and gamepad,
// how loud it is and whether it is muted, kept, on top of what the lobby says, in five languages and in small windows.
// Needs `bun build.mjs --<game>` for each first. `bun test/settings.mjs [game...]`; SHOTS=dir keeps pictures.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

/** Its menus are made of other parts, and games/climb/menu.test.mjs asks the same of them. */
const OTHER = ['climb'];
const GAMES = readdirSync('games').filter((id) => !OTHER.includes(id) && existsSync(`games/${id}/src/main.ts`) && /^(const io = inputs|.*settingButtons)[^]*/m.test(readFileSync(`games/${id}/src/main.ts`, 'utf8')) && /gameSettings\(/.test(readFileSync(`games/${id}/src/main.ts`, 'utf8')));
const asked = process.argv.slice(2), ids = asked.length ? asked : GAMES;
let failures = 0;
const { outputFiles: [tune] } = await build({ entryPoints: ['lobby/src/tune.ts'], bundle: true, format: 'iife', write: false });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const LANGS = { zh: '设置', en: 'Settings', fr: 'Réglages', de: 'Einstellungen', 'pt-BR': 'Configurações' };
const LOCALES = { zh: 'zh-CN', en: 'en-US', fr: 'fr-FR', de: 'de-DE', 'pt-BR': 'pt-BR' };
/** Where M does something else. */
const MUTE = { blockade: 'KeyN' };
const HALL = 'http://hall.test/index.html';
const fakePad = () => {
  const pad = { id: 'Xbox 360 Controller (XInput STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), timestamp: 0 };
  window.padIn = false;
  window.padSet = (i, on) => { window.padIn = true; pad.buttons[i] = { pressed: on, value: +on }; pad.timestamp++; };
  navigator.getGamepads = () => [window.padIn ? pad : null, null, null, null];
};

async function game(id) {
  /** The games with the shared menus, shared/content/menu.ts. */
  const mn = id !== 'city';
  const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}: ${name}${ok || extra === '' ? '' : `  ${extra}`}`); };
  const html = readFileSync(`dist/${id}/index.html`, 'utf8');
  const open = async (lang, width, height, touch, lobby) => {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: 'reduce', deviceScaleFactor: 1, locale: LOCALES[lang] }), page = await context.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(fakePad);
    if (lobby) await page.addInitScript((l) => { if (!localStorage.getItem('lobby')) localStorage.setItem('lobby', JSON.stringify(l)); }, lobby);
    let body = html.replace(/<html[^>]*>/, (t) => t.replace(/ lang="[^"]*"/, '').replace('<html', `<html lang="${lang}"${lobby ? ' data-hall="lobby:"' : ''}`));
    if (lobby) body = body.replace('<meta charset="utf-8">', () => `<meta charset="utf-8"><script>${tune.text}</script>`);
    // Two pages from files do not always hear of each other's storage.
    await page.route('http://hall.test/**', (r) => { const f = `dist/${id}${new URL(r.request().url()).pathname}`; return existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404, body: '' }); });
    await page.route('**/index.html', (r) => r.fulfill({ contentType: 'text/html', body }));
    await page.goto(lobby ? HALL : `file://${process.cwd()}/dist/${id}/index.html`);
    await ready(page);
    return { page, errors, context };
  };
  const ready = (page) => page.waitForFunction(() => window.tuned && [...document.querySelectorAll('[data-guide-open],.mn-go')].some((b) => b.offsetParent), null, { timeout: 40000 });
  /** Which screen it is. Those without the engine's `Shell` show it by their pages. */
  const mode = (page) => page.evaluate(() => {
    const seen = (s) => [...document.querySelectorAll(s)].some((e) => e.checkVisibility());
    return document.body.dataset.screen ?? (seen('#paused') || (seen('#bar [data-settings-open]') && !seen('.page')) ? 'paused' : !seen('.page') && seen('#game,.playing') ? 'play' : 'title');
  });
  /** From the title into a round, over whatever pages lie between, and to the pause page. */
  const pause = async (page) => {
    for (let i = 0; i < 40 && await mode(page) !== 'paused'; i++) {
      const on = await mode(page) === 'play';
      await page.evaluate(([ways, on]) => {
        if (on) { const stop = matchMedia('(pointer: coarse)').matches && [...document.querySelectorAll('button#pause,button#hold')].find((e) => e.checkVisibility()); if (stop) return stop.click(); document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })); return; }
        for (const way of ways) { const b = [...document.querySelectorAll(way)].find((e) => e.checkVisibility() && !e.disabled); if (b) return b.click(); }
      }, [['button#start', 'button#practice', '[data-first]'], on]);
      await page.waitForTimeout(150);
    }
    return await mode(page) === 'paused';
  };
  const seen = (page) => page.evaluate(() => { const s = document.querySelector('#settings'), { settings, sounds } = window.tuned; return { open: !s.hidden, muted: settings.muted, sound: settings.sound, level: +sounds[0].level.toFixed(4), title: s.querySelector('h2').textContent, text: s.innerText.replace(/\s+/g, ' '), says: s.querySelector('output').textContent }; });
  const press = async (page, i) => { for (const on of [true, false]) await page.evaluate(([i, on]) => new Promise((done) => { padSet(i, on); let n = 5; const next = () => (n-- ? requestAnimationFrame(next) : done()); next(); }), [i, on]); };
  const shot = async (page, name) => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${id}-${name}.png` }); };
  const button = mn ? '.mn-list [data-opens=settings]:visible' : '[data-settings-open]:visible';

  const mouse = async () => {
    const { page, errors, context } = await open('zh', 1280, 720, false);
    check('a round starts and Escape stops it', await pause(page), await mode(page));
    await shot(page, 'pause');
    await page.click(button); let s = await seen(page);
    const full = s.level;
    check('the mouse opens the settings on the pause page', s.open && s.says === '100%' && !s.muted && full > 0, JSON.stringify(s));
    for (let i = 0; i < 5; i++) await page.click('#settings [data-set=sound][data-by^="-"]');
    s = await seen(page); await shot(page, 'settings');
    check('half as loud', s.says === '50%' && s.level > 0 && s.level < full, JSON.stringify(s));
    const half = s.level;
    await page.click('#settings [data-set=muted]'); s = await seen(page);
    check('muted', s.muted && s.level === 0, JSON.stringify(s));
    await page.keyboard.press('Escape');
    check('Escape closes only them', !(await seen(page)).open && await mode(page) === 'paused', await mode(page));
    await page.keyboard.press(MUTE[id] ?? 'KeyM'); s = await seen(page);
    check('the key for it lets one hear it again, as loud as before', !s.muted && s.level === half, JSON.stringify(s));
    await page.keyboard.press(MUTE[id] ?? 'KeyM');
    await page.reload(); await ready(page); s = await seen(page);
    check('all is kept', s.muted && s.sound === 0.5, JSON.stringify(s));
    await pause(page); await page.click(button); await page.click('#settings .set-row button:first-child'); s = await seen(page);
    check('one button brings back how it was', !s.muted && s.sound === 1 && s.level === full, JSON.stringify(s));
    await page.click('#settings [data-do=close]'); await page.keyboard.press('Escape'); await page.waitForTimeout(100);
    check('and the round goes on', await mode(page) === 'play' && !(await seen(page)).open, await mode(page));
    check('no errors', !errors.length, errors.join(' | '));
    await context.close();
  };
  const gamepad = async () => {
    const { page, errors, context } = await open('en', 1280, 720, false);
    await press(page, 12); await pause(page);
    // Down and to the right until it is there, as somebody would.
    const there = () => page.evaluate(() => document.activeElement?.matches('[data-settings-open],[data-opens=settings]') ?? false);
    for (const way of [15, 13, 15, 14, 12]) for (let i = 0; i < 9 && !await there(); i++) await press(page, way);
    check('the cross of a gamepad finds the button', await there(), await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)));
    await press(page, 0); let s = await seen(page);
    check('and it opens the page', s.open, JSON.stringify(s));
    await shot(page, 'pad');
    for (const way of mn ? [13, 13, 13, 13] : [12, 12, 12, 12, 13, 15]) if (await page.evaluate(() => { const e = document.activeElement; return e?.dataset.set !== 'muted' && !(e?.hasAttribute('data-line') && e.querySelector('[data-set=muted]')); })) await press(page, way);
    await press(page, 0); s = await seen(page);
    check('it mutes', s.muted && s.level === 0, JSON.stringify(s));
    await press(page, 1);
    check('and goes back to the pause page', !(await seen(page)).open && await mode(page) === 'paused', await mode(page));
    await press(page, 9); await page.waitForTimeout(50);
    check('from where the menu button plays on', await mode(page) === 'play', await mode(page));
    check('no errors with a gamepad', !errors.length, errors.join(' | '));
    await context.close();
  };
  const finger = async () => {
    const { page, errors, context } = await open('zh', 740, 360, true);
    check('on a phone it stops as well', await pause(page), await mode(page));
    await shot(page, 'phone-pause');
    await page.locator(button).first().tap(); await page.locator('#settings [data-set=sound][data-by^="-"]').tap(); const s = await seen(page);
    await shot(page, 'phone-settings');
    check('a finger turns it down', s.open && s.says === '90%', JSON.stringify(s));
    await page.locator('#settings [data-do=close]').tap();
    check('and closes it', !(await seen(page)).open && await mode(page) === 'paused');
    check('no errors on a phone', !errors.length, errors.join(' | '));
    await context.close();
  };
  const words = async (lang) => {
    const { page, context } = await open(lang, 1280, 720, false);
    await pause(page);
    const name = await page.locator(button).first().textContent();
    await page.click(button); const s = await seen(page), bad = [];
    for (const [width, height] of [[320, 568], [390, 844], [568, 290], [667, 325], [1280, 720]]) {
      await page.setViewportSize({ width, height }); await page.waitForTimeout(60);
      // Many of them may be more than a small window holds, then they scroll between the title and the foot, and nothing else does.
      // What a style of the game's own squeezes does not stick out, but cannot be pressed.
      bad.push(...await page.evaluate(() => [...document.querySelectorAll('#settings button')].filter((b) => { b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(), at = document.elementFromPoint(r.left + r.width / 2, r.top + 4); return b.checkVisibility() && (r.height < 40 || !b.contains(at)); }).map((b) => `${innerWidth}x${innerHeight} ${b.textContent} cannot be pressed`)));
      bad.push(...await page.evaluate(() => { const s = document.querySelector('#settings'); return [s, ...s.querySelectorAll('button,b,h2,output')].filter((e) => { if (e !== s) e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return e.checkVisibility() && (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || e.scrollWidth > e.clientWidth + 1 && e.clientWidth || e === s && s.scrollHeight > s.clientHeight + 1); }).map((e) => `${innerWidth}x${innerHeight} ${e.textContent.slice(0, 20)}`); }));
    }
    check(`${lang}: in this language, and all of it on small windows`, s.title === LANGS[lang] && name === LANGS[lang] && !/undefined/.test(s.text) && (lang === 'zh' || !/[\u4e00-\u9fff]/.test(s.text.replace('中文', ''))) && !bad.length, JSON.stringify({ name, text: s.text, bad }));
    await context.close();
  };
  const inLobby = async () => {
    const plain = await open('zh', 960, 600, false), full = (await seen(plain.page)).level; await plain.context.close();
    const { page, errors, context } = await open('zh', 960, 600, false, { games: 5, buzz: true });
    const s = await seen(page), twice = await page.evaluate(() => { const c = new AudioContext(), knobs = [], make = AudioContext.prototype.createGain; AudioContext.prototype.createGain = function () { knobs.push(1); return make.call(this); }; c.createGain().connect(c.destination); AudioContext.prototype.createGain = make; return knobs.length > 1; });
    check('in the lobby its volume comes on top, once', s.sound === 1 && s.level > 0 && s.level < full && !twice, JSON.stringify({ ...s, full, twice }));
    const other = await context.newPage(); await other.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: '<p>' })); await other.goto(HALL);
    await page.bringToFront();
    await other.evaluate(() => localStorage.setItem('lobby', JSON.stringify({ games: 0 })));
    check('what is changed out there counts at once', await page.waitForFunction(() => window.tuned.sounds[0].level === 0, null, { timeout: 5000, polling: 100 }).then(() => true, () => false));
    check('no errors in the lobby', !errors.length, errors.join(' | '));
    await context.close();
  };
  for (const part of [mouse, gamepad, finger, inLobby, ...Object.keys(LANGS).map((lang) => () => words(lang))]) await part();
}
const list = [...ids];
await Promise.all([1, 2, 3].map(async () => { for (let id; (id = list.shift()); ) try { await game(id); } catch (e) { failures++; console.log(`FAIL  ${id}: ${e.message.split('\n').slice(0, 14).join(' ')}`); } }));
await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
