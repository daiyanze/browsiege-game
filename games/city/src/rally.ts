// Friends around a page of the popup tide: the panel before a run, how far the others are during it, and who held out longest.
import { Party, type Race } from '../../../shared/online';
import { online } from './online';
import type { HeroId } from './tide/data';

/** What the tide says and is told. The game itself knows nothing of a lobby. */
export interface Rally {
  /** The panel, while it is open. The page hears no keys then. */
  readonly sheet: HTMLElement | null;
  /** Ready for a run. `go` begins it, on every device at once, with the seed of all. */
  ready(hero: HeroId, go: (seed: number) => void): void;
  /** Waves that are through, foes that are gone, and whether it is over for oneself. */
  tell(waves: number, kills: number, out?: boolean): void;
  /** Out of the panel. False if it was not open. */
  back(): boolean;
  /** How it stands, for the page at the end. */
  lines(wave: (n: number) => string): string[];
  /** Out of the run for good, or done with it. */
  leave(): void;
}

/** `hush` shuts the ears of the game while the panel is open; `news` is called when the page at the end has to be drawn anew. */
export function rallyHere(lang: () => string, hush: (on: boolean) => void, news: () => void): Rally | null {
  let race: Race | null = null, go: ((seed: number) => void) | null = null;
  const party = Party.here<HeroId, null>({
    game: online, lang,
    begin(deal) { race = party!.playRace(draw); draw(); hush(false); go?.(deal.seed); },
    back() { leave(); hush(false); },
  });
  if (!party) return null;
  const row = document.createElement('div');
  row.id = 'rivals';
  row.style.cssText = 'position:fixed;z-index:2147483600;left:50%;bottom:calc(8px + env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:2px 14px;max-width:92vw;padding:5px 12px;border-radius:9px;background:#0b0f1acc;color:#fff;font:700 15px/1.4 system-ui,"PingFang SC","Microsoft YaHei",sans-serif;pointer-events:none';
  row.hidden = true;
  document.documentElement.append(row);
  function draw(): void {
    row.style.display = race ? 'flex' : 'none';
    if (race) row.replaceChildren(...race.order.map((r) => {
      const e = document.createElement('span'), dot = document.createElement('i');
      dot.style.cssText = `display:inline-block;width:10px;height:10px;margin-right:5px;border-radius:50%;background:${r.color}`;
      e.style.opacity = r.out || r.gone ? '.55' : '1';
      if (r.me) e.style.color = '#ffe14d';
      e.append(dot, `${r.name} ${r.far}`);
      return e;
    }));
    news();
  }
  function leave(): void { if (!race) return; race = null; party!.done(); draw(); }
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && party.sheet) { e.preventDefault(); party.back(); } });
  draw();
  return {
    get sheet() { return party.sheet; },
    ready(hero, fn) { leave(); go = fn; hush(true); party.ready(hero, null); },
    tell(waves, kills, out = false) { race?.tell(waves, false, { more: kills, out }); draw(); },
    back: () => party.back(),
    lines: (wave) => (race ? [race.first ? party.longest(race.first.id) : '', race.order.map((r, i) => `${i + 1}. ${r.name} ${wave(r.far)}`).join(' · ')].filter(Boolean) : []),
    leave,
  };
}
