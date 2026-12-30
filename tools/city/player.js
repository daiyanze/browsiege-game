// Plays the missions of one page, inside the page, with the clock turned by hand. It presses the keys that a
// person has and only ever goes on foot: whoever takes a car is faster, so this is the slow way to do it.
// eslint-disable-next-line no-unused-vars
function playCity({ most }) {
  const g = window.__browsiege, inp = g.input, STEP = 1 / 60, CELL = 20;
  const list = () => g.missions.list;
  const told = {};
  for (const m of list()) told[m.type] = { n: 0, done: 0, failed: 0, late: 0, dead: 0, secs: 0, left: 0, timed: 0, spare: { min: 1e9 } };
  let secs = 0, last = null, began = 0, way = null, aged = 0, stuck = 0, was = [0, 0], sway = 0, clock = -1, full = 0;
  const press = (k) => { inp.pressed.add(k); if (g.dialogState) g.dialogKeys(); else g.update(STEP); inp.endFrame(); };
  const foot = (x, y, b) => Math.hypot(Math.max(b.x - x, 0, x - b.x - b.w), Math.max(b.y + b.wall - y, 0, y - b.y - b.wall - b.h));

  /** For every spot of the page how far it is to walk to where `there` is true. */
  function map(there) {
    const w = Math.ceil(g.world.pageW / CELL), h = Math.ceil(g.world.pageH / CELL), far = new Int32Array(w * h).fill(-1);
    const free = new Uint8Array(w * h), q = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = (i + 0.5) * CELL, y = (j + 0.5) * CELL;
      if (!g.world.circleFree(x, y, g.player.r)) continue;
      free[j * w + i] = 1;
      if (there(x, y)) { far[j * w + i] = 0; q.push(j * w + i); }
    }
    for (let k = 0; k < q.length; k++) {
      const c = q[k], i = c % w, j = (c / w) | 0;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = (j + b) * w + i + a;
        if (i + a < 0 || i + a >= w || j + b < 0 || j + b >= h || !free[n] || far[n] >= 0) continue;
        far[n] = far[c] + 1; q.push(n);
      }
    }
    return { w, h, far };
  }
  /** Down the slope of the map. */
  function walk(m) {
    const p = g.player, i = Math.floor(p.x / CELL), j = Math.floor(p.y / CELL);
    let best = null, low = 1e9;
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
      const n = (j + b) * m.w + i + a;
      if (i + a < 0 || i + a >= m.w || j + b < 0 || j + b >= m.h || m.far[n] < 0) continue;
      const x = (i + a + 0.5) * CELL, y = (j + b + 0.5) * CELL, v = m.far[n] + Math.hypot(x - p.x, y - p.y) / CELL * 0.6;
      if (v < low && g.world.circleFree((x + p.x) / 2, (y + p.y) / 2, p.r - 1)) { low = v; best = [x, y]; }
    }
    if (!best) return;
    const dx = best[0] - p.x, dy = best[1] - p.y;
    if (dx > 5) inp.keys.add('KeyD'); if (dx < -5) inp.keys.add('KeyA');
    if (dy > 5) inp.keys.add('KeyS'); if (dy < -5) inp.keys.add('KeyW');
    inp.keys.add('ShiftLeft');
  }
  const aim = (x, y) => { inp.mouseX = x - window.scrollX; inp.mouseY = y - window.scrollY; };
  /** The gun while there are shots, then the hammer. */
  function shoot(x, y, d) {
    const want = g.profile.ammo > 0 && d > 26 ? 1 : 0;
    if (g.player.weapon !== want) inp.pressed.add('Digit' + (want + 1));
    aim(x, y);
    inp.mouseDown = true;
  }

  while (secs < most && !g.missions.finished) {
    secs += STEP;
    inp.keys.clear();
    inp.mouseDown = false;
    if (g.dialogState) { press('KeyE'); if (g.dialogState) g.close(); continue; }
    const p = g.player;
    if (g.missions.offered() && g.mode === 'play') {
      press('KeyT'); press('KeyE');
      const m = g.missions.active();
      if (m) { last = m; began = secs; told[m.type].n++; way = null; clock = -1; }
      continue;
    }
    const m = g.missions.active();
    if (m && g.mode === 'play') {
      const o = m.objs[m.idx];
      if (m.timeLeft > clock) full = m.timeLeft;
      clock = m.timeLeft;
      const at = o.t === 'checkpoints' ? o.pts[o.i] : g.missions.target();
      const foes = g.npcs.filter((n) => !n.dead && ['mod', 'admin', 'goon'].includes(n.kind)).map((n) => [Math.hypot(n.x - p.x, n.y - p.y), n]).sort((a, b) => a[0] - b[0]);
      if (at) {
        const near = Math.hypot(at.x - p.x, at.y - p.y), block = at.block, d = block ? foot(p.x, p.y, block) : near;
        if (!way || (aged += STEP) > (o.t === 'kill' ? 0.5 : 2.5)) { aged = 0; way = map(block ? (x, y) => foot(x, y, block) < 31 : (x, y) => Math.hypot(x - at.x, y - at.y) < (o.t === 'kill' ? 30 : Math.max(16, at.r - 8))); }
        const there = o.t === 'hold' ? d < 32 : o.t === 'destroy' ? d < 31 : o.t === 'kill' ? near < 26 : false;
        if (!there) walk(way);
        if (o.t === 'hold' && there) inp.keys.add('KeyE');
        if (o.t === 'destroy' && there) shoot(Math.max(block.x + 4, Math.min(block.x + block.w - 4, p.x)), Math.max(block.y + 4, Math.min(block.y + block.h - 4, p.y - block.wall)), 0);
        if (o.t === 'kill' && o.npc && near < 260) shoot(o.npc.x, o.npc.y - 14, near);
      }
      if (!inp.mouseDown && foes[0] && foes[0][0] < 190) shoot(foes[0][1].x, foes[0][1].y - 14, foes[0][0]);
      // Caught on a corner: a step aside.
      if (secs % 0.5 < STEP) { stuck = Math.hypot(p.x - was[0], p.y - was[1]) < 6 && inp.keys.has('ShiftLeft') ? stuck + 1 : 0; was = [p.x, p.y]; if (stuck > 1) { sway = 0.4; way = null; } }
      if (sway > 0) { sway -= STEP; inp.keys.clear(); inp.keys.add(['KeyA', 'KeyW', 'KeyD', 'KeyS'][(stuck + Math.floor(secs)) % 4]); }
    }
    const timed = clock;
    g.update(STEP);
    inp.endFrame();
    if (last && last.state === 'done') {
      const t = told[last.type];
      t.done++; t.secs += secs - began; if (timed > 0) { t.timed++; t.left += timed / full; t.spare.min = Math.min(t.spare.min, timed); }
      last = null;
    } else if (last && last.state === 'waiting') { const t = told[last.type]; t.failed++; if (g.mode === 'dead') t.dead++; else t.late++; last = null; }
  }
  inp.keys.clear();
  const open = g.missions.active();
  return { done: g.missions.finished, secs, told, open: open && { type: open.type, step: open.objs[open.idx].t, at: g.missions.target(), me: [g.player.x, g.player.y] } };
}
