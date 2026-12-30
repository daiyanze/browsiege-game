// The second half of the cast and of the foes: every hero's own attack, and what each new foe
// asks of the player.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

let failures = 0;
const check = (name, ok, extra = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`);
};
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 820 }, locale: 'en-US' });
  page.on('pageerror', (e) => check('no page errors', false, e.message));
  await page.goto(pathToFileURL(resolve('games/city/test/fixtures/article.html')).href);
  await page.addScriptTag({ content: readFileSync('dist/extension-test/game.js', 'utf8') });
  await page.waitForFunction(() => window.__browsiege?.debug()?.mode === 'play');
  await page.evaluate(() => {
    const g = window.__browsiege;
    if (g.dialogState) g.close();
    g.loop.stop();
    g.audio.muted = true;
    g.startTide();
    const t = g.layer;
    const step = (secs) => { for (let i = Math.round(secs * 60); i > 0; i--) { g.bits.clear(); t.update(1 / 60); } };
    // An empty stage: this hero at wave n, nobody else, no weapons, no cover.
    const stage = (hero = 'badger', n = 1, arms = []) => {
      g.input.keys.clear();
      t.restart();
      t.pickHero(hero);
      t.startRun('pistol');
      t.wave = n - 1;
      t.startWave();
      t.queue = [];
      t.arms = arms.map((id) => ({ id, level: 1, cd: 99 }));
      t.left = 1e6;
      t.graceT = 0;
      t.hp = t.maxHp = 1000;
      for (const b of g.world.blocks) if (b.solid && t.onScreen(b)) t.damageBlock(b, 1e6, 0, 1, false);
      g.player.x = t.area.x + t.area.w / 2;
      g.player.y = t.area.y + 480;
      return g.player;
    };
    const foe = (kind, dx, dy = 0, hp = 1e6) => Object.assign(t.addFoe(kind, g.player.x + dx, g.player.y + dy), { hp, maxHp: hp });
    const S = t.special.fresh;
    window.kit = { g, t, S, step, stage, foe };
  });
  const run = (fn) => page.evaluate(`(() => { const { g, t, S, step, stage, foe } = window.kit; return (${fn})(); })()`);
  const all = (name, r) => check(name, Object.values(r).every(Boolean), JSON.stringify(r));

  // ---- the heroes ----------------------------------------------------------------------
  const blows = await run(() => {
    const out = {};
    // Those whose act is not an attack of their own have checks below.
    for (const h of ['cat', 'dog', 'sheep', 'horse', 'wolf', 'tiger', 'monkey', 'mouse', 'rhino', 'giraffe', 'zebra', 'hippo', 'polar', 'koala', 'pangolin', 'mole', 'anteater', 'moose', 'walrus', 'woodpecker', 'ostrich', 'pigeon', 'seal', 'jellyfish', 'whale', 'angler', 'scorpion', 'mantis', 'axolotl']) {
      out[h] = [1, 9].map((n) => {
        const p = stage(h, n);
        t.graceT = 1e6;
        const f = foe('cookie', 60);
        const small = foe('popup', -50, 10);
        for (let i = 0; i < 24; i++) {
          step(0.5);
          if (Math.hypot(f.x - p.x, f.y - p.y) > 120) Object.assign(f, { x: p.x + 60, y: p.y });
        }
        return Math.round(2e6 - f.hp - (small.dead ? 1e6 : small.hp));
      });
    }
    return out;
  });
  const weak = Object.entries(blows).filter(([, [a, b]]) => !(a > 0 && b > 0));
  check('twenty-nine of the new heroes have a blow of their own', !weak.length, JSON.stringify(weak.length ? weak : blows));

  all('the others have something else', await run(() => {
    const r = {};
    let p = stage('cow');
    step(12);
    t.hurt(10);
    r.patch = t.hp === 1000;
    p = stage('camel');
    step(12);
    t.hurt(10);
    r.humps = t.hp === 1000;
    p = stage('pelican');
    const f = foe('cookie', 170);
    for (let i = 0; i < 40; i++) {
      t.fan(p.x + 60, p.y - 18, 1, Math.PI, 0, 200, 5);
      step(0.35);
      Object.assign(f, { x: p.x + 170, y: p.y });
    }
    r.beak = f.hp < 1e6;
    t.restart();
    t.pickHero('unicorn');
    t.startRun('pistol');
    const rich = t.bytes;
    t.restart();
    t.pickHero('badger');
    t.startRun('pistol');
    r.loan = rich > t.bytes;
    const looks = [1, 4, 8].map((n) => {
      stage('butterfly', n);
      step(0.2);
      return [t.flies, g.renderer.sprites.playerArt];
    });
    r.grows = !looks[0][0] && looks[2][0] && new Set(looks.map((l) => l[1])).size === 3;
    stage('platypus', 1);
    const one = t.role;
    stage('platypus', 2);
    r.borrows = one !== 'platypus' && one !== 'badger' && t.role !== 'platypus';
    stage('parrot', 1);
    t.arms = [{ id: 'pistol', level: 1, cd: 0 }];
    let q = foe('cookie', 120);
    step(9);
    const twice = 1e6 - q.hp;
    stage('badger', 1);
    t.arms = [{ id: 'pistol', level: 1, cd: 0 }];
    q = foe('cookie', 120);
    step(9);
    r.echo = twice > 1e6 - q.hp;
    return r;
  }));

  // ---- the small foes -------------------------------------------------------------------
  all('the new small foes each have their trick', await run(() => {
    const r = {};
    let p = stage();
    let f = foe('mailAsk', 20);
    step(0.5);
    r.sticks = f.state === 'open';
    g.input.keys.add('KeyD');
    step(3);
    g.input.keys.clear();
    r.shaken = f.state !== 'open';
    p = stage();
    f = foe('allowBox', 200);
    t.hit(f, 1e7, 0);
    step(1);
    r.allows = t.foes.filter((o) => o.kind === 'popup').length === 3;
    p = stage();
    f = foe('noImage', 200);
    t.hit(f, 1e7, 0);
    step(0.1);
    r.pieces = t.foes.filter((o) => o.kind === 'picBit').length === 4;
    step(8);
    r.pieces &&= !t.foes.some((o) => o.kind === 'picBit');
    p = stage();
    f = foe('toolTip', 200);
    step(4);
    r.still = t.hp < 1000;
    p = stage();
    f = foe('lowPower', 40);
    step(0.1);
    r.drain = t.late.fresh.power < 1;
    f.dead = true;
    step(0.1);
    r.drain &&= t.late.fresh.power === 1;
    p = stage();
    f = foe('fillText', 250);
    step(1 / 60);
    r.letters = t.foes.length === 5;
    t.hit(f, 1e7, 0);
    step(0.2);
    r.scatter = t.foes.some((o) => o.state === 'dash');
    p = stage();
    f = foe('loudAd', 150);
    f.fireT = 0.1;
    const x = p.x;
    step(1);
    r.blown = p.x < x - 15;
    p = stage();
    f = foe('deadLink', 150);
    step(1 / 60);
    r.pair = t.foes.filter((o) => o.kind === 'deadLink').length === 2;
    p = stage();
    f = foe('fakeMouse', 120);
    step(2);
    r.stab = f.state !== 'chase' || t.hp < 1000;
    return r;
  }));

  // ---- one of a kind --------------------------------------------------------------------
  all('the new special foes keep their rules', await run(() => {
    const r = {};
    let p = stage();
    let f = foe('weakPass', 250, 0, 1000);
    const n = f.n;
    t.hit(f, 100, 0);
    r.stars = f.hp === 1000 && f.n === n;
    t.hit(f, 100, 0);
    r.stars &&= f.n === n - 1;
    p = stage();
    foe('trashCan', 250);
    t.hit(foe('note', 100), 1e7, 0);
    step(5);
    r.back = t.foes.some((o) => o.kind === 'note');
    // Whoever stands in the green circle is safe.
    const quiz = (right) => {
      p = stage();
      f = foe('survey', 300);
      for (let i = 0; i < 700 && !S.quiz; i++) step(1 / 60);
      const c = S.quiz.spots[right ? S.quiz.good : (S.quiz.good + 1) % 3];
      const hp = t.hp;
      while (S.quiz) {
        Object.assign(p, { x: c.x, y: c.y });
        Object.assign(f, { x: c.x + 300, y: c.y });
        step(1 / 60);
      }
      return hp - t.hp;
    };
    r.right = quiz(true) === 0;
    r.wrong = quiz(false) > 0;
    p = stage();
    f = foe('brokeDisk', 200, 0, 1000);
    t.hit(f, 400, 0);
    step(0.1);
    const bits = t.foes.filter((o) => o.kind === 'appBit');
    r.bits = bits.length === 8 && !t.foes.some((o) => o === f && t.nearest(900, false) === o);
    for (const o of bits) t.hit(o, 1e7, 0);
    const before = f.hp;
    step(0.2);
    r.bits &&= f.hp < before;
    p = stage();
    f = foe('zipPack', 300, 0, 1000);
    t.hit(f, 550, 0);
    step(0.1);
    r.unzips = f.size > 1 && f.hp > 450;
    p = stage();
    f = foe('mixLang', 200);
    S.mixT = 1;
    g.input.keys.add('KeyD');
    const x = p.x;
    step(0.4);
    g.input.keys.clear();
    r.mixed = p.x < x;
    p = stage();
    f = foe('adWall', 200, 0, 1000);
    Object.assign(f, { state: 'dash', t: 2 });
    step(0.1);
    t.hit(f, 100, 0);
    r.wall = f.hp === 1000 && t.balls.length > 0;
    p = stage();
    f = foe('hotServer', 200, 0, 1000);
    t.hit(f, 250, 0);
    step(0.05);
    r.hot = f.state === 'open';
    p = stage();
    f = foe('badCert', 200);
    f.addsT = 0;
    step(0.1);
    g.input.keys.add('KeyA');
    const y = p.x;
    step(1.5);
    g.input.keys.clear();
    r.cell = !!S.cell && y - p.x < 120;
    t.hit(f, 1e7, 0);
    r.cell &&= !S.cell;
    p = stage();
    f = foe('undoArrow', 250, 0, 1000);
    step(5);
    t.hit(f, 300, 0);
    let most = 0;
    for (let i = 0; i < 50; i++) {
      step(0.1);
      most = Math.max(most, f.hp);
    }
    r.undo = most > 900;
    p = stage();
    f = foe('topThree', 250);
    foe('popup', 100, 60);
    f.fireT = 0.1;
    step(0.3);
    r.medal = S.medals.size === 1;
    return r;
  }));

  all('the new bosses can be beaten in their own way', await run(() => {
    const r = {};
    let p = stage('badger', 10);
    let f = t.addFoe('trapSub', p.x, p.y - 250);
    step(1 / 60);
    let q = t.foes.find((o) => o.kind === 'appQuit');
    const hp = f.hp;
    t.hit(f, 500, 0);
    r.shut = f.hp === hp;
    t.hit(q, 500, 0);
    r.quit = f.hp === hp - 500;
    // It runs slower after some jumps, so that a hammer reaches it as well.
    const pace = (n) => { Object.assign(q, { n, t: 5, x: p.x + 120, y: p.y }); const { x, y } = q; step(1 / 60); return Math.hypot(q.x - x, q.y - y); };
    const quick = pace(0);
    r.tires = Math.abs(pace(4) - quick) < quick * 0.1 && pace(9) < quick * 0.3;
    f.hp = 5;
    t.hit(q, 500, 0);
    step(0.1);
    r.won = f.dead || t.phase !== 'fight';
    p = stage('badger', 20);
    f = Object.assign(t.addFoe('dataHall', p.x, p.y - 250), { hp: 1000, maxHp: 1000 });
    t.hit(f, 400, 0);
    step(0.05);
    r.racks = f.n === 2 && f.state === 'guard';
    p = stage('badger', 30, ['pistol', 'spread', 'rocket']);
    f = Object.assign(t.addFoe('lockGang', p.x, p.y - 250), { hp: 1e6, maxHp: 1e6 });
    step(4.2);
    q = t.foes.find((o) => o.kind === 'appKey');
    r.locked = t.arms.filter((a) => a.lockT > 0).length === 1 && !!q;
    t.hit(q, 1e7, 0);
    step(0.05);
    r.freed = !t.arms.some((a) => a.lockT > 0);
    p = stage('badger', 25);
    f = Object.assign(t.addFoe('botNet', p.x + 250, p.y), { hp: 1000, maxHp: 1000 });
    step(1 / 60);
    t.hit(f, 100, 0);
    r.net = f.hp > 950;
    for (const o of t.foes) if (o.kind === 'appNode') o.dead = true;
    step(0.05);
    step(1 / 60);
    t.hit(f, 100, 0);
    r.net &&= f.hp < 900;
    return r;
  }));
} finally {
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
