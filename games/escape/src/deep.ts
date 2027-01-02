// The same round in three dimensions, from behind the player or through their eyes. The Renderer
// goes on keeping sparks, stains and what else is only for the eye; this draws them another way:
// solid walls and blocks, figures as standing cards that turn to the camera, and on a second canvas
// on top whatever is easier to draw flat, such as names.
import { FONT, fillWindow } from '../../../shared/engine';
import { Atlas, Blocks, Cards, Reliefs, Shapes, Sheet, Stage, type Spot } from '../../../shared/engine/solid';
import { LOOKS, SHEET, canvas, chance, groundArt, propArt, sameAs, variant, CHUNK } from './art';
import { aura, flash, mail, missile, signs } from './gift-art';
import { ORBIT, orbit, type GunKind } from './guns';
import { CAST, HEROES } from './heroes';
import { BAR, CELL, COLS, GATE, LOW, OPEN, STEP, TRAM, VOID, WALL, type GameMap } from './map';
import { itemIcon, type Renderer, byteIcon, barLeft, gateDone, toss, traceColor } from './render';
import { isItem } from './shop';
import { GUNS, POPUPS, type Body, type Person, type Sim } from './sim';
import { T } from './words';
import { hyp } from '../../../shared/content/hyp';

/** One cell is one unit. */
const U = 1 / CELL;
const TAU = Math.PI * 2;
/** How high walls and whatever cannot be climbed stand here, in map pixels. More than from above: one has to see at once what is too high. */
const WALL_UP = 104;
const TALL_UP = 84;
const GATE_UP = 100;
const DEPTH = 150;
const BACK = 205;
const EYE = 50;
/** The floor that changes: stains, the bridge, the captcha. Drawn around the player only. */
const FLOOR = { half: 620, k: 0.7 };

/** Puts coloured rectangles, given in map pixels, into one piece. */
class Quads {
  constructor(private to: Shapes) {}
  private add(color: string, n: number[], ...corners: number[][]): void {
    const [a, b, c, d] = corners.map((v) => v.map((q) => q * U));
    this.to.face(a, b, c, d, n, color);
  }
  /** Lying at height h. */
  flat(color: string, x: number, z: number, w: number, d: number, h: number): void {
    this.add(color, [0, 1, 0], [x, h, z + d], [x + w, h, z + d], [x + w, h, z], [x, h, z]);
  }
  /** Standing, `side` says which way it faces: 0 south, 1 east, 2 north, 3 west. From `o` on along the cell at x, z. */
  wall(color: string, x: number, z: number, side: number, o: number, w: number, h0: number, h1: number, off = 0): void {
    const e = side === 0 ? z + CELL + off : side === 2 ? z - off : side === 1 ? x + CELL + off : x - off;
    if (side === 0) this.add(color, [0, 0, 1], [x + o, h0, e], [x + o + w, h0, e], [x + o + w, h1, e], [x + o, h1, e]);
    else if (side === 2) this.add(color, [0, 0, -1], [x + o + w, h0, e], [x + o, h0, e], [x + o, h1, e], [x + o + w, h1, e]);
    else if (side === 1) this.add(color, [1, 0, 0], [e, h0, z + o + w], [e, h0, z + o], [e, h1, z + o], [e, h1, z + o + w]);
    else this.add(color, [-1, 0, 0], [e, h0, z + o], [e, h0, z + o + w], [e, h1, z + o + w], [e, h1, z + o]);
  }
}

