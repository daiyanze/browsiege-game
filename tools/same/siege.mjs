// The rounds of the siege that both builds have to play alike. See run.mjs.
const state = () => JSON.stringify(__siege.sim.s) + __siege.mode + __siege.shop + __siege.picked;
/** The page measures itself again up to 1.5 real seconds after it has loaded, which wipes the picture. */
const begin = (level) => async (page) => {
  await page.waitForFunction(() => window.__siege);
  await page.waitForTimeout(1800);
  await page.evaluate((level) => { SAME.frame(0); if (level >= 0) document.querySelectorAll('#levels button')[level].click(); }, level);
};
export const scenes = {
  title: { state, begin: begin(-1), play: () => {} },
  mouse: { state, begin: begin(3), play: siege },
  /** Another level, with the map on its side and longer than the screen. */
  upright: { device: 'iPhone 13', state, begin: begin(8), play: siege },
  lying: { device: 'iPhone 13 landscape', state, begin: begin(4), play: siege },
};
/** Animals of every kind, six at a time, dragged from the shop, moved, raised and turned while the waves come. */
function siege(i, S) {
  const G = __siege;
  const s = G.sim.s;
  const mouse = !matchMedia('(pointer:coarse)').matches;
  const board = document.getElementById('board');
  /** Where a place on the map is on the screen. */
  const at = (x, y) => { const r = board.getBoundingClientRect(); const [u, v] = G.board.toPicture(x, y); return [Math.round(r.x + u), Math.round(r.y + v)]; };
  const middle = (el) => { const r = el.getBoundingClientRect(); return [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; };
  const send = (what, el, [x, y]) => {
    if (mouse) el.dispatchEvent(new PointerEvent(`pointer${what}`, { pointerType: 'mouse', clientX: x, clientY: y, bubbles: true, cancelable: true }));
    else {
      const t = new Touch({ identifier: 1, target: el, clientX: x, clientY: y });
      el.dispatchEvent(new TouchEvent({ down: 'touchstart', move: 'touchmove', up: 'touchend' }[what], { touches: what === 'up' ? [] : [t], changedTouches: [t], bubbles: true, cancelable: true }));
    }
  };
  const key = (code, k = code) => dispatchEvent(new KeyboardEvent('keydown', { code, key: k, bubbles: true, cancelable: true }));
  const lift = mouse ? 0 : G.board.c * 1.1;
  if (mouse && (i === 500 || i === 520)) key('KeyP');
  if (G.mode !== 'play') { if (i % 60 === 0 && G.mode === 'done') document.getElementById('again').click(); return; }
  if (i % 200 === 0) { s.lives = 20; s.money = 3000; }
  // The next six take the places of those before them.
  if (i % 240 === 0) { G.team = G.KINDS.slice((i / 40) % 36, (i / 40) % 36 + 6); s.pets.splice(0, Math.max(0, s.pets.length - 10)); }
  const n = i % 40;
  const roads = G.sim.paths();
  const road = roads[0];
  if (n === 2) {
    // Beside the road, about a third of the way along.
    S.to = null;
    for (let k = 3 + Math.floor(i / 40) % 6; k < road.length - 2 && !S.to; k++) for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const [x, y] = [road[k][0] + dx, road[k][1] + dy];
      if (!S.to && !road.some(([a, b]) => a === x && b === y) && typeof G.sim.fits([[x, y]], 0) !== 'string') S.to = [x, y];
    }
    S.card = document.querySelectorAll('#shop [data-kind]')[Math.floor(i / 40) % 6];
    if (S.to) send('down', S.card, middle(S.card));
  }
  if (n > 2 && n < 12 && S.to) { const [a, b] = [middle(S.card), at(...S.to)]; const k = (n - 2) / 9; send('move', S.card, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] + lift - a[1]) * k].map(Math.round)); }
  if (n === 12 && S.to) { const b = at(...S.to); send('up', S.card, [b[0], Math.round(b[1] + lift)]); }
  const pet = s.pets[Math.floor(i / 40) % Math.max(1, s.pets.length)];
  if (n === 16 && pet) G.pick(pet.id);
  if (mouse) {
    if (n === 18) key('KeyR'); if (n === 20) key('KeyU'); if (n === 22) key('Escape'); if (n === 24) key('Space');
    if (i === 610 || i === 660) key('KeyM'); if (i === 700 || i === 1100) key('KeyF');
    if (i % 200 === 30) key('Digit2', '2'); if (i % 200 === 34) send('move', board, at(5, 5)); if (i % 200 === 36) key('Digit2', '2');
  } else {
    for (const [f, id] of [[18, 'turn'], [20, 'raise'], [24, 'go']]) if (n === f && !document.getElementById(id).disabled) document.getElementById(id).click();
    if (i === 700 || i === 1100) document.getElementById('fast').click();
    // Looks about on an empty place.
    if (i % 200 > 25 && i % 200 < 36) { const [x, y] = middle(board); send(i % 200 === 26 ? 'down' : i % 200 === 35 ? 'up' : 'move', board, [x, y - (i % 200) * 3]); }
  }
  // The boss, and in the end a defeat.
  if (i === 800) s.wave = Math.max(s.wave, G.LEVELS[G.level].waves.length - 2);
  if (i === 1500) { s.lives = 1; s.pets = []; }
}
