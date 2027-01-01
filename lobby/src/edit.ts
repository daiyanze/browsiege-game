// The edit version of the hall: `bun build.mjs --lobby --edit` writes it to dist/lobby-edit/. One drags what stands in the hall,
// walks about to try it, and hands over the layout as text, which goes into hall/layout.json. It is a tool for making the
// hall and only in Chinese; none of it is in the lobby that people play.
import OWN from './hall/layout.json';
import { TILT, type Hall } from './hall/hall';
import { ATRIUM, BASE, D, DECOR, DECOR_SIZES, END, LEVELS, MID, MIDZ, PILLARS, PLACES, RINGS, STAIRS, VACANT, W, arrange, cut, indoors, part, lift, type DecorKind, type House, type Layout, type Rect, type Turn } from './hall/plan';

type Kind = 'place' | 'decor' | 'pillar' | 'fountain';
/** Something that can be moved. `x` and `z` are its middle, `h` is how high it can be taken hold of, `n` its number among its like. */
interface Thing extends Rect { id: string; name: string; h: number; kind: Kind; of: string; turn: Turn; k: number; n: number }
/** What can be put somewhere, or has been copied. */
interface Piece { kind: Kind; of: string; turn: Turn; k: number }
const DECOR_NAMES: Record<DecorKind, string> = { palm: '棕榈盆栽', ball: '圆球树', cactus: '仙人掌', fern: '蕨叶盆栽', flowers: '花箱', hedge: '长绿篱', tree: '橘子树', bench: '长椅', lamp: '落地灯', ropes: '围栏绳', stand: '小圆桌', tank: '鱼缸', statue: '曲奇雕像', divider: '隔断', rug: '地毯' };
const MENU: [title: string, list: [name: string, piece: [Kind, string]][]][] = [
  ['区块', [['游戏待开区', ['place', 'free']], ['沙发卡座（绿）', ['place', 'sofa']], ['沙发卡座（紫）', ['place', 'sofa2']]]],
  ['绿植', (['palm', 'ball', 'cactus', 'fern', 'flowers', 'hedge', 'tree'] as DecorKind[]).map((k) => [DECOR_NAMES[k], ['decor', k]])],
  ['装饰', [...(['bench', 'lamp', 'ropes', 'stand', 'tank', 'statue', 'divider', 'rug'] as DecorKind[]).map((k): [string, [Kind, string]] => [DECOR_NAMES[k], ['decor', k]]), ['柱子', ['pillar', 'pillar']]]],
];
const LOOKS = ['朝前', '朝右', '朝后', '朝左'];
/** The sides of the house: which way one drags them. */
type Side = 'west' | 'east' | 'north' | 'south';
const SIDES: Side[] = ['west', 'east', 'north', 'south'];
/** What of it is in the way of others, a little less than it looks. */
const LEAN = 0.4;
/** Whether all of something stands on one floor, and inside. */
const even = (t: Rect, less = 0): boolean => { const all = [-1, 1].flatMap((i) => [-1, 1].map((j): [number, number] => [t.x + i * (t.w / 2 - less), t.z + j * (t.d / 2 - less)])); return all.every(([x, z]) => indoors(x, z) && LEVELS[part(x, z)] === LEVELS[part(t.x, t.z)]); };
/** How high the foot of a side of the house is. */
const foot = (side: Side): number => (side === 'south' ? 0 : LEVELS[2]);
const meets = (a: Rect, b: Rect): boolean => Math.abs(a.x - b.x) < (a.w + b.w) / 2 - LEAN && Math.abs(a.z - b.z) < (a.d + b.d) / 2 - LEAN;
const CSS = `
#edit{position:fixed;inset:0;z-index:2;touch-action:none;cursor:grab;outline:0!important}#edit.over{cursor:move}#edit.pull{cursor:grabbing}
#edit canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.editing #hud,.editing #heads,.editing #toast{visibility:hidden}
#editBar{position:fixed;z-index:3;left:calc(12px + var(--l));right:calc(12px + var(--r));top:calc(12px + var(--t));display:flex;flex-wrap:wrap;gap:6px;pointer-events:none}
#editBar>*{pointer-events:auto}#editBar .plate{padding:0 14px}#editBar .plate:disabled{opacity:.45;cursor:default}
#editBar .plate:hover:not(:disabled),#editCard .plate:hover{background:#93424a}
#editBar #editWalk{background:var(--gold);color:var(--dark)}#editBar #editCopy{background:var(--red);color:#fff}
body:not(.editing) #editBar{justify-content:center}body:not(.editing) #editBar>:not(#editWalk),body:not(.editing) #edit,body:not(.editing) #editCard,body:not(.editing) #editWarn{display:none}
#editCard,#editWarn{position:fixed;z-index:3;bottom:calc(12px + var(--b));background:var(--dark);padding:12px 14px;max-width:min(400px,calc(100vw - 24px))}
#editCard{left:calc(12px + var(--l))}#editCard b{font:700 20px/1.2 system-ui,"PingFang SC","Noto Sans SC",sans-serif}#editCard p{margin:4px 0 0;color:#e3c9b4;font-size:14px}#editCard div{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
#editWarn{right:calc(12px + var(--r));background:#5a1a2a;font-size:14px;max-width:min(320px,calc(100vw - 24px))}#editWarn p{margin:0}#editWarn p+p{margin-top:4px}
#editAdd{position:fixed;z-index:4;left:calc(12px + var(--l));top:calc(64px + var(--t));width:min(430px,calc(100vw - 24px));max-height:calc(100vh - 80px);overflow:auto;background:var(--dark);padding:12px 14px 14px}
#editAdd h3{margin:10px 0 6px;font-size:14px;color:#e3c9b4}#editAdd h3:first-child{margin-top:0}#editAdd div{display:flex;flex-wrap:wrap;gap:6px}#editAdd .plate{padding:0 12px;font-size:15px}#editAdd .plate:hover{background:#93424a}body:not(.editing) #editAdd{display:none}
#edit.ew{cursor:ew-resize}#edit.ns{cursor:ns-resize}
#editText{position:fixed;inset:0;z-index:5;background:#1d0f22c0;display:grid;place-items:center;padding:16px}
#editText>div{background:var(--plum);padding:18px;width:min(640px,100%);display:flex;flex-direction:column;gap:12px}
#editText textarea{width:100%;height:min(320px,46vh);font:14px/1.5 ui-monospace,Menlo,monospace;background:#fff6e2;color:var(--dark);border:0;padding:10px;resize:none;user-select:text;-webkit-user-select:text}
#editText p{margin:0}#editText .row{display:flex;flex-wrap:wrap;gap:8px}#editText .plate{background:var(--wine)}
@media(max-width:700px){#editWarn{bottom:auto;top:calc(170px + var(--t))}#editAdd{top:calc(12px + var(--t));z-index:4}#editBar .plate{padding:0 11px;font-size:15px}}`;

