// The rounds of the combo game that both builds have to play alike. See run.mjs.
const state = () => JSON.stringify(__combo.sim.s) + __combo.mode;
/** A frame on the title first, where the clocks of the two may start apart. */
const begin = (tap, length) => async (page) => {
  await page.waitForFunction(() => window.__combo);
  await page.evaluate(() => SAME.frame(0));
  if (!tap) return;
  await page[tap](`#runs button:nth-child(${length})`);
  await page[tap]('#cast button:nth-child(3)');
  await page[tap]('#start');
};
export const scenes = {
  /** The bots by themselves, behind the title and the little films of the skills. */
  title: {
    state, also: '#title .film',
    // The page measures itself again up to 1.5 real seconds after it has loaded, which wipes the films.
    begin: async (page) => { await page.waitForTimeout(1800); await begin()(page); },
    // Which films are in sight is for us to say, because the browser takes its time over it.
    before: () => {
      globalThis.IntersectionObserver = class {
        list = [];
        constructor(f) { globalThis.sight = (from, to) => f(this.list.map((target, i) => ({ target, isIntersecting: i >= from && i < to }))); }
        observe(c) { this.list.push(c); }
      };
    },
    play: (i) => {
      document.querySelector('#title details').open = true;
      // There are two lists, the second one in the pause.
      if (i % 150 === 0) sight((i / 150) * 6 % 36, (i / 150) * 6 % 36 + 6);
    },
  },
  keys: { state, begin: begin('click', 1), play: fight },
  upright: { device: 'iPhone 13', state, begin: begin('tap', 2), play: fight },
  lying: { device: 'iPhone 13 landscape', state, begin: begin('tap', 3), play: fight },
};
/** A fight in which every skill, a boss and a defeat come by. */
function fight(i, S) {
  const s = __combo.sim.s;
  const me = s.people[0];
  const cast = matchMedia('(pointer:coarse)').matches ? null : 'Digit1';
  const ALL = (S.all ??= [...new Set([...'HFREW'].flatMap((a) => [...'HFREW'].flatMap((b) => [...'HFREW'].map((c) => [...'HFREW'].filter((k) => a + b + c !== '' && [a, b, c].includes(k)).flatMap((k) => [a, b, c].filter((x) => x === k)).join('')))))]);
  if (__combo.mode === 'play' && i < 1500) {
    // Nobody falls before their time, and a new skill is at hand every 40 frames.
    if (i % 20 === 0) for (const p of s.people) p.hp = Math.max(p.hp, 60);
    if (i % 40 === 1) me.skills = [{ id: ALL[Math.floor(i / 40) % ALL.length], level: 1 + (i % 3), cd: 0 }, { id: 'HHH', level: 1, cd: 0 }];
    if (i === 400) Object.assign(s, { stage: 4, phase: 'rest', t: 0.2, foes: [], queue: [] });
  }
  if (i === 1500) for (const p of s.people) { p.hp = 0; p.down = true; }
  if (cast) {
    const keys = { KeyD: [140, 60], KeyA: [190, 45], ArrowRight: [230, 20], KeyW: [97, 30], KeyS: [131, 22], ArrowUp: [310, 40], Digit1: [40, 5], Digit2: [107, 9], Numpad3: [151, 4], KeyQ: [333, 7] };
    for (const [code, [every, long]] of Object.entries(keys)) { if (i % every === 3) S.key('keydown', code); if (i % every === 3 + long) S.key('keyup', code); }
    if (i === 600 || i === 620) S.key('keydown', 'Escape');
    if (i === 700 || i === 760) S.key('keydown', 'KeyM');
    return;
  }
  const F = (S.fingers ??= {});
  const all = () => Object.entries(F).map(([id, [x, y]]) => [+id, x, y]);
  const down = (id, x, y) => { F[id] = [x, y]; S.touch('touchstart', all(), [[id, x, y]]); };
  const [sx, sy] = [innerWidth * 0.3, innerHeight * 0.6];
  const n = i % 200;
  if (n === 10) down(1, sx, sy);
  if (n > 10 && n < 170 && F[1]) { F[1] = [Math.round(sx + Math.sin(i * 0.05) * 90), Math.round(sy + Math.cos(i * 0.083) * 70)]; S.touch('touchmove', all(), [[1, ...F[1]]]); }
  if (n === 120) down(2, sx + 90, sy);
  if (n === 130) { const f = F[2]; delete F[2]; S.touch('touchend', all(), [[2, ...f]]); }
  // Now and then the end of a touch never arrives.
  if (n === 170) { const f = F[1]; delete F[1]; if (i < 900 || i > 1100) S.touch('touchend', all(), [[1, ...f]]); }
  if (i % 40 === 3 && __combo.mode === 'play') document.querySelector('#skills button').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
}
