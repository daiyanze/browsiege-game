// A grid that never scrolls: it shows as many tiles as fit as a whole, and the rest is on further pages. How large
// the tiles are and how many go side by side follows from the room there is.
export interface Fit {
  /** The width of a tile in CSS pixels, at least and at most. */ min: number; max: number;
  /** How high it is: this much of its width, and so many pixels below that. */ tall: number; foot: number; gap: number;
}

/** The largest tiles of which many fit. */
export function fit(w: number, h: number, count: number, f: Fit): { cols: number; rows: number; w: number; h: number } {
  let best = { cols: 1, rows: 1, w: Math.max(40, Math.min(f.max, w, (h - f.foot) / f.tall)), h: 0 }, most = -1;
  for (let cols = 1; cols <= 20; cols++) for (let rows = 1; rows <= 12; rows++) {
    const wide = Math.floor(Math.min(f.max, (w - f.gap * (cols - 1)) / cols, ((h - f.gap * (rows - 1)) / rows - f.foot) / f.tall));
    if (wide < f.min) continue;
    const n = Math.min(cols * rows, count), good = n * wide * (wide * f.tall + f.foot) * n ** 0.25;
    if (good > most) { most = good; best = { cols, rows, w: wide, h: 0 }; }
  }
  best.h = Math.floor(best.w * f.tall + f.foot);
  return best;
}

