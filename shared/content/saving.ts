// What the player has set in the lobby to save power, for a game that is open inside of it: how many pictures there are
// in a second and how sharp they are. The engine does the rest, and never holds back a round with friends.
// A device that is too slow for a game draws it less sharp by itself, and sharp again when it can.
import { autoSharp, picture } from '../engine';
import './renamed';

interface Set { most?: unknown; fine?: unknown }
/** The two limits of the lobby. Outside of it there are none. A game with the engine's `Settings` gives these to its `host`. */
export function saving(): { fps: number; sharp: number } {
  let set: Set | undefined;
  // The tests of the rules have no page.
  if (typeof document !== 'undefined' && document.documentElement?.dataset?.hall === 'lobby:') try { set = (window as { lobbyTuned?: Set }).lobbyTuned ?? JSON.parse(localStorage.getItem('lobby') ?? '{}'); } catch { /* As it comes. */ }
  return { fps: set?.most === 60 ? 60 : 0, sharp: set?.fine === 1.5 ? 1.5 : 2 };
}
Object.assign(picture, saving());
// The tests of the rules have no page.
if (typeof window !== 'undefined') autoSharp();
