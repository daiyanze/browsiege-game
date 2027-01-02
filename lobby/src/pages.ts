// A grid that never scrolls: it shows as many tiles as fit as a whole, and the rest is on further pages. How large
// the tiles are and how many go side by side follows from the room there is.
import { Pager } from '../../shared/engine';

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

/** Pixels between two pages while they move. */
const GAP = 30;

export class Pages {
  private items: HTMLElement[] = [];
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
    // The engine moves them: with a finger, which never presses a tile by it, and with a wheel. Keys and gamepad go by `turn`.
    this.pager = new Pager(this.box, { of: () => this.pages, draw: (at) => this.draw(at), turn: (_, byHand) => this.turned(byHand), gap: GAP, wheel: root, keys: false, still });
  }
  readonly box: HTMLElement;
  private pager: Pager;
  get page(): number { return this.pager?.page ?? 0; }
  get pages(): number { return Math.max(1, Math.ceil(this.items.length / this.size)); }
  get shown(): HTMLElement[] { return this.part(this.page); }
  has(e: Element | null): boolean { return !!e && this.items.includes(e as HTMLElement); }

  /** `from` is the side that they come from: 1 for what is next, -1 for what was before. */
  set(items: HTMLElement[], from = 0): void { const old = this.rests(from); this.items = items; this.pager.go(0, true); this.lay(); this.slide(from, old); }
  /** Goes to the page with this one on it. */
  show(e: HTMLElement): void { const i = this.items.indexOf(e); if (i >= 0) this.pager.go(Math.floor(i / this.size), true); }
  /** False at either end. */
  turn(by: number, byHand = true): boolean { return this.pager.turn(by, byHand); }
  /** The elements that are somewhere between two pages now, with the page they are on and the style they had. */
  private between = new Map<HTMLElement, { p: number; css: string }>();
  /** Which pages these are, and which of them it goes to. */
  private drawn = '';
  /** `at` is in pages, 1.5 half way from the second to the third. The page that it goes to stays in the grid, the others lie beside it. */
  private draw(at: number): void {
    if (!this.items.length) return;
    const { page } = this, wide = this.box.clientWidth, on = at === page || !wide ? [] : [...new Set([page, Math.floor(at), Math.ceil(at)])].filter((p) => p >= 0 && p < this.pages), now = on.join();
    if (now !== this.drawn || !now) {
      this.going?.ends();
      this.rest();
      this.paint();
      this.drawn = now;
      this.root.querySelector('.pages')?.classList.toggle('slides', on.length > 0);
      // Every page has its tiles in the same places, so those of this one say where the others go.
      const [one] = this.shown, { gap } = this.how(), as = one && getComputedStyle(one).display;
      for (const p of on) this.part(p).forEach((e, i) => {
        this.between.set(e, { p, css: e.style.cssText });
        if (p === page) return;
        e.style.cssText += `;left:${one.offsetLeft + (i % this.cols) * (one.offsetWidth + gap)}px;top:${one.offsetTop + Math.floor(i / this.cols) * (one.offsetHeight + gap)}px;width:${one.offsetWidth}px;height:${one.offsetHeight}px;--as:${as}`;
        e.classList.add('going');
      });
    }
    for (const [e, { p }] of this.between) e.style.translate = `${(p - at) * (wide + GAP)}px`;
  }
  private rest(): void { for (const [e, { css }] of this.between) { e.classList.remove('going'); e.style.cssText = css; } this.between.clear(); }
  private part(p: number): HTMLElement[] { return this.items.slice(p * this.size, (p + 1) * this.size); }
  private place(e: HTMLElement): string { return `;left:${e.offsetLeft}px;top:${e.offsetTop}px;width:${e.offsetWidth}px;height:${e.offsetHeight}px;--as:${getComputedStyle(e).display}`; }
  /** What is still on its way. */
  private going: { ends(): void } | null = null;
  /** For other tiles than before: where everything on this page is now, to let it slide away from there. */
  private rests(way: number): [HTMLElement, string][] {
    this.going?.ends();
    if (!way || still()) return [];
    return this.shown.filter((e) => e.offsetWidth).map((e) => [e, this.place(e)]);
  }
  private slide(way: number, old: [HTMLElement, string][]): void {
    if (!way || still() || !this.box.clientWidth) return;
    const far = this.box.clientWidth + GAP, gone = old.filter(([e]) => e.isConnected && e.hidden), how = { duration: 280, easing: 'cubic-bezier(.2,.75,.25,1)' };
    const was = gone.map(([e, at]) => { const css = e.style.cssText; e.style.cssText += at; e.classList.add('going'); return () => { e.classList.remove('going'); e.style.cssText = css; }; });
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
    this.pager.go(Math.max(0, Math.floor(this.items.indexOf(first) / this.size)), true);
    this.turned(false);
  }
  private paint(page = this.page): void {
    const on = new Set(this.part(page));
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
