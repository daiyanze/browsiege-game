// How long each picture takes, in the middle of a fight, for both views.
// bun games/unpack/tools/fps.mjs [seconds] [width] [height] [people in a team] [map]. Needs `bun build.mjs --unpack` first.
// Without a graphics card the frames say little; `work`, our own share, is what counts then.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { resolve } from 'node:path';

const [secs = '15', w = '1280', h = '720', size = '5', map = 'shop'] = process.argv.slice(2);
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
for (const look of ['eyes', 'above']) {
  const page = await browser.newPage({ viewport: { width: +w, height: +h } });
  await page.goto('file://' + resolve('dist/unpack/index.html'));
  // They stand on pages of the menu that are not open.
  const tap = (on) => page.$eval(on, (b) => b.click());
  await page.waitForSelector('#cast button', { state: 'attached' });
  await tap(`#maps [data-value=${map}]`);
  await tap(`#set-size [data-value="${size}"]`);
  await page.evaluate((l) => { unpack.begin(l, 5); unpack.sim.s.t = 0.1; }, look);
  await page.evaluate(() => { let n = 0; setInterval(() => { const p = unpack.sim.s.people.find((q) => !q.team && q.hp > 0 && q.id); if (p) unpack.watch(p.id); if (unpack.sim.s.phase === 'buy') unpack.sim.s.t = 0.1; n++; }, 200); });
  await page.waitForTimeout(+secs * 1000);
  const r = await page.evaluate((l) => ({ ...unpack.summary(l), ...unpack.view.cost, gl: (() => { const g = document.querySelector('#stage').getContext('webgl2'); const e = g.getExtension('WEBGL_debug_renderer_info'); return e && g.getParameter(e.UNMASKED_RENDERER_WEBGL); })() }), look);
  console.log(look, JSON.stringify(r));
  await page.close();
}
await browser.close();
