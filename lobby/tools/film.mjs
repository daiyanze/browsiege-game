// Films of the games that have none for the website, for the page about each in the list: eight seconds without sound, in Chinese and in English.
// bun lobby/tools/film.mjs <id,id> [zh,en], after `bun build.mjs`. Needs ffmpeg. The other games have a film.mjs of their own: see lobby/README.md.
// COVER=1 bun lobby/tools/film.mjs <id,id> zh,en,fr,de,pt makes the covers.
// The clock of the page is turned by hand, so a slow computer films just as smoothly.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [ids, langs = 'zh,en'] = process.argv.slice(2), FPS = 24, LENGTH = +(process.env.SECS ?? 8);
const bundle = async (code) => { const { build } = await import('esbuild'); return (await build({ stdin: { contents: code, resolveDir: resolve('.'), loader: 'ts' }, bundle: true, write: false, format: 'iife' })).outputFiles[0].text; };

/** Asks for a hint where there is one, and a moment later presses the last button that works. */
const play = async (page, turn) => {
  await page.evaluate(() => { const b = [...document.querySelectorAll('#acts button')].filter((e) => e.getClientRects().length); if (b.length > 1 && !b.at(-2).disabled) b.at(-2).click(); });
  await turn(0.05);
  await page.evaluate(() => { const b = [...document.querySelectorAll('#acts button')].filter((e) => e.getClientRects().length), go = b.at(-1); if (go && !go.disabled) go.click(); else if (b.length > 2) b.at(-3).click(); });
};
const last = (page, at) => page.evaluate((at) => [...document.querySelectorAll('#acts button')].filter((e) => e.getClientRects().length && !e.disabled).at(at)?.click(), at);
/** Both sides of a board game are played by the one who thinks there. So many moves are made before the film. */
const board = (id, first) => {
  const does = (p) => p.evaluate(async (id) => { const g = window[id], { match } = g; if (!match || match.end || g.view.moving || match.mover !== g.me || !g.mine) return; await new Promise((ok) => g.thinker.ask(match, 1, 7, (m) => { g.act({ do: 'move', m }); ok(); })); }, id);
  return { async before(p, run) { for (let i = 0; i < 60 && (await p.evaluate((id) => window[id].match?.count ?? 0, id)) < first; i++) { await does(p); await run(0.6); await p.waitForTimeout(150); } }, every: 0.7, does };
};
/** What the hint says, thrown a moment later. */
const toss = (p) => p.evaluate(() => { const m = mahjong; if (!m.mine) return; m.suggest(); const b = document.querySelectorAll('#acts button'); [...b].filter((e) => !e.disabled).at(-1)?.click(); });
/** What comes before the film and what a player does every so often in it. `run` lets time pass, in seconds. */
const GAMES = {
  admin: { async before(p, run, turn) { await run(6.5); await last(p, -1); await run(2.2); }, every: 1.6, does: play },
  hearts: { async before(p, run, turn) { await run(1); await last(p, 0); await run(0.3); await last(p, -1); for (let i = 0; i < 6; i++) { await run(1); await play(p, turn); } }, every: 0.7, does: play },
  partners: { async before(p, run, turn) { await run(6); for (let i = 0; i < 3; i++) { await play(p, turn); await run(1.6); } }, every: 1.6, does: play },
  maximize: { async before(p, run, turn) { await run(4.5); for (let i = 0; i < 3; i++) { await play(p, turn); await run(1.2); } }, every: 0.8, does: play },
  blackjack: { async before(p, run, turn) { await run(4); await p.evaluate(() => document.getElementById('b-bet').click()); await run(0.4); }, every: 1.4, does: (p) => p.evaluate(() => { const b = document.getElementById('b-bet'); if (b?.getClientRects().length && !b.disabled) return b.click(); const x = window.blackjack.game; void x; document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyS', key: 's', bubbles: true })); }) },
  slots: { async before(p, run, turn) { await run(1); await p.keyboard.press('Space'); await run(3.4); }, every: 2.6, does: (p) => p.keyboard.press('Space') },
  plug: { async before(p, run, turn) { await run(0.8); await p.evaluate(() => document.getElementById('leave').click()); await run(1); await p.evaluate(() => { const s = plug.sim, step = s.step; s.step = function () { step.call(s); const me = plug.me; if (!me.dead) me.hp = Math.max(me.hp, me.max * 0.65); }; for (let i = 0; i < 30 * 150; i++) s.step(); let n = 0; while (n++ < 12000 && !(!plug.me.dead && plug.me.hp > plug.me.max * 0.7 && s.s.units.filter((u) => u.team === 1 && u.kind === 'hero' && !u.dead && Math.hypot(u.x - plug.me.x, u.y - plug.me.y) < 170).length > 1)) s.step(); }); await run(0.6); } },
  history: { async before(p, run, turn) { await p.addScriptTag({ content: await bundle("import { Bot } from './games/history/src/bots'; Object.assign(globalThis, { Bot });") }); await run(1); await p.evaluate(() => { const s = island.sim, bot = new Bot(1), step = s.step; s.step = function () { step.call(s, bot.read(s)); }; let n = 0; const near = () => s.beasts.filter((b) => b.raid && Math.hypot(b.x - s.me.x, b.y - s.me.y) < 300).length; while (n++ < 40000 && s.phase === 'play' && !(s.builds.length > 6 && near() > 3)) s.step(); }); await run(0.5); } },
  blockade: { async before(p, run, turn) { await run(0.6); await p.evaluate(() => { const s = blockade.sim, m = structuredClone([...s.minds.values()][0]); s.minds.set(0, m); const step = s.step; const me = s.ships[0], hp = me.hp; s.step = function () { me.hp = Math.max(me.hp, hp * 0.6); step.call(s, {}); }; for (let i = 0; i < 30 * 50; i++) s.step({}); }); await run(1.5); } },
  patch: { async before(p, run, turn) { await run(1); await p.evaluate(() => { patch.open(new patch.Game(patch.newGame(500, { hero: 'badger', foe: 'shark', hard: 0 }))); globalThis.mind = new patch.Mind(0); globalThis.big = () => { const all = patch.game.battle.s.stacks; return all.length > 7 && Math.min(...[0, 1].map((k) => all.filter((x) => x.side === k).length)) > 2 && patch.game.g.day > 5; }; }); for (let i = 0; i < 500 && !(await p.evaluate(() => { const ask = [...document.querySelectorAll('#ask button, #won button, #sheet [data-k=shut], [data-first]')].find((e) => e.getClientRects().length); if (ask) { ask.click(); return false; } if (patch.arena) return big(); if (patch.ready) { const o = mind.next(patch.game); if (o.do === 'end') patch.endDay(); else patch.order(o); patch.refresh(); } return false; })); i++) { await turn(0.2); if (await p.evaluate(() => { if (!patch.arena || big()) return false; if (patch.mild !== patch.arena) { patch.mild = patch.arena; document.getElementById('auto').click(); } return true; })) await turn(1.5); } await p.evaluate(() => document.getElementById('auto').click()); await run(0.5); } },
  pinball: { async before(p, run) { await p.addScriptTag({ content: await bundle("import { Bot, GOOD } from './games/pinball/src/bot'; Object.assign(globalThis, { Bot, GOOD });") }); await p.evaluate(() => { const s = pinball.sim, bot = new Bot(GOOD, 5), step = s.step; s.step = function () { return step.call(s, bot.think(s)); }; }); await run(+(process.env.SKIP ?? 9)); } },
  pairs: { async before(p, run) { await p.addScriptTag({ content: await bundle("import { Bot, GOOD } from './games/pairs/src/bot'; Object.assign(globalThis, { Bot, GOOD });") }); await p.evaluate(() => { pairs.play(3, 'easy'); const bot = new Bot(GOOD, 5); pairs.byHand((s) => bot.think(s)); }); await run(5); } },
  cache: { async before(p, run) { await p.addScriptTag({ content: await bundle("import { choose } from './games/cache/src/bot'; Object.assign(globalThis, { choose });") }); await p.evaluate(() => { let n = 0; gems.driver = (s) => { const q = s.s.people[0]; if (s.s.phase !== 'play' || q.phase !== 'idle') { n = 0; return null; } if (n++ < 14) return null; n = 0; return choose(s, q, 1); }; }); await run(process.env.COVER ? 9.3 : 5); } },
  xiangqi: board('xiangqi', 10), chess: board('chess', 10), gomoku: board('gomoku', process.env.COVER ? 9 : 2),
  mahjong: { async before(p, run) { await p.evaluate(() => { mahjong.options({ rule: 'gb' }); mahjong.begin(); }); for (let i = 0; i < 14; i++) { await run(1.2); await toss(p); } }, every: 0.9, does: toss },
  tide: { page: 'dist/arcade/level-sale-wide.html', async before(p) {
    const code = readFileSync('games/city/tools/tide/player.js', 'utf8').replace('function playTide', 'function* playTide').replace('    g.bits.clear();\n    t.update(1 / 60);', "    if (t.wave >= 6 && t.phase === 'fight' && t.foes.length > 14) go2 = true;\n    if (go2) yield; else g.bits.clear();\n    t.update(1 / 60);").replace('let secs = 0,', 'let go2 = false, secs = 0,');
    await p.waitForFunction(() => window.__browsiege?.debug()?.mode === 'play');
    await p.evaluate(`${code}; { const g = __browsiege; if (g.dialogState) g.close(); g.loop.stop(); g.audio.muted = true; if (!g.layer) g.startTide(); window.tide = playTide({ player: 'keen', weapon: 1, hero: 'badger', most: 600 }); tide.next(); }`);
  }, frame: (p, n) => p.evaluate((n) => { for (let i = 0; i < n; i++) tide.next(); __browsiege.layer.hp = Math.max(__browsiege.layer.hp, 70); __browsiege.renderer.draw(__browsiege); }, n) },
};

async function film(browser, id, lang) {
  const G = GAMES[id], locale = { zh: 'zh-CN', en: 'en-US', fr: 'fr-FR', de: 'de-DE', pt: 'pt-BR' }[lang], frames = `/tmp/film-${id}-${lang}`;
  const page = await browser.newPage({ viewport: { width: 1088, height: 656 }, locale });
  page.on('pageerror', (e) => { console.error(id, e); process.exitCode = 1; });
  await page.addInitScript(() => { try { localStorage['byte-coins'] ??= '{"n":9000}'; } catch { /* It has its own. */ } let s = 11; Math.random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; });
  if (!G.frame) { await page.clock.install({ time: 1e12 }); }
  const url = pathToFileURL(resolve(G.page ?? `dist/${id}/index.html`)).href;
  await page.route(url, (r) => r.fulfill({ contentType: 'text/html', body: readFileSync(new URL(url), 'utf8').replace(/<html lang="[^"]*"/, `<html lang="${locale}"`) }));
  await page.goto(url); await page.waitForTimeout(500);
  const turn = async (s) => {
    await page.clock.runFor(Math.round(s * 1000));
    await page.evaluate((dt) => { for (const a of document.getAnimations()) { a.pause(); const end = +a.effect.getComputedTiming().endTime; a.currentTime = Math.min(+a.currentTime + dt * 1000, end); if (a.currentTime >= end && end < Infinity) a.finish(); } }, s);
  };
  const run = async (s) => { for (let t = 0; t < s; t += 0.2) await turn(0.2); };
  if (!G.frame) { await run(0.6); await page.evaluate(() => document.querySelector('#start').click()); }
  await G.before(page, run, turn);
  // With COVER=1 only its cover, lobby/art/<id>-<language>.webp, of what the film begins with. That may be in all five languages.
  if (process.env.COVER) { await page.screenshot({ path: `${frames}.png` }); await page.close(); const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', `${frames}.png`, '-vf', 'scale=640:386', '-c:v', 'libwebp', '-quality', '86', `lobby/art/${id}-${lang}.webp`], { stdio: 'inherit' }); if (r.status) process.exit(1); return; }
  rmSync(frames, { recursive: true, force: true }); mkdirSync(frames, { recursive: true });
  for (let i = 0, next = 0.4; i < FPS * LENGTH; i++) {
    if (G.every && i / FPS >= next) { next += G.every; await G.does(page, turn); }
    if (G.frame) await G.frame(page, i % 2 ? 3 : 2); else await turn(i % 3 ? 0.042 : 0.041);
    await page.screenshot({ path: `${frames}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92 });
  }
  await page.close();
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-vf', 'scale=720:434', '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `lobby/film/${id}-${lang}.mp4`], { stdio: 'inherit' });
  if (r.status) process.exit(1);
}
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all(ids.split(',').flatMap((id) => langs.split(',').map((l) => film(browser, id, l))));
await browser.close();
