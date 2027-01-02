// bun lobby/tools/own-art.mjs, after `bun build.mjs --lobby --edit`: takes the picture beside what it takes to open an arcade of
// one's own (lobby/src/own/page.ts), a small shop with guests in it and no words, and writes it into lobby/art/own.webp.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png' };
const server = createServer((q, r) => { try { const u = q.url.split('?')[0], b = readFileSync(`dist/lobby-edit${u === '/' ? '/index.html' : u}`); r.writeHead(200, { 'content-type': TYPES[extname(u)] || 'text/html' }).end(b); } catch { r.writeHead(404).end(); } }).listen(0);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1000, height: 625 }, deviceScaleFactor: 1.5, locale: 'en' })).newPage();
const SHOP = { stage: 0, fund: 900, fame: 75, day: 9, clerk: false, how: 'fast', today: null, since: 0, seen: 0, bills: [], drew: { day: '', n: 0 }, layout: { house: { w: 25, d: 19, near: 9.5, room: true }, more: [['till', 4, 3, 0], ['poker', 12.5, 4.5, 0], ['siege', 20.5, 4.5, 0], ['snack', 3.4, 9.5, 1], ['sofa', 20, 13, 3]], decor: [['palm', 1.2, 13.5, 0, 1.5], ['lamp', 8, 2, 0, 1], ['flowers', 16.5, 1, 0, 1], ['tree', 2, 16, 0, 1]], pillars: [] } };
await page.addInitScript((s) => { localStorage['own-shop'] = JSON.stringify(s); }, SHOP);
await page.goto(`http://localhost:${server.address().port}/`);
await page.waitForFunction(() => !!window.__hall);
await page.click('#ownShop'); await page.waitForTimeout(2500);
await page.keyboard.press('t'); await page.keyboard.press('t'); await page.keyboard.press('t');
await page.waitForFunction(() => window.__hall.mob?.length >= 9, null, { timeout: 60000 });
await page.addStyleTag({ content: '.screen>*:not(canvas),#toast{opacity:0!important}' });
await page.evaluate(() => { const h = window.__hall, signs = Object.fromEntries(Object.entries(h.words.signs).map(([k, v]) => [k, { ...v, name: '' }])); h.say({ ...h.words, signs }); Object.assign(h.me, { x: 12, z: 11 }); h.behind.put = h.names.put = () => {}; });
await page.waitForTimeout(900);
const png = (await page.screenshot()).toString('base64');
const webp = await page.evaluate(async (data) => { const p = new Image(), c = document.createElement('canvas'), g = c.getContext('2d'); p.src = `data:image/png;base64,${data}`; await p.decode(); c.width = 960; c.height = 600; g.imageSmoothingQuality = 'high'; g.drawImage(p, 0, 0, 960, 600); return c.toDataURL('image/webp', 0.84).split(',')[1]; }, png);
writeFileSync('lobby/art/own.webp', Buffer.from(webp, 'base64'));
await browser.close(); server.close();
