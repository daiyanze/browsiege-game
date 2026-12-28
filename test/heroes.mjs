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
    const r = { cards: t.ui.hot.filter((h) => h.key.startsWith('hero:')).length, looks: [], hp: [] };
    for (let i = 0; i < r.cards; i++) {
      press('KeyE');
      r.looks.push(look());
      r.hp.push(t.maxHp);
      r.step = t.ui.hot.map((h) => h.key).join();
      press('Escape');
      press('ArrowRight');
    }
    // Past the last one comes the first, and a row down is six on.
    r.round = t.hero;
    press('ArrowDown');
    r.down = t.hero;
    press('hero:bat');
    r.click = t.hero;
    r.own = r.looks[0] === g.art;
    r.different = new Set(r.looks).size;
    r.sizes = r.looks.map((a) => a.frames.length >= 16 && a.frames.every((f) => f.length === a.h && f.every((row) => row.length === a.w)));
    delete r.looks;
    r.back = t.phase === 'pick' && t.ui.hot.length;
    return r;
  });
  check('twelve heroes to choose from, and a way back from the weapons', pick.cards === 12 && pick.round === 'badger' && pick.down === 'puffer' && pick.click === 'bat' && pick.step === 'Digit1,Digit2,Digit3,Escape' && pick.back === 14, JSON.stringify(pick));
  check('everyone has a look of their own, and the badger wears the player\'s', pick.own && pick.different === 12 && pick.sizes.every(Boolean));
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

  const dummy = "const dummy = (kind, x, y) => Object.assign(t.addFoe(kind, x, y), { hp: 1e6, maxHp: 1e6, lagT: 99, cd: 99 });";
  const more = (fn) => page.evaluate(`(() => { const { g, t, step, press, look, stage } = window.kit; ${dummy} return (${fn})(); })()`);
  const raccoon = await more(() => {
    const p = stage('raccoon');
    const f = dummy('cookie', p.x + 200, p.y);
    const near = dummy('cookie', p.x + 225, p.y + 20);
    step(1);
    const idle = f.hp === 1e6;
    for (let i = 0; i < 5; i++) g.pickups.push({ x: p.x, y: p.y, type: 'coin', value: 1, t: 0, vx: 0, vy: 0 });
    step(1.5);
    return { idle, both: f.hp < 1e6 && near.hp < 1e6, bytes: t.bytes };
  });
  check('the raccoon throws a bag for the bytes it picks up', raccoon.idle && raccoon.both, JSON.stringify(raccoon));

  const goat = await more(() => {
    const p = stage('goat');
    p.x -= 400;
    const f = dummy('cookie', p.x + 60, p.y);
    g.input.keys.add('KeyD');
    step(0.5);
    const soft = f.hp === 1e6;
    p.x -= 200;
    step(1.6);
    const hit = f.hp < 1e6;
    const fast = t.act.rush > 0;
    t.graceT = 0;
    t.hurt(5);
    const slowed = t.act.rush === 0;
    g.input.keys.clear();
    return { soft, hit, fast, slowed };
  });
  check('the goat rams after a run, and a blow stops it', Object.values(goat).every(Boolean), JSON.stringify(goat));

  const puffer = await more(() => {
    const p = stage('puffer');
    step(1);
    const idle = t.shots.length === 0;
    const around = [[90, 0], [-90, 0], [0, 90]].map(([x, y]) => dummy('cookie', p.x + x, p.y + y));
    t.graceT = 0;
    t.hurt(5);
    const spikes = t.shots.length;
    step(0.5);
    return { idle, spikes, all: around.every((f) => f.hp < 1e6) };
  });
  check('the puffer fish answers a blow with spikes all around', puffer.idle && puffer.spikes === 18 && puffer.all, JSON.stringify(puffer));

  const penguin = await more(() => {
    const p = stage('penguin');
    const row = [120, 220, 320, 420, 520, 620].map((x) => dummy('cookie', p.x + x - 250 + 130, p.y));
    row.slice(1).forEach((f, i) => (f.x = row[0].x + (i + 1) * 90));
    step(1.9);
    return { hit: row.filter((f) => f.hp < 1e6).length, back: !t.act.button };
  });
  check('the button bounces between five and comes back', penguin.hit === 5 && penguin.back, JSON.stringify(penguin));

  const octopus = await more(() => {
    t.restart();
    t.pickHero('octopus');
    t.startRun('pistol');
    const ids = t.arms.map((a) => a.id);
    return { slots: t.slots, ids, ok: ids.length === 2 && ids[0] === 'pistol' && ids[1] !== 'pistol' && t.rules.starters.includes(ids[1]) };
  });
  check('the octopus has two more slots and starts with two weapons', octopus.slots === 4 && octopus.ok, JSON.stringify(octopus));

  const bat = await more(() => {
    const p = stage('bat');
    const ahead = [dummy('cookie', p.x + 110, p.y), dummy('cookie', p.x + 120, p.y + 40)];
    const behind = dummy('cookie', p.x - 130, p.y);
    t.hp = 20;
    step(1);
    const r = { ahead: ahead.every((f) => f.hp < 1e6), behind: behind.hp === 1e6, healed: t.hp > 20 };
    // Over a block: the bat gets there, others don't, and its foes can follow.
    t.restart();
    const over = (hero) => {
      t.restart();
      t.pickHero(hero);
      t.startRun('pistol');
      t.queue = [];
      t.graceT = 1e6;
      const b = g.world.blocks.find((q) => q.solid && !q.flat && t.onScreen(q) && q.h > 30 && q.w > 60 && q.y > t.area.y + 120);
      p.x = b.x + b.w / 2;
      p.y = b.y + b.wall + b.h / 2;
      step(0.1);
      const on = !!g.world.solidAt(p.x, p.y);
      const f = dummy('cookie', p.x + 6, p.y);
      step(0.1);
      return [on, on && !!g.world.solidAt(f.x, f.y)];
    };
    const [flies, followed] = over('bat');
    return { ...r, flies, followed, walks: !over('badger')[0] };
  });
  check('the bat cries ahead, heals, and flies over blocks', Object.values(bat).every(Boolean), JSON.stringify(bat));

  const flamingo = await more(() => {
    const p = stage('flamingo');
    dummy('cookie', p.x + 200, p.y);
    const count = (secs) => { let n = 0; const push = t.shots.push; t.shots.push = function (...a) { n += a.length; return push.apply(this, a); }; step(secs); delete t.shots.push; return n; };
    const cold = count(1);
    step(1.5);
    const warm = count(1);
    return { cold, warm };
  });
  check('the flamingo shoots faster the longer it stands', flamingo.warm >= flamingo.cold * 2, JSON.stringify(flamingo));

  const snail = await more(() => {
    const p = stage('snail');
    p.x -= 200;
    g.input.keys.add('KeyD');
    step(1.2);
    g.input.keys.clear();
    const f = Object.assign(t.addFoe('cookie', p.x - 80, p.y), { hp: 1e6, maxHp: 1e6, cd: 99 });
    const off = dummy('cookie', p.x - 80, p.y - 130);
    step(0.2);
    const r = { slowed: f.lagT > 0, hurt: f.hp < 1e6, off: off.hp === 1e6 };
    p.x += 300;
    step(5);
    return { ...r, dried: t.act.trail.every((s) => s.x > p.x - 60) };
  });
  check('the snail leaves slime that slows and hurts, for a while', Object.values(snail).every(Boolean), JSON.stringify(snail));

  // Both survive the whole range of waves without touching what is not theirs.
  const grow = await run(() => ['croc', 'fox', 'kangaroo', 'penguin', 'bat', 'flamingo', 'snail'].map((h) => [1, 9].map((w) => {
    const p = stage(h, w);
    const f = Object.assign(t.addFoe('cookie', p.x + (h === 'croc' ? 45 : h === 'snail' ? 20 : h === 'bat' ? 120 : 150), p.y), { hp: 1e6, maxHp: 1e6 });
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
