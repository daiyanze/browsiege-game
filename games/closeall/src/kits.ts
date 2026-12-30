// What each hero can do. Nobody shares a blow with anybody else: the badger swings its key and bites, the
// kangaroo boxes and kicks, the gorilla has its weight, the fox its rod, its tail and its tricks.
// What the blows look like is in looks.ts. Times are in ticks of 1/60 second, lengths as in data.ts.
import type { Blow, HeroId, Swing } from './data';
import type { Box } from './moves';

export interface Move extends Swing {
  /** How fast it goes forward while it gets ready and hits. */
  go?: number;
  /** Hits again each so many ticks for as long as it is live; `last` is what is different about the last time. */
  every?: number; last?: Partial<Blow>;
  /** Leaves the ground that fast when it begins to hit. */
  rise?: number;
  /** Shakes the ground this far around when it hits, instead of what is in the box. */
  shock?: number;
}
export interface Kit {
  /** Blow, blow, blow: the last one ends the row. */
  chain: Move[];
  /** With up, from the third blow on: throws up high, and jump or blow goes after. */
  lift: Move;
  rush: Move;
  /** One after the other in the air, and from above onto the ground with down. */
  air: Move[]; dive: Move;
  /** The special with up and with down, where it is a blow. The others are in `OWN`. */
  up?: Move; down?: Move;
}
const box = (x0: number, x1: number, y: number, z0 = 0, z1 = 150): Box => ({ x: [x0, x1], y, z: [z0, z1] });
const up = (x1: number, y = 60): Box => box(-60, x1, y, -80, 140);
/** Keeps somebody standing for the next blow. */
const tap = { push: 50, lift: 0, stun: 24, stop: 4 };
/** Keeps somebody in the air for the next one. */
const pop = { push: 70, lift: 400, stun: 0, stop: 4 };

