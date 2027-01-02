// The rounds of the shooter that both builds have to play alike. See run.mjs.
/** The mouse on the ground is found by another sum, which differs in the last digits. */
const state = () => JSON.stringify(unpack.sim.s, (_, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v)) + unpack.state + unpack.look;
/** Nothing here may depend on real time: no lock of the mouse, and what is put off waits for our clock. */
const before = () => {
  Element.prototype.requestPointerLock = undefined;
  const all = (globalThis.later = []);
  globalThis.setTimeout = (f, ms = 0) => all.push([performance.now() + ms, f]);
  // Three.js draws lots for whatever it makes, so chance starts anew with every frame.
  globalThis.luck = 1;
  Math.random = () => { luck = (luck + 0x6d2b79f5) | 0; let t = Math.imul(luck ^ (luck >>> 15), 1 | luck); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
};
const begin = (look, map, size) => async (page) => {
  await page.waitForFunction(() => window.unpack && document.querySelector('#maps [data-value]'));
  await page.click(`#maps [data-value=${map}]`);
  await page.click(`#set-size [data-value="${size}"]`);
  await page.click('#cast button:nth-child(12)');
  await page.evaluate(() => SAME.frame(0));
  await page.evaluate((look) => { luck = 5; document.querySelector(`[data-look=${look}]`).click(); }, look);
};
/**
 * `near` allows for what is drawn another way on purpose: the marks over the heads are never hidden any more, a ring no
 * longer shines through somebody one looks through, and small pictures are blurred a little differently. The sounds are
 * the same, made in another order.
 */
const more = { size: { width: 640, height: 360 }, near: 35, loose: true, before, state, play };
export const scenes = {
  eyes: { ...more, begin: begin('eyes', 'shop', 5) },
  above: { ...more, begin: begin('above', 'beach', 5) },
  crowd: { ...more, begin: begin('eyes', 'beach', 16) },
};
/** A fight in which everything that can be bought and thrown, the bomb and a defeat come by. */
function play(i, S) {
  luck = i;
  for (let n = later.length; n--;) if (later[n][0] <= performance.now()) later.splice(n, 1)[0][1]();
  const s = unpack.sim.s, me = s.people[0], mouse = (type, more) => (type === 'mousedown' ? document.querySelector('#stage') : window).dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, ...more }));
  // The shaking of the camera, too, whatever else was made in this frame.
  if (i === 0) { me.money = 16000; const { view } = unpack, { draw } = view; view.draw = function (...a) { luck = S.now = (S.now ?? 0) + 1; return draw.apply(this, a); }; }
  for (const [at, code] of [[5, 'Digit4'], [15, 'Digit1'], [25, 'Digit7'], [30, 'Digit1'], [36, 'Digit3'], [40, 'Digit4'], [45, 'Digit5'], [48, 'Digit0'], [560, 'KeyV'], [640, 'KeyV'], [700, 'KeyP'], [715, 'Escape'], [730, 'KeyM'], [760, 'KeyM'], [420, 'KeyN'], [470, 'KeyN']]) if (i === at) { S.key('keydown', code); S.key('keyup', code); }
  if (i === 60) s.t = 0.05;
  // Nobody of ours falls before their time.
  if (i > 60 && i < 760) for (const p of s.people) if (!p.team) p.hp = Math.max(p.hp, 60);
  if (i === 80) { me.night = true; const o = s.people.at(-1); Object.assign(o, { x: me.x + 1.5, z: me.z - 5, vx: 0, vz: 0, hp: 30 }); }
  // One of each in hand, one after the other.
  if (i > 100 && i < 560 && i % 24 === 0) {
    const all = ['errorNade', 'mosaic', 'whitePage', 'pinMine', 'hammer', me.pistol, me.main].filter(Boolean), gun = all[(i / 24) % all.length];
    if (gun in me.bag || all.indexOf(gun) < 4) me.bag[gun] = 1;
    me.hand = gun;
  }
  if (i === 300) Object.assign(s.bomb, { state: 'set', x: me.x + 1, z: me.z - 2, t: 30, site: 'A' });
  if (i === 520) s.bomb.t = 0.1;
  if (i === 770) me.hp = 0;
  const keys = { KeyW: [140, 60], KeyA: [190, 45], ArrowRight: [230, 20], KeyS: [97, 30], KeyD: [131, 22], ShiftLeft: [310, 40], KeyC: [170, 30], Space: [107, 9], KeyR: [151, 4], KeyE: [333, 7], KeyF: [805, 60] };
  for (const [code, [every, long]] of Object.entries(keys)) { if (i % every === 3) S.key('keydown', code); if (i % every === 3 + long) S.key('keyup', code); }
  const x = innerWidth * (0.5 + 0.2 * Math.sin(i * 0.013)), y = innerHeight * (0.45 + 0.3 * Math.cos(i * 0.021));
  mouse('mousemove', { clientX: x, clientY: y, movementX: Math.round(9 * Math.sin(i * 0.03)), movementY: Math.round(3 * Math.cos(i * 0.05)) });
  if (i % 24 === 8) mouse('mousedown', { button: 0 });
  if (i % 24 === 18) mouse('mouseup', { button: 0 });
  if (i % 200 === 150) mouse('mousedown', { button: 2 });
  if (i % 200 === 190) mouse('mouseup', { button: 2 });
}
