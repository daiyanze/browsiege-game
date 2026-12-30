// Takes the pictures on the cards of games/city/web/arcade.html: a moment of play for each of our mods.
// bun build.mjs --web && bun games/city/tools/mod-shots.mjs && bun build.mjs --web
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Card, wave (from 0) and weapons to show. */
const SCENES = [
  ['plain', 4, ['pistol', 'shield']],
  ['double-tide', 3, ['spread', 'rocket']],
  ['static-coil', 5, ['coil', 'coil']],
  ['zombie-tab', 6, ['pistol', 'hammer']],
];
const browser = await chromium.launch();
await Promise.all(SCENES.map(async ([id, wave, arms], card) => {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1200, height: 675 }, deviceScaleFactor: 1.5 });
  await page.goto(pathToFileURL(resolve('dist/arcade/arcade.html')).href + '#debug');
  await page.locator('#list button').nth(card).click();
  await page.waitForFunction(() => document.querySelector('iframe'));
  let f;
  for (let i = 0; i < 100 && !f; i++) {
    await page.waitForTimeout(50);
    const x = page.frames()[1];
    if (x && (await x.evaluate(() => window.__browsiege?.debug()?.tide?.phase).catch(() => null))) f = x;
  }
  await page.waitForTimeout(500);
  const [x, y] = await f.evaluate(([wave, arms, id]) => {
    const g = window.__browsiege;
    const t = g.layer;
    g.audio.muted = true;
    t.newSeed = () => 11;
    t.restart();
    t.startRun(arms[0]);
    t.arms = [...new Set(arms)].map((a) => ({ id: a, level: 2, cd: 0 }));
    t.wave = wave;
    t.startWave();
    t.hp = t.maxHp = 100;
    cancelAnimationFrame(g.raf);
    const keys = ['KeyD', 'KeyS', 'KeyA', 'KeyW'];
    let left = 60 * 16;
    const ready = () => id !== 'static-coil' || t.bolts.length > 2;
    while (left-- > 0 || (!ready() && left > -900)) {
      t.hp = 82;
      g.input.keys.clear();
      g.input.keys.add(keys[Math.floor(left / 40) & 3]);
      t.update(1 / 60);
      g.updateParticles(1 / 60);
    }
    if (id === 'zombie-tab') for (const [x, y] of [[90, -50], [120, 30], [-100, 45], [-70, -70], [20, 90]]) t.addFoe(x < 0 ? 'ghost' : 'zombie', g.player.x + x, g.player.y + y);
    g.renderer.draw(g);
    for (const e of g.hud.root.querySelectorAll('.banner,.toasts')) e.style.display = 'none';
    return [g.player.x, g.player.y];
  }, [wave, arms, id]);
  const [w, h] = [720, 405];
  const clip = { x: Math.max(0, Math.min(1200 - w, x - w / 2)), y: Math.max(75, Math.min(675 - h, y - h / 2)), width: w, height: h };
  await page.screenshot({ clip, path: `games/city/web/shots/${id}.jpg`, type: 'jpeg', quality: 78 });
}));
await browser.close();
