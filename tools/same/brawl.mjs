// The rounds of the brawl that both builds have to play alike. See run.mjs.
const state = () => JSON.stringify(brawl.sim.s) + brawl.mode;
const begin = (tap) => async (page) => {
  await page.waitForSelector('#heroes button');
  await page[tap]('[data-hero=frog]');
  await page[tap]('#start');
};
export const scenes = {
  keys: {
    state, begin: begin('click'),
    play: (i, S) => {
      const keys = { KeyD: [140, 60], KeyA: [190, 45], ArrowRight: [230, 20], Space: [47, 6], KeyJ: [61, 25], KeyK: [170, 4], KeyL: [210, 18], KeyW: [97, 30], KeyS: [131, 22] };
      for (const [code, [every, long]] of Object.entries(keys)) { if (i % every === 0) S.key('keydown', code); if (i % every === long) S.key('keyup', code); }
      // Pressed and let go between two frames.
      if (i % 83 === 5) { S.key('keydown', 'KeyJ'); S.key('keyup', 'KeyJ'); }
      if (i === 600) { S.key('keydown', 'Escape'); }
      if (i === 620) { S.key('keydown', 'Escape'); }
      if (i === 700 || i === 760) S.key('keydown', 'KeyM');
      if (i === 1300) brawl.sim.s.lives = [3, 1];
      if (i === 1350) Object.assign(brawl.sim.s.fighters[6], { out: 0, y: 2000 });
    },
  },
  upright: { device: 'iPhone 13', state, begin: begin('tap'), play: thumbs },
  lying: { device: 'iPhone 13 landscape', state, begin: begin('tap'), play: thumbs },
};
/** Two thumbs: one that steers and one that goes from button to button. */
function thumbs(i, S) {
  const F = (S.fingers ??= {});
  const all = () => Object.entries(F).map(([id, [x, y]]) => [+id, x, y]);
  const down = (id, x, y) => { F[id] = [x, y]; S.touch('touchstart', all(), [[id, x, y]]); };
  const move = (id, x, y) => { if (F[id]) { F[id] = [x, y]; S.touch('touchmove', all(), [[id, x, y]]); } };
  const up = (id) => { const f = F[id]; if (f) { delete F[id]; S.touch('touchend', all(), [[id, ...f]]); } };
  const [sx, sy] = [innerWidth * 0.2, innerHeight - 90];
  const at = (b) => { const r = document.getElementById(`b-${b}`).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  if (i % 200 === 10) down(1, sx, sy);
  if (i % 200 > 10 && i % 200 < 170) move(1, sx + Math.sin(i * 0.05) * 70, sy + Math.cos(i * 0.083) * 50);
  if (i % 200 === 170) up(1);
  const n = i % 48;
  const which = ['hit', 'jump', 'jump', 'trick', 'hit', 'jump', 'guard'][Math.floor(i / 48) % 7];
  if (n === 4) down(2, ...at(which));
  if (n === 14 && i % 5 === 0) move(2, ...at('hit'));
  if (n === 24) up(2);
  // A finger whose end never arrives.
  if (i === 900) { down(3, ...at('guard')); delete F[3]; }
  // Off the page with both jumps gone.
  if (i === 1000) Object.assign(brawl.sim.s.fighters[0], { x: 150, y: 700, on: -1, jumps: 2, vx: 0, vy: 0, act: { do: 'free' }, rescued: false, out: 0 });
  if (i === 1002) { up(2); down(2, ...at('jump')); }
}