const round = (n: number): number => Math.round(n * 100) / 100;
const copy = <T>(o: T): T => JSON.parse(JSON.stringify(o));
/** Reads a layout out of whatever text it is in. Null if there is none, or something in it is no number. */
export function read(text: string): Layout | null {
  try {
    const l = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as Layout, h = l.house;
    const nums = (a: unknown, least: number): boolean => Array.isArray(a) && a.length >= least && a.every((n) => Number.isFinite(n)), named = (a: unknown, least: number): boolean => Array.isArray(a) && typeof a[0] === 'string' && nums(a.slice(1), least);
    const good = [...Object.values(l.move ?? {}), ...(l.plants ?? []), ...(l.pillars ?? [])].every((a) => nums(a, 2)) && (l.more ?? []).every((a) => named(a, 3)) && (l.decor ?? []).every((a) => named(a, 4)) && (l.gone ?? []).every((a) => typeof a === 'string');
    if (!good || (h && !(Object.keys(BASE) as (keyof House)[]).every((k) => Number.isFinite(h[k]) && h[k] > 0 && h[k] <= MOST))) return null;
    return Object.fromEntries((['house', 'move', 'gone', 'more', 'plants', 'decor', 'pillars'] as const).filter((k) => l[k]).map((k) => [k, l[k]]));
  } catch { return null; }
}

/** The house is never longer than this. */
const MOST = 160;

export class Edit {
  on = true;
  private layout: Layout;
  private back: string[] = [];
  private ahead: string[] = [];
  private cam = { x: MID, z: D / 2, d: -1 };
  private at: string | null = null;
  private over: string | null = null;
  /** What is being dragged: where one took hold of it, from its middle, and where it stood. */
  private pull: { id: string; dx: number; dz: number; x: number; z: number; y: number; moved: boolean } | null = null;
  private lines: { x?: number; z?: number }[] = [];
  private bad = new Set<string>();
  /** The side of the house being dragged, or under the mouse, and where it would go. */
  private side: { side: Side; to: number; off: number } | null = null;
  private rim: Side | null = null;
  private clip: Piece | null = null;
  /** Where the mouse is, for what is pasted. */
  private mouse: [number, number] | null = null;
  /** The size of the house as it is built. */
  private built = '';
  private menu = document.createElement('div');
  private fingers = new Map<number, [number, number]>();
  private pinch = 0;
  private hall: Hall | null = null;
  private el = document.createElement('div');
  private ink = document.createElement('canvas');
  private bar = document.createElement('div');
  private card = document.createElement('div');
  private warn = document.createElement('div');

  /** `named` is what a place is called. `walks` is told when one leaves off to walk about, and `rebuild` makes the hall anew when the house has another size. */
  constructor(private named: (id: string) => string, private walks: () => void, private rebuild: () => Promise<void>) {
    let kept: Layout | null = null;
    try { kept = read(localStorage['hall-layout'] ?? ''); } catch { /* Nothing is kept there. */ }
    this.layout = kept ?? copy(OWN as Layout);
    arrange(this.layout); this.built = JSON.stringify(this.layout.house ?? null);
    const css = document.createElement('style'); css.textContent = CSS; document.head.append(css);
    this.el.id = 'edit'; this.el.tabIndex = -1; this.el.append(this.ink); this.bar.id = 'editBar'; this.card.id = 'editCard'; this.warn.id = 'editWarn'; this.warn.setAttribute('role', 'status');
    for (const [id, name, does] of [
      ['editWalk', '走走看', () => this.turn()], ['editUndo', '撤销', () => this.step(this.back, this.ahead)], ['editRedo', '重做', () => this.step(this.ahead, this.back)],
      ['editPlus', '添加', () => this.palette()], ['editPaste', '粘贴', () => this.paste()], ['editAll', '看全景', () => { this.halt(); this.cam.d = 0; }], ['editReset', '恢复原样', () => this.change(() => { this.layout = copy(OWN as Layout); this.at = null; })], ['editCopy', '复制布局', () => this.hand()],
    ] as [string, string, () => void][]) this.bar.append(this.button(name, does, id));
    this.menu.id = 'editAdd'; this.menu.hidden = true;
    for (const [title, list] of MENU) { const h = document.createElement('h3'), row = document.createElement('div'); h.textContent = title; row.append(...list.map(([name, [kind, of]]) => this.button(name, () => { this.menu.hidden = true; this.add({ kind, of, turn: 0, k: of === 'palm' ? 1.5 : 1 }); }))); this.menu.append(h, row); }
    document.body.append(this.el, this.bar, this.card, this.warn, this.menu);
    document.body.classList.add('editing');
    this.listen();
  }
  private button(name: string, does: () => void, id = ''): HTMLButtonElement { const b = document.createElement('button'); b.className = 'plate'; b.id = id; b.textContent = name; b.onclick = () => { does(); b.blur(); }; return b; }

