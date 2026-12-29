// Films the card game for its card on the website: eight seconds of one hand, and a still.
// node tools/partners/film.mjs <folder> [language], after `node build.mjs --partners`. Needs ffmpeg.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [to, only] = process.argv.slice(2);
const FPS = 24;
const STILL = '0110';
const CAST = ['badger', 'elephant', 'capybara', 'kangaroo'];
mkdirSync(to, { recursive: true });
const browser = await chromium.launch();
await Promise.all((only ? [only] : ['zh', 'en', 'fr', 'de', 'pt']).map(async (lang) => {
  const file = resolve(`dist-partners/film-${lang}.html`);
  writeFileSync(file, readFileSync('dist-partners/index.html', 'utf8').replace('lang="zh-CN"', `lang="${lang}" data-hall="games.html"`));
  // A card is small, so the film is taken from a small table and drawn larger.
  const page = await browser.newPage({ viewport: { width: 816, height: 492 }, deviceScaleFactor: 4 / 3 });
  await page.goto(`file://${file}`);
  await page.addStyleTag({ content: '#bar>button{visibility:hidden}#my{display:none!important}#pile{--c:92px!important}#pile em{font-size:19px!important}' });
  // The hand is laid out for the film: a run upon a run shows who my partner is, then two bombs.
  await page.evaluate((CAST) => {
    const p = partners;
    const cards = (t) => t.split(' ').map((x) => ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'].indexOf(x.slice(0, -1)) * 4 + 'hdsc'.indexOf(x.slice(-1)));
    const hands = ['9d 10d Jc Qs Kh 2s 2h Kc 4d 4h', '6h 7d 8s 9c 10s 5h 5s 5c 3c 3d Qd', '7h 8c 9s 10h Jd Ah As Ac 3s 6s Qh', 'Ks 8h 8d 7c 6d 4s Qc Js'].map(cards);
    window.plan = ['6h 7d 8s 9c 10s', '7h 8c 9s 10h Jd', '', '9d 10d Jc Qs Kh', '5h 5s 5c', 'Ah As Ac', '', ''].map((t) => (t ? { do: 'play', cards: cards(t) } : { do: 'no' }));
    document.getElementById('start').click();
    p.film();
    const g = p.Game.of(hands, 1);
    while (g.s.phase !== 'play') g.act(g.s.ask, { do: 'no' });
    p.set(g, CAST);
    p.act(1, window.plan.shift());
  }, CAST);
  await page.waitForTimeout(700);
  const frames = `/tmp/partners-film-${lang}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  let held = 0;
  for (let n = 0; n < FPS * 8; n++) {
    held = await page.evaluate(([dt, held]) => {
      const p = partners;
      const { s } = p.game;
      if (!p.resting) { p.frame(dt); return 0; }
      const next = window.plan[0];
      if (!next) return 0;
      // My own cards rise first, then go.
      if (s.ask === 0 && next.cards && held === 8) p.choose(next.cards);
      if (held >= (s.ask === 0 ? 24 : 5)) { p.act(s.ask, next); window.plan.shift(); return 0; }
      return held + 1;
    }, [1 / FPS, held]);
    await page.screenshot({ path: `${frames}/${String(n).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 92, animations: 'allow' });
  }
  await page.close();
  rmSync(file);
  const run = (...a) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' }); if (r.status) process.exit(1); };
  run('-framerate', `${FPS}`, '-i', `${frames}/%04d.jpg`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${to}/partners-${lang}.mp4`);
  run('-i', `${frames}/${STILL}.jpg`, '-c:v', 'libwebp', '-quality', '82', `${to}/partners-${lang}.webp`);
}));
await browser.close();
