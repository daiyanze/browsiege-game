// The edit version of the hall: `bun build.mjs --lobby --edit` writes it to dist/lobby-edit/. One drags what stands in the hall,
// walks about to try it, and hands over the layout as text, which goes into hall/layout.json. It is a tool for making the
// hall and only in Chinese; none of it is in the lobby that people play.
import OWN from './hall/layout.json';
import type { Hall } from './hall/hall';
import { ATRIUM, D, MID, PILLARS, PLACES, PLANTS, STAIRS, TERRACE, VACANT, W, arrange, cut, lift, type Layout, type Rect } from './hall/plan';

/** Something that can be moved. `x` and `z` are its middle, `h` is how high it can be taken hold of. */
interface Thing extends Rect { id: string; name: string; h: number }
/** What of it is in the way of others, a little less than it looks. */
const LEAN = 0.4;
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
#editText{position:fixed;inset:0;z-index:5;background:#1d0f22c0;display:grid;place-items:center;padding:16px}
#editText>div{background:var(--plum);padding:18px;width:min(640px,100%);display:flex;flex-direction:column;gap:12px}
#editText textarea{width:100%;height:min(320px,46vh);font:14px/1.5 ui-monospace,Menlo,monospace;background:#fff6e2;color:var(--dark);border:0;padding:10px;resize:none;user-select:text;-webkit-user-select:text}
#editText p{margin:0}#editText .row{display:flex;flex-wrap:wrap;gap:8px}#editText .plate{background:var(--wine)}
@media(max-width:700px){#editWarn{bottom:auto;top:calc(120px + var(--t))}}`;

const round = (n: number): number => Math.round(n * 100) / 100;
const potted = (): number[][] => PLANTS.map((p) => [round(p.x), round(p.z), p.k]);
const copy = <T>(o: T): T => JSON.parse(JSON.stringify(o));
/** Reads a layout out of whatever text it is in. Null if there is none, or something in it is no number. */
export function read(text: string): Layout | null {
  try {
    const l = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as Layout, all = [...Object.values(l.move ?? {}), ...(l.plants ?? []), ...(l.pillars ?? [])];
    return all.every((a) => Array.isArray(a) && a.length > 1 && a.every((n) => Number.isFinite(n))) ? { move: l.move, plants: l.plants, pillars: l.pillars } : null;
  } catch { return null; }
}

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
  private fingers = new Map<number, [number, number]>();
  private pinch = 0;
  private hall: Hall | null = null;
  private late = 0;
  private el = document.createElement('div');
  private ink = document.createElement('canvas');
  private bar = document.createElement('div');
  private card = document.createElement('div');
  private warn = document.createElement('div');

  /** `named` is what a place is called. `walks` is told when one leaves off to walk about. */
  constructor(private named: (id: string) => string, private walks: () => void) {
    let kept: Layout | null = null;
    try { kept = read(localStorage['hall-layout'] ?? ''); } catch { /* Nothing is kept there. */ }
    this.layout = kept ?? copy(OWN as Layout);
    arrange(this.layout);
    const css = document.createElement('style'); css.textContent = CSS; document.head.append(css);
    this.el.id = 'edit'; this.el.tabIndex = -1; this.el.append(this.ink); this.bar.id = 'editBar'; this.card.id = 'editCard'; this.warn.id = 'editWarn'; this.warn.setAttribute('role', 'status');
    for (const [id, name, does] of [
      ['editWalk', '走走看', () => this.turn()], ['editUndo', '撤销', () => this.step(this.back, this.ahead)], ['editRedo', '重做', () => this.step(this.ahead, this.back)],
      ['editPlant', '加盆栽', () => this.plant()], ['editAll', '看全景', () => { this.cam.d = 0; }], ['editReset', '恢复原样', () => this.change(() => { this.layout = copy(OWN as Layout); this.at = null; })], ['editCopy', '复制布局', () => this.hand()],
    ] as [string, string, () => void][]) this.bar.append(this.button(name, does, id));
    document.body.append(this.el, this.bar, this.card, this.warn);
    document.body.classList.add('editing');
    this.listen();
  }
  private button(name: string, does: () => void, id = ''): HTMLButtonElement { const b = document.createElement('button'); b.className = 'plate'; b.id = id; b.textContent = name; b.onclick = () => { does(); b.blur(); }; return b; }

  // ---- what there is ----
  private things(): Thing[] {
    const place = (p: Rect, id: string, name: string, h: number): Thing => ({ id, name, x: p.x, z: p.z, w: p.w, d: p.d, h });
    return [
      ...PLACES.filter((p) => p.id !== 'exit').map((p) => place(p, p.id, this.named(p.id), p.id.startsWith('sofa') ? 1.4 : p.id === 'bank' ? 1.9 : 4.4)),
      ...VACANT.map((p, i) => place(p, `free${i}`, '空位', 3.9)),
      ...PLANTS.map(({ x, z, k }, i) => ({ id: `plant${i}`, name: '盆栽', x, z, w: 0.9 * k, d: 0.9 * k, h: 1.9 * k })),
      ...PILLARS.map(({ x, z }, i) => ({ id: `pillar${i}`, name: '柱子', x, z, w: 1.1, d: 1.1, h: 6.2 })),
      { id: 'fountain', name: '喷泉', x: ATRIUM.x, z: ATRIUM.z, w: 5.1, d: 5.1, h: 4.6 },
    ];
  }
  private thing(id: string | null): Thing | null { return this.things().find((t) => t.id === id) ?? null; }
  /** Puts it there, in the layout and in plan.ts. The hall is not built again. */
  private put(id: string, x: number, z: number): void {
    const l = this.layout, t = this.thing(id)!, [px, pz] = [round(Math.max(t.w / 2, Math.min(W - t.w / 2, x))), round(Math.max(t.d / 2, Math.min(D - t.d / 2, z)))], n = +id.replace(/\D/g, '');
    if (id.startsWith('plant')) { l.plants = potted(); l.plants[n] = [px, pz, PLANTS[n].k]; }
    else if (id.startsWith('pillar')) { l.pillars = PILLARS.map((p) => [round(p.x), round(p.z)]); l.pillars[n] = [px, pz]; }
    else (l.move ??= {})[id] = [px, pz];
    arrange(l);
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
    this.hall?.again();
    this.judge(); this.show();
  }
  private step(from: string[], to: string[]): void {
    const l = from.pop(); if (l === undefined) return;
    to.push(JSON.stringify(this.layout)); this.layout = JSON.parse(l); this.fresh();
  }
  private plant(near?: Thing): void {
    this.change(() => {
      const at = near ? [near.x + 2, near.z] : [this.cam.x, this.cam.z];
      this.layout.plants = [...potted(), [round(Math.max(1, Math.min(W - 1, at[0]))), round(Math.max(1, Math.min(D - 1, at[1]))), near ? PLANTS[+near.id.slice(5)].k : 1.5]];
      this.at = `plant${PLANTS.length}`;
    });
  }
  private grow(id: string, by: number): void { this.change(() => { const n = +id.slice(5); this.layout.plants = PLANTS.map((p, i) => [round(p.x), round(p.z), i === n ? round(Math.max(0.6, Math.min(2.4, p.k + by))) : p.k]); }); }
  private drop(id: string): void {
    const n = +id.replace(/\D/g, '');
    this.change(() => { this.at = null; if (id.startsWith('plant')) this.layout.plants = PLANTS.filter((_, i) => i !== n).map((p) => [round(p.x), round(p.z), p.k]); else this.layout.pillars = PILLARS.filter((_, i) => i !== n).map((p) => [round(p.x), round(p.z)]); });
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
  private judge(): void {
    const all = this.things(), said: string[] = [], bad = (this.bad = new Set<string>());
    const meets = (a: Rect, b: Rect) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 - LEAN && Math.abs(a.z - b.z) < (a.d + b.d) / 2 - LEAN;
    all.forEach((a, i) => { for (const b of all.slice(i + 1)) if (meets(a, b)) { bad.add(a.id).add(b.id); said.push(`${a.name}和${b.name}叠在一起`); } });
    for (const a of all) {
      if (STAIRS.some((s) => meets(a, { x: s.x + s.w / 2, z: s.z + s.d / 2, w: s.w, d: s.d + 1 }))) { bad.add(a.id); said.push(`${a.name}挡住台阶`); }
      else if (a.z - a.d / 2 < TERRACE - LEAN && a.z + a.d / 2 > TERRACE + LEAN) { bad.add(a.id); said.push(`${a.name}一半在高台上，一半悬空`); }
    }
    for (const p of cut()) { bad.add(p.id); said.push(`${p.id === 'exit' ? '大门' : this.named(p.id)}走不到`); }
    this.warn.hidden = !said.length;
    this.warn.replaceChildren(...[...said.slice(0, 5), ...(said.length > 5 ? [`还有 ${said.length - 5} 处`] : [])].map((s) => { const p = document.createElement('p'); p.textContent = s; return p; }));
  }
  private show(): void {
    const t = this.thing(this.at), c = this.card;
    (this.bar.children[1] as HTMLButtonElement).disabled = !this.back.length; (this.bar.children[2] as HTMLButtonElement).disabled = !this.ahead.length;
    const b = document.createElement('b'), p = document.createElement('p'), row = document.createElement('div');
    b.textContent = t ? t.name : '拖动任何东西来摆放';
    p.textContent = t ? `横 ${round(t.x)}，纵 ${round(t.z)}。方向键微调，按住 Alt 拖动不对齐。` : '拖空地移动画面，滚轮或双指缩放。改动会自动保存。';
    c.replaceChildren(b, p);
    if (!t || !/^(plant|pillar)/.test(t.id)) return;
    if (t.id.startsWith('plant')) row.append(this.button('大一点', () => this.grow(t.id, 0.2)), this.button('小一点', () => this.grow(t.id, -0.2)), this.button('再来一盆', () => this.plant(t)));
    row.append(this.button('删掉', () => this.drop(t.id), 'editDrop')); c.append(row);
  }

  // ---- handing it over ----
  /** What has changed, in words, and then the layout itself. */
  text(): string {
    const l = copy(this.layout), now = new Map(this.things().map((t) => [t.id, t])), [plants, pillars] = [PLANTS.length, PILLARS.length];
    arrange(OWN as Layout);
    const old = new Map(this.things().map((t) => [t.id, t])), count = [plants - PLANTS.length, pillars - PILLARS.length];
    arrange(this.layout);
    const out: string[] = [];
    for (const [id, t] of now) { const o = old.get(id); if (o && Math.hypot(o.x - t.x, o.z - t.z) > 0.01 && !(id.startsWith('plant') && count[0]) && !(id.startsWith('pillar') && count[1])) out.push(`${t.name}（${id}）：${round(o.x)}, ${round(o.z)} → ${round(t.x)}, ${round(t.z)}`); }
    count.forEach((n, i) => { if (n) out.push(`${['盆栽', '柱子'][i]}${n > 0 ? '多' : '少'}了 ${Math.abs(n)} 个`); });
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
      const small = /^(plant|pillar)/.test(t.id), back = small ? t.z : t.z - t.d / 2 + 0.4, y = lift(t.x, t.z), wide = small ? t.w / 2 : Math.min(t.id === 'fountain' ? 2.5 : 2.3, t.w / 2);
      const a = h.stage.spot(t.x - wide, y + t.h, back), b = h.stage.spot(t.x + wide, y, back), [gx, gz] = h.floor(px, py, y);
      const stands = !!a && !!b && px > a[0] - 3 && px < b[0] + 3 && py > a[1] && py < b[1] + 3, lies = Math.abs(gx - t.x) < t.w / 2 && Math.abs(gz - t.z) < t.d / 2;
      const rank = stands ? (small ? 2000 : 1000) + t.z : lies ? t.z : -Infinity;
      if (rank > least) { least = rank; best = t; }
    }
    return best;
  }
  /** Goes to where the pointer has it. It snaps to half steps, and to the middle of others and of the house. */
  private haul(px: number, py: number, loose: boolean): void {
    const p = this.pull!, h = this.hall!, all = this.things();
    let x = 0, z = 0;
    for (const y of [lift(p.x, p.z), 1.2, 0]) { const [a, b] = h.floor(px, py, y); x = a + p.dx; z = b + p.dz; if (Math.abs(lift(x, z) - y) < 0.7) break; }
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
    const [ax, az] = h.floor(px, py, 0), d = Math.max(12, Math.min(this.whole() * 1.1, c.d * k)), s = d / c.d;
    c.x = ax + (c.x - ax) * s; c.z = az + (c.z - az) * s; c.d = d; this.keep();
  }
  private keep(): void { const c = this.cam; c.x = Math.max(0, Math.min(W, c.x)); c.z = Math.max(0, Math.min(D, c.z)); }
  /** How far away the camera has to be to have all of it. */
  private whole(): number { const k = Math.tan(Math.PI / 12); return Math.max((W / 2 + 5) / (k * (innerWidth / innerHeight)), (D * 0.49) / k); }
  private listen(): void {
    const { el } = this;
    el.addEventListener('pointerdown', (e) => {
      if (!this.hall) return;
      el.setPointerCapture(e.pointerId); el.focus({ preventScroll: true });
      this.fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (this.fingers.size === 2) { this.let(false); const [a, b] = [...this.fingers.values()]; this.pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); return; }
      const t = e.button ? null : this.hit(e.clientX, e.clientY);
      this.at = t?.id ?? null; this.show();
      if (!t) return el.classList.add('pull');
      const y = lift(t.x, t.z), [gx, gz] = this.hall.floor(e.clientX, e.clientY, y);
      this.was = JSON.stringify(this.layout);
      this.pull = { id: t.id, dx: t.x - gx, dz: t.z - gz, x: t.x, z: t.z, y, moved: false };
    });
    el.addEventListener('pointermove', (e) => {
      const h = this.hall, f = this.fingers.get(e.pointerId); if (!h) return;
      if (!f) { if (e.pointerType === 'mouse') { this.over = this.hit(e.clientX, e.clientY)?.id ?? null; el.classList.toggle('over', !!this.over); } return; }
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
      this.cam.x += ax - bx; this.cam.z += az - bz; this.keep();
      if (this.fingers.size === 2) { const [a, b] = [...this.fingers.values()], far = Math.hypot(a[0] - b[0], a[1] - b[1]); h.free = { ...this.cam }; this.zoom(this.pinch / Math.max(20, far), to[0], to[1]); this.pinch = Math.max(20, far); }
    });
    const up = (e: PointerEvent) => { this.fingers.delete(e.pointerId); el.classList.remove('pull'); if (this.pull) this.let(true); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaMode ? e.deltaY * 20 : e.deltaY)) * (e.ctrlKey ? 0.01 : 0.0025)), e.clientX, e.clientY); }, { passive: false });
    // Before the lobby gets them.
    addEventListener('keydown', (e) => {
      if (!this.on || document.getElementById('editText')) return;
      const t = this.thing(this.at), way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], key = e.key.toLowerCase(), cmd = e.ctrlKey || e.metaKey;
      let does: (() => void) | null = null;
      if (cmd && key === 'z') does = () => (e.shiftKey ? this.step(this.ahead, this.back) : this.step(this.back, this.ahead));
      else if (cmd && key === 'y') does = () => this.step(this.ahead, this.back);
      else if (cmd) return;
      else if (way) does = () => { const k = e.shiftKey ? 2 : e.altKey ? 0.1 : 0.5; if (t) this.nudge(t, way[0] * k, way[1] * k); else { this.cam.x += way[0] * 3; this.cam.z += way[1] * 3; this.keep(); } };
      else if (key === 'tab' && document.activeElement?.tagName !== 'BUTTON') does = () => { const all = this.things(), i = all.findIndex((o) => o.id === this.at), o = all[(i + (e.shiftKey ? all.length - 1 : 1) + +(i < 0 && e.shiftKey)) % all.length]; this.at = o.id; Object.assign(this.cam, { x: o.x, z: o.z, d: Math.min(this.cam.d, 45) }); this.show(); };
      else if ((key === 'delete' || key === 'backspace') && t && /^(plant|pillar)/.test(t.id)) does = () => this.drop(t.id);
      else if (key === '=' || key === '+') does = () => this.zoom(0.85); else if (key === '-') does = () => this.zoom(1.18);
      else if (key === 'escape') does = () => { this.at = null; this.show(); };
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
    if (this.hall !== hall) { this.hall = hall; hall.stage.reach(1, 600); this.judge(); this.show(); }
    if (this.cam.d <= 0) Object.assign(this.cam, { x: MID, z: D * 0.54, d: this.cam.d ? Math.min(120, this.whole()) : this.whole() });
    hall.free = { ...this.cam };
    hall.draw(Math.min(0.1, dt));
    this.late += dt;
    const c = this.ink, k = Math.min(2, devicePixelRatio || 1), [w, h] = [innerWidth, innerHeight];
    if (c.width !== Math.round(w * k) || c.height !== Math.round(h * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
    const g = c.getContext('2d')!; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h);
    const path = (pts: [number, number, number][]) => { const at = pts.map((p) => hall.stage.spot(...p)); if (at.some((p) => !p)) return false; g.beginPath(); at.forEach((p, i) => (i ? g.lineTo(...p!) : g.moveTo(...p!))); return true; };
    const all = this.things();
    for (const l of this.lines) {
      const y = 0.05;
      if (!path(l.x !== undefined ? [[l.x, y, 0], [l.x, y, D]] : [[0, y, l.z!], [W, y, l.z!]])) continue;
      g.setLineDash([8, 6]); g.lineWidth = 2; g.strokeStyle = '#7ff0ff'; g.stroke(); g.setLineDash([]);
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
      const top = hall.stage.spot(t.x, y + t.h, t.z - (/^(plant|pillar|fountain)/.test(t.id) ? 0 : t.d / 2)); if (!top) continue;
      g.font = '700 18px system-ui, "PingFang SC", "Noto Sans SC", sans-serif'; const wide = g.measureText(t.name).width + 18, [lx, ly] = [Math.max(4, Math.min(w - wide - 4, top[0] - wide / 2)), Math.max(70, top[1] - 34)];
      g.fillStyle = '#1d0f22'; g.fillRect(lx, ly, wide, 30); g.fillStyle = on ? '#ffd23f' : '#ffe9c7'; g.fillText(t.name, lx + 9, ly + 22);
    }
  }
}
