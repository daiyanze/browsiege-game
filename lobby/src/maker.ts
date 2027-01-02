// Arranging one's own hall: one drags what stands in it, puts up plants and decor, chooses carpets and light and how large the
// house is, and walks about in it. By mouse, finger, keys and gamepad. What comes of it is kept in keeps.ts and sent as a seed
// (hall/seed.ts). The hall for all is made with it too: `bun lobby/tools/seed.mjs` turns a seed into hall/layout.json.
import type { Nudges, Pad, PadButton } from '../../shared/engine';
import { picture, shine, yarns, type Addons } from './addons';
import { TILT, type Hall } from './hall/hall';
import { MADE, MOST_MADE, glowNo, weaveNo } from './hall/made';
import { ATRIUM, BASE, D, DECOR, DECOR_SIZES, END, LEVELS, LOOK, LOOKS, MID, MIDZ, PILLARS, PLACES, RINGS, ROOM, STAIRS, VACANT, W, arrange, cut, flat, indoors, part, lift, roomFor, sizeOf, type House, type Layout, type Rect, type Turn } from './hall/plan';
import { MOST, seedOf } from './hall/seed';
import { maker, type MakerKey } from './maker-words';
import type { Item, ToolHall } from './mods';
import { cup } from './hall/art';
import type { Own } from './own/own';
import { fine } from './own/page';
import { GOODS, STAGES, mostOf } from './own/sim';
import { own } from './own/words';

type Kind = 'place' | 'decor' | 'pillar' | 'fountain';
/** Something that can be moved. `x` and `z` are its middle, `h` is how high it can be taken hold of, `n` its number among its like. */
interface Thing extends Rect { id: string; name: string; h: number; kind: Kind; of: string; turn: Turn; k: number; n: number }
/** What can be put somewhere, or has been copied. */
interface Piece { kind: Kind; of: string; turn: Turn; k: number }
/** The tiles on every page of the tray. art/decor.webp has a picture of each but the last page, in this order: `bun lobby/tools/decor.mjs` makes it. */
export const TRAY = {
  place: ['free', 'sofa', 'sofa2'],
  green: ['palm', 'ball', 'cactus', 'fern', 'flowers', 'hedge', 'tree'],
  decor: ['bench', 'lamp', 'ropes', 'stand', 'tank', 'statue', 'divider', 'rug', 'pillar'],
  look: [...Array.from({ length: LOOKS.carpet }, (_, i) => `carpet${i}`), ...Array.from({ length: LOOKS.light }, (_, i) => `light${i}`)],
} as const;
type Tab = keyof typeof TRAY | 'game' | 'goods' | 'mod';
const FREE: Tab[] = ['place', 'green', 'decor', 'look'];
/** In a shop of one's own one buys: first the games, and then what goes with them. */
const SHOP: Tab[] = ['game', 'goods', 'green', 'decor', 'look'];
const GOODIES = ['snack', 'bar', 'gifts', 'spring', 'sofa', 'sofa2'], STANDS = ['snack', 'bar', 'gifts', 'spring'];
const TABS: Tab[] = [...FREE, 'game', 'goods', 'mod'];
/** The keys and the buttons of the gamepad for what one can do here, and what is printed on the key. Two of them do one thing with nothing in hand and another with something. */
export const MAKE: Record<string, [code: string, cap: string, button: PadButton]> = {
  turn: ['KeyR', 'R', 'west'], twice: ['KeyC', 'C', 'north'], drop: ['Delete', 'Del', 'l3'], bigger: ['BracketRight', ']', 'up'], smaller: ['BracketLeft', '[', 'down'],
  undo: ['KeyZ', 'Z', 'left'], redo: ['KeyX', 'X', 'right'], seeds: ['KeyG', 'G', 'view'], walk: ['KeyT', 'T', 'r3'], open: ['KeyF', 'F', 'menu'], check: ['KeyV', 'V', 'up'],
};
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
const round = (n: number): number => Math.round(n * 10) / 10;
const copy = <T>(o: T): T => JSON.parse(JSON.stringify(o));
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const WAYS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], KeyW: [0, -1], KeyS: [0, 1] };

export interface Asks {
  pad: Pad; nudges: Nudges;
  /** What a game or a desk is called. */ named(id: string): string; /** All games there are, those of a kind beside each other, and their pictures. */ games: string[]; cover(id: string): string;
  say(text: string): void; sing(what: 'move' | 'pick' | 'back' | 'tick' | 'land'): void;
  /** Whether the page is in front, so that keys are for it. */ front(): boolean;
  /** Makes the hall anew, when the house has another size. */ rebuild(): void;
  /** It looks different now: this is its seed. */ changed(seed: string): void;
  walk(): void; seeds(): void; open(): void; leave(): void;
  /** The mods, where there can be any, and the page for them. */ addons: Addons | null; mods(): void;
}

export class Maker {
  /** One arranges the hall, or tries it out. Then the hall is the one in here. */
  active = false;
  /** The shop that is arranged, where everything has its price, or null for a hall, where nothing has. */
  shop: Own | null = null;
  private given = 0;
  /** Which page of the games. */
  private leaf = 0;
  layout: Layout = {};
  private tab: Tab = 'green';
  private back: string[] = [];
  private ahead: string[] = [];
  private cam = { x: MID, z: D / 2, d: -1 };
  private at: string | null = null;
  private over: string | null = null;
  /** What is being moved: where one took hold of it, from its middle, and where it stood. */
  private pull: { id: string; dx: number; dz: number; x: number; z: number; y: number; moved: boolean } | null = null;
  /** With the stick: where it would be exactly, and for how long the stick has been at rest. */
  private bear: { x: number; z: number; idle: number } | null = null;
  private lines: { x?: number; z?: number }[] = [];
  private bad = new Set<string>();
  /** Whether somebody could not get to a place. */
  private stuck = false;
  private seen = 0;
  /** The side of the house being dragged, or under the mouse, and where it would go. */
  private side: { side: Side; to: number; off: number } | null = null;
  private rim: Side | null = null;
  private clip: Piece | null = null;
  /** Where the mouse is, for what is pasted. */
  private mouse: [number, number] | null = null;
  /** Keys or a gamepad came last: then there is a cross in the middle that takes hold. */
  private keyed = false;
  /** The size of the house as it is built. */
  private built = '';
  private fingers = new Map<number, [number, number]>();
  private pinch = 0;
  private hall: Hall | null = null;
  private el = $('makeField');
  private ink = $<HTMLCanvasElement>('makeInk');
  /** How much of the window the page covers below and above. */
  private foot = 200;
  private head = 70;
  /** What waits until the hall is there. */
  private then: (() => void) | null = null;
  private tiles: HTMLButtonElement[] = [];

