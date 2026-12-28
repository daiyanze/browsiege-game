// Every word the shooter shows.
import type { GunId, HeroId } from './data';

export const HERO: Record<HeroId, { name: string; about: string }> = {
  badger: { name: '蜜獾', about: '锤子能一下砸到身边所有怪。' },
  kangaroo: { name: '袋鼠', about: '跳得最高，近身出拳最快。' },
  gorilla: { name: '大猩猩', about: '刷新弹炸得更宽，近身最疼。' },
  fox: { name: '狐狸', about: '绳子够得最远，近身不用贴脸。' },
};
export const GUN: Record<GunId, string> = { pistol: 'Ping 手枪', rapid: '连点机枪', spread: '粘贴霰弹', beam: '加载条光束', rocket: 'DDoS 火箭筒' };
export const WHO: Record<string, string> = { panda: '熊猫', frog: '青蛙', rabbit: '兔子', owl: '猫头鹰' };
export const T = {
  place: '第 1 关　键盘平原', boss: '卡纸打印机', go: '往前走 →', jam: '卡纸了！快打它的嘴', jammed: '卡纸了！', ready: '打印中', saved: (n: number) => `救出 ${n} / 4`,
  freed: (who: string) => `${WHO[who]}得救了`, lost: '跑丢了一只', empty: '子弹打完，换回 Ping 手枪', enter: '上车', leave: '下车', enterKey: '按 E 上车', leaveKey: '按 E 下车',
  high: '↗ 上路：有动物等着救', low: '下路：怪多，补给多 →', bombs: '刷新弹 +5', heart: '+1 心', lives: (n: number) => `还能再来 ${n} 次`,
  won: '过关！', over: '没站起来', score: (n: number) => `${n} 分`, gap: '车过不去，下车跳过去',
  tips: [
    [0, 'A D 走，空格 跳，J 开火', '左手推着走，右手“开火”按住不放'],
    [900, 'W 朝上瞄，S 蹲下躲子弹', '往上推朝上瞄，往下推蹲下躲子弹'],
    [1380, 'K 扔刷新弹，锁住的文件夹打开就能救人', '“弹”是刷新弹，打开文件夹能救动物'],
    [2300, '按住 Shift 站着瞄准，S 加 空格 跳下平台', '轻推只瞄准不走，往下推再按“跳”跳下平台'],
    [3400, '带锁的付费墙挡子弹，用刷新弹炸', '付费墙挡子弹，用“弹”炸'],
  ] as [number, string, string][],
};