  // ---- what there is ----
  private things(): Thing[] {
    return [
      ...[...PLACES.filter((p) => p.of !== 'exit'), ...VACANT].map((p, n): Thing => ({ kind: 'place', of: p.of, id: p.id, name: p.of === 'free' ? '待开区' : this.named(p.of), x: p.x, z: p.z, w: p.w, d: p.d, turn: p.turn, k: 1, n, h: p.of.startsWith('sofa') ? 1.4 : p.of === 'bank' ? 1.9 : p.of === 'free' ? 3.6 : p.of === 'wheel' ? 11 : p.of === 'scores' || p.of === 'gifts' ? 4.6 : p.of === 'bar' || p.of === 'mirror' ? 3.5 : 2.2 })),
      ...DECOR.map((p, n): Thing => ({ ...p, kind: 'decor', of: p.kind, id: `decor${n}`, name: DECOR_NAMES[p.kind], n, h: DECOR_SIZES[p.kind][2] * p.k })),
      ...PILLARS.map(({ x, z }, n): Thing => ({ kind: 'pillar', of: 'pillar', id: `pillar${n}`, name: '柱子', x, z, w: 1.1, d: 1.1, h: 6.2, turn: 0, k: 1, n })),
      { kind: 'fountain', of: 'fountain', id: 'fountain', name: '喷泉', x: ATRIUM.x, z: ATRIUM.z, w: 7.4, d: 7.4, h: 3, turn: 0, k: 1, n: 0 },
    ];
  }
  private thing(id: string | null): Thing | null { return this.things().find((t) => t.id === id) ?? null; }
  /** Those that a place of its kind takes with it can all be told apart by number, so all of them are written down. */
  private decor(): NonNullable<Layout['decor']> { delete this.layout.plants; return (this.layout.decor = DECOR.map((p) => [p.kind, round(p.x), round(p.z), p.turn, p.k])); }
  private pillars(): number[][] { return (this.layout.pillars = PILLARS.map((p) => [round(p.x), round(p.z)])); }
  /** Puts it there, in the layout and in plan.ts. The hall is not built again. */
  private put(id: string, x: number, z: number, turn?: Turn): void {
    const l = this.layout, t = this.thing(id)!, q = turn ?? t.turn, [w, d] = (q - t.turn) & 1 ? [t.d, t.w] : [t.w, t.d];
    this.set(t, round(Math.max(w / 2, Math.min(W - w / 2, x))), round(Math.max(d / 2, Math.min(D - d / 2, z))), q);
    arrange(l);
  }
  private set(t: Thing, x: number, z: number, turn: Turn): void {
    const l = this.layout;
    if (t.kind === 'decor') this.decor()[t.n] = [t.of, x, z, turn, t.k];
    else if (t.kind === 'pillar') this.pillars()[t.n] = [x, z];
    else if (t.id.includes('~')) l.more![+t.id.split('~')[1]] = [t.of, x, z, turn];
    else (l.move ??= {})[t.id] = [x, z, turn];
  }

  // ---- changes ----
  private was = '';
  private change(does: () => void): void {
    const was = JSON.stringify(this.layout);
    does();
    this.settle(was);
  }
  /** After a change: builds the hall again, keeps the layout, and says what is wrong with it. `was` is the layout before. */
  private settle(was: string): void {
    const now = JSON.stringify(this.layout);
    if (now !== was) { this.back.push(was); this.ahead = []; }
    this.fresh();
  }
  private fresh(): void {
    this.nudged = '';
    arrange(this.layout);
    try { localStorage['hall-layout'] = JSON.stringify(this.layout); } catch { /* It is gone with the page then. */ }
    // A house of another size needs another floor, so the whole hall is made anew.
    const house = JSON.stringify(this.layout.house ?? null);
    if (house !== this.built) { this.built = house; void this.rebuild(); } else this.hall?.again();
    this.judge(); this.show();
  }
  private step(from: string[], to: string[]): void {
    const l = from.pop(); if (l === undefined) return;
    to.push(JSON.stringify(this.layout)); this.layout = JSON.parse(l); this.fresh();
  }
  private palette(): void { this.menu.hidden = !this.menu.hidden; }
  /** Puts one more there, or as near to it as there is room, and takes hold of it. */
  private add(p: Piece, at: [number, number] = [this.cam.x, this.cam.z], exact = false): void {
    const size = p.kind === 'decor' ? DECOR_SIZES[p.of as DecorKind] : p.kind === 'pillar' ? [1.1, 1.1] : this.size(p.of), [w, d] = (p.turn & 1 ? [size[1], size[0]] : size).map((n) => n * p.k), all = this.things().filter((t) => t.of !== 'rug');
    const fits = (x: number, z: number) => x > w / 2 && x < W - w / 2 && z > d / 2 && z < D - d / 2 && even({ x, z, w: w + 0.6, d: d + 0.6 }) && !STAIRS.some((s) => meets({ x, z, w, d }, { x: s.x + s.w / 2, z: s.z + s.d / 2, w: s.w, d: s.d + 3 })) && !all.some((t) => meets(t, { x, z, w: w + 0.6, d: d + 0.6 }));
    let [x, z] = at.map((n) => Math.round(n * 2) / 2);
    if (!exact || !fits(x, z)) search: for (let far = 0; far < 60; far += 1) for (let i = 0; i < Math.max(1, far * 6); i++) { const a = (i / Math.max(1, far * 6)) * Math.PI * 2, u = Math.round((at[0] + Math.cos(a) * far) * 2) / 2, v = Math.round((at[1] + Math.sin(a) * far) * 2) / 2; if (fits(u, v)) { x = u; z = v; break search; } }
    this.change(() => {
      if (p.kind === 'decor') { const l = this.decor(); this.at = `decor${l.length}`; l.push([p.of, x, z, p.turn, p.k]); }
      else if (p.kind === 'pillar') { const l = this.pillars(); this.at = `pillar${l.length}`; l.push([x, z]); }
      else { const l = (this.layout.more ??= []); this.at = `${p.of}~${l.length}`; l.push([p.of, x, z, p.turn]); }
    });
    // It may have found room outside of the picture.
    const s = this.hall?.spot(x, z); if (s && (s[0] < 40 || s[0] > innerWidth - 40 || s[1] < 90 || s[1] > innerHeight - 120)) { this.cam.x = x; this.cam.z = z; }
  }
  /** How large a place of that kind is. */
  private size(of: string): [number, number] { const p = [...PLACES, ...VACANT].find((o) => o.of === of); return p ? (p.turn & 1 ? [p.d, p.w] : [p.w, p.d]) : [7.4, 6.4]; }
  private copy(t: Thing): void { if (t.kind === 'fountain') return; this.clip = { kind: t.kind, of: t.of, turn: t.turn, k: t.k }; this.show(); }
  private paste(at?: [number, number]): void { if (this.clip) this.add(this.clip, at, !!at); }
  private twice(t: Thing): void { this.copy(t); this.add(this.clip!, [t.x + t.w + 0.8, t.z], true); }
  private spin(t: Thing): void { if (t.kind === 'place' || t.kind === 'decor') this.change(() => this.put(t.id, t.x, t.z, ((t.turn + 1) % 4) as Turn)); }
  private grow(t: Thing, by: number): void { this.change(() => { this.decor()[t.n][4] = round(Math.max(0.5, Math.min(2.5, t.k + by))); }); }
  /** A game or a service that there is only one of stays. */
  private loose(t: Thing): boolean { return t.kind === 'decor' || t.kind === 'pillar' || t.id.includes('~') || t.of === 'free' || t.of.startsWith('sofa'); }
  private drop(t: Thing): void {
    this.change(() => {
      this.at = null;
      if (t.kind === 'decor') this.decor().splice(t.n, 1); else if (t.kind === 'pillar') this.pillars().splice(t.n, 1);
      else if (t.id.includes('~')) this.layout.more!.splice(+t.id.split('~')[1], 1); else (this.layout.gone ??= []).push(t.id);
    });
  }

