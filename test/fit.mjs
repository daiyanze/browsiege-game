// bun test/fit.mjs [games]: the first page of every game, after `bun build.mjs --<game>` (those not built are left out).
// Nobody has to scroll on it, on phones held either way, tablets and small windows, in five languages. What was folded
// into a button (`fitted` in shared/content/fit.ts) opens and fits too, by touch, keyboard and gamepad.
// `PICS=<folder>` for pictures, `LANGS=de,fr` for some of the languages.
import { chromium } from '../shared/tools/browser.mjs';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { plug } from './gamepad.mjs';

const pics = process.env.PICS, asked = process.argv.slice(2), LANGS = (process.env.LANGS || 'zh-CN,en,fr,de,pt-BR').split(',');
if (pics) mkdirSync(pics, { recursive: true });
/** Played with the phone on its side only: upright there is but a picture that says so. */
const SIDEWAYS = ['closeall'];
const TOUCH = [[390, 664], [375, 547], [360, 560], [844, 340], [667, 325], [1024, 698]], MOUSE = [[1366, 650], [1280, 760]];
const list = (asked.length ? asked : readdirSync('games').filter((id) => id !== 'city')).filter((id) => existsSync(process.env.IDS ? `games/${id}/build.mjs` : `dist/${id}/index.html`));
if (process.env.IDS) { console.log('IDS', ...list); process.exit(); }
let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${extra}`}`); };