  constructor(private asks: Asks) {
    for (const t of TABS) { const b = document.createElement('button'); b.onclick = () => { this.turnTab(t); b.blur(); }; $('makeTabs').append(b); }
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-tray]')) b.onclick = () => this.byTab(Number(b.dataset.tray));
    for (const id of [...Object.values(TRAY).flat(), ...STANDS, ...asks.games]) {
      const b = document.createElement('button'), pic = id.startsWith('carpet') || id.startsWith('light') ? swatch(id) : STANDS.includes(id) ? sketch(id) : document.createElement('i'), name = document.createElement('span'), i = [...TRAY.place, ...TRAY.green, ...TRAY.decor].indexOf(id as 'free');
      if (i >= 0) pic.style.backgroundPosition = `${(i / (PICTURES - 1)) * 100}% 0`;
      if (asks.games.includes(id)) pic.className = 'game';
      b.dataset.make = id; b.append(pic, name, document.createElement('em')); b.onclick = (e) => { this.take(id); if (e.detail) b.blur(); };
      this.tiles.push(b); $('makeTiles').append(b);
    }
    for (const k of Object.keys(MAKE)) for (const b of document.querySelectorAll<HTMLButtonElement>(`[data-makes=${k}]`)) b.onclick = () => { this.bring(); this.does(k); b.blur(); };
    new ResizeObserver(() => { const h = $('makeTray').offsetHeight; if (!h) return; this.foot = h; document.body.style.setProperty('--tray', `${h}px`); this.head = $('makeTop').offsetHeight + 12; if (this.cam.d > 0) this.cam.d = Math.min(this.cam.d, this.whole()); }).observe($('makeTray'));
    this.listen();
  }
  /** Starts with this hall. `then` runs when it stands and is looked through. */
  begin(l: Layout, then: (() => void) | null = null, shop: Own | null = null): void {
    this.shop = shop; this.given = 0; this.leaf = 0; if (!this.tabs.includes(this.tab)) this.tab = this.tabs[0]; if (shop && !shop.room.games.length) this.tab = 'game';
    this.active = true; this.layout = copy(l); this.back = []; this.ahead = []; this.at = this.over = null; this.then = then; this.hall = null; this.pull = this.bear = null;
    arrange(this.layout); this.strokes++; this.stood = this.stand(); this.cam = { x: MID, z: D / 2, d: -1 }; this.built = JSON.stringify(this.layout.house ?? null); this.show();
  }
  end(): void { this.bring(); this.active = false; this.hall = null; this.then = null; this.shop = null; }
  private get tabs(): Tab[] { const all = this.shop ? SHOP : FREE; return this.asks.addons ? [...all, 'mod'] : all; }
  private tray(t: Tab): readonly string[] { const { addons } = this.asks; return t === 'mod' ? (addons ? ['mods', ...(this.shop ? [] : addons.tools.map((o) => o.key)), ...addons.decor, ...addons.looks] : []) : t === 'game' ? this.asks.games : t === 'goods' ? GOODIES : TRAY[t]; }
  /** So many games fit into two rows of a phone, or one of a larger window. */
  private get fits(): number { return matchMedia('(max-width:760px) and (min-height:481px)').matches ? 10 : 11; }
  private get leaves(): number { return this.tab === 'game' || this.tab === 'mod' ? Math.ceil(this.tray(this.tab).length / this.fits) : 1; }
  /** Whether everybody gets everywhere. Only then the doors open. */
  get good(): boolean { return !this.stuck; }

  // ---- the page around it ----
  private turnTab(t: Tab): void { if (t === this.tab && this.leaves > 1) this.leaf = (this.leaf + 1) % this.leaves; else { this.leaf = 0; this.tab = t; } this.show(); }
  private byTab(by: number): void { this.asks.sing('move'); this.keyed = true;
    // First the pages of the games, and then on.
    if (this.leaf + by >= 0 && this.leaf + by < this.leaves) { this.leaf += by; this.show(); }
    else { const all = this.tabs; this.leaf = 0; this.tab = all[(all.indexOf(this.tab) + by + all.length) % all.length]; if (by < 0) this.leaf = this.leaves - 1; this.show(); }
    this.shown()[0].focus({ preventScroll: true }); }
  private shown(): HTMLButtonElement[] { return this.tiles.filter((b) => !b.hidden); }
  /** Whether one is at the tiles, by keys or gamepad. */
  private get inTray(): boolean { return $('makeTiles').contains(document.activeElement); }
  private byTile([x, y]: [number, number]): void {
    const all = this.shown(), i = all.indexOf(document.activeElement as HTMLButtonElement), cols = all.filter((b) => b.offsetTop === all[0].offsetTop).length, to = i + x + y * cols;
    if (y && !all[to]) { if (y < 0) all[i].blur(); return; }
    if (all[to]) { all[to].focus({ preventScroll: true }); this.asks.sing('move'); }
  }
  /** Puts up what a tile shows. */
  private take(id: string): void | false {
    this.bring(); this.asks.sing('pick');
    const { addons } = this.asks, weave = addons?.weave(id), glow = addons?.glow(id);
    if (id === 'mods') return this.asks.mods();
    if (id.startsWith('tool:')) return void this.use(id);
    if (weave) return this.pay(id, LOOK.carpet === weaveNo(weave)) && this.change(() => { this.layout.weave = weave; this.cost(id); });
    if (glow) return this.pay(id, LOOK.light === glowNo(glow)) && this.change(() => { this.layout.glow = glow; this.cost(id); });
    if (id.startsWith('carpet')) return this.pay(id, LOOK.carpet === Number(id.slice(6))) && this.change(() => { delete this.layout.weave; this.layout.carpet = Number(id.slice(6)); this.cost(id); });
    if (id.startsWith('light')) return this.pay(id, LOOK.light === Number(id.slice(5))) && this.change(() => { delete this.layout.glow; this.layout.light = Number(id.slice(5)); this.cost(id); });
    const kind: Kind = (TRAY.place as readonly string[]).includes(id) || GOODIES.includes(id) || this.asks.games.includes(id) ? 'place' : id === 'pillar' ? 'pillar' : 'decor';
    this.add({ kind, of: id, turn: 0, k: id === 'palm' ? 1.5 : 1 });
    if (this.keyed) (document.activeElement as HTMLElement | null)?.blur();
  }
  /** Whether one can have it: in a hall always, in a shop if there is the money and the room for it. Says what is missing. */
  private pay(id: string, has = false): boolean {
    const { shop } = this; if (!shop) return true; if (has) return false;
    const say = (text: string): false => { this.asks.sing('back'); this.asks.say(text); return false; }, n = (of: (id: string) => boolean): number => (this.layout.more ?? []).filter(([o]) => of(o)).length, good = GOODS[id];
    if (shop.zoneOf(id) && n((o) => !!shop.zoneOf(o)) >= shop.most) return say(own('most', { n: shop.most }));
    if (good?.from !== undefined && shop.stage < good.from) return say(own('later', { name: this.nameOf(id), stage: own(STAGES[good.from].id) }));
    if (n((o) => o === id) >= mostOf(id, shop.stage)) return say(own('mostOf', { name: this.nameOf(id), n: mostOf(id, shop.stage) }));
    const price = shop.price(id); return price <= shop.fund || say(own('dear', { n: fine(price - shop.fund, true) }));
  }
  /** Whether there is room for this much more out of mods. A few kinds of it have to do, and not too much of what is hard to draw. */
  private holds(more: string[]): boolean {
    const own = more.filter((k) => MADE.has(k)); if (!own.length) return true;
    const all = [...DECOR.map((p) => p.kind as string).filter((k) => MADE.has(k)), ...own];
    if (new Set(all).size > MOST_MADE.kinds) { this.asks.say(maker('madeKinds', { n: MOST_MADE.kinds })); return false; }
    if (all.reduce((n, k) => n + MADE.get(k)!.pieces, 0) > MOST_MADE.drawn) { this.asks.say(maker('madeMuch')); return false; }
    return true;
  }

  // ---- the tools of mods ----
  /** The brushes that are on. */
  private brushes = new Set<string>();
  private used = false;
  private hallFor(was: Item | null = null, now: Item | null = null): ToolHall {
    const t = this.thing(this.at), item = (o: { kind: string; x: number; z: number; w: number; d: number }, turn = 0, size = 1) => ({ kind: o.kind, x: round(o.x), z: round(o.z), turn, size, w: round(o.w), d: round(o.d) });
    const things = [...DECOR.map((p) => item(p, p.turn, p.k)), ...PILLARS.map((p) => item({ ...p, kind: 'pillar', w: 1.1, d: 1.1 }))];
    return { house: { w: W, d: D }, middle: MID, fountain: [ATRIUM.x, ATRIUM.z], things, at: t?.kind === 'decor' ? t.n : t?.kind === 'pillar' ? DECOR.length + t.n : -1, was, now };
  }
  /** A brush goes on or off, everything else is used at once. */
  private async use(key: string): Promise<void> {
    const { addons, say, sing } = this.asks, t = addons?.tools.find((o) => o.key === key); if (!addons || !t || this.used) return;
    if (t.brush) { if (!this.brushes.delete(key)) { this.brushes.add(key); this.stood = this.stand(); say(maker('brushOn', { name: t.name })); } return this.show(); }
    const was = JSON.stringify(this.layout), hall = this.hallFor(); this.used = true;
    const says = await addons.call(key, hall, MOST.decor).finally(() => { this.used = false; });
    // Somebody went on arranging meanwhile, or has left.
    if (!this.active || JSON.stringify(this.layout) !== was) return;
    if (!says) { sing('back'); return say(maker(says === null ? 'toolNone' : 'toolBad')); }
    if (this.obey(says, () => this.settle(was))) sing('land');
  }
  /** Does what a tool has answered. False if there is no room for it. */
  private obey({ add, take }: { add: Item[]; take: number[] }, then: () => void): boolean {
    if (DECOR.length + PILLARS.length + add.length - take.length > MOST.decor) { this.asks.say(maker('full', { n: MOST.decor })); return false; }
    if (!this.holds(add.map((p) => p.kind))) return false;
    const t = this.thing(this.at), n = DECOR.length, gone = new Set(take), deco = this.decor(), posts = this.pillars(), less = (from: number, to: number): number => take.filter((i) => i >= from && i < to).length;
    // What one holds stays the same one.
    if (t?.kind === 'decor') this.at = gone.has(t.n) ? null : `decor${t.n - less(0, t.n)}`; else if (t?.kind === 'pillar') this.at = gone.has(n + t.n) ? null : `pillar${t.n - less(n, n + t.n)}`;
    this.layout.decor = [...deco.filter((_, i) => !gone.has(i)), ...add.filter((p) => p.kind !== 'pillar').map((p): (typeof deco)[number] => [p.kind, p.x, p.z, p.turn, p.size])];
    this.layout.pillars = [...posts.filter((_, i) => !gone.has(n + i)), ...add.filter((p) => p.kind === 'pillar').map((p) => [p.x, p.z])];
    then(); return true;
  }
  /** All there was when the brushes last had their say. */
  private stood: Item[] = [];
  private strokes = 0;
  private stand(): Item[] { return this.hallFor().things.map(({ kind, x, z, turn, size }): Item => ({ kind, x, z, turn, size })); }
  /** Tells the brushes what has changed since, if it is one thing. What they do with it belongs to the same step back. */
  private async brush(): Promise<void> {
    const { addons } = this.asks; if (!this.brushes.size || !addons || this.shop) return;
    const mine = ++this.strokes, same = (a: Item, b: Item): boolean => a.kind === b.kind && a.x === b.x && a.z === b.z && a.turn === b.turn && a.size === b.size;
    for (const key of [...this.brushes]) {
      const now = this.stand(), was = this.stood.filter((o) => { const i = now.findIndex((p) => same(o, p)); if (i < 0) return true; now.splice(i, 1); return false; });
      if (was.length > 1 || now.length > 1 || was.length + now.length === 0) break;
      const says = await addons.call(key, this.hallFor(was[0] ?? null, now[0] ?? null), MOST.decor);
      // It went on meanwhile. Then the next one tells them of all of it.
      if (mine !== this.strokes || !this.active) return;
      const run = !!this.nudged;
      if (says === undefined) { this.brushes.delete(key); this.asks.say(maker('toolBad')); this.show(); } else if (says) this.obey(says, () => { this.fresh(); if (run) this.nudged = this.at ?? ''; });
    }
    this.stood = this.stand();
  }
  private cost(id: string, back = false): void { if (this.shop) this.layout.paid = (this.layout.paid ?? 0) + (back ? -this.shop.back(id) : this.shop.price(id)); }
  /** What a button, a key or the gamepad asks for. */
  private does(what: string): void {
    const t = this.thing(this.at), { sing } = this.asks;
    if (what === 'undo') this.step(this.back, this.ahead); else if (what === 'redo') this.step(this.ahead, this.back);
    else if (this.shop && (what === 'seeds' || what === 'walk')) return;
    else if (what === 'seeds') this.asks.seeds(); else if (what === 'walk') this.asks.walk(); else if (what === 'check') this.next();
    else if (what === 'open') { if (this.stuck) { this.asks.say(this.shop ? own('blocked') : maker('mend')); sing('back'); this.next(); } else this.asks.open(); }
    else if (!t) return;
    else if (what === 'turn') { sing('tick'); this.spin(t); } else if (what === 'twice' && t.kind !== 'fountain' && t.of !== 'till') { sing('pick'); this.twice(t); } else if (what === 'drop' && this.loose(t)) { sing('back'); this.drop(t); }
    else if (t.kind === 'decor' && (what === 'bigger' || what === 'smaller')) { sing('tick'); this.grow(t, what === 'bigger' ? 0.2 : -0.2); }
  }
  /** Goes to the next of those that something is wrong with. */
  private next(): void {
    const all = this.things().filter((t) => this.bad.has(t.id)); if (!all.length) return;
    const t = all[this.seen++ % all.length]; this.at = t.id; this.cam.d = Math.min(this.cam.d, 55); this.goTo(t.x, t.z); this.show();
  }
  /** Enter, or the button of the gamepad that says yes: takes hold of what the cross is on, or lets go. */
  private grip(): void {
    this.bring(); this.keyed = true;
    if (this.at) { this.at = null; this.asks.sing('land'); } else { const t = this.hall && this.hit(...this.cross()); if (t) { this.at = t.id; this.asks.sing('pick'); } }
    this.show();
  }
  /** One step back: from the tiles, from what one holds, and then away from here. */
  private leave(): void {
    if (this.inTray) return (document.activeElement as HTMLElement).blur();
    this.bring(); if (this.at) { this.at = null; return this.show(); }
    this.asks.leave();
  }
  /** Where the cross is: in the middle of what the page leaves of the window. */
  private cross(): [number, number] { return [innerWidth / 2, (this.head + innerHeight - this.foot) / 2]; }
  private aim(): [number, number] { return this.hall ? this.hall.floor(...this.cross(), 0) : [this.cam.x, this.cam.z]; }
  private inView([x, y]: [number, number], by = 40): boolean { return x > by && x < innerWidth - by && y > this.head + by && y < innerHeight - this.foot - by; }
  /** Brings a spot to the cross. */
  private goTo(x: number, z: number): void {
    const h = this.hall; if (!h) return; this.halt(); h.free = { ...this.cam };
    const [a, b] = h.floor(...this.cross(), lift(x, z)); this.cam.x += x - a; this.cam.z += z - b; this.keep(); h.free = { ...this.cam };
  }
  private pan(x: number, z: number): void { this.cam.x += x; this.cam.z += z; this.keep(); }
  /** With the stick it goes along as with a mouse, and the hall is built again when it comes to rest. */
  private carry(x: number, z: number): void {
    const t = this.thing(this.at)!;
    if (!this.bear) { this.was = JSON.stringify(this.layout); this.pull = { id: t.id, dx: 0, dz: 0, x: t.x, z: t.z, y: lift(t.x, t.z), moved: true }; this.bear = { x: t.x, z: t.z, idle: 0 }; }
    const b = this.bear; b.idle = 0; b.x = Math.max(t.w / 2, Math.min(W - t.w / 2, b.x + x)); b.z = Math.max(t.d / 2, Math.min(D - t.d / 2, b.z + z));
    this.put(t.id, Math.round(b.x * 2) / 2, Math.round(b.z * 2) / 2); this.follow();
    const s = this.hall!.spot(b.x, b.z); if (s && !this.inView(s, 90)) this.pan(x, z);
  }
  /** Lets what the stick has moved stand where it is. */
  private bring(): void { if (!this.bear) return; this.bear = null; this.let(true); }
  /** The gamepad, once for every picture while the page is in front. */
  read(dt: number): void {
    const { pad, nudges } = this.asks; if (!pad.active || !this.hall) return;
    const { left: l, right: r } = pad, fast = dt * Math.max(8, this.cam.d * 0.55), zoom = pad.pull('r2') - pad.pull('l2');
    if (Math.abs(zoom) > 0.1) this.zoom(Math.exp(-zoom * dt * 1.8), ...this.cross());
    if (r.x || r.y) { this.keyed = true; this.pan(r.x * fast, r.y * fast); }
    if (this.inTray) { const way = nudges.read(dt); if (way) this.byTile(way); }
    else if (l.x || l.y) { this.keyed = true; if (this.at) this.carry(l.x * fast * 0.7, l.y * fast * 0.7); else this.pan(l.x * fast, l.y * fast); }
    else if (this.bear && (this.bear.idle += dt) > 0.25) this.bring();
    const press = (b: PadButton): boolean => pad.pressed(b);
    if (press(pad.yes)) { if (this.inTray) (document.activeElement as HTMLElement).click(); else this.grip(); return; }
    if (press(pad.no)) return this.leave();
    const by = +press('r1') - +press('l1'); if (by) return this.byTab(by);
    for (const [k, [, , b]] of Object.entries(MAKE)) {
      if (this.inTray && ['left', 'right', 'up', 'down'].includes(b)) continue;
      if ((k === 'bigger' || k === 'smaller') && !this.at) continue;
      if (k === 'check' && this.at) continue;
      if (press(b)) { this.keyed = true; this.bring(); return this.does(k); }
    }
    if (press('down') && !this.inTray) { this.keyed = true; this.shown()[0].focus({ preventScroll: true }); }
  }

  // ---- what there is ----
  private things(): Thing[] {
    return [
      ...[...PLACES.filter((p) => p.of !== 'exit'), ...VACANT].map((p, n): Thing => ({ kind: 'place', of: p.of, id: p.id, name: this.nameOf(p.of), x: p.x, z: p.z, w: p.w, d: p.d, turn: p.turn, k: 1, n, h: p.of.startsWith('sofa') ? 1.4 : p.of === 'bank' ? 1.9 : p.of === 'free' ? 3.6 : p.of === 'spring' ? 3 : p.of === 'wheel' ? 11 : p.of === 'scores' || p.of === 'gifts' ? 4.6 : ['bar', 'mirror', 'till', 'snack'].includes(p.of) ? 3.5 : 2.2 })),
      ...DECOR.map((p, n): Thing => ({ ...p, kind: 'decor', of: p.kind, id: `decor${n}`, name: this.nameOf(p.kind), n, h: (roomFor(p.kind)?.[2] ?? 1) * p.k })),
      ...PILLARS.map(({ x, z }, n): Thing => ({ kind: 'pillar', of: 'pillar', id: `pillar${n}`, name: maker('pillar'), x, z, w: 1.1, d: 1.1, h: 6.2, turn: 0, k: 1, n })),
      ...(ROOM ? [] : [{ kind: 'fountain', of: 'fountain', id: 'fountain', name: maker('fountain'), x: ATRIUM.x, z: ATRIUM.z, w: 7.4, d: 7.4, h: 3, turn: 0, k: 1, n: 0 } satisfies Thing]),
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
  private change(does: () => void): void { const was = JSON.stringify(this.layout); does(); this.settle(was); }
  /** After a change: builds the hall again, keeps it, and says what is wrong with it. `was` is the layout before. */
  private settle(was: string): void {
    if (JSON.stringify(this.layout) !== was) { this.back.push(was); this.ahead = []; if (this.back.length > 200) this.back.shift(); }
    this.fresh(); void this.brush();
  }
  private fresh(): void {
    this.nudged = ''; const l = this.layout, kinds = new Set(l.decor?.map((p) => p[0]).filter((k) => MADE.has(k)));
    // What comes from a mod goes along with the hall, and nothing that is not there any more.
    if (kinds.size) l.made = [...kinds].map((k) => { const { name, paint, parts } = MADE.get(k)!; return { name, paint, parts }; }); else delete l.made;
    arrange(l);
    if (this.shop) { const { paid = 0, ...l } = this.layout; this.shop.arranged(copy(l), paid - this.given); this.given = paid; } else this.asks.changed(seedOf());
    // A house of another size needs another floor, so the whole hall is made anew.
    const house = JSON.stringify(this.layout.house ?? null);
    if (house !== this.built) { this.built = house; this.asks.rebuild(); } else this.hall?.again();
    this.judge(); this.show();
  }
  private step(from: string[], to: string[]): void {
    const l = from.pop(); if (l === undefined) return;
    to.push(JSON.stringify(this.layout)); this.layout = JSON.parse(l); this.asks.sing('tick'); this.fresh(); this.strokes++; this.stood = this.stand();
  }
  /** Puts one more there, or as near to it as there is room, and takes hold of it. */
  private add(p: Piece, at: [number, number] = this.aim(), exact = false): void {
    const deco = p.kind !== 'place'; if (deco ? DECOR.length + PILLARS.length >= MOST.decor : PLACES.length + VACANT.length >= MOST.places) return this.asks.say(maker('full', { n: deco ? MOST.decor : MOST.places }));
    if (!this.pay(p.of) || !this.holds([p.of])) return;
    const size = p.kind === 'decor' ? roomFor(p.of)! : p.kind === 'pillar' ? [1.1, 1.1] : this.size(p.of), [w, d] = (p.turn & 1 ? [size[1], size[0]] : size).map((n) => n * p.k), all = this.things().filter((t) => !flat(t.of));
    const fits = (x: number, z: number) => x > w / 2 && x < W - w / 2 && z > d / 2 && z < D - d / 2 && even({ x, z, w: w + 0.6, d: d + 0.6 }) && !STAIRS.some((s) => meets({ x, z, w, d }, { x: s.x + s.w / 2, z: s.z + s.d / 2, w: s.w, d: s.d + 3 })) && !all.some((t) => meets(t, { x, z, w: w + 0.6, d: d + 0.6 }));
    let [x, z] = at.map((n) => Math.round(n * 2) / 2);
    if (!exact || !fits(x, z)) search: for (let far = 0; far < 60; far += 1) for (let i = 0; i < Math.max(1, far * 6); i++) { const a = (i / Math.max(1, far * 6)) * Math.PI * 2, u = Math.round((at[0] + Math.cos(a) * far) * 2) / 2, v = Math.round((at[1] + Math.sin(a) * far) * 2) / 2; if (fits(u, v)) { x = u; z = v; break search; } }
    this.change(() => {
      this.cost(p.of);
      if (p.kind === 'decor') { const l = this.decor(); this.at = `decor${l.length}`; l.push([p.of, x, z, p.turn, p.k]); }
      else if (p.kind === 'pillar') { const l = this.pillars(); this.at = `pillar${l.length}`; l.push([x, z]); }
      else { const l = (this.layout.more ??= []); this.at = `${p.of}~${l.length}`; l.push([p.of, x, z, p.turn]); }
    });
    // It may have found room outside of the picture.
    const s = this.hall?.spot(x, z); if (s && !this.inView(s)) this.goTo(x, z);
  }
  /** How large a place of that kind is. */
  private size(of: string): [number, number] { const p = [...PLACES, ...VACANT].find((o) => o.of === of); return p ? (p.turn & 1 ? [p.d, p.w] : [p.w, p.d]) : sizeOf(of); }
  private copy(t: Thing): void { if (t.kind === 'fountain') return; this.clip = { kind: t.kind, of: t.of, turn: t.turn, k: t.k }; this.show(); }
  private paste(at?: [number, number]): void { if (this.clip) this.add(this.clip, at, !!at); }
  private twice(t: Thing): void { this.copy(t); this.add(this.clip!, [t.x + t.w + 0.8, t.z], true); }
  private spin(t: Thing): void { if (t.kind === 'place' || t.kind === 'decor') this.change(() => this.put(t.id, t.x, t.z, ((t.turn + 1) % 4) as Turn)); }
  private grow(t: Thing, by: number): void { this.change(() => { this.decor()[t.n][4] = round(Math.max(0.5, Math.min(2.5, t.k + by))); }); }
  /** A game or a service that there is only one of stays. */
  private loose(t: Thing): boolean { return t.kind === 'decor' || t.kind === 'pillar' || (t.id.includes('~') && t.of !== 'till') || t.of === 'free' || t.of.startsWith('sofa'); }
  private drop(t: Thing): void {
    if (this.shop) this.asks.say(own('sold', { n: fine(this.shop.back(t.of)) }));
    this.change(() => {
      this.at = null; this.cost(t.of, true);
      if (t.kind === 'decor') this.decor().splice(t.n, 1); else if (t.kind === 'pillar') this.pillars().splice(t.n, 1);
      else if (t.id.includes('~')) this.layout.more!.splice(+t.id.split('~')[1], 1); else (this.layout.gone ??= []).push(t.id);
    });
  }

  // ---- the size of the house ----
  /** How far a side can go. It is never smaller than usual, or there is no room for all that the gallery carries. */
  private reach(side: Side, to: number): number {
    const wide = (W - BASE.w) / 2, far = MIDZ - (BASE.d - BASE.near), near = D - MIDZ - BASE.near;
    const [a, b] = { west: [(W - MOST.house) / 2, wide], east: [W - wide, W + (MOST.house - W) / 2], north: [D - MOST.house, far], south: [D - near, MOST.house] }[side];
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
    const rim = ROOM ? null : this.brim(px, py); if (rim) return [rim, null];
    const t = this.hit(px, py); if (t) return [null, t];
    if (!ROOM) for (const side of SIDES) {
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
  private nameOf(of: string): string { return MADE.has(of) ? this.asks.addons?.nameOf(of) ?? MADE.get(of)!.name : of === 'free' || of.startsWith('sofa') || Object.hasOwn(DECOR_SIZES, of) ? maker(of as MakerKey) : this.asks.named(of); }
  /** What overlaps, stands in the way of the stairs, half on the gallery, or cannot be reached. */
  private same = '';
  private changes = 0;
  private said: string[] = [];
  private judge(): void {
    this.changes++;
    const all = this.things().filter((t) => !flat(t.of)), said: string[] = (this.said = []), bad = (this.bad = new Set<string>()), lost = cut();
    for (const p of lost) { bad.add(p.id); said.push(maker('cut', { a: this.nameOf(p.of) })); }
    this.stuck = lost.length > 0;
    all.forEach((a, i) => { for (let j = i + 1; j < all.length; j++) if (meets(a, all[j])) { bad.add(a.id).add(all[j].id); said.push(maker('overlap', { a: a.name, b: all[j].name })); } });
    for (const a of all) {
      if (STAIRS.some((s) => meets(a, { x: s.x + s.w / 2, z: s.z + s.d / 2, w: s.w, d: s.d + 1 }))) { bad.add(a.id); said.push(maker('stairs', { a: a.name })); }
      else if (!even(a, LEAN)) { bad.add(a.id); said.push(maker(indoors(a.x, a.z) ? 'half' : 'out', { a: a.name })); }
    }
  }
  /** Everything on the page that says how it is now, in the language there is now. */
  show(): void {
    if (!this.active) return;
    const t = this.thing(this.at); this.changes++;
    TABS.forEach((k, i) => { const b = $('makeTabs').children[i]; (b as HTMLElement).hidden = !this.tabs.includes(k); (b as HTMLElement).style.order = String(this.tabs.indexOf(k)); b.textContent = (k === 'game' || k === 'goods' ? own(`tab_${k}`) : maker(`tab_${k}`)) + ((k === 'game' || k === 'mod') && k === this.tab && this.leaves > 1 ? ` ${this.leaf + 1}/${this.leaves}` : ''); b.setAttribute('aria-pressed', String(k === this.tab)); });
    this.leaf = Math.min(this.leaf, this.leaves - 1);
    if (this.tab === 'mod') this.more();
    const now = this.tab === 'game' || this.tab === 'mod' ? this.tray(this.tab).slice(this.leaf * this.fits, (this.leaf + 1) * this.fits) : this.tray(this.tab), { shop } = this;
    for (const b of this.tiles) { const id = b.dataset.make!; b.hidden = !now.includes(id); if (b.hidden) continue; const pic = b.firstElementChild as HTMLElement; if (pic.className === 'game') pic.style.backgroundImage = `url(${this.asks.cover(id)})`;
      if (this.tab === 'mod') { b.children[1].textContent = id === 'mods' ? maker('modsTile') : this.asks.addons!.nameOf(id); b.children[2].textContent = shop && id !== 'mods' ? fine(shop.price(id)) : ''; const on = this.worn(id); if (on === null) b.removeAttribute('aria-pressed'); else b.setAttribute('aria-pressed', String(on)); b.classList.toggle('dear', !!shop && id !== 'mods' && shop.price(id) > shop.fund); continue; }
      b.children[1].textContent = id in DECOR_SIZES || (TRAY.place as readonly string[]).includes(id) || this.tab === 'look' || id === 'pillar' ? maker(id as MakerKey) : id === 'gifts' ? own('giftsTile') : this.nameOf(id);
      b.children[2].textContent = shop ? fine(shop.price(id)) : ''; b.classList.toggle('dear', !!shop && shop.price(id) > shop.fund); if (this.tab === 'look') b.setAttribute('aria-pressed', String(id === `carpet${LOOK.carpet}` || id === `light${LOOK.light}`)); }
    $('makeTiles').dataset.tab = this.tab;
    $('makeSide').hidden = !t;
    const off: Record<string, boolean> = { undo: !this.back.length, redo: !this.ahead.length, turn: !t || t.kind === 'pillar' || t.kind === 'fountain', twice: !t || t.kind === 'fountain' || t.of === 'till', drop: !t || !this.loose(t), bigger: t?.kind !== 'decor', smaller: t?.kind !== 'decor' };
    for (const [k, no] of Object.entries(off)) for (const b of document.querySelectorAll<HTMLButtonElement>(`[data-makes=${k}]`)) { if (b.closest('#makeSide')) b.hidden = no; else b.classList.toggle('off', no); }
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-makes=seeds],[data-makes=walk],#makeSlot')) b.hidden = !!shop;
    document.querySelector('#makeTop h2')!.textContent = shop ? own(STAGES[shop.stage].id) : maker('title'); document.querySelector('[data-makes=open] span')!.textContent = shop ? own('ready') : maker('open');
    $('makeCount').classList.toggle('fund', !!shop);
    $('makeCount').textContent = shop ? `${own('fund')} ${fine(shop.fund)} · ${own('games')} ${shop.room.games.length} / ${shop.most}` : `${DECOR.length + PILLARS.length} / ${MOST.decor}`;
    const c = $('makeCheck'), n = this.said.length; c.classList.toggle('bad', n > 0); c.querySelector('span')!.textContent = n ? maker('wrong', { n }) : maker('fine');
    $('makeSaid').hidden = !n; $('makeSaid').textContent = this.said.slice(0, 2).join(' · ') + (n > 2 ? ` · +${n - 2}` : '');
  }

  /** Whether what a tile of a mod stands for is on, or null if that makes no sense. */
  private worn(id: string): boolean | null { const a = this.asks.addons!, w = a.weave(id), g = a.glow(id); return w ? LOOK.carpet === weaveNo(w) : g ? LOOK.light === glowNo(g) : a.tools.find((t) => t.key === id)?.brush ? this.brushes.has(id) : null; }
  /** Makes the tiles for what has come with mods, in their order. */
  private more(): void {
    const all = this.tray('mod'), a = this.asks.addons!;
    for (const id of all) if (!this.tiles.some((b) => b.dataset.make === id)) {
      const b = document.createElement('button'), e = id.startsWith('tool:') ? a.tools.find((t) => t.key === id)!.about : '';
      b.dataset.make = id; if (e) b.title = e; b.append(picture(id, a), document.createElement('span'), document.createElement('em')); b.onclick = (ev) => { this.take(id); if (ev.detail) b.blur(); };
      this.tiles.push(b);
    }
    // Those of the mod page are the last ones, in the order of the mods.
    const mine = this.tiles.filter((b) => all.includes(b.dataset.make!)).sort((x, y) => all.indexOf(x.dataset.make!) - all.indexOf(y.dataset.make!)), focus = document.activeElement;
    if (mine.some((b, i) => $('makeTiles').children[$('makeTiles').children.length - mine.length + i] !== b)) { this.tiles = [...this.tiles.filter((b) => !mine.includes(b)), ...mine]; $('makeTiles').append(...mine); if (mine.includes(focus as HTMLButtonElement)) (focus as HTMLElement).focus({ preventScroll: true }); }
  }
  /** Other mods are on now. */
  modded(): void { for (const k of this.brushes) if (!this.asks.addons?.tools.some((t) => t.key === k)) this.brushes.delete(k); this.show(); }

  // ---- the mouse, fingers and keys ----
  /** What is under a point: small things first, then what stands nearest, then the rugs. */
  private hit(px: number, py: number): Thing | null {
    const h = this.hall; if (!h) return null;
    let best: Thing | null = null, least = -Infinity;
    for (const t of this.things()) {
      const small = t.kind === 'decor' || t.kind === 'pillar', low = flat(t.of), back = small || t.turn ? t.z : t.z - t.d / 2 + 0.4, y = lift(t.x, t.z), wide = small ? t.w / 2 : Math.min(t.of === 'bar' ? 6.2 : t.id === 'fountain' ? 2.5 : 2.3, t.w / 2);
      const a = h.stage.spot(t.x - wide, y + t.h, back), b = h.stage.spot(t.x + wide, y, back), [gx, gz] = h.floor(px, py, y);
      const stands = !low && !!a && !!b && px > a[0] - 3 && px < b[0] + 3 && py > a[1] && py < b[1] + 3, lies = Math.abs(gx - t.x) < t.w / 2 && Math.abs(gz - t.z) < t.d / 2;
      const rank = stands ? (small ? 2000 : 1000) + t.z : lies ? (low ? 0 : t.z) : -Infinity;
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
    const k = Math.tan(Math.PI / 12), [s, c] = [Math.sin(TILT), Math.cos(TILT)], wide = k * (innerWidth / innerHeight), top = 1 - (2 * this.head) / innerHeight, low = -1 + (2 * (this.foot + 12)) / innerHeight;
    for (let d = 30; ; d += 2) for (let z = D * 0.3; z < D; z += 1) {
      const at = (x: number, y: number, v: number) => { const [dy, dz] = [y - 0.6 - s * d, v - z - c * d], far = -dy * s - dz * c; return [x / (far * wide), (dy * c - dz * s) / (far * k)]; };
      if (ROOM) { if ([at(W / 2 + 0.5, 5.6, 0), at(W / 2 + 0.5, 0, D)].every(([x, y]) => x < 0.97 && y < top && y > low) || d > 700) return { z, d }; continue; }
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
      this.bring(); this.keyed = false;
      el.setPointerCapture(e.pointerId); el.focus({ preventScroll: true });
      this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.fingers.size === 2) { this.let(false); this.side = null; const [a, b] = [...this.fingers.values()]; this.pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); return; }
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
      if (e.pointerType === 'mouse') { this.mouse = [e.clientX, e.clientY]; this.keyed = false; }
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
      if (!this.active || !this.asks.front() || e.isComposing) return;
      const t = this.thing(this.at), way = WAYS[e.code], cmd = e.ctrlKey || e.metaKey, code = e.code === 'Backspace' ? 'Delete' : e.code, key = e.key.toLowerCase(), act = Object.keys(MAKE).find((k) => MAKE[k][0] === code);
      let does: (() => void) | null = null;
      if (cmd && key === 'z') does = () => this.does(e.shiftKey ? 'redo' : 'undo'); else if (cmd && key === 'y') does = () => this.does('redo');
      else if (cmd && key === 'c' && t) does = () => this.copy(t);
      else if (cmd && key === 'v' && this.clip) does = () => this.paste(this.mouse && this.hall ? this.hall.floor(...this.mouse, 0) : undefined);
      else if (cmd) return;
      else if (key === 'escape') does = () => this.leave();
      else if (way && this.inTray) does = () => this.byTile(way);
      else if (way) does = () => { this.keyed = true; const k = e.shiftKey ? 2 : e.altKey ? 0.1 : 0.5; if (t) this.nudge(t, way[0] * k, way[1] * k); else { const far = Math.max(1.5, this.cam.d * 0.05); this.rush.x += way[0] * far; this.rush.z += way[1] * far; } };
      else if (key === 'tab') does = () => { const all = this.things(), i = all.findIndex((o) => o.id === this.at), o = all[(i + (e.shiftKey ? all.length - 1 : 1) + +(i < 0 && e.shiftKey)) % all.length]; this.keyed = true; this.at = o.id; this.cam.d = Math.min(this.cam.d, 45); this.goTo(o.x, o.z); this.show(); };
      else if (key === 'enter' || key === ' ') { if (document.activeElement instanceof HTMLButtonElement) return void e.stopImmediatePropagation(); if (!e.repeat) does = () => this.grip(); }
      else if (key === '=' || key === '+') does = () => this.zoom(0.85); else if (key === '-') does = () => this.zoom(1.18);
      else if (code === 'KeyQ' || code === 'KeyE') does = () => this.byTab(code === 'KeyE' ? 1 : -1);
      else if (/^Digit\d$/.test(code)) does = () => { this.keyed = true; const b = this.shown()[(Number(code.slice(5)) + 9) % 10]; if (b) this.take(b.dataset.make!); };
      else if (act) does = () => this.does(act);
      e.stopImmediatePropagation();
      if (does) { e.preventDefault(); this.bring(); does(); }
    }, true);
    addEventListener('resize', () => { if (this.active && this.cam.d > 0) this.cam.d = Math.min(this.cam.d, this.whole()); });
  }
  /** Several steps with the arrows in a row are one change. */
  private nudged = '';
  private nudge(t: Thing, x: number, z: number): void {
    const was = JSON.stringify(this.layout), run = this.nudged === t.id;
    this.put(t.id, t.x + x, t.z + z);
    if (JSON.stringify(this.layout) === was) return;
    if (!run) { this.back.push(was); this.ahead = []; }
    this.fresh(); this.nudged = t.id; void this.brush();
    const o = this.thing(t.id)!, s = this.hall?.spot(o.x, o.z); if (s && !this.inView(s, 80)) this.pan(x, z);
  }
  /** Lets go of it. */
  private let(keep: boolean): void {
    const p = this.pull; if (!p) return;
    this.pull = null; this.lines = [];
    if (!p.moved) return;
    if (!keep) { this.layout = JSON.parse(this.was); return this.fresh(); }
    this.settle(this.was);
  }

  /** Where what one has hold of is in the window, for tests and for lobby/tools/decor.mjs. */
  box(): { id: string; x: number; y: number; w: number; h: number } | null {
    const t = this.thing(this.at), h = this.hall; if (!t || !h) return null;
    const y = lift(t.x, t.z), at = [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [0, t.h].map((up) => h.stage.spot(t.x + (i * t.w) / 2, y + up, t.z + (j * t.d) / 2)))).filter((p) => !!p), xs = at.map((p) => p[0]), ys = at.map((p) => p[1]), [l, o] = [Math.min(...xs), Math.min(...ys)];
    return { id: t.id, x: l, y: o, w: Math.max(...xs) - l, h: Math.max(...ys) - o };
  }

  // ---- the picture ----
  draw(hall: Hall, dt: number): void {
    if (this.hall !== hall) { this.hall = hall; hall.stage.reach(1, 900); this.judge(); this.show(); const then = this.then; this.then = null; then?.(); }
    if (this.keyed) this.over = this.at ? null : this.hit(...this.cross())?.id ?? null;
    if (this.cam.d <= 0) { const v = this.view(); this.most = v.d; const most = ROOM ? (innerWidth < innerHeight ? 60 : 200) : innerWidth < innerHeight ? D * 1.4 : W * 1.5, near = !!this.cam.d && v.d > most; Object.assign(this.cam, { x: W / 2, z: near ? D * 0.6 : v.z, d: near ? most : v.d }); } // Closer than all of it, it looks at the middle.
    this.glide(dt);
    hall.free = { ...this.cam };
    hall.draw(Math.min(0.1, dt));
    const c = this.ink, k = Math.min(2, devicePixelRatio || 1), [w, h] = [innerWidth, innerHeight];
    if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
    // What is drawn over it is only drawn again when it is another picture.
    const same = JSON.stringify([this.cam, w, h, k, this.at, this.over, this.rim, this.lines, this.side, this.pull, this.changes, this.keyed, this.foot, [...this.bad]]);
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
      g.font = '700 18px system-ui, "PingFang SC", "Noto Sans SC", sans-serif'; const wide = g.measureText(t.name).width + 18, [lx, ly] = [Math.max(4, Math.min(w - wide - 4, top[0] - wide / 2)), Math.max(this.head, top[1] - 34)];
      g.fillStyle = '#1d0f22'; g.fillRect(lx, ly, wide, 30); g.fillStyle = on ? '#ffd23f' : '#ffe9c7'; g.fillText(t.name, lx + 9, ly + 22);
    }
    // Where a key or the gamepad takes hold.
    if (this.keyed && !this.at) { const [x, y] = this.cross(); for (const [l, q] of [[8, '#1d0f22'], [4, '#ffd23f']] as [number, string][]) { g.lineWidth = l; g.strokeStyle = q; g.beginPath(); g.moveTo(x - 16, y); g.lineTo(x - 5, y); g.moveTo(x + 5, y); g.lineTo(x + 16, y); g.moveTo(x, y - 16); g.lineTo(x, y - 5); g.moveTo(x, y + 5); g.lineTo(x, y + 16); g.stroke(); } }
  }
}

