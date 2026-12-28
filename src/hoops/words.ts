// Every word of the basketball game. Only Chinese so far: it is still a try-out.
import type { HeroId, Role } from './data';
import type { ShotKind } from './sim';

export const HERO: Record<HeroId, { name: string; about: string }> = {
  rabbit: { name: '兔子', about: '跑得最快，运球最稳，专门甩开人再传球。' },
  fox: { name: '狐狸', about: '传球最准，手也最快，最会抢断。' },
  frog: { name: '青蛙', about: '跳得高的三分手，不容易被盖。' },
  penguin: { name: '企鹅', about: '三分最准，站到空位就投。' },
  badger: { name: '蜜獾', about: '什么都会一点，中投最可靠。' },
  kangaroo: { name: '袋鼠', about: '弹跳最好，能从很远起跳灌篮。' },
  croc: { name: '鳄鱼', about: '篮下得分强，也能抢板和盖帽。' },
  pig: { name: '小猪', about: '近投和中投都行，跑得比别的内线快。' },
  elephant: { name: '大象', about: '力气最大，篮板最强，走得最慢。' },
  gorilla: { name: '大猩猩', about: '盖帽最强，谁进内线都要小心。' },
};
export const ROLE: Record<Role, { name: string; job: string }> = {
  PG: { name: '控卫', job: '组织进攻。传出的球，队友跑着就能接。' },
  SG: { name: '分卫', job: '外线得分。背对篮筐方向投篮是后仰。' },
  SF: { name: '小前锋', job: '中距离得分。会后仰，也会灌篮。' },
  PF: { name: '大前锋', job: '篮下得分。会勾手、灌篮和卡位。' },
  C: { name: '中锋', job: '守篮下，抢篮板，替队友挡人。' },
};
export const STAT: [keyof import('./data').Stats, string][] = [['run', '速度'], ['three', '三分'], ['middle', '中投'], ['close', '近投'], ['pass', '传球'], ['steal', '抢断'], ['board', '篮板'], ['block', '盖帽']];
export const KIND: Record<ShotKind, string> = { jump: '跳投', fade: '后仰', hook: '勾手', layup: '上篮', dunk: '灌篮' };
export const T = {
  you: '你', go: '开始', extra: '加时一分钟', win: '蓝队赢了', lose: '红队赢了',
  late: '进攻超时', out: '出界', block: '盖帽！', steal: '抢断！', cleared: '可以进攻了', uncleared: '先把球带出三分线', stuck: '已经收球，只能投或传', call: '传我！',
  three: '三分！', dunk: '灌篮！',
  table: ['球员', '得分', '篮板', '助攻', '抢断', '盖帽', '命中'], best: '本场最佳',
};
/** What the four buttons do in every situation: shoot, pass, move, guard. Empty when they do nothing. */
export type Now = 'ball' | 'out' | 'mate' | 'foe' | 'air';
export const DOES: Record<Now, [string, string, string, string]> = {
  ball: ['投篮', '传球', '突破', '背身顶'],
  out: ['', '传球', '突破', '背身顶'],
  mate: ['', '要球', '', '挡人'],
  foe: ['盖帽', '抢断', '举手', '贴防'],
  air: ['抢板', '', '', '卡位'],
};
/** The same on a phone, where there is little room. */
export const SHORT: Record<Now, [string, string, string, string]> = {
  ball: ['投', '传', '突', '顶'], out: ['投', '传', '突', '顶'], mate: ['投', '要球', '突', '挡'], foe: ['盖', '断', '举手', '防'], air: ['抢板', '传', '突', '卡位'],
};
