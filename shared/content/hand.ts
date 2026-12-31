// My hand of cards, for every game where cards are picked before they are played: a click, a finger drawn over several, the arrow keys or a gamepad.
// The game says what a card looks like and what may be played. How the row looks is up to cards.css: `.up` is picked, `.dim` of no use now, `.same` belongs to the one before.

export interface HandLook {
  /** The face of a card as a button. */
  face(c: number): HTMLElement;
  /** Whether two neighbours belong together and stand closer. */
  same?(a: number, b: number): boolean;
  /** Cards were picked or put back: a click, not `set`. */
  changed(): void;
  /** The most cards in one row on an upright phone, 7 unless said. */
  row?: number;
}
export class Hand {
  picked = new Set<number>();
  /** While a sweep over the hand goes on: whether it picks cards or puts them back. */
  private sweep: boolean | null = null;
  /** Where in the hand a gamepad was last. */
  private stood = 0;
  /** The buttons of the cards that have been shown since the deal. Making a row anew takes a phone longer than anything else when a card is played. */
  private readonly made = new Map<number, HTMLElement>();
  /** The language they are named in, and which lie there now. */
  private lang = '';
  private row = '';
  constructor(private readonly root: HTMLElement, private readonly look: HandLook) {
    const at = (e: PointerEvent) => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('.card') as HTMLElement | null; return b && root.contains(b) ? Number(b.dataset.c) : -1; };
    root.addEventListener('pointerdown', (e) => { const c = at(e); if (c < 0 || e.button) return; root.classList.remove('dealt'); this.sweep = !this.picked.has(c); this.pick(c, this.sweep); });
    // On the body, not the window: Safari on phones sends no touches into a frame that only listens on its window.
    document.body.addEventListener('pointermove', (e) => { if (this.sweep === null) return; const c = at(e); if (c >= 0) this.pick(c, this.sweep); });
    for (const end of ['pointerup', 'pointercancel']) document.body.addEventListener(end, () => { this.sweep = null; });
  }
  /** Shows these cards from left to right. */
  show(cards: readonly number[], dim: (c: number) => boolean = () => false): void {
    const lang = document.documentElement.lang;
    if (lang !== this.lang) { this.lang = lang; this.made.clear(); this.row = ''; }
    const focus = (document.activeElement as HTMLElement | null)?.dataset.c;
    const buttons = cards.map((c, i) => {
      let b = this.made.get(c);
      if (!b) this.made.set(c, (b = this.look.face(c)));
      const e = b;
      b.dataset.c = String(c);
      b.style.setProperty('--i', String(i));
      b.classList.toggle('up', this.picked.has(c));
      b.classList.toggle('same', i > 0 && !!this.look.same?.(cards[i - 1], c));
      b.classList.toggle('dim', dim(c));
      b.setAttribute('aria-pressed', String(this.picked.has(c)));
      // A press is dealt with above, so that a finger can sweep over several. This is for the keyboard.
      b.onclick = (e) => { if (!e.detail) this.toggle(c); };
      if (focus === String(c)) queueMicrotask(() => e.focus());
      return b;
    });
    // The same row is left alone.
    const row = cards.join();
    if (row === this.row && this.root.firstChild) return;
    this.row = row;
    // Upright phones show the halves as two rows, everybody else as one.
    const half = cards.length > (this.look.row ?? 7) ? Math.ceil(cards.length / 2) : cards.length;
    this.root.replaceChildren(...[buttons.slice(0, half), buttons.slice(half)].filter((h) => h.length).map((h) => { const d = document.createElement('div'); d.append(...h); return d; }));
  }
  pick(c: number, on: boolean): void {
    if (this.picked.has(c) === on) return;
    if (on) this.picked.add(c); else this.picked.delete(c);
    const b = this.root.querySelector(`[data-c="${c}"]`)!;
    b.classList.toggle('up', on);
    b.setAttribute('aria-pressed', String(on));
    this.look.changed();
  }
  toggle(c: number): void { this.pick(c, !this.picked.has(c)); }
  /** Puts back what is no longer in the hand. */
  keep(cards: readonly number[]): void { this.picked = new Set([...this.picked].filter((c) => cards.includes(c))); }
  /** A new deal: they come in one after another. */
  dealt(): void { this.made.clear(); this.row = ''; this.picked.clear(); this.stood = 0; this.root.classList.add('dealt'); setTimeout(() => this.root.classList.remove('dealt'), 750); }

  private get cards(): HTMLElement[] { return [...this.root.querySelectorAll<HTMLElement>('.card')]; }
  /** The arrow keys. True if it was one of them. */
  key(code: string): boolean {
    const cards = this.cards, at = cards.indexOf(document.activeElement as HTMLElement), go: Record<string, () => void> = {
      ArrowLeft: () => cards[at < 0 ? cards.length - 1 : (at + cards.length - 1) % cards.length]?.focus(), ArrowRight: () => cards[(at + 1) % cards.length]?.focus(),
      ArrowUp: () => cards[at]?.click(), ArrowDown: () => cards[at]?.click(),
    };
    go[code]?.();
    return code in go;
  }
  /** A gamepad: `way` is where a stick or the cross was pushed, `yes` whether to pick. True if a card had to be found first, so nothing else counts yet. */
  steer(way: readonly number[] | null | undefined, yes: boolean): boolean {
    const cards = this.cards, at = cards.indexOf(document.activeElement as HTMLElement);
    if (at < 0) { cards[Math.min(this.stood, cards.length - 1)]?.focus(); return true; }
    this.stood = at;
    const c = Number(cards[at].dataset.c);
    if (way?.[0]) cards[(at + way[0] + cards.length) % cards.length].focus(); else if (way) this.pick(c, way[1] < 0);
    if (yes) this.toggle(c);
    return false;
  }
}
/** Chrome gives no click for a tap that follows closely on a drag, so Play would miss right after a sweep. The finger lifting counts instead. */
export function tappable(root: HTMLElement): void {
  root.addEventListener('touchend', (e) => {
    const b = (e.target as HTMLElement).closest('button'), t = e.changedTouches[0];
    if (!b || b.disabled || !b.contains(document.elementFromPoint(t.clientX, t.clientY))) return;
    e.preventDefault();
    b.click();
  }, { passive: false });
}
