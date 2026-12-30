// The rounds of the popup tide and of the city that both builds have to play alike. See run.mjs.
// bun tools/same/run.mjs game dist/arcade <new> for `touch` and `keys`; for `city` and `inside`
// give the folders of the extension, dist/extension-test, after `bun games/city/test/make-fixtures.mjs`.
import { resolve } from 'node:path';

/** How long things took and when the browser reported a change of the page differ from one run to the next. */
const state = () => {
  const g = __browsiege, t = g.layer, { fps, workMs, scanMs, scans, visited, ...rest } = g.debug();
  const bare = (list) => list.map((o) => Object.entries(o).filter(([, v]) => typeof v !== 'object' && typeof v !== 'function'));
  return JSON.stringify([rest, g.time, scrollX, scrollY, g.player.x, g.player.y, bare(g.npcs), bare(g.cars), bare(g.bullets), t && [bare(t.foes), bare(t.shots), bare(t.act.clones)], g.pickups.length, g.hud.root.textContent]);
};
/** Nothing here may depend on real time: what is put off waits for our clock, and what the page plays by itself ends at once. */
const before = () => {
  const all = (globalThis.later = []);
  globalThis.setTimeout = (f, ms = 0) => all.push([performance.now() + ms, f]);
  Element.prototype.animate = () => { const a = { cancel() {} }; all.push([performance.now() + 340, () => a.onfinish?.()]); return a; };
};
const ready = async (page) => {
  await page.waitForFunction(() => window.__browsiege?.input);
  // The font of the level and its pictures decide how high the walls are.
  await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode().catch(() => {}))); });
};
const extension = async (page, dir) => {
  await page.addScriptTag({ path: `${dir}/game.js` });
  await ready(page);
};
const canvas = 'canvas[data-browsiege]';
/** The same address for both, because the missions are drawn from it. */
const page = resolve('games/city/test/fixtures/article.html');
export const scenes = {
  touch: { page: 'level-sale.html', device: 'iPhone 13', canvas, before, state, begin: ready, play: tide },
  keys: { page: 'level-sale-wide.html', canvas, before, state, begin: ready, play: tide },
  inside: { page, canvas, before, state, begin: extension, play: tide },
  city: { page, canvas, before, state, begin: extension, play: city },
};

/** Four waves further each time, with new weapons and things from the shop, and at last a defeat. */
function tide(i, S) {
  const now = performance.now();
  for (const due of later.filter(([at]) => at <= now)) { later.splice(later.indexOf(due), 1); due[1](); }
  const g = __browsiege, t = g.layer;
  const tap = (code) => { S.key('keydown', code); S.up = code; };
  if (S.up) { S.key('keyup', S.up); S.up = ''; return; }
  if (!t) { if (i > 5) tap(g.dialogState ? (i % 40 < 20 ? 'KeyB' : 'KeyE') : 'Escape'); return; }
  if (i === 333 || i === 345) return tap('Escape');
  if (g.dialogState) return i % 30 === 0 ? tap('KeyE') : undefined;
  if (t.phase === 'pick') { if (i % 10 === 0) tap(i % 20 ? 'KeyE' : 'Digit2'); return; }
  if (t.phase === 'shop') { if (i % 8 === 0) { t.bytes = 900; S.n = (S.n ?? 0) + 1; tap(S.n % 7 ? ['Digit1', 'Digit2', 'KeyR', 'Digit3', 'Digit4', 'KeyT'][S.n % 7 - 1] : 'KeyE'); if (S.n % 7 === 0) t.wave += 4; } return; }
  if (t.phase === 'end') { if (i % 60 === 0) tap('KeyR'); return; }
  if (i < 1300) t.hp = t.maxHp; else if (i === 1300) t.hp = 1;
  if (i % 260 === 255) t.left = 0.2;
  const turn = Math.floor(i / 45) % 4;
  if (g.touch) {
    const [x, y] = [195, 640];
    if (i % 200 === 20) S.touch('touchstart', [[1, x, y]], [[1, x, y]]);
    if (i % 200 > 20 && i % 200 < 190) { const f = [1, x + [40, 0, -40, 0][turn], y + [0, 40, 0, -40][turn]]; S.touch('touchmove', [f], [f]); }
    if (i % 200 === 190) S.touch('touchend', [], [[1, x, y]]);
  } else if (i % 45 === 0) { for (const k of ['KeyD', 'KeyS', 'KeyA', 'KeyW']) S.key('keyup', k); S.key('keydown', ['KeyD', 'KeyS', 'KeyA', 'KeyW'][turn]); }
  if (i % 90 === 50) tap('Space');
}

/** Walks and shoots, blows things up, drives, takes on a mission, is wanted and dies once. */
function city(i, S) {
  const now = performance.now();
  for (const due of later.filter(([at]) => at <= now)) { later.splice(later.indexOf(due), 1); due[1](); }
  const g = __browsiege;
  const tap = (code) => { S.key('keydown', code); S.up = code; };
  if (S.up) { S.key('keyup', S.up); S.up = ''; return; }
  const mouse = (type, x, y) => dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true }));
  if (g.dialogState) return i % 12 === 0 ? tap('KeyE') : undefined;
  if (i === 40) return tap('KeyT');
  if (i === 100 || i === 700) g.cheat('ammo', 200, 40);
  if (i === 300) g.cheat('heat', 4);
  if (i === 560 && g.cars[0]) { g.player.x = g.cars[0].x + 30; g.player.y = g.cars[0].y; }
  if (i === 562 || i === 760) return tap('KeyF');
  if (i === 1100) g.cheat('hp', 1);
  if (i < 1080 && g.player.hp < 60) g.cheat('hp', 100);
  if (i % 160 === 20) return tap(['Digit2', 'Digit3', 'Digit1'][Math.floor(i / 160) % 3]);
  const keys = ['KeyD', 'KeyS', 'KeyA', 'KeyW'];
  if (i % 70 === 0) { for (const k of keys) S.key('keyup', k); S.key('keydown', keys[Math.floor(i / 70) % 4]); }
  mouse('pointermove', 640 + 300 * Math.cos(i / 40), 360 + 220 * Math.sin(i / 25));
  if (i % 50 === 10) mouse('pointerdown', 640 + 300 * Math.cos(i / 40), 360 + 220 * Math.sin(i / 25));
  if (i % 50 === 45) mouse('pointerup', 640, 360);
}
