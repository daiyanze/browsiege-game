// The mods for one's own hall: which there are, which of them are on, the page for that, and the frames that those with a script
// run in. What they bring goes to the maker (maker.ts), and how they are looked at is in mods.ts.
import { FRAME, SAMPLES } from 'virtual:hall-mods';
import { keep, kept } from '../../shared/engine';
import { ModFileError, ModFrame, modFile, readModFile, textIn, type Fault, type Problem, type Texts } from '../../shared/engine/mods';
import { carpets } from './hall/art';
import { lights } from './hall/hall';
import { MADE, glowNo, know, piecesOf, reachOf, weaveNo, type Made } from './hall/made';
import { DECOR_SIZES } from './hall/plan';
import { maker } from './maker-words';
import { broughtBy, heard, hearMod, readMod, type Brought, type Item, type ToolHall } from './mods';
import { prefs } from './prefs';
import { carpet } from '../../shared/content/carpet';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
/** How many of one's own there can be, and how large. */
const OWN = 8, LARGE = 100_000;
/** Seconds that a tool may take. */
const WAIT = 4;

/** One file, and what has come of it. `own` ones have been brought by whoever plays, the others are the samples. */
interface Addon { file: string; text: string; own: boolean; on: boolean; brings: Brought | null; fault: string; frame: ModFrame | null; /** It has not answered a question in time. */ slow: boolean; asks: Map<number, (did: unknown) => void> }
export interface Asks { say(text: string): void; sing(what: 'move' | 'pick' | 'back' | 'tick' | 'win'): void; /** Something is on or off now, or has arrived. */ changed(): void }
/** A tool of a mod that is on. */
export interface Tool { key: string; name: string; about: string; brush: boolean }

export class Addons {
  private all: Addon[] = [];
  private sel = 0;
  private sure = -1;
  private tiles: HTMLButtonElement[] = [];
  /** Whether one arranges a hall, or is on the page: only then something runs. */
  private busy = new Set<'make' | 'page'>();
  private n = 0;
  constructor(private asks: Asks) {
    const was = kept('hall-mods') as { off?: unknown; own?: unknown }, off = Array.isArray(was.off) ? was.off : [];
    for (const { file, text } of SAMPLES) this.all.push(this.fresh(file, text, false, !off.includes(file)));
    for (const o of Array.isArray(was.own) ? was.own.slice(0, OWN) as { file?: unknown; text?: unknown; on?: unknown }[] : []) if (o && typeof o.file === 'string' && typeof o.text === 'string' && o.text.length <= LARGE) this.all.push(this.fresh(o.file.slice(0, 80), o.text, true, o.on === true));
    // Where a browser runs the frame together with the page an endless loop stops both. The next time it is off.
    const last = kept('hall-mod-busy') as { files?: unknown }; if (Array.isArray(last.files) && last.files.length) { for (const a of this.all) if (a.own && last.files.includes(a.file)) a.on = false; this.store(); keep('hall-mod-busy', {}); }
    $('addonDo').onclick = () => this.flip(); $('addonDrop').onclick = () => this.drop(); $('addonSave').onclick = () => this.save();
    const file = $<HTMLInputElement>('addonFile'); $('addonOpen').onclick = () => file.click();
    file.onchange = async () => { const f = file.files?.[0]; file.value = ''; if (f) await this.bring(f); };
  }
  private fresh(file: string, text: string, own: boolean, on: boolean): Addon { return { file, text, own, on, brings: null, fault: '', frame: null, slow: false, asks: new Map() }; }
  /** False if the browser has no room for it. */
  private store(): boolean {
    const has = { off: this.all.filter((a) => !a.own && !a.on).map((a) => a.file), own: this.all.filter((a) => a.own).map(({ file, text, on }) => ({ file, text, on })) };
    keep('hall-mods', has); return JSON.stringify(kept('hall-mods')) === JSON.stringify(has);
  }

