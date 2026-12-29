// Everything the card game says, in Chinese and English.
import { NAMES, type HeroId } from '../content/cast';
import type { Kind } from './rules';

const ENGLISH: Record<HeroId, string> = {
  badger: 'Badger', croc: 'Croc', fox: 'Fox', kangaroo: 'Kangaroo', raccoon: 'Raccoon', goat: 'Goat', puffer: 'Puffer', penguin: 'Penguin', octopus: 'Octopus',
  bat: 'Bat', flamingo: 'Flamingo', snail: 'Snail', beaver: 'Beaver', opossum: 'Opossum', capybara: 'Capybara', hamster: 'Hamster', sloth: 'Sloth', rooster: 'Rooster',
  elephant: 'Elephant', chameleon: 'Chameleon', crab: 'Crab', shark: 'Shark', bee: 'Bee', gorilla: 'Gorilla', panda: 'Panda', rabbit: 'Rabbit', turtle: 'Turtle',
  frog: 'Frog', owl: 'Owl', peacock: 'Peacock', spider: 'Spider', snake: 'Snake', duck: 'Duck', llama: 'Llama', pig: 'Pig', lion: 'Lion',
};
/** A line of the rules page: a heading, words, and hands of cards such as "10h 10d". */
export interface Rule { head: string; text: string; cards?: string[] }

