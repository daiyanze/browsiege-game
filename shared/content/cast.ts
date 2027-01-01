// Who can be played in our games. A game picks from these and brings its own numbers.
/** The order is that of the sheet of small figures, one row each. New ones go to the end. */
export const CAST = [
  'badger', 'croc', 'fox', 'kangaroo', 'raccoon', 'goat', 'puffer', 'penguin', 'octopus',
  'bat', 'flamingo', 'armadillo', 'beaver', 'opossum', 'capybara', 'hamster', 'sloth', 'rooster',
  'elephant', 'chameleon', 'crab', 'shark', 'squirrel', 'gorilla', 'panda', 'rabbit', 'turtle',
  'frog', 'owl', 'peacock', 'otter', 'lemur', 'duck', 'llama', 'pig', 'lion',
] as const;
export type HeroId = (typeof CAST)[number];
/** What they are called in Chinese. */
export const NAMES: Record<HeroId, string> = {
  badger: '蜜獾', croc: '鳄鱼', fox: '狐狸', kangaroo: '袋鼠', raccoon: '浣熊', goat: '山羊', puffer: '河豚', penguin: '企鹅', octopus: '章鱼',
  bat: '蝙蝠', flamingo: '火烈鸟', armadillo: '犰狳', beaver: '河狸', opossum: '负鼠', capybara: '水豚', hamster: '仓鼠', sloth: '树懒', rooster: '公鸡',
  elephant: '大象', chameleon: '变色龙', crab: '螃蟹', shark: '鲨鱼', squirrel: '松鼠', gorilla: '大猩猩', panda: '熊猫', rabbit: '兔子', turtle: '乌龟',
  frog: '青蛙', owl: '猫头鹰', peacock: '孔雀', otter: '水獭', lemur: '狐猴', duck: '小黄鸭', llama: '羊驼', pig: '小猪', lion: '狮子',
};