export const KITS: Record<HeroId, Kit> = {
  // Wide, and good against a crowd: thrust, up from below, two bites, a full turn, and down on the ground.
  badger: {
    chain: [
      { ...tap, wait: 4, live: 3, rest: 10, dmg: 6, go: 120, box: box(0, 152, 36) },
      { ...tap, wait: 5, live: 3, rest: 10, dmg: 6, go: 60, box: box(-10, 136, 46, 0, 200) },
      { ...tap, wait: 5, live: 8, rest: 11, dmg: 4, stop: 3, go: 330, every: 4, box: box(-10, 128, 38) },
      { ...tap, wait: 4, live: 12, rest: 11, dmg: 4, stop: 3, go: 60, every: 6, box: box(-140, 150, 74), last: { stun: 32 } },
      { push: 150, lift: 640, stun: 0, wait: 8, live: 3, rest: 17, dmg: 14, stop: 9, go: 80, shock: 140, box: box(0, 0, 0) },
    ],
    lift: { push: 30, lift: 1020, stun: 0, wait: 6, live: 4, rest: 18, dmg: 9, stop: 8, box: box(-30, 128, 56, 0, 240) },
    rush: { push: 300, lift: 0, stun: 24, wait: 3, live: 20, rest: 10, dmg: 4, stop: 2, go: 620, every: 5, box: box(-40, 90, 46), last: { push: 420, lift: 420, stop: 7, dmg: 7 } },
    air: [
      { ...pop, wait: 3, live: 8, rest: 6, dmg: 7, box: up(140) },
      { ...pop, wait: 3, live: 5, rest: 6, dmg: 6, box: up(130) },
      { ...pop, wait: 2, live: 12, rest: 8, dmg: 4, stop: 2, every: 4, box: up(110, 74), last: { floor: true, push: 160, dmg: 8, stop: 8 } },
    ],
    dive: { push: 120, lift: 560, stun: 0, wait: 4, live: 60, rest: 12, dmg: 12, stop: 7, shock: 130, box: up(90) },
    up: { ...pop, wait: 4, live: 24, rest: 6, dmg: 5, stop: 2, go: 90, every: 6, rise: 800, box: box(-90, 100, 60, -90, 190), last: { lift: 620, dmg: 8, stop: 7 } },
  },
  // Quick and many: two straights, one to the body, the knee, the tail, and both feet while it stands on its tail.
  kangaroo: {
    chain: [
      { ...tap, wait: 3, live: 2, rest: 8, dmg: 5, stop: 3, go: 100, box: box(-10, 126, 34) },
      { ...tap, wait: 3, live: 2, rest: 8, dmg: 5, stop: 3, go: 100, box: box(-10, 138, 34) },
      { ...tap, wait: 3, live: 2, rest: 8, dmg: 6, stop: 3, go: 80, box: box(-10, 120, 36) },
      { ...tap, wait: 3, live: 3, rest: 8, dmg: 6, stop: 4, go: 200, box: box(-10, 112, 38) },
      { ...tap, wait: 4, live: 3, rest: 9, dmg: 7, stop: 4, box: box(-60, 158, 60, 0, 90), stun: 30 },
      { push: 900, lift: 330, stun: 0, wall: true, wait: 6, live: 4, rest: 15, dmg: 15, stop: 10, go: 60, box: box(-10, 164, 46) },
    ],
    lift: { push: 30, lift: 1000, stun: 0, wait: 4, live: 5, rest: 15, dmg: 9, stop: 8, go: 60, box: box(-20, 108, 48, 0, 240) },
    rush: { push: 520, lift: 420, stun: 0, wall: true, wait: 3, live: 16, rest: 9, dmg: 12, stop: 7, go: 700, box: box(-10, 150, 42) },
    air: [
      { ...pop, wait: 2, live: 7, rest: 5, dmg: 6, stop: 3, box: up(142) },
      { ...pop, wait: 2, live: 4, rest: 5, dmg: 5, stop: 3, box: up(142) },
      { ...pop, wait: 2, live: 4, rest: 5, dmg: 5, stop: 3, box: up(142) },
      { ...pop, wait: 2, live: 4, rest: 5, dmg: 5, stop: 3, box: up(142) },
      { push: 140, lift: 400, stun: 0, floor: true, wait: 4, live: 4, rest: 7, dmg: 11, stop: 9, box: up(134) },
    ],
    // From one head to the next.
    dive: { push: 60, lift: 420, stun: 0, floor: true, wait: 2, live: 60, rest: 6, dmg: 9, stop: 6, box: box(-60, 70, 50, -60, 80) },
    up: { ...pop, wait: 3, live: 21, rest: 6, dmg: 5, stop: 2, go: 130, every: 5, rise: 880, box: box(-60, 120, 48, -80, 170), last: { lift: 560, dmg: 7, stop: 6 } },
    down: { ...tap, wait: 4, live: 30, rest: 10, dmg: 5, stop: 2, every: 6, box: box(-158, 158, 104, 0, 110), last: { push: 480, lift: 460, dmg: 10, stop: 8 } },
  },
  // Few and heavy: the back of the hand, the head, both fists, and a belly that sends whole rows flying.
  gorilla: {
    chain: [
      { ...tap, wait: 7, live: 3, rest: 13, dmg: 8, stop: 7, stun: 30, go: 100, box: box(-20, 150, 50) },
      { ...tap, wait: 7, live: 3, rest: 13, dmg: 9, stop: 8, stun: 32, go: 260, box: box(-10, 128, 42) },
      { ...tap, wait: 9, live: 3, rest: 15, dmg: 12, stop: 10, stun: 40, go: 90, box: box(-20, 150, 60, 0, 200) },
      { push: 860, lift: 380, stun: 0, wall: true, wait: 9, live: 6, rest: 18, dmg: 17, stop: 13, go: 420, box: box(-30, 124, 64) },
    ],
    lift: { push: 30, lift: 1060, stun: 0, wait: 8, live: 4, rest: 18, dmg: 11, stop: 11, box: box(-30, 142, 66, 0, 260) },
    rush: { push: 700, lift: 400, stun: 0, wall: true, wait: 6, live: 18, rest: 14, dmg: 15, stop: 10, go: 560, box: box(-30, 112, 60) },
    air: [
      { ...pop, wait: 5, live: 9, rest: 8, dmg: 11, stop: 8, lift: 440, box: up(144, 70) },
      { push: 160, lift: 460, stun: 0, floor: true, wait: 7, live: 6, rest: 10, dmg: 17, stop: 13, box: up(140, 74) },
    ],
    dive: { push: 200, lift: 620, stun: 0, wait: 6, live: 60, rest: 18, dmg: 17, stop: 10, shock: 205, box: up(100, 70) },
  },
  // From far away and never where it was: rod out, rod up, the tail, a slide along the floor, and the crack of the line.
  fox: {
    chain: [
      { ...tap, wait: 5, live: 3, rest: 10, dmg: 5, go: 60, push: 30, box: box(20, 186, 34) },
      { ...tap, wait: 4, live: 3, rest: 10, dmg: 6, go: 60, push: 20, box: box(0, 172, 44, 0, 220) },
      { ...tap, wait: 4, live: 3, rest: 9, dmg: 6, go: 160, box: box(-60, 144, 60) },
      { ...tap, wait: 3, live: 6, rest: 10, dmg: 7, stop: 5, go: 420, stun: 34, box: box(-10, 150, 40, 0, 80) },
      { push: 420, lift: 520, stun: 0, floor: true, wait: 7, live: 4, rest: 16, dmg: 15, stop: 10, box: box(0, 236, 56) },
    ],
    lift: { push: -30, lift: 1040, stun: 0, wait: 6, live: 4, rest: 17, dmg: 9, stop: 8, box: box(0, 176, 52, 0, 240) },
    rush: { push: 90, lift: 0, stun: 40, wait: 2, live: 18, rest: 7, dmg: 10, stop: 5, go: 760, box: box(-10, 148, 44, 0, 80) },
    air: [
      { ...pop, wait: 2, live: 12, rest: 5, dmg: 4, stop: 2, every: 4, box: up(162) },
      { ...pop, wait: 3, live: 4, rest: 6, dmg: 7, box: up(140) },
      { push: 620, lift: 460, stun: 0, wall: true, wait: 4, live: 5, rest: 8, dmg: 12, stop: 9, box: up(146) },
    ],
    dive: { push: 90, lift: 460, stun: 0, wait: 2, live: 60, rest: 5, dmg: 10, stop: 6, go: 560, box: box(-30, 120, 48, -60, 90) },
    up: { ...pop, wait: 3, live: 14, rest: 8, dmg: 7, stop: 4, go: -170, every: 7, rise: 720, box: box(-30, 150, 54, -60, 220), last: { lift: 980, dmg: 10, stop: 8 } },
  },
};

