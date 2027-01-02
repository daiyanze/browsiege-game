// bun test/sideways.mjs [games]: every game on a phone on its side, after `bun build.mjs --<game>` (those not built are left
// out). All there is to choose has to be on one screen, without scrolling: the first page, the pages that its buttons open,
// the game once it has started, and its pause. Only what there is to read may go on below. `WIDE=640 HIGH=320` for another
// size, `PICS=<folder>` for pictures.
import { chromium } from '../shared/tools/browser.mjs';
import { existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

const width = +(process.env.WIDE || 760), height = +(process.env.HIGH || 360), pics = process.env.PICS, asked = process.argv.slice(2);
if (pics) mkdirSync(pics, { recursive: true });
const list = (asked.length ? asked : readdirSync('games')).filter((id) => existsSync(process.env.IDS ? `games/${id}/build.mjs` : `dist/${id}/index.html`));
if (process.env.IDS) { console.log('IDS', ...list); process.exit(); }
let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  ${extra}`}`); };
// Long texts and long lists, by the box that scrolls. Of the first two only the text below is out of sight, see READ.
const LONG = { all: ['rules'], busyline: ['kits'], combo: ['paused'], blockade: ['closet', 'so-far', 'paused'], patch: ['rules'], poker: ['paused'] };
const READ = '#intro, #marks, #hands, #keys, #garage-title, #garage, .hall, [data-t=intro]';
const BUILDS = { busyline: '#looks button', siege: '#levels button', patience: '#games button' };

/** What cannot be seen without scrolling, or at all. */
const hidden = ([long, read]) => {
  const out = [], all = [...document.querySelectorAll('body *')].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
  for (const e of all) {
    const s = getComputedStyle(e), more = e.scrollHeight - e.clientHeight;
    if (/auto|scroll/.test(s.overflowY) && e.clientHeight && more > 2 && !long.includes(e.id)) out.push(`#${e.id} scrolls ${more}`);
    if (!e.matches('button, a, input, h1, h2') || e.closest(read)) continue;
    const box = e.closest(long.filter((x) => x !== 'start').map((x) => `#${x}`).join()), r = e.getBoundingClientRect();
    if (!box && r.width && (r.left < -4 || r.top < -4 || r.right > innerWidth + 4 || r.bottom > innerHeight + 4)) out.push(`${e.id || e.textContent.trim().slice(0, 16) || e.tagName} is off the screen`);
  }
  return [...new Set(out)].slice(0, 5).join(', ');
};

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
async function look(id) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, locale: 'zh-CN' }), page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => check(`${id}: no errors`, false, e.message));
  const see = async (what) => {
    if (pics) await page.screenshot({ path: `${pics}/${id}-${what}.png` });
    const wrong = await page.evaluate(hidden, [[...LONG.all, ...(LONG[id] ?? [])], READ]);
    check(`${id}: ${what} is all there`, !wrong, wrong);
  };
  const open = async () => { await page.goto(`file://${resolve(`dist/${id}/index.html`)}`); await page.waitForTimeout(400); };
  await open(); await see('title');
  const more = await page.evaluate(() => [...document.querySelectorAll('#who, #kit, #swap, #t-look, #read, #dress, #help')].filter((e) => e.tagName === 'BUTTON' && e.checkVisibility({ visibilityProperty: true })).map((e) => e.id));
  for (const b of more) { await page.tap(`#${b}`); await page.waitForTimeout(250); await see(b); await open(); }
  await page.locator(BUILDS[id] ?? (await page.locator('#practice:visible').count() ? '#practice' : '#start')).first().tap();
  await page.waitForTimeout(600);
  if (id === 'patience') { await see('one'); await page.tap('#start'); }
  await page.waitForTimeout(2500); await see('game');
  if (id === 'unpack') for (const n of [6, 0]) {
    await page.tap(`#goods button >> nth=${n}`); await page.waitForTimeout(150); await see(`shelf ${n + 1}`);
    await page.tap('#goods .back'); await page.waitForTimeout(150);
  }
  const stop = page.locator('#hold:visible, #pause:visible:not(section)').first();
  if (await stop.count()) { await stop.tap({ force: true }); await page.waitForTimeout(300); await see('pause'); }
  await context.close();
}
await Promise.all([0, 1, 2, 3].map(async () => { while (list.length) { const id = list.shift(); await look(id).catch((e) => check(`${id}: to the end`, false, e.message.split('\n')[0])); } }));
await browser.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
