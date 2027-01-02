// The scoreboard: how every game went so far, and the last rounds one by one. The games write their rounds down by
// themselves (shared/content/scores.ts); this only shows them, here over the page and as a picture for the board in the hall.
import { GAMES } from 'virtual:cast';
import { bestKey, scores, type Round, type Total, type Unit } from '../../shared/content/scores';
import { say } from './goods-words';
import { scoreboard } from './hall/art';
import { Pages } from './pages';
import { prefs } from './prefs';
import { icon } from './wear/dress';
import { LANGS, WORDS } from './words';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const put = (text: string, what: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (all, k) => String(what[k] ?? all));
const INK: Record<Round['r'], string> = { won: '#7fe08a', lost: '#ff8a80', draw: '#ffd23f', done: '#cdb9d6' };
const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const nameOf = (id: string): string => GAMES.find((g) => g.id === id)?.name[prefs.lang] ?? id;
/** A result in words. */
function tell(u: Unit, [a, b]: number[]): string {
  if (u === 'time') return clock(a);
  return put(WORDS[prefs.lang][`u_${u}`], { a: a.toLocaleString(LANGS[prefs.lang][0]), b });
}
function bestOf(t: Total, id: string, rounds: Round[]): string {
  // Of several maps or lengths, the one that was played last. What was done without any help comes first.
  const last = [...rounds].reverse().find((r) => r.g === id && r.u && !r.k && bestKey(r) in t.best), all = Object.keys(t.best), k = last ? bestKey(last) : all.find((b) => !b.endsWith('+')) ?? all[0];
  return k ? tell(k.split(/[:+]/)[0] as Unit, k.startsWith('place') ? [t.best[k], last?.n?.[1] ?? 0] : [t.best[k]]).replace(/\D+0$/, '') : '';
}

