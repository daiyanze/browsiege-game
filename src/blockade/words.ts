// Every word of the game. Only Chinese so far; the other languages of the website come with the last step.
import type { Kind, Plane, Skill } from './data';
import type { HitKind } from './sim';
import type { ChartId } from './chart';

export const NAME = 'Port Blocked';
export const T = {
  title: '封锁端口',
  kinds: { dd: '驱逐舰', ca: '巡洋舰', bb: '战列舰', cv: '航母' } as Record<Kind, string>,
  about: { dd: '小而快，难被发现。摸近了放鱼雷，被发现就放烟。', ca: '射得快，什么都能打。雷达能照出烟里的船。', bb: '血最厚，炮最重，射得最远。转身和装弹都慢。', cv: '不靠炮，靠三种纸飞机中队。飞机你亲自开，船躲在后面。' } as Record<Kind, string>,
  charts: { strip: '侧边栏', popups: '弹窗群岛', hero: '大横幅' } as Record<ChartId, string>,
  skills: { smoke: '烟幕', boost: '加速', radar: '雷达', heal: '维修', spotter: '远射', guard: '战斗机' } as Record<Skill, string>,
  signs: { smoke: '☁', boost: '»', radar: '◎', heal: '✚', spotter: '⌖', guard: '▲' } as Record<Skill, string>,
  bells: ['倒车', '停', '1/4', '1/2', '3/4', '全速'],
  he: '高爆弹', ap: '穿甲弹', torp: '鱼雷', control: '损管',
  hits: { deep: '击中核心', hit: '击穿', over: '过穿', bounce: '弹开', stop: '没打穿', torp: '鱼雷命中', fire: '起火', flood: '漏水', sunk: '击沉', spotted: '发现' } as Record<HitKind | 'fire' | 'flood' | 'sunk' | 'spotted', string>,
  broke: { turret: '炮塔被打坏', rudder: '舵机被打坏', engine: '发动机被打坏' },
  planes: { rocket: '火箭机', torp: '鱼雷机', bomb: '轰炸机' } as Record<Plane, string>,
  fly: { take: '按 1、2、3 起飞一个中队', none: '飞机还没补好', left: (n: string, k: number) => `${n} ×${k}`, start: '单击开始攻击，瞄准圈会慢慢收小', drop: '单击投下', wait: (n: number) => `下一批 ${n.toFixed(1)} 秒后就位`, ready: '下一批就位', live: '橙色一段鱼雷还没生效', fast: '加速', back: 'F 召回', downed: '击落飞机', lost: '中队没了', raid: '敌机来袭！' },
  flag: '旗帜', paint: '涂漆', plain: '原色',
  knots: '节', km: (n: number) => `${n.toFixed(1)} km`, secs: (n: number) => `${n.toFixed(1)} 秒`,
  seen: '被发现', hidden: '没被发现', damage: '伤害', fires: (n: number) => `起火 ×${n}`, floods: (n: number) => `漏水 ×${n}`, aground: '搁浅了，倒车退出来', far: '超出射程', auto: '自动航行中，按 A 或 D 取消',
  begin: { duel: '击沉所有敌舰', few: '敌人还没发现你，逐个打' }, ring: '可活动的海域开始缩小', outside: '你在圈外，正在掉血',
  sank: (a: string, b: string) => `${a} 击沉 ${b}`, lost: (b: string) => `${b} 沉没`, you: '你', watch: (n: string) => `你的船沉了，正在看 ${n}。单击换一艘，Esc 退出`,
  torpWarn: '小心鱼雷！', kill: (n: string) => `击沉 ${n}`,
  won: '胜利', defeat: '失败', even: '平局', wonFew: (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n),
  story: { sunkAll: '敌舰全部击沉', allLost: '己方全部沉没', timeUs: '时间到，剩余血量更多', timeThem: '时间到，剩余血量更少', timeFew: '时间到，还有敌舰没沉' },
  took: (s: string) => `用时 ${s}`, no3d: '这个浏览器不支持 3D（WebGL），换一个浏览器再试。', desk: '这一版要用键盘和鼠标，请在电脑上玩。手机版以后做。',
  duels: (n: number) => `${n} 对 ${n}`, fews: (a: number, b: number) => `${a} 对 ${b}`,
};
