// How the page around the game and the game in its sandboxed frame talk. The frame may hold a
// stranger's mod, so the page treats everything it says as a claim, not as a fact.
import { Lang } from '../i18n/lang';
import type { KeySet } from '../src/keys';

/** Set by the page in the frame before the game starts. */
export interface FrameConfig {
  lang: Lang;
  touch: boolean;
  /** A mod: a JSON file as text, or a script. */
  mod: { text: string; script: boolean } | null;
  /** Whether there is a list of games to go back to. */
  hall: boolean;
  /** The shop shows the mod's own items first. */
  fresh: boolean;
  /** How many byte coins the player has. */
  coins: number;
  /** Other keys that the player has chosen. */
  keys: KeySet | null;
  /** Tests look inside the game. */
  debug: boolean;
}

export type FromFrame =
  | { browsiege: 'ready'; id: string | null; version: string; name: string }
  | { browsiege: 'result'; waves: number; kills: number }
  | { browsiege: 'hall' }
  /** Byte coins were earned. Never believed of a frame that holds a mod. */
  | { browsiege: 'coins'; n: number }
  /** Other keys were chosen, or null for none. */
  | { browsiege: 'keys'; keys: KeySet | null }
  /** `fatal`: the game did not start. */
  | { browsiege: 'error'; text: string; fatal: boolean };

/** The best wave count so far, sent in reply to 'ready'. */
export interface ToFrame {
  browsiegeBest: number;
}
