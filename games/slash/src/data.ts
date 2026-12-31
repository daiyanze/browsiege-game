// All the numbers of the game. Times are in steps of 1/60 second.
export const HZ = 60;
export const LEVELS = ['easy', 'normal', 'hard'] as const;
export type Level = (typeof LEVELS)[number];
export const WAYS = ['left', 'right', 'up', 'down'] as const;
export type Way = (typeof WAYS)[number];
/** As on the screen: x goes right, y goes down. */
export const TO: Record<Way, [number, number]> = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
export const AGAINST: Record<Way, Way> = { left: 'right', right: 'left', up: 'down', down: 'up' };

export interface Rules {
  /** From one banner to the next, in the first wave and in the last. An arm has to get there. */
  beat: [first: number, last: number];
  /** How long a banner is on its way. */
  flight: number;
  /** So far off it still counts, and so far off it is perfect. */
  good: number; perfect: number;
  /** What a banner costs that gets through or is cut the wrong way, and a letter that is cut. */
  hurt: number; sorry: number;
  /** How many cuts the last one takes. */
  boss: number;
}
export const RULES: Record<Level, Rules> = {
  easy: { beat: [62, 50], flight: 140, good: 17, perfect: 7, hurt: 7, sorry: 7, boss: 10 },
  normal: { beat: [50, 37], flight: 116, good: 14, perfect: 5, hurt: 10, sorry: 10, boss: 14 },
  hard: { beat: [38, 29], flight: 92, good: 11, perfect: 4, hurt: 11, sorry: 12, boss: 18 },
};
/** How many beats each wave has. */
export const WAVES = [14, 18, 20, 22, 24];
/** Beats without anything between two waves, for the arm. */
export const BREAK = 4;
export let HEALTH = 100;
/** Every so many cuts in a row there is some health, and the score counts once more, up to so many times. */
export let ROW = 10, HEAL = 6, MOST = 4;
export const POINTS = { good: 50, perfect: 100, letter: 100, gift: 200, shield: 100 };
/** With this share of its flight left, one that turns has turned, and one that loads shows its arrow. */
export let SHOWN = 0.45;
/** How likely each of these is where it may come. `more` times as many of them fit into a wave. */
export const OFTEN = { letter: 0.55, thick: 0.2, turn: 0.3, load: 0.35, more: 1 };
/** For mods. */
export function tune(m: { health?: number; row?: number; heal?: number; most?: number; shown?: number }): void { HEALTH = m.health ?? HEALTH; ROW = m.row ?? ROW; HEAL = m.heal ?? HEAL; MOST = m.most ?? MOST; SHOWN = m.shown ?? SHOWN; }
/** A banner counts as missed only so much later, because a swing takes a while from the phone to here. */
export const LATE = 9;
/** A cut may lean this far to the side of the arrow: the cosine of 60 degrees. */
export const LEAN = 0.5;
/** How many texts there are for a banner, in every language. */
export const TEXTS = 10;
