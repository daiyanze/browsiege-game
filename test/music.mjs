// The music of every game that has a src/music.ts: each song is played through once, faster than one hears it, and measured. Then the
// game itself, which has to be built first: when it plays, rests and is silent. `bun test/music.mjs [id]` runs one game, `bun test/music.mjs out <folder>` also writes the songs as .wav.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

let failures = 0;
const check = (name, ok, extra = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra === '' ? '' : `  ${extra}`}`); };
const out = process.argv[2] === 'out' ? process.argv[3] ?? 'dist/out/music' : '', only = out ? '' : process.argv[2];
const ids = readdirSync('games').filter((g) => existsSync(`games/${g}/src/music.ts`) && (!only || g === only));
if (!ids.length) { console.log(`no music: ${only}`); process.exit(1); }
// Another tune over what another game already plays sounds like the same song.
const sets = new Map();
for (const id of readdirSync('games').filter((g) => existsSync(`games/${g}/src/music.ts`))) {
  const text = readFileSync(`games/${id}/src/music.ts`, 'utf8'), set = [...text.matchAll(/voice: '(\w+)'|beats: (\d)/g)].map((m) => m[1] ?? m[2]).join(' ');
  check(`${id}: its own instruments`, !sets.has(set), sets.get(set)); sets.set(set, id);
}
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=user-gesture-required'] });

await Promise.all([0, 1, 2].map(async (lane) => { for (const id of ids.filter((_, i) => i % 3 === lane)) {
  const page = await browser.newPage();
  // The city has no page of its own.
  if (id === 'city') { const made = await build({ stdin: { contents: "import { newMusic } from './games/city/src/music'; newMusic({ muted: false });", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'iife', write: false }); await page.goto('about:blank'); await page.addScriptTag({ content: made.outputFiles[0].text }); } else await page.goto(pathToFileURL(resolve(`dist/${id}/index.html`)).href);
  await page.waitForFunction(() => !!window.gameMusic);
  for (const name of await page.evaluate(() => Object.keys(gameMusic.tracks))) {
    const r = await page.evaluate(async ([name, whole]) => {
      const bytes = (a) => { const b = new Uint8Array(a.buffer), some = []; for (let i = 0; i < b.length; i += 30000) some.push(btoa(String.fromCharCode(...b.subarray(i, i + 30000)))); return some; };
      const t = gameMusic.tracks[name], secs = t.steps * t.secs, c = new OfflineAudioContext(1, Math.ceil((secs + 1) * 44100), 44100), g = c.createGain(); g.connect(c.destination);
      // A few seconds at a time, as in a game: thousands of notes at once take minutes.
      let n = 0; const more = (till) => { for (; n < t.steps && n * t.secs < till; n++) t.beat(n, n * t.secs, g); };
      more(3); for (let at = 2; at < secs; at += 2) c.suspend(at).then(() => { more(at + 3); c.resume(); });
      const d = (await c.startRendering()).getChannelData(0); let peak = 0, sum = 0, still = 0, gap = 0;
      for (const v of d.subarray(0, secs * 44100)) { const a = Math.abs(v); peak = Math.max(peak, a); sum += v * v; still = a < 0.002 ? still + 1 : 0; gap = Math.max(gap, still); }
      return { secs, peak, loud: Math.sqrt(sum / (secs * 44100)), gap: gap / 44100, wav: whole ? bytes(Int16Array.from(d, (v) => Math.max(-1, Math.min(1, v * 0.9)) * 32767)) : null };
    }, [name, !!out]);
    check(`${id} ${name}: long enough, even, never too loud`, r.secs > 25 && r.peak < 0.8 && r.loud > 0.04 && r.loud < 0.2 && r.gap < 1.2, `${r.secs.toFixed(0)} s, peak ${r.peak.toFixed(2)}, loud ${r.loud.toFixed(3)}, gap ${r.gap.toFixed(2)}`);
    if (r.wav) {
      const data = Buffer.concat(r.wav.map((t) => Buffer.from(t, 'base64'))), b = Buffer.alloc(44);
      b.write('RIFF', 0); b.writeUInt32LE(36 + data.length, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(44100, 24); b.writeUInt32LE(88200, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(data.length, 40);
      mkdirSync(out, { recursive: true }); writeFileSync(`${out}/${id}-${name}.wav`, Buffer.concat([b, data]));
    }
  }
  await page.close();
} }));

/** Most games begin with #start. What is different: `begin` is pressed instead, `next` after it if it is there, `mute` is the key that silences it, and `later` brings another song. */
const GAMES = {
  slide: { later: ['boss', () => { slide.sim.s.boss = { x: 0, ox: 0, slot: 0, hp: 9e9, max: 9e9, t: 0, doing: 'come', lanes: [], hit: 0, n: 0 }; }] },
  bubbles: { later: ['hurry', () => { bubbles.sim.s.phase = 'play'; bubbles.sim.s.shut = 1; }] },
  siege: { begin: '#levels button', next: '#ready', later: ['wave', () => { __siege.sim.call(); }] },
  patience: { begin: '#games button', next: '#start' }, plug: { next: '#leave' }, escape: { next: '#leave' }, blockade: { mute: 'KeyN' }, busyline: { begin: '#looks [data-look=above]' }, unpack: { begin: '#looks [data-look=above]' },
};
/** They have no page of the pause. */
const NO_PAUSE = ['hearts', 'mahjong', 'maximize', 'partners'];
if (!out) await Promise.all([0, 1, 2].map(async (lane) => { for (const id of ids.filter((_, i) => i % 3 === lane)) {
  // The city plays inside of other pages, see below.
  if (id === 'city') continue;
  const how = GAMES[id] ?? {}, context = await browser.newContext({ viewport: { width: 1100, height: 700 } }), page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(pathToFileURL(resolve(`dist/${id}/index.html`)).href); await page.waitForFunction(() => !!window.gameMusic);
  const now = () => page.evaluate(() => { const m = gameMusic; return [m.now, m.c?.state ?? 'none', m.muted || !m.level].join(' '); }), at = () => page.evaluate(() => gameMusic.voices.at(-1)?.n ?? 0);
  const until = async (test) => { for (let i = 0; i < 40; i++) { if (test(await now())) return true; await page.waitForTimeout(100); } return false; };
  check(`${id}: silent on the title`, (await now()).startsWith(' '), await now());
  await page.locator(how.begin ?? '#start:visible, #practice:visible').first().click();
  if (how.next) { const b = page.locator(how.next).first(); await b.waitFor({ timeout: 800 }).then(() => b.click(), () => {}); }
  const plays = (w) => /^\w+ running false$/.test(w), rests = (w) => /^\w+ suspended false$/.test(w);
  check(`${id}: plays in a round`, await until(plays), await now());
  if (!NO_PAUSE.includes(id)) {
    await page.keyboard.press('Escape'); const quiet = await until(rests), rest = await at(); await page.waitForTimeout(300);
    check(`${id}: rests in a pause`, quiet && (await at()) === rest, await now());
    await page.keyboard.press('Escape'); check(`${id}: goes on from there`, (await until(plays)) && (await at()) >= rest, `${await now()} ${rest} ${await at()}`);
  }
  await page.keyboard.press(how.mute ?? 'KeyM'); check(`${id}: silent with the sounds`, (await until((w) => w.endsWith('true'))) && (await page.waitForTimeout(400), await page.evaluate(() => gameMusic.out?.gain.value ?? 1)) < 0.01, await now()); await page.keyboard.press(how.mute ?? 'KeyM');
  if (how.later) { await page.evaluate(how.later[1]); check(`${id}: changes with what happens`, await until((w) => w.startsWith(how.later[0])), await now()); }
  if (id === 'slide') {
    await page.keyboard.press('Escape'); await page.click('#sound'); const was = await page.evaluate(() => slide.sound.level);
    for (let i = 0; i < 5; i++) await page.click('#settings [data-set=music][data-by="-1"]');
    await page.waitForTimeout(200); check('settings: the music alone is half as loud, and one hears it', await page.evaluate((was) => gameMusic.level === 0.25 && slide.sound.level === was && gameMusic.c.state === 'running', was));
    await page.waitForTimeout(2800); check('settings: then it rests again', (await now()).includes('suspended'), await now());
  }
  check(`${id}: no errors`, !errors.length, errors.join(' | ')); await context.close();
} }));
// The city comes into a page that is open already, and leaves it as it was. Needs `bun build.mjs --test` and the fixtures of games/city.
if (!out && (!only || only === 'city')) {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1360, height: 820 } }), errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const now = () => page.evaluate(() => `${gameMusic.now} ${gameMusic.c?.state} ${gameMusic.muted}`), until = async (is) => { for (let i = 0; i < 40; i++) { if (is(await now())) return true; await page.waitForTimeout(100); } return false; };
  await page.goto(new URL('../games/city/test/fixtures/article.html', import.meta.url).href);
  await page.addScriptTag({ content: readFileSync('dist/extension-test/game.js', 'utf8') });
  await page.waitForFunction(() => window.__browsiege?.debug()?.mode === 'play');
  // Past the words it begins with.
  for (const key of ['KeyE', 'KeyT', 'KeyE']) { await page.keyboard.press(key); await page.waitForTimeout(300); }
  check('city: plays in the streets', await until((w) => w === 'streets running false'), await now());
  await page.keyboard.press('Escape'); check('city: rests in the menu', await until((w) => w === 'streets suspended false'), await now());
  await page.keyboard.press('KeyB'); check('city: the tide has its own', await until((w) => w.startsWith('tide')), await now());
  check('city: no errors', !errors.length, errors.join(' | ')); await page.close();
}
await browser.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
