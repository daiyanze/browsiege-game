// All the words. Only Chinese so far.
import type { Armour, Attack, Gifts, HostPart, Kind, Level, Squad } from './data';
import type { No } from './sim';

const pc = (n: number) => `${Math.round(n * 100)}%`;
export const T = {
  title: '全员上线',
  intro: '每人守一条路。摆好动物，拦住三十波弹窗，再雇弹窗塞给对面。先让对面主机关机的一队赢。',
  pickSquad: '选一套阵容', pickLevel: '选对手', pickSize: '选人数', drawn: ['随机', '从 18 只里抽六只，便宜到贵各一只。'] as [string, string],
  level: (n: number, of: number) => `${n}/${of} 级`, next2: (n: number) => `${n} 级：`, start: '开打',
  squads: {
    site: ['工地', '皮厚，贴身打。河狸回血光环，大象护甲光环。'],
    night: ['夜班', '站得远，会减速、放毒、连锁。蝙蝠吸血光环。'],
    rush: ['快递', '数量多，出手快。袋鼠急速光环，狮子攻击光环。'],
  } as Record<Squad, [string, string]>,
  levels: { easy: ['简单', '电脑出手慢，不看克制'], normal: ['普通', '和你的队友一样强'], hard: ['困难', '不发呆，会克制，每波多拿 20% 收入'] } as Record<Level, [string, string]>,
  soundOn: '打开声音', soundOff: '关闭声音', paused: '暂停', resume: '继续', restart: '重开这一局', leave: '回到标题', again: '再来一局', speed: '速度', close: '关闭', map: '战场', lanes: '两队的路，点一条去看', hall: '全部游戏',
  keys: '1 到 6 选动物，点格子摆放，V 升级，X 卖掉。QWER ASDF 雇弹窗，B N G 买线程、提速、内存，H J K 强化主机。空格提前开打，Z 看自己的路，C 看主机，Tab 看下一条路，T 加速，P 暂停，M 静音。',
  padKeys: '{lstick} 移动格子，{l1} {r1} 选动物，{yes} 摆放，{west} 升级，{l2} 卖掉，{north} 雇弹窗和升级，{r2} 提前开打，{rstick} 看别处，{r3} 换路，{view} 加速，{menu} 暂停。',
  bytes: '字节，买动物和升级', band: '带宽，雇弹窗和提速', income: '每波收入', ram: '内存，动物占的位置',
  wave: (n: number, all: number) => (n > all ? `加时 ${n - all}` : `第 ${n} / ${all} 波`),
  breakLeft: (s: number) => `摆阵 ${s} 秒`, fighting: (n: number, s: number) => `${s} 秒，还剩 ${n} 个`, helping: '守住了，去帮主机',
  go: '提前开打', going: '马上开打', running: '交战中',
  next: (n: number) => `${n} 个`, fears: '怕', worth: '阵容', want: '建议', hireNote: (n: number) => `对面塞来 ${n} 个弹窗`, queued: '已雇', incoming: '下一波送到对面同一条路',
  tabs: ['摆阵', '雇弹窗', '升级'],
  hires: '雇弹窗，塞给对面', eco: '升级', each: (n: number) => `收入 +${n}`, from: (n: number) => `第 ${n} 波`,
  thread: '线程', boost: '提速', memory: '内存', threadSub: (rate: number) => `带宽每秒 ${rate.toFixed(1)}`, boostSub: '每条线程更快', ramSub: (n: number) => `多放动物 +${n}`, top: '满了',
  host: { hp: '主机血量', dmg: '主机攻击', regen: '主机回血' } as Record<HostPart, string>,
  raise: (n: number) => `升级 ${n}`, raised: '已满级', sell: (n: number) => `卖掉 +${n}`, back: (n: number) => `退回 +${n}`,
  hp: '血', dmg: '每秒伤害', reach: '射程', near: '贴身', distant: '远程', kills: (n: number) => `打掉 ${n} 个`, takes: (n: number) => `占内存 ${n}`,
  us: '蓝队', them: '橙队', you: '你', seat: (n: number) => `${n} 号`, hostOf: (us: boolean) => (us ? '我方主机' : '对面主机'), entry: '弹窗入口', laneOf: (us: boolean, n: number, you: boolean) => (you ? '你的路' : `${us ? '队友' : '对手'} ${n} 号的路`),
  no: { poor: '字节不够', band: '带宽不够', ram: '内存不够，先加内存', taken: '这里放不下', locked: '交战中不能改阵容', most: '已经满了', early: '还没到能雇它的波数', full: '排队已满，这波雇不下了' } as Record<No, string>,
  coming: (n: number, name: string) => `第 ${n} 波：${name}`, leaked: (n: number) => `漏了 ${n} 个，去打主机了`, cleared: '守住了，一个没漏', alarm: '主机正在挨打',
  won: '对面关机了', lost: '主机被关机了', story: (n: number, min: number) => `打到第 ${n} 波，用了 ${min} 分钟。`,
  table: ['', '阵容', '身价', '打掉', '漏掉', '雇弹窗'],
  best: (won: number, of: number) => (of ? `打过 ${of} 局，赢了 ${won} 局` : ''),
  tips: [
    '点一只动物，再点格子把它摆上去。弹窗从远处的入口走过来，近战放前面，远程放后面。',
    '点场上的动物可以升级，有几种能升到 3 级。卡片上的 ▲ 表示它克制下一波。',
    '带宽会自己涨。用它雇弹窗，下一波送给对面同一条路，你的每波收入也会永久增加。',
    '脚下发光的动物带光环，四格以内的队友都受益，站近一点。内存满了就摆不下新动物，记得加。',
    '漏掉的弹窗会去打主机，全队一起倒霉。守住自己的路以后，你的动物会去主机那里帮忙。',
    '右边的小地图能看任何一条路。对手阵容薄的时候，把带宽攒起来一次塞过去。',
  ],
  tipPhoneMap: '点小地图能看任何一条路。对手阵容薄的时候，把带宽攒起来一次塞过去。',
  attacks: { stab: '穿刺', hit: '打击', zap: '电波', blast: '爆破', all: '通杀' } as Record<Attack, string>,
  armours: { light: '轻甲', medium: '中甲', heavy: '重甲', solid: '加固', coded: '加密' } as Record<Armour, string>,
  gifts: (g: Gifts): string[] => [
    g.splash && `溅射 ${pc(g.splash)}`, g.slow && `减速 ${pc(g.slow)}`, g.stun && `${pc(g.stun)} 打晕`, g.crit && `${pc(g.crit)} 三倍伤害`, g.chain && `连锁 ${g.chain} 个`, g.poison && `毒 ${pc(g.poison)}`, g.leech && `吸血 ${pc(g.leech)}`, g.heal && '回血光环',
    g.power && `攻击光环 +${pc(g.power)}`, g.haste && `急速光环 +${pc(g.haste)}`, g.guard && `护甲光环 减伤 ${pc(g.guard)}`, g.thirst && `吸血光环 ${pc(g.thirst)}`, g.rage && `残血攻速 +${pc(g.rage)}`, g.thorns && `反弹 ${pc(g.thorns)}`, g.dodge && `闪避 ${pc(g.dodge)}`, g.burst && '倒下会爆炸',
  ].filter((s): s is string => !!s),
  animals: {
    pig: '小猪', beaver: '河狸', goat: '山羊', crab: '螃蟹', badger: '蜜獾', elephant: '大象', hamster: '仓鼠', frog: '青蛙', owl: '猫头鹰', bat: '蝙蝠', octopus: '章鱼', shark: '鲨鱼', duck: '小黄鸭', rabbit: '兔子', bee: '蜜蜂', penguin: '企鹅', kangaroo: '袋鼠', lion: '狮子',
  } as Record<Kind, string>,
  foes: {
    popup: '小弹窗', toast: '气泡提示', note: '通知', timer: '倒计时', cookie: 'Cookie', tab: '新标签页', video: '自动播放', captcha: '验证码', update: '更新提醒', wheel: '抽奖转盘',
    sub: '订阅框', chat: '客服气泡', spam: '垃圾邮件', pay: '付费墙', login: '登录框', survey: '问卷', share: '分享按钮', crumbs: '饼干渣', player: '悬浮播放器', full: '全屏广告',
    bell: '开启通知', virus: '假杀毒', coupon: '优惠券', wall: '反拦截墙', lag: '卡顿', robot: '机器人验证', install: '强装应用', swarm: '弹窗群', vault: '勒索框', king: '弹窗之王',
  } as Record<string, string>,
};
