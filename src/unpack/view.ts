// The picture, for both ways to look at it: through the eyes of the player, or from above at an
// angle. Both show the same scene, so that switching compares the view and nothing else.
import * as THREE from 'three';
import { clear, coverAt, COVER, H, MapId, SITES, W, WALL_H, cast, isWall, map, mapId } from './map';
import { BODY, GUNS, RULES, SMOKE, isToss } from './data';
import type { Event, Person, Sim } from './sim';
import { FRAME, Panel, TEAM_COLOR, canvas, coverSide, figure, floor, furOf, letter, paintMat, panel, solid, teamMark, teamRing, texture, zipFace } from './paint';

export type Look = 'eyes' | 'above';
/** Cells for one pixel of a figure. */
const DOT = 0.0305;
/** From above, walls are drawn lower, so that they hide less, and figures are stretched against the slant. */
const LOW = 0.56, TALL = 1.5;
const SLANT = new THREE.Vector3(0, 30, 21).normalize();
/** Cubes of one cloud, and how many clouds can be drawn. */
const PUFFS = 90, CLOUDS = 14;

interface Body { root: THREE.Group; skin: THREE.Mesh; arm: THREE.Mesh; mark: THREE.Sprite; shade: THREE.Mesh; gun: string; frame: number; hit: number; fall: number; walk: number; x: number; y: number; z: number }

