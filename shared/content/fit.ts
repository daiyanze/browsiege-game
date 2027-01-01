import { Fit } from '../engine';

/** What a part of a title can be. */
type Part = 'hero' | 'map' | 'match' | 'keys' | 'rules' | 'cars' | 'more' | 'look' | 'level';
type Lang = 'zh' | 'en' | 'fr' | 'de' | 'pt';
const WORDS: Record<Lang, Record<Part | 'done', string>> = {
  zh: { hero: '角色', map: '地图', match: '对局', keys: '操作', rules: '玩法', cars: '载具', more: '更多', look: '外观', level: '关卡', done: '好了' },
  en: { hero: 'Animal', map: 'Map', match: 'Match', keys: 'Controls', rules: 'How to play', cars: 'Vehicles', more: 'More', look: 'Looks', level: 'Level', done: 'Done' },
  fr: { hero: 'Animal', map: 'Carte', match: 'Partie', keys: 'Commandes', rules: 'Règles', cars: 'Véhicules', more: 'Plus', look: 'Apparence', level: 'Niveau', done: 'OK' },
  de: { hero: 'Tier', map: 'Karte', match: 'Partie', keys: 'Steuerung', rules: 'Anleitung', cars: 'Fahrzeuge', more: 'Mehr', look: 'Aussehen', level: 'Level', done: 'Fertig' },
  pt: { hero: 'Animal', map: 'Mapa', match: 'Partida', keys: 'Controles', rules: 'Como jogar', cars: 'Veículos', more: 'Mais', look: 'Visual', level: 'Fase', done: 'Pronto' },
};
/** They come first in the page, so whatever a game writes about the same thing wins. */
const LOOK = `[data-unfold],[data-fold-close]{min-height:44px;padding:4px 14px;border-radius:11px;background:#ffffff24;color:inherit;font-weight:700;line-height:1.25}
[data-unfold] span{font-size:12px;opacity:.8}[data-unfold]:has(b:empty) span{font-size:15px;opacity:1}[data-unfold] b{font-size:15px;font-weight:800}
[data-unfolded]:before{display:block;width:100%;margin-bottom:4px;font-size:20px;text-align:center}
@media(pointer:coarse){#title[data-fit] .plain{min-width:44px}#title[data-fit] #heroes[data-fold]{grid-template-columns:repeat(auto-fill,minmax(43px,1fr))}#title[data-fit] #heroes[data-fold] button{min-height:44px;align-items:center}}`;

/** Closes the part of a title that lies open, if there is one. */
export const unfolded = (): boolean => fits.some((f) => f.open && f.close());
const fits: Fit[] = [];

/**
 * Makes a title fit into every window, with the engine's `Fit`: first the page's own `[data-tight]` styles, then
 * these parts become buttons, the last one of the page first. `parts` says by id what each of them is.
 * The names follow the language of the page, and Escape closes an open part. `hands` with `around` does the same for a gamepad; elsewhere call `close` where it goes back.
 */
export function fitted(id: string, parts: Record<string, Part> = {}): Fit {
  const html = document.documentElement, panel = document.getElementById(id)!;
  if (!document.querySelector('style[data-fitted]')) {
    const style = document.createElement('style');
    style.dataset.fitted = '';
    style.textContent = LOOK;
    document.head.prepend(style);
  }
  const speak = (): void => {
    const w = WORDS[html.lang.slice(0, 2) as Lang] ?? WORDS.en;
    for (const [part, name] of Object.entries(parts)) { const e = document.getElementById(part); if (e && e.dataset.fold !== w[name]) e.dataset.fold = w[name]; }
    if (panel.dataset.close !== w.done) panel.dataset.close = w.done;
  };
  speak();
  const again = new MutationObserver(speak);
  again.observe(html, { attributeFilter: ['lang'] });
  // Some draw their title anew.
  again.observe(panel, { childList: true });
  const fit = new Fit(panel);
  fits.push(fit);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.isComposing && fit.open && fit.close()) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  return fit;
}