/** What has to be scrolled to, is cut off, or is too small for a finger. */
const wrong = (touch) => {
  const out = [], seen = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  for (const e of [document.scrollingElement, ...document.querySelectorAll('body *')]) {
    if (!seen(e) || !e.clientHeight) continue;
    const s = getComputedStyle(e), down = e.scrollHeight - e.clientHeight, side = e.scrollWidth - e.clientWidth, name = `#${e.id || e.className || e.tagName}`;
    if ((/auto|scroll/.test(s.overflowY) || e === document.scrollingElement) && down > 1) out.push(`${name} scrolls ${down}`);
    if ((/auto|scroll/.test(s.overflowX) || e === document.scrollingElement) && side > 1) out.push(`${name} scrolls ${side} sideways`);
  }
  for (const e of document.querySelectorAll('button, a[href], input, select, summary')) {
    const r = e.getBoundingClientRect(), name = `“${(e.textContent.trim() || e.ariaLabel || e.id).slice(0, 14)}”`;
    if (!seen(e) || !r.width) continue;
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${name} is off the screen`);
    if (touch && e.tagName !== 'INPUT' && (r.width < 41.5 || r.height < 41.5)) out.push(`${name} is ${r.width.toFixed()}x${r.height.toFixed()}`);
  }
  return [...new Set(out)].slice(0, 4).join(', ');
};
const folded = (page) => page.$$eval('[data-unfold]', (all) => all.filter((b) => b.getClientRects().length).map((b) => b.dataset.unfold));

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function open(id, lang, options, kind) {
  const context = await browser.newContext({ locale: lang, ...options }), page = await context.newPage(), errors = [], at = `file://${resolve(`dist/${id}/index.html`)}`;
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(at, (r) => r.fulfill({ contentType: 'text/html', body: readFileSync(`dist/${id}/index.html`, 'utf8').replace(/<html lang="[^"]*"/, `<html lang="${lang}"`) }));
  const pad = kind && await plug(page, kind);
  await page.goto(at); await page.waitForTimeout(700);
  return { page, pad, errors, close: () => context.close() };
}
async function look(id, lang) {
  const bad = [];
  for (const [touch, sizes] of [[true, TOUCH], [false, MOUSE]]) {
    const { page, errors, close } = await open(id, lang, { viewport: { width: sizes[0][0], height: sizes[0][1] }, hasTouch: touch, isMobile: touch });
    for (const [width, height] of sizes) {
      if (height > width && SIDEWAYS.includes(id)) continue;
      await page.setViewportSize({ width, height }); await page.waitForTimeout(160); await page.evaluate(() => new Promise((f) => { let n = 4; const go = () => (n-- ? requestAnimationFrame(go) : f()); go(); }));
      const see = async (what) => {
        if (pics) await page.screenshot({ path: `${pics}/${id}-${lang}-${width}-${what}.png` });
        const w = await page.evaluate(wrong, touch); if (w) bad.push(`${width}x${height} ${what}: ${w}`);
      };
      await see('title');
      for (const part of await folded(page)) {
        const press = (b) => (touch ? page.tap(b) : page.click(b));
        await press(`[data-unfold="${part}"]`); await page.waitForTimeout(60); await see(part);
        await press('[data-fold-close]'); await page.waitForTimeout(60);
      }
    }
    bad.push(...errors); await close();
  }
  check(`${id} ${lang}: the title and all of its parts fit`, !bad.length, bad.join(' | '));
}
/** The folded parts without a finger: with the keyboard, and with a gamepad. */
async function hands(id) {
  for (const kind of [null, 'xbox']) {
    const { page, pad, errors, close } = await open(id, 'zh-CN', { viewport: { width: 667, height: 325 } }, kind), what = kind ? 'gamepad' : 'keyboard', bad = [];
    // The first press brings the words of the gamepad, which may take more or less room.
    if (pad) { await pad.press('down'); await page.waitForTimeout(100); }
    const parts = await folded(page), state = () => page.evaluate(() => document.querySelector('[data-unfolded]')?.id ?? ''), on = () => page.evaluate(() => document.activeElement?.dataset?.unfold ?? '');
    for (const part of parts) {
      // The cross goes along the row when the button is in this one, and else up or down. If that leads past it, the other way round.
      if (pad) for (let i = 0; i < 20 && (await on()) !== part; i++) await pad.press(await page.evaluate(([id, along]) => {
        const to = document.querySelector(`[data-unfold="${id}"]`).getBoundingClientRect(), at = document.activeElement, r = at.getBoundingClientRect(), dy = to.y + to.height / 2 - r.y - r.height / 2;
        return at === document.body ? 'down' : !along && Math.abs(dy) > r.height / 2 ? (dy > 0 ? 'down' : 'up') : to.x > r.x ? 'right' : 'left';
      }, [part, i > 9]));
      else for (let i = 0; i < 60 && (await on()) !== part; i++) await page.keyboard.press('Tab');
      if ((await on()) !== part) { bad.push(`${part} cannot be reached`); await page.focus(`[data-unfold="${part}"]`); }
      if (pad) await pad.press('south'); else await page.keyboard.press('Enter');
      await page.waitForTimeout(60); if ((await state()) !== part) bad.push(`${part} does not open`);
      if (pad) await pad.press('east'); else await page.keyboard.press('Escape');
      await page.waitForTimeout(60); if (await state()) bad.push(`${part} does not close`);
    }
    if (parts.length || errors.length) check(`${id} ${what}: ${parts.join(', ')} can be opened and closed`, !bad.length && !errors.length, [...bad, ...errors].join(' | '));
    await close();
  }
}
// Four at once, or two on GitHub's slow computers. One language after the other, so that the games in 3D, which are slow without a graphics card, are not all open at once.
const jobs = [...LANGS.flatMap((l) => list.map((id) => [id, () => look(id, l)])), ...list.map((id) => [id, () => hands(id)])];
await Promise.all((process.env.CI ? [0, 1] : [0, 1, 2, 3]).map(async () => { while (jobs.length) { const [id, job] = jobs.shift(); await job().catch((e) => check(`${id}: to the end`, false, e.message.split('\n').slice(0, 9).join(' '))); } }));
await browser.close();
console.log(fails ? `${fails} failed` : `all passed (${list.length} games)`);
process.exit(fails ? 1 : 0);
