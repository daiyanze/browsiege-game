// Draws the island. The ground is made once, small, and drawn large, so that its pixels match those of the figures.
import { Bits, Camera, fillWindow, words } from '../../../shared/engine';
import * as A from './art';
import { ARM, BUILDS, BUILD_LIST, CATAPULT, CELL, DINOS, FAN, FIRE, H, MENDER, TOP, TURRET, W, upgrade, type BuildKind } from './data';
import { RAFT, SAND, shore } from './land';
import type { Beast, Hand, Said, Sim } from './sim';
import { T } from './words';

const STEP = 4;
const INK = '#1d1230';
const RANGE: Partial<Record<BuildKind, number>> = { turret: TURRET.r, fire: FIRE.r, catapult: CATAPULT.r, fan: FAN.r, mender: MENDER.r };
type G = CanvasRenderingContext2D;

export class Stage {
  private g: G;
  private d = 1;
  private cam = new Camera(W, H);
  private ground = ground();
  private night = document.createElement('canvas');
  private bits = new Bits(INK, { say: (g, b) => words(g, b.word ?? '', b.x, b.y, b.r, b.color, INK) });
  private dark = 0;
  private time = 0;
  private was = new Map<number, { x: number; y: number }>();
  /** Where everybody was, by their number. */
  private crew: { x: number; y: number }[] = [];
  /** What friends are called. */
  names = new Map<number, string>();
  private pics = {
    tree: [0, 1].map(A.tree), stump: A.stump(), rock: [0, 1].map(A.rock), bush: [A.bush(false), A.bush(true)], houses: Object.fromEntries(BUILD_LIST.map((k) => [k, [1, 2, 3].map((l) => (k === 'fire' ? [0, 1, 2] : k === 'door' ? [0, 1] : [0]).map((n) => A.house(k, l, n)))])) as Record<BuildKind, A.Pic[][]>, goods: { wood: A.good('wood'), stone: A.good('stone'), food: A.good('food') }, mast: [0, 1, 2, 3].map(A.mast), part: A.part(), raft: A.raft(),
    beasts: Object.fromEntries((Object.keys(DINOS) as A.Dino[]).map((k) => { const r = A.dino(k); return [k, [r, r.map(A.flip)]]; })) as Record<A.Dino, A.Pic[][]>,
  };
  constructor(private c: HTMLCanvasElement, private badger: Record<string, HTMLImageElement>) { this.g = c.getContext('2d')!; this.fit(); }

  fit(): void {
    this.d = fillWindow(this.c);
    this.cam.scale = Math.max(0.8, Math.min(2, Math.min(innerWidth, innerHeight) / 430)) * this.d;
    this.night.width = Math.ceil(this.c.width / 8); this.night.height = Math.ceil(this.c.height / 8);
  }
  reset(sim: Sim): void { this.cam.x = sim.me.x; this.cam.y = sim.me.y; this.cam.calm(); this.bits.clear(); this.dark = 0; this.remember(sim); }
  remember(sim: Sim): void { this.was.clear(); for (const b of sim.beasts) this.was.set(b.id, { x: b.x, y: b.y }); this.crew = sim.crew.map(({ x, y }) => ({ x, y })); }