/** The specials that are more than a blow. */
export const OWN = {
  /** Digs itself in, comes along below, and out again under somebody's feet. */
  badger: { dig: 10, speed: 900, most: 34, seek: 440, rest: 16, rise: 620, r: 118, blow: { dmg: 20, push: 60, lift: 900, stun: 0, stop: 9, box: box(0, 0, 0) } as Blow },
  /** Takes hold of somebody, jumps, and comes down with them. */
  gorilla: {
    grab: { wait: 5, live: 5, rest: 16, far: 142, wide: 64, hold: 13, rise: 820, go: 190, r: 190, dmg: 30, blow: { dmg: 14, push: 260, lift: 640, stun: 0, stop: 8, box: box(0, 0, 0) } as Blow, /** Who is too big for that gets the head. */ big: { dmg: 34, push: 0, lift: 0, stun: 0, stop: 12, box: box(0, 0, 0) } as Blow },
    /** Three times on the ground, each further than the last. */
    pound: { at: [10, 24, 40], r: [140, 190, 250], rest: 18, each: { dmg: 8, push: 30, lift: 260, stun: 0, stop: 4, box: box(0, 0, 0) } as Blow, last: { dmg: 13, push: 260, lift: 620, stun: 0, stop: 9, box: box(0, 0, 0) } as Blow },
  },
  /** Leaves a letter behind that nobody should open. */
  fox: { hop: 16, speed: 520, rest: 3, fuse: 46, r: 158, blow: { dmg: 24, push: 90, lift: 760, stun: 0, stop: 6, box: box(0, 0, 0) } as Blow },
};

/** The specials while overclocked: wider, longer, and with more hits. */
export const EX = {
  badger: {
    /** Round and round, which draws them in, and then all of them out again. */
    forward: { push: 190, lift: 0, stun: 34, pull: true, wait: 7, live: 34, rest: 13, dmg: 6, stop: 2, go: 40, every: 6, box: box(-235, 245, 120, 0, 190), last: { pull: false, push: 760, lift: 460, wall: true, dmg: 22, stop: 13 } } as Move,
    up: { ...pop, wait: 3, live: 36, rest: 6, dmg: 5, stop: 2, go: 110, every: 5, rise: 940, box: box(-130, 140, 90, -120, 220), last: { lift: 760, dmg: 13, stop: 9 } } as Move,
    down: { r: 225, more: 1.6 },
  },
  kangaroo: {
    forward: { wait: 4, every: 3, punches: 20, speed: 330, rest: 10, each: { dmg: 4, push: 90, lift: 0, stun: 26, stop: 2, box: box(-20, 170, 70) } as Blow, last: { dmg: 24, push: 980, lift: 420, stun: 0, stop: 14, wall: true, box: box(-20, 210, 80) } as Blow },
    up: { ...pop, wait: 3, live: 35, rest: 6, dmg: 5, stop: 2, go: 150, every: 5, rise: 1040, box: box(-80, 150, 70, -110, 200), last: { lift: 700, dmg: 12, stop: 9 } } as Move,
    down: { ...tap, pull: true, push: 150, wait: 4, live: 54, rest: 10, dmg: 5, stop: 2, every: 6, box: box(-220, 220, 140, 0, 130), last: { pull: false, push: 620, lift: 540, dmg: 18, stop: 12 } } as Move,
  },
  gorilla: { forward: { size: 1.9, more: 1.35 }, up: { far: 260, r: 320, more: 1.55 }, down: { at: [8, 18, 28, 38, 54], r: [150, 200, 250, 310, 390] } },
  fox: {
    forward: { most: 9, reach: 820, wide: 110, more: 1.5 },
    up: { ...pop, wait: 3, live: 30, rest: 8, dmg: 6, stop: 3, go: -110, every: 6, rise: 860, box: box(-90, 190, 80, -80, 240), last: { lift: 1040, dmg: 16, stop: 10 } } as Move,
    /** So many letters, that far from one another, and each a little later. */
    down: { letters: 3, apart: 170, later: 9 },
  },
};
