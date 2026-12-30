// What each hero can do, and which pictures and what light go with it. The first six; the others are in kits-more.ts.
import { AH, AL, CH, CL, H, L, S, T, U, X, type Kit, type MoveId } from './blows';
import type { HeroId } from './data';
import { MORE } from './kits-more';

export type * from './blows';

const FIRST = {
  // A key on a stick: reaches a little further than fists, and digs its way behind others.
  badger: {
    l: L('poke0', 'poke1', 215, { jab: [150, -90, 150, 60] }, { box: [0, 215, 40, 190] }),
    l2: L('scoop0', 'scoop1', 200, { cut: [50, -100, 220, 200, 1.1, -1.1, 70] }, { wait: 6, rest: 11 }),
    h: H('over0', 'over1', 225, { cut: [25, -110, 260, 240, -2.3, 0.75, 110] }, { box: [0, 225, 0, 280] }),
    cl: CL('low', 'jab', 215), ch: CH('crouch', 'sweep', 245),
    al: AL('air2', 'air1', 190, { cut: [25, -90, 240, 190, -1.3, 1.1, 80] }), ah: AH('over0', 'dive', 175, { jab: [60, -50, 220, 100, 1.2] }),
    throw: T('bite0', { pics: ['bite1', 'bite0', 'golf1'] }),
    f: S('sweep0', 'sweep1', [-20, 300, 0, 230], { go: 9, drop: true, big: true, dmg: 96, light: { cut: [0, -110, 330, 160, -3, 0.7, 130] } }),
    u: S('golf0', 'drill spin2 drill spin1', [-70, 170, 0, 330], { wait: 5, live: 20, rest: 24, safe: 9, rise: 21, go: 3, every: 5, dmg: 26, stop: 4, lift: 15, push: 3, beat: 2, last: { lift: 13, push: 9, stop: 9, big: true }, light: { ring: [-130, 190, 70, 60] } }),
    d: S('dig', 'golf1', [-90, 170, 0, 300], { wait: 30, live: 5, rest: 22, safe: 30, ready: 16, soft: true, hide: 'dig', dmg: 88, lift: 19, push: 4, light: { cut: [25, -150, 230, 260, 2.2, -1.5, 110] } }),
    super: U('over0', 'over1 over0', [-20, 260, 0, 300], { live: 56, every: 8, dmg: 33, go: 5, stop: 5, drop: false, stun: 22, push: 5, beat: 4, last: { drop: true, dmg: 62, push: 20, stop: 16 }, light: { cut: [25, -110, 290, 260, -2.3, 0.75, 140] } }),
    finish: X('poke0', 'ball', { spin: 0.55, light: { ring: [-100, 150, 150, 60] } }),
  },
  // Fists and feet, the quickest of all.
  kangaroo: {
    l: L('guard', 'jab', 190, { jab: [130, -150, 140, 46] }, { wait: 4, rest: 8, dmg: 28 }),
    l2: L('guard', 'cross', 205, { jab: [150, -145, 160, 54] }, { wait: 5, rest: 10, dmg: 34 }),
    h: H('coil', 'kick2', 225, { jab: [200, -130, 220, 100] }, { wait: 9, go: 5 }),
    cl: CL('low', 'jab2', 180, { wait: 4 }), ch: CH('low', 'sweep', 215),
    al: AL('akick2', 'akick1', 190, { cut: [40, -130, 230, 110, 1.1, -0.5, 60] }), ah: AH('axe0', 'axe1', 185, { cut: [30, -130, 250, 240, -1.6, 1, 100] }),
    throw: T('guard', { pics: ['knee', 'knee', 'kick2'] }),
    f: S('guard', 'jab cross hook', [0, 215, 60, 230], { wait: 9, live: 22, rest: 18, go: 6, every: 5, dmg: 21, stop: 3, push: 5, beat: 4, last: { dmg: 40, drop: true, push: 16, stop: 11, big: true }, light: { jab: [170, -130, 170, 60] } }),
    u: S('upper0', 'knee akick1 upper1 akick2', [-20, 170, 0, 330], { wait: 4, live: 24, rest: 24, safe: 7, rise: 24, go: 4, every: 7, dmg: 30, stop: 4, lift: 17, push: 3, beat: 5, last: { lift: 12, push: 10, stop: 9, big: true }, light: { cut: [30, -160, 220, 260, 1.3, -1.3, 90] } }),
    d: S('tail0', 'tail1 tail0', [-190, 220, 0, 110], { wait: 11, live: 18, rest: 18, every: 6, dmg: 28, at: 'low', stop: 4, push: 4, go: 6, beat: 3, last: { drop: true, dmg: 34, push: 11, stop: 8 }, light: { ring: [-55, 300, 80, 80] } }),
    super: U('guard', 'mega', [0, 300, 20, 280], { wait: 26, live: 6, armor: true, safe: 8, go: 26, dmg: 255, push: 34, stop: 24, light: { jab: [220, -130, 380, 180] } }),
    finish: X('guard', 'fly', { light: { jab: [200, -110, 280, 110] } }),
  },
  // Slow, heavy, and nobody blocks its hugs.
  gorilla: {
    l: L('back0', 'back1', 225, { cut: [25, -150, 280, 100, -2.4, 0.4, 90] }, { wait: 7, rest: 11, dmg: 42 }),
    l2: L('butt0', 'butt1', 200, { jab: [150, -110, 170, 140] }, { wait: 8, rest: 13, dmg: 48, go: 5 }),
    h: H('over0', 'over1', 235, { cut: [40, -130, 270, 260, -2, 0.8, 130] }, { wait: 13, rest: 22, dmg: 98, stop: 13, box: [0, 235, 0, 290] }),
    cl: CL('low', 'jab', 200, { wait: 6, dmg: 36 }), ch: CH('low', 'sweep', 245, { wait: 11, dmg: 82 }),
    al: AL('over0', 'air1', 200, { cut: [25, -110, 280, 180, -1.5, 0.7, 100] }), ah: AH('scoop1', 'flop', 190, { jab: [40, -40, 280, 200, 1.5] }, { dmg: 90 }),
    throw: T('grab', { pics: ['grab', 'lift', 'throw1'], dmg: 130 }),
    f: S('throw0', 'throw1', [0, 0, 0, 0], { wait: 17, live: 3, rest: 24, dmg: 0, shots: [{ kind: 'enter', x: 130, y: 210, vx: 13, vy: 7, fall: 0.42, w: 130, h: 110, life: 90, dmg: 92, push: 14, stun: 24, guard: 18, stop: 10, drop: true, big: true }] }),
    u: S('grab', 'grab', [0, 215, 0, 260], { wait: 9, live: 3, rest: 32, dmg: 0, hold: { pics: ['grab', 'lift', 'lift', 'throw1'], ticks: 40, dmg: 175, high: true } }),
    d: S('pound1', 'pound1 pound2', [-60, 260, 0, 110], { wait: 14, live: 22, rest: 20, every: 8, dmg: 34, at: 'low', armor: true, stop: 6, push: 6, beat: 7, last: { lift: 15, dmg: 40, push: 8, stop: 10, big: true }, light: { ring: [-20, 320, 60, 80] } }),
    super: U('roar', 'grab', [0, 285, 0, 300], { wait: 11, live: 6, rest: 32, go: 18, dmg: 0, hold: { pics: ['grab', 'lift', 'lift', 'lift', 'throw1'], ticks: 62, dmg: 290, high: true, through: true } }),
    finish: X('butt0', 'tackle', { go: 19, light: { jab: [170, -110, 260, 200] } }),
  },
  // The longest reach, thin when somebody comes close.
  fox: {
    l: L('flick0', 'flick1', 300, { jab: [230, -100, 260, 40] }, { wait: 6, rest: 11, dmg: 28 }),
    l2: L('tail0', 'tail1', 235, { cut: [0, -80, 310, 100, 2.4, -0.6, 100] }, { wait: 6, rest: 11 }),
    h: H('crack0', 'crack1', 330, { cut: [70, -120, 380, 260, -2.5, 0.5, 60] }, { wait: 12, rest: 22, dmg: 70, go: 2 }),
    cl: CL('low', 'jab', 255, { wait: 6 }), ch: CH('low', 'sweep', 320, { wait: 11, rest: 25 }),
    al: AL('prop2', 'prop1', 260, { jab: [200, -110, 220, 36] }), ah: AH('atail', 'flip', 205, { cut: [40, -130, 250, 220, 1.2, -1, 80] }),
    throw: T('hop', { pics: ['hop', 'tail0', 'tail1'] }),
    f: S('cast0', 'cast1', [120, 540, 60, 230], { wait: 15, live: 5, rest: 26, dmg: 66, pull: true, push: 30, stun: 30, guard: 14, light: { jab: [270, -170, 330, 26] } }),
    u: S('hop', 'flip', [-40, 180, 0, 300], { wait: 5, live: 14, rest: 24, safe: 8, rise: 20, go: 2, dmg: 86, lift: 15, push: 6, big: true, spin: -0.4, light: { cut: [20, -140, 230, 240, 1.2, -1.6, 90] } }),
    d: S('reel1', 'reel0', [0, 0, 0, 0], { wait: 14, live: 3, rest: 16, dmg: 0, shots: [{ kind: 'mail', x: 150, y: 120, vx: 7, vy: 5, fall: 0.7, w: 110, h: 90, life: 300, lies: true, dmg: 70, push: 4, stun: 0, guard: 18, stop: 8, lift: 17 }] }),
    super: U('reel0', 'reel1', [0, 0, 0, 0], { live: 40, dmg: 0, each: 4, shots: Array.from({ length: 10 }, (_, i) => ({ kind: 'spam' as const, rain: true, x: ((i * 7) % 10) * 33 - 147, y: 900, vx: 1.5, vy: -20, w: 120, h: 100, life: 60, dmg: 30, push: 5, stun: 26, guard: 18, stop: 4, ...(i === 9 ? { drop: true, big: true } : {}) })) }),
    finish: X('hop', 'slide', { light: { jab: [190, -40, 270, 70] } }),
  },
  // Always in the air, and jumps off heads.
  rabbit: {
    l: L('ring0', 'ring1', 205, { jab: [150, -120, 150, 60] }, { wait: 5, dmg: 29 }),
    l2: L('stand0', 'hug1', 170, { jab: [120, -120, 130, 50] }, { wait: 5, dmg: 31 }),
    h: H('kick0', 'kick1', 215, { cut: [40, -120, 240, 200, 1, -0.7, 70] }, { wait: 9, dmg: 70 }),
    cl: CL('low', 'jab', 175), ch: CH('low', 'sweep', 208, { wait: 8, dmg: 62 }),
    al: AL('jump', 'akick', 175, { jab: [130, -90, 160, 50, 0.3] }, { live: 18 }), ah: AH('ball', 'adrop', 190, { jab: [140, -40, 200, 80, 0.5] }),
    throw: T('hug1', { pics: ['hug1', 'kick0', 'kick1'] }),
    f: S('cast0', 'cast1', [0, 0, 0, 0], { wait: 14, live: 3, rest: 21, dmg: 0, shots: [{ kind: 'wheel', x: 130, y: 120, vx: 15, w: 110, h: 110, life: 90, back: 28, hits: 2, dmg: 44, push: 9, stun: 21, guard: 15, stop: 6 }] }),
    u: S('low', 'flip ball', [-50, 175, 0, 310], { wait: 5, live: 22, rest: 22, safe: 7, rise: 25, go: 4, every: 7, dmg: 30, stop: 4, lift: 17, push: 3, beat: 5, spin: -0.3, last: { lift: 12, push: 9, stop: 9, big: true }, light: { ring: [-150, 170, 150, 50] } }),
    d: S('low', 'stomp', [-70, 130, -70, 130], { wait: 7, live: 46, rest: 14, rise: 24, go: 8, at: 'over', dmg: 78, push: 7, stun: 26, guard: 18, hop: 19, soft: true, sky: true, light: { jab: [40, -10, 200, 90, 1.57] } }),
    super: U('spin0', 'spin1 spin0', [-260, 270, 0, 330], { live: 60, every: 7, dmg: 27, stop: 4, drop: false, stun: 24, push: 2, beat: 3, go: 5, last: { lift: 22, dmg: 58, push: 12, stop: 14 }, light: { ring: [-150, 340, 150, 110] } }),
    finish: X('kick0', 'adrop', { light: { jab: [180, -90, 250, 90, 0.2] } }),
  },
  // Keeps others away, and once it lies on its belly nothing stops it.
  penguin: {
    l: L('slap0', 'slap1', 180, { jab: [120, -140, 140, 60] }, { dmg: 31 }),
    l2: L('peck0', 'peck1', 200, { jab: [150, -110, 150, 90] }, { wait: 7, rest: 12, dmg: 38, go: 4 }),
    h: H('rise0', 'rise1', 185, { cut: [40, -140, 220, 250, 1.3, -1.3, 100] }, { wait: 9, rest: 22, dmg: 78, lift: 15, push: 5, box: [0, 185, 30, 330] }),
    cl: CL('low', 'jab', 185), ch: CH('low', 'slide', 230, { go: 9, wait: 9, live: 9, rest: 21 }),
    al: AL('jump', 'aslap', 175, { cut: [30, -90, 220, 170, -1.2, 0.9, 70] }), ah: AH('jump', 'flop', 175, { jab: [60, -30, 220, 130, 1.1] }),
    throw: T('hug', { pics: ['hug', 'rise0', 'rise1'], dmg: 110 }),
    f: S('peck0', 'slide slide2', [-60, 200, 0, 120], { wait: 13, live: 24, rest: 22, go: 17, low: true, dmg: 88, drop: true, big: true, push: 12, beat: 4, light: { jab: [130, -50, 240, 90] } }),
    u: S('rise0', 'rise1 rise2', [-90, 165, 0, 330], { wait: 5, live: 18, rest: 26, safe: 9, rise: 19, go: 2, every: 6, dmg: 32, stop: 5, lift: 15, push: 3, beat: 3, last: { lift: 13, push: 11, stop: 9, big: true }, light: { ring: [-150, 200, 90, 70] } }),
    d: S('cast0', 'cast1', [0, 0, 0, 0], { wait: 13, live: 3, rest: 25, dmg: 0, shots: [{ kind: 'cross', x: 140, y: 100, vx: 13, w: 100, h: 100, life: 110, dmg: 64, push: 12, stun: 22, guard: 16, stop: 7 }] }),
    super: U('peck0', 'slide slide2', [-60, 230, 0, 190], { live: 50, rest: 30, go: 21, low: true, every: 6, dmg: 36, stop: 4, drop: false, stun: 24, push: 16, beat: 3, last: { drop: true, dmg: 70, push: 24, stop: 14 }, light: { jab: [130, -60, 380, 130] } }),
    finish: X('peck0', 'slide', { low: true, box: [0, 200, 0, 200], light: { jab: [130, -50, 300, 100] } }),
  },
} satisfies Partial<Record<HeroId, Kit>>;

export const KITS: Record<HeroId, Kit> = { ...FIRST, ...MORE };

/** What is drawn when nothing is struck. */
export const POSES = ['stand0', 'stand1', 'stand2', 'jump', 'crouch', 'block', 'low', 'hurt', 'gut', 'thrown', 'flat', 'win'];
/** One blow after the other in the finish: a picture that gets ready is left out, only the blows are shown. */
export const BEATS: MoveId[] = ['l', 'l2', 'h', 'f', 'ch', 'l2', 'h', 'super'];
/** Every picture a hero needs, each once. */
export const PICS = Object.fromEntries(Object.entries(KITS).map(([id, kit]) => [id, [...new Set([...POSES, ...Object.values(kit).flatMap((m) => [m.w, ...m.s, ...(m.hold?.pics ?? []), ...(m.shots ?? []).filter((f) => f.kind === 'own').map((f) => f.pic ?? 'shot')])])]])) as Record<HeroId, string[]>;