/** How many pictures art/decor.webp has, side by side. */
const PICTURES = TRAY.place.length + TRAY.green.length + TRAY.decor.length;
/** What is sold at a stand. */
function sketch(id: string): HTMLCanvasElement {
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = 180; c.height = 120; g.fillStyle = '#4a2c50'; g.fillRect(0, 0, 180, 120);
  if (id === 'bar') { [1, 2, 3].forEach((n, i) => g.drawImage(cup(n), 18 + i * 50, 24, 54, 72)); return c; }
  const box = (c: string, x: number, y: number, w: number, h: number): void => { g.fillStyle = c; g.fillRect(x, y, w, h); }, round = (c: string, x: number, y: number, w: number, h: number): void => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, w, h, 0, 0, 7); g.fill(); };
  if (id === 'gifts') { for (const [x, y, k, a, b] of [[30, 50, 1, '#ff8fc7', '#fff6e2'], [98, 34, 1.3, '#4fa3ff', '#ffd23f']] as [number, number, number, string, string][]) { box(a, x, y, 48 * k, 50 * k); box(b, x + 19 * k, y, 10 * k, 50 * k); box(b, x - 3, y, 54 * k, 11 * k); round(b, x + 15 * k, y - 6, 9 * k, 7 * k); round(b, x + 33 * k, y - 6, 9 * k, 7 * k); } return c; }
  if (id === 'spring') { round('#efe2cb', 90, 92, 62, 20); round('#6cc6e4', 90, 88, 54, 15); box('#efe2cb', 80, 54, 20, 36); round('#e3b04f', 90, 56, 34, 11); round('#8adcf2', 90, 53, 29, 8); box('#efe2cb', 85, 30, 10, 22); round('#a8e8f8', 90, 30, 14, 5); for (let i = 0; i < 10; i++) round('#e2f8ff', 46 + i * 9.8, 34 + Math.abs(i - 4.5) * 5, 3, 4.5); return c; }
  for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#fff6e2' : '#e8483f'; g.beginPath(); g.moveTo(54 + i * 12, 46); g.lineTo(66 + i * 12, 46); g.lineTo(64 + i * 9, 108); g.lineTo(55 + i * 9, 108); g.fill(); }
  for (let i = 0; i < 14; i++) { g.fillStyle = i % 3 ? '#fffbe8' : '#ffe9a8'; g.beginPath(); g.arc(58 + (i % 7) * 11 - (i > 6 ? 3 : 0), i > 6 ? 30 : 42, 9, 0, 7); g.fill(); }
  return c;
}
/** A piece of the carpet, or the light as it falls. */
function swatch(id: string): HTMLCanvasElement {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, i = Number(id.at(-1)); c.width = 180; c.height = 120;
  if (id.startsWith('carpet')) yarns(g, i); else shine(g, i);
  return c;
}
