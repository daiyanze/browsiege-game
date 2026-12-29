// Every word of the billiards game. Only Chinese so far; the others come once the game has been tried.
import { NAMES, type HeroId } from '../content/cast';
import { type Kind } from './data';
import type { Foul, News, Option } from './rules';

export const T = {
  title: '清空回收站', intro: '球袋就是回收站，把桌面清空。', hall: '返回列表',
  rules: '玩法', kinds: { nine: '美式 9 球', eight: '中式八球', snooker: '斯诺克' } as Record<Kind, string>,
  about: { nine: '每杆先碰号码最小的，打进 9 号就赢', eight: '清完自己那组，再打进 8 号', snooker: '红球、彩球轮流打，分高的赢' } as Record<Kind, string>,
  foe: '对手', bot: '电脑', two: '两人同屏', level: '电脑难度', levels: ['轻松', '普通', '困难'], race: '先赢几局', races: (n: number) => (n === 1 ? '1 局' : `${n} 局`), reds: '红球', reds15: '15 颗', reds6: '6 颗，快局',
  guide: '辅助线', guides: ['关', '短', '长'], hero: '你的角色', swap: '换角色', start: '开球',
  pause: '暂停', resume: '继续', concede: '这局认输', settings: '改设置', again: '再来一场', next: '下一局', mute: '静音', loud: '开声音',
  top: '俯视', deep: '3D', push: '推杆', pushOn: '这杆推杆', spin: '打点', reset: '回正', white: '拖动白球，放好再打',
  power: '力度', fingers: '拖动桌面瞄准，拖得越慢转得越细。按住右边的力度条往下拉，松手就打。3D 里球在滚时，拖动画面能转镜头。',
  keys: [[['鼠标'], '瞄准'], [['按住左键往后拉'], '力度，松手击球'], [['Shift'], '细调'], [['V'], '换视角'], [['滚轮'], '3D 远近'], [['W', 'A', 'S', 'D'], '打点']] as [string[], string][],
  pads: [['lstick', '瞄准'], ['cross', '细调'], ['r2', '按住蓄力，松手击球'], ['rstick', '打点'], ['north', '换视角']] as [string, string][],
  names: NAMES, one: '一号', other: '二号',
  first: '先碰', on: '该打', run: '单杆', left: '台面还剩', solid: '全色', stripe: '花色', open: '还没分组', frames: (a: number, b: number, n: number) => `${a} : ${b} 抢 ${n}`,
  red: '红球', colour: '彩球', any: '自由球', colours: ['黄球', '绿球', '棕球', '蓝球', '粉球', '黑球'],
  fouls: { white: '白球进袋', air: '没碰到球', wrong: '先碰了别的球', rail: '没有球进袋，也没有球碰库', soft: '开球太轻，碰库的球不到 4 颗', pot: '打进了不该进的球', nine: '', behind: '直接打了开球线后面的球' } as Record<Foul, string>,
  options: {
    accept: ['我来打', '接受现在的球形'], back: ['让对手打', '对手接着打现在的球形'], mine: ['重摆，我开球', ''], theirs: ['重摆，对手开球', ''], place: ['我来打', '白球放在开球线后面'],
    spot: ['8 号摆回去，接着打', ''], break: ['重摆重开', ''], play: ['我来打', '从现在的位置打'], again: ['让对手再打一杆', '从现在的位置打'], replay: ['摆回原位，让对手重打', '所有球回到上一杆之前'],
  } as Record<Option, [string, string]>,
  playFree: '自由球：打哪颗都行，先瞄准它', playHand: '白球放在 D 形区里',
  asks: { back: '开球没进球，过线的球也不到 3 颗，怎么办？', pushed: '对手推了一杆，谁来打？', black: '开球打进了 8 号，怎么办？', foul: '对手犯规，怎么办？', soft: '对手开球太轻，怎么办？', self: '开球进了 8 号' },
  why: { pot: '清空了', fouls: '连续三次犯规', eight: '8 号进得不是时候', points: '分数更高', missed: '连续三次没碰到该打的球', gave: '认输' } as Record<Extract<News, { n: 'frame' }>['why'], string>,
  youWin: '你赢了！', youLose: '你输了', wins: (n: string) => `${n}赢了！`, frameYou: '这局你赢', frameLost: '这局输了', frameWins: (n: string) => `这局${n}赢`,
  thinks: (n: string) => `${n}在想`, turnYou: '轮到你', turn: (n: string) => `轮到${n}`, again3: '再犯规一次就输掉这局', points: (n: number) => `对手得 ${n} 分`, group: (n: string, g: string) => `${n}打${g}`, warned: '再打不到就输掉这局', pushed: '推杆', free: '自由球', respot: '平分，重摆黑球', inHand: '自由摆球',
  score: (a: number, b: number) => `${a} : ${b}`, best: (n: number) => `最高单杆 ${n}`,
};
export const nameOf = (h: HeroId): string => T.names[h];