  // ---- the size of the house ----
  /** How far a side can go. It is never smaller than usual, or there is no room for all that the gallery carries. */
  private reach(side: Side, to: number): number {
    const wide = (W - BASE.w) / 2, far = MIDZ - (BASE.d - BASE.near), near = D - MIDZ - BASE.near;
    const [a, b] = { west: [(W - MOST) / 2, wide], east: [W - wide, W + (MOST - W) / 2], north: [D - MOST, far], south: [D - near, MOST] }[side];
    return Math.round(Math.max(a, Math.min(b, to)) * 2) / 2;
  }
  /** The hall is the same on both sides of its middle, so both grow when one of them is dragged, and the gallery goes with the wall. */
  private resize(side: Side, to: number): void {
    const by = { west: -to, north: -to, east: to - W, south: to - D }[side];
    if (Math.abs(by) < 0.25) return;
    this.change(() => {
      const across = side === 'west' || side === 'east', h: House = { w: W + (across ? by * 2 : 0), d: D + (across ? 0 : by), near: D - MIDZ + (side === 'south' ? by : 0) }, all = this.things();
      this.decor(); this.pillars();
      for (const t of all) {
        const up = part(t.x, t.z) > 0, u = t.x - MID, v = t.z - MIDZ; const aside = t.kind !== 'place' && Math.abs(u) > RINGS[0].x; // By the stairs at the sides, which go with the gallery.
        // Plants near the wall with the door go with it, everything else on the floor stays where it is.
        const x = t.x + (across ? by + ((up && Math.abs(u) > 6) || aside ? Math.sign(u) * by : 0) : 0), z = t.z + (side === 'north' && !(up && v < -6) ? by : 0) + (side === 'south' && t.kind !== 'place' && D - t.z < 4 ? by : 0);
        this.set2(t, round(x), round(z));
      }
      this.layout.house = h;
    });
    this.keep();
  }
  /** As `set`, while plan.ts still has the old house. */
  private set2(t: Thing, x: number, z: number): void {
    if (t.kind === 'decor') this.layout.decor![t.n] = [t.of, x, z, t.turn, t.k]; else if (t.kind === 'pillar') this.layout.pillars![t.n] = [x, z]; else this.set(t, x, z, t.turn);
  }
  /** What is under a point: the foot of a wall, or something, or else the rest of a wall. */
  private under(px: number, py: number): [Side | null, Thing | null] {
    const rim = this.brim(px, py); if (rim) return [rim, null];
    const t = this.hit(px, py); if (t) return [null, t];
    for (const side of SIDES) {
      const e = this.ends(side), c = [...e.map(([x, z]) => this.hall!.stage.spot(x, foot(side), z)), ...e.reverse().map(([x, z]) => this.hall!.stage.spot(x, side === 'south' ? 0.5 : foot(side) + 7.4, z))];
      if (c.some((p) => !p)) continue;
      const turns = c.map((a, i) => { const b = c[(i + 1) % 4]!; return (b[0] - a![0]) * (py - a![1]) - (b[1] - a![1]) * (px - a![0]); });
      if (turns.every((n) => n > 0) || turns.every((n) => n < 0)) return [side, null];
    }
    return [null, null];
  }
  /** The side of the house whose foot is under a point. */
  private brim(px: number, py: number): Side | null {
    const h = this.hall!; let best: Side | null = null, least = 12;
    for (const side of SIDES) {
      const [a, b] = this.ends(side).map(([x, z]) => h.stage.spot(x, foot(side), z)); if (!a || !b) continue;
      const [ux, uy] = [b[0] - a[0], b[1] - a[1]], t = Math.max(0, Math.min(1, ((px - a[0]) * ux + (py - a[1]) * uy) / (ux * ux + uy * uy))), far = Math.hypot(px - a[0] - ux * t, py - a[1] - uy * t);
      if (far < least) { least = far; best = side; }
    }
    return best;
  }
  private ends(side: Side, at?: number): [number, number][] {
    // Where it goes straight, or nearly so.
    const R = RINGS[2], [w, d] = [at ?? (side === 'west' ? MID - R.x : MID + R.x), at ?? (side === 'north' ? MIDZ - R.z : D - 0.6)];
    return side === 'west' || side === 'east' ? [[w, MIDZ - 12], [w, MIDZ + END]] : [[MID - 18, d], [MID + 18, d]];
  }
  /** Walks about in it, or goes on moving things. */
  private turn(): void {
    this.on = !this.on;
    document.body.classList.toggle('editing', this.on);
    this.bar.firstElementChild!.textContent = this.on ? '走走看' : '继续摆放';
    if (this.on) return;
    if (this.hall) this.hall.free = null;
    this.walks();
  }