  private chips(x: number, y: number, n: number, color: string): void { for (let i = 0; i < n; i++) this.bits.add({ kind: 'dot', x, y, vx: (Math.random() - 0.5) * 150, vy: -40 - Math.random() * 110, t: 0.45, of: 0.45, r: 2 + Math.random() * 2, color, fall: 420 }); }
  private word(x: number, y: number, word: string, color: string): void { this.bits.add({ kind: 'say', x, y, vx: 0, vy: -34, t: 0.9, of: 0.9, r: 13, color, word }); }
  events(all: Said[], sim: Sim): void {
    for (const e of all) { const m = sim.crew[e.by] ?? sim.me; switch (e.e) {
      case 'chop': this.chips(e.x, e.y - 18, 6, e.what === 'wood' ? '#d9a468' : e.what === 'stone' ? '#bcb8d8' : '#e8506a'); this.word(e.x, e.y - 40, `+${e.n}`, '#fff6df'); break;
      case 'thud': this.chips(e.x, e.y - 14, 3, '#ffd58a'); break;
      case 'dead': this.chips(e.x, e.y - 14, 16, '#b48cff'); this.word(e.x, e.y - 40, `+${e.n}`, '#ffb08a'); break;
      case 'bitten': this.chips(e.x, e.y - 12, 4, '#bd844c'); break;
      case 'broke': this.chips(e.x, e.y - 12, 18, '#a9713f'); this.cam.shake(5); break;
      case 'built': this.chips(e.x, e.y, 8, '#e5c48a'); break;
      case 'made': this.word(e.x, e.y - 44, '+1', e.what === 'wood' ? '#e5b47a' : e.what === 'stone' ? '#d8d4f0' : '#ffb08a'); break;
      case 'blast': this.chips(e.x, e.y - 4, e.what === 'stone' ? 14 : 6, e.what === 'stone' ? '#bcb8d8' : '#a77bf0'); if (e.what === 'stone') this.cam.shake(3); break;
      case 'upgrade': this.chips(e.x, e.y - 20, 20, '#ffd35c'); this.word(e.x, e.y - 76, T.level2('', e.n!).trim(), '#ffd35c'); break;
      case 'razed': this.chips(e.x, e.y - 10, 14, '#d9a468'); break;
      case 'repair': this.word(e.x, e.y - 34, '+', '#8ff0c0'); break;
      case 'down': this.chips(m.x, m.y - 16, 14, '#e8506a'); break;
      case 'hurt': if (m === sim.me) this.cam.shake(4); this.chips(m.x, m.y - 20, 5, '#e8506a'); break;
      case 'boss': this.cam.shake(12); break;
      case 'eat': this.word(m.x, m.y - 60, '+', '#ffb43a'); break;
    } }
  }