export class View {
  readonly gl: THREE.WebGLRenderer;
  look: Look = 'eyes';
  private scene = new THREE.Scene();
  /** All that belongs to the map. */
  private place = new THREE.Group();
  private built: MapId | null = null;
  private walls = new THREE.Group();
  private mass = new THREE.MeshLambertMaterial();
  private eyes = new THREE.PerspectiveCamera(70, 1, 0.05, 90);
  private above = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 140);
  private bodies: Body[] = [];
  private figures = new Map<string, THREE.CanvasTexture>();
  private furs = new Map<number, string>();
  private hands = new THREE.Scene();
  private handCam = new THREE.PerspectiveCamera(54, 1, 0.01, 10);
  private held = new THREE.Group();
  private heldGun = new THREE.Mesh(undefined, paintMat);
  private paws = [0, 1].map(() => new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.3), new THREE.MeshLambertMaterial()));
  private flash = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
  private raise = 0;
  private bob = 0;
  private jolt = 0;
  private swing = 0;
  private handGun = '';
  private lines: { m: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>; t: number; life: number }[] = [];
  private bits: { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; size: number }[] = [];
  private bitMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), 400);
  private bitAt = 0;
  private things = new Map<number, THREE.Mesh>();
  /** Clouds are made of grey cubes, like a picture that has been made unreadable. */
  private puffs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ transparent: true }), PUFFS * CLOUDS);
  private white = { t: 0, m: new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false })) };
  /** Night mode: smoke is thin. */
  night = false;
  private zip: THREE.Mesh<THREE.BoxGeometry, THREE.MeshLambertMaterial>;
  private zipStep = -1;
  private fog: { c: CanvasRenderingContext2D; t: THREE.CanvasTexture; m: THREE.Mesh };
  /** From above: a ring around the player, and a thin line along which the next shot goes. */
  private ring = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.52, 40), new THREE.MeshBasicMaterial({ color: '#ffd21f', transparent: true, opacity: 0.9, depthWrite: false }));
  private way = new THREE.Mesh(new THREE.BoxGeometry(1, 0.01, 1), new THREE.MeshBasicMaterial({ color: '#e0413a', transparent: true, opacity: 0.4, depthWrite: false }));
  private seen = new Set<number>();
  private shakeT = 0;
  private lead = { x: 0, z: 0 };
  private sheet!: CanvasImageSource;
  private v = new THREE.Vector3();
  private mat4 = new THREE.Matrix4();
  private sun = new THREE.DirectionalLight('#fff3da', 1.9);

  constructor(private stage: HTMLCanvasElement) {
    this.gl = new THREE.WebGLRenderer({ canvas: stage, antialias: true, powerPreference: 'high-performance' });
    this.gl.autoClear = false;
    this.gl.info.autoReset = false;
    // Nothing that casts a shadow ever moves, so shadows are worked out once. People have a round one.
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.autoUpdate = false;
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#c9cfdd', 2.1), this.sun, this.sun.target, this.place);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.fog = this.build();

    this.zip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.36, 0.22), new THREE.MeshLambertMaterial());
    this.zip.visible = false;
    this.scene.add(this.zip);
    this.bitMesh.frustumCulled = false;
    for (let i = 0; i < 400; i++) { this.bitMesh.setMatrixAt(i, this.mat4.makeScale(0, 0, 0)); this.bitMesh.setColorAt(i, new THREE.Color('#fff')); }
    this.scene.add(this.bitMesh);
    this.puffs.count = 0;
    this.puffs.frustumCulled = false;
    const grey = new THREE.Color();
    for (let i = 0; i < PUFFS * CLOUDS; i++) this.puffs.setColorAt(i, grey.set(['#97a3bf', '#c9d2e6', '#7d88a3', '#eef2ff', '#b3bdd2'][(i * 7 + (i >> 3)) % 5]));
    this.white.m.visible = false;
    this.scene.add(this.puffs, this.white.m);
    for (let i = 0; i < 90; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
      m.visible = false;
      m.frustumCulled = false;
      this.scene.add(m);
      this.lines.push({ m, t: 0, life: 1 });
    }
    this.ring.rotation.x = -Math.PI / 2;
    this.scene.add(this.ring, this.way);

    this.hands.add(new THREE.HemisphereLight('#fff', '#aab', 2.6), this.held);
    const lamp = new THREE.DirectionalLight('#fff', 1.6);
    lamp.position.set(2, 4, 3);
    this.hands.add(lamp);
    this.heldGun.scale.setScalar(0.0165);
    this.heldGun.rotation.y = Math.PI / 2 + 0.09;
    this.paws[0].position.set(0.03, -0.14, 0.2);
    this.paws[0].rotation.set(-0.5, 0.15, 0);
    this.paws[1].position.set(-0.07, -0.11, -0.04);
    this.paws[1].rotation.set(-0.5, -0.6, 0);
    this.flash.position.set(0, 0.03, -0.28);
    this.held.add(this.heldGun, ...this.paws, this.flash);
    this.setLook('eyes');
  }

  /** Makes the ground, the walls and the covers of the loaded map, in place of what was there. */
  private build(): View['fog'] {
    this.built = mapId;
    this.place.traverse((o) => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Sprite)) return;
      if (o instanceof THREE.Mesh) o.geometry.dispose();
      if (o instanceof THREE.InstancedMesh) o.dispose();
      for (const m of [o.material].flat() as THREE.MeshLambertMaterial[]) if (m !== this.mass) { m.map?.dispose(); m.dispose(); }
    });
    this.place.clear();
    this.walls = new THREE.Group();
    this.place.add(this.walls);
    // The light comes from the same side everywhere and reaches over the whole map.
    const reach = Math.hypot(W, H) / 2 + 3;
    this.sun.position.set(W / 2 - 8, 30, H / 2 + 24);
    this.sun.target.position.set(W / 2, 0, H / 2);
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 100 });
    this.sun.shadow.camera.updateProjectionMatrix();
    // What the player cannot see from above lies in the dark.
    const c = canvas(W * 10, H * 10, () => {}), t = texture(c);
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
    dark.rotation.x = -Math.PI / 2;
    dark.position.set(W / 2, 0.02, H / 2);
    this.place.add(dark);

    let seed = 7;
    const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ map: texture(floor()) }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(W / 2, 0, H / 2);
    ground.receiveShadow = true;
    this.place.add(ground);

    // Solid parts as one box for each run of cells, and pictures in front of the sides that can be seen.
    const runs: [number, number, number][] = [];
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (isWall(x, z)) { let n = 1; while (x + n < W && isWall(x + n, z)) n++; runs.push([x, z, n]); x += n; }
    const mass = new THREE.InstancedMesh(new THREE.BoxGeometry(1, WALL_H, 1), this.mass, runs.length);
    runs.forEach(([x, z, n], i) => mass.setMatrixAt(i, this.mat4.makeScale(n, 1, 1).setPosition(x + n / 2, WALL_H / 2 - 0.01, z + 0.5)));
    mass.castShadow = mass.receiveShadow = true;
    this.walls.add(mass);
    const KINDS: Panel[] = ['picture', 'text', 'sale', 'talk', 'picture', 'talk', 'text'], LENS = [3, 4, 2, 3];
    let n = 0;
    const row = (x: number, z: number, len: number, turn: number): void => {
      for (let o = 0; o < len;) {
        const l = Math.min(len - o, LENS[n % 4]);
        const p = new THREE.Mesh(new THREE.PlaneGeometry(l, WALL_H), new THREE.MeshLambertMaterial({ map: texture(panel(l, WALL_H, l < 2 ? 'text' : KINDS[n % 7], rnd)) }));
        n++;
        p.rotation.y = (turn * Math.PI) / 2;
        const e = 0.012, mid = o + l / 2;
        p.position.set(turn % 2 ? x + (turn === 1 ? e : -e) : x + mid, WALL_H / 2, turn % 2 ? z + mid : z + (turn ? -e : e));
        p.receiveShadow = true;
        this.walls.add(p);
        o += l;
      }
    };
    const edge = (long: number, wide: number, side: (a: number, b: number) => boolean, put: (a: number, b: number, len: number) => void): void => {
      for (let b = 0; b < wide; b++) for (let a = 0; a < long; a++) { let len = 0; while (a + len < long && side(a + len, b)) len++; if (len) { put(a, b, len); a += len; } }
    };
    edge(W, H, (x, z) => isWall(x, z) && !isWall(x, z + 1), (x, z, l) => row(x, z + 1, l, 0));
    edge(W, H, (x, z) => isWall(x, z) && !isWall(x, z - 1), (x, z, l) => row(x, z, l, 2));
    edge(H, W, (z, x) => isWall(x, z) && !isWall(x + 1, z), (z, x, l) => row(x + 1, z, l, 1));
    edge(H, W, (z, x) => isWall(x, z) && !isWall(x - 1, z), (z, x, l) => row(x, z, l, 3));

    const sides = new Map<string, THREE.MeshLambertMaterial>();
    for (const c of COVER) {
      const side = (len: number): THREE.MeshLambertMaterial => {
        const k = c.kind + len;
        if (!sides.has(k)) sides.set(k, new THREE.MeshLambertMaterial({ map: texture(coverSide(len, c.h, c.kind)) }));
        return sides.get(k)!;
      };
      const top = new THREE.MeshLambertMaterial({ color: { parcel: '#e3ad72', button: '#a585f5', banner: map.theme.foot[1] }[c.kind] });
      const b = new THREE.Mesh(new THREE.BoxGeometry(c.w, c.h, c.d), [side(c.d), side(c.d), top, top, side(c.w), side(c.w)]);
      b.position.set(c.x + c.w / 2, c.h / 2, c.z + c.d / 2);
      b.castShadow = b.receiveShadow = true;
      // From above the high ones are drawn as low as the walls.
      (c.h > 1.5 ? this.walls : this.place).add(b);
    }
    for (const [name, r] of Object.entries(SITES)) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(letter(name, '#c98500')), transparent: true, opacity: 0.85 }));
      s.position.set(r.x + r.w / 2, 2.35, r.z + r.d / 2);
      s.scale.setScalar(0.55);
      this.place.add(s);
    }
    return { c: c.getContext('2d')!, t, m: dark };
  }

  /** Has to be called once before the first person is drawn. */
  dress(sheet: CanvasImageSource): void { this.sheet = sheet; }

  /** New people, for a new match. */
  cast(sim: Sim): void {
    if (this.built !== mapId) this.fog = this.build();
    for (const b of this.bodies) { this.scene.remove(b.root); b.skin.geometry.dispose(); }
    const marks = ([0, 1] as const).map((t) => texture(teamMark(t)));
    const spots = ([0, 1] as const).map((t) => new THREE.MeshBasicMaterial({ map: texture(teamRing(t)), transparent: true, depthWrite: false }));
    this.bodies = sim.s.people.map((p) => {
      const root = new THREE.Group();
      const skin = new THREE.Mesh(new THREE.PlaneGeometry(FRAME.w * DOT, FRAME.h * DOT).translate(0, (FRAME.foot - FRAME.h / 2) * DOT, 0), new THREE.MeshLambertMaterial({ alphaTest: 0.5, transparent: true, side: THREE.DoubleSide }));
      const arm = new THREE.Mesh(undefined, paintMat);
      arm.scale.setScalar(0.026);
      arm.rotation.order = 'YXZ';
      const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: marks[p.team], depthTest: false, transparent: true }));
      const shade = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), spots[p.team]);
      shade.rotation.x = -Math.PI / 2;
      root.add(skin, arm, mark, shade);
      this.scene.add(root);
      return { root, skin, arm, mark, shade, gun: '', frame: -1, hit: 0, fall: 0, walk: 0, x: p.x, y: p.y, z: p.z };
    });
    this.handGun = '';
    sim.s.people.forEach((p, i) => {
      const t = this.skinOf(p);
      (this.bodies[i].skin.material as THREE.MeshLambertMaterial).map = t;
      this.gl.initTexture(t);
    });
  }

  setLook(look: Look): void {
    this.look = look;
    this.walls.scale.y = look === 'above' ? LOW : 1;
    this.scene.fog = look === 'eyes' ? new THREE.Fog(map.theme.haze, 24, 75) : null;
    this.fog.m.visible = look === 'above';
    // From above one looks at the tops of the walls most of all, so they are quiet and dark.
    this.mass.color.set(look === 'above' ? map.theme.top : map.theme.mass);
    this.scene.background = new THREE.Color(look === 'above' ? '#465069' : map.theme.sky);
    this.gl.shadowMap.needsUpdate = true;
    this.lead = { x: 0, z: 0 };
  }
  resize(w: number, h: number, ratio: number): void {
    this.gl.setPixelRatio(ratio);
    this.gl.setSize(w, h, false);
    this.eyes.aspect = this.handCam.aspect = w / h;
    this.handCam.updateProjectionMatrix();
    // Whatever the window's shape, about the same area is shown.
    const k = Math.min(7.6, 13.4 * (h / w));
    Object.assign(this.above, { left: (-k * w) / h, right: (k * w) / h, top: k, bottom: -k });
    this.above.updateProjectionMatrix();
  }

  /** Where on the map the mouse points, seen from above, at the height of a chest. */
  point(nx: number, ny: number): [number, number] {
    this.v.set(nx, ny, -1).unproject(this.above);
    const t = (this.v.y - 0.75) / SLANT.y;
    return [this.v.x - SLANT.x * t, this.v.z - SLANT.z * t];
  }

  private frameOf(b: Body, p: Person, yaw: number, dt: number): void {
    const speed = Math.hypot(p.vx, p.vz);
    b.walk = speed > 0.4 && p.ground ? b.walk + dt * speed * 2.6 : 0;
    b.hit = Math.max(0, b.hit - dt);
    // Which side of the figure faces the camera, which looks along `yaw`.
    const off = p.yaw - yaw, ahead = Math.cos(off), right = Math.sin(off);
    const col = Math.abs(right) > Math.abs(ahead) * 1.1 ? 1 : ahead > 0 ? 2 : 0;
    const step = b.hit > 0.06 ? 3 : speed > 0.4 ? [1, 0, 2, 0][Math.floor(b.walk) % 4] : 0;
    const flip = col === 1 && right < 0, f = (col * 4 + step) * 2 + +flip;
    if (f === b.frame) return;
    b.frame = f;
    const uv = b.skin.geometry.attributes.uv as THREE.BufferAttribute, a = (col * 4 + step) / 12, z = a + 1 / 12;
    const [l, r] = flip ? [z, a] : [a, z];
    uv.setXY(0, l, 1); uv.setXY(1, r, 1); uv.setXY(2, l, 0); uv.setXY(3, r, 0);
    uv.needsUpdate = true;
  }

  private skinOf(p: Person): THREE.CanvasTexture {
    const k = `${p.hero}/${p.team}`;
    let t = this.figures.get(k);
    if (!t) {
      const c = figure(this.sheet, p.hero, TEAM_COLOR[p.team]);
      if (!this.furs.has(p.hero)) this.furs.set(p.hero, furOf(c));
      this.figures.set(k, (t = texture(c, true)));
    }
    return t;
  }

  /** What just happened, for the eye. */
  tell(events: Event[], sim: Sim, me: number): void {
    for (const e of events) {
      if (e.t === 'shot') {
        const p = sim.s.people[e.id];
        this.bodies[e.id].hit = 0.14;
        if (e.id === me) { this.jolt = GUNS[e.gun].kick >= 0.03 ? 1 : 0.45; if (e.gun === 'hammer') this.swing = 1; }
        const mine = e.id === me && this.look === 'eyes';
        const sx = Math.sin(p.yaw), sz = -Math.cos(p.yaw);
        // The line begins at the muzzle: for the player's own eyes at the lower right.
        const x = e.x + sx * 0.6 + (mine ? -sz * 0.16 : 0), z = e.z + sz * 0.6 + (mine ? sx * 0.16 : 0), y = mine ? e.y - 0.14 : p.y + (this.look === 'above' ? 0.75 : 0.6);
        for (const [ex, ey, ez, hit] of e.ends) {
          const g = GUNS[e.gun], thick = g.charge ? 0.09 : sim.quiet(p) ? 0.012 : g.noise === 'snipe' ? 0.035 : 0.022;
          this.line(x, y, z, ex, ey, ez, g.color, this.look === 'above' ? thick * 1.8 : thick, g.charge ? 0.35 : g.noise === 'snipe' ? 0.16 : 0.09);
          if (!hit) this.burst(ex, ey, ez, 4, '#8b93a5', 1.4, 0.05);
        }
      } else if (e.t === 'hit') {
        const o = sim.s.people[e.id];
        if (e.id !== me || this.look === 'above') this.burst(o.x, o.y + (e.head ? 1.05 : 0.6), o.z, e.head ? 12 : 6, e.head ? '#ffe14d' : '#ff5a4d', 2.4, 0.06);
      } else if (e.t === 'boom') {
        this.burst(e.x, e.y + 0.3, e.z, e.big ? 160 : 46, e.big ? '#ffcf4d' : '#ff5a4d', e.big ? 9 : 5, e.big ? 0.2 : 0.1);
        if (!e.big) this.ball(e.x, e.y + 0.3, e.z, '#ffb13d');
        const me_ = sim.s.people[me];
        this.shakeT = Math.max(this.shakeT, (e.big ? 0.9 : 0.35) * Math.max(0, 1 - Math.hypot(me_.x - e.x, me_.z - e.z) / (e.big ? 40 : 10)));
      } else if (e.t === 'white') this.ball(e.x, e.y + 0.2, e.z, '#ffffff');
      else if (e.t === 'take' && e.id === me) this.raise = 1;
      else if (e.t === 'round') { this.bits.length = 0; for (const [i, b] of this.bodies.entries()) { const p = sim.s.people[i]; b.fall = 0; b.x = p.x; b.y = p.y; b.z = p.z; } }
    }
  }
  /** A ball of light that grows and is gone. */
  private ball(x: number, y: number, z: number, color: string): void { this.white.t = 0.3; this.white.m.position.set(x, y, z); (this.white.m.material as THREE.MeshBasicMaterial).color.set(color); }
  private line(x: number, y: number, z: number, x2: number, y2: number, z2: number, color: string, thick: number, life: number): void {
    const l = this.lines.reduce((a, b) => (b.t < a.t ? b : a));
    const d = Math.hypot(x2 - x, y2 - y, z2 - z);
    l.m.position.set((x + x2) / 2, (y + y2) / 2, (z + z2) / 2);
    l.m.lookAt(x2, y2, z2);
    l.m.scale.set(thick, thick, d);
    l.m.material.color.set(color);
    l.m.visible = true;
    l.t = l.life = life;
  }
  private burst(x: number, y: number, z: number, n: number, color: string, speed: number, size: number): void {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7, u = Math.random(), v = speed * (0.4 + Math.random() * 0.6), k = this.bitAt;
      this.bitAt = (k + 1) % 400;
      this.bits[k] = { x, y, z, vx: Math.cos(a) * v * (1 - u * 0.5), vy: u * v, vz: Math.sin(a) * v * (1 - u * 0.5), t: 0.35 + Math.random() * 0.45, size };
      this.bitMesh.setColorAt(k, c);
    }
    this.bitMesh.instanceColor!.needsUpdate = true;
  }

  /** Whether the player, looking from above, sees that person. */
  visible(id: number): boolean { return this.look === 'eyes' || this.seen.has(id); }

  /**
   * Draws one picture. `me` is whose eyes are used, `yaw` and `pitch` where they look right now,
   * `part` how far the time is between the last step of the rules and the next.
   */
  draw(sim: Sim, me: number, yaw: number, pitch: number, part: number, dt: number, aim: [number, number] | null): void {
    const { s } = sim, who = s.people[me], eyes = this.look === 'eyes';
    const lag = (part - 1) / 60;
    this.bodies.forEach((b, i) => {
      const p = s.people[i];
      // The rules move in steps of a sixtieth; in between, along with the speed.
      b.x = p.x + p.vx * lag; b.z = p.z + p.vz * lag; b.y += (p.y - b.y) * Math.min(1, dt * 30);
    });
    const mine = this.bodies[me];

    if (eyes) {
      const shake = this.shakeT > 0 ? this.shakeT * 0.05 : 0;
      this.eyes.position.set(mine.x, mine.y + (who.hp > 0 ? sim.eye(who) - who.y : 0.35), mine.z);
      this.eyes.rotation.set(pitch + who.kick + (Math.random() - 0.5) * shake, -yaw + (Math.random() - 0.5) * shake, 0, 'YXZ');
      const fov = who.zoom ? GUNS[who.hand].zoom! : 70;
      this.eyes.fov += (fov - this.eyes.fov) * Math.min(1, dt * 18);
      this.eyes.updateProjectionMatrix();
    } else {
      // The camera moves ahead to where the mouse points, further through the scope.
      const far = who.zoom && GUNS[who.hand].blind, reach = far ? 0.62 : who.zoom ? 0.48 : 0.36, most = far ? 9 : who.zoom ? 7 : 5;
      let lx = aim ? (aim[0] - mine.x) * reach : 0, lz = aim ? (aim[1] - mine.z) * reach : 0;
      const l = Math.hypot(lx, lz);
      if (l > most) { lx *= most / l; lz *= most / l; }
      this.lead.x += (lx - this.lead.x) * Math.min(1, dt * 5);
      this.lead.z += (lz - this.lead.z) * Math.min(1, dt * 5);
      const x = mine.x + this.lead.x + (Math.random() - 0.5) * this.shakeT * 0.5, z = mine.z + this.lead.z;
      this.above.position.set(x + SLANT.x * 60, SLANT.y * 60, z + SLANT.z * 60);
      this.above.lookAt(x, 0, z);
    }
    this.above.updateMatrixWorld();
    this.shakeT = Math.max(0, this.shakeT - dt);
    this.ring.visible = this.way.visible = !eyes && who.hp > 0;
    if (!eyes) {
      this.shroud(sim, who, mine);
      this.ring.position.set(mine.x, 0.04, mine.z);
      const dx = Math.sin(yaw), dz = -Math.cos(yaw), far = Math.min(16, cast(mine.x, 0.75, mine.z, dx, 0, dz, 16)), from = Math.min(0.8, far);
      this.way.position.set(mine.x + (dx * (far + from)) / 2, 0.75, mine.z + (dz * (far + from)) / 2);
      this.way.rotation.y = -yaw;
      this.way.scale.set(0.035, 1, Math.max(0.01, far - from));
    }

    const camYaw = eyes ? yaw : 0;
    this.bodies.forEach((b, i) => {
      const p = s.people[i], friend = p.team === who.team;
      const own = i === me && eyes;
      b.root.visible = !own && (p.hp > 0 || b.fall < 1) && (eyes || friend || this.seen.has(i));
      if (!b.root.visible) return;
      this.frameOf(b, p, eyes ? Math.atan2(b.x - mine.x, -(b.z - mine.z)) : 0, dt);
      b.root.position.set(b.x, b.y, b.z);
      // Team-mates right in front would fill the picture, so one looks through them.
      const skin = b.skin.material as THREE.MeshLambertMaterial, close = eyes && friend ? Math.hypot(b.x - mine.x, b.z - mine.z) : 9;
      skin.opacity = Math.max(0.22, Math.min(1, (close - 0.8) / 1.8));
      skin.alphaTest = skin.opacity / 2;
      skin.depthWrite = skin.opacity === 1;
      b.fall = p.hp > 0 ? 0 : Math.min(1, b.fall + dt * 0.9);
      // The fallen tip over and sink away.
      const down = Math.min(1, b.fall * 4);
      b.skin.rotation.set(0, -camYaw, (down * Math.PI) / 2, 'YXZ');
      b.skin.position.y = down * 0.35 - Math.max(0, b.fall - 0.6) * 2;
      const squat = p.duck ? 0.72 : 1, tall = eyes ? 1 : TALL;
      b.skin.scale.set(1, squat * tall, 1);
      b.arm.visible = p.hp > 0;
      // The mark of an enemy shows no more than the head does, or it would betray who hides.
      b.mark.visible = i !== me && p.hp > 0 && (friend || !eyes || (clear(mine.x, sim.eye(who), mine.z, b.x, b.y + 1.05 * squat, b.z) && (this.night || !sim.smoked(mine.x, mine.z, b.x, b.z))));
      b.mark.position.y = (1.5 * tall) * squat;
      b.mark.scale.setScalar(eyes ? 0.2 * Math.max(1, Math.hypot(b.x - mine.x, b.z - mine.z) / 7) : 0.34);
      b.shade.visible = p.hp > 0;
      b.shade.position.y = 0.03;
      if (b.gun !== p.hand) { b.gun = p.hand; b.arm.geometry = solid(p.hand); }
      const f = 0.36 - (b.hit > 0 ? 0.08 : 0), h = 0.52 * squat * tall;
      b.arm.position.set(Math.sin(p.yaw) * f + Math.cos(p.yaw) * 0.1, h, -Math.cos(p.yaw) * f + Math.sin(p.yaw) * 0.1);
      b.arm.rotation.set(0, Math.PI / 2 - p.yaw, p.reload > 0 ? -0.7 : p.hand === 'hammer' ? (b.hit > 0 ? -0.5 : 0.9) : p.pitch);
      if (isToss(p.hand)) b.arm.rotation.set(0, Math.PI / 2 - p.yaw, 0);
      // From above, one that points away would be hidden by its owner.
      if (!eyes) b.arm.position.z += 0.3;
    });

    this.loose(sim);
    this.smoke(sim, dt);
    for (const l of this.lines) if (l.m.visible) { l.t -= dt; l.m.visible = l.t > 0; l.m.material.opacity = Math.max(0, l.t / l.life) * 0.9; }
    this.bits.forEach((q, i) => {
      if (q.t <= 0) return;
      q.t -= dt;
      q.vy -= 9 * dt;
      q.x += q.vx * dt; q.y = Math.max(0.03, q.y + q.vy * dt); q.z += q.vz * dt;
      const k = q.t > 0 ? q.size * Math.min(1, q.t * 4) : 0;
      this.bitMesh.setMatrixAt(i, this.mat4.makeScale(k, k, k).setPosition(q.x, q.y, q.z));
      this.bitMesh.instanceMatrix.needsUpdate = true;
    });

    this.gl.info.reset();
    this.gl.clear();
    this.gl.render(this.scene, eyes ? this.eyes : this.above);
    if (eyes && who.hp > 0 && !(who.zoom && GUNS[who.hand].blind && this.eyes.fov < 40)) { this.hold(who, dt); this.gl.clearDepth(); this.gl.render(this.hands, this.handCam); }
  }

  /** The bomb, pins and dropped weapons. */
  private loose(sim: Sim): void {
    const { s } = sim, b = s.bomb;
    this.zip.visible = b.state === 'down' || b.state === 'set' || b.state === 'safe';
    if (this.zip.visible) {
      this.zip.position.set(b.x, 0.19, b.z);
      const full = b.state === 'set' ? 1 - b.t / RULES.bomb : 0, step = b.state === 'safe' ? 0 : Math.floor(full * 40);
      if (step !== this.zipStep) { this.zipStep = step; const m = this.zip.material; m.map?.dispose(); m.map = texture(zipFace(step / 40)); m.needsUpdate = true; }
      const beat = b.state === 'set' ? Math.max(0, Math.sin(b.t * (b.t < 10 ? 14 : 6))) : 0;
      this.zip.material.emissive.setRGB(beat * 0.5, 0, 0);
      this.zip.scale.setScalar((this.look === 'above' ? 1.5 : 1) * (1 + beat * 0.06));
    }
    const alive = new Set<number>();
    for (const q of [...s.pins.map((p) => ({ ...p, gun: 'pinMine' })), ...s.flying.map((f) => ({ ...f, gun: f.what })), ...s.drops.map((d) => ({ ...d, y: 0 }))]) {
      alive.add(q.id);
      let m = this.things.get(q.id);
      if (!m) {
        m = new THREE.Mesh(solid(q.gun), paintMat);
        const pin = isToss(q.gun);
        m.scale.setScalar(0.028);
        if (!pin) m.rotation.set(-Math.PI / 2, 0, q.id * 1.7);
        m.position.set(q.x, q.y + (pin ? 0.24 : 0.09), q.z);
        this.things.set(q.id, m);
        this.scene.add(m);
      }
      if ('vx' in q) { m.position.set(q.x, q.y + 0.1, q.z); const v = Math.hypot(q.vx, q.vy, q.vz); m.rotation.z -= v * 0.02; m.rotation.y += v * 0.012; if (this.look === 'above') m.scale.setScalar(0.045); }
    }
    for (const [id, m] of this.things) if (!alive.has(id)) { this.scene.remove(m); this.things.delete(id); }
  }

  /** Clouds of cubes, and the light of a white page. */
  private smoke(sim: Sim, dt: number): void {
    const all = sim.s.clouds.slice(0, CLOUDS), m = this.puffs.material as THREE.MeshLambertMaterial;
    m.opacity = this.night ? 0.06 : this.look === 'above' ? 0.8 : 1;
    m.depthWrite = !this.night;
    this.puffs.visible = all.length > 0;
    this.puffs.count = all.length * PUFFS;
    all.forEach((c, n) => {
      const r = sim.wide(c), age = SMOKE.secs - c.t;
      for (let i = 0; i < PUFFS; i++) {
        // Evenly over a disc by the golden angle, in three layers, each cube stirring a little.
        const a = i * 2.39996 + age * 0.12, d = Math.sqrt((i + 0.5) / PUFFS) * r * 0.92, h = 0.35 + (i % 4) * 0.52 + Math.sin(age * 1.3 + i) * 0.08;
        const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
        // None within a wall or a cover, or it would stick out on the other side.
        const k = coverAt(Math.floor(x), Math.floor(z)) > h - 0.2 ? 0 : (0.62 + ((i * 5) % 7) * 0.05) * Math.min(1, r / SMOKE.r + 0.15);
        this.puffs.setMatrixAt(n * PUFFS + i, this.mat4.makeScale(k, k, k).setPosition(x, h * Math.min(1, r / SMOKE.r), z));
      }
    });
    if (all.length) this.puffs.instanceMatrix.needsUpdate = true;
    const w = this.white;
    w.t = Math.max(0, w.t - dt);
    w.m.visible = w.t > 0;
    if (w.t > 0) { w.m.scale.setScalar(0.4 + (0.3 - w.t) * 7); (w.m.material as THREE.MeshBasicMaterial).opacity = w.t / 0.3; }
  }

  /** What the player holds in front of the eyes. */
  private hold(p: Person, dt: number): void {
    if (this.handGun !== p.hand) { this.handGun = p.hand; this.heldGun.geometry = solid(p.hand, false); this.raise = 1; for (const q of this.paws) (q.material as THREE.MeshLambertMaterial).color.set(this.furs.get(p.hero) ?? '#444'); }
    const fall = (v: number, k: number): number => Math.max(0, v - dt * k);
    this.raise = fall(this.raise, 3.4);
    this.jolt = fall(this.jolt, 6);
    this.swing = fall(this.swing, 3.6);
    const v = Math.hypot(p.vx, p.vz);
    this.bob += dt * v * 2.7;
    const sway = Math.min(1, v / BODY.speed) * 0.012, g = GUNS[p.hand];
    const dip = p.reload > 0 ? Math.sin(Math.min(1, (1 - p.reload / g.reload) * 1.02) * Math.PI) : 0;
    this.held.position.set(0.3 + Math.cos(this.bob) * sway, -0.23 - Math.abs(Math.sin(this.bob)) * sway - this.raise * 0.3 - dip * 0.22, -0.78 + this.jolt * 0.09);
    this.held.rotation.set(this.jolt * 0.12 - this.raise * 0.5 - dip * 0.5, 0, 0);
    const blow = Math.sin(this.swing * Math.PI);
    if (p.hand === 'hammer') { this.held.rotation.set(-0.2 - blow * 1.1, blow * 0.7, 0.2); this.heldGun.rotation.z = 0.9; this.held.position.z -= blow * 0.15; } else this.heldGun.rotation.z = isToss(p.hand) ? 0.3 : 0;
    const lit = g.mag > 0 && !g.quiet && !(g.alt === 'quiet' && p.ammo[p.hand]?.alt) && this.jolt > (g.kick < 0.03 ? 0.28 : 0.75);
    this.flash.visible = lit;
    if (lit) { this.flash.material.color.set(g.color); this.flash.rotation.z = Math.random() * 3; }
  }

  /** Darkens the ground out of the player's sight and notes who stands in it. */
  private shroud(sim: Sim, who: Person, mine: Body): void {
    const { c, t } = this.fog, k = 10, y = sim.eye(who);
    c.clearRect(0, 0, W * k, H * k);
    c.fillStyle = 'rgba(28,38,66,.5)';
    c.fillRect(0, 0, W * k, H * k);
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000';
    c.beginPath();
    for (let i = 0; i < 360; i++) {
      const a = (i / 180) * Math.PI, dx = Math.cos(a), dz = Math.sin(a), d = cast(mine.x, 0.05, mine.z, dx, 0, dz, 26, true) + 0.06;
      c.lineTo((mine.x + dx * d) * k, (mine.z + dz * d) * k);
    }
    c.fill();
    c.globalCompositeOperation = 'source-over';
    t.needsUpdate = true;
    this.seen.clear();
    for (const o of sim.s.people) {
      if (o.team === who.team) continue;
      const dx = o.x - who.x, dz = o.z - who.z, d = Math.hypot(dx, dz) || 1;
      // A cover hides nobody from this height, walls do. Being half round a corner is enough.
      for (const w of [0, -0.3, 0.3]) {
        const tx = dx - (dz / d) * w, tz = dz + (dx / d) * w, e = Math.hypot(tx, tz);
        if (cast(who.x, y, who.z, tx / e, 0, tz / e, e, true) >= e - 1e-3 && (this.night || !sim.smoked(who.x, who.z, o.x, o.z))) { this.seen.add(o.id); break; }
      }
    }
  }

  get cost(): { calls: number; triangles: number } { const r = this.gl.info.render; return { calls: r.calls, triangles: r.triangles }; }
}
