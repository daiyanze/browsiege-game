// The same round in three dimensions, from behind the player or through their eyes. The Renderer
// goes on keeping sparks, stains and what else is only for the eye; this draws them another way:
// solid walls and blocks, figures as standing cards that turn to the camera, and on a second canvas
// on top whatever is easier to draw flat, such as names.
import * as THREE from 'three';
import { FONT, LOOKS, PROP_CELLS, SHEET, canvas, chance, groundArt, lookAt, propArt, CHUNK } from './art';
import { aura, flash, mail, missile, signs } from './gift-art';
import { ORBIT, orbit, type GunKind } from './guns';
import { CAST, HEROES } from './heroes';
import { CAPTCHA, CELL, COLS, GATE, GATES, LOW, OPEN, PAD, PROPS, ROWS, STAGES, STEP, TOPS, VOID, WALL, buildGrid } from './map';
import { itemIcon, type Renderer, byteIcon, gateDone, toss, traceColor } from './render';
import { isItem } from './shop';
import { GUNS, POPUPS, type Body, type Person, type Sim } from './sim';
import { T } from './words';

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

const tex = (c: HTMLCanvasElement, crisp = false): THREE.CanvasTexture => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (crisp) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  return t;
};

/** Collects coloured rectangles into one mesh. */
class Quads {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private c = new THREE.Color();
  add(color: string, n: [number, number, number], a: number[], b: number[], c: number[], d: number[]): void {
    this.c.set(color);
    for (const v of [a, b, c, a, c, d]) { this.pos.push(v[0] * U, v[1] * U, v[2] * U); this.nor.push(...n); this.col.push(this.c.r, this.c.g, this.c.b); }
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
  mesh(m: THREE.Material): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return new THREE.Mesh(g, m);
  }
}

const painted = new THREE.MeshLambertMaterial({ vertexColors: true });