  draw(sim: Sim, between: number, dt: number): void {
    const { g, cam, pics } = this, s = cam.scale;
    this.time += dt;
    const mix = (a: number, b: number) => a + (b - a) * between;
    const at = sim.crew.map((h, i) => { const o = this.crew[i] ?? h; return Math.hypot(o.x - h.x, o.y - h.y) > 60 ? { x: h.x, y: h.y } : { x: mix(o.x, h.x), y: mix(o.y, h.y) }; });
    const { x: mx, y: my } = at[sim.who];
    cam.glide(mx, my - 14, dt, 9);
    const vw = this.c.width / s, vh = this.c.height / s;
    cam.frame(vw, vh);
    cam.settle(dt, 26);
    const [jx, jy] = cam.off(sim.tick);
    const x0 = -cam.ox / s, y0 = -cam.oy / s;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.fillStyle = '#2f86ad'; g.fillRect(0, 0, this.c.width, this.c.height);
    g.setTransform(s, 0, 0, s, Math.round(cam.ox + jx), Math.round(cam.oy + jy));
    g.drawImage(this.ground, 0, 0, W, H);
    const seen = (x: number, y: number, r = 90) => x > x0 - r && x < x0 + vw + r && y > y0 - r && y < y0 + vh + r * 1.7;
    const list: [number, () => void][] = [];
    const put = (p: A.Pic, x: number, y: number, shade = 0) => { if (shade) { g.fillStyle = '#1d123040'; g.beginPath(); g.ellipse(x, y - 1, p.w * shade, p.w * shade * 0.34, 0, 0, 7); g.fill(); } g.drawImage(p.img, x - p.ax, y - p.ay); };
    list.push([RAFT.y, () => put(pics.raft, RAFT.x, RAFT.y)]);
    for (const n of sim.nodes) if (seen(n.x, n.y)) {
      const foot = n.y + (n.kind === 'tree' ? 6 : 12);
      if (n.kind === 'bush') list.push([foot, () => put(pics.bush[+(n.left > 0)], n.x, foot, 0.36)]);
      else if (n.left <= 0) { if (n.kind === 'tree') list.push([foot, () => put(pics.stump, n.x, foot)]); } else list.push([foot, () => {
        const p = n.kind === 'tree' ? pics.tree[n.look % 2] : pics.rock[n.look % 2];
        // A tree in front of the player lets one see through.
        const over = n.kind === 'tree' && foot > my && foot - my < 78 && Math.abs(n.x - mx) < 34;
        if (over) g.globalAlpha = 0.45;
        put(p, n.x, foot, 0.3); g.globalAlpha = 1;
      }]);
    }
    for (const p of sim.parts) if (p.at === 'land') list.push([p.y, () => { g.fillStyle = `rgba(92,240,138,${0.25 + 0.15 * Math.sin(this.time * 4)})`; g.beginPath(); g.ellipse(p.x, p.y, 24, 9, 0, 0, 7); g.fill(); put(pics.part, p.x, p.y - 4 - Math.sin(this.time * 3) * 3); }]);
    const fixed = sim.parts.filter((p) => p.at === 'mast').length;
    for (const w of sim.builds) if (seen(w.x, w.y, 120)) list.push([w.kind === 'spikes' ? w.y - 6 : w.y + 14, () => {
      const foot = w.y + 16;
      if (w.kind === 'mast') put(pics.mast[fixed], w.x, foot + 8, 0.36); else { const all = pics.houses[w.kind][w.level - 1]; put(all[w.kind === 'door' ? +at.some((o, i) => !sim.crew[i].gone && Math.hypot(w.x - o.x, w.y - o.y) < 46) : Math.floor(this.time * 8 + w.id) % all.length], w.x, foot); }
      if (w.hp < w.max) this.bar(w.x, foot + 5, 32, w.hp / w.max, '#8ff0c0');
      if (w.kind === 'mast' && sim.call >= 0) for (let k = 0; k < 3; k++) { const q = (this.time * 0.8 + k / 3) % 1; g.strokeStyle = `rgba(92,240,138,${1 - q})`; g.lineWidth = 3; g.beginPath(); g.arc(w.x, foot - 124, 8 + q * 46, -2.6, -0.5); g.stroke(); }
    }]);
    for (const b of sim.beasts) if (seen(b.x, b.y, 150)) { const o = this.was.get(b.id) ?? b; const x = mix(o.x, b.x), y = mix(o.y, b.y); list.push([y + 8, () => this.beast(b, x, y)]); }
    sim.crew.forEach((h, i) => { if (!h.gone) list.push([at[i].y + 8, () => this.player(sim, h, at[i].x, at[i].y)]); });
    list.sort((a, b) => a[0] - b[0]);
    for (const [, fn] of list) fn();
    g.fillStyle = '#fff6df';
    for (const a of sim.shots) {
      if (a.kind === 'arrow') { g.save(); g.translate(a.x, a.y - 8); g.rotate(Math.atan2(a.vy, a.vx)); g.fillStyle = INK; g.fillRect(-13, -2.5, 25, 5); g.fillStyle = '#fff6df'; g.fillRect(-12, -1.5, 18, 3); g.fillStyle = '#ffd35c'; g.fillRect(6, -1.5, 5, 3); g.restore(); continue; }
      // These fly high and have a shadow below them.
      const up = Math.sin(Math.PI * (a.left / a.of)) * (a.kind === 'stone' ? 90 : 40) + 12, r = a.kind === 'stone' ? 8 : 5;
      g.fillStyle = '#1d123055'; g.beginPath(); g.ellipse(a.x, a.y, r, r * 0.4, 0, 0, 7); g.fill();
      g.fillStyle = INK; g.beginPath(); g.arc(a.x, a.y - up, r + 2, 0, 7); g.fill(); g.fillStyle = a.kind === 'stone' ? '#bcb8d8' : '#a77bf0'; g.beginPath(); g.arc(a.x, a.y - up, r, 0, 7); g.fill();
    }
    if (sim.plan) this.plan(sim); else { const w = sim.facing(), r = w && RANGE[w.kind as BuildKind]; if (w && r && this.hint) { g.strokeStyle = '#fff6df50'; g.lineWidth = 2; g.setLineDash([8, 7]); g.beginPath(); g.arc(w.x, w.y, r, 0, 7); g.stroke(); g.setLineDash([]); } }
    this.shade(sim, x0, y0, vw, vh, dt, mx, my);
    g.setTransform(s, 0, 0, s, Math.round(cam.ox + jx), Math.round(cam.oy + jy));
    this.bits.draw(g, dt);
    for (const b of sim.beasts) if (b.kind === 'cache') { this.bar(b.x, b.y - 128, 90, b.hp / b.top, '#e8506a'); words(g, T.boss, b.x, b.y - 140, 12, '#ffb0ba', INK); }
    for (const b of sim.beasts) if (b.warn > 0 && b.mood === 'calm') words(g, '!', b.x, b.y - (DINOS[b.kind].flies ? 74 : 52), 26, '#ff7a8c', INK);
    sim.crew.forEach((h, i) => { if (i !== sim.who && !h.gone) { words(g, this.names.get(i) ?? '', at[i].x, at[i].y - 64, 12, '#8fe3ff', INK); if (h.hp > 0 && h.hp < 100) this.bar(at[i].x, at[i].y - 55, 30, h.hp / 100, '#ff7a8c'); } });
    this.level(sim);
    this.arrows(sim, mx, my);
  }
  /** Where a place of the island is on the page. */
  onPage(x: number, y: number): [number, number] { return [(x * this.cam.scale + this.cam.ox) / this.d, (y * this.cam.scale + this.cam.oy) / this.d]; }
  /** What lies under a point of the page. */
  world(x: number, y: number): { x: number; y: number } { return { x: (x * this.d - this.cam.ox) / this.cam.scale, y: (y * this.d - this.cam.oy) / this.cam.scale }; }
  /** What the player presses to upgrade, or empty where nothing is said about it. */
  hint = '';
  /** How far the player is, from 0 to 1, in taking a building down. */
  raze = 0;
  /** Over the building in front of the player: what it is and what the next level costs. */
  private level(sim: Sim): void {
    const w = sim.facing();
    if (!w || sim.plan || !this.hint || sim.phase !== 'play') return;
    const { g } = this, kind = w.kind as BuildKind, y = w.y - 62;
    words(g, T.level2(T.things[kind][0], w.level), w.x, y, 12, '#fff6df', INK);
    if (this.raze > 0) { words(g, T.raze, w.x, y + 15, 11, '#ff8a9a', INK); return this.bar(w.x, y + 24, 44, this.raze, '#ff8a9a'); }
    if (w.level >= TOP) return words(g, T.topLevel, w.x, y + 15, 11, '#ffd35c', INK);
    const c = upgrade(kind, w.level), all = (['wood', 'stone'] as const).filter((k) => c[k]);
    let x = w.x - 14 - all.length * 17;
    words(g, this.hint, x + 8, y + 16, 12, '#ffd35c', INK);
    x += 22;
    for (const k of all) { g.drawImage(this.pics.goods[k].img, x, y + 8, 15, 15); words(g, `${c[k]}`, x + 17, y + 16, 12, sim.bag[k] >= c[k] ? '#8ff0c0' : '#ff8a9a', INK, 'left'); x += 36; }
  }
  private bar(x: number, y: number, w: number, k: number, color: string): void { const { g } = this; g.fillStyle = INK; g.fillRect(x - w / 2 - 1, y - 1, w + 2, 6); g.fillStyle = color; g.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, k)), 4); }
  private beast(b: Beast, x: number, y: number): void {
    const { g } = this;
    const step = b.moving || DINOS[b.kind].flies ? 1 + (Math.floor(this.time * (b.mood === 'calm' ? 4 : 9) + b.id) % 2) : 0;
    const p = this.pics.beasts[b.kind][b.face > 0 ? 0 : 1][b.bite > 0 ? 3 : step];
    const foot = y + 10 - (DINOS[b.kind].flies ? 26 + Math.sin(this.time * 5 + b.id) * 3 : 0);
    g.fillStyle = '#1d123048'; g.beginPath(); g.ellipse(x, y + 9, p.w * 0.32, p.w * 0.1, 0, 0, 7); g.fill();
    if (b.hurt > 0) g.globalAlpha = 0.55;
    g.drawImage(p.img, x - p.ax, foot - p.ay - (step === 1 ? 1 : 0));
    g.globalAlpha = 1;
    if (b.kind !== 'cache' && b.hp < b.top) this.bar(x, foot + 4, DINOS[b.kind].r < 18 ? 26 : 44, b.hp / b.top, '#e8506a');
  }
  private player(sim: Sim, m: Hand, x: number, y: number): void {
    const { g } = this;
    const up = Math.abs(Math.cos(m.a)) < 0.5 ? (Math.sin(m.a) < 0 ? 'up' : 'down') : 'right';
    const step = m.moving ? [1, 0, 2, 0][Math.floor(this.time * 9) % 4] : 0;
    const img = this.badger[`${up}-${m.swing > 0 ? 'hit' : step}`];
    const foot = y + 10;
    g.fillStyle = '#1d123055'; g.beginPath(); g.ellipse(x, foot - 1, 16, 6, 0, 0, 7); g.fill();
    g.save(); g.translate(x, foot);
    if (up === 'right' && m.face < 0) g.scale(-1, 1);
    if (m.hurt > 0) g.globalAlpha = 0.55;
    // Whoever fell lies there until it is back.
    if (m.down > 0) { g.globalAlpha = 0.6; g.translate(-22, -8); g.rotate(Math.PI / 2); }
    g.drawImage(img, -29, -63);
    g.restore();
    if (sim.gear.coat) { g.strokeStyle = '#8fd0ff90'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, foot - 1, 19, 8, 0, 0, 7); g.stroke(); }
  }
  private plan(sim: Sim): void {
    const { g, pics } = this, kind = sim.plan!, one = sim.ahead(), row = sim.line();
    const all = row.length ? row : [{ ...one, ok: sim.fits(one) && sim.can(BUILDS[kind]) }], p = all[all.length - 1];
    g.lineWidth = 2;
    for (const { x, y, ok } of all) {
      g.fillStyle = ok ? '#5cf08a55' : '#e8506a66'; g.fillRect(x - CELL / 2, y - CELL / 2, CELL, CELL);
      g.strokeStyle = ok ? '#c9ffd8' : '#ffb0ba'; g.strokeRect(x - CELL / 2 + 1, y - CELL / 2 + 1, CELL - 2, CELL - 2);
    }
    if (sim.aim) { g.strokeStyle = '#ffd35c50'; g.beginPath(); g.arc(sim.me.x, sim.me.y, ARM + 20, 0, 7); g.stroke(); }
    const r = RANGE[kind];
    if (r) { g.strokeStyle = '#fff6df80'; g.setLineDash([8, 7]); g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.stroke(); g.setLineDash([]); }
    const q = pics.houses[kind][0][0];
    g.globalAlpha = 0.75;
    for (const o of [...all].sort((a, b) => a.y - b.y)) if (o.ok || all.length === 1) g.drawImage(q.img, o.x - q.ax, o.y + 16 - q.ay);
    g.globalAlpha = 1;
    // How many there will be, and what they cost together.
    if (row.length < 2) return;
    const n = row.filter((o) => o.ok).length, y = p.y - 58, goods = (['wood', 'stone'] as const).filter((k) => BUILDS[kind][k]);
    let x = p.x - 12 - goods.length * 21;
    words(g, `×${n}`, x + 6, y, 15, n < row.length ? '#ffb0ba' : '#fff6df', INK);
    x += 24;
    for (const k of goods) { g.drawImage(pics.goods[k].img, x, y - 9, 16, 16); words(g, `${BUILDS[kind][k] * n}`, x + 18, y, 13, '#fff6df', INK, 'left'); x += 42; }
  }
  /** The night: a dark sheet with holes where there is light. Small, because it is soft anyway. */
  private shade(sim: Sim, x0: number, y0: number, vw: number, vh: number, dt: number, mx: number, my: number): void {
    const dusk = sim.dark ? 1 : sim.left < 6 ? (6 - sim.left) / 12 : 0;
    this.dark += Math.sign(dusk - this.dark) * Math.min(Math.abs(dusk - this.dark), dt * 0.7);
    if (this.dark < 0.01) return;
    const n = this.night, m = n.getContext('2d')!, k = n.width / vw;
    m.globalCompositeOperation = 'source-over';
    m.clearRect(0, 0, n.width, n.height);
    m.fillStyle = `rgba(30,17,80,${0.64 * this.dark})`; m.fillRect(0, 0, n.width, n.height);
    m.globalCompositeOperation = 'destination-out';
    const light = (x: number, y: number, r: number, a: number) => {
      if (x < x0 - r || x > x0 + vw + r || y < y0 - r || y > y0 + vh + r) return;
      const X = (x - x0) * k, Y = (y - y0) * k, q = m.createRadialGradient(X, Y, 1, X, Y, r * k);
      q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(0.5, `rgba(0,0,0,${a * 0.7})`); q.addColorStop(1, 'rgba(0,0,0,0)');
      m.fillStyle = q; m.fillRect(X - r * k, Y - r * k, r * 2 * k, r * 2 * k);
    };
    sim.crew.forEach((h, i) => { if (i !== sim.who && !h.gone) light(h.x, h.y - 20, 110, 0.5); });
    light(mx, my - 20, 130, 0.6);
    for (const w of sim.builds) if (w.kind === 'fire') light(w.x, w.y, FIRE.r * (1.5 + w.level * 0.2) + Math.sin(this.time * 9 + w.id) * 5, 1); else if (w.kind === 'mast' && sim.call >= 0) light(w.x, w.y - 40, 150, 0.8);
    for (const b of sim.beasts) if (b.kind === 'cache') light(b.x, b.y - 50, 150, 0.6);
    const { g } = this;
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(n, 0, 0, this.c.width, this.c.height); g.imageSmoothingEnabled = false;
  }
  /** Where to go, when it is out of sight. */
  private arrows(sim: Sim, mx: number, my: number): void {
    const { g, d } = this, { width, height } = this.c, s = this.cam.scale;
    const point = (x: number, y: number, color: string) => {
      const X = x * s + this.cam.ox, Y = y * s + this.cam.oy;
      const side = 40 * d, top = 130 * d, low = height - (innerHeight > innerWidth ? 230 : 60) * d;
      if (X > side && X < width - side && Y > top && Y < low) return;
      const a = Math.atan2(y - my, x - mx), cx = Math.max(side, Math.min(width - side, X)), cy = Math.max(top, Math.min(low, Y));
      g.setTransform(d, 0, 0, d, cx, cy); g.rotate(a);
      g.fillStyle = color; g.strokeStyle = INK; g.lineWidth = 5; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(17, 0); g.lineTo(-9, -13); g.lineTo(-3, 0); g.lineTo(-9, 13); g.closePath(); g.stroke(); g.fill();
      g.rotate(-a); words(g, `${Math.round(Math.hypot(x - mx, y - my) / 40)}`, -Math.cos(a) * 26, -Math.sin(a) * 24, 13, color, INK);
    };
    const mast = sim.builds.find((b) => b.kind === 'mast');
    if (mast && (sim.call >= 0 || sim.parts.some((p) => p.at === 'hand' && (p.by ?? sim.who) === sim.who))) point(mast.x, mast.y, '#ffd35c');
    else { const p = sim.parts.filter((q) => q.at === 'land').sort((a, b) => Math.hypot(a.x - mx, a.y - my) - Math.hypot(b.x - mx, b.y - my))[0]; if (p) point(p.x, p.y, '#5cf08a'); }
    for (const b of sim.beasts) if (b.kind === 'cache') point(b.x, b.y, '#ff7a8c');
  }
}

