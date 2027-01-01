// The music of every game that has a src/music.ts: each song is played through once, faster than one hears it, and measured. Then the
// game itself, which has to be built first: when it plays, rests and is silent. `bun test/music.mjs [id]` runs one game, `bun test/music.mjs out <folder>` also writes the songs as .wav.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const out = process.argv[2] === 'out' ? process.argv[3] ?? 'dist/out/music' : '', only = out ? '' : process.argv[2];
const ids = readdirSync('games').filter((g) => existsSync(`games/${g}/src/music.ts`) && (!only || g === only));
if (!ids.length) { console.log(`no music: ${only}`); process.exit(1); }
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=user-gesture-required'] });

for (const id of ids) {
  const made = await build({ stdin: { contents: `import * as m from './games/${id}/src/music'; globalThis.music = m.music ?? m.newMusic({ muted: false });`, resolveDir: '.', loader: 'ts' }, bundle: true, format: 'iife', write: false, logLevel: 'error' });
  const page = await browser.newPage(); await page.goto('about:blank'); await page.addScriptTag({ content: made.outputFiles[0].text });
  for (const name of await page.evaluate(() => Object.keys(music.tracks))) {
    const r = await page.evaluate(async ([name, whole]) => {
      const bytes = (a) => { const b = new Uint8Array(a.buffer), some = []; for (let i = 0; i < b.length; i += 30000) some.push(btoa(String.fromCharCode(...b.subarray(i, i + 30000)))); return some; };
      const t = music.tracks[name], secs = t.steps * t.secs, c = new OfflineAudioContext(1, Math.ceil((secs + 1) * 44100), 44100), g = c.createGain(); g.connect(c.destination);
      // A few seconds at a time, as in a game: thousands of notes at once take minutes.
      let n = 0; const more = (till) => { for (; n < t.steps && n * t.secs < till; n++) t.beat(n, n * t.secs, g); };
      more(3); for (let at = 2; at < secs; at += 2) c.suspend(at).then(() => { more(at + 3); c.resume(); });
      const d = (await c.startRendering()).getChannelData(0); let peak = 0, sum = 0, still = 0, gap = 0;
      for (const v of d.subarray(0, secs * 44100)) { const a = Math.abs(v); peak = Math.max(peak, a); sum += v * v; still = a < 0.002 ? still + 1 : 0; gap = Math.max(gap, still); }
      return { secs, peak, loud: Math.sqrt(sum / (secs * 44100)), gap: gap / 44100, wav: whole ? bytes(Int16Array.from(d, (v) => Math.max(-1, Math.min(1, v * 0.9)) * 32767)) : null };
    }, [name, !!out]);
    check(`${id} ${name}: long enough, even, never too loud`, r.secs > 25 && r.peak < 0.8 && r.loud > 0.04 && r.loud < 0.2 && r.gap < 1, `${r.secs.toFixed(0)} s, peak ${r.peak.toFixed(2)}, loud ${r.loud.toFixed(3)}, gap ${r.gap.toFixed(2)}`);
    if (r.wav) {
      const data = Buffer.concat(r.wav.map((t) => Buffer.from(t, 'base64'))), b = Buffer.alloc(44);
      b.write('RIFF', 0); b.writeUInt32LE(36 + data.length, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(44100, 24); b.writeUInt32LE(88200, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(data.length, 40);
      mkdirSync(out, { recursive: true }); writeFileSync(`${out}/${id}-${name}.wav`, Buffer.concat([b, data]));
    }
  }
  await page.close();
}

/** How to begin a round, to pause it and to go on, with keys and buttons alone. `later` brings the other song. */
const GAMES = {
  slide: { first: 'road', begin: '#start', later: ['boss', () => { slide.sim.s.boss = { x: 0, ox: 0, slot: 0, hp: 9e9, max: 9e9, t: 0, doing: 'come', lanes: [], hit: 0, n: 0 }; }], mute: 'KeyM' },
  bubbles: { first: 'hop', begin: '#start', later: ['hurry', () => { bubbles.sim.s.phase = 'play'; bubbles.sim.s.shut = 1; }], mute: 'KeyM' },
  siege: { look: '__siege', first: 'build', begin: '#levels button', next: '#foot .big, #team .big, #ready', later: ['wave', () => { __siege.sim.call(); }], mute: 'KeyM' },
  patience: { first: 'slow', begin: '#games button', next: '#start', mute: 'KeyM' },
};
if (!out) for (const id of ids) {
  const how = GAMES[id], look = how?.look ?? id;
  if (!how) { check(`${id} is in the list of this test`, false); continue; }
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 } }), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(pathToFileURL(resolve(`dist/${id}/index.html`)).href); await page.waitForFunction((look) => !!window[look]?.music, look);
  const now = () => page.evaluate((look) => { const m = window[look].music; return [m.now, m.c?.state ?? 'none', m.muted].join(' '); }, look);
  check(`${id}: silent on the title`, (await now()).startsWith(' '), await now());
  await page.locator(how.begin).first().click();
  if (how.next) { await page.waitForTimeout(200); const b = page.locator(how.next).locator('visible=true').first(); if (await b.count()) await b.click(); }
  await page.waitForTimeout(500); check(`${id}: plays in a round`, (await now()) === `${how.first} running false`, await now());
  const at = () => page.evaluate((look) => window[look].music.voices.at(-1)?.n ?? 0, look);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400); const rest = await at(); await page.waitForTimeout(400);
  check(`${id}: rests in a pause`, (await now()) === `${how.first} suspended false` && (await at()) === rest, await now());
  await page.keyboard.press('Escape'); await page.waitForTimeout(600); check(`${id}: goes on from there`, (await now()) === `${how.first} running false` && (await at()) > rest, `${await now()} ${rest} ${await at()}`);
  await page.keyboard.press(how.mute); await page.waitForTimeout(400);
  check(`${id}: silent with the sounds`, await page.evaluate((look) => { const m = window[look].music; return m.muted || !m.level; }, look) && (await page.evaluate((look) => window[look].music.out.gain.value, look)) < 0.01); await page.keyboard.press(how.mute);
  if (how.later) { await page.evaluate(how.later[1]); await page.waitForTimeout(300); check(`${id}: changes with what happens`, (await now()).startsWith(how.later[0]), await now()); }
  if (id === 'slide') {
    await page.keyboard.press('Escape'); await page.click('#sound'); const was = await page.evaluate(() => slide.sound.level);
    for (let i = 0; i < 5; i++) await page.click('#settings [data-set=music][data-by="-1"]');
    await page.waitForTimeout(200); check('settings: the music alone is half as loud, and one hears it', await page.evaluate((was) => slide.music.level === 0.25 && slide.sound.level === was && slide.music.c.state === 'running', was));
    await page.screenshot({ path: 'dist/out/music-settings.png' });
    await page.waitForTimeout(2800); check('settings: then it rests again', (await now()).includes('suspended'), await now());
  }
  check(`${id}: no errors`, !errors.length, errors.join(' | ')); await page.close();
}
await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
