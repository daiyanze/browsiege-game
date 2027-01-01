// The help desk finds a game: one says what one likes, and it names three. It knows only what the lobby knows anyway, so
// a new game is among them by itself.
import { CAST, GAMES } from 'virtual:cast';
import { scores } from '../../shared/content/scores';
import { gamesOf } from './heroes';
import { prefs } from './prefs';
import { WORDS } from './words';

const $ = (id: string): HTMLElement => document.getElementById(id)!;
const LIKES = { kind: ['all', 'versus', 'adventure', 'table', 'puzzle', 'sport'], hero: ['any', 'mine'], seen: ['any', 'new', 'old'] } as const;
type What = keyof typeof LIKES;
interface Asks { sing(what: 'tick' | 'move'): void; /** Shows everything about this game. */ about(id: string): void; art(id: string): string }

export class Ask {
  private at: Record<What, string> = { kind: 'all', hero: 'any', seen: 'any' };
  private from = 0;
  /** In another order with every visit. */
  private order: string[] = [];
  constructor(private asks: Asks) { $('askMore').onclick = () => { this.from += 3; asks.sing('move'); this.show(); }; }
  open(): void { this.from = 0; this.order = GAMES.map((g) => [Math.random(), g.id] as const).sort((a, b) => a[0] - b[0]).map(([, id]) => id); this.show(); document.querySelector<HTMLElement>('#askRows button')?.focus({ preventScroll: true }); }
  private get fits(): string[] {
    const mine = new Set(gamesOf(prefs.hero)), { totals } = scores(), { kind, hero, seen } = this.at;
    return this.order.filter((id) => (kind === 'all' || GAMES.find((g) => g.id === id)!.kind === kind) && (hero === 'any' || mine.has(id)) && (seen === 'any' || !!totals[id]?.n === (seen === 'old')));
  }
  show(): void {
    const t = WORDS[prefs.lang], now = document.activeElement as HTMLElement | null, back = now?.closest('#askRows') ? now.dataset.is : '';
    const names: Record<string, string> = { all: t.askAny, versus: t.versus, adventure: t.adventure, table: t.table, puzzle: t.puzzle, sport: t.sport, any: t.askAny, mine: CAST[prefs.hero].name[prefs.lang], new: t.seenNew, old: t.seenOld };
    $('askRows').replaceChildren(...(Object.keys(LIKES) as What[]).map((k) => {
      const row = document.createElement('div'), name = document.createElement('span'), box = document.createElement('div');
      name.textContent = { kind: t.askWhat, hero: t.askHero, seen: t.askSeen }[k];
      box.append(...LIKES[k].map((v) => { const b = document.createElement('button'); b.textContent = names[v]; b.dataset.is = `${k}-${v}`; b.setAttribute('aria-pressed', String(this.at[k] === v)); b.onclick = () => { this.at[k] = v; this.from = 0; this.asks.sing('tick'); this.show(); }; return b; }));
      row.append(name, box); return row;
    }));
    const all = this.fits, three = all.length <= 3 ? all : [0, 1, 2].map((i) => all[(this.from + i) % all.length]);
    $('askGames').replaceChildren(...three.map((id) => {
      const g = GAMES.find((o) => o.id === id)!, b = document.createElement('button'), img = new Image(), text = document.createElement('div'), n = document.createElement('b'), l = document.createElement('span');
      b.dataset.game = id; b.style.setProperty('--p', g.paint); b.style.setProperty('--i', g.ink);
      img.alt = ''; img.src = this.asks.art(id); n.textContent = g.name[prefs.lang]; l.textContent = g.line[prefs.lang];
      text.append(n, l); b.append(img, text); b.onclick = () => this.asks.about(id); return b;
    }));
    $('askNone').hidden = !!all.length; $('askNone').textContent = t.askNone;
    ($('askMore') as HTMLButtonElement).disabled = all.length <= 3;
    if (back) document.querySelector<HTMLElement>(`#askRows [data-is=${back}]`)?.focus({ preventScroll: true });
  }
}