/** Grass, sand and water, one pixel for every four units. */
function ground(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W / STEP; c.height = H / STEP;
  const g = c.getContext('2d')!;
  const img = g.createImageData(c.width, c.height);
  const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [grass, wood, sand, wet, foam, near, sea] = ['#58a35c', '#4f9a57', '#e9cf93', '#d6b678', '#e8fbff', '#3fa6c4', '#2f86ad'].map(rgb);
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const d = shore(x * STEP, y * STEP) + Math.sin(x / 9) * 0.003 + Math.sin(y / 7) * 0.003;
    const p = d < SAND ? (Math.sin(x / 31) + Math.sin(y / 23 + x / 57) > 0.7 ? wood : grass) : d < 0.955 ? sand : d < 0.985 ? wet : d < 0.995 ? foam : d < 1.06 ? near : sea;
    const i = (y * c.width + x) * 4;
    img.data[i] = p[0]; img.data[i + 1] = p[1]; img.data[i + 2] = p[2]; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  let n = 5;
  const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5200; i++) {
    const x = Math.floor(rnd() * c.width), y = Math.floor(rnd() * c.height), d = shore(x * STEP, y * STEP);
    g.fillStyle = d < SAND - 0.02 ? ['#4a8f52', '#69b56a', '#529c58'][i % 3] : d < 0.94 && d > SAND + 0.01 ? '#d3b376' : d > 1.02 ? '#58b7d1' : '';
    if ((d >= SAND - 0.02 && d <= SAND + 0.01) || (d >= 0.94 && d <= 1.02)) continue;
    g.fillRect(x, y, 2 + Math.floor(rnd() * 6), 1);
  }
  return c;
}
