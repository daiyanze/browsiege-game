// The hand of every animal, seen from its back with the fingers up: a small picture made of letters, and its colours.
// '#' is the outline, 'a' the hand, 'b' its shade, 'c' claws, nails, suckers or the tips of feathers, 'd' the wrist.
import type { HeroId } from '../content/cast';

export const HAND = { w: 14, h: 12 };
const SHAPES = {
  claws: '..c..c..c..c.. ..c.#c.#c..c.. .#c##c##c##c#. .#aa#aa#aa#a#. .#aa#aa#aa#a#. .#aaaaaaaaaa#. ##aaaaaaaaaa#. #a#aabbbbaaa#. #aaaabbbbaa#.. .##aaaaaaaa#.. ...#dddddd#... ...#dddddd#...',
  soft: '...##..##..... ..#aa##aa##... .##aa##aa#a#.. #aa#a##a##aa#. #aa#aaaaaaaa#. .#aaaaaaaaaa#. .#aaaaaaaaaa#. ..#aaaaaaaa#.. ..#abbbbbba#.. ...#aaaaaa#... ...#dddddd#... ...#dddddd#...',
  fingers: '....##.##..... ..##aa#aa##... ..#a#a#a#aa#.. ..#a#a#a#a#a#. ..#a#a#a#a#a#. ##.#a#a#a#a#.. #a##aaaaaaa#.. #aaaaaaaaaa#.. .#aaaabbaaa#.. ..#aaaaaaa#... ...#dddddd#... ...#dddddd#...',
  tiny: '.............. ....##.##..... ...#cc#cc##... ..##cc#cc#c#.. .#c#aa#aa#a#.. .#aaaaaaaaa#.. ..#aaaaaaaa#.. ..#aabbbbaa#.. ...#aaaaaa#... ...#aaaaaa#... ...#dddddd#... ...#dddddd#...',
  knuckles: '...##.##.##... ..#cc#cc#cc##. ..#aa#aa#aa#c# .##aa#aa#aa#a# #a#aa#aa#aa#a# #aa#aaaaaaaaa# #aaaaaaaaaaaa# .#aabbbbbbaaa# ..#aaaaaaaaa#. ..#aaaaaaaa#.. ..#dddddddd#.. ..#dddddddd#..',
  hooks: '..c...c...c... .cc..cc..cc... .c...c...c.... .c...c...c.... .cc..cc..cc... .#c###c###c#.. .#aaaaaaaaa#.. .#aaaaaaaaa#.. .#abbbbbbba#.. ..#aaaaaaa#... ...#dddddd#... ...#dddddd#...',
  glove: '....######.... ..##aaaaaa##.. .#aaccaaaaaa#. .#accaaaaaaa#. #aaaaaaaaaaa#. #aa#aaaaaaaa#. #aaa#aaaaaaa#. .#aa#aaaaaab#. ..##aaaaaab#.. ...#cccccc#... ...#cccccc#... ...#dddddd#...',
  hoof: '...##...##.... ..#cc#.#cc#... ..#ccc#ccc#... .#cccc#cccc#.. .#cccc#cccc#.. .#ccbc#cbcc#.. ..#aaaaaaa#... ..#aaaaaaaa#.. ..#aabbbbaa#.. ...#aaaaaa#... ...#dddddd#... ...#dddddd#...',
  foot: '....######.... ..##cc##cc##.. .#cca#cc#acc#. .#aaaaaaaaaa#. #aaaaaaaaaaaa# #aaaaaaaaaaaa# #aabbbbbbbbaa# .#aaaaaaaaaa#. .#abbbbbbbba#. ..#aaaaaaaa#.. ..#dddddddd#.. ..#dddddddd#..',
  flipper: '.....###...... ....#aaa#..... ...#aaaaa#.... ..#aaaaaaa#... ..#aaaaaaa#... .#caaaaaaab#.. .#caaaaaaab#.. .#caaaaaabb#.. ..#caaaaab#... ..#caaaabb#... ...#aaaab#.... ...#ddddd#....',
  fin: '.#............ .##........... .#a#.......... .#aa##........ ..#aaa#....... ..#aaaa#...... ..#aaaaa#..... ..#aaaaaa#.... ...#aaaaab#... ...#aaaaab#... ...#cccccc#... ...#dddddd#...',
  fan: '..##.##.##.... .#ca#ca#ca#... .#ca#ca#cab#.. #caa#ca#caab#. #caacaacaaab#. .#aaaaaaaaa#.. ..#aaaaaaa#... ...#aaaaa#.... ....#ddd#..... ...#dddddd#... ...#dddddd#... ...#dddddd#...',
  feathers: '...#..#..#.... ..#c##c##c#... ..#c##c##c##.. .##a##a##a#c#. #c#a##a##a#a#. #a#aa#aa#aaa#. #aaaaaaaaaaa#. .#aabaabaaba#. .#aaaaaaaaaa#. ..#abbabbab#.. ...#dddddd#... ...#dddddd#...',
  wing: '......c....... .....c#....... #....#a#.....# ##..#aaa#..##b #b##aa#aa##bb# #bb#a#b#a#bbb# .#bba#b#abbb#. .#bba#b#abb#.. ..#baaaaab#... ...#aaaaa#.... ...#dddddd#... ...#dddddd#...',
  tentacle: '...#####...... ..#aaaaa##.... .#aa###aaa#... .#a#..##aa#... .#aa#..#aca#.. ..##...#aca#.. ......#aaca#.. .....#aacaa#.. ....#aacaa#... ...#aacaa#.... ...#acaaa#.... ...#dddddd#...',
  pincer: '..##.....##... .#aa#...#aa#.. #aaa#...#aaa#. #aac#...#caa#. #aacc#.#ccaa#. #aaac#.#caaa#. #aaaa#.#aaaa#. .#aaaa#aaaa#.. ..#aaaaaaa#... ...#abbba#.... ....#aaa#..... ...#ddddd#....',
  leg: '......#....... .....#c#...... .....#c#...... .....#a#...... ....#aa#...... ....#a#....... ...#ab#....... ...#aa##...... ....#aaa#..... ....#aaaa#.... ...#caaac#.... ...#dddddd#...',
  sting: '....#...#..... ...#a#.#a#.... ...#a#.#a#.... ....#a#a#..... ....#aaa#..... ....#aaa#..... ....#ccc#..... ....#aaa#..... ....#ccc#..... ....#aaa#..... ...#cccccc#... ...#dddddd#...',
  block: '..#########... ..#aaaaaaa#... ..#accccca#... ..#acaaaca#... ..#acaaaca#... ..#accccca#... ..#aaaaaaa#... ..#########... ..#aaaaaaa#... ..#abbbbba#... ..#aaaaaaa#... ..#########...',
  slime: '....#####..... ..##aaaaa##... .#aaccaaaaa#.. .#acaaaaaaa#.. .#aaaaaaaaab#. .#aaaaaaaabb#. ..#aaaaaaab#.. ..#aaaaaabb#.. ...#aaaaab#... ..#aaaaaaab#.. .#dddddddddd#. ..#dddddddd#..',
  suckers: '.##...##...##. #cc#.#cc#.#cc# #cc#.#cc#.#cc# .#a#.#aa#.#a#. .#aa#.#a#.#a#. ..#a##aa##aa#. ..#aaaaaaaa#.. ..#aaaaaaaa#.. ...#aabbaa#... ...#aaaaaa#... ...#dddddd#... ...#dddddd#...',
  tongs: '.c.c.....c.c.. .####...####.. #aaaa#.#aaaa#. #aaaa#.#aaaa#. #aaab#.#baaa#. .#aaa#.#aaa#.. .#aaaa#aaaa#.. ..#aaaaaaa#... ..#aabbbaa#... ...#aaaaaa#... ...#dddddd#... ...#dddddd#...',
  webbed: '..c...c...c... .#a#.#a#.#a#.. .#a##bab##a#.. .#ab#bab#ba#.. .#abbbabbba#.. ..#abbabba#c.. ..#aaaaaaaa#.. ..#aabbaaaa#.. ...#aabbaa#... ...#aaaaaa#... ...#dddddd#... ...#dddddd#...',
  stubby: '....c.c.c..... ...#######.... ..#aaaaaaa#... .#aabaaabaa#.. .#aaaaaaaaa#.. .#aabaaabaa#.. .#aaaaaaaaa#.. ..#abaaaba#... ..#aaaaaaa#... ...#dddddd#... ...#d#dd#d#... ...#dddddd#...',
  blunt: '...##.##.##... ..#cc#cc#cc#.. ..#aa#aa#aa#.. ..#aa#aa#aa#.. ..#aaaaaaaa#.. .#aaaaaaaaa#.. .#aabbbbaaa#.. ..#aaaaaaaa#.. ...#aaaaaa#... ...#aaaaaa#... ...#dddddd#... ...#dddddd#...',
  fluff: '....#####..... ..##aaaaa##... .#aaa#a#aaa#.. .#aa#aaa#aa#.. #aaaaaaaaaaa#. #aaaaaaaaaaa#. .#aaaaaaaaa#.. #aaabbbbbaaa#. .##aaaaaaa##.. ...#aaaaaa#... ..#dddddddd#.. ..#dddddddd#..',
};
type Look = [shape: keyof typeof SHAPES, a: string, b: string, c: string, d: string];
const LOOKS: Record<HeroId, Look> = {
  badger: ['claws', '#34343f', '#22222b', '#f4f1e8', '#34343f'], croc: ['webbed', '#3fae49', '#8fd36b', '#fff6d8', '#2f8f3c'], fox: ['soft', '#3a2a2c', '#251a1c', '#fff', '#f2682a'],
  kangaroo: ['glove', '#e0263a', '#a81528', '#fff', '#b5622f'], raccoon: ['fingers', '#4b5064', '#363a4b', '#fff', '#8d95a8'], goat: ['hoof', '#efe3c8', '#cdb98f', '#5b4636', '#efe3c8'],
  puffer: ['fan', '#f29a38', '#c97420', '#ffd06b', '#2fa39a'], penguin: ['flipper', '#26345f', '#1a2445', '#6478b5', '#26345f'], octopus: ['tentacle', '#ef5f85', '#c33e66', '#ffd3de', '#ef5f85'],
  bat: ['wing', '#6a3fb0', '#8f63d6', '#f4f1e8', '#6a3fb0'], flamingo: ['feathers', '#ff6fa5', '#e0487f', '#3a2030', '#ff6fa5'], snail: ['slime', '#f3cf7a', '#d6a64a', '#fff3c9', '#f3cf7a'],
  beaver: ['claws', '#8a5530', '#6b3f22', '#3a2415', '#8a5530'], opossum: ['fingers', '#f2a7b4', '#d98292', '#fff', '#b9b2c6'], capybara: ['blunt', '#a8703f', '#80522c', '#3b2718', '#a8703f'],
  hamster: ['tiny', '#ffc4b0', '#eda18b', '#ffe3d8', '#f2a03e'], sloth: ['hooks', '#8c9a63', '#6c7949', '#f1e9d2', '#8c9a63'], rooster: ['feathers', '#fbf6ea', '#d8cdb8', '#1f8f86', '#fbf6ea'],
  elephant: ['foot', '#7fa8ea', '#5f86c9', '#f4f1ff', '#7fa8ea'], chameleon: ['tongs', '#a6d93a', '#7bb02a', '#5b6b2a', '#a6d93a'], crab: ['pincer', '#ee4a30', '#c23018', '#ffd9c9', '#ee4a30'],
  shark: ['fin', '#4d86b8', '#35648f', '#eaf4fb', '#4d86b8'], bee: ['sting', '#3a3340', '#241f29', '#ffd23b', '#3a3340'], gorilla: ['knuckles', '#5a5a72', '#43435a', '#8a8aa2', '#4a4a60'],
  panda: ['soft', '#2c2f3a', '#1c1e27', '#fff', '#2c2f3a'], rabbit: ['fluff', '#fbf7fa', '#dcd3e2', '#fff', '#fbf7fa'], turtle: ['stubby', '#86b04c', '#648a34', '#fff1cf', '#86b04c'],
  frog: ['suckers', '#3b7bf0', '#2a5cc4', '#ffc93f', '#3b7bf0'], owl: ['feathers', '#7b5236', '#5a3a25', '#d9b48a', '#7b5236'], peacock: ['feathers', '#2f8fd6', '#1f6cab', '#4fd08a', '#2f6fd0'],
  spider: ['leg', '#4b2f63', '#33204a', '#e2559a', '#4b2f63'], snake: ['block', '#f7b92c', '#d38f17', '#e08a1c', '#f7b92c'], duck: ['feathers', '#ffd93f', '#e5b01f', '#fff0a3', '#ffd93f'],
  llama: ['hoof', '#faf3e6', '#dccdb4', '#6b5a50', '#e8577a'], pig: ['hoof', '#ff9db0', '#e57890', '#a84f66', '#ff9db0'], lion: ['claws', '#f0a040', '#cf7c25', '#fff6e0', '#f0a040'],
};
const kept = new Map<HeroId, HTMLCanvasElement>();
/** The right hand, one dot for each letter. The left one is this one turned over. */
export function handOf(h: HeroId): HTMLCanvasElement {
  let c = kept.get(h);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = HAND.w; c.height = HAND.h;
  const x = c.getContext('2d')!, [shape, a, b, tip, wrist] = LOOKS[h], colour: Record<string, string> = { '#': '#1b1626', a, b, c: tip, d: wrist };
  SHAPES[shape].split(' ').forEach((row, j) => [...row].forEach((k, i) => { if (colour[k]) { x.fillStyle = colour[k]; x.fillRect(i, j, 1, 1); } }));
  kept.set(h, c);
  return c;
}
/** The colour of the arm behind it. */
export const armOf = (h: HeroId): string => LOOKS[h][4];
