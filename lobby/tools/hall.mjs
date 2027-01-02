// bun lobby/tools/hall.mjs, after `bun build.mjs --lobby`: takes the picture of the hall that is shown on the way back from a game,
// lobby/art/hall-<language>.webp, as its floor has words on it. To be run again when the hall looks different.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname } from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer((q, r) => { const u = q.url.split('?')[0]; try { const b = readFileSync(`dist/lobby${u === '/' ? '/index.html' : u}`); r.writeHead(200, { 'content-type': TYPES[extname(u)] || 'text/html' }).end(b); } catch { r.writeHead(404).end(); } }).listen(0);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all(Object.entries({ zh: 'zh-CN', en: 'en-US', fr: 'fr-FR', de: 'de-DE', pt: 'pt-BR' }).map(async ([lang, locale]) => {
  const page = await (await browser.newContext({ viewport: { width: 960, height: 579 }, locale })).newPage(), png = `${tmpdir()}/hall-${lang}.png`;
  page.setDefaultTimeout(60000);
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => !!window.__hall);
  // As behind the title, where nobody walks through it.
  await page.waitForTimeout(1500);
  await page.addStyleTag({ content: 'body>:not(#view){opacity:0!important}' });
  await page.screenshot({ path: png });
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', png, '-vf', 'scale=640:386', '-c:v', 'libwebp', '-quality', '86', `lobby/art/hall-${lang}.webp`]);
  if (r.status) throw new Error(String(r.stderr));
  rmSync(png);
}));
await browser.close(); server.close();