/** A colour that goes over into another one. */
class Tint {
  private now: number[];
  constructor(color: string) { this.now = Tint.of(color); }
  private static of(c: string): number[] { return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); }
  to(color: string, share: number): string {
    Tint.of(color).forEach((v, i) => (this.now[i] += (v - this.now[i]) * share));
    return `#${this.now.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
  }
}

/** The ground of some rows, painted when somebody comes near. */
interface Ground { art: Atlas; piece: Shapes }
interface Gate { piece: Shapes; art: Atlas; spot: Spot; c: CanvasRenderingContext2D; at: number }

export class Deep {
  readonly stage: Stage;
  yaw = -Math.PI / 2;
  pitch = 0.32;
  /** Through the player's own eyes. */
  eyes = false;
  /** Where the camera is, in cells. */
  private cam = { x: 0, y: 0, z: 0 };
  private fov = 60;
  private over: CanvasRenderingContext2D;
  private w = 1;
  private h = 1;
  private dpr = 1;
  private back = BACK;
  private shake = 0;
  private map!: GameMap;
  private still: { dispose(): void }[] = [];
  private cells: [number, number][][] = [];
  private grounds: (Ground | null)[] = [];
  private gates: (Gate | null)[] = [];
  private spot: { c: CanvasRenderingContext2D; sheet: Sheet; age: number };
  private crash: Shapes;
  /** The two sheets of the team side by side, with the popups below. */
  private folk: Atlas;
  private team: Spot;
  private bad: Spot[][];
  private signs = new Atlas(512, 512, false, 16);
  private marks = {} as Record<string, Spot>;
  private people: Cards;
  /** Those one can look through. */
  private ghosts: Cards;
  private shades: Cards;
  private icons: Cards;
  private way: Cards;
  private pointer: Cards;
  private arms: Reliefs;
  private cubes: Blocks;
  private lines: Blocks;
  private bob = 0;
  private tint = new Tint(LOOKS[0].rim);

  constructor(readonly el: HTMLCanvasElement, readonly top: HTMLCanvasElement, private art: Renderer) {
    const stage = (this.stage = new Stage(el, undefined, 0));
    this.over = top.getContext('2d')!;
    stage.light({ sky: '#ffffff', ground: '#b9a4c4', soft: 2.3, sun: '#fff1d6', hard: 1.5, from: [-5, 12, 8], over: [0, 0], reach: 1 });
    this.build(art.map!);

    const [w, h] = [SHEET.w * 12, SHEET.h * CAST.length];
    this.folk = new Atlas(w * 2, h + 48, true, 0);
    this.team = this.folk.add(art.team as HTMLImageElement);
    this.folk.add(art.ill as HTMLCanvasElement);
    this.bad = art.popups.map((f) => f.map((c) => this.folk.add(c)));
    this.people = new Cards(stage, this.folk, 160, 'stand');
    this.ghosts = new Cards(stage, this.folk, 160, 'stand', false, false, 0, { hide: false });

    const mark = (name: string, w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) => { const [c, g] = canvas(w, h); paint(g); this.marks[name] = this.signs.add(c); };
    mark('pointer', 150, 220, (g) => {
      g.scale(9, 9); g.translate(1.5, 1.5);
      g.beginPath();
      for (const [x, y] of [[0, 0], [0, 17], [4, 13.2], [7, 20], [10, 18.7], [7.1, 12.2], [12.4, 12.2]]) g.lineTo(x, y);
      g.closePath(); g.lineJoin = 'round'; g.strokeStyle = '#2b1a30'; g.lineWidth = 2.2; g.stroke(); g.fillStyle = '#fff'; g.fill();
    });
    mark('byte', 128, 128, (g) => byteIcon(g, 64, 64, 124));
    for (const k of ['freeze', 'wall', 'nade']) mark(k, 96, 96, (g) => itemIcon(g, k, 48, 48, 84));
    mark('shade', 64, 64, (g) => {
      const round = g.createRadialGradient(32, 32, 6, 32, 32, 31);
      round.addColorStop(0, '#000a'); round.addColorStop(1, '#0000');
      g.fillStyle = round; g.fillRect(0, 0, 64, 64);
    });
    for (const [name, color] of [['way', '#ffd447'], ['hunt', '#c8ff4a']]) mark(name, 96, 96, (g) => {
      g.translate(48, 48); g.scale(96, 96); g.fillStyle = color;
      g.beginPath(); for (const [x, y] of [[0.42, 0], [-0.26, -0.34], [-0.1, 0], [-0.26, 0.34]]) g.lineTo(x, y); g.fill();
    });
    this.shades = new Cards(stage, this.signs, 200, 'lie');
    this.icons = new Cards(stage, this.signs, 200, 'face');
    this.way = new Cards(stage, this.signs, 1, 'lie', false, true);
    this.pointer = new Cards(stage, this.signs, 1, 'stand', false, false, 0, { hazy: false });
    this.arms = new Reliefs(stage, (k) => art.guns[k as GunKind].img, 40);
    this.arms.fire(null);
    this.cubes = new Blocks(stage, 900, false);
    this.lines = new Blocks(stage, 200, false, 1, { fading: true });

    const size = FLOOR.half * 2 * FLOOR.k;
    const [fc, fg] = canvas(size, size);
    this.spot = { c: fg, sheet: new Sheet(stage, fc, FLOOR.half * 2 * U, FLOOR.half * 2 * U, false), age: 9 };

    const [bc, bg] = canvas(1200, 160);
    bg.fillStyle = '#0f5be0'; bg.fillRect(0, 0, 1200, 160);
    bg.fillStyle = '#fff'; bg.textBaseline = 'top';
    bg.font = `400 96px ${FONT}`; bg.fillText(':(', 330, 18);
    bg.font = `600 24px ${FONT}`; bg.fillText(T.crash[0], 450, 48); bg.fillText(T.crash[1], 450, 84);
    const blue = new Atlas(1232, 192, false, 8);
    const front = blue.add(bc);
    this.crash = new Shapes(stage, blue, false, { lit: false, hazy: false });
    this.crash.face([COLS, 0, 0], [0, 0, 0], [0, 4, 0], [COLS, 4, 0], [0, 0, -1], front);
    this.crash.face([0, 0, 0], [COLS, 0, 0], [COLS, 4, 0], [0, 4, 0], [0, 0, 1], { ...front, l: front.r, r: front.l });
    this.crash.face([0, 4, 40], [COLS, 4, 40], [COLS, 4, 0], [0, 4, 0], [0, 1, 0], '#0f5be0');
    this.crash.weld();
  }

  /** What stands still on a map. Whatever stood here before goes. */
  private build(map: GameMap): void {
    for (const q of this.still) q.dispose();
    this.still = [];
    for (const g of this.grounds) if (g) { g.piece.dispose(); g.art.dispose(); }
    this.cells = [];
    this.grounds = [];
    this.map = map;
    const { rows: ROWS, inner, plan: { props: PROPS } } = map;
    const grid = map.grid();
    const at = (c: number, r: number) => (c < 0 || r < 0 || c >= COLS || r >= ROWS ? WALL : grid[r * COLS + c]);
    const isWall = (c: number, r: number) => at(c, r) === WALL && !(c >= 0 && r >= 0 && c < COLS && r < ROWS && inner[r * COLS + c]);
    for (let chunk = 0; chunk < ROWS / CHUNK; chunk++) {
      const walls = new Shapes(this.stage, null, false);
      const q = new Quads(walls);
      const free: [number, number][] = [];
      for (let r = chunk * CHUNK; r < (chunk + 1) * CHUNK; r++) for (let c = 0; c < COLS; c++) {
        const [x, z] = [c * CELL, r * CELL];
        const k = LOOKS[map.look(r)];
        const near: [number, number][] = [[c, r + 1], [c + 1, r], [c, r - 1], [c - 1, r]];
        if (isWall(c, r)) {
          const open = near.map(([a, b]) => !isWall(a, b));
          // What nobody can see the sides of still has a top, for those who jump.
          q.flat(k.top, x, z, CELL, CELL, WALL_UP);
          if (chance(c, r, 5) < 0.12) q.flat(k.rim, x + 8, z + 12, 14 + chance(c, r, 6) * 16, 6, WALL_UP + 0.4);
          open.forEach((o, side) => {
            if (!o) return;
            q.wall(k.top, x, z, side, 0, CELL, 0, WALL_UP);
            q.wall(k.rim, x, z, side, 0, CELL, WALL_UP - 9, WALL_UP, 0.5);
            q.wall(k.face, x, z, side, 0, CELL, 0, 7, 0.5);
            // Lines of small print, and here and there a lit window.
            for (let i = 0; i < 4; i++) {
              const n = chance(c * 4 + side, r, 20 + i);
              if (n < 0.45) q.wall(k.rim, x, z, side, 4, 12 + n * 48, 22 + i * 18, 27 + i * 18, 0.5);
              else if (n > 0.9) q.wall(k.lit, x, z, side, 12, 14, 20 + i * 18, 31 + i * 18, 0.5);
            }
          });
        } else if (at(c, r) === VOID) {
          for (let i = 0; i < 4; i++) q.flat((i & 1) ^ (i >> 1) ? '#3a2350' : '#241338', x + (i & 1) * 20, z + (i >> 1) * 20, 20, 20, -DEPTH);
          near.forEach(([a, b], side) => {
            if (at(a, b) === VOID) return;
            // Seen from inside: the side of the neighbour, which faces this way.
            const other = (side + 2) % 4;
            const [nx, nz] = [a * CELL, b * CELL];
            q.wall(k.edge, nx, nz, other, 0, CELL, -26, 0);
            q.wall(k.face, nx, nz, other, 0, CELL, -DEPTH, -26);
            q.wall('#ffd447', nx, nz, other, 0, CELL, -6, 0, 0.4);
          });
        } else free.push([c, r]);
      }
      walls.weld();
      this.still.push(walls);
      this.cells.push(free);
      this.grounds.push(null);
    }

    // The blocks of the page. The low ones look as they do from above, the tall ones stand up like billboards.
    const part = (img: HTMLCanvasElement, x: number, y: number, w: number, h: number) => { const [c, g] = canvas(w, h); g.drawImage(img, x, y, w, h, 0, 0, w, h); return c; };
    const pics: HTMLCanvasElement[] = [];
    const seen = new Map<string, { side: number; lid?: number; end?: number; plain?: string }>();
    const boxes = PROPS.map((p, i) => {
      const n = variant(p, i), had = seen.get(sameAs(p, i));
      if (had) return { p, high: p.up ? p.up * STEP : TALL_UP, ...had };
      const [w, d] = [p.w * CELL, p.h * CELL];
      const high = p.up ? p.up * STEP : TALL_UP;
      const take = (...a: Parameters<typeof part>) => pics.push(part(...a)) - 1;
      if (p.kind === 'slit') return { p, high, side: -1 };
      const keep = <Q extends { side: number }>(q: Q) => { seen.set(sameAs(p, i), q); return { p, high, ...q }; };
      if (!p.up) return keep({ side: take(propArt({ ...p, h: 2 }, n, 2).img, 2, 2, w * 2 - 4, 2 * CELL * 2 - 6), plain: p.kind === 'video' ? '#1d1722' : p.kind === 'ad' ? '#c9542a' : '#d8c8b0' });
      const { img, h } = propArt(p, n, 2);
      return keep({ side: take(img, 4, d * 2, w * 2 - 8, h * 2 - 4), lid: take(img, 4, 4, w * 2 - 8, d * 2 - 8), end: take(img, 4, d * 2, Math.min(w, d) * 2 - 8, h * 2 - 4) });
    });
    // The high ones first, that way they take the least room.
    // A long map has more of them than fit, so there they are a little smaller.
    const pack = (size: number): [Atlas, Spot[]] => {
      const all = new Atlas(4096, 2048, false, 16), spots: Spot[] = [];
      try {
        for (const n of pics.map((_, n) => n).sort((a, b) => pics[b].height - pics[a].height)) {
          let pic = pics[n];
          if (size < 1) { const [c, g] = canvas(Math.ceil(pic.width * size), Math.ceil(pic.height * size)); g.drawImage(pic, 0, 0, c.width, c.height); pic = c; }
          spots[n] = all.add(pic);
        }
      } catch (e) { all.dispose(); if (size < 0.3) throw e; return pack(size * 0.8); }
      return [all, spots];
    };
    const [all, spots] = pack(1);
    const blocks = new Shapes(this.stage, all, false);
    for (const { p, high, side, lid, end, plain } of boxes as { p: (typeof PROPS)[0]; high: number; side: number; lid?: number; end?: number; plain?: string }[]) {
      if (side < 0) {
        // Steel below and above, and at the height of the eyes nothing but a post between two cells.
        const [a, b] = ['#8c98ba', '#5f6b8c'], put = (c: number, r: number, w: number, d: number, from: number, to: number) => blocks.box(c, from * U, r, w, (to - from) * U, d, a, b, a, b, '#dfe6f5');
        put(p.c, p.r, p.w, p.h, 0, 34); put(p.c, p.r, p.w, p.h, 66, WALL_UP);
        for (let n = 0; n <= Math.max(p.w, p.h); n++) if (p.w >= p.h) put(p.c + Math.max(0, n - 0.1), p.r + 0.3, n % p.w ? 0.2 : 0.1, 0.4, 34, 66); else put(p.c + 0.3, p.r + Math.max(0, n - 0.1), 0.4, n % p.h ? 0.2 : 0.1, 34, 66);
        continue;
      }
      const [s, e, t] = [spots[side], plain ?? spots[end!], plain ?? spots[lid!]];
      blocks.box(p.c + 0.02, 0, p.r + 0.02, p.w - 0.04, high * U, p.h - 0.04, s, e, s, e, t);
    }
    blocks.weld();
    this.still.push(blocks, all);
    this.gates = map.gates.map((q) => {
      if (!q) return null;
      const [c, g] = canvas(q.w * 80, GATE_UP * 2);
      const art = new Atlas(q.w * 80 + 32, GATE_UP * 2 + 24, false, 8);
      const spot = art.add(c);
      const piece = new Shapes(this.stage, art, false);
      piece.box(q.c, -GATE_UP * U, q.r + q.h * 0.75 - 0.5, q.w, GATE_UP * U, q.h * 0.5, spot, '#cfd8e8', spot, '#cfd8e8', '#cfd8e8');
      piece.weld();
      this.still.push(piece, art);
      return { piece, art, spot, c: g, at: -1 };
    });
  }
  /** The ground where one can stand. Where there is a hole, there is none. */
  private lay(n: number): Ground {
    const pic = groundArt(this.map, n, 1);
    const art = new Atlas(pic.width + 32, pic.height + 32, false, 8);
    const { l, t, r, b } = art.add(pic);
    const piece = new Shapes(this.stage, art, false, { lit: false });
    const [u, v] = [(r - l) / COLS, (b - t) / CHUNK];
    for (const [c, row] of this.cells[n]) {
      const q = row - n * CHUNK;
      piece.face([c, 0, row + 1], [c + 1, 0, row + 1], [c + 1, 0, row], [c, 0, row], [0, 1, 0], { l: l + c * u, r: l + (c + 1) * u, t: t + q * v, b: t + (q + 1) * v });
    }
    piece.weld();
    return { art, piece };
  }

  size(w: number, h: number): void {
    this.w = w;
    this.h = h;
    this.stage.resize(w, h);
    this.dpr = fillWindow(this.top);
    this.fov = w < h ? 74 : 60;
  }
  reset(): void {
    this.yaw = -Math.PI / 2;
    this.pitch = this.eyes ? 0.06 : 0.32;
    this.back = BACK;
    this.spot.age = 9;
  }
  turn(dx: number, dy: number): void {
    this.yaw += dx;
    this.pitch = Math.max(this.eyes ? -0.7 : -0.05, Math.min(this.eyes ? 0.9 : 1.05, this.pitch + dy));
  }

  // ---- where things are -----------------------------------------------------------
  /** Up to where a place is solid, in map pixels. */
  private solidUp(sim: Sim, x: number, y: number): number {
    const v = sim.cell(x, y);
    if (v === OPEN || v === VOID) return 0;
    const i = Math.floor(y / CELL) * COLS + Math.floor(x / CELL);
    return v === LOW ? sim.map.tops[i] : v === BAR ? STEP : v === GATE ? GATE_UP : sim.props[i] ? TALL_UP : WALL_UP;
  }
  private place(sim: Sim, me: Person, x: number, y: number, dt: number): void {
    const [fx, fy] = [Math.cos(this.yaw), Math.sin(this.yaw)];
    const eye = EYE + me.up + (me.pit ? -30 : 0);
    let [cx, cy, cz] = [x, y, eye];
    if (!this.eyes) {
      const [cp, sp] = [Math.cos(this.pitch), Math.sin(this.pitch)];
      // A little to the right, so that the player does not stand in front of what they aim at.
      const side = this.w < this.h ? 8 : 26;
      const [px, py] = [x - fy * side, y + fx * side];
      let far = BACK;
      for (let d = 12; d < BACK; d += 6) {
        // Walls and gates stop the camera however high it is, props only where it is low. It is as wide as a hand.
        const hit = (e: number): boolean => {
          const h = this.solidUp(sim, px - fx * cp * d - fy * e, py - fy * cp * d + fx * e);
          return h >= TALL_UP || h > eye + 14 + sp * d - 8;
        };
        if (hit(-10) || hit(10)) { far = Math.max(4, d - 14); break; }
      }
      this.back = far < this.back ? far : this.back + (far - this.back) * (1 - Math.exp(-dt * 5));
      const free = this.solidUp(sim, px, py) < eye;
      cx = (free ? px : x) - fx * cp * this.back;
      cy = (free ? py : y) - fy * cp * this.back;
      cz = eye + 14 + sp * this.back;
    }
    const [jx, jy] = this.art.cam.jitter().map((v) => (v / this.art.cam.scale) * this.shake);
    this.cam = { x: (cx + jx) * U, y: (cz + jy) * U, z: cy * U };
    this.stage.look({ ...this.cam, yaw: this.yaw + Math.PI / 2, pitch: -this.pitch, fov: this.fov });
  }
  /** A place in the round, on the screen: x, y, and how many screen pixels one map pixel takes there. Null behind the camera. */
  spotOf(x: number, y: number, up: number): [number, number, number] | null {
    const { cam } = this;
    const cp = Math.cos(this.pitch);
    const depth = (x * U - cam.x) * Math.cos(this.yaw) * cp + (y * U - cam.z) * Math.sin(this.yaw) * cp - (up * U - cam.y) * Math.sin(this.pitch);
    if (depth < 0.4) return null;
    const at = this.stage.spot(x * U, up * U, y * U);
    return at && [...at, (this.h / 2 / Math.tan((this.fov * Math.PI) / 360) / depth) * U];
  }
  /** Which way to shoot to hit what is in the middle of the screen. */
  aim(sim: Sim, me: Person): number {
    const p = this.cam;
    const [x, y, h] = [p.x * CELL, p.z * CELL, p.y * CELL];
    const cp = Math.cos(this.pitch);
    const [dx, dy, dh] = [Math.cos(this.yaw) * cp, Math.sin(this.yaw) * cp, -Math.sin(this.pitch)];
    const past = this.eyes ? 0 : this.back * 0.9;
    let best = 700;
    for (const z of sim.zombies()) {
      const [ax, ay, ah] = [z.x - x, z.y - y, z.up + 28 - h];
      const t = ax * dx + ay * dy + ah * dh;
      if (t < past || t > best) continue;
      if (hyp(ax - dx * t, ay - dy * t) < 20 && Math.abs(ah - dh * t) < 36) best = t;
    }
    for (let t = past; t < best; t += 12) if (this.solidUp(sim, x + dx * t, y + dy * t) > h + dh * t) best = t;
    const [tx, ty] = [x + dx * best - me.x, y + dy * best - me.y];
    // At one's own feet there is no direction.
    return hyp(tx, ty) < 70 ? this.yaw : Math.atan2(ty, tx);
  }

  // ---- a frame ------------------------------------------------------------------------
  private cube(color: string, x: number, y: number, up: number, w: number, h = w, d = w, turn = 0): void {
    this.cubes.put(x * U, up * U, y * U, w * U, h * U, d * U, color, -turn);
  }
  private shade(x: number, y: number, up: number, r: number): void {
    this.shades.put({ x: x * U, y: up * U + 0.02, z: y * U, w: r * 2.6 * U, h: r * 2.6 * U, spot: this.marks.shade });
  }
  /** A gun in the round. */
  private arm(kind: GunKind, x: number, y: number, up: number, a: number, k = 1.35, roll = 0): void {
    this.arms.put(kind, x * U, up * U, y * U, k * U, a + Math.PI / 2, roll);
  }
  private line(x: number, y: number, h: number, x2: number, y2: number, h2: number, color: string, thick: number, alpha: number): void {
    this.lines.beam(x * U, h * U, y * U, x2 * U, h2 * U, y2 * U, thick * U, color, alpha);
  }
  private icon(name: string, x: number, y: number, up: number, size: number): void {
    this.icons.put({ x: x * U, y: up * U, z: y * U, w: size, h: size, spot: this.marks[name] });
  }
  /** A card that faces the camera, by its middle, tipped over around it. */
  private stand(spot: Spot, x: number, y: number, up: number, w: number, h: number, flip: boolean, fade = 1, tip = 0): void {
    const turn = this.turned(x, y);
    const side = (Math.sin(tip) * h) / 2;
    (fade > 0.4 ? this.people : this.ghosts).put({ x: (x + side * Math.cos(turn)) * U, y: (up - (Math.cos(tip) * h) / 2) * U, z: (y - side * Math.sin(turn)) * U, w: w * U, h: h * U, spot, flip, turn, tip, fade });
  }
  /** One picture of the sheet as a standing card. */
  private card(ill: boolean, row: number, a: number, step: number, x: number, y: number, up: number, k: number, alpha = 1, lie = 0): void {
    const off = a - this.look(x, y);
    const [ahead, right] = [Math.cos(off), Math.sin(off)];
    const col = Math.abs(right) > Math.abs(ahead) * 1.1 ? 1 : ahead > 0 ? 2 : 0;
    // The sick ones are on the right half.
    const [u, v] = [(this.team.r - this.team.l) / 12, (this.team.b - this.team.t) / CAST.length];
    const l = (ill ? 0.5 : 0) + (col * 4 + step) * u;
    const [w, h] = [SHEET.w * k, SHEET.h * k];
    // The feet are a little above the lower edge of the picture.
    const foot = (SHEET.h - SHEET.ay) * k;
    this.stand({ l, r: l + u, t: row * v, b: (row + 1) * v }, x, y, up + (lie ? 14 : h / 2 - foot), w, h, col === 1 && right < 0, alpha, lie);
  }
  /** The direction in which the camera sees this place, and how a card there has to turn. */
  private look(x: number, y: number): number {
    const p = this.cam;
    return Math.atan2(y - p.z * CELL, x - p.x * CELL);
  }
  /** Closer to the camera than the player is. */
  private between(x: number, y: number): boolean {
    const p = this.cam;
    const [dx, dy] = [x - p.x * CELL, y - p.z * CELL];
    const ahead = dx * Math.cos(this.yaw) + dy * Math.sin(this.yaw);
    if (this.eyes || this.back < 60) return hyp(dx, dy) < 52;
    return ahead < this.back * Math.cos(this.pitch) - 14;
  }
  private turned(x: number, y: number): number { return -this.look(x, y) - Math.PI / 2; }

  draw(sim: Sim, dt: number, mix: number): void {
    const { art } = this;
    const { s } = sim;
    const me = s.people[art.me];
    art.age(sim, dt);
    if (this.map !== sim.map) this.build(sim.map);
    const at = (b: { x: number; y: number; ox: number; oy: number }): [number, number] => [b.ox + (b.x - b.ox) * mix, b.oy + (b.y - b.oy) * mix];
    const [mx, my] = me.pit ? [me.bx, me.by] : at(me);
    art.cam.x = mx;
    art.cam.y = my;
    for (const c of [this.people, this.ghosts, this.shades, this.icons, this.way, this.pointer, this.arms, this.cubes, this.lines]) c.begin();
    this.shake = this.eyes ? 0.35 : 0.7;
    this.place(sim, me, mx, my, dt);
    art.cam.settle(dt, 0, 9);
    const t = art.t;

    // Light and haze of this part of the page.
    const haze = this.tint.to(my > art.dark(sim) ? '#0b0618' : LOOKS[sim.map.look(my / CELL)].rim, 1 - Math.exp(-dt * 2));
    this.stage.air(haze, [haze, 12, 34]);
    const near = Math.floor(my / CELL / CHUNK);
    this.grounds.forEach((g, n) => {
      if (Math.abs(n - near) < 4) this.grounds[n] ??= this.lay(n);
      else if (g) { g.piece.dispose(); g.art.dispose(); this.grounds[n] = null; }
    });
    this.floor(sim, dt, mx, my);
    sim.map.gates.forEach((q, n) => {
      const g = this.gates[n];
      if (!g || !q) return;
      const h = 1 - art.sunk[n];
      g.piece.visible = h > 0.01;
      g.piece.at(0, h * GATE_UP * U, 0);
      const done = Math.floor(gateDone(sim, n) * 100);
      if (done !== g.at) { g.at = done; this.gateFace(g.c, q.w * CELL, sim.plan.stages[n] ? T.maps.say[sim.plan.stages[n].say][4] : T.shop.shop, done / 100); g.art.swap(g.spot, g.c.canvas); }
    });
    const fallen = s.crash < my + 1400;
    this.crash.visible = fallen;
    this.crash.at(0, 0, s.crash * U);
    if (fallen) for (let c = 0; c < COLS * 2; c++) if (chance(c, Math.floor(t * 10), 1) < 0.5) this.cube(chance(c, Math.floor(t * 10), 2) < 0.5 ? '#fff' : '#7fc4ff', c * 20 + 10, s.crash - 6, chance(c, Math.floor(t * 10), 3) * 170, 18, 8, 8);
    s.bars.forEach((hp, n) => {
      if (hp <= 0) return;
      const q = sim.stage.bars![n], side = q.h > q.w, [w, x, y] = [(side ? q.h : q.w) * CELL, (q.c + q.w / 2) * CELL, (q.r + q.h / 2) * CELL], turn = side ? Math.PI / 2 : 0;
      const share = barLeft(sim, n);
      for (const e of [-1, 1]) this.cube('#6b3d22', x + (side ? 0 : e * (w / 2 - 5)), y + (side ? e * (w / 2 - 5) : 0), 24, 10, 48, 10);
      this.cube('#d8995e', x, y, 12 - (1 - share) * 3, w, 10, 7, turn + (1 - share) * 0.12);
      this.cube(share > 0.4 ? '#e6b06f' : '#e8703a', x, y, 32 - (1 - share) * 6, w, 10, 7, turn + (share - 1) * 0.12);
    });
    art.shafts(sim, (x, y, a) => { for (let r = 1; r < sim.stage.zone.h; r += sim.stage.look ? 5 : 4) this.cube('#ffd447', x, y + r * CELL, WALL_UP - a * (WALL_UP + DEPTH), 26, 7, 60); });
    for (const q of sim.plan.trams ?? []) {
      const x = sim.tram(q), y = (q.r + q.h / 2) * CELL;
      if (x === null || Math.abs(y - my) > 1300) continue;
      const [main, dark, band] = q.look === 'tram' ? ['#e8483f', '#9c2430', '#fff6e2'] : ['#c9d3e2', '#7f8ba3', '#2f7de1'], w = TRAM.long, d = q.h * CELL - 6;
      this.cube(dark, x + w / 2, y, 8, w - 14, 16, d - 8); this.cube(main, x + w / 2, y, 58, w, 84, d); this.cube(band, x + w / 2, y, 32, w + 2, 12, d + 2); this.cube(dark, x + w / 2, y, 104, w - 40, 8, d - 24);
      for (let i = 0; i < 8; i++) this.cube('#ffe9a8', x + 34 + i * 56, y, 66, 38, 30, d + 3);
      this.cube('#22304a', x + w / 2, y, 68, w + 3, 30, d - 14);
    }
    const PAD = sim.plan.pad;
    if (PAD && sim.plan.exit === 'heli' && s.stage === sim.map.last && (s.phase !== 'run' || !!art.click)) {
      const up = s.phase === 'hold' ? 900 * (1 - s.done) ** 1.3 + 74 : s.escaped ? 74 + art.click * 420 : 74, { x, y } = PAD;
      const part = (c: string, dx: number, h: number, w: number, high: number, d: number) => this.cube(c, x + dx, y - 40, up + h, w, high, d);
      part('#e8483f', -6, 46, 160, 66, 74); part('#9c2430', -6, 20, 156, 16, 70); part('#a9dcf5', -72, 52, 40, 36, 76); part('#ffe9a8', 24, 48, 44, 44, 76); part('#e8483f', 118, 60, 120, 16, 18); part('#ffd447', 172, 76, 22, 46, 8);
      for (const e of [-34, 34]) this.cube('#2b1a30', x - 6, y - 40 + e, up, 170, 7, 7);
      part('#2b1a30', -6, 88, 12, 20, 12);
      this.cube('#2b1a30', x - 6, y - 40, up + 99, 340, 5, 14, t * 23); this.cube('#2b1a30', x - 6, y - 40, up + 99, 340, 5, 14, t * 23 + Math.PI / 2);
      this.shade(x, y - 40, 1, Math.max(40, 120 - up * 0.06));
    } else if (PAD && s.stage === sim.map.last && (s.phase !== 'run' || !!art.click)) {
      let lift = 1000 * (1 - (s.phase === 'hold' ? s.done : 1)) ** 1.6 + 150 + Math.sin(t * 2.4) * 7;
      if (s.phase === 'board' && s.board < 0.35) lift *= s.board / 0.35;
      if (s.phase === 'over' && s.escaped) lift = 0;
      // Its tip is over the button, the rest of it to the right.
      const turn = this.turned(PAD.x, PAD.y);
      this.pointer.put({ x: PAD.x * U + 1.1 * Math.cos(turn), y: lift * U - 0.2, z: PAD.y * U - 1.1 * Math.sin(turn), w: 2.6, h: 3.8, spot: this.marks.pointer, turn });
      this.shade(PAD.x + 20, PAD.y + 10, 1, 60);
    }

    const { over: g } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.top.width, this.top.height);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    for (const p of s.people) if (!p.escaped) this.person(sim, p, at(p), p === me, mix);
    for (const z of s.popups) {
      const [x, y] = at(z);
      if (hyp(x - mx, y - my) > 1350) continue;
      const k = z.kind === 2 ? 1.75 : 1.35;
      const f = z.off ? 1 : z.climb ? Math.floor(z.climb * 12) % 2 : z.claw ? 2 : Math.floor(z.walk * (z.kind === 1 ? 9 : 6)) % 2;
      // They look to the right of their picture; on this side of the camera that is the way they walk.
      const [hx, hy] = [x - z.ox || z.face, y - z.oy];
      const glass = !this.eyes && this.back >= 60 && this.between(x, y);
      this.stand(this.bad[z.kind][f], x, y, z.up + 20 * k - 3 + (f === 1 && !z.ice ? 2 : 0), 40 * k, 40 * k, Math.sin(Math.atan2(hy, hx) - this.look(x, y)) < 0, glass ? 0.35 : 1, z.slow && !z.ice && !z.daze ? Math.sin(t * 40) * 0.07 : 0);
      this.shade(x, y, sim.level(x, y), POPUPS[z.kind].r + 3);
      if (z.ice) this.ice(x, y, z.up, POPUPS[z.kind].r + 7);
      if (z.daze || z.mark || z.claw) this.on(x, y, z.up + 40 * k, (g) => {
        signs(g, 0, 0, z.daze, z.mark, t);
        if (z.claw && !z.ice) { g.fillStyle = '#ff3d4d'; g.fillRect(-3, -14, 6, 10); g.fillRect(-3, -2, 6, 4); }
      });
    }
    for (const q of s.pals) {
      const [x, y] = at(q);
      const small = q.kind === 'squirrel';
      this.shade(x, y, 0, small ? 6 : 13);
      if (q.kind === 'mail') { this.on(x, y, 0, (g) => mail(g, q, t)); continue; }
      const alpha = (q.t < 1 && Math.floor(q.t * 14) % 2 ? 0.45 : 1) * (q.kind === 'clone' ? 0.8 : 1);
      this.card(false, CAST.indexOf(small ? 'squirrel' : q.kind === 'duck' ? 'duck' : 'kangaroo'), q.kind === 'duck' || small ? this.look(x, y) + Math.PI : q.face < 0 ? Math.PI : 0, small || (q.kind === 'clone' && q.cd > 0.25) ? 3 : Math.floor(t * 8) % 2, x, y, small ? 16 + Math.sin(t * 11 + q.id) * 4 : 0, small ? 0.52 : q.kind === 'duck' ? 0.85 + 0.1 * Math.sin(t * (q.t < 1 ? 40 : 10)) : 1.1, alpha);
    }
    for (const b of s.bolts) {
      const [x, y] = at(b);
      if (b.kind === 'nade') this.icon('nade', x, y, 16 + toss(b.t), 0.6);
      else if (b.kind === 'pin') { this.arm('pinMine', x, y, 13, t, 1.4); if (Math.floor(t * 3) % 2) this.cube('#fff', x, y, 30, 6); }
      else if (b.kind === 'crawler') this.arm('webCrawler', x, y, 11 + Math.abs(Math.sin(t * 18 + b.id)) * 5, Math.atan2(b.dy, b.dx), 1.4);
      else if (b.kind === 'dart') this.arms.put('dart', x * U, 26 * U, y * U, 1.5 * U, Math.PI / 2, t * 22, Math.PI / 2);
      else { this.arm('rocket', x, y, 28, Math.atan2(b.dy, b.dx), 1.1); this.cube('#ffd447', x - b.dx * 20, y - b.dy * 20, 28, 7 + Math.random() * 6); }
      this.shade(x, y, 0, 9);
    }
    for (const b of s.bytes) {
      const [x, y] = at(b);
      if (hyp(x - mx, y - my) > 900 || (b.t < 3 && Math.floor(b.t * 8) % 2)) continue;
      const z = b.n > 10 ? 20 : 14;
      const up = sim.level(x, y);
      this.shade(x, y, up, z * 0.5);
      this.icon('byte', x, y, up + z * 0.6 + 3 + Math.abs(Math.sin(t * 4 + b.id)) * 5, z * U);
    }
    for (const k of s.pickups) {
      if (k.back > s.tick || hyp(k.x - mx, k.y - my) > 1200) continue;
      const lift = 24 + Math.sin(t * 3 + k.x) * 3;
      this.shade(k.x, k.y, 0, 16);
      if (isItem(k.kind)) this.icon(k.kind, k.x, k.y, lift, 0.85);
      else this.arm(k.kind, k.x, k.y, lift, t * 1.4, 1.6);
      if (hyp(k.x - mx, k.y - my) < 230 && sim.sees(me, k)) this.name(isItem(k.kind) ? T.items[k.kind] : T.guns[k.kind], k.x, k.y, 56, '#ffd447', 14);
    }
    for (const w of s.walls) {
      if (w.dam) { this.dam(w); continue; }
      for (let i = -10; i <= 10; i++) {
        const [x, y] = [w.x - w.dy * i * 10, w.y + w.dx * i * 10];
        const h = Math.min(1, w.t * 1.5) * (30 + 16 * Math.sin(t * 13 + i * 2.3) + 8 * Math.sin(t * 29 + i));
        this.cube('#e8483f', x, y, h / 2, 11, h, 11); this.cube('#ffb21f', x, y, h * 0.36, 13, h * 0.6, 13); this.cube('#fff3b0', x, y, h * 0.16, 14, h * 0.26, 14);
      }
    }
    for (const b of art.bits) { const z = b.size * Math.min(1, b.t * 4) * 0.8; this.cube(b.color, b.x, b.y, b.z + z / 2, z, z, z, b.x); }
    for (const q of art.traces) {
      const beam = q.gun === 'loadBeam';
      const from = q.y + 14 + q.up;
      const life = q.t / (beam ? 0.22 : 0.07);
      const h = q.up + 26;
      // One's own shots come out of the gun in one's hands.
      const own = this.eyes && hyp(q.x - me.x, from - me.y) < 40;
      for (const [x, y] of q.to) {
        const a = beam ? 0 : 0.6 * (1 - life);
        this.line(q.x + (x - q.x) * a + (own ? -Math.sin(this.yaw) * 7 : 0), from + (y - from) * a + (own ? Math.cos(this.yaw) * 7 : 0), own ? h + 10 : h, x, y, 26, beam ? '#5dff8f' : traceColor(q.gun), beam ? 12 * life : 1.6, Math.min(1, life));
      }
    }
    for (const q of art.gifts) this.on(q.x, q.y, 6, (g) => { g.scale(1, 0.62); flash(g, q.hero, this.flatAngle(q.a), Math.min(1, q.t), q.end); });
    for (const q of art.darts) {
      const v = Math.min(1, q.t);
      const from = this.spotOf(q.x, q.y, 24);
      const to = this.spotOf(q.to[0], q.to[1], 24);
      this.on(q.x + (q.to[0] - q.x) * v, q.y + (q.to[1] - q.y) * v, 26 + (q.look === 'trash' ? 50 * Math.sin(v * Math.PI) : 0), (g) => {
        g.rotate(q.look === 'heart' ? 0 : q.look === 'close' || q.look === 'trash' ? t * 14 : from && to ? Math.atan2(to[1] - from[1], to[0] - from[0]) : 0);
        missile(g, q.look);
      });
    }

    this.guide(sim, me, mx, my);
    if (this.eyes && me.human && !me.pit && !me.escaped) this.hand(me, dt);
    else this.arms.hold(null);
    for (const c of [this.people, this.ghosts, this.shades, this.icons, this.way, this.pointer, this.arms, this.cubes, this.lines]) c.end();
    this.stage.render();
    this.stage.ease(dt * 1000);
    this.sights(sim, me);
  }

  /** The angle of the map as it looks on the screen, for things drawn flat on the ground. */
  private flatAngle(a: number): number { return a - this.yaw - Math.PI / 2; }
  /** Draws on the upper canvas as if at this place, in map pixels. */
  private on(x: number, y: number, up: number, fn: (g: CanvasRenderingContext2D) => void): void {
    const p = this.spotOf(x, y, up);
    if (!p || p[2] > 9 || p[0] < -300 || p[0] > this.w + 300) return;
    const { over: g } = this;
    g.save();
    g.translate(p[0], p[1]);
    g.scale(p[2], p[2]);
    fn(g);
    g.restore();
  }
  private name(text: string, x: number, y: number, up: number, color: string, size = 13): void {
    const p = this.spotOf(x, y, up);
    if (!p) return;
    const { over: g } = this;
    g.font = `800 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3.5; g.lineJoin = 'round';
    g.strokeStyle = '#1a0b24cc'; g.strokeText(text, p[0], p[1]);
    g.fillStyle = color; g.fillText(text, p[0], p[1]);
  }
  private ice(x: number, y: number, up: number, r: number): void {
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.cube('#dff8ff', x + a * r * 0.8, y + b * r * 0.8, up + r * 0.9, 5, r * 1.8, 5);
    this.cube('#bff4ff', x, y, up + 3, r * 1.9, 6, r * 1.9);
    this.cube('#fff', x, y, up + r * 2 + 12, r * 1.2, 5, r * 1.2, 0.6);
  }
  private dam(w: { x: number; y: number; dx: number; dy: number; t: number; half: number }): void {
    const h = 44 * Math.min(1, w.t * 3);
    const a = Math.atan2(w.dx, -w.dy);
    this.cube('#e3e8f0', w.x, w.y, h / 2, w.half * 2, h, 14, a);
    this.cube('#7d8799', w.x, w.y, h / 2, w.half * 0.8, h * 0.8, 18, a);
    for (const e of [-1, 1]) this.cube('#5d6677', w.x - w.dy * w.half * e, w.y + w.dx * w.half * e, h / 2, 18, h + 4, 18, a);
  }

  private person(sim: Sim, p: Person, [x, y]: [number, number], mine: boolean, mix: number): void {
    const { art, over: g } = this;
    if (hyp(x - art.cam.x, y - art.cam.y) > 1350) return;
    const t = art.t;
    const row = CAST.indexOf(p.hero);
    const sick = !p.human && (!p.turn || Math.floor(p.turn * 12) % 2 === 0);
    if (p.pit) {
      if (!(mine && this.eyes)) this.card(sick, row, this.look(p.bx, p.by) + Math.PI, 0, p.x + (p.bx - p.x) * 0.55, p.y + (p.by - p.y) * 0.55, -44 + Math.sin(p.pit * 9) * 4, 1.15);
      return;
    }
    const k = 1.22 * (p.hero === 'pig' && p.human ? 1 + Math.min(0.2, p.kills * 0.005) : 1);
    const moving = hyp(p.mx, p.my) > 0.1 && !p.down && !p.turn;
    const a = p.human ? p.aim : moving ? Math.atan2(p.my, p.mx) : p.aim;
    const posing = art.pose.has(p.id) && p.human;
    const step = posing ? 3 : moving ? [1, 0, 2, 0][Math.floor(p.walk * 9) % 4] : 0;
    let up = p.up;
    if (p.human && sim.over(x, y)) up = TALL_UP + 6 + Math.sin(t * 14) * 3;
    if (p.human && p.busy && p.hero === 'frog') up += 44 * Math.sin((p.busy / 0.4) * Math.PI);
    if (p.turn) x += (Math.random() - 0.5) * 5;
    const lie = p.down || (p.human && p.busy && p.hero === 'opossum') ? (p.id % 2 ? 1.45 : -1.45) : 0;
    const hidden = p.human && p.hid && !(p.busy && p.hero !== 'chameleon');
    // Pressed against a wall the camera would sit in the player's neck.
    const close = mine && (this.eyes || this.back < 60);
    // Whoever comes between the camera and the player turns into glass.
    const between = !mine && ((!this.eyes && this.back >= 60) || p.human || !!p.down) && this.between(x, y);
    this.shade(x, y, sim.over(x, y) ? TALL_UP : sim.level(x, y), 17);
    if (!close) this.card(sick, row, a, step, x, y, up, k, hidden ? (mine ? 0.5 : 0.35) : between ? 0.28 : 1, lie);
    if (p.human && p.hero === 'lemur') p.trail.slice(1).forEach(([u, v], n) => { const r = 24 - n; this.cube(n % 2 ? '#e88a1c' : '#ffb52e', u, v, sim.level(u, v) + r / 2, r); });
    if (p.human && !lie && !close && !posing && !between) {
      const swing = art.swings.get(p.id);
      const q = swing ? a + (swing / 0.22) * TAU : a;
      const kick = art.flash.has(p.id) && art.barks(p.gun) ? 4 : 0;
      this.arm(p.gun, x + Math.cos(q) * (18 - kick) - Math.sin(a) * 9, y + Math.sin(q) * (18 - kick) + Math.cos(a) * 9, up + 23, q, 1.35, p.reload ? -0.7 : 0);
      if (kick) this.cube('#fff3b0', x + Math.cos(a) * 42 - Math.sin(a) * 9, y + Math.sin(a) * 42 + Math.cos(a) * 9, up + 25, 8);
    }
    if (p.human && p.gun === 'shield' && art.flash.has(p.id)) for (let n = 0; n < 2; n++) {
      const q = orbit(sim.s.tick + mix, n);
      this.arm('shield', x + Math.cos(q) * ORBIT, y + Math.sin(q) * ORBIT, up + 26, q + Math.PI / 2, 2);
    }
    if (p.ice) this.ice(x, y, up, 21);
    if (p.human && p.busy) this.on(x, y, up + 4, (g) => { g.scale(1, 0.62); aura(g, p.hero, this.flatAngle(p.hero === 'shark' ? Math.atan2(p.dy, p.dx) : a), t); });
    if (mine) return;
    if (!p.human) this.on(x, y, up + 66, (g) => signs(g, 0, 0, p.daze, p.mark, t));
    if (p.claw) this.on(x, y, up + 34, (g) => { g.strokeStyle = '#fff'; g.lineWidth = 3; for (let i = -1; i < 2; i++) { g.beginPath(); g.arc(i * 6, 0, 15, -1.2, 0.8); g.stroke(); } });
    if (p.down || hyp(x - art.cam.x, y - art.cam.y) > (p.human ? 330 : 620) || !sim.sees(sim.s.people[art.me], p)) return;
    this.name(art.called(p.id), x, y, up + 80, p.human ? '#fff' : '#c8ff4a', 12);
    g.globalAlpha = 1;
  }

  /** Everything on the ground that changes, painted by the view from above and laid on the floor. */
  private floor(sim: Sim, dt: number, mx: number, my: number): void {
    const { art, spot } = this;
    if ((spot.age += dt) < 1 / 22) return;
    const passed = spot.age;
    spot.age = 0;
    const { c } = spot;
    const [x0, y0] = [Math.round(mx) - FLOOR.half, Math.round(my) - FLOOR.half];
    const size = c.canvas.width;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, size, size);
    c.setTransform(FLOOR.k, 0, 0, FLOOR.k, -x0 * FLOOR.k, -y0 * FLOOR.k);
    const own = art.g;
    art.g = c;
    art.floor(sim, Math.min(0.1, passed), y0, y0 + FLOOR.half * 2);
    art.g = own;
    for (const r of art.rings) {
      c.strokeStyle = r.color; c.globalAlpha = Math.max(0, Math.min(1, r.t * 2.2)); c.lineWidth = 11;
      c.beginPath(); c.arc(r.x, r.y, r.r, 0, TAU); c.stroke();
    }
    c.globalAlpha = 1;
    // Behind the blue screen there is no page any more.
    spot.sheet.at((x0 + FLOOR.half) * U, 0.012, (y0 + FLOOR.half) * U);
    spot.sheet.changed();
  }
  private gateFace(g: CanvasRenderingContext2D, w: number, title: string, done: number): void {
    g.setTransform(2, 0, 0, 2, 0, 0);
    g.fillStyle = '#e9eef7'; g.fillRect(0, 0, w, GATE_UP);
    g.fillStyle = '#2f7de1'; g.fillRect(0, 0, w, 24);
    g.fillStyle = '#fff'; g.font = `800 14px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(title, 10, 13, w - 40);
    g.fillStyle = '#ff5a5f'; g.fillRect(w - 20, 6, 12, 12);
    g.fillStyle = '#b8c4d8'; g.fillRect(14, 42, w - 28, 32);
    g.fillStyle = done >= 1 ? '#2f9e77' : '#f0a02f'; g.fillRect(14, 42, (w - 28) * done, 32);
    g.fillStyle = '#22304a'; g.font = `900 22px ${FONT}`; g.textAlign = 'center'; g.fillText(`${Math.floor(done * 100)}%`, w / 2, 59);
  }

  /** The arrow on the ground: where to go, or whom to go after. */
  private guide(sim: Sim, me: Person, x: number, y: number): void {
    const { s } = sim;
    let v: [number, number, unknown?] | null = null;
    if (me.escaped || me.turn || me.down || me.pit) v = null;
    else if (!me.human) v = sim.along(sim.scents, me.x, me.y);
    else if (sim.map.stand) v = null;
    else if (s.phase === 'run') v = sim.along(sim.goal, me.x, me.y);
    else v = this.art.spotToBe(sim, me);
    if (!v || !hyp(v[0], v[1])) return;
    this.art.turnTo(Math.atan2(v[1], v[0]));
    const a = this.art.way;
    const d = (this.eyes ? 92 : 62) + Math.sin(this.art.t * 6) * 4;
    this.way.put({ x: (x + Math.cos(a) * d) * U, y: me.up * U + 0.06, z: (y + Math.sin(a) * d) * U, w: 1, h: 1, spot: this.marks[me.human ? 'way' : 'hunt'], turn: -a });
  }

  /** The gun in one's own hands. */
  private hand(me: Person, dt: number): void {
    const { arms, art } = this;
    arms.hold(me.gun, null, 0, { size: 0.0122 * Math.min(1, 30 / art.guns[me.gun].img.width), rim: true });
    this.bob += hyp(me.mx, me.my) * dt * 9;
    const kick = art.flash.has(me.id) && me.gun !== 'shield' ? 1 : 0;
    const swing = (art.swings.get(me.id) || 0) / 0.22;
    // The hammer goes in the left hand, where one can read it.
    const side = me.gun === 'hammer' ? -1 : 1;
    arms.sway(
      side * (0.17 - swing * 0.12) + Math.sin(this.bob) * 0.006,
      -0.15 - Math.abs(Math.cos(this.bob)) * 0.008 - (me.reload ? 0.09 : 0) + swing * 0.08,
      0.42 - kick * 0.035,
      (me.reload ? -0.5 : 0) + kick * 0.05 - swing * 1.1,
      (side - 1) * 0.09,
    );
  }

  /** The cross in the middle, what comes from outside the picture, and the look of having turned. */
  private sights(sim: Sim, me: Person): void {
    const { over: g, art } = this;
    const [x, y] = [this.w / 2, this.h / 2];
    if (!me.human) { g.fillStyle = '#7fb83222'; g.fillRect(0, 0, this.w, this.h); }
    if (me.human && !me.escaped) for (const z of sim.zombies()) {
      const d = hyp(z.x - me.x, z.y - me.y);
      if (d > 190 || z.ice) continue;
      const off = Math.atan2(z.y - me.y, z.x - me.x) - this.yaw;
      if (Math.cos(off) > 0.62) continue;
      g.strokeStyle = z.claw ? '#ff3d4d' : '#ff9d2e';
      g.globalAlpha = 1 - (d / 190) * 0.75;
      g.lineWidth = 9;
      const r = Math.min(150, Math.min(this.w, this.h) * 0.3);
      g.beginPath(); g.arc(x, y, r, off - Math.PI / 2 - 0.16, off - Math.PI / 2 + 0.16); g.stroke();
    }
    g.globalAlpha = 1;
    if (me.escaped) return;
    const dot = (w: number, color: string) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + a * 6, y + b * 6); g.lineTo(x + a * 14, y + b * 14); } g.stroke(); };
    dot(5, '#1a0b24aa');
    dot(2.4, me.human ? '#fff' : '#c8ff4a');
    if (me.human) {
      // How far the gift is, and the gun with loading.
      const full = art.ready(me);
      g.lineWidth = 4; g.strokeStyle = '#1a0b2477'; g.beginPath(); g.arc(x, y, 24, 0, TAU); g.stroke();
      if (HEROES[me.hero].cd || full < 1) { g.lineWidth = 3; g.strokeStyle = full < 1 ? '#ff9d2e' : '#ffd447'; g.beginPath(); g.arc(x, y, 24, -Math.PI / 2, -Math.PI / 2 + TAU * full); g.stroke(); }
      if (me.reload) { g.lineWidth = 3; g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - me.reload / GUNS[me.gun].reload)); g.stroke(); }
    }
    if (art.click > 0) { g.fillStyle = `rgba(255,250,235,${Math.max(0, 1 - art.click / 0.9)})`; g.fillRect(0, 0, this.w, this.h); }
  }
}
