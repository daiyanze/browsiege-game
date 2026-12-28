// Who can be played. Each one trades a bit of speed and gun damage for a gift that goes off by
// itself, as in the popup tide, so that a phone needs no further button. The gifts are in gifts.ts,
// the words in hero-words.ts and the frames in assets/heroes/, one row of the sheet for each entry.
/** Steps a second. Here, and not in sim.ts, because gifts.ts needs it before that has run. */
export const HZ = 60;

export interface Hero {
  /** Shares of the usual walking speed and gun damage. */
  speed: number; dmg: number;
  /** Seconds between two uses, and how near a zombie has to be for one. 0 for a gift that is always on. */
  cd: number; range: number;
  /** Gets over what stands around on the page, for a moment at a time. */
  flies?: boolean;
}
const hero = (speed: number, dmg: number, cd: number, range: number, flies = false): Hero => ({ speed, dmg, cd, range, flies });

/** The order is that of the sheet and of the choice. New ones go to the end. */
export const HEROES = {
  badger: hero(1, 1, 0, 0),
  croc: hero(0.97, 0.9, 2.4, 66),
  fox: hero(1.03, 0.92, 8.5, 210),
  kangaroo: hero(1, 0.85, 12.5, 190),
  raccoon: hero(1, 0.86, 8, 270),
  goat: hero(1, 0.9, 0, 0),
  puffer: hero(0.97, 0.85, 6.5, 72),
  penguin: hero(0.98, 0.82, 6.5, 260),
  octopus: hero(0.95, 0.8, 0.3, 330),
  bat: hero(1.04, 0.84, 5, 120, true),
  flamingo: hero(1.02, 0.85, 0.9, 320),
  snail: hero(0.98, 0.88, 0, 0),
  beaver: hero(0.98, 0.9, 13, 150),
  opossum: hero(1.02, 0.9, 50, 0),
  capybara: hero(0.97, 0.88, 6.5, 88),
  hamster: hero(1.03, 0.82, 7.5, 250),
  sloth: hero(0.95, 0.88, 6.5, 140),
  rooster: hero(1.02, 0.9, 10, 120),
  elephant: hero(0.98, 0.88, 8, 140),
  chameleon: hero(1, 0.9, 13, 92),
  crab: hero(0.97, 0.88, 2.2, 74),
  shark: hero(1.02, 0.92, 7, 88),
  bee: hero(1.05, 0.72, 0, 0, true),
  gorilla: hero(0.97, 0.88, 7, 92),
  panda: hero(0.98, 1, 5, 0),
  rabbit: hero(1.05, 0.92, 38, 0),
  turtle: hero(0.93, 0.88, 9, 72),
  frog: hero(1.03, 0.92, 5.5, 88),
  owl: hero(1, 0.9, 5, 380),
  peacock: hero(0.98, 0.88, 5, 150),
  spider: hero(1, 0.88, 9, 210),
  snake: hero(1, 0.85, 0, 0),
  duck: hero(1, 0.88, 13, 190),
  llama: hero(1, 0.88, 6.5, 120),
  pig: hero(1, 0.92, 0, 0),
  lion: hero(1, 0.92, 5, 130),
} satisfies Record<string, Hero>;
export type HeroId = keyof typeof HEROES;
export const CAST = Object.keys(HEROES) as HeroId[];

/** The goat rams after so many seconds without a stop, that much faster. */
export const RAM = { after: 1.1, speed: 1.1 };
/** Seconds that wings carry somebody over a block. */
export const WINGS = 1.6;
/** The snake's tail: links to begin with, kills for one more, and the most of them. */
export const TAIL = { links: 3, every: 4, most: 9, gap: 20 };
/** What the pig's guns gain with each kill, and at most. */
export const SAVINGS = { each: 0.02, most: 0.5 };