  // ---- what runs ----
  begin(who: 'make' | 'page'): void { this.busy.add(who); for (const a of this.all) this.read(a); this.asks.changed(); }
  end(who: 'make' | 'page'): void { this.busy.delete(who); if (!this.busy.size) for (const a of this.all) this.halt(a); }
  private halt(a: Addon): void { this.wait(a, false); a.frame?.stop(); a.frame = null; a.slow = false; for (const f of a.asks.values()) f(null); a.asks.clear(); }
  /** Finds out what is in it. A script is asked in its frame, and goes on running there for its tools. */
  private read(a: Addon): void {
    const script = a.file.endsWith('.js');
    if (!script) { if (!a.brings && !a.fault) { const mod = readMod(a.text); if (Array.isArray(mod)) a.fault = told(mod); else this.take(a, mod); } return; }
    if (!a.on || a.fault) return this.halt(a);
    if (a.frame || !this.busy.size) return;
    this.wait(a, true);
    a.frame = new ModFrame($('addonFrames'), {
      // The games of the lobby are in frames as well, and go on being so.
      script: FRAME, mods: [modFile(a.file, a.text)], frames: ["'self'"], title: a.file,
      onSay: (said) => this.hear(a, said), onProblem: (p) => this.wrong(a, p),
    });
  }
  /** Notes which scripts of one's own have not answered yet. */
  private waits = new Set<string>();
  private wait(a: Addon, on: boolean): void { if (!a.own || this.waits.has(a.file) === on) return; if (on) this.waits.add(a.file); else this.waits.delete(a.file); keep('hall-mod-busy', { files: [...this.waits] }); }
  private take(a: Addon, mod: Parameters<typeof broughtBy>[0]): void {
    if (this.all.some((o) => o !== a && o.brings?.id === mod.id)) { a.fault = `id: another mod already has the id ${mod.id}`; return; }
    a.brings = broughtBy(mod, prefs.lang); for (const [, , , made] of a.brings.decor) know(made);
  }
  private hear(a: Addon, said: unknown): void {
    if (!said || typeof said !== 'object') return;
    this.wait(a, false); const s = said as { has?: unknown; n?: unknown; did?: unknown };
    if ('has' in s) { if (a.brings || a.fault || !s.has) return; const mod = hearMod(s.has); if (mod) this.take(a, mod); else a.fault = 'not understood'; if (a.fault) this.halt(a); this.news(); return; }
    if (typeof s.n === 'number') { a.slow = false; const f = a.asks.get(s.n); a.asks.delete(s.n); f?.(s.did); }
  }
  private wrong(a: Addon, p: Problem): void {
    const text = `${p.at ? `${p.at}: ` : ''}${p.text}${p.line ? ` (${p.line})` : ''}`;
    // A tool that has failed once is not called again, but the rest of the mod still works.
    if (a.brings && p.why === 'mod') { for (const f of a.asks.values()) f(undefined); a.asks.clear(); return; }
    // The frames may share one process, and then a loop in one stops the others too. It is put down to the one that owes an answer.
    const owes = (o: Addon): boolean => !!o.frame && (!o.brings || o.slow || o.asks.size > 0), by = p.why === 'stuck' && !owes(a) ? this.all.find((o) => o !== a && owes(o)) : undefined;
    if (by) { by.fault ||= text; this.halt(by); this.halt(a); this.read(a); return this.news(); }
    a.fault ||= text; this.halt(a); this.news();
  }
  private news(): void { this.asks.changed(); if (!$('addons').hidden) this.show(); }
  private get live(): (Addon & { brings: Brought })[] { return this.all.filter((a): a is Addon & { brings: Brought } => a.on && !a.fault && !!a.brings); }