/** A pixel picture, each pixel grown into a block. It points along x, one unit a pixel. */
function solid(img: HTMLCanvasElement): THREE.BufferGeometry {
  const { width: w, height: h } = img;
  const d = img.getContext('2d')!.getImageData(0, 0, w, h).data;
  const color = new THREE.Color();
  // The dark rim is thinner than what it surrounds.
  const depth = (x: number, y: number): number => {
    if (x < 0 || y < 0 || x >= w || y >= h) return 0;
    const o = (y * w + x) * 4;
    return d[o + 3] < 128 ? 0 : d[o] + d[o + 1] + d[o + 2] < 100 ? 1.4 : 2.3;
  };
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const quad = (a: number[], b: number[], c: number[], e: number[], n: number[]) => { for (const v of [a, b, c, a, c, e]) { pos.push(...v); nor.push(...n); col.push(color.r, color.g, color.b); } };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t = depth(x, y);
    if (!t) continue;
    const o = (y * w + x) * 4;
    color.setRGB(d[o] / 255, d[o + 1] / 255, d[o + 2] / 255, THREE.SRGBColorSpace);
    const [l, r, u, b] = [x - w / 2, x - w / 2 + 1, h / 2 - y, h / 2 - y - 1];
    quad([l, b, t], [r, b, t], [r, u, t], [l, u, t], [0, 0, 1]);
    quad([r, b, -t], [l, b, -t], [l, u, -t], [r, u, -t], [0, 0, -1]);
    if (depth(x + 1, y) < t) quad([r, b, t], [r, b, -t], [r, u, -t], [r, u, t], [1, 0, 0]);
    if (depth(x - 1, y) < t) quad([l, b, -t], [l, b, t], [l, u, t], [l, u, -t], [-1, 0, 0]);
    if (depth(x, y - 1) < t) quad([l, u, t], [r, u, t], [r, u, -t], [l, u, -t], [0, 1, 0]);
    if (depth(x, y + 1) < t) quad([l, b, -t], [r, b, -t], [r, b, t], [l, b, t], [0, -1, 0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

/** Things of one kind of which there are now more and now fewer. Asking for the next one shows it, whatever was not asked for in a frame is hidden. */
class Pool<O extends THREE.Object3D> {
  private all: O[] = [];
  private n = 0;
  constructor(private scene: THREE.Object3D, private make: () => O) {}
  next(): O {
    let o = this.all[this.n++];
    if (!o) { o = this.make(); this.all.push(o); this.scene.add(o); }
    o.visible = true;
    return o;
  }
  rest(): void {
    for (let i = this.n; i < this.all.length; i++) this.all[i].visible = false;
    this.n = 0;
  }
}

export class Deep {
  readonly gl: THREE.WebGLRenderer;
  yaw = -Math.PI / 2;
  pitch = 0.32;
  /** Through the player's own eyes. */
  eyes = false;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(62, 1, 0.05, 60);
  private over: CanvasRenderingContext2D;
  private w = 1;
  private h = 1;
  private dpr = 1;
  private back = BACK;
  private shake = 0;
  private fog = new THREE.Fog('#35203a', 12, 34);
  private grounds: THREE.Mesh[] = [];
  private gates: ({ box: THREE.Mesh; c: CanvasRenderingContext2D; t: THREE.CanvasTexture; at: number } | null)[] = [];
  private spot: { c: CanvasRenderingContext2D; t: THREE.CanvasTexture; m: THREE.Mesh; age: number };
  private crash: THREE.Group;
  private cursor: THREE.Mesh;
  private arrow: THREE.Mesh;
  private solids = {} as Record<GunKind, THREE.BufferGeometry>;
  private people: Pool<THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>;
  private popups: Pool<THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>;
  private arms: Pool<THREE.Mesh>;
  private cubes: THREE.InstancedMesh;
  private shades: THREE.InstancedMesh;
  private lines: Pool<THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>>;
  private icons: Pool<THREE.Sprite>;
  private skins: [THREE.Texture, THREE.Texture];
  private bad: THREE.MeshBasicMaterial[][];
  private glass: THREE.MeshBasicMaterial[][];
  private iconMats: Record<string, THREE.SpriteMaterial> = {};
  private nCubes = 0;
  private nShades = 0;
  private hands = new THREE.Scene();
  private handCam = new THREE.PerspectiveCamera(54, 1, 0.01, 10);
  private held = new THREE.Mesh(undefined, painted);
  private bob = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private c = new THREE.Color();
  private tint = new THREE.Color(LOOKS[0].rim);

  constructor(readonly el: HTMLCanvasElement, readonly top: HTMLCanvasElement, private art: Renderer) {
    this.gl = new THREE.WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' });
    this.gl.autoClear = false;
    this.over = top.getContext('2d')!;
    const { scene } = this;
    const sun = new THREE.DirectionalLight('#fff1d6', 1.5);
    sun.position.set(-5, 12, 8);
    scene.add(new THREE.HemisphereLight('#ffffff', '#b9a4c4', 2.3), sun);
    scene.fog = this.fog;
    this.build();

    const figure = () => new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ alphaTest: 0.1, transparent: true }));
    this.skins = [new THREE.Texture(art.team as HTMLImageElement), tex(art.ill as HTMLCanvasElement, true)];
    for (const t of this.skins) { t.colorSpace = THREE.SRGBColorSpace; t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; }
    this.people = new Pool(scene, figure);
    this.bad = art.popups.map((f) => f.map((c) => new THREE.MeshBasicMaterial({ map: tex(c, true), alphaTest: 0.4 })));
    this.glass = this.bad.map((f) => f.map((m) => { const c = m.clone(); c.transparent = true; c.opacity = 0.35; c.alphaTest = 0.1; c.depthWrite = false; return c; }));
    const card = new THREE.PlaneGeometry(1, 1);
    this.popups = new Pool(scene, () => new THREE.Mesh(card, this.bad[0][0]) as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>);
    for (const k of Object.keys(art.guns) as GunKind[]) this.solids[k] = solid(art.guns[k].img);
    this.arms = new Pool(scene, () => new THREE.Mesh(this.solids.rifle, painted));
    const beam = new THREE.BoxGeometry(1, 1, 1);
    this.lines = new Pool(scene, () => new THREE.Mesh(beam, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })));
    for (const n of [0, 1]) { const [c, g] = canvas(32, 32); byteIcon(g, 16, 16, 32, n > 0); this.iconMats[`byte${n}`] = new THREE.SpriteMaterial({ map: tex(c, true) }); }
    for (const k of ['freeze', 'wall', 'nade']) { const [c, g] = canvas(96, 96); itemIcon(g, k, 48, 48, 84); this.iconMats[k] = new THREE.SpriteMaterial({ map: tex(c) }); }
    this.icons = new Pool(scene, () => new THREE.Sprite(this.iconMats.freeze));
    this.cubes = new THREE.InstancedMesh(beam, new THREE.MeshBasicMaterial(), 900);
    const [sc, sg] = canvas(64, 64);
    const round = sg.createRadialGradient(32, 32, 6, 32, 32, 31);
    round.addColorStop(0, '#000a'); round.addColorStop(1, '#0000');
    sg.fillStyle = round; sg.fillRect(0, 0, 64, 64);
    this.shades = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex(sc), transparent: true, depthWrite: false }), 200);
    for (const i of [this.cubes, this.shades]) { i.frustumCulled = false; scene.add(i); }
    this.cubes.setColorAt(0, this.c.set('#fff'));

    const size = FLOOR.half * 2 * FLOOR.k;
    const [fc, fg] = canvas(size, size);
    const ft = tex(fc);
    ft.generateMipmaps = false;
    ft.minFilter = THREE.LinearFilter;
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR.half * 2 * U, FLOOR.half * 2 * U).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ft, transparent: true, depthWrite: false }));
    fm.position.y = 0.012;
    fm.renderOrder = -1;
    scene.add(fm);
    this.spot = { c: fg, t: ft, m: fm, age: 9 };

    this.crash = new THREE.Group();
    const [bc, bg] = canvas(1200, 160);
    bg.fillStyle = '#0f5be0'; bg.fillRect(0, 0, 1200, 160);
    bg.fillStyle = '#fff'; bg.textBaseline = 'top';
    bg.font = `400 96px ${FONT}`; bg.fillText(':(', 330, 18);
    bg.font = `600 24px ${FONT}`; bg.fillText(T.crash[0], 450, 48); bg.fillText(T.crash[1], 450, 84);
    const blue = new THREE.MeshBasicMaterial({ color: '#0f5be0', fog: false });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(COLS, 4), new THREE.MeshBasicMaterial({ map: tex(bc), fog: false, side: THREE.DoubleSide }));
    front.position.set(COLS / 2, 2, 0);
    front.rotation.y = Math.PI;
    const lid = new THREE.Mesh(new THREE.PlaneGeometry(COLS, 40).rotateX(-Math.PI / 2), blue);
    lid.position.set(COLS / 2, 4, 20);
    this.crash.add(front, lid);
    scene.add(this.crash);

    const [cc, cg] = canvas(150, 220);
    cg.scale(9, 9); cg.translate(1.5, 1.5);
    cg.beginPath();
    for (const [x, y] of [[0, 0], [0, 17], [4, 13.2], [7, 20], [10, 18.7], [7.1, 12.2], [12.4, 12.2]]) cg.lineTo(x, y);
    cg.closePath(); cg.lineJoin = 'round'; cg.strokeStyle = '#2b1a30'; cg.lineWidth = 2.2; cg.stroke(); cg.fillStyle = '#fff'; cg.fill();
    this.cursor = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.8).translate(1.1, -1.7, 0), new THREE.MeshBasicMaterial({ map: tex(cc), alphaTest: 0.4, fog: false, side: THREE.DoubleSide }));
    scene.add(this.cursor);

    const tip = new THREE.Shape();
    for (const [x, y] of [[0.42, 0], [-0.26, -0.34], [-0.1, 0], [-0.26, 0.34]]) tip.lineTo(x, y);
    this.arrow = new THREE.Mesh(new THREE.ShapeGeometry(tip).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd447', depthTest: false, transparent: true, side: THREE.DoubleSide }));
    this.arrow.renderOrder = 5;
    scene.add(this.arrow);

    this.held.scale.setScalar(0.0122);
    const lamp = new THREE.DirectionalLight('#fff', 1.6);
    lamp.position.set(2, 4, 3);
    this.hands.add(new THREE.HemisphereLight('#fff', '#aab', 2.6), lamp, this.held);
  }

  private build(): void {
    const grid = buildGrid();
    const at = (c: number, r: number) => (c < 0 || r < 0 || c >= COLS || r >= ROWS ? WALL : grid[r * COLS + c]);
    const isWall = (c: number, r: number) => at(c, r) === WALL && !(c >= 0 && r >= 0 && c < COLS && r < ROWS && PROP_CELLS[r * COLS + c]);
    const floors = new THREE.Group();
    for (let chunk = 0; chunk < ROWS / CHUNK; chunk++) {
      const q = new Quads();
      const pos: number[] = [];
      const uv: number[] = [];
      for (let r = chunk * CHUNK; r < (chunk + 1) * CHUNK; r++) for (let c = 0; c < COLS; c++) {
        const [x, z] = [c * CELL, r * CELL];
        const k = LOOKS[lookAt(r)];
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
        } else {
          const [u0, u1] = [c / COLS, (c + 1) / COLS];
          const [v0, v1] = [1 - (r - chunk * CHUNK) / CHUNK, 1 - (r + 1 - chunk * CHUNK) / CHUNK];
          for (const [a, b, u, v] of [[c, r + 1, u0, v1], [c + 1, r + 1, u1, v1], [c + 1, r, u1, v0], [c, r + 1, u0, v1], [c + 1, r, u1, v0], [c, r, u0, v0]]) { pos.push(a, 0, b); uv.push(u, v); }
        }
      }
      this.scene.add(q.mesh(painted));
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
      this.grounds.push(m);
      floors.add(m);
    }
    this.scene.add(floors);

    // The blocks of the page. The low ones look as they do from above, the tall ones stand up like billboards.
    const part = (img: HTMLCanvasElement, x: number, y: number, w: number, h: number) => { const [c, g] = canvas(w, h); g.drawImage(img, x, y, w, h, 0, 0, w, h); return new THREE.MeshLambertMaterial({ map: tex(c) }); };
    PROPS.forEach((p, n) => {
      const [w, d] = [p.w * CELL, p.h * CELL];
      const high = p.up ? p.up * STEP : TALL_UP;
      let mats: THREE.Material[];
      if (p.up) {
        const { img, h } = propArt(p, n, 2);
        const lid = part(img, 4, 4, w * 2 - 8, d * 2 - 8);
        const side = part(img, 4, d * 2, w * 2 - 8, h * 2 - 4);
        const end = part(img, 4, d * 2, Math.min(w, d) * 2 - 8, h * 2 - 4);
        mats = [end, end, lid, lid, side, side];
      } else {
        const face = part(propArt({ ...p, h: 2 }, n, 2).img, 2, 2, w * 2 - 4, 2 * CELL * 2 - 6);
        const plain = new THREE.MeshLambertMaterial({ color: p.kind === 'video' ? '#1d1722' : p.kind === 'ad' ? '#c9542a' : '#d8c8b0' });
        mats = [plain, plain, plain, plain, face, face];
      }
      const b = new THREE.Mesh(new THREE.BoxGeometry(p.w - 0.04, high * U, p.h - 0.04), mats);
      b.position.set(p.c + p.w / 2, (high * U) / 2, p.r + p.h / 2);
      this.scene.add(b);
    });
    this.gates = GATES.map((q) => {
      if (!q) return null;
      const [c, g] = canvas(q.w * 80, GATE_UP * 2);
      const t = tex(c);
      const face = new THREE.MeshLambertMaterial({ map: t });
      const plain = new THREE.MeshLambertMaterial({ color: '#cfd8e8' });
      const box = new THREE.Mesh(new THREE.BoxGeometry(q.w, GATE_UP * U, q.h * 0.5), [plain, plain, plain, plain, face, face]);
      this.scene.add(box);
      return { box, c: g, t, at: -1 };
    });
  }

  size(w: number, h: number): void {
    this.dpr = Math.min(2, devicePixelRatio || 1);
    this.w = w;
    this.h = h;
    this.gl.setPixelRatio(this.dpr);
    this.gl.setSize(w, h, false);
    this.top.width = Math.round(w * this.dpr);
    this.top.height = Math.round(h * this.dpr);
    this.camera.aspect = this.handCam.aspect = w / h;
    this.camera.fov = w < h ? 74 : 60;
    this.camera.updateProjectionMatrix();
    this.handCam.updateProjectionMatrix();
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
    return v === LOW ? TOPS[i] : v === GATE ? GATE_UP : sim.props[i] ? TALL_UP : WALL_UP;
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
    const s = this.shake;
    this.camera.position.set((cx + (Math.random() - 0.5) * s) * U, (cz + (Math.random() - 0.5) * s) * U, cy * U);
    this.v.set(this.camera.position.x + fx * Math.cos(this.pitch), this.camera.position.y - Math.sin(this.pitch), this.camera.position.z + fy * Math.cos(this.pitch));
    this.camera.lookAt(this.v);
    this.camera.updateMatrixWorld();
  }
  /** A place in the round, on the screen: x, y, and how many screen pixels one map pixel takes there. Null behind the camera. */
  spotOf(x: number, y: number, up: number): [number, number, number] | null {
    this.v.set(x * U, up * U, y * U).applyMatrix4(this.camera.matrixWorldInverse);
    const depth = -this.v.z;
    if (depth < 0.4) return null;
    this.v.applyMatrix4(this.camera.projectionMatrix);
    return [((this.v.x + 1) / 2) * this.w, ((1 - this.v.y) / 2) * this.h, (this.h / 2 / Math.tan((this.camera.fov * Math.PI) / 360) / depth) * U];
  }
  /** Which way to shoot to hit what is in the middle of the screen. */
  aim(sim: Sim, me: Person): number {
    const p = this.camera.position;
    const [x, y, h] = [p.x * CELL, p.z * CELL, p.y * CELL];
    const cp = Math.cos(this.pitch);
    const [dx, dy, dh] = [Math.cos(this.yaw) * cp, Math.sin(this.yaw) * cp, -Math.sin(this.pitch)];
    const past = this.eyes ? 0 : this.back * 0.9;
    let best = 700;
    for (const z of sim.zombies()) {
      const [ax, ay, ah] = [z.x - x, z.y - y, z.up + 28 - h];
      const t = ax * dx + ay * dy + ah * dh;
      if (t < past || t > best) continue;
      if (Math.hypot(ax - dx * t, ay - dy * t) < 20 && Math.abs(ah - dh * t) < 36) best = t;
    }
    for (let t = past; t < best; t += 12) if (this.solidUp(sim, x + dx * t, y + dy * t) > h + dh * t) best = t;
    const [tx, ty] = [x + dx * best - me.x, y + dy * best - me.y];
    // At one's own feet there is no direction.
    return Math.hypot(tx, ty) < 70 ? this.yaw : Math.atan2(ty, tx);
  }

  // ---- a frame ------------------------------------------------------------------------
  private cube(color: string, x: number, y: number, up: number, w: number, h = w, d = w, turn = 0): void {
    if (this.nCubes >= 900) return;
    this.q.setFromAxisAngle(this.v.set(0, 1, 0), -turn);
    this.cubes.setMatrixAt(this.nCubes, this.m.compose(this.v.set(x * U, up * U, y * U), this.q, this.s.set(w * U, h * U, d * U)));
    this.cubes.setColorAt(this.nCubes++, this.c.set(color));
  }
  private shade(x: number, y: number, up: number, r: number): void {
    if (this.nShades >= 200) return;
    this.q.identity();
    this.shades.setMatrixAt(this.nShades++, this.m.compose(this.v.set(x * U, up * U + 0.02, y * U), this.q, this.s.set(r * 2.6 * U, 1, r * 2.6 * U)));
  }
  /** A gun in the round. */
  private arm(kind: GunKind, x: number, y: number, up: number, a: number, k = 1.35, roll = 0): void {
    const o = this.arms.next();
    o.geometry = this.solids[kind];
    o.position.set(x * U, up * U, y * U);
    o.rotation.set(0, -a, roll, 'YXZ');
    o.scale.setScalar(k * U);
  }
  private line(x: number, y: number, h: number, x2: number, y2: number, h2: number, color: string, thick: number, alpha: number): void {
    const o = this.lines.next();
    o.position.set(((x + x2) / 2) * U, ((h + h2) / 2) * U, ((y + y2) / 2) * U);
    o.lookAt(x2 * U, h2 * U, y2 * U);
    o.scale.set(thick * U, thick * U, Math.hypot(x2 - x, y2 - y, h2 - h) * U);
    o.material.color.set(color);
    o.material.opacity = alpha;
  }
  /** One picture of the sheet as a standing card. */
  private card(ill: boolean, row: number, a: number, step: number, x: number, y: number, up: number, k: number, alpha = 1, lie = 0): void {
    const o = this.people.next();
    const map = this.skins[+ill];
    if (o.material.map !== map) { o.material.map = map; o.material.needsUpdate = true; }
    o.material.opacity = alpha;
    o.material.depthWrite = alpha > 0.4;
    const off = a - this.look(x, y);
    const [ahead, right] = [Math.cos(off), Math.sin(off)];
    const col = Math.abs(right) > Math.abs(ahead) * 1.1 ? 1 : ahead > 0 ? 2 : 0;
    const uv = o.geometry.attributes.uv as THREE.BufferAttribute;
    let [l, r] = [(col * 4 + step) / 12, (col * 4 + step + 1) / 12];
    if (col === 1 && right < 0) [l, r] = [r, l];
    const [t, b] = [1 - row / CAST.length, 1 - (row + 1) / CAST.length];
    uv.setXY(0, l, t); uv.setXY(1, r, t); uv.setXY(2, l, b); uv.setXY(3, r, b);
    uv.needsUpdate = true;
    const [w, h] = [SHEET.w * k, SHEET.h * k];
    // The feet are a little above the lower edge of the picture.
    const foot = (SHEET.h - SHEET.ay) * k;
    o.position.set(x * U, (up + (lie ? 14 : h / 2 - foot)) * U, y * U);
    o.rotation.set(0, this.turned(x, y), lie, 'YXZ');
    o.scale.set(w * U, h * U, 1);
  }
  /** The direction in which the camera sees this place, and how a card there has to turn. */
  private look(x: number, y: number): number {
    const p = this.camera.position;
    return Math.atan2(y - p.z * CELL, x - p.x * CELL);
  }
  /** Closer to the camera than the player is. */
  private between(x: number, y: number): boolean {
    const p = this.camera.position;
    const [dx, dy] = [x - p.x * CELL, y - p.z * CELL];
    const ahead = dx * Math.cos(this.yaw) + dy * Math.sin(this.yaw);
    if (this.eyes || this.back < 60) return Math.hypot(dx, dy) < 52;
    return ahead < this.back * Math.cos(this.pitch) - 14;
  }
  private turned(x: number, y: number): number { return -this.look(x, y) - Math.PI / 2; }

  draw(sim: Sim, dt: number, mix: number): void {
    const { art, scene } = this;
    const { s } = sim;
    const me = s.people[art.me];
    art.age(sim, dt);
    const at = (b: { x: number; y: number; ox: number; oy: number }): [number, number] => [b.ox + (b.x - b.ox) * mix, b.oy + (b.y - b.oy) * mix];
    const [mx, my] = me.pit ? [me.bx, me.by] : at(me);
    art.cam.x = mx;
    art.cam.y = my;
    this.shake = art.shake * (this.eyes ? 0.35 : 0.7);
    art.shake *= Math.exp(-dt * 9);
    this.place(sim, me, mx, my, dt);
    const t = art.t;

    // Light and haze of this part of the page.
    this.tint.lerp(this.c.set(LOOKS[lookAt(my / CELL)].rim), 1 - Math.exp(-dt * 2));
    this.fog.color.copy(this.tint);
    scene.background = this.tint;
    const near = Math.floor(my / CELL / CHUNK);
    this.grounds.forEach((g, n) => {
      const mat = g.material as THREE.MeshBasicMaterial;
      const on = Math.abs(n - near) < 4;
      g.visible = on;
      if (on && !mat.map) { mat.map = tex(groundArt(n, 1)); mat.needsUpdate = true; }
      else if (!on && mat.map) { mat.map.dispose(); mat.map = null; mat.needsUpdate = true; }
    });
    this.floor(sim, dt, mx, my);
    GATES.forEach((q, n) => {
      const g = this.gates[n];
      if (!g || !q) return;
      const h = 1 - art.sunk[n];
      g.box.visible = h > 0.01;
      g.box.position.set(q.c + q.w / 2, (h - 0.5) * GATE_UP * U, q.r + q.h - 0.5);
      const done = Math.floor(gateDone(s, n) * 100);
      if (done !== g.at) { g.at = done; this.gateFace(g.c, q.w * CELL, T.gates[n] || T.shop.shop, done / 100); g.t.needsUpdate = true; }
    });
    this.crash.visible = s.crash < my + 1400;
    this.crash.position.z = s.crash * U;
    if (this.crash.visible) for (let c = 0; c < COLS * 2; c++) if (chance(c, Math.floor(t * 10), 1) < 0.5) this.cube(chance(c, Math.floor(t * 10), 2) < 0.5 ? '#fff' : '#7fc4ff', c * 20 + 10, s.crash - 6, chance(c, Math.floor(t * 10), 3) * 170, 18, 8, 8);
    const come = s.stage === 3 && (s.phase !== 'run' || !!art.click);
    this.cursor.visible = come;
    if (come) {
      let lift = 1000 * (1 - (s.phase === 'hold' ? s.done : 1)) ** 1.6 + 150 + Math.sin(t * 2.4) * 7;
      if (s.phase === 'board' && s.board < 0.35) lift *= s.board / 0.35;
      if (s.phase === 'over' && s.escaped) lift = 0;
      this.cursor.position.set(PAD.x * U, lift * U + 3.4, PAD.y * U);
      this.cursor.rotation.y = this.turned(PAD.x, PAD.y);
      this.shade(PAD.x + 20, PAD.y + 10, 1, 60);
    }

    const { over: g } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.top.width, this.top.height);
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert();

    for (const p of s.people) if (!p.escaped) this.person(sim, p, at(p), p === me, mix);
    for (const z of s.popups) {
      const [x, y] = at(z);
      if (Math.hypot(x - mx, y - my) > 1350) continue;
      const k = z.kind === 2 ? 1.75 : 1.35;
      const f = z.off ? 1 : z.climb ? Math.floor(z.climb * 12) % 2 : z.claw ? 2 : Math.floor(z.walk * (z.kind === 1 ? 9 : 6)) % 2;
      const o = this.popups.next();
      o.material = (!this.eyes && this.back >= 60 && this.between(x, y) ? this.glass : this.bad)[z.kind][f];
      o.position.set(x * U, (z.up + 20 * k - 3 + (f === 1 && !z.ice ? 2 : 0)) * U, y * U);
      o.rotation.set(0, this.turned(x, y), z.slow && !z.ice && !z.daze ? Math.sin(t * 40) * 0.07 : 0, 'YXZ');
      // They look to the right of their picture; on this side of the camera that is the way they walk.
      const [hx, hy] = [x - z.ox || z.face, y - z.oy];
      o.scale.set((Math.sin(Math.atan2(hy, hx) - this.look(x, y)) < 0 ? -40 : 40) * k * U, 40 * k * U, 1);
      this.shade(x, y, sim.level(x, y), POPUPS[z.kind].r + 3);
      if (z.ice) this.ice(x, y, z.up, POPUPS[z.kind].r + 7);
      if (z.daze || z.mark || z.claw) this.on(x, y, z.up + 40 * k, (g) => {
        signs(g, 0, 0, z.daze, z.mark, t);
        if (z.claw && !z.ice) { g.fillStyle = '#ff3d4d'; g.fillRect(-3, -14, 6, 10); g.fillRect(-3, -2, 6, 4); }
      });
    }
    for (const q of s.pals) {
      const [x, y] = at(q);
      const small = q.kind === 'bee';
      this.shade(x, y, 0, small ? 6 : 13);
      if (q.kind === 'mail') { this.on(x, y, 0, (g) => mail(g, q, t)); continue; }
      const alpha = (q.t < 1 && Math.floor(q.t * 14) % 2 ? 0.45 : 1) * (q.kind === 'clone' ? 0.8 : 1);
      this.card(false, CAST.indexOf(small ? 'bee' : q.kind === 'duck' ? 'duck' : 'kangaroo'), q.kind === 'duck' ? this.look(x, y) + Math.PI : q.face < 0 ? Math.PI : 0, q.kind === 'clone' && q.cd > 0.25 ? 3 : Math.floor(t * 8) % 2, x, y, small ? 16 + Math.sin(t * 11 + q.id) * 4 : 0, small ? 0.52 : q.kind === 'duck' ? 0.85 + 0.1 * Math.sin(t * (q.t < 1 ? 40 : 10)) : 1.1, alpha);
    }
    for (const b of s.bolts) {
      const [x, y] = at(b);
      if (b.kind === 'nade') { const o = this.icons.next(); o.material = this.iconMats.nade; o.position.set(x * U, (16 + toss(b.t)) * U, y * U); o.scale.setScalar(0.6); }
      else if (b.kind === 'pin') { this.arm('pinMine', x, y, 13, t, 1.4); if (Math.floor(t * 3) % 2) this.cube('#fff', x, y, 30, 6); }
      else if (b.kind === 'crawler') this.arm('webCrawler', x, y, 11 + Math.abs(Math.sin(t * 18 + b.id)) * 5, Math.atan2(b.dy, b.dx), 1.4);
      else if (b.kind === 'dart') { const o = this.arms.next(); o.geometry = this.solids.dart; o.position.set(x * U, 26 * U, y * U); o.rotation.set(Math.PI / 2, 0, t * 22, 'XYZ'); o.scale.setScalar(1.5 * U); }
      else { this.arm('rocket', x, y, 28, Math.atan2(b.dy, b.dx), 1.1); this.cube('#ffd447', x - b.dx * 20, y - b.dy * 20, 28, 7 + Math.random() * 6); }
      this.shade(x, y, 0, 9);
    }
    for (const b of s.bytes) {
      const [x, y] = at(b);
      if (Math.hypot(x - mx, y - my) > 900 || (b.t < 3 && Math.floor(b.t * 8) % 2)) continue;
      const z = b.n > 10 ? 20 : 14;
      const up = sim.level(x, y);
      this.shade(x, y, up, z * 0.5);
      const o = this.icons.next();
      o.material = this.iconMats[`byte${b.id % 2}`];
      o.position.set(x * U, (up + z * 0.6 + 3 + Math.abs(Math.sin(t * 4 + b.id)) * 5) * U, y * U);
      o.scale.setScalar(z * U);
    }
    for (const k of s.pickups) {
      if (k.back > s.tick || Math.hypot(k.x - mx, k.y - my) > 1200) continue;
      const lift = 24 + Math.sin(t * 3 + k.x) * 3;
      this.shade(k.x, k.y, 0, 16);
      if (isItem(k.kind)) { const o = this.icons.next(); o.material = this.iconMats[k.kind]; o.position.set(k.x * U, lift * U, k.y * U); o.scale.setScalar(0.85); }
      else this.arm(k.kind, k.x, k.y, lift, t * 1.4, 1.6);
      if (Math.hypot(k.x - mx, k.y - my) < 230 && sim.sees(me, k)) this.name(isItem(k.kind) ? T.items[k.kind] : T.guns[k.kind], k.x, k.y, 56, '#ffd447', 14);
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
      const own = this.eyes && Math.hypot(q.x - me.x, from - me.y) < 40;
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
    for (const p of [this.people, this.popups, this.arms, this.lines, this.icons]) p.rest();
    this.cubes.count = this.nCubes;
    this.cubes.instanceMatrix.needsUpdate = true;
    this.cubes.instanceColor!.needsUpdate = true;
    this.shades.count = this.nShades;
    this.shades.instanceMatrix.needsUpdate = true;
    this.nCubes = this.nShades = 0;
    this.gl.clear();
    this.gl.render(scene, this.camera);
    if (this.eyes && me.human && !me.pit && !me.escaped) this.hand(me, dt);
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
    if (Math.hypot(x - art.cam.x, y - art.cam.y) > 1350) return;
    const t = art.t;
    const row = CAST.indexOf(p.hero);
    const sick = !p.human && (!p.turn || Math.floor(p.turn * 12) % 2 === 0);
    if (p.pit) {
      if (!(mine && this.eyes)) this.card(sick, row, this.look(p.bx, p.by) + Math.PI, 0, p.x + (p.bx - p.x) * 0.55, p.y + (p.by - p.y) * 0.55, -44 + Math.sin(p.pit * 9) * 4, 1.15);
      return;
    }
    const k = 1.22 * (p.hero === 'pig' && p.human ? 1 + Math.min(0.2, p.kills * 0.005) : 1);
    const moving = Math.hypot(p.mx, p.my) > 0.1 && !p.down && !p.turn;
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
    if (p.human && p.hero === 'snake') p.trail.slice(1).forEach(([u, v], n) => { const r = 24 - n; this.cube(n % 2 ? '#e88a1c' : '#ffb52e', u, v, sim.level(u, v) + r / 2, r); });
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
    if (p.down || Math.hypot(x - art.cam.x, y - art.cam.y) > (p.human ? 330 : 620) || !sim.sees(sim.s.people[art.me], p)) return;
    this.name(T.names[p.id], x, y, up + 80, p.human ? '#fff' : '#c8ff4a', 12);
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
    spot.m.position.set((x0 + FLOOR.half) * U, 0.012, (y0 + FLOOR.half) * U);
    spot.t.needsUpdate = true;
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
    else if (s.phase === 'run') v = sim.along(sim.goal, me.x, me.y);
    else if (s.phase === 'board' && Math.hypot(PAD.x - me.x, PAD.y - me.y) > PAD.r) v = [PAD.x - me.x, PAD.y - me.y];
    else if (s.stage === 1 && s.phase === 'hold' && Math.hypot(CAPTCHA.x - me.x, CAPTCHA.y - me.y) > CAPTCHA.r) v = [CAPTCHA.x - me.x, CAPTCHA.y - me.y];
    this.arrow.visible = !!v && Math.hypot(v[0], v[1]) > 0;
    if (!v || !this.arrow.visible) return;
    this.art.turnTo(Math.atan2(v[1], v[0]));
    const a = this.art.way;
    const d = (this.eyes ? 92 : 62) + Math.sin(this.art.t * 6) * 4;
    this.arrow.position.set((x + Math.cos(a) * d) * U, me.up * U + 0.06, (y + Math.sin(a) * d) * U);
    this.arrow.rotation.y = -a;
    (this.arrow.material as THREE.MeshBasicMaterial).color.set(me.human ? '#ffd447' : '#c8ff4a');
  }

  /** The gun in one's own hands. */
  private hand(me: Person, dt: number): void {
    const { held, art } = this;
    held.geometry = this.solids[me.gun];
    held.scale.setScalar(0.0122 * Math.min(1, 30 / art.guns[me.gun].img.width));
    this.bob += Math.hypot(me.mx, me.my) * dt * 9;
    const kick = art.flash.has(me.id) && me.gun !== 'shield' ? 1 : 0;
    const swing = (art.swings.get(me.id) || 0) / 0.22;
    // The hammer goes in the left hand, where one can read it.
    const side = me.gun === 'hammer' ? -1 : 1;
    held.position.set(side * (0.17 - swing * 0.12) + Math.sin(this.bob) * 0.006, -0.15 - Math.abs(Math.cos(this.bob)) * 0.008 - (me.reload ? 0.09 : 0) + swing * 0.08, -0.42 + kick * 0.035);
    held.rotation.set((me.reload ? -0.5 : 0) + kick * 0.05 - swing * 1.1, Math.PI / 2 + side * 0.09, 0, 'XYZ');
    this.gl.clearDepth();
    this.gl.render(this.hands, this.handCam);
  }

  /** The cross in the middle, what comes from outside the picture, and the look of having turned. */
  private sights(sim: Sim, me: Person): void {
    const { over: g, art } = this;
    const [x, y] = [this.w / 2, this.h / 2];
    if (!me.human) { g.fillStyle = '#7fb83222'; g.fillRect(0, 0, this.w, this.h); }
    if (me.human && !me.escaped) for (const z of sim.zombies()) {
      const d = Math.hypot(z.x - me.x, z.y - me.y);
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
