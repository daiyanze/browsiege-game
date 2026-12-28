// Every word of the football match.
import type { AnimalId } from './data';
import type { SetKind } from './sim';

export const TEAM = ['标签队', '窗口队'] as const;
export const NAME: Record<AnimalId, string> = {
  gorilla: '大猩猩', croc: '鳄鱼', elephant: '大象', turtle: '乌龟', beaver: '河狸', fox: '狐狸', badger: '蜜獾', octopus: '章鱼', bee: '蜜蜂', kangaroo: '袋鼠', rabbit: '兔子',
  panda: '熊猫', pig: '小猪', lion: '狮子', llama: '羊驼', goat: '山羊', raccoon: '浣熊', shark: '鲨鱼', rooster: '公鸡', penguin: '企鹅', hamster: '仓鼠', frog: '青蛙',
};
export const SET: Record<SetKind, string> = { kickoff: '开球', throw: '界外球', goalkick: '球门球', corner: '角球', free: '任意球', penalty: '点球' };
export const MIND = ['防守', '均衡', '进攻'] as const;
export const T = {
  goal: '进球了！', own: '乌龙球', foul: '犯规', yellow: '黄牌', red: '红牌罚下', offside: '越位', half: '中场休息', over: '比赛结束', save: '扑出去了！', post: '打中门框！', miss: '踢偏了', replay: '回放',
  right: '向右进攻 →', left: '← 向左进攻', won: '赢了！', lost: '输了', draw: '踢平了',
  // What to press when a set piece is the player's.
  how: {
    kickoff: ['按 S 传球开球', '按“传球”开球'], throw: ['方向键选人，按 S 掷球', '推摇杆选人，按“传球”掷球'], goalkick: ['S 短传，按住 A 开大脚', '“传球”短传，按住“长传”开大脚'],
    corner: ['按住 A 传到门前，S 短传', '按住“长传”传到门前'], free: ['离门近时按住 D 射门，S 传球', '离门近时按住“射门”，或者“传球”'], penalty: ['按住上或下选边，再按 D 射门', '推摇杆选边，再按“射门”'],
  } satisfies Record<SetKind, [string, string]>,
  first: ['方向键跑，S 传球，按住 D 射门。没球时 S 逼抢，A 铲球，Q 换人', '左手推着跑，右手传球和射门。没球时按键会变成抢球'],
  stats: ['控球', '射门', '射正', '传球成功', '扑救', '角球', '犯规', '越位', '黄牌 / 红牌'],
};
/** The five buttons for thumbs, with the ball and without. */
export const BUTTONS = { shoot: ['射门', '叫人抢'], pass: ['传球', '逼抢'], through: ['直塞', '换人'], lob: ['长传', '铲球'], sprint: ['冲刺', '冲刺'] } as const;