/** Whether somebody wants less motion. */
export const still = (): boolean => document.body.classList.contains('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** After a wipe Chrome keeps the click of the next tap to itself, so that tap has to make its own. */
let wiped = false;
addEventListener('touchend', (e) => {
  if (!wiped) return;
  wiped = false;
  const t = e.changedTouches[0], b = (e.target as Element).closest('button, a');
  if (!b || !e.cancelable || !b.contains(document.elementFromPoint(t.clientX, t.clientY))) return;
  e.preventDefault();
  b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
}, { capture: true, passive: false });

export class Pages {
  private items: HTMLElement[] = [];
  page = 0;
  size = 1;
  cols = 1;
  private less: HTMLButtonElement | null;
  private more: HTMLButtonElement | null;
  private dots: HTMLElement;
  /** `root` has the grid `.tiles`, the row `.dots` and, where there are any, the buttons `.less` and `.more`. `turned` runs with every other page. */
  constructor(private root: HTMLElement, private how: () => Fit, private turned: (byHand: boolean) => void = () => {}) {
    this.box = root.querySelector('.tiles')!;
    this.less = root.querySelector('.less'); this.more = root.querySelector('.more'); this.dots = root.querySelector('.dots')!;
    if (this.less) this.less.onclick = () => this.turn(-1);
    if (this.more) this.more.onclick = () => this.turn(1);
    this.dots.onclick = (e) => { const i = Array.from(this.dots.children).indexOf(e.target as Element); if (i >= 0) this.turn(i - this.page); };
    new ResizeObserver(() => this.lay()).observe(this.box);
    // A finger that wipes, and the wheel of a mouse.
    let from: { x: number; y: number } | null = null, wheel = 0;
    this.box.addEventListener('touchstart', (e) => { from = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
    this.box.addEventListener('touchend', (e) => { const t = e.changedTouches[0]; if (from && Math.abs(t.clientX - from.x) > 44 && Math.abs(t.clientX - from.x) > Math.abs(t.clientY - from.y) * 1.4) { if (e.cancelable) e.preventDefault(); wiped = true; this.turn(t.clientX < from.x ? 1 : -1); } from = null; });
    root.addEventListener('wheel', (e) => { const by = Math.sign(e.deltaY || e.deltaX); if (!by || e.timeStamp - wheel < 260) return; wheel = e.timeStamp; this.turn(by); }, { passive: true });
  }
  readonly box: HTMLElement;
  get pages(): number { return Math.max(1, Math.ceil(this.items.length / this.size)); }
  get shown(): HTMLElement[] { return this.items.slice(this.page * this.size, (this.page + 1) * this.size); }
  has(e: Element | null): boolean { return !!e && this.items.includes(e as HTMLElement); }

  /** `from` is the side that they come from: 1 for what is next, -1 for what was before. */
  set(items: HTMLElement[], from = 0): void { const old = this.rests(from); this.items = items; this.page = 0; this.lay(); this.slide(from, old); }
  /** Goes to the page with this one on it. */
  show(e: HTMLElement): void { const i = this.items.indexOf(e); if (i >= 0) { this.page = Math.floor(i / this.size); this.paint(); } }
  /** False at either end. */
  turn(by: number, byHand = true): boolean {
    const to = this.page + by;
    if (to < 0 || to >= this.pages) return false;
    const way = Math.sign(by), old = this.rests(way);
    this.page = to; this.paint(); this.turned(byHand); this.slide(way, old);
    return true;
  }
  /** What is still on its way. */
  private going: { ends(): void } | null = null;
  /** Where everything on this page is now, to let it slide away from there. */
  private rests(way: number): [HTMLElement, string, string][] {
    this.going?.ends();
    if (!way || still()) return [];
    return this.shown.filter((e) => e.offsetWidth).map((e) => [e, getComputedStyle(e).display, `left:${e.offsetLeft}px;top:${e.offsetTop}px;width:${e.offsetWidth}px;height:${e.offsetHeight}px`]);
  }
  private slide(way: number, old: [HTMLElement, string, string][]): void {
    if (!way || still() || !this.box.clientWidth) return;
    const far = this.box.clientWidth + 30, gone = old.filter(([e]) => e.isConnected && e.hidden), how = { duration: 280, easing: 'cubic-bezier(.2,.75,.25,1)' };
    const was = gone.map(([e, as, at]) => { const css = e.style.cssText; e.style.cssText += `;${at};--as:${as}`; e.classList.add('going'); return () => { e.classList.remove('going'); e.style.cssText = css; }; });
    this.root.querySelector('.pages')?.classList.add('slides');
    const runs = [...gone.map(([e]) => e.animate({ translate: ['0', `${-way * far}px`] }, how)), ...this.shown.map((e) => e.animate({ translate: [`${way * far}px`, '0'] }, how))];
    const going = this.going = { ends: () => { if (this.going !== going) return; this.going = null; for (const a of runs) a.cancel(); for (const f of was) f(); this.root.querySelector('.pages')?.classList.remove('slides'); } };
    setTimeout(() => going.ends(), how.duration);
  }
  /** Works out again what fits. Whatever was first on the page stays on it. */
  lay(): void {
    this.going?.ends();
    if (!this.box.clientWidth || !this.box.clientHeight || !this.items.length) return;
    const first = this.items[this.page * this.size], how = this.how(), s = this.box.style, room = () => fit(this.box.clientWidth, this.box.clientHeight, this.items.length, how);
    // On a phone the dots take room only when there are several pages. So it always starts without them, and measures
    // again once they are there: if it took the room as it finds it, the two could chase each other for ever.
    this.dots.replaceChildren();
    let f = room();
    if (f.cols * f.rows < this.items.length) { this.mark(0, Math.ceil(this.items.length / (f.cols * f.rows))); f = room(); }
    this.size = f.cols * f.rows; this.cols = f.cols;
    // The last page may have fewer rows. They begin as high up as on the others.
    s.setProperty('--rows', this.pages > 1 ? `repeat(${f.rows},${f.h}px)` : 'none');
    s.setProperty('--n', String(f.cols)); s.setProperty('--w', `${f.w}px`); s.setProperty('--h', `${f.h}px`); s.setProperty('--gap', `${how.gap}px`); s.setProperty('--foot', `${how.foot}px`);
    s.setProperty('--f', `${Math.max(15, Math.min(27, f.w / 9.2))}px`);
    this.page = Math.max(0, Math.floor(this.items.indexOf(first) / this.size));
    this.paint();
    this.turned(false);
  }
  private paint(): void {
    const on = new Set(this.shown);
    for (const e of this.items) e.hidden = !on.has(e);
    if (this.less && this.more) { this.less.disabled = this.page === 0; this.more.disabled = this.page >= this.pages - 1; this.less.hidden = this.more.hidden = this.pages < 2; }
    this.mark(this.page, this.pages);
    this.dots.setAttribute('aria-label', `${this.page + 1} / ${this.pages}`);
  }
  /** The dots, or numbers when there would be too many. None for a single page. */
  private mark(at: number, of: number): void {
    this.dots.replaceChildren(...of > 12 ? [`${at + 1} / ${of}`] : Array.from({ length: of < 2 ? 0 : of }, (_, i) => { const d = document.createElement('i'); d.classList.toggle('at', i === at); return d; }));
  }
}
