// One whole run of the popup tide, played inside the page with the clock turned by hand.
// It only presses the keys that a person has. `keen` sees everything in time, `slow` thinks four times
// slower and errs, `still` never moves. What it looks at are the same numbers that the page draws.
// eslint-disable-next-line no-unused-vars
function playTide({ player, weapon, hero, most, kit = {} }) {
  const g = window.__browsiege, t = g.layer, inp = g.input;
  t.ui.settled = () => true;
  const press = (k) => { inp.pressed.add(k); t.update(0.016); inp.pressed.clear(); };
  const slow = player === 'slow';
  const DIR = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7]];
  /** From a point to a stretch of line. */
  const off = (x, y, a, b) => {
    const vx = b.x - a.x, vy = b.y - a.y, k = Math.max(0, Math.min(1, ((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy || 1)));
    return Math.hypot(x - a.x - vx * k, y - a.y - vy * k);
  };
  /** Whether a foe that is about to charge would come through here. */
  const inWay = (f, x, y, far, wide) => {
    const ux = Math.cos(f.face), uy = Math.sin(f.face), al = (x - f.x) * ux + (y - f.y) * uy;
    return al > -20 && al < far && Math.abs((x - f.x) * uy - (y - f.y) * ux) < wide;
  };
  // Specials that are best kept at the length of an arm.
  const WIDE = new Set('fakeClose unreadDot liveRoom slideLock blueScreen hungWindow stuckBar miniPlayer stopLight tabHoard flyText nightMode copyPaste memLeak fakeScan endlessFeed spamStorm setupWizard popKing dateBook mapPin trashCan rainApp survey brokeDisk jamPrint zoomLens voiceBot weakPass zipPack groupCall mixLang topThree adWall hotServer badCert sendAway undoArrow lootBox lostRoute botNet trapSub dataHall lockGang'.split(' '));
  const NONE = { dangers: [], waves: [], bubbles: [], routes: [] };

  function shop() {
    for (let r = 0; r < 2; r++) {
      const rank = (k) => { const w = t.wares[k].what; return w.boost === 'dockStation' ? (t.arms.length >= t.slots ? 1.5 : 0) : w.weapon ? 1 : 0; };
      for (const k of [0, 1, 2, 3].sort((x, y) => rank(y) - rank(x))) {
        const x = t.wares[k];
        if (!x.sold && x.price <= t.bytes) press('Digit' + (k + 1));
      }
      if (r || t.bytes <= 30) break;
      press('KeyR');
    }
    press('KeyE');
  }

  /** How good it would be to go this way. */
  function worth(d, P, melee, fresh) {
    const x = P.x + d[0] * 50, y = P.y + d[1] * 50, a = t.area;
    let s = 0;
    if (!d[0] && !d[1]) s += hero === 'flamingo' ? 0.35 : hero === 'goat' ? -1 : 0;
    if (x < a.x + 30 || y < a.y + 110 || x > a.x + a.w - 30 || y > a.y + a.h - 30) s -= 3;
    if (hero !== 'bat' && !g.world.circleFree(P.x + d[0] * 24, P.y + d[1] * 24, 8)) s -= 4;
    for (const f of t.foes) {
      const q = Math.hypot(f.x - x, f.y - y);
      if (f.kind === 'banner') { if (f.state !== 'rest' && Math.abs(f.y - y) < 45) s -= 5; continue; }
      if (f.kind === 'boss') {
        const gp = Math.hypot(Math.max(0, Math.abs(f.x - x) - 108), Math.max(0, y - f.y - 20));
        if (f.state === 'guard') s -= gp < 220 ? (220 - gp) / 50 : 0;
        else s -= melee ? (gp < 22 ? 4 : gp / 90) : gp < 110 ? (110 - gp) / 25 : gp > 260 ? (gp - 260) / 100 : 0;
        continue;
      }
      if (f.kind === 'timer') { s -= q < 115 ? (115 - q) / 18 : 0; continue; }
      if ((f.kind === 'privateTab' || f.kind === 'mapPin') && f.state === 'guard') continue;
      if (f.kind === 'pageLoad' && f.state === 'aim') { if (inWay(f, x, y, 390, 34)) s -= 4; continue; }
      if (f.kind === 'textTrain') { if (Math.abs(f.y - y) < 46) s -= 5; continue; }
      if (f.kind === 'offLine') { s -= q < 160 && f.state === 'open' ? 2.5 : q < 70 ? 2 : 0; continue; }
      // The helpers of a boss keep out of reach and have to go first: after them.
      if (/^app(Quit|Key|Shot|Fast|Wall)$/.test(f.kind)) { s -= q > 170 ? q / 170 : 0; if (q < 50) s -= 2; continue; }
      if (f.kind === 'lowPower') s -= q < 130 ? 1 : 0;
      if (f.kind === 'dropMenu' && f.state !== 'rest') { if (Math.abs(f.x - x) < 45 && y > f.y - 10 && y < f.y + 130) s -= 3; continue; }
      if (f.kind === 'deadLink' && f.mate && !f.mate.dead && f.fireT < 0.35) s -= 3 * Math.max(0, 1 - off(x, y, f, f.mate) / 28);
      if (f.kind === 'fakeMouse' && (f.state === 'aim' || f.state === 'dash')) { if (inWay(f, x, y, 320, 30)) s -= 3; continue; }
      if (f.kind === 'loudAd' && f.state === 'open') s -= 0.6;
      if (f.kind === 'tourGuide' || f.kind === 'grabCart') { s += 0.8 * Math.max(0, 1 - q / 500); if (q < 60) s -= 1; continue; }
      if (WIDE.has(f.kind)) {
        const gp = Math.hypot(Math.max(0, Math.abs(f.x - x) - 50), y - f.y);
        s -= gp < 95 ? (95 - gp) / 16 : melee ? gp / 160 : gp > 260 ? (gp - 260) / 250 : 0;
        continue;
      }
      if (f.kind === 'wheel') { s -= q < 70 ? (70 - q) / 12 : melee ? q / 200 : 0; continue; }
      s -= melee ? (q < 38 ? 3 : q < 200 ? -0.15 : 0) : q < 130 ? (130 - q) / 40 : 0;
    }
    for (const c of t.balls) for (const k of [0.12, 0.26, 0.42]) {
      const q = Math.hypot(c.x + c.vx * k - P.x - d[0] * 190 * k, c.y + c.vy * k - P.y - d[1] * 190 * k);
      if (q < 24) s -= (24 - q) / 6;
    }
    for (const c of t.special.dangers) {
      if (c.kind === 'gift') { s += 0.3; continue; }
      if (c.t > 1 && slow) continue;
      const tt = Math.max(0, Math.min(0.45, c.t > 0 ? c.t : 0.25)), puddle = c.kind === 'puddle';
      if (Math.abs(c.x + c.vx * tt - x) < c.rx + 10 && Math.abs(c.y + c.vy * tt - y) < c.ry + (puddle ? c.rx / 1.6 : 9)) s -= puddle ? 0.9 : 3;
    }
    for (const c of fresh.dangers) {
      if (c.t > 1 && slow) continue;
      const m = c.look === 'paper' && c.t > 0 ? { ...c, life: 0 } : c;
      if (fresh.within(m, x, y, 12) || fresh.within(m, P.x + d[0] * 25, P.y + d[1] * 25, 12)) s -= 3.5;
    }
    for (const c of fresh.waves) {
      const q = Math.hypot(P.x - c.x, P.y - c.y);
      if (q <= c.r - 5 || q - c.r >= 190) continue;
      const an = Math.atan2(y - c.y, x - c.x) - c.a, turn = Math.abs(Math.atan2(Math.sin(an), Math.cos(an)));
      s -= (3 * turn) / 3.14 + (turn > 0.45 ? 1 : 0);
    }
    for (const c of fresh.bubbles) for (const k of [0.12, 0.3, 0.5]) {
      const q = Math.hypot(c.x + c.vx * k - P.x - d[0] * 190 * k, c.y + c.vy * k - P.y - d[1] * 190 * k);
      if (q < 32) s -= (32 - q) / 8;
    }
    for (const c of fresh.routes) for (let i = 1; i < c.pts.length; i++) if (off(x, y, c.pts[i - 1], c.pts[i]) < 36) s -= 3;
    if (fresh.quiz) { const c = fresh.quiz.spots[fresh.quiz.good]; s -= Math.hypot(c.x - x, c.y - y) / 40; }
    const nodes = t.foes.filter((f) => f.kind === 'appNode' && !f.dead);
    for (const f of nodes) for (const o of nodes) if (f.id < o.id && ((o.n - f.n + 5) % 5 === 1 || (f.n - o.n + 5) % 5 === 1) && off(x, y, f, o) < 30) s -= 3;
    for (const z of t.zones) if (Math.abs(z.x - x) < 63 && Math.abs(z.y - y) < 63) s -= 1.5;
    for (const c of g.pickups) s += 0.5 * Math.max(0, 1 - Math.hypot(c.x - x, c.y - y) / 500);
    s += 0.05 * Math.max(0, 1 - Math.hypot(x - a.x - a.w / 2, y - a.y - a.h / 2) / 700);
    return slow ? s + (Math.random() - 0.5) * 2.6 : s;
  }

  if (t.phase === 'end') press('KeyR');
  t.pickHero(hero);
  press('KeyE');
  press('Digit' + weapon);
  // What is brought along from the lobby. On an article it would not count, so it is put in here.
  if (Object.keys(kit).length) { t.kit = { ...kit }; t.hp = t.maxHp = Math.round(t.maxHp * (1 + (kit.health ?? 0))); t.along.used = () => {}; }
  let secs = 0, wave = -1, since = 0;
  // A wave lasts a minute or two. One that goes on for ten is never going to end.
  for (let n = 0; since < most && t.phase !== 'end'; n++) {
    since = t.wave === wave ? since + 1 / 60 : 0;
    wave = t.wave;
    if (t.phase === 'shop') { shop(); continue; }
    const red = t.special.red;
    if (player === 'still') inp.keys.clear();
    else if (n % (slow ? 26 : 6) === 0 || (red >= 0 && red < 0.2 && n % 12 === 0)) {
      const P = g.player, fresh = t.special.fresh || NONE;
      const melee = hero === 'croc' || (hero === 'goat' && t.act.run > 1.2) || t.arms.every((a) => ['hammer', 'shield', 'wifiRouter', 'scrollSaw'].includes(a.id));
      let best = -1e9, go = DIR[0];
      for (const d of DIR) { const s = worth(d, P, melee, fresh); if (s > best) { best = s; go = d; } }
      if (red >= 0 || t.foes.some((f) => f.kind === 'stopLight' && f.n === 1 && f.t < 0.12)) go = DIR[0];
      if (fresh.mixed) go = [-go[0], go[1]];
      inp.keys.clear();
      if (go[0] > 0.1) inp.keys.add('KeyD');
      if (go[0] < -0.1) inp.keys.add('KeyA');
      if (go[1] > 0.1) inp.keys.add('KeyS');
      if (go[1] < -0.1) inp.keys.add('KeyW');
    }
    g.bits.clear();
    t.update(1 / 60);
    if (t.phase === 'fight' || t.phase === 'sweep') secs += 1 / 60;
  }
  inp.keys.clear();
  const hangs = t.phase !== 'end' && { phase: t.phase, me: [Math.round(g.player.x), Math.round(g.player.y)], area: t.area, arms: t.arms.map((a) => a.id + a.level), t: t.t, left: t.left, hp: t.hp, queue: t.queue?.length, seed: t.seed, foes: t.foes.slice(0, 5).map((f) => [f.kind, f.state, Math.round(f.x), Math.round(f.y), f.hp, f.dead]) };
  return { hangs, over: t.phase === 'end', won: t.phase === 'end' && t.hp > 0, wave: t.wave + 1, secs, arms: t.arms.map((a) => a.id + a.level).join(' ') };
}
