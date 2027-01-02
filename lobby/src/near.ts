// The rooms in the same network, beside the code: one presses a room and is in it. It looks only while it is to be seen.
import { GAMES } from 'virtual:cast';
import type { Found, Nearby } from 'syndroo/lan';
import { nearby } from './company';
import { prefs } from './prefs';
import { WORDS } from './words';

const $ = (id: string): HTMLElement => document.getElementById(id)!;
const t = () => WORDS[prefs.lang];

export class Near {
  private find: Nearby | null = null;
  private rows = new Map<string, HTMLButtonElement>();
  /** `picks` gets the code of a room, or why one cannot go in. */
  constructor(private picks: (code: string, no: Found['no']) => void) {}
  /** The room of the server on this computer is not in it: it has a button of its own. */
  look(on: boolean): boolean {
    if (!on) { this.find?.close(); this.find = null; return false; }
    if (!this.find && (this.find = nearby())) this.find.on('change', () => this.show());
    this.show();
    return !!this.find;
  }
  /** Each room keeps its button, so that one stays on it while others come and go. */
  show(): void {
    const rooms = this.find?.rooms ?? [], list = $('nearList'), no = this.find?.no ?? '', had = list.contains(document.activeElement);
    for (const [id, b] of this.rows) if (!rooms.some((r) => r.id === id)) { b.remove(); this.rows.delete(id); }
    for (const r of rooms) {
      let b = this.rows.get(r.id);
      if (!b) { b = document.createElement('button'); b.append(...['b', 'em', 'small'].map((k) => document.createElement(k))); this.rows.set(r.id, b); list.append(b); const at = b; b.onfocus = () => at.scrollIntoView({ block: 'nearest' }); }
      // It came over the network, so only what is known is taken.
      const d = (r.data && typeof r.data === 'object' ? r.data : {}) as { in?: unknown }, game = GAMES.find((g) => g.id === d.in);
      const [name, people, line] = b.children;
      name.textContent = r.name || r.code;
      people.textContent = `${r.people}/${r.seats}`;
      line.textContent = [r.no === 'full' ? t().nearFull : r.no === 'closed' ? t().nearShut : r.no === 'version' ? t().nearOld : game ? t().playing.replace('{game}', game.name[prefs.lang]) : r.served ? t().nearServer : t().nearFree, r.code].join(' · ');
      b.classList.toggle('shut', !!r.no);
      b.onclick = () => this.picks(r.code, r.no);
    }
    $('nearLine').textContent = no === 'blocked' ? t().nearBlocked : no === 'offline' ? t().offline : rooms.length ? '' : this.find?.searching ? t().nearSeek : t().nearNone;
    $('nearLine').hidden = !$('nearLine').textContent;
    // The room one was on has gone.
    if (had && !list.contains(document.activeElement)) (list.querySelector('button') ?? $('byList')).focus({ preventScroll: true });
  }
}
