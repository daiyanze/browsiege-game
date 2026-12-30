// What the blows of each hero look like: which pictures, and the light that goes with them. The rules know nothing of it.
import type { HeroId } from './data';

/** `cut` sweeps around x, y from angle to angle, 0 ahead and -1.57 up; `jab` goes straight ahead; `ring` goes all around. */
export type Light = { cut: [x: number, y: number, rx: number, ry: number, from: number, to: number, thick: number] } | { jab: [x: number, y: number, long: number, thick: number, turn?: number] } | { ring: [y: number, rx: number, ry: number, thick: number] };
/** `w` gets ready, `s` hits, one after the other every `each` ticks. `spin` turns it all, in radians a tick. */
export interface Look { w: string; s: string[]; each?: number; spin?: number; light?: Light }
const L = (w: string, s: string, light?: Light, more: Partial<Look> = {}): Look => ({ w, s: s.split(' '), light, ...more });

/** By what is done: `chain0` and on, `air1` and on, and the rest by its name. */
export const LOOKS: Record<HeroId, Record<string, Look>> = {
  badger: {
    chain0: L('poke0', 'poke1', { jab: [70, -34, 110, 30] }),
    chain1: L('scoop0', 'scoop1', { cut: [20, -40, 112, 96, 1.1, -1.1, 34] }),
    chain2: L('bite0', 'bite1', { jab: [60, -40, 90, 46] }),
    chain3: L('spin2', 'spin1 spin2', { ring: [-36, 142, 40, 34] }, { each: 3 }),
    chain4: L('over0', 'over1', { cut: [10, -44, 128, 120, -2.3, 0.75, 56] }),
    lift: L('golf0', 'golf1', { cut: [10, -66, 116, 128, 2.2, -1.5, 54] }),
    rush: L('poke0', 'ball', { ring: [-40, 62, 62, 22] }, { spin: 0.55 }),
    air1: L('air2', 'air1', { cut: [10, -40, 118, 90, -1.3, 1.1, 38] }),
    air2: L('air1', 'air2', { cut: [10, -44, 112, 92, 1.2, -1.2, 38] }),
    air3: L('ball', 'ball', { ring: [-44, 96, 92, 34] }, { spin: 0.7 }),
    dive: L('over0', 'dive', { jab: [26, -20, 120, 50, 1.45] }),
    // While overclocked: round and round, with everybody in it.
    storm: L('sweep0', 'sweep1 spin2', { ring: [-40, 238, 78, 62] }, { each: 3 }),
    up: L('golf0', 'drill spin2 drill spin1', { ring: [-54, 96, 34, 28] }, { each: 2 }),
    forward: L('sweep0', 'sweep1', { cut: [0, -46, 190, 76, -3, 0.7, 66] }),
  },
  kangaroo: {
    chain0: L('guard', 'jab', { jab: [60, -50, 84, 20] }),
    chain1: L('guard', 'cross', { jab: [70, -48, 92, 24] }),
    chain2: L('upper0', 'hook', { cut: [30, -36, 92, 34, 1.4, -0.6, 26] }),
    chain3: L('guard', 'knee', { cut: [24, -40, 76, 66, 1.3, -0.5, 30] }),
    chain4: L('tail0', 'tail1', { cut: [0, -22, 158, 40, 2.6, -0.5, 36] }),
    chain5: L('coil', 'kick2', { jab: [84, -42, 120, 54] }),
    lift: L('upper0', 'upper1', { cut: [10, -84, 84, 130, 1.4, -1.35, 48] }),
    rush: L('guard', 'fly', { jab: [90, -42, 110, 44] }),
    air1: L('akick2', 'akick1', { cut: [20, -56, 118, 54, 1.1, -0.5, 30] }),
    air2: L('akick1', 'akick2', { cut: [20, -52, 118, 54, -0.9, 0.7, 30] }),
    air3: L('akick2', 'akick1', { cut: [20, -56, 120, 60, 1.1, -0.6, 34] }),
    air4: L('akick1', 'akick2', { cut: [20, -52, 120, 60, -0.9, 0.8, 34] }),
    air5: L('axe0', 'axe1', { cut: [14, -56, 126, 120, -1.6, 1, 52] }),
    dive: L('coil', 'stomp', { jab: [16, -4, 90, 46, 1.57] }),
    up: L('upper0', 'knee akick1 knee akick2', { cut: [14, -70, 100, 116, 1.3, -1.3, 40] }, { each: 5 }),
    down: L('tail0', 'tail1 tail0', { ring: [-22, 160, 46, 38] }, { each: 3 }),
    forward: L('guard', 'jab cross hook', { jab: [84, -50, 86, 24] }, { each: 4 }),
    mega: L('guard', 'mega', { jab: [100, -48, 150, 70] }),
  },
  gorilla: {
    chain0: L('back0', 'back1', { cut: [10, -52, 140, 46, -2.4, 0.4, 46] }),
    chain1: L('butt0', 'butt1', { jab: [74, -40, 90, 70] }),
    chain2: L('over0', 'over1', { cut: [16, -50, 126, 118, -2, 0.8, 62] }),
    chain3: L('bump0', 'bump1', { jab: [70, -52, 110, 96] }),
    lift: L('scoop0', 'scoop1', { cut: [16, -76, 118, 136, 1.4, -1.3, 62] }),
    rush: L('butt0', 'tackle', { jab: [70, -46, 110, 84] }),
    air1: L('over0', 'air1', { cut: [10, -44, 132, 84, -1.5, 0.7, 50] }),
    air2: L('over0', 'air2', { cut: [10, -44, 130, 118, -1.8, 1.3, 66] }),
    dive: L('scoop1', 'flop', { jab: [20, -10, 130, 100, 1.5] }),
    forward: L('throw0', 'throw1'),
  },
  fox: {
    chain0: L('flick0', 'flick1', { jab: [96, -30, 124, 16] }),
    chain1: L('lash0', 'lash1', { cut: [20, -40, 160, 128, 0.7, -1, 20] }),
    chain2: L('tail0', 'tail1', { cut: [0, -30, 140, 42, 2.4, -0.6, 44] }),
    chain3: L('hop', 'slide', { jab: [84, -14, 110, 26] }),
    chain4: L('crack0', 'crack1', { cut: [30, -50, 208, 128, -2.5, 0.5, 26] }),
    lift: L('reel0', 'reel1', { cut: [20, -56, 164, 156, 0.7, -1.5, 26] }),
    rush: L('hop', 'slide', { jab: [84, -14, 130, 30] }),
    air1: L('prop2', 'prop1 prop2', { ring: [-46, 150, 120, 20] }, { each: 2, spin: 0.35 }),
    air2: L('hop', 'atail', { cut: [0, -40, 134, 60, 2.2, -0.7, 44] }),
    air3: L('hop', 'flip', { cut: [20, -64, 128, 116, 1.3, -1.2, 36] }),
    dive: L('hop', 'dive', { jab: [50, -16, 110, 34, 0.9] }),
    up: L('hop', 'flip', { cut: [10, -66, 130, 126, 1.6, -1.7, 40] }, { spin: -0.42 }),
    forward: L('cast0', 'cast1'),
  },
};
/** Pictures that are only used by the specials that are more than a blow. */
const MORE: Record<HeroId, string[]> = { badger: ['dig', 'charge', 'power'], kangaroo: ['charge', 'power'], gorilla: ['grab', 'lift', 'pound1', 'pound2', 'roar', 'charge', 'power'], fox: ['hop', 'charge', 'power'] };
/** All pictures of a hero, in the order in which they are packed. */
export const PICS = Object.fromEntries(Object.entries(LOOKS).map(([id, all]) => [id, [...new Set([...Object.values(all).flatMap((l) => [l.w, ...l.s]), ...MORE[id as HeroId]])]])) as Record<HeroId, string[]>;
/** They are larger than the others: so many pixels, and the feet are at this one. */
export const FIGHT = { w: 104, h: 88, x: 44, y: 82 };
