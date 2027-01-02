// bun lobby/tools/decor.mjs, after `bun build.mjs --lobby --edit`: takes a picture of everything that one can put up in the hall, for
// the tray of the maker (lobby/src/maker.ts), and writes them side by side into lobby/art/decor.webp. To be run again after a new
// kind of decor, or after one looks different.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png' };
const server = createServer((q, r) => { try { const u = q.url.split('?')[0], b = readFileSync(`dist/lobby-edit${u === '/' ? '/index.html' : u}`); r.writeHead(200, { 'content-type': TYPES[extname(u)] || 'text/html' }).end(b); } catch { r.writeHead(404).end(); } }).listen(0);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 2, locale: 'en' })).newPage();
page.setDefaultTimeout(60000);
await page.goto(`http://localhost:${server.address().port}/`);
await page.click('#arrange');
await page.waitForFunction(() => window.__hall?.free);
await page.waitForTimeout(800);
// Near enough, in the middle of the carpet inside the door.
for (let i = 0; i < 9; i++) { await page.keyboard.press('Equal'); await page.waitForTimeout(60); }
await page.addStyleTag({ content: '#makeTop,#makeSide,#makeTray,#makeInk,#toast{opacity:0!important}' });
const W = 192, H = 128, all = [];
const tabs = { place: 0, green: 1, decor: 2 };
for (const [tab, n] of Object.entries(tabs)) {
  await page.evaluate((i) => document.getElementById('makeTabs').children[i].click(), n);
  for (const id of await page.evaluate(() => [...document.querySelectorAll('#makeTiles button')].filter((b) => !b.hidden).map((b) => b.dataset.make))) {
    await page.evaluate((i) => document.querySelector(`[data-make=${i}]`).click(), id);
    await page.waitForTimeout(450);
    // The box that is drawn around it says where it is.
    const box = await page.evaluate(() => window.__maker.box());
    const wide = Math.max(box.w, box.h * 1.5) * (id === 'palm' ? 1.45 : 1.12), high = wide / 1.5;
    const png = await page.screenshot({ clip: { x: box.x + box.w / 2 - wide / 2, y: box.y + box.h / 2 - high / 2, width: wide, height: high } });
    all.push([tab, id, png.toString('base64')]);
    await page.evaluate(() => document.querySelector('[data-makes=undo]').click());
    await page.waitForTimeout(150);
  }
}
const webp = await page.evaluate(async ([all, W, H]) => {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W * all.length; c.height = H; g.imageSmoothingQuality = 'high';
  for (const [i, [, , data]] of all.entries()) { const p = new Image(); p.src = `data:image/png;base64,${data}`; await p.decode(); g.drawImage(p, i * W, 0, W, H); }
  return c.toDataURL('image/webp', 0.86).split(',')[1];
}, [all, W, H]);
writeFileSync('lobby/art/decor.webp', Buffer.from(webp, 'base64'));
console.log(`lobby/art/decor.webp: ${all.map((a) => a[1]).join(' ')}`);
await browser.close(); server.close();
