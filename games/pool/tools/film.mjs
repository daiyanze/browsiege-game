// Films the billiards for its card on the website: a break from above and a pot from behind the cue, eight seconds, and a still.
// bun games/pool/tools/film.mjs <folder> [language], after `bun build.mjs --pool`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 24, langs = only ? [only] : ['zh', 'en', 'fr', 'de', 'pt'];
mkdirSync(to, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const file = resolve('dist/pool/film.html'), frames = '/tmp/pool-film';
writeFileSync(file, readFileSync('dist/pool/index.html', 'utf8'));
const page = await browser.newPage({ viewport: { width: 1088, height: 656 } });
await page.addInitScript(() => localStorage.setItem('pool', JSON.stringify({ kind: 'eight', two: true, deep: false, muted: true })));
await page.goto(`file://${file}`);
await page.waitForSelector('#start:not([disabled])', { timeout: 60000 });
// Only the table: a card is small, and without words one film serves every language.
await page.addStyleTag({ content: '#game{display:none!important}' });
rmSync(frames, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });
let n = 0;
const roll = async (secs) => { for (let i = 0; i < secs * FPS; i++) { await page.evaluate((dt) => pool.frame(dt), 1 / FPS); await page.screenshot({ path: `${frames}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 }); } };
/** Draws the cue for so long, the way the space bar does, and lets go. */
const shoot = async (secs) => { await page.keyboard.down('Space'); await roll(secs); await page.keyboard.up('Space'); };
const bare = () => page.evaluate(() => { pool.view.insets = { t: 14, r: 14, b: 14, l: 14 }; pool.view.resize(innerWidth, innerHeight); pool.view.jump(); for (let i = 0; i < 3; i++) pool.frame(1e-3); });

await page.evaluate(() => { pool.film(); pool.begin(8); });
await bare();
await roll(0.2); await shoot(1.25); await roll(2.5);
await page.evaluate(() => {
  pool.set.kind = 'nine'; pool.begin(4); pool.view.deep = true;
  const m = pool.match, at = { 0: [0.55, 0.12], 1: [0.95, 0.38], 2: [0.2, -0.38], 3: [-0.35, 0.3], 4: [-0.8, -0.2], 5: [1.0, 0.12], 6: [-0.15, -0.12], 7: [-1.05, 0.42], 8: [0.72, 0.5], 9: [1.12, 0.3] };
  for (const b of m.s.balls) [b.x, b.y] = at[b.id];
  Object.assign(m.s, { isBreak: false, hand: null, canPush: false });
  pool.ready();
  const o = m.get(1), h = m.table.holes.reduce((a, b) => (b.x + b.y > a.x + a.y ? b : a)), d = Math.hypot(h.x - o.x, h.y - o.y), r = 2 * m.table.r;
  pool.aim.angle = Math.atan2(o.y - ((h.y - o.y) / d) * r - m.cue.y, o.x - ((h.x - o.x) / d) * r - m.cue.x);
});
await bare();
await roll(0.6); await shoot(0.7); await roll(2.7);
console.log('potted:', await page.evaluate(() => !pool.match.get(1).on), n / FPS, 's');
rmSync(file);
await browser.close();
const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
const first = `${to}/pool-${langs[0]}`;
run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${first}.mp4`);
run('-i', `${frames}/0118.jpg`, '-c:v', 'libwebp', '-quality', '82', `${first}.webp`);
for (const lang of langs.slice(1)) for (const type of ['mp4', 'webp']) copyFileSync(`${first}.${type}`, `${to}/pool-${lang}.${type}`);
