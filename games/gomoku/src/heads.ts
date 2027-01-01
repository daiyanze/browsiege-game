// Where the head of each animal is in its picture of 58 x 68 dots: the middle of the face, and how wide the part is that fills a plug.
import type { HeroId } from '../../../shared/content/cast';

export const HEADS: Record<HeroId, [x: number, y: number, wide: number]> = {
  badger: [27.5, 39, 31], croc: [29, 37, 34], fox: [28.5, 37, 33], kangaroo: [29, 33, 27], raccoon: [26, 41, 31], goat: [29, 39, 38],
  puffer: [29, 42, 38], penguin: [29, 37, 30], octopus: [29, 36, 33], bat: [29, 35, 32], flamingo: [29, 26, 25], armadillo: [29, 38, 31],
  beaver: [29, 36, 34], opossum: [30, 40, 31], capybara: [29, 38, 33], hamster: [29, 40, 41], sloth: [29, 41, 31], rooster: [29, 35, 28],
  elephant: [29, 37, 36], chameleon: [29, 36, 36], crab: [29, 44, 40], shark: [29, 37, 33], squirrel: [29, 38, 31], gorilla: [30, 39, 30],
  panda: [29, 40, 34], rabbit: [29, 42, 30], turtle: [29, 39, 36], frog: [29, 38, 38], owl: [29, 37, 36], peacock: [29, 41, 32],
  otter: [28, 37, 32], lemur: [28, 38, 32], duck: [28, 36, 32], llama: [29, 35, 27], pig: [29, 37, 33], lion: [28, 41, 37],
};
/** What is held beside the head and would be cut in two by the edge of a plug: left, top, right and bottom. */
export const HELD: Partial<Record<HeroId, [number, number, number, number][]>> = {
  badger: [[35, 0, 58, 31]], croc: [[45, 32, 58, 68]], fox: [[0, 0, 13, 68], [13, 0, 15, 20]], raccoon: [[33, 0, 58, 27], [38, 0, 58, 40]],
  puffer: [[32, 0, 58, 31]], penguin: [[41, 26, 58, 40]], opossum: [[0, 0, 22, 29], [0, 0, 16, 68]], sloth: [[0, 0, 58, 29], [42, 0, 58, 68], [0, 0, 17, 36]],
  elephant: [[37, 25, 58, 39]], gorilla: [[0, 0, 58, 26], [34, 0, 58, 31], [41, 0, 58, 44]], duck: [[34, 0, 58, 28]], llama: [[35, 22, 58, 33]],
  squirrel: [[41, 0, 58, 68]], otter: [[39, 0, 58, 50]], lemur: [[43, 24, 58, 68]],
};
