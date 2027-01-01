// Whoever is chosen in the lobby is also chosen in every game that has them. The games keep their hero under their
// own keys, as they always did, so somebody chosen inside of a game stays until the lobby is asked again.
import { WHO } from 'virtual:cast';
import { keep, keepText, kept } from '../../shared/engine';

interface Place { put(hero: string): void }
const named = (key: string): Place => ({ put: (hero) => keep(key, { ...kept(key), hero }) });
const plain = (key: string): Place => ({ put: (hero) => keepText(key, hero) });
/** By their number in the list. */
const numbered = (key: string): Place => ({ put: (hero) => keep(key, { ...kept(key), hero: WHO[key].indexOf(hero) }) });

// Each on lines of its own: for the phone app, lobby/build.mjs leaves out those of games that it does not have.
const PLACES: Record<string, Place> = {
  bubbles: named('bubbles'),
  climb: named('climb'),
  partners: named('partners'),
  poker: named('poker'),
  pool: named('pool'),
  brawl: named('brawl'),
  closeall: named('closeall'),
  hoops: named('hoops'),
  run: named('run'),
  admin: named('admin'),
  blackjack: named('blackjack'),
  hearts: named('hearts'),
  maximize: named('maximize'),
  xiangqi: named('xiangqi'),
  chess: named('chess'),
  gomoku: named('gomoku'),
  mahjong: named('mahjong'),
  cache: named('cache'),
  slots: named('slots'),
  plug: named('plug'),
  patch: named('patchday'),
  slide: named('slide'),
  // The captain is the one on the flag, and the ship is painted in the same colours unless it was painted otherwise.
  blockade: { put(hero) { const was = kept('blockade'); keep('blockade', { ...was, flag: hero, ...(was.paint && was.paint !== (was.flag ?? 'badger') ? {} : { paint: hero }) }); } },
  unpack: numbered('unpack'),
  busyline: numbered('busyline'),
  escape: plain('exit404-hero'),
  combo: plain('combo-hero'),
  // Three of them fight one after the other. The first is the one from the lobby.
  fighter: { put(hero) {
    const was = kept('fighter'), team = Array.isArray(was.team) && was.team.length === 3 ? (was.team as string[]) : ['kangaroo', 'badger', 'penguin'];
    keep('fighter', { ...was, team: [hero, ...team.filter((h) => h !== hero)].slice(0, 3) });
  } },
};
/** The games in which somebody can be the hero of the lobby. */
export const gamesOf = (hero: string): string[] => Object.keys(PLACES).filter((g) => WHO[g].includes(hero));
export function choose(hero: string): void { for (const g of gamesOf(hero)) PLACES[g].put(hero); }
