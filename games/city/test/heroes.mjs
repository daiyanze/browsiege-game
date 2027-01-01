// The heroes of the popup tide: choosing one, how it looks, and what each does by itself.
// The clock is moved by hand and nobody carries a weapon, so only the hero can do damage.
import { chromium } from '/opt/node22/lib/node_modules/playwright/index.mjs';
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
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ locale: 'zh-CN', viewport: { width: 1360, height: 820 } });
  page.on('pageerror', (e) => check('no page errors', false, e.message));
  page.on('console', (m) => m.type() === 'error' && check('no console errors', false, m.text()));
  await page.goto(pathToFileURL(resolve('games/city/test/fixtures/article.html')).href);
  await page.addScriptTag({ content: readFileSync('dist/extension-test/game.js', 'utf8') });
  await page.waitForFunction(() => window.__browsiege?.debug()?.mode === 'play');

  const pick = await page.evaluate(() => {
    const g = window.__browsiege;
    if (g.dialogState) g.close();
    g.loop.stop();
    g.audio.muted = true;
    g.startTide();
    const t = g.layer;
    const step = (secs) => { for (let i = Math.round(secs * 60); i > 0; i--) { g.bits.clear(); t.update(1 / 60); } };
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
    for (let i = 0; i < 72; i++) {
      press('KeyE');
      r.looks.push(look());
      r.hp.push(t.maxHp);
      r.step = t.ui.hot.map((h) => h.key).join();
      press('Escape');
      press('ArrowRight');
    }
    // Past the last one comes the first, and a row down is twelve on.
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
  check('seventy-two heroes to choose from, half of them at a time, and a way back from the weapons', pick.cards === 36 && pick.round === 'badger' && pick.down === 'beaver' && pick.click === 'bat' && pick.step === 'Digit1,Digit2,Digit3,Escape' && pick.back === 39, JSON.stringify(pick));
  check('everyone has a look of their own, and the badger wears the player\'s', pick.own && pick.different === 72 && pick.sizes.every(Boolean));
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

  const armadillo = await more(() => {
    const p = stage('armadillo');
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
  check('the armadillo leaves glue that slows and hurts, for a while', Object.values(armadillo).every(Boolean), JSON.stringify(armadillo));

  // ---- the third batch ----
  const beaver = await more(() => {
    const p = stage('beaver');
    const f = Object.assign(t.addFoe('cookie', p.x + 220, p.y), { hp: 1e6, maxHp: 1e6 });
    step(1.2);
    const d = t.act.more.dams[0];
    f.x = d.x;
    f.y = d.y + 4;
    t.balls.push({ x: d.x, y: d.y, vx: 0, vy: 0, life: 9, dmg: 1 });
    step(0.1);
    return { dams: t.act.more.dams.length, out: Math.abs(f.y - d.y) > 11 || Math.abs(f.x - d.x) > 46, sawn: f.hp < 1e6, balls: t.balls.length };
  });
  check('the beaver\'s dam keeps foes and bullets out and saws', beaver.dams === 1 && beaver.out && beaver.sawn && !beaver.balls, JSON.stringify(beaver));

  const opossum = await more(() => {
    const p = stage('opossum');
    t.graceT = 0;
    t.hurt(5);
    const hp = t.hp;
    const lies = p.lies;
    const f = Object.assign(t.addFoe('cookie', p.x + 90, p.y), { hp: 1e6, maxHp: 1e6 });
    step(0.8);
    t.graceT = 0;
    t.hurt(5);
    const safe = t.hp === hp && f.hp === 1e6;
    step(0.6);
    const x = f.x;
    step(0.3);
    return { lies, safe, up: !p.lies, hurt: f.hp < 1e6, stunned: f.stunT > 0 && Math.abs(f.x - x) < 20 };
  });
  check('the opossum plays dead unharmed, then stuns everyone around', Object.values(opossum).every(Boolean), JSON.stringify(opossum));

  const capybara = await more(() => {
    const p = stage('capybara');
    const f = dummy('cookie', p.x + 80, p.y);
    t.hp = 50;
    step(3);
    const waits = f.hp === 1e6 && t.hp === 50;
    while (t.act.more.load < 0.97) step(1 / 60);
    f.x = p.x + 80;
    step(0.4);
    return { waits, hurt: f.hp < 1e6, pushed: f.x - p.x > 85, healed: t.hp > 50 };
  });
  check('the capybara pushes and heals once it has loaded', Object.values(capybara).every(Boolean), JSON.stringify(capybara));

  const hamster = await more(() => {
    const p = stage('hamster');
    dummy('cookie', p.x + 200, p.y);
    const count = (secs) => { let n = 0; const push = t.shots.push; t.shots.push = function (...a) { n += a.length; return push.apply(this, a); }; step(secs); delete t.shots.push; return n; };
    return [count(1.4), count(1.6), count(2)];
  });
  check('the hamster spits a mouthful, fills up, and spits again', hamster[0] === 14 && !hamster[1] && hamster[2] > 8, hamster.join());

  const sloth = await more(() => {
    const p = stage('sloth');
    const ahead = [dummy('cookie', p.x + 100, p.y), dummy('cookie', p.x + 80, p.y + 70)];
    const behind = dummy('cookie', p.x - 120, p.y);
    ahead.forEach((f) => (f.lagT = 0));
    behind.lagT = 0;
    step(1);
    return { ahead: ahead.every((f) => f.hp < 1e6 && f.lagT > 1.5), behind: behind.hp === 1e6 && behind.lagT <= 0 };
  });
  check('the sloth\'s cable sweeps what is ahead and slows it', sloth.ahead && sloth.behind, JSON.stringify(sloth));

  const rooster = await more(() => {
    const p = stage('rooster');
    const f = Object.assign(t.addFoe('cookie', p.x + 110, p.y), { hp: 1e6, maxHp: 1e6 });
    const wheel = dummy('wheel', p.x - 120, p.y);
    step(1);
    const x = f.x;
    step(0.5);
    const stood = f.stunT > 0 && Math.abs(f.x - x) < 1;
    step(2);
    return { stood, hurt: f.hp < 1e6, again: Math.abs(f.x - x) > 5, wheel: wheel.hp < 1e6 };
  });
  check('whoever hears the rooster stands still for a while', Object.values(rooster).every(Boolean), JSON.stringify(rooster));

  const elephant = await more(() => {
    const p = stage('elephant');
    const f = dummy('cookie', p.x + 160, p.y);
    const bomb = dummy('timer', p.x - 170, p.y);
    // It stands still by itself, so that only the elephant could move it.
    bomb.stunT = 9;
    const from = bomb.x;
    g.pickups.push({ x: p.x, y: p.y + 160, type: 'coin', value: 1, t: 0, vx: 0, vy: 0 });
    step(1.4);
    const near = f.x - p.x;
    const sucked = near < 90 && f.hp === 1e6 && bomb.x === from;
    step(1);
    return { near, sucked, bytes: t.bytes > 0, blown: f.hp < 1e6 && f.x - p.x > near + 20 };
  });
  check('the elephant breathes in, then blows', elephant.sucked && elephant.bytes && elephant.blown, JSON.stringify(elephant));

  const chameleon = await more(() => {
    const p = stage('chameleon');
    const f = Object.assign(t.addFoe('cookie', p.x + 160, p.y), { hp: 1e6, maxHp: 1e6 });
    const shown = !p.faint;
    step(3.6);
    const x = p.x;
    const y = p.y;
    const hidden = p.faint;
    t.graceT = 0;
    const hp = t.hp;
    t.hurt(5);
    p.x -= 260;
    step(1);
    const lost = Math.hypot(f.x - x, f.y - y) < 120;
    const safe = t.hp === hp;
    step(1.6);
    return { shown, hidden, lost, safe, back: !p.faint, hurt: f.hp < 1e6 };
  });
  check('nobody finds or hurts the chameleon while it is hidden', Object.values(chameleon).every(Boolean), JSON.stringify(chameleon));

  const crab = await more(() => {
    const p = stage('crab');
    const sides = [dummy('cookie', p.x + 70, p.y), dummy('cookie', p.x - 70, p.y)];
    const below = dummy('cookie', p.x, p.y + 90);
    step(1);
    const walk = (k) => { const at = [p.x, p.y]; g.input.keys.add(k); step(0.5); g.input.keys.clear(); return Math.hypot(p.x - at[0], p.y - at[1]); };
    const r = { sides: sides.every((f) => f.hp < 1e6), below: below.hp === 1e6 };
    for (const f of t.foes) f.dead = true;
    return { ...r, faster: walk('KeyD') > walk('KeyW') * 1.15 };
  });
  check('the crab cuts to both sides and is faster sideways', Object.values(crab).every(Boolean), JSON.stringify(crab));

  const shark = await more(() => {
    const p = stage('shark');
    p.x -= 200;
    const row = [120, 190].map((x) => dummy('cookie', p.x + x, p.y));
    step(1);
    const still = row.every((f) => f.hp === 1e6);
    const x = p.x;
    const hp = t.hp;
    t.graceT = 0;
    g.input.keys.add('KeyD');
    step(0.2);
    t.hurt(5);
    const safe = t.hp === hp;
    step(0.25);
    g.input.keys.clear();
    return { still, safe, far: p.x - x > 200, bitten: row.every((f) => f.hp < 1e6) };
  });
  check('the shark dashes where it walks, unharmed, and bites all on the way', Object.values(shark).every(Boolean), JSON.stringify(shark));

  const squirrel = await more(() => {
    const p = stage('squirrel');
    const two = [dummy('cookie', p.x + 200, p.y), dummy('cookie', p.x - 200, p.y)];
    step(2);
    const n = t.act.more.minis.length;
    const both = two.every((f) => f.hp < 1e6);
    stage('squirrel', 9);
    step(0.1);
    return { n, both, later: t.act.more.minis.length, flies: p.flies };
  });
  check('the squirrel flies, and its helpers take one foe each', squirrel.n === 2 && squirrel.both && squirrel.later === 4 && squirrel.flies, JSON.stringify(squirrel));

  const gorilla = await more(() => {
    const p = stage('gorilla');
    const near = dummy('cookie', p.x + 80, p.y);
    const far = dummy('cookie', p.x - 220, p.y);
    const x = near.x;
    step(1.2);
    return { near: near.hp < 1e6, pushed: near.x > x + 20, far: far.hp === 1e6 };
  });
  check('the gorilla\'s key sends those ahead flying', Object.values(gorilla).every(Boolean), JSON.stringify(gorilla));

  // ---- the fourth batch ----
  const panda = await more(() => {
    const p = stage('panda');
    const light = [t.stat('haste'), t.power()];
    const f = dummy('cookie', p.x + 80, p.y);
    step(1);
    const dark = [t.stat('haste'), t.power()];
    step(5.2);
    return { hurt: f.hp < 1e6, faster: light[0] > dark[0], harder: dark[1] > light[1], back: t.stat('haste') === light[0] };
  });
  check('the panda is fast in light mode and strong in dark mode', Object.values(panda).every(Boolean), JSON.stringify(panda));

  const rabbit = await more(() => {
    const p = stage('rabbit');
    const [x, y] = [p.x, p.y];
    step(2);
    p.x += 150;
    t.hp = 5;
    t.arms = [{ id: 'pistol', level: 1, cd: 9 }];
    const f = dummy('cookie', x + 40, y);
    t.graceT = 0;
    t.hurt(50);
    const r = { home: Math.hypot(p.x - x, p.y - y) < 5, alive: t.phase === 'fight' && t.hp === t.maxHp, ready: t.arms[0].cd <= 0, hurt: f.hp < 1e6 };
    t.graceT = 0;
    p.x += 60;
    t.hurt(5);
    return { ...r, once: t.hp < t.maxHp && p.x > x + 50 };
  });
  check('a blow takes the rabbit back to where and how it was, but not twice in a row', Object.values(rabbit).every(Boolean), JSON.stringify(rabbit));

  const turtle = await more(() => {
    const p = stage('turtle');
    const near = dummy('cookie', p.x + 60, p.y);
    const far = dummy('cookie', p.x - 240, p.y);
    step(1);
    t.balls.push({ x: p.x, y: p.y - 100, vx: 0, vy: 150, life: 9, dmg: 1 });
    t.graceT = 0;
    const hp = t.hp;
    step(0.7);
    const kept = t.hp === hp && !t.balls.length;
    step(3);
    return { burnt: near.hp < 1e6, far: far.hp === 1e6, kept, out: t.act.last.wallT <= 0 };
  });
  check('the turtle\'s wall of fire burns, stops bullets, and goes out', Object.values(turtle).every(Boolean), JSON.stringify(turtle));

  const frog = await more(() => {
    const p = stage('frog');
    const [x, y] = [p.x, p.y];
    const row = [150, 280, 410].map((d) => dummy('cookie', x + d - 60, y));
    const bomb = dummy('timer', x - 90, y);
    let lift = 0;
    let safe = true;
    for (let i = 0; i < 150; i++) {
      step(1 / 60);
      lift = Math.max(lift, p.lift || 0);
      if (p.lift > 5) { t.graceT = 0; const hp = t.hp; t.hurt(5); safe &&= t.hp === hp; }
    }
    return { all: row.every((f) => f.hp < 1e6), bomb: bomb.hp === 1e6, lift: lift > 30, safe, home: Math.hypot(p.x - x, p.y - y) < 5 && !p.lift };
  });
  check('the frog hops from head to head and home again, unharmed', Object.values(frog).every(Boolean), JSON.stringify(frog));

  const owl = await more(() => {
    const p = stage('owl');
    const weak = dummy('cookie', p.x + 80, p.y);
    const strong = dummy('cookie', p.x + 200, p.y);
    strong.hp = strong.maxHp = 2e6;
    step(1);
    const first = strong.hp < 2e6 && weak.hp === 1e6;
    const a = weak.hp;
    const b = strong.hp;
    t.hit(weak, 100, 0);
    t.hit(strong, 100, 0);
    return { first, more: b - strong.hp > (a - weak.hp) * 1.3 };
  });
  check('the owl finds the strongest one, who then takes more', owl.first && owl.more, JSON.stringify(owl));

  const peacock = await more(() => {
    const p = stage('peacock');
    const fan = [-0.3, 0, 0.3].map((a) => dummy('cookie', p.x + Math.cos(a) * 150, p.y + Math.sin(a) * 150));
    const behind = dummy('cookie', p.x - 200, p.y);
    step(1.5);
    return { fan: fan.every((f) => f.hp < 1e6), behind: behind.hp === 1e6 };
  });
  check('the peacock\'s feathers spread out ahead', peacock.fan && peacock.behind, JSON.stringify(peacock));

  const otter = await more(() => {
    const p = stage('otter');
    const f = Object.assign(t.addFoe('cookie', p.x + 180, p.y), { hp: 1e6, maxHp: 1e6 });
    step(1.6);
    return { webs: t.act.last.webs.length, tied: t.act.last.webs[0].ends.length >= 3, slow: f.lagT > 0, hurt: f.hp < 1e6 };
  });
  check('the otter\'s net is tied to something, holds and hurts', otter.webs === 1 && otter.tied && otter.slow && otter.hurt, JSON.stringify(otter));

  const lemur = await more(() => {
    const p = stage('lemur');
    p.x -= 300;
    g.input.keys.add('KeyD');
    step(1.5);
    g.input.keys.clear();
    const n = t.act.last.tail.length;
    const f = dummy('cookie', p.x - 60, p.y);
    const off = dummy('cookie', p.x - 60, p.y - 120);
    step(0.1);
    for (let i = 0; i < 10; i++) g.pickups.push({ x: p.x, y: p.y, type: 'coin', value: 1, t: 0, vx: 0, vy: 0 });
    step(0.5);
    g.input.keys.add('KeyD');
    step(0.5);
    g.input.keys.clear();
    return { n, longer: t.act.last.tail.length - n, hurt: f.hp < 1e6, off: off.hp === 1e6 };
  });
  check('the lemur\'s tail hurts and grows with bytes', lemur.n === 5 && lemur.longer === 2 && lemur.hurt && lemur.off, JSON.stringify(lemur));

  const duck = await more(() => {
    const p = stage('duck');
    const [x, y] = [p.x, p.y];
    const f = Object.assign(t.addFoe('cookie', x + 200, y), { hp: 1e6, maxHp: 1e6 });
    step(1);
    p.x -= 260;
    step(1.4);
    const lured = Math.hypot(f.x - x, f.y - y) < 120 && f.hp === 1e6;
    step(0.7);
    return { lured, blown: f.hp < 1e6, free: !t.act.last.seen };
  });
  check('foes go for the duck\'s decoy, and it blows up', Object.values(duck).every(Boolean), JSON.stringify(duck));

  const llama = await more(() => {
    const p = stage('llama');
    const f = dummy('cookie', p.x + 90, p.y);
    const seen = new Set();
    let twice = false;
    let last = -1;
    let n = 0;
    for (let i = 0; i < 1800; i++) {
      const cd = t.act.last.cd;
      step(1 / 60);
      f.x = p.x + 90;
      if (t.act.last.cd <= cd) continue;
      n++;
      twice ||= t.act.last.trick === last;
      last = t.act.last.trick;
      seen.add(last);
    }
    return { n, seen: seen.size, twice, hurt: f.hp < 1e6 };
  });
  check('the llama has four tricks and never the same twice in a row', llama.seen === 4 && !llama.twice && llama.hurt, JSON.stringify(llama));

  const pig = await more(() => {
    const blow = (bytes) => {
      const p = stage('pig');
      t.bytes = bytes;
      const f = dummy('cookie', p.x + 120, p.y);
      step(1.5);
      return [1e6 - f.hp, t.power()];
    };
    const [poor, rich] = [blow(0), blow(80)];
    return { poor, rich };
  });
  check('the more bytes the pig holds, the harder it hits', pig.poor[0] > 0 && pig.rich[0] > pig.poor[0] * 1.8 && pig.rich[1] > pig.poor[1], JSON.stringify(pig));

  const lion = await more(() => {
    const p = stage('lion');
    const f = Object.assign(t.addFoe('cookie', p.x + 65, p.y), { hp: 1e6, maxHp: 1e6 });
    const far = Object.assign(t.addFoe('cookie', p.x - 170, p.y), { hp: 1e6, maxHp: 1e6 });
    step(1);
    const x = far.x;
    step(0.5);
    const held = far.stunT > 0 && Math.abs(far.x - x) < 1;
    return { held, bitten: 1e6 - f.hp > (1e6 - far.hp) * 3 };
  });
  check('the lion pins them down and bites harder', lion.held && lion.bitten, JSON.stringify(lion));

  // Both survive the whole range of waves without touching what is not theirs.
  const grow = await run(() => ['croc', 'fox', 'kangaroo', 'penguin', 'bat', 'flamingo', 'armadillo', 'hamster', 'sloth', 'rooster', 'chameleon'].map((h) => [1, 9].map((w) => {
    const p = stage(h, w);
    const f = Object.assign(t.addFoe('cookie', p.x + (h === 'croc' ? 45 : h === 'armadillo' ? 20 : h === 'hamster' ? 60 : h === 'bat' || h === 'rooster' || h === 'sloth' ? 120 : 150), p.y), { hp: 1e6, maxHp: 1e6 });
    step(1.7);
    return 1e6 - f.hp;
  })));
  check('their own attacks keep up with the waves', grow.every(([a, b]) => a > 0 && b > a * 1.5), JSON.stringify(grow));

  const left = await run(() => {
    stage('chameleon');
    t.addFoe('cookie', g.player.x + 160, g.player.y);
    step(3.6);
    const faint = g.player.faint;
    const worn = look() !== g.art;
    g.leaveTide();
    return worn && faint && !g.player.faint && look() === g.art;
  });
  check('back in the city everyone looks as before', left);

  const city = await run(() => {
    const names = [];
    const key = (k) => { g.input.pressed.add(k); g.dialogKeys(); g.input.pressed.clear(); };
    g.menu();
    key('KeyC');
    for (let i = 0; i < 72; i++) {
      names.push(g.hero + (look() === g.art ? '' : '*'));
      key('ArrowRight');
    }
    const round = g.hero;
    g.input.clicked = true;
    const cell = g.dialogState.spec.extra.children[14].getBoundingClientRect();
    g.input.mouseX = cell.x + 9;
    g.input.mouseY = cell.y + 9;
    g.dialogKeys();
    g.input.clicked = false;
    const clicked = g.hero;
    key('KeyE');
    const closed = !g.dialogState;
    g.startTide();
    const same = g.layer.hero === clicked;
    g.layer.keys['hero:badger']();
    const own = look() === g.art;
    g.leaveTide();
    return { worn: new Set(names).size, own: names.filter((n) => !n.endsWith('*')).join(), round, clicked, closed, same, plain: own, kept: look() !== g.art };
  });
  check('anyone can walk through the city, and a run starts with the same one', city.worn === 72 && city.own === 'badger' && city.round === 'badger' && city.clicked === 'capybara' && city.closed && city.same && city.plain && city.kept, JSON.stringify(city));
} finally {
  await browser.close();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