  /** What overlaps, stands in the way of the stairs, half on the terrace, or cannot be reached. */
  private same = '';
  private changes = 0;
  private judge(): void {
    this.changes++;
    const all = this.things().filter((t) => t.of !== 'rug'), said: string[] = [], bad = (this.bad = new Set<string>());
    all.forEach((a, i) => { for (const b of all.slice(i + 1)) if (meets(a, b)) { bad.add(a.id).add(b.id); said.push(`${a.name}和${b.name}叠在一起`); } });
    for (const a of all) {
      if (STAIRS.some((s) => meets(a, { x: s.x + s.w / 2, z: s.z + s.d / 2, w: s.w, d: s.d + 1 }))) { bad.add(a.id); said.push(`${a.name}挡住台阶`); }
      else if (!even(a, LEAN)) { bad.add(a.id); said.push(indoors(a.x, a.z) ? `${a.name}一半悬空，没站在同一层` : `${a.name}在墙外`); }
    }
    for (const p of cut()) { bad.add(p.id); said.push(`${p.of === 'exit' ? '大门' : this.named(p.of)}走不到`); }
    this.warn.hidden = !said.length;
    this.warn.replaceChildren(...[...said.slice(0, 5), ...(said.length > 5 ? [`还有 ${said.length - 5} 处`] : [])].map((s) => { const p = document.createElement('p'); p.textContent = s; return p; }));
  }
  private show(): void {
    const t = this.thing(this.at), c = this.card; this.changes++;
    (this.bar.children[1] as HTMLButtonElement).disabled = !this.back.length; (this.bar.children[2] as HTMLButtonElement).disabled = !this.ahead.length;
    const b = document.createElement('b'), p = document.createElement('p'), row = document.createElement('div');
    b.textContent = t ? t.name : '拖动任何东西来摆放';
    p.textContent = t ? `横 ${round(t.x)}，纵 ${round(t.z)}${t.kind === 'place' || t.kind === 'decor' ? `，${LOOKS[t.turn]}` : ''}。方向键微调，按住 Alt 拖动不对齐。` : `拖外墙改场地大小（现在 ${W} × ${D}），拖空地移动画面，滚轮或双指缩放。改动会自动保存。`;
    c.replaceChildren(b, p);
    (document.getElementById('editPaste') as HTMLButtonElement | null)?.toggleAttribute('disabled', !this.clip);
    if (!t || t.kind === 'fountain') return;
    if (t.kind !== 'pillar') row.append(this.button('转方向', () => this.spin(t), 'editTurn'));
    row.append(this.button('复制', () => this.copy(t), 'editTake1'), this.button('再来一个', () => this.twice(t), 'editTwice'));
    if (t.kind === 'decor') row.append(this.button('大一点', () => this.grow(t, 0.2)), this.button('小一点', () => this.grow(t, -0.2)));
    if (this.loose(t)) row.append(this.button('删掉', () => this.drop(t), 'editDrop'));
    c.append(row);
  }

