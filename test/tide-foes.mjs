// The special foe of every wave of the popup tide, the crowds from wave 11 on, and the big ones at
// every fifth wave. The clock is stepped by hand.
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
    const foe = (p, dx, dy, kind) => t.addFoe(kind, p.x + dx, p.y + dy);
    window.kit = { g, t, step, press, stage, foe };
  });
  const run = (fn) => page.evaluate(`(() => { const { g, t, step, press, stage, foe } = window.kit; return (${fn})(); })()`);

  // ---- one of its own for every wave -------------------------------------------------
  const own = await run(() => {
    const seen = {};
    for (let n = 1; n <= 30; n++) {
      stage(n);
      t.startWave();
      for (const k of new Set(t.queue.map((q) => q.kind))) (seen[k] ||= []).push(n);
    }
    return seen;
  });
  const alone = new Set(Object.values(own).filter((w) => w.length === 1).map((w) => w[0]));
  const crowds = { 11: 'autoUpdate', 14: 'pageLoad', 18: 'helpChat', 22: 'payWall', 26: 'privateTab' };
  const without = Array.from({ length: 30 }, (_, i) => i + 1).filter((n) => !alone.has(n) && own[crowds[n]]?.[0] !== n);
  check('every wave has a special foe that no earlier wave had', without.length === 0, without.join());
  const fifth = [5, 10, 15, 20, 25, 30].map((n) => ['wheel', 'boss', 'endlessFeed', 'setupWizard', 'spamStorm', 'popKing'].find((k) => own[k]?.includes(n)));
  check('the big ones at every fifth wave are six different ones', new Set(fifth).size === 6 && !fifth.includes(undefined), fifth.join());

  const all = await run(() => {
    const bad = [];
    for (let n = 1; n <= 30; n++) {
      stage(n);
      t.startWave();
      t.maxHp = t.hp = 1e6;
      step(14);
      const a = t.area;
      if (!t.foes.length) bad.push(`${n}: nobody`);
      for (const f of t.foes) {
        if (![f.x, f.y, f.hp].every(Number.isFinite)) bad.push(`${n}: ${f.kind} is nowhere`);
        else if (/[A-Z]/.test(f.kind) && f.kind !== 'textTrain' && f.kind !== 'chatLine' && (Math.abs(f.x - a.x - a.w / 2) > a.w || Math.abs(f.y - a.y - a.h / 2) > a.h)) bad.push(`${n}: ${f.kind} is far off`);
      }
      if (!Number.isFinite(t.hp)) bad.push(`${n}: no health`);
      g.render?.();
    }
    return bad;
  });
  check('all 30 waves run for a while', all.length === 0, all.slice(0, 5).join('; '));

  // ---- the crowds from wave 11 on ----------------------------------------------------
  const late = await run(() => {
    const p = stage(11);
    const r = {};
    let f = foe(p, 340, 0, 'autoUpdate');
    const q = foe(p, 330, 40, 'popup');
    q.hp = q.maxHp * 0.5;
    f.fireT = 0.2;
    step(0.4);
    r.update = q.hp > q.maxHp * 0.7 && q.fastT > 0;
    f.dead = q.dead = true;
    f = foe(p, 250, 0, 'pageLoad');
    const x = f.x;
    step(0.9);
    r.aim = f.state === 'aim' && Math.abs(f.x - x) < 60;
    step(0.5);
    r.dash = Math.abs(f.x - x) > 60;
    f.dead = true;
    step(0.1);
    f = foe(p, 300, 0, 'helpChat');
    f.fireT = 0.1;
    step(0.3);
    r.chat = t.foes.some((o) => o.kind === 'chatLine');
    for (const o of t.foes) o.dead = true;
    step(0.1);
    f = foe(p, 150, 0, 'payWall');
    let h = f.hp;
    t.hit(f, 50, 0, 1, 0);
    const front = h - f.hp;
    h = f.hp;
    t.hit(f, 50, 0, -1, 0);
    r.wall = front < 15 && h - f.hp === 50;
    f.dead = true;
    f = foe(p, 200, 0, 'privateTab');
    step(0.1);
    h = f.hp;
    t.hit(f, 50, 0);
    r.hidden = h === f.hp && t.nearest(400, false) !== f;
    return r;
  });
  check('the five crowds each have their trick', Object.values(late).every(Boolean), JSON.stringify(late));

  // ---- tricks of the special ones ----------------------------------------------------
  const tricks = await run(() => {
    const r = {};
    let p = stage(2);
    let f = foe(p, 200, 0, 'fakeClose');
    step(2);
    const at = [f.x, f.y];
    t.hit(f, 1, 0);
    r.jumps = Math.hypot(f.x - at[0], f.y - at[1]) > 20;

    p = stage(13);
    f = foe(p, 300, 0, 'stuckBar');
    t.hit(f, 1e6, 0);
    t.hit(f, 1e6, 0);
    r.stuck = !f.dead && f.hp > 0;
    step(6);
    r.unstuck = f.dead || !t.foes.includes(f);

    p = stage(27, ['pistol']);
    f = foe(p, 60, 0, 'offLine');
    f.state = 'open';
    r.offline = t.special.mute;

    p = stage(29);
    f = foe(p, 100, 0, 'popup');
    f.maxHp = f.hp = 1000;
    f.wardT = 1;
    t.hit(f, 100, 0);
    r.ward = f.hp > 950;

    p = stage(20);
    f = foe(p, 200, 0, 'setupWizard');
    f.maxHp = f.hp = 1000;
    step(1.2);
    const apps = t.foes.filter((o) => o.kind.startsWith('app'));
    t.hit(f, 100, 0);
    r.shield = apps.length === 3 && f.hp === 1000;
    for (const o of apps) t.hit(o, 1e6, 0);
    step(1);
    t.hit(f, 100, 0);
    r.open = f.hp < 1000;

    p = stage(23);
    foe(p, 200, 0, 'nightMode');
    step(0.2);
    g.render?.();

    p = stage(4);
    f = foe(p, 30, 0, 'grabCart');
    f.n = 7;
    const n = g.pickups.length;
    t.hit(f, 1e6, 0);
    r.cart = g.pickups.length > n;
    return r;
  });
  check('special foes keep their rules', Object.values(tricks).every(Boolean), JSON.stringify(tricks));

  const king = await run(() => {
    const p = stage(30);
    const f = foe(p, 250, 0, 'popKing');
    f.maxHp = f.hp = 1000;
    const kinds = new Set();
    for (let i = 0; i < 60; i++) {
      step(0.5);
      for (const d of t.special.dangers) kinds.add(d.kind);
      if (i === 20) f.hp = 600;
      if (i === 40) f.hp = 300;
    }
    return [...kinds];
  });
  check('the last boss borrows tricks from several others', king.length >= 3, king.join());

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
