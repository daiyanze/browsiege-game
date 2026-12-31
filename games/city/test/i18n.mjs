// Languages: checks the texts against each other, then plays through every screen in each
// language and looks for text that is cut off, left in Chinese or runs out of its box. `zh`, `en`, `fr`, `de` or `pt` runs one.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { build } from 'esbuild';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = resolve('dist/out');
mkdirSync(out, { recursive: true });
let failures = 0;
const check = (name, ok, extra = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- the texts ----
const load = async (f) => {
  const r = await build({ entryPoints: [f], bundle: true, format: 'esm', write: false });
  return import('data:text/javascript;base64,' + Buffer.from(r.outputFiles[0].contents).toString('base64'));
};
const flat = (o, at = '', to = {}) => {
  for (const [k, v] of Object.entries(o)) typeof v === 'object' ? flat(v, at + k + '.', to) : (to[at + k] = v);
  return to;
};
const slots = (s) => [...new Set([...s.matchAll(/\{(\w+)/g)].map((m) => m[1]))].sort().join();
const texts = {};
for (const l of ['zh', 'en', 'fr', 'de', 'pt']) texts[l] = flat({ ...(await load(`games/city/i18n/${l}.ts`)) });
for (const l of ['en', 'fr', 'de', 'pt']) {
  const free = /\.(chatter|chatterBot|screams|mods|goons|helpLines)\./;
  const keys = (t) => Object.keys(t).filter((k) => !free.test(k)).sort().join('\n');
  check(`${l}: same entries as Chinese`, keys(texts[l]) === keys(texts.zh));
  const wrong = Object.keys(texts.zh).filter((k) => texts[l][k] !== undefined && !/helpLines|perf$/.test(k) && slots(texts[l][k]) !== slots(texts.zh[k]));
  check(`${l}: same {slots}`, !wrong.length, wrong.join());
  const han = Object.keys(texts[l]).filter((k) => /\p{Script=Han}/u.test(texts[l][k]));
  check(`${l}: no Chinese left`, !han.length, han.join());
}

// ---- the screens ----
const game = readFileSync('dist/extension-test/game.js', 'utf8');
const browser = await chromium.launch();
const LOCALE = { zh: 'zh-CN', en: 'en-US', fr: 'fr-FR', de: 'de-DE', pt: 'pt-BR' };
try {
  for (const l of Object.keys(LOCALE).filter((l) => !process.argv[2] || l === process.argv[2])) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: LOCALE[l] });
    page.on('pageerror', (e) => check(`${l}: no page errors`, false, e.message));
    await page.goto(pathToFileURL(resolve('games/city/test/fixtures/article.html')).href);
    await page.evaluate(() => {
      const attach = Element.prototype.attachShadow;
      Element.prototype.attachShadow = function (o) {
        return (window.__sr = attach.call(this, { ...o, mode: 'open' }));
      };
    });
    await page.addScriptTag({ content: game });
    await page.waitForFunction(() => window.__browsiege?.debug()?.mode === 'play');
    const bad = [];
    const look = async (name, pic = true) => {
      await sleep(120);
      const found = await page.evaluate((zh) => {
        const res = [];
        for (const e of window.__sr.querySelectorAll('.root *')) {
          if (e.localName === 'style' || !e.getClientRects().length || ![...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())) continue;
          const text = e.textContent.slice(0, 60);
          const r = e.getBoundingClientRect();
          if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') res.push('cut off: ' + text);
          if (r.left < 0 || r.right > innerWidth + 1 || r.top < 0 || r.bottom > innerHeight + 1) res.push('off screen: ' + text);
          for (let p = e.parentElement; p; p = p.parentElement) {
            const q = p.getBoundingClientRect();
            if (p.matches('.panel,.box,.card') && (r.right > q.right + 1 || r.bottom > q.bottom + 1)) res.push('outside its box: ' + text);
          }
        }
        // Panels of the HUD must not cover each other.
        const p = [...window.__sr.querySelectorAll('.tl,.tr,.mission,.dm,.hp,.clock,.arms,.prompt,.map')].filter((e) => e.getClientRects().length).map((e) => [e.className, e.getBoundingClientRect()]);
        p.forEach(([a, x], i) => p.slice(i + 1).forEach(([b, y]) => {
          if (x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom) res.push(`overlap: ${a} / ${b}`);
        }));
        if (zh) return res;
        // Text of the page itself is Chinese in this fixture, so only fixed labels count.
        for (const e of window.__sr.querySelectorAll('.k,.tagline,.opts div,.dim,.name,.about,.lead,.act,.notes div')) if (e.getClientRects().length && /\p{Script=Han}/u.test(e.textContent.replace('中文', ''))) res.push('Chinese: ' + e.textContent.slice(0, 40));
        return res;
      }, l === 'zh');
      bad.push(...found.map((f) => `${name}: ${f}`));
      if (pic) await page.screenshot({ path: `${out}/lang-${l}-${name}.png`, caret: 'initial' });
    };
    const key = async (...ks) => {
      for (const k of ks) {
        await page.keyboard.press(k);
        await sleep(90);
      }
    };
    await look('help');
    await key('KeyE');
    await page.waitForFunction(() => window.__browsiege.debug().missions.some((m) => m.state === 'offered'));
    await look('offer', false);
    await key('KeyT');
    await look('job');
    await key('KeyE');
    // Every kind of prompt, and the objective of every job.
    const spots = await page.evaluate(() => {
      const b = window.__browsiege.world.blocks;
      return ['vault', 'facility', 'portal'].map((k) => b.find((x) => x.kind === k && x.alive && x.w > 30)).map((x) => [x.x + x.w / 2, x.y + x.h + x.wall + 12]);
    });
    for (const [i, s] of spots.entries()) {
      await page.evaluate(([x, y]) => window.__browsiege.cheat('tp', x, y), s);
      await sleep(250);
      await look('prompt' + i, i === 0);
    }
    await page.evaluate(() => {
      const g = window.__browsiege;
      g.cheat('ammo', 0, 40);
      g.player.weapon = 2;
      g.cheat('heat', 3.2);
    });
    const n = await page.evaluate(() => window.__browsiege.missions.list.length);
    for (let i = 0; i < n; i++) {
      await page.evaluate((k) => {
        const m = window.__browsiege.missions;
        m.cur = k;
        m.list[k].state = 'offered';
        m.accept();
      }, i);
      await look('objective' + i, i === 0);
    }
    await key('Escape');
    await look('menu');
    if (l !== 'zh') {
      // Switch to Chinese and back in the middle of a job.
      const before = await page.evaluate(() => JSON.stringify([window.__browsiege.debug().missions, window.__browsiege.debug().objective]));
      await key('KeyC');
      await look('city-heroes');
      await key('KeyQ');
      await look('city-heroes-2');
      await key('Escape');
      await key('KeyL');
      await look('languages', false);
      await key('Digit1');
      await sleep(100);
      const zh = await page.evaluate(() => window.__sr.querySelector('.dialog').textContent + window.__browsiege.debug().missions[0].title);
      check(`${l}: switches to Chinese on the spot`, zh.includes('继续游戏') && zh.includes('中文') && /\p{Script=Han}$/u.test(zh));
      await key('KeyL', { fr: 'Digit3', en: 'Digit2', de: 'Digit4', pt: 'Digit5' }[l]);
      await sleep(100);
      check(`${l}: and back to the same jobs`, (await page.evaluate(() => JSON.stringify([window.__browsiege.debug().missions, window.__browsiege.debug().objective]))) === before);
    }
    await key('KeyB');
    // Every hero once.
    for (let i = 0; i < 72; i++) {
      await look('tide-heroes' + (i || ''), i === 5);
      await key('ArrowRight');
    }
    await key('ArrowLeft');
    await key('KeyE');
    await look('tide-pick');
    await key('Digit3');
    await page.evaluate(() => {
      const t = window.__browsiege.layer;
      t.arms = [{ id: 'shield', level: 2, cd: 0 }, { id: 'pistol', level: 2, cd: 0 }];
      t.bytes = 300;
      for (let i = 0; i < 4; i++) t.addFoe('banner', 300 + i * 200, scrollY + 260 + i * 60);
    });
    await sleep(100);
    await look('tide-fight');
    await page.evaluate(() => { const t = window.__browsiege.layer; t.boosts.damage = 2; t.boosts.maxHp = 1; t.boosts.regen = 1; t.boosts.haste = 1; t.hp = 100; t.left = 0.03; });
    await sleep(1500);
    // Every card once.
    for (let i = 0; i < 3; i++) {
      await look('tide-shop' + (i || ''), i === 0);
      await key('KeyR');
    }
    await page.evaluate(() => window.__browsiege.layer.finish(false));
    await look('tide-end', false);
    // The boss with its words, the screen after it, and endless mode.
    await key('KeyR');
    await key('KeyE');
    await sleep(60);
    await key('Digit2');
    await page.evaluate(() => { const t = window.__browsiege.layer; t.hp = t.maxHp = 9999; t.wave = 29; t.startWave(); });
    await sleep(3600);
    await look('tide-boss');
    await page.evaluate(() => window.__browsiege.layer.finish(true));
    await look('tide-won');
    await key('KeyC');
    await look('tide-endless-shop', false);
    await key('KeyE');
    await sleep(100);
    await look('tide-endless', false);
    check(`${l}: every screen fits`, !bad.length, [...new Set(bad)].join('\n      '));
    await page.close();
  }
} finally {
  await browser.close();
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
