// Everything the game says. Only Chinese so far.
import type { HeroId, ItemId } from './data';

export const HERO: Record<HeroId, { name: string; about: string; forward: string; up: string; down: string }> = {
  badger: { name: '蜜獾', about: '各项均衡，键锤一扫一大片。', forward: '横扫', up: '挑飞', down: '砸地' },
  kangaroo: { name: '袋鼠', about: '出拳最快，连击最长，单下较轻。', forward: '连环拳', up: '挑飞', down: '砸地' },
  gorilla: { name: '大猩猩', about: '出手慢、打得重，砸地范围最大。', forward: '回车飞键', up: '挑飞', down: '砸地' },
  fox: { name: '狐狸', about: '打得远，能把远处的怪钩到面前。', forward: '钓鱼钩', up: '挑飞', down: '砸地' },
};
export const ITEM: Record<ItemId, { name: string; about: string }> = {
  coffee: { name: '咖啡', about: '回血，队友也回一点' },
  lag: { name: '卡顿', about: '所有怪物变慢 7 秒' },
  cut: { name: '断电', about: '全屏打倒' },
};
export const T = {
  you: '你',
  ahead: '前进',
  left: (n: number) => `清完才能往前走，还剩 ${n} 个`,
  combo: '连击',
  boss: '强制重启',
  bossTitle: '正在更新',
  restarting: '正在重启，快躲远！',
  dazed: '卡住了，快打！',
  clear: '清空！',
  fight: '弹窗来了！',
  full: '背包满了，先用一个',
  empty: '能量不够',
  won: '全部关闭！',
  lost: '页面没关完',
  tries: (n: number) => `再来 ${n} 次`,
  move: (name: string) => `${name}！`,
  took: (name: string, about: string) => `${name}：${about}`,
  signs: ['首页', '限时特价', '自动播放', '最新评论', '系统更新'],
  button: ['了解更多', '加入购物车', '播放下一个', '展开回复', '稍后提醒'],
  stats: ['用时', '关掉弹窗', '最高连击', '受到伤害', '搓招次数', '剩余次数'],
  grade: '评价',
  /** One for each stretch. */
  tips: ['J 连按四下，最后一下打飞。被围住时 J 和空格一起按', 'K 放绝活。加 W 是挑飞，加 S 是砸地', '先按 S 再按 D，马上按 J：同样的绝活，能量只要一半', 'L 用道具，Q 换下一个。打碎图片框能找到道具', '看地上的红圈，躲开再还手。它卡住时打得最痛快'],
  tipsTouch: ['连点“打”四下，最后一下打飞。被围住时“打”和“跳”一起按', '“绝活”加推上是挑飞，加推下是砸地', '摇杆从下转到前，马上点“打”：同样的绝活，能量只要一半', '点道具就用掉，旁边的小圆换下一个', '看地上的红圈，躲开再还手'],
};
