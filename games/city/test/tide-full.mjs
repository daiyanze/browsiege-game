// The later waves of the popup tide: every foe's trick, the elite, the boss, the new weapons
// and boosts, and endless mode. The clock is stepped by hand, so a whole run takes seconds.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = resolve('dist/out');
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
  await page.goto(pathToFileURL(resolve('games/city/test/fixtures/article.html')).href);
  const raw = await page.evaluate(() => document.body.outerHTML);
  await page.addScriptTag({ content: readFileSync('dist/extension-test/game.js', 'utf8') });
  await page.waitForFunction(() => window.__browsiege?.debug()?.mode === 'play');
  await page.evaluate(() => {
    const g = window.__browsiege;
    g.close();
    g.loop.stop();
    g.audio.muted = true;
    g.startTide();
    const t = g.layer;
    const step = (secs) => {
      for (let i = Math.round(secs * 60); i > 0; i--) {
        g.bits.clear();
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
    const p = stage(30, ['pistol']);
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
  check('endless mode goes on with wave 31', endless.shop === 'shop' && endless.wave === 31 && endless.phase === 'fight' && endless.waiting > 30, JSON.stringify(endless));
  check('only what was earned since is paid', endless.end === 'end' && endless.more === endless.want, `${endless.more}/${endless.want}`);

  const late = await run(() => {
    const bad = [];
    for (let n = 11; n <= 40; n++) {
      stage(n);
      t.startWave();
      if (!t.queue.length || !Number.isFinite(t.queue[0].at)) bad.push(n);
      if (n % 10 === 0 && !t.queue.some((q) => ['boss', 'setupWizard', 'popKing', 'trapSub', 'dataHall', 'lockGang'].includes(q.kind))) bad.push('boss' + n);
    }
    return bad.join();
  });
  check('waves 11 to 40 can be made', late === '', late);

  const crowd = await run(() => {
    const most = [1, 10, 30, 40].map((n) => {
      stage(n);
      t.startWave();
      for (let i = 0; i < 300; i++) t.queue.push({ at: 0, kind: 'popup' });
      t.queue.sort((p, q) => p.at - q.at);
      let peak = 0;
      t.hp = t.maxHp = 1e9;
      for (let i = 0; i < 240; i++) {
        step(1 / 60);
        peak = Math.max(peak, t.foes.length);
      }
      return peak;
    });
    stage(25);
    t.startWave();
    return { most, special: t.queue.filter((q) => ['spamStorm', 'botNet'].includes(q.kind)).length };
  });
  check('more foes at once in the later waves, and never more than allowed', crowd.most[0] === 60 && crowd.most[1] <= 60 && crowd.most[2] === 120 && crowd.most[3] === 120 && crowd.special === 1, JSON.stringify(crowd));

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

  const second = await run(() => {
    const r = {};
    const put = (p, spots, o = {}) => spots.map(([dx, dy]) => Object.assign(t.addFoe('cookie', p.x + dx, p.y + dy), { hp: 1e5, maxHp: 1e5, ...o }));
    const lost = (fs) => fs.map((f) => Math.round((f.maxHp - f.hp) * 10) / 10);
    let p = stage(6, ['loadBeam']);
    let fs = put(p, [[110, 0], [180, 5], [260, -5], [120, 120], [-150, 0]]);
    step(0.05);
    r.beam = lost(fs);
    p = stage(6, ['pinMine']);
    put(p, [[600, 0]]);
    step(0.1);
    r.pins = t.pins.length;
    fs = put(p, [[0, 0], [40, 0], [150, 0]]);
    step(0.2);
    r.early = lost(fs)[0];
    step(0.3);
    r.pin = [...lost(fs), t.pins.length];
    p = stage(6, ['pinMine']);
    put(p, [[600, 0]]);
    for (let i = 0; i < 60; i++) {
      step(0.4);
      t.foes[0].x = p.x + 600;
    }
    r.most = t.pins.length;
    p = stage(6, ['webCrawler']);
    [fs] = [put(p, [[330, 0]])];
    step(2.5);
    r.crawl = [lost(fs)[0] > 0, t.bugs.length];
    t.arms[0].level = 3;
    step(0.1);
    r.crawl.push(t.bugs.length);
    p = stage(6, ['wifiRouter']);
    fs = put(p, [[70, 0], [-90, 0], [0, 60], [300, 0]]);
    step(0.05);
    r.ring = lost(fs);
    p = stage(6, ['scrollSaw']);
    fs = put(p, [[45, 0], [200, 0]]);
    step(0.5);
    r.saw = [lost(fs)[0] >= 13, lost(fs)[1]];
    p = stage(6, ['lagGun']);
    fs = put(p, [[200, 0]]);
    step(0.6);
    const from = fs[0].x;
    fs[0].vx = fs[0].vy = 0;
    fs[0].lagT = 9;
    t.arms = [];
    t.shots = [];
    step(0.5);
    const slow = Math.abs(fs[0].x - from);
    fs[0].lagT = 0;
    const mid = fs[0].x;
    step(0.5);
    r.lag = [lost(fs)[0] > 0, +(slow / Math.abs(fs[0].x - mid)).toFixed(2)];
    // Levels show as colours: three different pictures and slots.
    const looks = new Set();
    for (const level of [1, 2, 3]) {
      t.arms = [{ id: 'hammer', level, cd: 0 }];
      step(1 / 60);
      looks.add(getComputedStyle(g.hud.root.querySelector('.arms>div')).borderBottomColor + g.hud.root.querySelectorAll('.arms .pips i').length);
    }
    r.looks = [...looks];
    return r;
  });
  check('the beam goes through a whole line', second.beam.slice(0, 3).every((n) => n > 0) && !second.beam[3] && !second.beam[4], second.beam.join());
  check('a pin is sharp after a moment and takes the neighbours along', second.pins === 1 && second.early === 0 && second.pin[0] > 0 && second.pin[1] > 0 && second.pin[2] === 0 && second.pin[3] === 0 && second.most <= 8, JSON.stringify([second.pin, second.most]));
  check('the crawler hunts alone, two at level 3', second.crawl.join() === 'true,1,2', second.crawl.join());
  check('the router hits all around', second.ring.slice(0, 3).every((n) => n > 0) && !second.ring[3], second.ring.join());
  check('the saw bites fast and only close by', second.saw[0] && second.saw[1] === 0, second.saw.join());
  check('lag halves the speed', second.lag[0] && Math.abs(second.lag[1] - 0.5) < 0.08, second.lag.join());
  check('each weapon level has its colour and its pips', second.looks.length === 3 && second.looks.every((l, i) => l.endsWith(')' + (i + 1))), second.looks.join(' '));

  // Bought in the shop with a key, as a player would, then left to fight alone.
  const bought = await run(() => {
    const r = {};
    for (const id of Object.keys(t.rules.weapons)) {
      stage(3);
      t.phase = 'shop';
      t.bytes = 99;
      t.wares = [{ what: { weapon: id }, price: 20, full: 20, sold: false }];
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
    g.bits.clear();
    // Bought out boosts are no longer offered, and a third weapon has no slot.
    for (const id in t.boosts) if (!['damage', 'maxHp'].includes(id)) t.boosts[id] = 9;
    let offered = '';
    t.arms = ['hammer', 'pistol', 'shield'].map((id) => ({ id, level: 3, cd: 0 }));
    for (let i = 0; i < 30; i++) {
      t.stock();
      for (const w of t.wares) if (w.what.boost && !['damage', 'maxHp'].includes(w.what.boost)) offered += w.what.boost;
    }
    t.boosts.dockStation = 0;
    t.arms.pop();
    t.arms.pop();
    t.phase = 'shop';
    t.bytes = 999;
    t.wares = ['rocket', 'spread'].map((weapon) => ({ what: { weapon }, price: 20, full: 20, sold: false }));
    t.buy(0);
    t.buy(1);
    return { plain, armor, miss, crits, offered, arms: t.arms.length, bytes: t.bytes };
  });
  check('the paywall halves damage at most', boosts.plain === 20 && boosts.armor === 10, JSON.stringify(boosts));
  check('dodging and critical hits come at the stated rate', Math.abs(boosts.miss / 400 - 0.4) < 0.1 && Math.abs(boosts.crits / 400 - 0.6) < 0.1);
  check('the shop respects limits and slots', boosts.offered === '' && boosts.arms === 2 && boosts.bytes === 979);

  // Two slots to begin with, more from the shop, and five levels.
  const slots = await run(() => {
    stage(1);
    for (const id in t.boosts) t.boosts[id] = 0;
    const r = { start: t.slots, seen: 0, free: 0 };
    t.arms = ['pistol', 'hammer'].map((id) => ({ id, level: 1, cd: 0 }));
    const has = () => t.wares.filter((w) => w.what.boost === 'dockStation').length;
    for (let i = 0; i < 100; i++) { t.stock(); r.seen += has(); if (t.wares.length !== 4) r.short = true; }
    t.arms.pop();
    for (let i = 0; i < 100; i++) { t.stock(); r.free += has(); }
    t.arms.push({ id: 'hammer', level: 1, cd: 0 });
    while (!has()) t.stock();
    t.phase = 'shop';
    t.bytes = 999;
    const at = t.wares.findIndex((w) => w.what.boost === 'dockStation');
    t.buy(at);
    r.after = t.slots;
    r.next = t.wares[at].what.weapon;
    t.buy(at);
    r.arms = t.arms.length;
    r.fresh = !['pistol', 'hammer'].includes(r.next);
    t.boosts.dockStation = 4;
    let more = 0;
    for (let i = 0; i < 50; i++) { t.stock(); more += has(); }
    r.more = more;
    // Up to level five, then nothing.
    t.arms = ['shield', 'pistol'].map((id) => ({ id, level: 1, cd: 0 }));
    for (let i = 0; i < 4; i++) {
      t.wares = [{ what: { weapon: 'shield' }, price: 0, full: 0, sold: false }];
      t.drawShop();
      t.buy(0);
    }
    r.level = t.arms[0].level;
    r.plates = [1, 3, 5].map((l) => t.shieldSpots(l).length).join();
    r.again = 0;
    for (let i = 0; i < 50; i++) { t.stock(); r.again += t.wares.filter((w) => w.what.weapon === 'shield').length; }
    return r;
  });
  check('two slots to begin with, and the shop sells more', slots.start === 2 && slots.seen > 45 && slots.free < 35 && !slots.short && slots.after === 3 && slots.more === 0, JSON.stringify(slots));
  check('a slot comes with a new weapon to buy', slots.fresh && slots.arms === 3);
  check('weapons go up to level five', slots.level === 5 && slots.again === 0 && slots.plates === '2,3,4');

  // Every item with a rule of its own, one after the other.
  const items = await run(() => {
    const r = {};
    const only = (o = {}) => {
      const p = stage(4);
      for (const id in t.boosts) t.boosts[id] = o[id] || 0;
      t.revived = false;
      t.blockT = 0;
      return p;
    };
    const lose = (n = 100) => {
      t.graceT = 0;
      const hp = t.hp;
      t.hurt(n);
      return Math.round(hp - t.hp);
    };
    const foe = (p, hp, x = 300, kind = 'cookie') => Object.assign(t.addFoe(kind, p.x + x, p.y), { hp, maxHp: hp });
    let p = only();
    const plain = lose();
    r.plain = plain;
    only({ passLock: 1, fireWall: 1 });
    r.armor = +(lose() / plain).toFixed(2);
    p = only({ redDot: 1 });
    let f = foe(p, 1000);
    t.hit(f, 100, 0);
    t.hit(f, 100, 0);
    r.redDot = 1000 - f.hp;
    p = only({ forceQuit: 1 });
    f = foe(p, 1000);
    t.hit(f, 870, 0);
    r.open = f.dead;
    t.hit(f, 20, 0);
    r.shut = f.dead;
    f = foe(p, 1000, 300, 'wheel');
    t.hit(f, 950, 0);
    r.wheel = f.dead;
    only({ twoFactor: 1 });
    r.block = [lose(), lose()];
    step(20.1);
    r.block.push(lose());
    // A bullet kills: the backup disk works from inside the loop over bullets, once.
    p = only({ backupDisk: 1 });
    t.hp = 1;
    for (let i = 0; i < 40; i++) t.balls.push({ x: p.x, y: p.y, vx: 0, vy: 0, life: 9, dmg: 50 });
    step(0.1);
    r.revive = [t.hp, t.phase, t.balls.length];
    t.hp = 1;
    lose();
    r.again = t.phase;
    p = only({ recycleBin: 5, autoFill: 2 });
    r.steal = t.stat('steal');
    t.hp = 500;
    f = foe(p, 1e7);
    for (let i = 0; i < 600; i++) {
      t.hit(f, 1, 0);
      if (i % 6 === 5) step(1 / 60);
    }
    r.stolen = Math.round(t.hp - 500);
    only({ softReload: 1 });
    t.hp = 500;
    t.calmT = 0;
    step(2.9);
    r.rest = [Math.round(t.hp - 500)];
    step(2.1);
    r.rest.push(Math.round(t.hp - 500));
    only({ hardReset: 1, thirdParty: 1 });
    t.hp = 100;
    t.startWave();
    r.reset = t.hp;
    const crowd = t.queue.length;
    t.boosts.thirdParty = 0;
    t.startWave();
    r.crowd = crowd > t.queue.length;
    p = only({ backKey: 1, speed: 5, turboMode: 2 });
    t.calmT = 9;
    r.pace = [t.pace()];
    t.calmT = 0;
    r.pace.push(t.pace());
    only({ preLoad: 1 });
    r.early = [t.pace()];
    t.t = 11;
    r.early.push(t.pace());
    only({ cashBack: 2 });
    let b = t.bytes;
    t.endWave();
    r.cash = t.bytes - b;
    // The coupon also counts for what is on the counter.
    only();
    t.phase = 'shop';
    t.bytes = 100;
    t.wares = [{ what: { boost: 'saleCode' }, price: 20, full: 20, sold: false }, { what: { boost: 'adminMode' }, price: 50, full: 50, sold: false }];
    t.hp = t.maxHp = 100;
    t.buy(0);
    r.sale = t.wares[1].price;
    t.buy(1);
    r.admin = [t.hp, t.maxHp, t.stat('damage'), t.bytes];
    // The second batch.
    p = only({ fanCount: 1 });
    t.fans = 60;
    r.fans = [+t.power().toFixed(2)];
    t.fans = 5000;
    r.fans.push(+t.power().toFixed(2));
    only({ lowBattery: 1 });
    t.maxHp = 100;
    t.hp = 41;
    r.low = [t.power(), t.pace()];
    t.hp = 39;
    r.low.push(t.power(), t.pace());
    only({ dockStation: 4 });
    r.dock = t.slots;
    p = only({ muteKey: 1 });
    for (const x of [40, 160, 400]) t.balls.push({ x: p.x + x, y: p.y, vx: 0, vy: 0, life: 9, dmg: 1 });
    f = foe(p, 1000, 60);
    lose(1);
    r.mute = [t.balls.filter((b) => b.life > 0).length, f.vx > 300];
    only({ piggyBank: 1 });
    t.bytes = 40;
    const bonus = (n) => {
      t.boosts.piggyBank = n;
      t.bytes = 40;
      t.phase = 'fight';
      t.endWave();
      return t.bytes;
    };
    r.pig = bonus(1) - bonus(0);
    p = only({ shareBtn: 3 });
    let burst = 0;
    for (let i = 0; i < 200; i++) {
      t.foes = [];
      const g1 = foe(p, 100, 300);
      const g2 = foe(p, 1e5, 340);
      t.hit(g1, 1e3, 0);
      step(1 / 60);
      if (g2.hp < 1e5) burst++;
    }
    r.burst = burst / 200;
    p = only({ highPing: 3 });
    r.ping = +t.foePace({ lagT: 0 }).toFixed(2);
    // How often the better ones turn up.
    const rare = (wave) => {
      const n = [0, 0, 0];
      t.wave = wave;
      for (let i = 0; i < 1500; i++) {
        const got = t.pickItems(3);
        if (new Set(got).size !== 3) n[0] = -1e9;
        n[t.rules.boosts[got[0]].tier]++;
      }
      return n.map((x) => +(x / 1500).toFixed(2));
    };
    only();
    r.first = rare(0);
    r.late = rare(7);
    t.boosts.forYou = 1;
    r.forYou = rare(7);
    // All pictures are there and differ.
    r.pics = new Set(t.boostIds.map((id) => t.itemPic(id).img.toDataURL())).size;
    only();
    return r;
  });
  const near = (a, b, d = 0.05) => a.every((x, i) => Math.abs(x - b[i]) <= d);
  check('48 items, each with its own picture', items.pics === 48, items.pics);
  check('the follower count grows and stops', items.fans.join() === '0.03,0.3', items.fans.join());
  check('low power helps below 40% only', items.low.map((n) => +n.toFixed(2)).join() === '0,1,0.4,1.15', items.low.join());
  check('four docking stations, six weapons', items.dock === 6);
  check('the mute key clears bullets near by and pushes', items.mute.join() === '1,true', items.mute.join());
  check('the piggy bank pays its share', items.pig === 6, items.pig);
  check('beaten foes burst at the stated rate', Math.abs(items.burst - 0.75) < 0.12, items.burst);
  check('high ping slows foes', items.ping === 0.76, items.ping);
  check('armour adds up', items.armor === 0.77, items.armor);
  check('the unread badge counts once, force quit spares the big ones', items.redDot === 240 && !items.open && items.shut && !items.wheel, JSON.stringify(items));
  check('two-step login blocks a hit every 20 seconds', items.block[0] === 0 && items.block[1] === items.plain && items.block[2] === 0, items.block);
  check('the backup disk works once, also when a bullet hits', items.revive[0] === 400 && items.revive[1] === 'fight' && items.revive[2] === 0 && items.again === 'fall', JSON.stringify([items.revive, items.again]));
  check('lifesteal stops at 20% and 3 health a second', items.steal === 0.2 && items.stolen >= 5 && items.stolen <= 9, `${items.steal} ${items.stolen}`);
  check('healing after a rest and at the start of a wave', items.rest[0] === 0 && near(items.rest.slice(1), [4], 1) && items.reset === 450, JSON.stringify([items.rest, items.reset]));
  check('speed stops at 40%, with a short boost at 60%', near(items.pace, [1.4, 1.6], 1e-6) && near(items.early, [1.25, 1], 1e-6), JSON.stringify([items.pace, items.early]));
  check('cookies bring more foes, cashback pays, the coupon counts at once', items.crowd && items.cash === 12 + 16 && items.sale === 47, JSON.stringify([items.crowd, items.cash, items.sale]));
  check('admin rights cost health', items.admin.join() === '80,80,0.4,33', items.admin.join());
  check('better items come later and with the for you page', near(items.first, [0.9, 0.1, 0]) && near(items.late, [0.5, 0.38, 0.12]) && near(items.forYou, [1 / 3, 0.507, 0.16]), JSON.stringify([items.first, items.late, items.forYou]));

  // The sheet: opened with T, or by a click on something the player owns.
  const sheet = await run(() => {
    stage(3);
    for (const id in t.boosts) t.boosts[id] = 0;
    t.boosts.adminMode = 1;
    t.boosts.recycleBin = 2;
    t.bytes = 500;
    t.phase = 'shop';
    t.openShop();
    const el = t.ui.screenEl;
    const own = el.querySelectorAll('.item').length;
    press('KeyT');
    const text = el.textContent;
    const box = el.querySelectorAll('.item')[1].getBoundingClientRect();
    press('KeyT');
    const back = el.querySelectorAll('.card').length;
    const at = [...el.querySelectorAll('.item')].map((e) => e.getBoundingClientRect())[0];
    Object.assign(g.input, { mouseX: at.x + 9, mouseY: at.y + 9 });
    t.update(1 / 60);
    const tip = el.querySelector('.tip').textContent;
    g.input.clicked = true;
    t.update(1 / 60);
    g.input.clicked = false;
    const opened = !!el.querySelector('.sheet') && el.querySelector('.tip').textContent;
    press('KeyT');
    press('KeyE');
    return { own, text, wide: box.width, back, tip, opened, phase: t.phase };
  });
  check('the sheet adds up what the items do', sheet.own === 2 && sheet.text.includes('伤害+40%') && sheet.text.includes('吸血6%') && sheet.back === 4 && sheet.phase === 'fight', JSON.stringify(sheet));
  check('an owned item explains itself', sheet.tip.includes('管理员权限') && sheet.tip.includes('生命上限 -20') && sheet.opened === sheet.tip, sheet.tip);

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
