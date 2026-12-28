// The rounds of the zombie escape that both builds have to play alike. See run.mjs.
const state = () => JSON.stringify([__escape.sim.s, __escape.input], (_, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v)) + __escape.mode + __escape.purse;
/** What is put off waits for our clock, nothing locks the mouse, and chance starts anew with every frame, because three.js draws lots too. */
const before = () => {
  Element.prototype.requestPointerLock = undefined;
  const all = (globalThis.later = []);
  globalThis.setTimeout = (f, ms = 0) => all.push([performance.now() + ms, f]);
  globalThis.luck = 1;
  Math.random = () => { luck = (luck + 0x6d2b79f5) | 0; let t = Math.imul(luck ^ (luck >>> 15), 1 | luck); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
const begin = (view, hero) => async (page) => {
  await page.waitForFunction(() => window.__escape);
  await page.evaluate(([view, hero]) => {
    luck = 3;
    document.querySelector('#start').click();
    document.querySelector(`[data-view=${view}]`).click();
    document.querySelector(`#grid button:nth-child(${hero})`).click();
    luck = 5;
    document.querySelector('#leave').click();
  }, [view, hero]);
};
/**
 * In depth all is drawn by other means, so there it only has to look the same. `near` allows for the shadow of
 * somebody one looks through, which now lies under all of them, and for guns that are a tenth of a pixel thinner.
 */
const more = { size: { width: 640, height: 360 }, also: '#deep, #over, #strip', loose: true, before, state, play };
const phone = { ...more, device: 'iPhone 13 landscape', play: touch };
export const scenes = {
  above: { ...more, begin: begin('above', 1) },
  behind: { ...more, near: 60, begin: begin('behind', 4) },
  eyes: { ...more, near: 40, begin: begin('eyes', 32) },
  phone: { ...phone, begin: begin('above', 25) },
  phoneBehind: { ...phone, near: 40, begin: begin('behind', 9) },
};
/** Past every place of the way, with every gun, thing and gift, to being bitten and losing. */
function play(i, S) {
  luck = i;
  for (let n = later.length; n--;) if (later[n][0] <= performance.now()) later.splice(n, 1)[0][1]();
  const { sim } = __escape, { s } = sim, me = s.people[0], press = (code) => { S.key('keydown', code); S.key('keyup', code); };
  const mouse = (type, x) => (type === 'pointerdown' ? document.querySelector('#stage') : window).dispatchEvent(new PointerEvent(type, { pointerType: 'mouse', bubbles: true, cancelable: true, ...x }));
  if (i === 0) { me.bytes = 2000; const { art, deep } = __escape; for (const o of [art, deep]) if (o) { const { draw } = o; o.draw = function (...a) { luck = S.now = (S.now ?? 0) + 1; return draw.apply(this, a); }; } }
  for (const [at, code] of [[8, 'ArrowRight'], [12, 'KeyE'], [16, 'KeyS'], [20, 'Space'], [26, 'KeyB'], [44, 'Enter'], [700, 'KeyP'], [712, 'Escape'], [716, 'KeyM'], [730, 'KeyM']]) if (i === at) press(code);
  const go = (x, y) => s.people.forEach((p, n) => { p.x = p.ox = x + (n % 4) * 34 - 50; p.y = p.oy = y + (n >> 2) * 34; p.up = 0; p.pit = 0; });
  const foe = (n, x, y, kind = n % 3) => s.popups.push({ id: 9000 + n, kind, face: 1, x, y, ox: x, oy: y, kx: 0, ky: 0, hp: 160, slow: 0, ice: 0, daze: 0, mire: 0, mark: 0, claw: 0, clawCd: 0, walk: 0, up: 0, vup: 0, off: false, hopCd: 0, hx: 0, hy: 0, climb: 0, pit: 0, bx: x, by: y });
  if (i === 70) { s.first = true; go(600, 5000); }
  if (i === 260) { Object.assign(s, { stage: 1, phase: 'hold', done: 0.2, crash: 3950 }); go(600, 3440); }
  if (i === 420) { Object.assign(s, { stage: 2, phase: 'hold', done: 0.5, bridge: 6, crash: 2950 }); go(600, 2500); }
  if (i === 540) { Object.assign(s, { stage: 3, phase: 'board', board: 3, bridge: 12, crash: 1100 }); go(600, 420); }
  if (i > 60 && i < 760 && me.human) {
    // Nobody of ours is bitten before their time.
    for (const p of s.people) { p.bites = 0; if (!p.human && p.id < 8) Object.assign(p, { human: true, turn: 0, down: 0 }); }
    if (i % 40 === 5 && s.popups.length < 30) for (let n = 0; n < 4; n++) foe(i * 10 + n, me.x + 170 * Math.cos(n * 1.7 + i), me.y + 170 * Math.sin(n * 1.7 + i));
    const guns = ['rifle', 'smg', 'shotgun', 'rocket', 'loadBeam', 'dart', 'pinMine', 'webCrawler', 'wifiRouter', 'scrollSaw', 'lagGun', 'hammer', 'shield', 'capsLock', 'copyPaste', 'massMail', 'endless', 'magnifier', 'cursor', 'firewall', 'flooder'];
    if (i % 24 === 0) { me.gun = guns[(i / 24) % guns.length]; me.ammo = 20; me.reload = 0; me.gift = 0; s.people.slice(1, 6).forEach((p, n) => { p.gun = guns[(i / 24 + n) % guns.length]; p.ammo = 9; }); }
    if (i % 60 === 30) me.item = ['freeze', 'wall', 'nade'][((i - 30) / 60) % 3];
    if (i === 200) for (let n = 0; n < 6; n++) s.bytes.push({ id: 500 + n, x: me.x + 60 + n * 24, y: me.y - 50, ox: me.x + 60 + n * 24, oy: me.y - 50, vx: 0, vy: 0, t: 6, n: n % 2 ? 5 : 20 });
  }
  if (i === 650) Object.assign(s, { phase: 'run', stage: 2 }), go(600, 2700);
  if (i === 760) { sim.turn(me, 3, 'claw'); }
  if (i === 850) for (const p of s.people) p.human = false;
  const keys = { KeyW: [140, 60], KeyA: [190, 45], ArrowRight: [130, 30], KeyS: [97, 20], KeyD: [131, 22], Space: [107, 9], KeyR: [251, 4], KeyE: [60, 7] };
  if (i > 60) for (const [code, [every, long]] of Object.entries(keys)) { if (i % every === 33) S.key('keydown', code); if (i % every === (33 + long) % every) S.key('keyup', code); }
  if (i > 50) mouse('pointermove', { clientX: innerWidth * (0.5 + 0.3 * Math.sin(i * 0.013)), clientY: innerHeight * (0.45 + 0.3 * Math.cos(i * 0.021)), movementX: Math.round(9 * Math.sin(i * 0.03)), movementY: Math.round(3 * Math.cos(i * 0.05)) });
  if (i > 50 && i % 24 === 2) mouse('pointerdown', { button: 0 });
  if (i > 50 && i % 24 === 20) mouse('pointerup', { button: 0 });
}
/** Two thumbs: the left one walks, the right one looks around and jumps. */
function touch(i, S) {
  luck = i;
  for (let n = later.length; n--;) if (later[n][0] <= performance.now()) later.splice(n, 1)[0][1]();
  const { sim } = __escape, { s } = sim, me = s.people[0];
  if (i === 0) { const { art, deep } = __escape; for (const o of [art, deep]) if (o) { const { draw } = o; o.draw = function (...a) { luck = S.now = (S.now ?? 0) + 1; return draw.apply(this, a); }; } }
  if (i === 10) document.querySelector('#shelves button:nth-child(2)').click();
  if (i === 14) document.querySelector('#buy').click();
  if (i === 30) document.querySelector('#ready').click();
  if (i < 40) return;
  const left = [1, 120, 200], at = [1, 120 + 50 * Math.sin(i * 0.02), 200 + 50 * Math.cos(i * 0.017)], right = [2, 560 + ((i % 90) - 50) * 2, 180], down = i % 300 > 5 && i % 300 < 250, two = i % 90 > 50 && i % 90 < 75;
  if (i % 300 === 5) S.touch('touchstart', two ? [left, right] : [left], [left]);
  if (down) S.touch('touchmove', two ? [at, right] : [at], two ? [at, right] : [at]);
  if (i % 90 === 50) S.touch('touchstart', down ? [at, right] : [right], [right]);
  if (two && !down) S.touch('touchmove', [right], [right]);
  if (i % 90 === 75) S.touch('touchend', down ? [at] : [], [right]);
  if (i % 90 === 20) S.touch('touchstart', down ? [at, [3, 600, 100]] : [[3, 600, 100]], [[3, 600, 100]]);
  if (i % 90 === 23) S.touch('touchend', down ? [at] : [], [[3, 600, 100]]);
  if (i % 300 === 250) S.touch('touchend', two ? [right] : [], [at]);
}
