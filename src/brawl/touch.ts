// Playing with two thumbs: the left one steers from wherever it lands, the right one has four buttons.
// It reads touch events and not pointer events, as the other games do: phones agree on these.
import { idle, type Input } from './sim';

export type Button = 'hit' | 'jump' | 'trick' | 'guard';
const REACH = 46;

export class Touch {
  private stick: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  private on = new Map<number, Button | null>();
  private tapped = new Set<Button>();
  private buttons: [Button, HTMLElement][];
  private knob: HTMLElement;

  constructor(private pad: HTMLElement, private base: HTMLElement, wake: () => void) {
    this.knob = base.firstElementChild as HTMLElement;
    this.buttons = ([...pad.querySelectorAll('[data-b]')] as HTMLElement[]).map((el) => [el.dataset.b as Button, el]);
    const opts = { passive: false };
    pad.addEventListener('touchstart', (e) => {
      e.preventDefault();
      wake();
      // A finger whose end never arrived must not hold anything for ever.
      const there = new Set(Array.from(e.touches).map((t) => t.identifier));
      if (this.stick && !there.has(this.stick.id)) this.stick = null;
      for (const id of [...this.on.keys()]) if (!there.has(id)) this.on.delete(id);
      for (const t of Array.from(e.changedTouches)) {
        const b = this.under(t.clientX, t.clientY, 1.25);
        if (b) { this.on.set(t.identifier, b); this.tapped.add(b); }
        else if (!this.stick && t.clientX < innerWidth * 0.55) this.stick = { id: t.identifier, x: t.clientX, y: t.clientY, dx: 0, dy: 0 };
      }
      this.show();
    }, opts);
    pad.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) {
        const s = this.stick;
        if (s && s.id === t.identifier) {
          s.dx = t.clientX - s.x;
          s.dy = t.clientY - s.y;
          // The middle comes along, so that turning round never takes a long way back.
          const d = Math.hypot(s.dx, s.dy);
          if (d > REACH) { const k = (d - REACH) / d; s.x += s.dx * k; s.y += s.dy * k; s.dx -= s.dx * k; s.dy -= s.dy * k; }
        } else if (this.on.has(t.identifier)) {
          // A thumb may slide from one button to the next.
          const b = this.under(t.clientX, t.clientY, 1);
          if (b && b !== this.on.get(t.identifier)) { this.on.set(t.identifier, b); this.tapped.add(b); }
        }
      }
      this.show();
    }, opts);
    for (const type of ['touchend', 'touchcancel'] as const) pad.addEventListener(type, (e) => {
      e.preventDefault();
      for (const t of Array.from(e.changedTouches)) { if (this.stick?.id === t.identifier) this.stick = null; this.on.delete(t.identifier); }
      this.show();
    }, opts);
  }
  private under(x: number, y: number, k: number): Button | null {
    let best: Button | null = null;
    let least = 1;
    for (const [b, el] of this.buttons) {
      const r = el.getBoundingClientRect();
      const d = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) / ((r.width / 2) * k);
      if (d < least) { least = d; best = b; }
    }
    return best;
  }
  private show(): void {
    const s = this.stick;
    const r = this.pad.getBoundingClientRect();
    this.base.classList.toggle('on', !!s);
    this.base.style.transform = s ? `translate(${s.x - r.left - this.base.offsetLeft - this.base.offsetWidth / 2}px,${s.y - r.top - this.base.offsetTop - this.base.offsetHeight / 2}px)` : '';
    this.knob.style.transform = s ? `translate(${s.dx}px,${s.dy}px)` : '';
    const now = new Set(this.on.values());
    for (const [b, el] of this.buttons) el.classList.toggle('on', now.has(b));
  }
  clear(): void { this.stick = null; this.on.clear(); this.tapped.clear(); this.show(); }
  read(): Input {
    const now = new Set<Button | null>([...this.on.values(), ...this.tapped]);
    this.tapped.clear();
    const i: Input = { ...idle(), jump: now.has('jump'), hit: now.has('hit'), trick: now.has('trick'), guard: now.has('guard') };
    if (this.stick) {
      const { dx, dy } = this.stick;
      if (Math.abs(dx) > 11 && Math.abs(dx) > Math.abs(dy) * 0.45) i.x = Math.sign(dx);
      if (dy < -20 && -dy > Math.abs(dx) * 0.75) i.y = 1;
      // Dropping through a platform by accident is worse than having to pull harder.
      if (dy > 24 && dy > Math.abs(dx) * 1.1) i.y = -1;
    }
    return i;
  }
}
