// The later waves of the popup tide: every foe's trick, the elite, the boss, the new weapons
// and boosts, and endless mode. The clock is stepped by hand, so a whole run takes seconds.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = resolve('test/out');
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
let failures = 0;
const check = (name, ok, extra = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
};
const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1360, height: 820 } });
page.on('pageerror', (e) => check('no page errors', false, e.message));
page.on('console', (m) => m.type() === 'error' && check('no console errors', false, m.text()));

try {
  await page.goto(pathToFileURL(resolve('test/fixtures/article.html')).href);
  const raw = await page.evaluate(() => document.body.outerHTML);
  await page.addScriptTag({ content: readFileSync('dist-test/game.js', 'utf8') });
  await page.waitForFunction(() => window.__browsiege?.debug()?.mode === 'play');
  await page.evaluate(() => {
    const g = window.__browsiege;
    g.close();
    cancelAnimationFrame(g.raf);
    g.audio.muted = true;
    g.startTide();
    const t = g.layer;
    const step = (secs) => {
      for (let i = Math.round(secs * 60); i > 0; i--) {
        g.updateParticles(1 / 60);
        t.update(1 / 60);
      }
    };
    const press = (k) => {
      g.input.pressed.add(k);
      t.update(1 / 60);
      g.input.pressed.clear();
    };
    // An empty stage in the middle of the screen: wave n, no foes, no weapons, no cover.
    const stage = (n, arms = []) => {
      t.reset();
      t.startRun('pistol');
      t.wave = n - 1;
      t.startWave();
      t.queue = [];
      t.arms = arms.map((id) => ({ id, level: 1, cd: 0 }));
      t.left = 1e6;
      t.graceT = 0;
      t.hp = t.maxHp = 1000;
      for (const b of g.world.blocks) if (b.solid && t.onScreen(b)) t.damageBlock(b, 1e6, 0, 1, false);
      const a = t.area;
      g.player.x = a.x + a.w / 2;
      g.player.y = a.y + 480;
      return g.player;
    };
    window.kit = { g, t, step, press, stage };
  });
  const run = (fn) => page.evaluate(`(() => { const { g, t, step, press, stage } = window.kit; return (${fn})(); })()`);

  const timer = await run(() => {
    const p = stage(4);
    t.addFoe('timer', p.x + 60, p.y);
    const near = t.addFoe('popup', p.x + 90, p.y);
    near.cd = 99;
    step(1);
    const before = [t.hp, t.foes[0].state];
    step(2.6);
    return { before, hp: t.hp, foes: t.foes.length, kills: t.kills };
  });
  check('a countdown blows up after 3 s and takes popups along', timer.before[0] === 1000 && timer.before[1] === 'aim' && timer.hp < 1000 && timer.foes === 0 && timer.kills === 1, JSON.stringify(timer));

  const cookie = await run(() => {
    const p = stage(5);
    t.hit(t.addFoe('cookie', p.x + 300, p.y), 1e5, 0);
    step(0.1);
    return t.foes.map((f) => f.kind).join();
  });
  check('a cookie breaks into three crumbs', cookie === 'crumb,crumb,crumb', cookie);

  const video = await run(() => {
    const p = stage(6);
    t.addFoe('video', p.x + 290, p.y).fireT = 0.7;
    step(0.75);
    const shots = t.balls.length;
    // Straight at the player, first in the open, then with a shield, then behind a picture.
    const shoot = () => {
      t.foes = [];
      t.balls = [];
      t.graceT = 0;
      const hp = t.hp;
      for (let i = 0; i < 12; i++) t.balls.push({ x: p.x + 150 + i * 16, y: p.y, vx: 150, vy: 0, life: 9, dmg: 8 });
      for (const b of t.balls) b.vx = -150;
      step(2.6);
      return hp - t.hp;
    };
    const open = shoot();
    t.arms = [{ id: 'shield', level: 3, cd: 0 }];
    const shield = shoot();
    t.arms = [];
    const b = g.world.blocks.find((k) => k.kind === 'building' && !k.flat && t.onScreen(k));
    g.mend();
    p.x = b.x - 30;
    p.y = b.y + b.wall + b.h / 2;
    t.graceT = 0;
    const hp = t.hp;
    const wall = b.hp;
    t.balls = [{ x: b.x + b.w + 20, y: p.y, vx: -200, vy: 0, life: 9, dmg: 8 }];
    step(3);
    return { shots, open, shield, cover: hp - t.hp, worn: b.hp < wall };
  });
  check('a video fires a ring of bullets', video.shots === 12, `${video.shots}`);
  check('shields stop bullets', video.open > 0 && video.shield < video.open, `open ${video.open}, shield ${video.shield}`);
  check('cover stops bullets and wears', video.cover === 0 && video.worn, JSON.stringify(video));

  const captcha = await run(() => {
    const p = stage(7);
    const walk = () => {
      const x = p.x;
      g.input.keys.add('KeyA');
      step(0.2);
      g.input.keys.clear();
      return x - p.x;
    };
    const free = walk();
    t.addFoe('captcha', p.x + 230, p.y).fireT = 0.01;
    step(1);
    const slow = walk();
    return { zones: t.zones.length, free, slow };
  });
  check('a captcha slows the player down', captcha.zones === 1 && captcha.slow < captcha.free * 0.6, JSON.stringify(captcha));

  const wheel = await run(() => {
    const got = [];
    for (const prize of [0, 1, 2]) {
      const p = stage(5);
      const f = t.addFoe('wheel', p.x + 400, p.y);
      Object.assign(f, { state: 'aim', t: 0.1, prize });
      step(0.12);
      got.push(prize === 0 ? t.balls.length : prize === 1 ? t.warns.length : g.pickups.length);
    }
    const p = stage(5);
    t.hit(t.addFoe('wheel', p.x + 400, p.y), 1e6, 0);
    const spec = stage(5) && t.phase;
    return { got, spec };
  });
  check('the wheel gives bullets, popups or bytes', wheel.got[0] === 16 && wheel.got[1] === 5 && wheel.got[2] === 6, JSON.stringify(wheel.got));

  const boss = await run(() => {
    const p = stage(10, ['pistol']);
    const f = t.addFoe('boss', p.x, t.area.y + 285);
    const r = { max: f.maxHp };
    step(4);
    r.guard = f.maxHp - f.hp;
    r.balls = t.balls.length;
    t.hit(f, 500, 0);
    r.guarded = f.maxHp - f.hp;
    step(2);
    r.state = f.state;
    step(3);
    r.open = f.maxHp - f.hp;
    f.hp = f.maxHp * 0.4;
    f.state = 'guard';
    f.t = 0.65;
    step(0.2);
    r.trick = f.t;
    r.phase = t.phase;
    r.money = g.profile.money;
    t.earned = 300;
    f.state = 'open';
    f.t = 5;
    t.hit(f, 1e6, 0);
    step(1.5);
    r.end = t.phase;
    r.paid = g.profile.money - r.money;
    r.reward = Math.floor(t.earned / 10);
    return r;
  });
  check('nothing hurts the boss while its ad counts down', boss.guard === 0 && boss.guarded === 0 && boss.balls > 0, JSON.stringify(boss));
  check('it can be hurt once the ad can be skipped', boss.state === 'open' && boss.open > 0);
  check('past half health the countdown jumps up once', boss.trick > 2);
  check('beating it wins the run', boss.end === 'end' && boss.paid === boss.reward, `paid ${boss.paid} of ${boss.reward}`);
  await page.waitForTimeout(100);
  await page.screenshot({ path: `${out}/47-won.png`, caret: 'initial' });

  const endless = await run(() => {
    const m = g.profile.money;
    press('KeyC');
    const shop = t.phase;
    press('KeyE');
    const r = { shop, wave: t.wave + 1, phase: t.phase, waiting: t.queue.length, label: document.querySelector('[data-browsiege]') ? 1 : 0 };
    const earned = Math.floor(t.earned / 10);
    t.earned += 50;
    t.hp = 1;
    t.graceT = 0;
    t.boosts.dodge = 0;
    t.hurt(9);
    step(2);
    return { ...r, end: t.phase, more: g.profile.money - m, want: Math.floor(t.earned / 10) - earned };
  });
  check('endless mode goes on with wave 11', endless.shop === 'shop' && endless.wave === 11 && endless.phase === 'fight' && endless.waiting > 30, JSON.stringify(endless));
  check('only what was earned since is paid', endless.end === 'end' && endless.more === endless.want, `${endless.more}/${endless.want}`);

  const late = await run(() => {
    const bad = [];
    for (let n = 11; n <= 30; n++) {
      stage(n);
      t.startWave();
      if (!t.queue.length || !Number.isFinite(t.queue[0].at)) bad.push(n);
      if (n % 10 === 0 && !t.queue.some((q) => q.kind === 'boss')) bad.push('boss' + n);
    }
    return bad.join();
  });
  check('waves 11 to 30 can be made', late === '', late);

  const arms = await run(() => {
    const r = {};
    for (const id of ['rocket', 'spread', 'dart']) {
      const p = stage(6, [id]);
      // Three in a line and one far to the side.
      for (const [dx, dy] of [[110, 0], [150, 20], [160, -20], [-600, 0]]) Object.assign(t.addFoe('cookie', p.x + dx, p.y + dy), { hp: 1e5, maxHp: 1e5 });
      step(1.6);
      r[id] = t.foes.map((f) => Math.round(1e5 - f.hp));
    }
    const p = stage(6, ['pistol']);
    Object.assign(t.addFoe('cookie', p.x + 200, p.y), { hp: 1e5 });
    t.boosts.multi = 2;
    step(1 / 60);
    r.multi = t.shots.length;
    t.boosts.multi = 0;
    return r;
  });
  check('rockets and darts hit groups, the shotgun hits hard up close', ['rocket', 'dart'].every((id) => arms[id].slice(0, 3).every((n) => n > 0) && arms[id][3] === 0) && arms.spread[0] >= 24 && arms.spread[3] === 0, JSON.stringify(arms));
  check('more tabs, more shots', arms.multi === 3, `${arms.multi}`);

  // Bought in the shop with a key, as a player would, then left to fight alone.
  const bought = await run(() => {
    const r = {};
    for (const id of ['hammer', 'pistol', 'shield', 'rocket', 'spread', 'dart']) {
      stage(3);
      t.phase = 'shop';
      t.bytes = 99;
      t.wares = [{ what: { weapon: id }, price: 20, sold: false }];
      t.drawShop();
      press('Digit1');
      const cards = g.hud.root.querySelectorAll('.card .art canvas').length;
      press('KeyE');
      t.queue = [];
      t.hp = t.maxHp = 1e6;
      const p = g.player;
      // With nobody else on the field, whatever stands next to the player is the weapon.
      let drawn = 0;
      step(0.05);
      t.standing((x, y) => (Math.hypot(x - p.x, y - p.y) < 60 ? drawn++ : 0));
      const f = Object.assign(t.addFoe('cookie', p.x + 50, p.y), { hp: 1e6, maxHp: 1e6 });
      step(3);
      r[id] = [Math.round(1e6 - f.hp), drawn, cards, g.hud.root.querySelectorAll('.arms canvas').length];
    }
    return r;
  });
  check('every weapon bought fights, is seen beside the player, and has its picture', Object.values(bought).every(([dmg, drawn, card, slot]) => dmg > 0 && drawn > 0 && card === 1 && slot === 1), JSON.stringify(bought));

  const boosts = await run(() => {
    const p = stage(1);
    const lose = () => {
      t.graceT = 0;
      const hp = t.hp;
      t.hurt(20);
      return hp - t.hp;
    };
    const plain = lose();
    t.boosts.armor = 5;
    const armor = lose();
    t.boosts.armor = 0;
    t.boosts.dodge = 5;
    let miss = 0;
    for (let i = 0; i < 400; i++) if (lose() === 0 && t.hp > 0) miss++, (t.hp = 1000);
      else t.hp = 1000;
    t.boosts.dodge = 0;
    t.boosts.crit = 6;
    const f = Object.assign(t.addFoe('cookie', p.x + 300, p.y), { hp: 1e6 });
    let crits = 0;
    for (let i = 0; i < 400; i++) {
      const hp = f.hp;
      t.hit(f, 10, 0);
      if (hp - f.hp === 20) crits++;
    }
    g.particles.length = 0;
    // Bought out boosts are no longer offered, and a fifth weapon has no slot.
    for (const id of ['haste', 'crit', 'multi', 'regen', 'armor', 'dodge', 'speed', 'range', 'magnet', 'calm']) t.boosts[id] = 9;
    let offered = '';
    t.arms = ['hammer', 'pistol', 'shield'].map((id) => ({ id, level: 3, cd: 0 }));
    for (let i = 0; i < 30; i++) {
      t.stock();
      for (const w of t.wares) if (w.what.boost && !['damage', 'maxHp'].includes(w.what.boost)) offered += w.what.boost;
    }
    t.phase = 'shop';
    t.bytes = 999;
    t.wares = ['rocket', 'spread'].map((weapon) => ({ what: { weapon }, price: 20, sold: false }));
    t.buy(0);
    t.buy(1);
    return { plain, armor, miss, crits, offered, arms: t.arms.length, bytes: t.bytes };
  });
  check('the paywall halves damage at most', boosts.plain === 20 && boosts.armor === 10, JSON.stringify(boosts));
  check('dodging and critical hits come at the stated rate', Math.abs(boosts.miss / 400 - 0.4) < 0.1 && Math.abs(boosts.crits / 400 - 0.6) < 0.1);
  check('the shop respects limits and slots', boosts.offered === '' && boosts.arms === 4 && boosts.bytes === 979);

  // The heaviest moment: a full arena, all weapons and a boss.
  const cost = await run(() => {
    const p = stage(10, ['pistol', 'rocket', 'spread', 'dart']);
    for (const a of t.arms) a.level = 3;
    t.boosts.multi = 3;
    t.addFoe('boss', p.x, t.area.y + 285).state = 'open';
    const kinds = ['popup', 'video', 'captcha', 'timer', 'cookie', 'note'];
    for (let i = 0; i < 59; i++) Object.assign(t.addFoe(kinds[i % 6], t.area.x + 80 + (i % 12) * 105, t.area.y + 140 + Math.floor(i / 12) * 130), { hp: 1e7, maxHp: 1e7 });
    t.hp = t.maxHp = 1e6;
    step(3);
    const t0 = performance.now();
    step(5);
    return { ms: (performance.now() - t0) / 300, foes: t.foes.length, balls: t.balls.length };
  });
  check('a full arena costs less than 2 ms of rules a frame', cost.ms < 2 && cost.foes >= 45, JSON.stringify(cost));

  await run(() => {
    g.leaveTide();
    g.exit();
  });
  await page.waitForTimeout(400);
  const end = await page.evaluate(() => ({ nodes: document.querySelectorAll('[data-browsiege]').length, html: document.body.outerHTML }));
  check('quitting restores the page exactly', end.nodes === 0 && end.html === raw);
} finally {
  await browser.close();
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
