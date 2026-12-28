// Every word of the brawl. Only Chinese so far: the game is still a try-out.
import type { HeroId, Rescue } from './data';

export const T = {
  blue: '蓝队', orange: '橙队', lives: (n: number) => `剩 ${n} 条命`, you: '你',
  go: '开打！', extra: '加时：先出界的队输', out: '出界',
  won: '蓝队赢了', lost: '橙队赢了', draw: '平局',
  search: '搜索', button: '加载更多', broken: '盾碎了',
  charged: '蓄满', tips: ['被打得越多，百分比越高，下一次飞得越远', '掉出去了？按住 W 再按 K 回来', '按住 J 蓄力，松开打得更重', '对手举盾时，蓄力重击能把盾打碎', '空中按住 S 再按 J，可以把人砸下去'],
  backIn: (n: number) => `${n} 秒后回来`, back: '回场', jump: '跳',
  first: '把对手打飞出窗口。按 Esc 暂停', firstTouch: '把对手打飞出窗口',
  tipsTouch: ['左手推向上或下，再按“打”，能上挑或下砸', '掉出去了？跳两次后再按一下就是回场', '按住“打”蓄力，松开打得更重', '被打得越多，百分比越高，下一次飞得越远'],
  stats: ['角色', '击飞', '出界', '伤害'],
  size: { light: '轻', middle: '中', heavy: '重' },
};
export const RESCUES: Record<Rescue, string> = { fly: '向上飞一段', hook: '用绳子拉回平台', dash: '向上猛冲' };
export const HERO: Record<HeroId, { name: string; trick: string; about: string }> = {
  badger: { name: '蜜獾', trick: '删除', about: '抡起删除键重重一击，对手百分比高时最能打飞。' },
  kangaroo: { name: '袋鼠', trick: '复制粘贴', about: '复制一个分身，替你追着打几秒。' },
  bat: { name: '蝙蝠', trick: '声波', about: '朝前方喊出一片声波，推开所有人。' },
  shark: { name: '鲨鱼', trick: '冲浪', about: '踩着浪往前猛冲，撞飞一路上的人。' },
  rabbit: { name: '兔子', trick: '刷新', about: '炸开身边的人，回到两秒前的位置，刚受的伤也退掉大半。' },
  elephant: { name: '大象', trick: '吸尘器', about: '把前面的人吸过来，再一口喷飞。' },
  croc: { name: '鳄鱼', trick: '咬住', about: '扑上去咬住一个人再甩出去，举盾也挡不住，自己还会回一点。' },
  gorilla: { name: '大猩猩', trick: '回车', about: '砸地震飞两边的人。在空中用会先砸下来。' },
  frog: { name: '青蛙', trick: '跳转', about: '踩着对手的头连跳三次，跳的时候打不到你。' },
  pig: { name: '小猪', trick: '银行卡', about: '甩出会飞回来的银行卡，来回都能打人。打中人攒金币，越多越疼。' },
  snail: { name: '蜗牛', trick: '黏液', about: '吐出一滩黏液，踩上去的人走不快也跳不高，还会受伤。' },
  lion: { name: '狮子', trick: '置顶', about: '扔出图钉把人钉住一秒，被钉住的人更容易打飞。' },
};