  // ---- handing it over ----
  /** What has changed, in words, and then the layout itself. */
  text(): string {
    const l = copy(this.layout), now = this.things(), size = [W, D, MID, MIDZ], out: string[] = [];
    arrange(OWN as Layout);
    const old = this.things(), [ow, od, om, ot] = [W, D, MID, MIDZ], shift = [size[2] - om, size[3] - ot];
    arrange(this.layout);
    if (size[0] !== ow || size[1] !== od) out.push(`场地：${ow} × ${od} → ${size[0]} × ${size[1]}`);
    if (shift[0] || shift[1]) out.push(`（左边或上边动过，下面的旧位置已按新场地换算）`);
    for (const t of now) {
      if (t.kind !== 'place' && t.kind !== 'fountain') continue;
      const o = old.find((p) => p.id === t.id), look = t.turn || o?.turn ? `，${LOOKS[t.turn]}` : '';
      if (!o || t.id.includes('~')) { if (!o) out.push(`新增 ${t.name}（${t.id}）：${round(t.x)}, ${round(t.z)}${look}`); continue; }
      const [x, z] = [o.x + shift[0], o.z + shift[1]];
      if (Math.hypot(x - t.x, z - t.z) > 0.01 || o.turn !== t.turn) out.push(`${t.name}（${t.id}）：${round(x)}, ${round(z)} → ${round(t.x)}, ${round(t.z)}${look}`);
    }
    for (const o of old) if (o.kind === 'place' && !now.some((t) => t.id === o.id)) out.push(`删掉 ${o.name}（${o.id}）`);
    for (const of of [...Object.keys(DECOR_NAMES), 'pillar']) {
      const [a, b] = [old, now].map((l) => l.filter((t) => t.kind !== 'place' && t.of === of)), name = (a[0] ?? b[0])?.name;
      if (a.length !== b.length) out.push(`${name}：${a.length} → ${b.length} 个`); else if (a.some((o, i) => Math.hypot(o.x + shift[0] - b[i].x, o.z + shift[1] - b[i].z) > 0.01 || o.turn !== b[i].turn || o.k !== b[i].k)) out.push(`${name}挪过或改过`);
    }
    for (const p of this.warn.hidden ? [] : this.warn.children) out.push(`待修：${p.textContent}`);
    return `游戏大厅布局\n${out.join('\n') || '没有改动'}\n${JSON.stringify(l)}`;
  }
  private hand(): void {
    const all = document.createElement('div'), box = document.createElement('div'), p = document.createElement('p'), area = document.createElement('textarea'), row = document.createElement('div');
    all.id = 'editText'; row.className = 'row'; area.value = this.text(); area.spellcheck = false; area.setAttribute('aria-label', '布局');
    p.textContent = '把这段文字发给 Claude，就能照着精修。也可以贴一段以前的布局进来，再按“载入”。';
    const shut = () => all.remove();
    const take = () => { area.focus(); area.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* Then by hand. */ } const done = () => { p.textContent = '已复制，发给 Claude 就行。'; }; if (ok) return done(); void navigator.clipboard?.writeText(area.value).then(done, () => { p.textContent = '浏览器不让自动复制。文字已选中，请按 Ctrl+C 或 ⌘C。'; }); };
    row.append(this.button('复制', take, 'editTake'), this.button('载入', () => { const l = read(area.value); if (!l) { p.textContent = '这段文字里没有找到布局。'; return; } this.change(() => { this.layout = copy(l); this.at = null; }); shut(); }, 'editLoad'), this.button('关闭', shut, 'editShut'));
    box.append(p, area, row); all.append(box); document.body.append(all);
    all.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') shut(); });
    take();
  }

  // ---- the mouse, fingers and keys ----
  /** What is under a point: small things first, then what stands nearest, then the rugs. */
  private hit(px: number, py: number): Thing | null {
    const h = this.hall; if (!h) return null;
    let best: Thing | null = null, least = -Infinity;
    for (const t of this.things()) {
      const small = t.kind === 'decor' || t.kind === 'pillar', flat = t.of === 'rug', back = small || t.turn ? t.z : t.z - t.d / 2 + 0.4, y = lift(t.x, t.z), wide = small ? t.w / 2 : Math.min(t.id === 'fountain' ? 2.5 : 2.3, t.w / 2);
      const a = h.stage.spot(t.x - wide, y + t.h, back), b = h.stage.spot(t.x + wide, y, back), [gx, gz] = h.floor(px, py, y);
      const stands = !flat && !!a && !!b && px > a[0] - 3 && px < b[0] + 3 && py > a[1] && py < b[1] + 3, lies = Math.abs(gx - t.x) < t.w / 2 && Math.abs(gz - t.z) < t.d / 2;
      const rank = stands ? (small ? 2000 : 1000) + t.z : lies ? (flat ? 0 : t.z) : -Infinity;
      if (rank > least) { least = rank; best = t; }
    }
    return best;
  }
  /** Goes to where the pointer has it. It snaps to half steps, and to the middle of others and of the house. */
  private haul(px: number, py: number, loose: boolean): void {
    const p = this.pull!, h = this.hall!, all = this.things();
    let x = 0, z = 0;
    for (const y of [lift(p.x, p.z), LEVELS[2], LEVELS[1], 0]) { const [a, b] = h.floor(px, py, y); x = a + p.dx; z = b + p.dz; if (Math.abs(lift(x, z) - y) < 0.7) break; }
    this.lines = [];
    if (!loose) {
      const others = all.filter((t) => t.id !== p.id), snap = (v: number, to: number[]) => { const n = to.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), Infinity); return Math.abs(n - v) < 0.4 ? n : null; };
      const nx = snap(x, [MID, ...others.filter((t) => Math.abs(t.z - z) < 25).map((t) => t.x)]), nz = snap(z, others.filter((t) => Math.abs(t.x - x) < 45).map((t) => t.z));
      if (nx !== null) this.lines.push({ x: nx }); if (nz !== null) this.lines.push({ z: nz });
      x = nx ?? Math.round(x * 2) / 2; z = nz ?? Math.round(z * 2) / 2;
    }
    this.put(p.id, x, z); this.follow();
  }
  /** Shows what is dragged where it is now, as the hall is only built again when one lets go. */
  private follow(): void { const p = this.pull!, t = this.thing(p.id)!; this.hall!.drag(p.id, t.x - p.x, lift(t.x, t.z) - p.y, t.z - p.z); }
  private zoom(k: number, px = innerWidth / 2, py = innerHeight / 2): void {
    const h = this.hall, c = this.cam; if (!h) return;
    const [ax, az] = h.floor(px, py, 0), d = Math.max(12, Math.min(this.most * 1.1, c.d * k));
    c.d = d; h.free = { ...c };
    // What was under it is brought back there.
    const [bx, bz] = h.floor(px, py, 0); c.x += ax - bx; c.z += az - bz; this.keep(); h.free = { ...c };
  }
  /** How far the camera still has to go: a turn of the wheel and a key are single steps, but it glides. */
  private rush = { zoom: 0, x: 0, z: 0, at: [0, 0] };
  private halt(): void { Object.assign(this.rush, { zoom: 0, x: 0, z: 0 }); }
  private glide(dt: number): void {
    const r = this.rush, k = this.hall?.calm ? 1 : 1 - Math.exp(-dt * 22), part = (v: number) => (Math.abs(v) < 0.002 ? v : v * k), [z, x, y] = [part(r.zoom), part(r.x), part(r.z)];
    if (z) { this.zoom(Math.exp(z), r.at[0], r.at[1]); r.zoom -= z; }
    if (x || y) { this.cam.x += x; this.cam.z += y; r.x -= x; r.z -= y; this.keep(); }
  }
  private keep(): void { const c = this.cam; c.x = Math.max(0, Math.min(W, c.x)); c.z = Math.max(0, Math.min(D, c.z)); }
  /** The picture that has all of the house: over which spot of its length, and from how far. */
  private view(): { z: number; d: number } {
    const k = Math.tan(Math.PI / 12), [s, c] = [Math.sin(TILT), Math.cos(TILT)], wide = k * (innerWidth / innerHeight), top = 1 - 130 / innerHeight, low = -1 + 150 / innerHeight;
    for (let d = 30; ; d += 2) for (let z = D * 0.3; z < D; z += 1) {
      const at = (x: number, y: number, v: number) => { const [dy, dz] = [y - 0.6 - s * d, v - z - c * d], far = -dy * s - dz * c; return [x / (far * wide), (dy * c - dz * s) / (far * k)]; };
      // The wheel at the far end, the walls at both sides and the door.
      const all = [at(8, LEVELS[2] + 11, MIDZ - RINGS[2].z + 7), at(RINGS[2].x, LEVELS[2] + 7.4, MIDZ), at(RINGS[2].x - 2, 0, MIDZ + END + 4), at(6, 0, D + 2)];
      if (all.every(([x, y]) => x < 0.97 && y < top && y > low) || d > 700) return { z, d };
    }
  }
  private whole(): number { return (this.most = this.view().d); }
  /** That far, as it was last: working it out takes a while. */
  private most = 700;
  private listen(): void {
    const { el } = this;
    el.addEventListener('pointerdown', (e) => {
      if (!this.hall) return;
      el.setPointerCapture(e.pointerId); el.focus({ preventScroll: true });
      this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.fingers.size === 2) { this.let(false); this.side = null; const [a, b] = [...this.fingers.values()]; this.pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); return; }
      this.menu.hidden = true;
      const [rim, t] = e.button ? [null, null] : this.under(e.clientX, e.clientY);
      if (rim) { const to = { west: 0, north: 0, east: W, south: D }[rim], [x, z] = this.hall.floor(e.clientX, e.clientY, foot(rim)); this.at = null; this.side = { side: rim, to, off: to - (rim === 'west' || rim === 'east' ? x : z) }; return this.show(); }
      this.at = t?.id ?? null; this.show();
      if (!t) return el.classList.add('pull');
      const y = lift(t.x, t.z), [gx, gz] = this.hall.floor(e.clientX, e.clientY, y);
      this.was = JSON.stringify(this.layout);
      this.pull = { id: t.id, dx: t.x - gx, dz: t.z - gz, x: t.x, z: t.z, y, moved: false };
    });
    el.addEventListener('pointermove', (e) => {
      const h = this.hall, f = this.fingers.get(e.pointerId); if (!h) return;
      if (e.pointerType === 'mouse') this.mouse = [e.clientX, e.clientY];
      if (!f) {
        if (e.pointerType !== 'mouse') return;
        const [rim, t] = this.under(e.clientX, e.clientY); this.rim = rim; this.over = t?.id ?? null;
        el.classList.toggle('over', !!this.over); el.classList.toggle('ew', this.rim === 'west' || this.rim === 'east'); el.classList.toggle('ns', this.rim === 'north' || this.rim === 'south');
        return;
      }
      if (this.side) { const { side } = this.side, [x, z] = h.floor(e.clientX, e.clientY, foot(side)); this.side.to = this.reach(side, this.side.off + (side === 'west' || side === 'east' ? x : z)); return; }
      const was = [...this.fingers.values()], mid = (l: [number, number][]) => [l.reduce((n, p) => n + p[0], 0) / l.length, l.reduce((n, p) => n + p[1], 0) / l.length];
      const p = this.pull;
      if (p) {
        // A click that slips a little moves nothing.
        if (!p.moved && Math.hypot(e.clientX - f[0], e.clientY - f[1]) < 5) return;
        p.moved = true; this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
        return this.haul(e.clientX, e.clientY, e.altKey);
      }
      const from = mid(was); this.fingers.set(e.pointerId, [e.clientX, e.clientY]); const to = mid([...this.fingers.values()]);
      const [ax, az] = h.floor(from[0], from[1], 0), [bx, bz] = h.floor(to[0], to[1], 0);
      this.halt(); this.cam.x += ax - bx; this.cam.z += az - bz; this.keep(); h.free = { ...this.cam };
      if (this.fingers.size === 2) { const [a, b] = [...this.fingers.values()], far = Math.hypot(a[0] - b[0], a[1] - b[1]); this.zoom(this.pinch / Math.max(20, far), to[0], to[1]); this.pinch = Math.max(20, far); }
    });
    const up = (e: PointerEvent) => { this.fingers.delete(e.pointerId); el.classList.remove('pull'); const s = this.side; this.side = null; if (s && e.type === 'pointerup') this.resize(s.side, s.to); if (this.pull) this.let(true); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', () => { this.mouse = null; this.rim = this.over = null; });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.rush.zoom += Math.max(-60, Math.min(60, e.deltaMode ? e.deltaY * 20 : e.deltaY)) * (e.ctrlKey ? 0.01 : 0.0025); this.rush.at = [e.clientX, e.clientY]; }, { passive: false });
    // Before the lobby gets them.
    addEventListener('keydown', (e) => {
      if (!this.on || document.getElementById('editText')) return;
      const t = this.thing(this.at), way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], key = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey;
      let does: (() => void) | null = null;
      if (cmd && key === 'z') does = () => (e.shiftKey ? this.step(this.ahead, this.back) : this.step(this.back, this.ahead));
      else if (cmd && key === 'y') does = () => this.step(this.ahead, this.back);
      else if (cmd && key === 'c' && t) does = () => this.copy(t);
      else if (cmd && key === 'v' && this.clip) does = () => this.paste(this.mouse && this.hall ? this.hall.floor(...this.mouse, 0) : undefined);
      else if (cmd && key === 'd' && t) does = () => this.twice(t);
      else if (cmd) return;
      else if (key === 'r' && t) does = () => this.spin(t);
      else if (way) does = () => { const k = e.shiftKey ? 2 : e.altKey ? 0.1 : 0.5; if (t) this.nudge(t, way[0] * k, way[1] * k); else { this.rush.x += way[0] * 3; this.rush.z += way[1] * 3; } };
      else if (key === 'tab' && document.activeElement?.tagName !== 'BUTTON') does = () => { const all = this.things(), i = all.findIndex((o) => o.id === this.at), o = all[(i + (e.shiftKey ? all.length - 1 : 1) + +(i < 0 && e.shiftKey)) % all.length]; this.at = o.id; Object.assign(this.cam, { x: o.x, z: o.z, d: Math.min(this.cam.d, 45) }); this.show(); };
      else if ((key === 'delete' || key === 'backspace') && t && this.loose(t)) does = () => this.drop(t);
      else if (key === '=' || key === '+') does = () => this.zoom(0.85); else if (key === '-') does = () => this.zoom(1.18);
      else if (key === 'escape') does = () => { this.menu.hidden = true; this.at = null; this.show(); };
      else if (document.activeElement?.tagName === 'BUTTON' && (key === 'enter' || key === ' ' || key === 'tab')) return void e.stopImmediatePropagation();
      e.stopImmediatePropagation();
      if (does) { e.preventDefault(); does(); }
    }, true);
    addEventListener('resize', () => { this.cam.d = Math.min(this.cam.d, this.whole()); });
  }
  /** Several steps with the arrows in a row are one change. */
  private nudged = '';
  private nudge(t: Thing, x: number, z: number): void {
    const was = JSON.stringify(this.layout), run = this.nudged === t.id;
    this.put(t.id, t.x + x, t.z + z);
    if (JSON.stringify(this.layout) === was) return;
    if (!run) { this.back.push(was); this.ahead = []; }
    this.fresh(); this.nudged = t.id;
  }
  /** Lets go of it. */
  private let(keep: boolean): void {
    const p = this.pull; if (!p) return;
    this.pull = null; this.lines = [];
    if (!p.moved) return;
    if (!keep) { this.layout = JSON.parse(this.was); return this.fresh(); }
    this.settle(this.was);
  }

  // ---- the picture ----
  draw(hall: Hall, dt: number): void {
    if (this.hall !== hall) { this.hall = hall; hall.stage.reach(1, 900); this.judge(); this.show(); }
    if (this.cam.d <= 0) { const v = this.view(); this.most = v.d; const most = innerWidth < innerHeight ? D * 1.4 : W * 1.5, near = !!this.cam.d && v.d > most; Object.assign(this.cam, { x: W / 2, z: near ? D * 0.6 : v.z, d: near ? most : v.d }); } // Closer than all of it, it looks at the middle.
    this.glide(dt);
    hall.free = { ...this.cam };
    hall.draw(Math.min(0.1, dt));
    const c = this.ink, k = Math.min(2, devicePixelRatio || 1), [w, h] = [innerWidth, innerHeight];
    if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
    // What is drawn over it is only drawn again when it is another picture.
    const same = JSON.stringify([this.cam, w, h, k, this.at, this.over, this.rim, this.lines, this.side, this.pull, this.changes, [...this.bad]]);
    if (same === this.same) return;
    this.same = same;
    const g = c.getContext('2d')!; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h);
    const path = (pts: [number, number, number][]) => { const at = pts.map((p) => hall.stage.spot(...p)); if (at.some((p) => !p)) return false; g.beginPath(); at.forEach((p, i) => (i ? g.lineTo(...p!) : g.moveTo(...p!))); return true; };
    const all = this.things();
    for (const l of this.lines) {
      const y = 0.05;
      if (!path(l.x !== undefined ? [[l.x, y, 0], [l.x, y, D]] : [[0, y, l.z!], [W, y, l.z!]])) continue;
      g.setLineDash([8, 6]); g.lineWidth = 2; g.strokeStyle = '#7ff0ff'; g.stroke(); g.setLineDash([]);
    }
    const rim = this.side?.side ?? this.rim;
    if (rim && path(this.ends(rim).map(([x, z]) => [x, foot(rim) + 0.1, z]))) { g.lineWidth = 9; g.strokeStyle = '#1d0f22'; g.stroke(); g.lineWidth = 5; g.strokeStyle = '#7ff0ff'; g.stroke(); }
    if (this.side) {
      const { side, to } = this.side, long = side === 'west' || side === 'east' ? [W + 2 * (side === 'west' ? -to : to - W), D] : [W, side === 'north' ? D - to : to];
      if (path(this.ends(side, { west: MID - RINGS[2].x + to, east: MID + RINGS[2].x + to - W, north: MIDZ - RINGS[2].z + to, south: to - 0.6 }[side]).map(([x, z]) => [x, foot(side) + 0.1, z]))) { g.setLineDash([12, 8]); g.lineWidth = 5; g.strokeStyle = '#ffd23f'; g.stroke(); g.setLineDash([]); }
      const text = `${round(long[0])} × ${round(long[1])}`; g.font = '700 24px system-ui, sans-serif'; const wide = g.measureText(text).width + 28; g.fillStyle = '#1d0f22'; g.fillRect(w / 2 - wide / 2, h / 2 - 22, wide, 44); g.fillStyle = '#ffd23f'; g.fillText(text, w / 2 - wide / 2 + 14, h / 2 + 9);
    }
    for (const t of all) {
      const on = t.id === this.at, bad = this.bad.has(t.id) && !this.pull;
      if (!on && !bad && t.id !== this.over) continue;
      const y = lift(t.x, t.z) + 0.06, [a, b, m, n] = [t.x - t.w / 2, t.x + t.w / 2, t.z - t.d / 2, t.z + t.d / 2];
      if (!path([[a, y, m], [b, y, m], [b, y, n], [a, y, n]])) continue;
      g.closePath();
      g.fillStyle = bad ? '#ff3b4a55' : on ? '#ffd23f44' : '#ffffff22'; g.fill();
      g.lineWidth = on ? 6 : 4; g.strokeStyle = '#1d0f22'; g.stroke(); g.lineWidth = on ? 3 : 2; g.strokeStyle = bad ? '#ff5a66' : on ? '#ffd23f' : '#fff'; g.stroke();
      if (t.id !== this.over && !on) continue;
      const top = hall.stage.spot(t.x, y + t.h, t.z - (t.kind !== 'place' || t.turn ? 0 : t.d / 2)); if (!top) continue;
      g.font = '700 18px system-ui, "PingFang SC", "Noto Sans SC", sans-serif'; const wide = g.measureText(t.name).width + 18, [lx, ly] = [Math.max(4, Math.min(w - wide - 4, top[0] - wide / 2)), Math.max(70, top[1] - 34)];
      g.fillStyle = '#1d0f22'; g.fillRect(lx, ly, wide, 30); g.fillStyle = on ? '#ffd23f' : '#ffe9c7'; g.fillText(t.name, lx + 9, ly + 22);
    }
  }
}
