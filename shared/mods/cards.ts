// What a mod's rules may do with cards in the games that whoever is out of them first wins: from the pile back into a hand, and out
// of a hand onto the pile. No card is ever there twice or lost, so the computer players can go on counting them.
import { amount } from './rules';

interface Hands { hands: number[][]; played: number[]; top: { cards: number[] } | null }
/** `up`: whether hands lie from the lowest to the highest. `but` stays where it is. */
export function shed(state: () => Hands, may: () => boolean, up = false, but: (card: number) => boolean = () => false, most = 20) {
  const seat = (p: unknown): number[] | null => { const h = may() ? state().hands[p as number] : null; return Array.isArray(h) && h.length ? h : null; };
  return {
    /** Takes `n` of the cards that have been played, and not those that are still to be beaten. */
    draw(p: number, n = 1): void {
      const s = state(), h = seat(p);
      if (!h) return;
      for (let i = Math.round(amount(n, 0, 10)); i > 0 && h.length < most; i--) {
        const free = s.played.filter((c) => !s.top?.cards.includes(c) && !but(c));
        if (!free.length) return;
        const c = free[(s.played.length * 7 + h.length * 3) % free.length];
        s.played.splice(s.played.indexOf(c), 1);
        h.push(c);
        h.sort((a, b) => (up ? a - b : b - a));
      }
    },
    /** Puts away the `n` lowest. The last one has to be played. */
    drop(p: number, n = 1): void {
      const h = seat(p);
      if (!h) return;
      for (let i = Math.round(amount(n, 0, 10)); i > 0 && h.length > 1; i--) {
        const free = h.filter((c) => !but(c));
        if (!free.length) return;
        const c = Math.min(...free);
        h.splice(h.indexOf(c), 1);
        state().played.push(c);
      }
    },
  };
}
