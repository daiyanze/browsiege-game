// The heroes of the popup tide: choosing one, how it looks, and what each does by itself.
// The clock is moved by hand and nobody carries a weapon, so only the hero can do damage.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = resolve('test/out');
mkdirSync(out, { recursive: true });
let failures = 0;
const check = (name, ok, extra = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
};
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1360, height: 820 } });
  page.on('pageerror', (e) => check('no page errors', false, e.message));
  page.on('console', (m) => m.type() === 'error' && check('no console errors', false, m.text()));
  await page.goto(pathToFileURL(resolve('test/fixtures/article.html')).href);
  await page.addScriptTag({ content: readFileSync('dist-test/game.js', 'utf8') });
  await page.waitForFunction(() => window.__browsiege?.debug()?.mode === 'play');

  const pick = await page.evaluate(() => {
    const g = window.__browsiege;
    if (g.dialogState) g.close();
    cancelAnimationFrame(g.raf);
    g.audio.muted = true;
    g.startTide();
    const t = g.layer;
    const step = (secs) => { for (let i = Math.round(secs * 60); i > 0; i--) { g.updateParticles(1 / 60); t.update(1 / 60); } };
    const press = (k) => { g.input.pressed.add(k); t.update(1 / 60); g.input.pressed.clear(); };
    const look = () => g.renderer.sprites.playerArt;
    // An empty stage: this hero, no foes, no weapons, no cover.
    const stage = (hero, wave = 1) => {
      t.restart();
      t.pickHero(hero);
      t.startRun('pistol');
      t.wave = wave - 1;
      t.startWave();
      t.queue = [];
      t.arms = [];
      t.left = 1e6;
      t.graceT = 1e6;
      for (const b of g.world.blocks) if (b.solid && t.onScreen(b)) t.damageBlock(b, 1e6, 0, 1, false);
      g.player.x = t.area.x + t.area.w / 2;
      g.player.y = t.area.y + 480;
      return g.player;
    };
    window.kit = { g, t, step, press, look, stage };
    const r = { cards: t.ui.hot.filter((h) => h.key.startsWith('Digit')).length, looks: [], hp: [] };
    for (const k of ['Digit1', 'Digit2', 'Digit3', 'Digit4']) {
      press(k);
      r.looks.push(look());
      r.hp.push(t.maxHp);
      r.step = t.ui.hot.map((h) => h.key).join();
      press('Escape');
    }
    r.own = r.looks[0] === g.art;
    r.different = new Set(r.looks).size;
    r.sizes = r.looks.map((a) => a.frames.length >= 16 && a.frames.every((f) => f.length === a.h && f.every((row) => row.length === a.w)));
    delete r.looks;
    r.back = t.phase === 'pick' && t.ui.hot.length;
    return r;
  });
  check('four heroes to choose from, and a way back from the weapons', pick.cards === 4 && pick.step === 'Digit1,Digit2,Digit3,Escape' && pick.back === 5, JSON.stringify(pick));
  check('everyone has a look of their own, and the badger wears the player\'s', pick.own && pick.different === 4 && pick.sizes.every(Boolean));
  check('health differs', pick.hp[0] === 100 && pick.hp[1] > 100 && pick.hp[2] < 100 && pick.hp[3] < 100, pick.hp.join());

  const run = (fn) => page.evaluate(`(() => { const { g, t, step, press, look, stage } = window.kit; return (${fn})(); })()`);
  // Foes that stand still and hit nobody.
  const badger = await run(() => {
    const p = stage('badger');
    const f = t.addFoe('cookie', p.x + 40, p.y);
    f.cd = 99;
    step(4);
    return f.hp === f.maxHp;
  });
  check('the badger only has weapons', badger);

  const croc = await run(() => {
    const p = stage('croc');
    const far = Object.assign(t.addFoe('cookie', p.x - 300, p.y), { hp: 1e6, maxHp: 1e6, lagT: 99 });
    const big = Object.assign(t.addFoe('cookie', p.x + 45, p.y), { hp: 1e6, maxHp: 1e6 });
    step(1);
    const once = 1e6 - big.hp;
    const pose = g.time - p.swingT < 0.4;
    step(3);
    const more = (1e6 - big.hp) / once;
    big.dead = true;
    t.hp = 50;
    t.addFoe('popup', p.x + 40, p.y);
    step(2);
    return { once, pose, more, far: far.hp === 1e6, healed: t.hp - 50, kills: t.kills };
  });
  check('the crocodile bites whoever is close, again and again', croc.once >= 30 && croc.pose && croc.more === 3 && croc.far, JSON.stringify(croc));
  check('and heals by finishing one', croc.healed > 0 && croc.kills === 1);

  const fox = await run(() => {
    const p = stage('fox');
    const near = Object.assign(t.addFoe('cookie', p.x + 150, p.y), { hp: 1e6, maxHp: 1e6 });
    const far = Object.assign(t.addFoe('video', p.x + 290, p.y), { hp: 1e6, maxHp: 1e6 });
    const from = Math.hypot(far.x - p.x, far.y - p.y);
    let least = 1e9;
    for (let i = 0; i < 110; i++) {
      step(1 / 60);
      least = Math.min(least, Math.hypot(far.x - p.x, far.y - p.y));
    }
    const r = { from, least, held: far.lagT > 0, hurt: far.hp < 1e6, swept: near.hp < 1e6 };
    stage('fox');
    const bomb = Object.assign(t.addFoe('timer', p.x + 250, p.y), { hp: 1e6, maxHp: 1e6 });
    const wheel = Object.assign(t.addFoe('wheel', p.x - 250, p.y), { hp: 1e6, maxHp: 1e6 });
    const x = wheel.x;
    step(1.7);
    return { ...r, bomb: bomb.hp === 1e6, wheel: wheel.hp < 1e6 && Math.abs(wheel.x - x) < 90 };
  });
  check('the fox pulls the farthest one in and hits those in the way', fox.from > 280 && fox.least < 60 && fox.held && fox.hurt && fox.swept, JSON.stringify(fox));
  check('it leaves bombs alone and only scratches the heavy ones', fox.bomb && fox.wheel);

  const roo = await run(() => {
    const p = stage('kangaroo');
    step(3);
    const idle = t.act.clones.length;
    const f = Object.assign(t.addFoe('cookie', p.x + 220, p.y), { hp: 1e6, maxHp: 1e6 });
    step(0.1);
    const made = t.act.clones.length;
    step(3);
    const hurt = 1e6 - f.hp;
    let drawn = 0;
    t.act.standing(() => drawn++);
    f.dead = true;
    step(4);
    return { idle, made, hurt, drawn, left: t.act.clones.length };
  });
  check('the kangaroo copies itself when there is someone to fight', !roo.idle && roo.made === 1 && roo.hurt > 20 && roo.drawn > 0 && !roo.left, JSON.stringify(roo));

  // Both survive the whole range of waves without touching what is not theirs.
  const grow = await run(() => ['croc', 'fox', 'kangaroo'].map((h) => [1, 9].map((w) => {
    const p = stage(h, w);
    const f = Object.assign(t.addFoe('cookie', p.x + (h === 'croc' ? 45 : 150), p.y), { hp: 1e6, maxHp: 1e6 });
    step(1.7);
    return 1e6 - f.hp;
  })));
  check('their own attacks keep up with the waves', grow.every(([a, b]) => a > 0 && b > a * 1.5), JSON.stringify(grow));

  const left = await run(() => {
    stage('fox');
    const worn = look() !== g.art;
    g.leaveTide();
    return worn && look() === g.art;
  });
  check('back in the city everyone looks as before', left);
} finally {
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
