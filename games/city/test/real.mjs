// Runs the extension on real websites (through the session proxy) for a sanity check.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const urls = process.argv.slice(2);
const ext = resolve('dist/extension-test');
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'pt-')), {
  executablePath: '/usr/bin/google-chrome', headless: false,
  args: ['--headless=new', `--disable-extensions-except=${ext}`, `--load-extension=${ext}`, ...(proxy ? [`--proxy-server=${proxy}`] : [])],
  viewport: { width: 1360, height: 820 },
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker', { timeout: 10000 }));
let i = 0;
for (const url of urls) {
  i++;
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 120)));
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 45000 });
    await sleep(1500);
    const cdp = await ctx.newCDPSession(page);
    const worlds = [];
    cdp.on('Runtime.executionContextCreated', (e) => worlds.push(e.context));
    await cdp.send('Runtime.enable');
    const inGame = async (expr) => {
      for (const w of worlds.slice().reverse()) {
        if (w.auxData && w.auxData.type === 'isolated' && /Browsiege/.test(w.name)) {
          try {
            const r = await cdp.send('Runtime.evaluate', { expression: expr, contextId: w.id, returnByValue: true });
            if (!r.exceptionDetails) return r.result.value;
          } catch { /* stale */ }
        }
      }
    };
    await page.bringToFront();
    const els = await page.evaluate(() => document.querySelectorAll('*').length);
    await sw.evaluate(async () => {
      const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
      chrome.action.onClicked.dispatch(tab);
    });
    await page.waitForSelector('canvas[data-browsiege]', { state: 'attached', timeout: 8000 });
    await sleep(1200);
    await page.keyboard.press('KeyE');
    await sleep(800);
    await page.screenshot({ path: `dist/out/real-${i}-a.png`, caret: 'initial' });
    await inGame(`__browsiege.cheat('ammo', 300, 10)`);
    await page.mouse.move(980, 300);
    await page.keyboard.down('KeyS');
    await page.mouse.down();
    await sleep(2500);
    await page.keyboard.up('KeyS');
    await page.keyboard.press('Digit3');
    await sleep(1500);
    await page.mouse.up();
    await sleep(600);
    await page.screenshot({ path: `dist/out/real-${i}-b.png`, caret: 'initial' });
    const d = JSON.parse(await inGame('JSON.stringify(__browsiege.debug())'));
    console.log(url, JSON.stringify({ elements: els, counts: d.counts, scanMs: +d.scanMs.toFixed(1), visited: d.visited, page: d.page, fps: +d.fps.toFixed(0), workMs: +d.workMs.toFixed(2), destroyed: d.destroyed, words: d.words, scans: d.scans, missions: d.missions.map((m) => m.title + '：' + m.brief), errors }));
  } catch (e) {
    console.log(url, 'ERROR', String(e).slice(0, 300), errors);
  }
  await page.close();
}
await ctx.close();