const zh = {
  title: '谁是队友', lead: '两张红色的 10 决定谁和谁一队。先别说，慢慢猜。', name: (h: HeroId) => NAMES[h],
  start: '发牌', levels: ['轻松', '普通', '难'], level: '电脑水平', rules: '规则', quit: '回到首页', mute: '静音', unmute: '开声音', other: 'English', close: '知道了',
  you: '你', friend: '队友', foe: '对手', unsure: '还不知道', red: '有红十', plain: '没有红十', left: (n: number) => `${n} 张`, place: (n: number) => `第 ${n} 个出完`,
  play: '出牌', pass: '不要', hint: '提示', yourLead: '轮到你', yourTurn: '轮到你', nothing: '没有能压过的牌', wrong: '这几张不能一起出', small: '压不过桌上的牌', waiting: (n: string) => `等${n}出牌`, leads: (n: string) => (n ? `${n}先出` : '你先出，什么牌都可以'), takes: (_me: boolean) => '收下这一轮',
  asks: {
    show: '你有红十，要亮出来吗？分数翻倍，大家都知道谁和谁一队。', showTwo: '两张红十都在你手里，要亮吗？分数翻倍，你一个打三个。', call: '你有炸弹，要揪红十吗？拿红十的人必须亮出来，分数翻倍。',
    raise: '对方翻倍了，要顶回去吗？分数再翻倍。', yield: '有人揪红十，两张都在你手里。要投降吗？只按没翻倍算输。',
    fork: (r: string) => `有人出了单张 ${r}，你有一对，要叉吗？只有第四张 ${r} 能管住你。`, hook: (r: string) => `有人用一对 ${r} 叉牌，最后一张在你手里，要勾吗？勾了没人能管。`,
  },
  does: { show: '亮红十', call: '揪红十', raise: '顶', yield: '投降', fork: '叉！', hook: '勾！' }, doesNot: '不了',
  kinds: { single: '单张', pair: '对子', run: '龙', runs: '双龙', bomb: '炮', four: '轰', reds: '双红十' } as Record<Kind, string>, topBomb: '44A 炮', blackTens: '双黑十',
  times: (n: number) => `×${n}`, won: '你们赢了', lost: '你们输了', wonAlone: '一个打三个，你赢了', lostAlone: '一个打三个，你输了',
  why: (n: number, times: number) => `${n} 人还有牌${times > 1 ? `，翻了 ${times} 倍` : ''}`, gave: '拿两张红十的人投降了', again: '再来一局', hand: '本局', total: '总分', best: '出完了',
  tableRules: [
    { head: '目标', text: '4 个人，52 张牌，没有大小王，每人 13 张。你这一队的人全部出完牌，就赢了。' },
    { head: '谁和谁一队', text: '拿到红桃 10 和方片 10 的两个人是一队，另外两人是一队。两张都在一个人手里，就是一个打三个。红十出现在桌上之前，没人知道。', cards: ['10h 10d'] },
    { head: '怎么出', text: '第一局拿红桃 3 的人先出，以后上一局第一个出完的人先出。后面的人出同一种牌、但是更大，或者不要。大家都不要，最后出牌的人重新出。' },
    { head: '能一起出的牌', text: '单张、对子、龙（3 张以上连着的牌）、双龙（3 对以上连着的牌）。2 不能放进龙里。龙要和桌上的一样长。', cards: ['9s', '6h 6c', '8s 9d 10c Jh', '4s 4h 5c 5d 6s 6h'] },
    { head: '大小', text: '2 最大，然后是 A、K、Q、J、10，一直到 3。单张、对子、炮和轰都一样。' },
    { head: '炮', text: '三张一样的，能管单张、对子和龙。44A 是最大的炮。', cards: ['7s 7h 7d', '4s 4h Ac'] },
    { head: '轰', text: '四张一样的，能管双龙和所有的炮。2222 是最大的轰。', cards: ['9s 9h 9d 9c'] },
    { head: '双红十和双黑十', text: '双红十能管任何牌，只有双黑十能管它。双黑十平时就是一对普通的 10，比它大的对子或者炮都能管。', cards: ['10h 10d', '10s 10c'] },
    { head: '叉和勾', text: '有人出单张时，手里有一对同样的牌，可以马上插进来出，叫叉。拿着第四张的人可以再用它管住，叫勾，勾是最大的。' },
    { head: '亮、揪、顶', text: '开局时，有红十的人可以亮出来，有炸弹的人可以揪，两种都会公开队伍，分数翻倍。另一队可以顶，再翻倍。' },
    { head: '记分', text: '输的那队每剩一个人有牌，每人扣 1 分，赢的人每人加同样的分。一个打三个时，那一个人按三倍算。' },
  ] as Rule[],
};
export type Words = typeof zh;
const en: Words = {
  title: 'Hidden Partners', lead: 'Two red tens decide who is on whose side. Nobody tells. Work it out.', name: (h) => ENGLISH[h],
  start: 'Deal', levels: ['Easy', 'Normal', 'Hard'], level: 'Computer players', rules: 'Rules', quit: 'Front page', mute: 'Mute', unmute: 'Sound on', other: '中文', close: 'Got it',
  you: 'You', friend: 'Partner', foe: 'Opponent', unsure: 'Unknown', red: 'Red ten', plain: 'No red ten', left: (n) => `${n} card${n === 1 ? '' : 's'}`, place: (n) => `Out ${['first', 'second', 'third', 'fourth'][n - 1]}`,
  play: 'Play', pass: 'Pass', hint: 'Hint', yourLead: 'Your turn', yourTurn: 'Your turn', nothing: 'You have nothing higher', wrong: 'Those cards don’t go together', small: 'That doesn’t beat the table', waiting: (n) => `Waiting for ${n}`, leads: (n) => (n ? `${n} leads` : 'You lead with anything'), takes: (me) => (me ? 'win the round' : 'wins the round'),
  asks: {
    show: 'You hold a red ten. Show it? The score doubles and everyone sees the teams.', showTwo: 'You hold both red tens. Show them? The score doubles and you face all three.', call: 'You hold a bomb. Call out the red tens? Their holders must show them, and the score doubles.',
    raise: 'The other side doubled. Double again?', yield: 'Someone called and you hold both red tens. Give up? You lose only the undoubled score.',
    fork: (r) => `Someone played a single ${r} and you have a pair. Cut in? Only the fourth ${r} can stop you.`, hook: (r) => `Someone cut in with a pair of ${r}s and you hold the last one. Cut back? Nothing beats it.`,
  },
  does: { show: 'Show', call: 'Call', raise: 'Double', yield: 'Give up', fork: 'Cut in!', hook: 'Cut back!' }, doesNot: 'No',
  kinds: { single: 'Single', pair: 'Pair', run: 'Run', runs: 'Double run', bomb: 'Bomb', four: 'Big bomb', reds: 'Red tens' }, topBomb: '4-4-A bomb', blackTens: 'Black tens',
  times: (n) => `×${n}`, won: 'Your side wins', lost: 'Your side loses', wonAlone: 'One against three, and you win', lostAlone: 'One against three, and you lose',
  why: (n, times) => `${n} still held cards${times > 1 ? `, doubled to ×${times}` : ''}`, gave: 'The holder of both red tens gave up', again: 'Next hand', hand: 'This hand', total: 'Total', best: 'Out of cards',
  tableRules: [
    { head: 'The goal', text: 'Four players, 52 cards, no jokers, 13 cards each. Your side wins when all of its players are out of cards.' },
    { head: 'The sides', text: 'Whoever gets the ten of hearts and the ten of diamonds are partners, and the other two are partners. Both in one hand means one against three. Until a red ten is on the table, nobody knows.', cards: ['10h 10d'] },
    { head: 'Taking turns', text: 'In the first hand the three of hearts leads, later whoever was out first. Then play the same kind of cards but higher, or pass. When all pass, the last to play leads again.' },
    { head: 'What goes together', text: 'Singles, pairs, runs of three cards or more, and double runs of three pairs or more. A two never goes in a run. A run must be as long as the one on the table.', cards: ['9s', '6h 6c', '8s 9d 10c Jh', '4s 4h 5c 5d 6s 6h'] },
    { head: 'High and low', text: 'The two is highest, then A, K, Q, J, 10 and down to 3, for singles, pairs and bombs alike.' },
    { head: 'Bombs', text: 'Three of a kind beat singles, pairs and runs. 4-4-A is the highest of these bombs.', cards: ['7s 7h 7d', '4s 4h Ac'] },
    { head: 'Big bombs', text: 'Four of a kind beat double runs and every bomb of three. 2-2-2-2 is the highest.', cards: ['9s 9h 9d 9c'] },
    { head: 'Red tens and black tens', text: 'The two red tens together beat everything, and only the two black tens beat them. Otherwise the black tens are a plain pair, beaten by any higher pair or a bomb.', cards: ['10h 10d', '10s 10c'] },
    { head: 'Cutting in', text: 'When someone plays a single and you hold a pair of the same, you may cut in out of turn. The holder of the fourth card may cut back, and nothing beats that.' },
    { head: 'Doubling', text: 'Before play, a holder of a red ten may show it, and a player with a bomb may call them out. Either way the sides are known and the score doubles. The other side may double once more.' },
    { head: 'The score', text: 'For each player of the losing side still holding cards, every loser pays 1 and every winner gets 1. One against three counts three times for the one.' },
  ],
};
export const WORDS = { zh, en };
export type Lang = keyof typeof WORDS;