interface Asks { portrait(e: HTMLElement, id: string): void; knows(id: string): boolean; turned(byHand: boolean): void }
export class Board {
  readonly pages: Pages;
  private view: 'all' | 'log' = 'all';
  /** Only the rounds of this game. */
  private only = '';
  constructor(private asks: Asks) {
    this.pages = new Pages($('board'), () => (innerHeight < 480 ? { min: 290, max: 420, tall: 0, foot: 62, gap: 6 } : innerWidth < 760 ? { min: 260, max: 560, tall: 0, foot: 66, gap: 6 } : { min: 340, max: 470, tall: 0, foot: 80, gap: 10 }), asks.turned);
    $('boardAll').onclick = () => this.go('all');
    $('boardLog').onclick = () => this.go('log');
  }
  private go(view: 'all' | 'log'): void { const from = view === this.view ? 0 : view === 'log' ? 1 : -1; this.only = ''; this.view = view; this.show(from); }
  /** The other of the two. */
  by(): void { this.go(this.view === 'all' ? 'log' : 'all'); $(this.view === 'all' ? 'boardAll' : 'boardLog').focus({ preventScroll: true }); }
  open(): void { this.only = ''; this.view = 'all'; this.show(); $('boardAll').focus({ preventScroll: true }); }
  /** One step back from the rounds of one game. */
  back(): boolean {
    if (!this.only) return false;
    const id = this.only;
    this.only = ''; this.view = 'all'; this.show(-1);
    const e = $('board').querySelector<HTMLElement>(`[data-game="${id}"]`);
    if (e) { this.pages.show(e); e.focus({ preventScroll: true }); }
    return true;
  }
  /** How one game went so far, for the page about it. */
  told(id: string): string { const t = scores().totals[id]; return t?.n ? this.record(t) : ''; }
  show(from = 0): void {
    const t = WORDS[prefs.lang], { rounds, totals } = scores(), ids = Object.keys(totals).filter((g) => totals[g].n && GAMES.some((o) => o.id === g));
    const sum = (k: 'n' | 'w'): number => ids.reduce((n, g) => n + totals[g][k], 0);
    $('boardName').textContent = this.only ? nameOf(this.only) : ''; // All of them: that is what the page is called.
    $('boardSum').textContent = this.only ? this.record(totals[this.only]) : ids.length ? put(t.sum, { n: sum('n'), w: sum('w') }) : '';
    $('boardAll').setAttribute('aria-pressed', String(this.view === 'all')); $('boardLog').setAttribute('aria-pressed', String(this.view === 'log'));
    const last = (g: string): number => Math.max(0, ...rounds.filter((r) => r.g === g).map((r) => r.t));
    const list = this.view === 'all' ? ids.sort((a, b) => last(b) - last(a)).map((g) => this.total(g, totals[g], rounds))
      : rounds.filter((r) => ids.includes(r.g) && (!this.only || r.g === this.only)).reverse().map((r) => this.round(r));
    this.pages.box.replaceChildren(...list);
    $('board').querySelector<HTMLElement>('.pages')!.hidden = $('board').querySelector<HTMLElement>('.leaf')!.hidden = !list.length;
    $('boardNone').hidden = !!list.length;
    this.pages.set(list, from);
    $('boardKey').hidden = this.view !== 'all' || !list.length;
  }
  private record(o: Total): string {
    const t = WORDS[prefs.lang];
    return [put(t.won, { n: o.w }), o.l ? put(t.lost, { n: o.l }) : '', o.d ? put(t.drew, { n: o.d }) : ''].filter(Boolean).join('  ');
  }
  private total(id: string, o: Total, rounds: Round[]): HTMLElement {
    const t = WORDS[prefs.lang], e = document.createElement('button'), g = GAMES.find((x) => x.id === id)!, best = bestOf(o, id, rounds);
    e.dataset.game = id; e.style.setProperty('--p', g.paint);
    e.innerHTML = '<b></b><em></em><strong></strong><em></em>';
    e.children[0].textContent = g.name[prefs.lang];
    e.children[1].textContent = best ? `${t.best} ${best}` : '';
    e.children[2].textContent = this.record(o);
    e.children[3].textContent = o.top > 1 ? put(t.streak, { n: o.top }) : put(t.rounds, { n: o.n });
    e.onclick = () => { this.only = id; this.view = 'log'; this.show(1); $('boardLog').focus({ preventScroll: true }); };
    return e;
  }
  private round(r: Round): HTMLElement {
    const t = WORDS[prefs.lang], e = document.createElement('div'), when = new Date(r.t), today = when.toDateString() === new Date().toDateString();
    e.className = 'round'; e.style.setProperty('--p', GAMES.find((x) => x.id === r.g)!.paint);
    e.innerHTML = '<i class="who"></i><p><b></b><strong></strong></p><p><span></span><em></em></p>';
    const face = e.children[0] as HTMLElement;
    if (r.h && this.asks.knows(r.h)) this.asks.portrait(face, r.h); else face.style.visibility = 'hidden';
    const [name, how, what, at] = Array.from(e.querySelectorAll<HTMLElement>('b, strong, span, em'));
    name.textContent = nameOf(r.g);
    how.textContent = t[`r_${r.r}`]; how.style.color = INK[r.r];
    what.textContent = [r.u && r.n && r.u !== 'time' ? tell(r.u, r.n) : '', r.s ?? (r.u === 'time' && r.n) ? put(t.took, { t: clock(r.s ?? r.n![0]) }) : ''].filter(Boolean).join('  ');
    if (r.k) { const c = icon('clover'); c.className = 'pix'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', say('helped')); c.title = say('helped'); how.before(c); }
    at.textContent = new Intl.DateTimeFormat(LANGS[prefs.lang][0], today ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } : { hourCycle: 'h23', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }).format(when);
    return e;
  }
}
/** What stands on the board in the hall. */
export function boardPicture(): HTMLCanvasElement {
  const t = WORDS[prefs.lang], { rounds, totals } = scores(), all = Object.entries(totals).filter(([g]) => GAMES.some((o) => o.id === g)).map(([, o]) => o);
  const known = rounds.filter((r) => GAMES.some((o) => o.id === r.g));
  return scoreboard(t.scores, [[all.reduce((n, o) => n + o.n, 0), t.b_rounds], [all.reduce((n, o) => n + o.w, 0), t.b_won], [Math.max(0, ...all.map((o) => o.top)), t.b_row]],
    known.slice(-4).reverse().map((r) => ({ name: nameOf(r.g), how: r.u && r.n && r.u !== 'place' ? tell(r.u, r.n) : r.u && r.n ? `${r.n[0]} / ${r.n[1]}` : '', end: t[`r_${r.r}`], ink: INK[r.r] })), t.noScores);
}
