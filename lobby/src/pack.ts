// What to take along into a game: something to eat, one thing and one charm, out of what one has. shared/content/kit.ts keeps
// it, and the game reads it there when a round begins.
import { SORTS, counts, goodOf, kit, setCounts, take, type Sort } from '../../shared/content/kit';
import { putOn, stuff, wearOf } from './goods';
import { doesOf, nameOf, say } from './goods-words';
import { icon } from './wear/dress';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
/** A game here, and what of all this it knows, by the names in `LIMITS`. */
export interface Goes { id: string; name: string; boosts: string[]; /** Friends play it on the same side, so what they bring may count. */ shared: boolean }
interface Asks { sing(what: 'pick'): void; /** One wears something else now. */ looks(): void; /** There is a room, in which this device may give out a round. */ leads(): boolean }
/** Whether it does something in this game. */
export const fits = (id: string, g: Goes): boolean => Object.keys(goodOf(id)?.gives ?? {}).some((k) => g.boosts.includes(k));

export class Pack {
  private game: Goes | null = null;
  constructor(private asks: Asks) {}
  open(g: Goes): void { this.game = g; this.show(); this.first().focus({ preventScroll: true }); }
  private first(): HTMLElement { return $('packRows').querySelector<HTMLElement>('[aria-pressed=true]') ?? $('packRows').querySelector('button')!; }
  /** What one has of a sort, with what is taken along already. */
  private has(s: Sort): string[] { const k = kit(); return s === 'charm' ? stuff().own.filter((id) => wearOf(id)?.slot === 'charm') : Object.keys(k.bag).filter((id) => goodOf(id)?.sort === s); }
  private choose(s: Sort, id: string): void {
    if (s === 'charm') { putOn('charm', id || undefined); this.asks.looks(); } else take(s, id);
    this.asks.sing('pick'); this.show();
    $('packRows').querySelector<HTMLElement>(`[data-sort=${s}] [data-id="${id}"]`)?.focus({ preventScroll: true });
  }
  private tell(id: string): void {
    const g = this.game!;
    $('packThing').textContent = id ? nameOf(id) : say('nothing');
    $('packLine').textContent = !id ? say('packLine') : fits(id, g) ? doesOf(id) : say('noUse');
  }
  /** Whether any of it counts in the room, for whoever leads it. */
  private rule(): HTMLElement {
    const row = document.createElement('div'), head = document.createElement('h3'), all = document.createElement('div');
    row.dataset.sort = 'room'; head.textContent = say('room');
    for (const on of [true, false]) {
      const b = document.createElement('button'), name = document.createElement('b');
      b.dataset.id = on ? 'on' : 'off'; b.setAttribute('aria-pressed', String(counts() === on)); name.textContent = say(on ? 'countsOn' : 'countsOff'); b.append(name);
      b.onfocus = () => { $('packThing').textContent = name.textContent; $('packLine').textContent = say('roomLine'); };
      b.onclick = () => { setCounts(on); this.asks.sing('pick'); this.show(); $('packRows').querySelector<HTMLElement>(`[data-sort=room] [data-id=${b.dataset.id}]`)?.focus({ preventScroll: true }); };
      all.append(b);
    }
    row.append(head, all);
    return row;
  }
  show(): void {
    const g = this.game; if (!g) return;
    const k = kit();
    $('packName').textContent = say('packFor', { name: g.name });
    $('packRows').replaceChildren(...SORTS.map((s) => {
      const row = document.createElement('div'), head = document.createElement('h3'), all = document.createElement('div');
      row.dataset.sort = s; head.textContent = say(s);
      for (const id of ['', ...this.has(s)]) {
        const b = document.createElement('button'), name = document.createElement('b'), n = k.bag[id] ?? 0, on = (k.take[s] ?? '') === id;
        b.dataset.id = id; b.setAttribute('aria-pressed', String(on));
        if (id) { const c = icon(id); c.className = 'pix'; b.append(c); b.classList.toggle('idle', !fits(id, g)); }
        name.textContent = id ? nameOf(id) : say('nothing'); b.append(name); b.setAttribute('aria-label', name.textContent + (n ? ` ×${n}` : ''));
        if (n) { const e = document.createElement('em'); e.textContent = `×${n}`; b.append(e); }
        b.onfocus = () => this.tell(id); b.onpointerenter = (e) => { if (e.pointerType === 'mouse') this.tell(id); };
        b.onclick = () => this.choose(s, id);
        all.append(b);
      }
      row.append(head, all);
      return row;
    }), ...(g.shared && this.asks.leads() ? [this.rule()] : []));
    $('packShop').lastElementChild!.textContent = say('toShop');
  }
}
/** The little pictures on the card of a game. */
export function along(box: HTMLElement, g: Goes): void {
  const t = kit().take;
  box.replaceChildren(...SORTS.flatMap((s) => { const id = t[s]; if (!id) return []; const c = icon(id); c.className = 'pix'; c.classList.toggle('idle', !fits(id, g)); return [c]; }));
}