  // ---- for the maker ----
  get tools(): Tool[] { return this.live.flatMap((a) => a.brings.tools.map((t) => ({ key: `tool:${a.brings.id}/${t.id}`, name: text(t.name), about: text(t.about), brush: t.brush }))); }
  get decor(): string[] { return [...new Set(this.live.flatMap((a) => a.brings.decor.map((d) => d[1])))]; }
  get looks(): string[] { return [...new Set(this.live.flatMap((a) => [...a.brings.carpets.map((c) => c[0]), ...a.brings.lights.map((l) => l[0])]))]; }
  weave(key: string) { return this.live.flatMap((a) => a.brings.carpets).find((c) => c[0] === key)?.[2] ?? null; }
  glow(key: string) { return this.live.flatMap((a) => a.brings.lights).find((l) => l[0] === key)?.[2] ?? null; }
  /** In the language there is now, if it comes from a mod that is here. Or else as whoever made the hall has called it. */
  nameOf(key: string): string {
    for (const { brings: b } of this.all) { const n = b && (b.decor.find((d) => d[1] === key)?.[2] ?? b.carpets.find((c) => c[0] === key)?.[1] ?? b.lights.find((l) => l[0] === key)?.[1]); if (n) return text(n); }
    return this.tools.find((t) => t.key === key)?.name ?? MADE.get(key)?.name ?? key;
  }
  /** Lets a tool look at the hall. Null if it wants nothing changed, undefined if it has failed. */
  async call(key: string, hall: ToolHall, most: number): Promise<{ add: Item[]; take: number[] } | null | undefined> {
    const [id, tool] = key.slice(5).split('/'), a = this.live.find((o) => o.brings.id === id); if (!a?.frame) return undefined;
    const n = ++this.n, did = await new Promise<unknown>((done) => { a.asks.set(n, done); this.wait(a, true); a.frame!.tell({ n, tool, hall }); setTimeout(() => { if (a.asks.delete(n)) { a.slow = true; done(undefined); } }, WAIT * 1000); });
    if (did === undefined) return undefined;
    return heard(did, hall, (k) => (Object.hasOwn(DECOR_SIZES, k) || k === 'pillar' || MADE.has(k) ? k : a.brings.decor.find((d) => d[0] === k)?.[1] ?? null), most);
  }

