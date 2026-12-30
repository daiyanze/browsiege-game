// The face of a playing card, for every card game: large signs, and our animals on the jack, the queen and the king.
// How big it is and where the signs stand is up to the page's CSS: `.card`, `b`, `.tiny`, `.pip`, `img`.
import type { HeroId } from './cast';

const SVG = 'http://www.w3.org/2000/svg';
/** Hearts, diamonds, spades, clubs, each 20 by 20. */
const SHAPES = [
  'M10 18.5 2.2 10.4A4.9 4.9 0 0 1 9.2 3.6l.8.9.8-.9a4.9 4.9 0 0 1 7 6.8z',
  'M10 1 17 10 10 19 3 10z',
  'M10 1.2C12.4 5 18 7.8 18 11.8a4 4 0 0 1-6.7 3c.2 1.7.8 3 1.7 4H7c.9-1 1.5-2.3 1.7-4a4 4 0 0 1-6.7-3C2 7.8 7.6 5 10 1.2z',
  'M10 1.3a4.1 4.1 0 0 1 3.5 6.3 4.2 4.2 0 1 1-2.2 6.6c.2 1.9.8 3.4 1.7 4.5H7c.9-1.1 1.5-2.6 1.7-4.5a4.2 4.2 0 1 1-2.2-6.6A4.1 4.1 0 0 1 10 1.3z',
];
export const COURT: Record<string, HeroId> = { J: 'raccoon', Q: 'flamingo', K: 'lion' };

export function pip(suit: number, cls: string): SVGElement {
  const v = document.createElementNS(SVG, 'svg'), p = document.createElementNS(SVG, 'path');
  v.setAttribute('class', cls);
  v.setAttribute('viewBox', '0 0 20 20');
  p.setAttribute('d', SHAPES[suit]);
  v.append(p);
  return v;
}
/** `sign` is A, 2 to 10, J, Q or K. `name` is read out. `picture` gives an animal's image. */
export function cardFace(sign: string, suit: number, name: string, picture: (h: HeroId) => string, button = false): HTMLElement {
  const e = document.createElement(button ? 'button' : 'span'), b = document.createElement('b');
  e.className = `card${suit < 2 ? ' red' : ''}`;
  if (!button) e.setAttribute('role', 'img');
  e.setAttribute('aria-label', name);
  b.textContent = sign;
  if (sign === '10') b.className = 'wide';
  e.append(b, pip(suit, 'tiny'));
  if (COURT[sign]) { const i = new Image(); i.src = picture(COURT[sign]); i.alt = ''; i.draggable = false; e.append(i); } else e.append(pip(suit, 'pip'));
  return e;
}
/** A joker: our badger, in colour or grey. */
export function jokerFace(colour: boolean, name: string, picture: (h: HeroId) => string, button = false): HTMLElement {
  const e = document.createElement(button ? 'button' : 'span'), b = document.createElement('b'), i = new Image();
  e.className = `card joker ${colour ? 'red' : 'grey'}`;
  if (!button) e.setAttribute('role', 'img');
  e.setAttribute('aria-label', name);
  b.textContent = 'JOKER';
  i.src = picture('badger'); i.alt = ''; i.draggable = false;
  e.append(b, i);
  return e;
}
