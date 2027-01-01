// Loads the real extension in Chrome and checks the service-worker flows:
// start on click, save data, link travel that resumes on the next page, options page.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, normalize, resolve } from 'node:path';
import { createServer } from 'node:http';

const server = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  try {
    res.end(readFileSync(join(resolve('games/city/test/fixtures'), normalize(decodeURIComponent(req.url.split('?')[0])))));
  } catch {
    res.end('<!doctype html><title>Stub</title><h1>Stub page</h1><p>Nothing here. <a href="/article.html">Back</a></p>');
  }
}).listen(8378);
const ext = resolve('dist/extension-test');
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'pt-')), {
  executablePath: '/usr/bin/google-chrome', headless: false,
  args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  viewport: { width: 1360, height: 820 },
});
let failures = 0;
const check = (name, ok, extra = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker', { timeout: 10000 }));
  check('service worker starts', !!sw, sw.url());
  // The checks below read Chinese texts, whatever language this browser has.
  await sw.evaluate(() => chrome.storage.local.set({ pt_lang: 'zh' }));
  const page = await ctx.newPage();
  await page.goto('http://localhost:8378/article.html');
  const cdp = await ctx.newCDPSession(page);
  const worlds = [];
  cdp.on('Runtime.executionContextCreated', (e) => worlds.push(e.context));
  await cdp.send('Runtime.enable');
  // Evaluate inside the extension's isolated world, where the game lives.
  const inGame = async (expr) => {
    for (const w of worlds.slice().reverse()) {
      if (w.auxData && w.auxData.type === 'isolated' && /Browsiege/.test(w.name)) {
        try {
          const r = await cdp.send('Runtime.evaluate', { expression: expr, contextId: w.id, returnByValue: true });
          if (!r.exceptionDetails) return r.result.value;
        } catch { /* context is gone, try an older one */ }
      }
    }
    return undefined;
  };
  const click = () => sw.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    chrome.action.onClicked.dispatch(tab);
    return tab && tab.url;
  });
  console.log('clicked on', await click());
  await page.waitForSelector('canvas[data-browsiege]', { state: 'attached', timeout: 8000 });
  await sleep(600);
  check('click on the toolbar button starts the game', (await inGame('__browsiege.debug().mode')) === 'play');
  check('page scripts cannot see the game object', (await page.evaluate(() => typeof window.__browsiege)) === 'undefined');
  await page.keyboard.press('KeyE');
  await sleep(300);
  await page.screenshot({ path: 'dist/out/30-ext.png', caret: 'initial' });

  // Another key for walking up, to be found again after the next start.
  for (const k of ['KeyO', 'KeyE', 'KeyI', 'KeyO']) { await page.keyboard.press(k); await sleep(120); }

  // Second click toggles the game off, third starts it again.
  await click();
  await sleep(500);
  check('second click exits and cleans up', (await page.locator('[data-browsiege]').count()) === 0);
  await click();
  await page.waitForSelector('canvas[data-browsiege]', { state: 'attached', timeout: 8000 });
  await sleep(600);
  check('no help dialog on later runs (save data works)', (await inGame('__browsiege.debug().dialog')) === null);

  check('another key is still there', (await inGame('__browsiege.binds.keys.up')) === 'KeyI');
  check('and is not in the storage of the page', await page.evaluate(() => !localStorage.length));

  // Travel through the "随机页面" link in the sidebar.
  const link = await page.evaluate(() => {
    const a = [...document.querySelectorAll('nav a')].find((x) => x.textContent === '随机页面');
    const r = a.getBoundingClientRect();
    return { x: r.left + 20 + scrollX, y: r.top + r.height / 2 + scrollY };
  });
  await inGame(`__browsiege.cheat('money', 321)`);
  await inGame(`__browsiege.cheat('tp', ${link.x}, ${link.y})`);
  await sleep(500);
  await page.screenshot({ path: 'dist/out/31-portal.png', caret: 'initial' });
  await page.keyboard.press('KeyE');
  await sleep(300);
  const dlg = await inGame('__browsiege.debug().dialog');
  check('E on a link opens the travel dialog', dlg === '随机页面', String(dlg));
  await page.screenshot({ path: 'dist/out/32-travel.png', caret: 'initial' });
  await page.keyboard.press('KeyE');
  await page.waitForURL('**/random.html', { timeout: 8000 });
  await page.waitForSelector('canvas[data-browsiege]', { state: 'attached', timeout: 8000 });
  await sleep(800);
  const d = await inGame('JSON.stringify(__browsiege.debug())').then((s) => JSON.parse(s));
  check('game resumes by itself on the next page', d.mode === 'play', page.url());
  check('money is carried across pages', d.money === 421, 'money=' + d.money);
  await page.screenshot({ path: 'dist/out/33-arrived.png', caret: 'initial' });

  // Narrator stays off without a key.
  const narr = await sw.evaluate(() => new Promise((r) => chrome.storage.local.get('pt_settings', r)));
  check('AI narrator is off by default', !narr.pt_settings);

  // Options page renders and saves.
  const id = new URL(sw.url()).host;
  const opt = await ctx.newPage();
  await opt.goto(`chrome-extension://${id}/options.html`);
  await opt.check('#llm');
  await opt.fill('#apiKey', 'sk-ant-test');
  await opt.click('#save');
  await sleep(300);
  const saved = await sw.evaluate(() => new Promise((r) => chrome.storage.local.get('pt_settings', r)));
  check('options page saves settings', saved.pt_settings && saved.pt_settings.llm === 'claude' && saved.pt_settings.apiKey === 'sk-ant-test');
  await opt.screenshot({ path: 'dist/out/34-options.png', fullPage: true });
  // The language: chosen here, it changes the open game too, and the game's own menu changes this page.
  await page.bringToFront();
  await page.keyboard.press('Escape');
  await sleep(200);
  const spare = await inGame('__browsiege.debug().missions[0].title');
  for (const [l, title, pause] of [['fr', 'Browsiege · Réglages', 'Pause'], ['de', 'Browsiege · Einstellungen', 'Pause'], ['pt', 'Browsiege · Configurações', 'Pausa'], ['en', 'Browsiege · Settings', 'Paused']]) {
    await opt.selectOption('#lang', l);
    await opt.waitForFunction((t) => document.title === t, title, { timeout: 3000 });
    await sleep(300);
    const wide = await opt.evaluate(() => document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('[data-t]')].some((e) => !e.textContent));
    check(`options page in ${l}`, !wide && (await opt.getAttribute('html', 'lang')).startsWith(l));
    const spec = await inGame('__browsiege.dialogState.spec.tagline');
    check(`the open game follows: ${l}`, spec === pause && (await inGame('__browsiege.debug().missions[0].title')) !== spare, spec);
    await opt.screenshot({ path: `dist/out/35-options-${l}.png`, fullPage: true });
  }
  await page.keyboard.press('KeyL');
  await sleep(200);
  await page.keyboard.press('Digit1');
  await opt.waitForFunction(() => document.title === 'Browsiege · 设置' && document.getElementById('lang').value === 'zh', null, { timeout: 3000 });
  check('the language menu in the game is saved', (await sw.evaluate(() => chrome.storage.local.get('pt_lang'))).pt_lang === 'zh');
  const mf = await sw.evaluate(() => [chrome.runtime.getManifest().description, chrome.runtime.getManifest().action.default_title]);
  check('store text is filled in', mf.every((t) => t && !t.includes('__MSG')), mf.join(' | '));
  await opt.bringToFront();
  await opt.click('#test');
  await opt.waitForFunction(() => /失败|成功/.test(document.getElementById('status').textContent), null, { timeout: 30000 });
  console.log('narrator test with a fake key says:', await opt.textContent('#status'));
} finally {
  await ctx.close();
  server.close();
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