  // ---- the page ----
  open(): void { this.begin('page'); this.sel = Math.min(this.sel, this.all.length - 1); this.show(); this.tiles[this.sel].focus({ preventScroll: true }); }
  show(): void {
    $('addonTitle').textContent = maker('modsTitle');
    while (this.tiles.length < this.all.length) {
      const b = document.createElement('button'), i = this.tiles.length; b.append(document.createElement('canvas'), document.createElement('b'), document.createElement('small'));
      // A pointer first only says which one.
      let first = false; b.onpointerdown = () => { first = this.sel !== i; };
      b.onfocus = () => this.choose(i); b.onclick = (e) => { this.choose(i); if (!e.detail || !first) this.flip(); };
      this.tiles.push(b); $('addonList').append(b);
    }
    while (this.tiles.length > this.all.length) this.tiles.pop()!.remove();
    this.all.forEach((a, i) => {
      const b = this.tiles[i]; b.querySelector('b')!.textContent = a.brings ? text(a.brings.name) : a.file; b.querySelector('small')!.textContent = maker(a.fault ? 'isBad' : a.on ? 'isOn' : 'isOff');
      b.setAttribute('aria-pressed', String(a.on && !a.fault)); b.classList.toggle('bad', !!a.fault); cover(b.querySelector('canvas')!, a.brings);
    });
    this.choose(this.sel);
  }
  private choose(i: number): void {
    if (i !== this.sel) this.sure = -1;
    this.sel = i; const a = this.all[i], b = a.brings;
    this.tiles.forEach((t, n) => t.classList.toggle('under', n === i));
    $('addonSaid').textContent = b ? text(b.name) : a.file; $('addonLine').textContent = a.fault || (b ? text(b.about) || maker('modHas', { a: b.decor.length, b: b.carpets.length, c: b.lights.length, d: b.tools.length }) : a.file); $('addonLine').classList.toggle('bad', !!a.fault);
    $('addonDo').querySelector('span')!.textContent = maker(a.on ? 'modOff' : 'modOn'); $<HTMLButtonElement>('addonDo').disabled = !!a.fault; $('addonDrop').hidden = !a.own;
  }
  private flip(): void {
    const a = this.all[this.sel]; if (a.fault) return this.asks.sing('back');
    a.on = !a.on; this.store(); this.asks.sing(a.on ? 'pick' : 'back'); this.read(a); this.news();
  }
  private drop(): void {
    const a = this.all[this.sel]; if (!a.own) return;
    if (this.sure !== this.sel) { this.sure = this.sel; return this.asks.say(maker('modSure', { name: $('addonSaid').textContent! })); }
    this.sure = -1; this.halt(a); this.all.splice(this.sel, 1); this.sel = Math.max(0, this.sel - 1); this.store(); this.asks.sing('back'); this.news(); this.tiles[this.sel].focus({ preventScroll: true });
  }
  /** A file to begin one's own with. */
  private save(): void {
    const { file, text: t } = this.all[this.sel], a = document.createElement('a'), url = URL.createObjectURL(new Blob([t], { type: file.endsWith('.js') ? 'text/javascript' : 'application/json' }));
    a.href = url; a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  /** Puts in a file that somebody has. One of the same name takes the place of the old one. */
  async bring(f: File): Promise<void> {
    const no = (w: string): void => { this.asks.sing('back'); this.asks.say(w); };
    let text = ''; try { text = (await readModFile(f, LARGE)).text; } catch (e) { return no(maker(e instanceof ModFileError && e.why === 'big' ? 'modBig' : 'modKind')); }
    const at = this.all.findIndex((a) => a.own && a.file === f.name); if (at < 0 && this.all.filter((a) => a.own).length >= OWN) return no(maker('modMany', { n: OWN }));
    const a = this.fresh(f.name.slice(0, 80), text, true, true), old = this.all[at]; if (old) this.halt(old);
    if (at < 0) this.all.push(a); else this.all[at] = a;
    if (!this.store()) { if (old) this.all[at] = old; else this.all.pop(); this.store(); return no(maker('modFull')); }
    this.sel = this.all.indexOf(a); this.read(a); this.asks.sing(a.fault ? 'back' : 'win'); this.news(); this.tiles[this.sel].focus({ preventScroll: true });
    if (a.brings) this.asks.say(maker('modIn', { name: $('addonSaid').textContent! }));
  }
}
const text = (t: Texts): string => String(textIn(t, prefs.lang)).slice(0, 160);
const told = (all: Fault[]): string => all.slice(0, 2).map((f) => (f.at ? `${f.at}: ${f.text}` : f.text)).join(' · ');

// ---- small pictures, without the hall ----
/** Decor as it is seen from in front and a little from above. */
export function portrait(g: CanvasRenderingContext2D, m: Made, x: number, y: number, w: number, h: number): void {
  const { size: [wide, deep, high] } = reachOf(m), lean = 0.42, k = Math.min(w / wide, h / (high + deep * lean)), ox = x + w / 2, oy = y + (h + (high + deep * lean) * k) / 2 - (deep / 2) * lean * k;
  const all = m.parts.flatMap((p) => piecesOf(m, p)).sort((a, b) => (a.y + a.h <= b.y + 0.01 ? -1 : b.y + b.h <= a.y + 0.01 ? 1 : a.z + a.d / 2 - b.z - b.d / 2 || a.y - b.y)), pale = (c: string): string => `color-mix(in srgb, ${c}, #fff 22%)`;
  for (const q of all) {
    const [cx, cy] = [ox + q.x * k, oy - q.y * k + q.z * lean * k];
    if (q.s === 2) { const [a, b, up] = [q.w * k, q.d * k, q.h * k]; g.fillStyle = q.c; g.beginPath(); g.ellipse(cx, cy, a, a * lean, 0, 0, Math.PI); g.lineTo(cx - b, cy - up); g.lineTo(cx + b, cy - up); g.fill(); g.fillStyle = q.top ?? pale(q.c); g.beginPath(); g.ellipse(cx, cy - up, b, b * lean, 0, 0, 7); g.fill(); continue; }
    const a = Math.max(1, q.w * k), up = Math.max(1, q.h * k), d = (q.d / 2) * lean * k;
    g.fillStyle = q.s === 1 ? q.c : q.top ?? pale(q.c); g.fillRect(cx - a / 2, cy - up - d, a, d * 2 + 0.5); g.fillStyle = q.c; g.fillRect(cx - a / 2, cy - up + d, a, up);
  }
}
/** A tile of the tray: decor, carpets, a light or a tool. */
export function picture(key: string, addons: Addons): HTMLCanvasElement {
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = 180; c.height = 120; g.fillStyle = '#4a2c50'; g.fillRect(0, 0, 180, 120);
  const made = MADE.get(key), weave = addons.weave(key), glow = addons.glow(key);
  if (made) portrait(g, made, 14, 10, 152, 100);
  else if (weave) yarns(g, weaveNo(weave));
  else if (glow) shine(g, glowNo(glow));
  else if (key === 'mods') { g.fillStyle = '#ffd23f'; for (const [x, y] of [[52, 24], [94, 24], [52, 66]]) g.fillRect(x, y, 34, 30); g.fillRect(104, 78, 14, 6); g.fillRect(108, 74, 6, 14); }
  else if (!addons.tools.find((t) => t.key === key)?.brush) { // A tool that is used at once.
    g.save(); g.translate(62, 88); g.rotate(-0.75); g.fillStyle = '#fff6e2'; g.fillRect(-20, -6, 70, 12); g.fillStyle = '#ffd23f'; g.fillRect(50, -6, 18, 12); g.restore(); g.fillStyle = '#8affc1'; for (const [x, y, r] of [[132, 30, 14], [104, 22, 8], [146, 62, 9]]) { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.3, y - r * 0.3); g.lineTo(x + r, y); g.lineTo(x + r * 0.3, y + r * 0.3); g.lineTo(x, y + r); g.lineTo(x - r * 0.3, y + r * 0.3); g.lineTo(x - r, y); g.lineTo(x - r * 0.3, y - r * 0.3); g.fill(); }
  } else { // A brush, and what it leaves.
    g.strokeStyle = '#8affc1'; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(34, 92); g.quadraticCurveTo(64, 62, 96, 88); g.stroke(); g.fillStyle = '#ffd23f'; g.save(); g.translate(104, 80); g.rotate(-0.8); g.fillRect(14, -7, 62, 14); g.fillStyle = '#fff6e2'; g.fillRect(-6, -11, 22, 22); g.restore();
  }
  return c;
}
export function yarns(g: CanvasRenderingContext2D, n: number): void { const y = carpets(n); g.save(); g.scale(40, 40); carpet(g, 0, 0, 4.5, 3, y.east); g.globalAlpha = 1; for (const [i, k] of (['west', 'middle', 'puzzle', 'sport'] as const).entries()) { g.fillStyle = y[k][0]; g.fillRect(i * 1.125, 2.55, 1.125, 0.45); } g.restore(); }
export function shine(g: CanvasRenderingContext2D, n: number): void { const l = lights(n), r = g.createRadialGradient(90, 20, 6, 90, 50, 120); r.addColorStop(0, '#fff'); r.addColorStop(0.18, l.sun); r.addColorStop(0.5, l.ground); r.addColorStop(1, l.air); g.fillStyle = r; g.fillRect(0, 0, 180, 120); }
/** What a mod looks like on the page: its first pieces of decor, or a tool. */
function cover(c: HTMLCanvasElement, b: Brought | null): void {
  const g = c.getContext('2d')!; c.width = 220; c.height = 136; g.fillStyle = '#2b1a30'; g.fillRect(0, 0, 220, 136); if (!b) return;
  const some = b.decor.slice(0, 3);
  if (some.length) some.forEach(([, , , m], i) => portrait(g, m, 8 + (i * 204) / some.length, 12, 204 / some.length - 6, 112));
  else if (b.carpets.length) { g.save(); g.scale(220 / 180, 136 / 120); yarns(g, weaveNo(b.carpets[0][2])); g.restore(); }
  else if (b.lights.length) { g.save(); g.scale(220 / 180, 136 / 120); shine(g, glowNo(b.lights[0][2])); g.restore(); }
  else { g.strokeStyle = '#8affc1'; g.lineWidth = 12; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(110 + s * 82, 104); g.quadraticCurveTo(110 + s * 62, 40, 110 + s * 24, 66); g.stroke(); } g.fillStyle = '#ffd23f'; for (let i = 0; i < 5; i++) g.fillRect(108, 14 + i * 24, 4, 14); }
}
