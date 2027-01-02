// Every word of this game, in the five languages of the website. The page's own `lang` picks one.
// The names of the weapons are those of the unpacking.
import { T as ARMS } from '../../unpack/src/words';
import type { Arm, CarKind, Gear, GunId, Item, Job, NewGun, Owned, POINTS } from './data';

/** The name of the game, and nowhere else. */
const NAME = { zh: '占线', other: 'Busy Line' };

export interface Words {
  level_: string; alike: string; start: string; anew: string; quit_: string; title: string;
  /** What stands between ~two of these~, here and below, is left out in a match without what fights and flies. May hold <b class="us"> and <b class="them">. */
  /** What stands in for the intro where there is only room for a line. */
  lead: string;
  intro: string; looks: Record<'eyes' | 'above', string>; turnTo: Record<'eyes' | 'above', string>;
  people: string; computer: string; round: string;
  easy: string; normal: string; hard: string; short: string; middle: string; long: string; versus(n: number): string;
  /** What two thumbs, the keys and a gamepad do, for the page of controls: the actions whose buttons it shows, then after an = what to write in front of them, and what for. */
  hands: [string, string][]; keys: [string, string][]; pad: [string, string][];
  hero(name: string): string; you: string;
  pistols: string;
  /** The panel before one comes in: what it is called, its pages, the kinds of guns in the order of `JOBS`, and what the kind of one's own class has. */
  deploy: string; deploys: Record<'spawn' | 'job' | 'main' | 'gear', string>; kinds: string[]; best: string; throws: string; tools: string; prevPage: string; nextPage: string;
  /** Whose a place to come in is, where it is not `ours` or `theirs`. */
  free: string; safe: string;
  home: string; key(n: number): string; colon: string;
  ready: string; wait(secs: number): string; from(place: string | null): string;
  life: string; armor: string; helmet: string;
  /** On round buttons of 54 pixels, so as short as can be. */
  aim: string; fire: string; jump: string; duck: string; zoom: string; quiet: string; burst: string; lob: string; reload: string; use: string; night: string; view: string; pause: string;
  paused: string; resume: string; other: string; restart: string; hall: string;
  turning: string; slower: string; faster: string; auto: string; on: string; off: string;
  again: string; broken: string; brokenWhy: string; stuck: string;
  won: string; lost: string; story(ours: number, theirs: number, mins: number, secs: number): string;
  ours: string; theirs: string; kills: string; deaths: string; taken: string; assists: string; score: string; ranking: string; back: string;
  /** What a shot that does nothing to a car says. */
  bounce: { steel: string; air: string };
  /** What points are given for, under the cross. */
  gains: Record<Exclude<keyof typeof POINTS, 'kill'>, string>;
  weTook(at: string): string; theyTook(at: string): string; gone(at: string): string;
  go: string; goHow: string; goEyes: string; goAbove: string; ranks: string;
  tooLong: string; fell: string; buried: string; broke(car: string): string; chute: string; chuteOff(key: string): string; own: string; by(who: string, gun: string, far: number): string; head: string;
  leave: string; pin: string; mend: string; hold(what: string): string; getIn(car: string): string;
  holding: string; lowering: string; taking: string; theyHold: string; theyTake: string; even: string; post(at: string, word: string, a: number, b: number): string;
  isQuiet: string; isBurst: string; loading: string; nightOn: string; nightOff: string; hasTool: string;
  gears: Record<Gear, [name: string, about: string]>;
  /** What each job is called and what it can do. */
  jobs: Record<Job, [name: string, about: string]>;
  /** What each job has for itself: its name, what it does, and on a round button. */
  items: Record<Item, [name: string, about: string, short: string]>;
  /** Down: how long one can still be helped up and how far the next medic is. */
  waits(secs: number, far: number | null): string; upBy(who: string): string; helped(who: string): string; canHelp(who: string): string; helping(who: string): string; savedBy(who: string): string;
  /** Dragging somebody who is down, and what the dead leave behind: what the key does, on a round button, and what is said. */
  drag(who: string): string; tow: string; towing: string; towedBy(who: string, secs: number): string; packOf(job: string, gun: string): string; grab: string; picked(job: string, gun: string): string;
  noRoom: string; found: string; boosted: string; boxLeft(n: number): string; building: string;
  /** The base, the station it becomes, and the trucks: what holding the key does there, the same on a round button, what to do next, and what everybody hears of. */
  chores: Record<'deploy' | 'load' | 'unload', [hold: string, short: string]>;
  baseHow: string; baseWho: string; truckFill: string; truckGo(n: number): string; truckNone: string; truckWho: string; store(n: number, most: number): string;
  up1: [ours: string, theirs: string, about: string]; down1: Record<'base' | 'station', [ours: string, theirs: string]>; noStation: string; /** What losing the own station means. */ blind: string; loaded: string; unloaded(n: number): string;
  /** Whether there are any in the next match. */
  vehicles: string; withCars: string; noCars: string;
  garage: string; cars: Record<CarKind, string>; seats(n: number): string; carHow: Record<'wheels' | 'heli' | 'plane', string>; carPad: Record<'wheels' | 'heli' | 'plane', string>;
  /** In a car: seats, and what is on the round buttons there. */
  wheel: string; seat: string; in: string; out: string; fix: string; up: string; down: string; drop: string; small: string;
  speed(n: number): string; flight(n: number, high: number): string;
  arms: Record<Exclude<Arm, GunId>, string>;
  guns: Record<NewGun, [name: string, about: string]>;
  /** What does something else here than there, or tells of a key there. */
  about: Partial<Record<GunId, string>>;
  /** Written on the walls. */
  heads: string[]; send: string; enter: string; ok: string;
}

const zh: Words = {
  level_: '难度', alike: '只换样子，能力都一样', start: '开打', anew: '重新开始', quit_: '换一场', title: NAME.zh,
  lead: '占下更多的点，先把对面的流量耗光。',
  intro: '一张大地图，五个点。站在点里把它抢过来，占得多的一方会让对面的流量一直掉，倒下的人每次重生也要扣流量，流量先到 0 的一方输。倒下后 30 秒内，医疗兵能把你救起来，不扣流量，队友可以先把你拖到安全的地方。倒下的人会留下装备包，30 秒内谁都能捡，捡了就换成那一整套。楼可以进、可以炸塌~，车和飞机都能开~。每队有一辆基地车，开到自己的据点旁，工程兵能把它展开成通信基站，队友在旁边补弹药，支援兵开卡车往那里送物资。有基站时小地图才显示敌人，没有时只显示狙击兵侦察到的。<b class="us">蓝色▼是队友</b>，<b class="them">红色◆是敌人</b>，黄边▼是你的小队。',
  looks: { eyes: '第一人称 3D', above: '斜俯视' }, turnTo: { eyes: '换成第一人称 3D', above: '换成斜俯视' },
  people: '人数', computer: '电脑', round: '一局',
  easy: '简单', normal: '普通', hard: '困难', short: '短', middle: '中', long: '长', versus: (n) => `${n} 对 ${n}`,
  hands: [['=左手', '拖动走路，推到底就跑；在车里是油门和转向'], ['=右手', '第一人称拖动瞄准，对准敌人会自动开火；斜俯视拖动开枪'], ['=投掷物', '斜俯视里拉得越远扔得越远，松手扔出'], ['=黄色按钮', '上车下车、捡装备包，按住拖走倒地的队友、拆图钉或修车'], ['=白圈按钮', '兵种的专属物品，掩体和侦察镜要按住'], ['=武器图标', '换武器，在车里换座位'], ['=上方的比分', '按住看成绩'], ['=横屏', '手机横过来视野更宽']],
  keys: [['move', '走，开车'], ['run', '跑，跑的时候不能开枪'], ['fire=鼠标', '瞄准开枪~，驾驶飞机~'], ['zoom', '开镜、消音器、三连发、轻抛~，车上的第二件武器~'], ['use', '上车下车、捡装备包，按住拖走倒地的队友、拆图钉或修车'], ['jump duck', '跳和蹲~，直升机上升和下降~'], ['slot1 slot2 slot3 slot4 slot5', '换武器，在车里换座位'], ['item', '兵种的专属物品：肾上腺素、复苏机、弹药箱点一下，掩体和侦察镜要按住'], ['reload', '换弹'], ['night', '夜间模式'], ['flip', '换视角'], ['score', '看成绩'], ['leave', '回去换兵种和武器'], ['mute', '静音'], ['pause=Esc', '暂停']],
  pad: [['={lstick}', '走，开车~，前后飞~'], ['={rstick}', '瞄准~，驾驶飞机~'], ['run', '按一下开始跑，松开摇杆就停'], ['fire', '开枪'], ['zoom', '开镜、消音器、三连发、轻抛~，车上的第二件武器~'], ['reload', '换弹'], ['use', '上车下车、捡装备包，按住拖走倒地的队友、拆图钉或修车'], ['prev next', '换武器，在车里换座位'], ['jump', '跳~，直升机上升~'], ['duck', '蹲~，直升机下降~'], ['item', '兵种的专属物品，掩体和侦察镜要按住'], ['score', '按住看成绩'], ['night', '夜间模式'], ['flip', '换视角'], ['mute', '静音'], ['pause', '暂停，也能换兵种和武器']],
  hero: (name) => `你是${name}（角色只换样子，能力都一样）`, you: '你',
  pistols: '手枪', deploy: '上场', deploys: { spawn: '出生点', job: '兵种', main: '主武器', gear: '装备' }, kinds: ['步枪', '冲锋枪', '机枪', '霰弹枪', '狙击枪'], best: '★ 这个兵种的专长：伤害加 15%，换弹快四分之一', throws: '投掷物', tools: '护具和工具', prevPage: '上一页', nextPage: '下一页', free: '没人占', safe: '安全',
  home: '起点', key: (n) => `按 ${n}`, colon: '：',
  ready: '选好兵种和武器就上场', wait: (secs) => `${secs} 秒后可以上场`, from: (place) => `从${place ? ` ${place} 点` : '起点'}上场`,
  life: '生命', armor: '护甲', helmet: '+盔',
  aim: '瞄准\n开枪', fire: '开火', jump: '跳', duck: '蹲', zoom: '镜', quiet: '消音', burst: '连发', lob: '轻抛', reload: '换弹', use: '拆', night: '夜间', view: '视角', pause: '暂停',
  paused: '暂停', resume: '继续', other: '换兵种、武器和重生点', restart: '重新开局', hall: '返回列表',
  turning: '转动快慢', slower: '慢一点', faster: '快一点', auto: '对准敌人自动开火', on: '开', off: '关',
  again: '再来一局', broken: '画不出来', brokenWhy: '这个浏览器没有开启 WebGL。请在浏览器设置里打开硬件加速，或者换一个浏览器。', stuck: '此页面没有响应',
  won: '你们赢了', lost: '你们输了', story: (a, b, m, s) => `剩余流量 ${a} 比 ${b}，打了 ${m} 分 ${s} 秒`,
  ours: '我方', theirs: '对手', kills: '击倒', deaths: '倒下', taken: '占点', assists: '助攻', score: '分数',
  ranking: '战绩', back: '返回', bounce: { steel: '打不穿装甲，用火箭筒、机炮或炸药', air: '打不动飞行器，用机枪或火箭' },
  gains: { head: '爆头', assist: '助攻', spot: '侦察助攻', up: '救起队友', take: '占领据点', car: '摧毁载具', station: '展开基站', haul: '运送物资', supply: '补给队友' },
  weTook: (at) => `我们占了 ${at}`, theyTook: (at) => `对面占了 ${at}`, gone: (at) => `${at} 丢了`,
  go: '去抢点', goHow: '站在圈里，旗子升满就是你们的', goEyes: '左手走，右手拖动瞄准', goAbove: '左手走，右手拖动开枪', ranks: '按住上面的比分看排名',
  tooLong: '你在对面的起点待太久了', fell: '你摔倒了', buried: '你被塌下来的楼压倒了', broke: (car) => `你摧毁了${car}`, chute: '降落伞已打开', chuteOff: (k) => `按 ${k} 收起，直接落下`, own: '你被自己的武器炸倒了', by: (who, gun, far) => `${who}用${gun}打倒了你，相距 ${far} 格`, head: '爆头',
  leave: '这里是对面的起点，快离开', pin: '按住 [E] 拆掉图钉', mend: '按住 [E] 修理', hold: (what) => `按住“${what}”`, getIn: (car) => `上${car}`,
  holding: '守着', lowering: '正在拔掉对面的旗', taking: '正在占领', theyHold: '对面守着', theyTake: '对面正在占领', even: '人数一样，僵住了', post: (at, word, a, b) => `${at} 点  ${word}  ${a} 对 ${b}`,
  isQuiet: '（消音）', isBurst: '（三连发）', loading: '换弹', nightOn: '夜间模式开着，按 [N] 关', nightOff: '按 [N] 开夜间模式', hasTool: '有解压工具',
  gears: {
    armor: ['护甲', '身体少受三成伤害'], helmet: ['护甲加头盔', '头和身体都少受三成，走得慢一点'],
    night: ['夜间模式', '白屏减半，打开后能看穿烟雾'], tool: ['解压工具', '看得见敌人的图钉，踩不响，还能拆掉'],
  },
  jobs: {
    assault: ['突击兵', '步枪专长，上场带一个投掷物，跑完马上能开枪。专属物品是肾上腺素，10 秒内走得快 15%，带 2 支'], medic: ['医疗兵', '冲锋枪专长，身边 5 格的队友持续回血。专属物品是心脏复苏机，按住 2 秒救起倒下的队友，能用 3 次，每次隔 10 秒'], support: ['支援兵', '机枪专长。专属物品是弹药箱，放在地上，5 格内的队友自动补弹药和物品'],
    engineer: ['工程兵', '霰弹枪专长，有火箭筒，按住 [E] 能修载具和掩体。专属物品是掩体，3 秒搭好，带 2 面'], sniper: ['狙击兵', '狙击枪专长，枪声传得近，不会暴露在小地图上。专属物品是侦察镜，按住看半秒，敌人就会在全队的小地图上显示 10 秒'],
  },
  items: { boost: ['肾上腺素', '10 秒内走得快 15%', '加速'], shock: ['心脏复苏机', '按住 2 秒救起队友', '急救'], box: ['弹药箱', '放在地上给队友补给', '箱子'], cover: ['掩体', '按住 3 秒搭好', '掩体'], glass: ['侦察镜', '按住看，标出敌人', '侦察'] },
  waits: (n, far) => `还能等 ${n} 秒救援，${far === null ? '附近没有能救人的医疗兵' : `最近的医疗兵在 ${far} 格外`}`, upBy: (who) => `${who}把你救起来了`, helped: (who) => `你救起了${who}`, canHelp: (who) => `按住 [F] 救起${who}`, helping: (who) => `正在救${who}，松开就中断`, savedBy: (who) => `${who}正在救你`,
  drag: (who) => `按住 [E] 拖走${who}`, tow: '拖走', towing: '拖着队友，松开就放下', towedBy: (who, n) => `${who}正在把你拖走，还能等 ${n} 秒救援`, packOf: (job, gun) => `捡起装备包，换成${job}、${gun}`, grab: '捡包', picked: (job, gun) => `换成了${job}，${gun}`,
  noRoom: '这里搭不了掩体', found: '对面的狙击兵发现你了', boosted: '加速中', boxLeft: (n) => `弹药箱还剩 ${n} 点物资`, building: '正在施工',
  chores: { deploy: ['按住 [E] 展开成通信基站', '展开'], load: ['按住 [E] 装货', '装货'], unload: ['按住 [E] 卸到基站', '卸货'] },
  baseHow: '开到自己据点的旗子旁边，12 格内能展开', baseWho: '停好了，等工程兵来展开', truckFill: '开回起点装货', truckGo: (n) => `车上有 ${n} 点物资，开到通信基站旁边卸货`, truckNone: '还没有通信基站，先展开基地车', truckWho: '只有支援兵能开卡车和装卸', store: (n, most) => `通信基站还有 ${n} / ${most} 点物资`,
  up1: ['我们的通信基站建好了', '对面的通信基站建好了', '旁边能补弹药和物品，小地图也能看到敌人了'], down1: { base: ['我们的基地车被毁了', '对面的基地车被毁了'], station: ['我们的通信基站被毁了', '对面的通信基站被毁了'] }, noStation: '这一局不会再有了', blind: '小地图看不到敌人了，只剩狙击兵侦察到的', loaded: '装满了', unloaded: (n) => `送到 ${n} 点物资`,
  vehicles: '战斗载具', withCars: '有', noCars: '没有', garage: '可以开的载具（× 后面是能坐几个人）', cars: { bike: '快捷摩托', jeep: '书签吉普', apc: '安装包装甲车', tank: '滚动条坦克', heli: '加载圈直升机', plane: '纸飞机', base: '路由基地车', truck: '数据包卡车', station: '通信基站' }, seats: (n) => `最多坐 ${n} 人`,
  carHow: { wheels: '{up} {down} 前进后退，{left} {right} 转向，{use} 下车，数字键换座位', heli: '{jump} 上升，{duck} 下降，{up} {down} 前后，{left} {right} 转向，{use} 跳伞', plane: '{up} 加速，鼠标定方向，{zoom} 投弹，{use} 跳伞' },
  carPad: { wheels: '{lstick} 前进、后退和转向，{north} 下车，{l1} {r1} 换座位', heli: '{south} 上升，{east} 下降，{lstick} 往四面飞，{rstick} 转向，{north} 跳伞', plane: '{lstick} 往前推加速，{rstick} 定方向，{l2} 投弹，{north} 跳伞' },
  wheel: '驾驶', seat: '乘客', in: '上车', out: '离开', fix: '修', up: '升', down: '降', drop: '投弹', small: '机枪',
  speed: (n) => `时速 ${n}`, flight: (n, high) => `时速 ${n}  高度 ${high}`,
  arms: { rocket: '上传火箭筒', topGun: '连点机枪', autoGun: '刷新机炮', cannon: '滚动炮', missile: '推送火箭', planeGun: '机头机枪', bomb: '附件炸弹', ram: '车', wreck: '载具爆炸', fall: '摔落', rubble: '楼塌' },
  guns: { ticker: ['跑马灯机枪', '轻，端着走得快，70 发'], bigFile: ['大文件机枪', '打得慢，每发很疼，打得远'], liveGun: ['直播机枪', '射速最快，150 发，远了打不准'], splitGun: ['分屏双管', '两发打完就要换弹，贴脸最疼'], slugGun: ['置顶独头弹', '一次只打一颗，远一点也打得准'] },
  about: {
    popGun: '弹匣大，可以切换三连发', pistol: '准，可以装消音器', patcher: '很稳，可以装消音器', magnifier: '能放大瞄准', searchBox: '能放大瞄准，最准',
    errorNade: '扔出去 1.6 秒后爆炸，能炸开墙', whitePage: '看到的敌人眼前一片白', mosaic: '挡住视线 16 秒', pinMine: '丢在地上，敌人或敌人的车压上就炸，能同时放几个',
  },
  heads: ['网站导航', '今日要闻', '热门链接', '下载排行', '论坛精华'], send: '提交', enter: '进入网站', ok: '确定',
};

const en: Words = {
  level_: 'Difficulty', alike: 'Only the looks differ', start: 'Start', anew: 'Restart', quit_: 'Other match', title: NAME.other,
  lead: 'Hold more points and drain the other team’s traffic.',
  intro: 'One big map, five points. Stand on a point to take it. The team that holds more drains the other team’s traffic, and every comeback costs traffic too. First to hit 0 loses. A medic can get you back up within 30 seconds, and that costs nothing. Teammates can drag you to safety first. Whoever goes down leaves a pack for 30 seconds. Anybody can take it, and it replaces all that they carry. Houses can be entered and blown up~, and every vehicle can be driven~. Each team has one base truck. Drive it to a point you hold, and an engineer turns it into a relay station where everybody gets ammo. Supports bring supplies there by truck. Only with a station does the map show enemies; without one, just those that snipers mark. <b class="us">Blue ▼ are teammates</b>, <b class="them">red ◆ are enemies</b>, and a yellow rim marks your squad.',
  looks: { eyes: 'First person 3D', above: 'From above' }, turnTo: { eyes: 'Switch to first person', above: 'Switch to view from above' },
  people: 'Players', computer: 'Bots', round: 'Match',
  easy: 'Easy', normal: 'Normal', hard: 'Hard', short: 'Short', middle: 'Medium', long: 'Long', versus: (n) => `${n} vs ${n}`,
  hands: [['=Left thumb', 'drag to walk, push all the way to run; in a vehicle it steers'], ['=Right thumb', 'first person: drag to aim, and it fires by itself on target; from above: drag to shoot'], ['=Throwing', 'from above, pull further to throw further, let go to throw'], ['=Yellow button', 'get in or out, take a pack; hold to drag a fallen teammate, unpin or repair'], ['=White ring', 'what your class has; hold for cover and spyglass'], ['=Weapon icons', 'weapons, or seats in a vehicle'], ['=Score at the top', 'hold for scores'], ['=Sideways', 'Turn the phone sideways to see more']],
  keys: [['move', 'walk, drive'], ['run', 'run (no shooting)'], ['fire=Mouse', 'aim, shoot~, steer a plane~'], ['zoom', 'scope, silencer, burst, short throw~, second gun of a vehicle~'], ['use', 'get in or out, take a pack; hold to drag a fallen teammate, unpin or repair'], ['jump duck', 'jump and crouch~, up and down in a helicopter~'], ['slot1 slot2 slot3 slot4 slot5', 'weapons, or seats in a vehicle'], ['item', 'what your class has: tap for boost, revive kit and ammo box, hold for cover and spyglass'], ['reload', 'reload'], ['night', 'dark mode'], ['flip', 'change view'], ['score', 'scores'], ['leave', 'change class and weapons'], ['mute', 'mute'], ['pause=Esc', 'pause']],
  pad: [['={lstick}', 'walk, drive~, fly a helicopter~'], ['={rstick}', 'aim~, steer a plane~'], ['run', 'press once to run until you let go of the stick'], ['fire', 'shoot'], ['zoom', 'scope, silencer, burst, short throw~, second gun of a vehicle~'], ['reload', 'reload'], ['use', 'get in or out, take a pack; hold to drag a fallen teammate, unpin or repair'], ['prev next', 'weapons, or seats in a vehicle'], ['jump', 'jump~, helicopter up~'], ['duck', 'crouch~, helicopter down~'], ['item', 'what your class has; hold for cover and spyglass'], ['score', 'hold for scores'], ['night', 'dark mode'], ['flip', 'change view'], ['mute', 'mute'], ['pause', 'pause, also to change class and weapons']],
  hero: (name) => `You are: ${name} (looks only, all play the same)`, you: 'You',
  pistols: 'Pistol', deploy: 'Deploy', deploys: { spawn: 'Spawn', job: 'Class', main: 'Main gun', gear: 'Gear' }, kinds: ['Rifles', 'SMGs', 'LMGs', 'Shotguns', 'Snipers'], best: '★ Best with this class: +15% damage, 25% faster reload', throws: 'Throwables', tools: 'Armor and tools', prevPage: 'Previous page', nextPage: 'Next page', free: 'Nobody', safe: 'Safe',
  home: 'Base', key: (n) => `Press ${n}`, colon: ': ',
  ready: 'Pick your class and weapons', wait: (secs) => `Ready in ${secs} s`, from: (place) => `Go in at ${place ?? 'base'}`,
  life: 'Health', armor: 'Armor', helmet: ' +H',
  aim: 'AIM\nSHOOT', fire: 'FIRE', jump: 'Jump', duck: 'Crouch', zoom: 'Scope', quiet: 'Quiet', burst: 'Burst', lob: 'Lob', reload: 'Reload', use: 'Unpin', night: 'Dark', view: 'View', pause: 'Pause',
  paused: 'Paused', resume: 'Continue', other: 'Change class, weapons or spawn', restart: 'New match', hall: 'Back to list',
  turning: 'Turning speed', slower: 'Slower', faster: 'Faster', auto: 'Auto-fire on target', on: 'On', off: 'Off',
  again: 'Play again', broken: 'Cannot draw', brokenWhy: 'WebGL is off in this browser. Turn on hardware acceleration in its settings, or try another browser.', stuck: 'This page isn’t responding',
  won: 'You won', lost: 'You lost', story: (a, b, m, s) => `Traffic left: ${a} to ${b}. Time: ${m} min ${s} s`,
  ours: 'Us', theirs: 'Them', kills: 'Kills', deaths: 'Deaths', taken: 'Flags', assists: 'Assists', score: 'Score',
  ranking: 'Ranking', back: 'Back', bounce: { steel: 'Bullets bounce off armor: use rockets, cannons or explosives', air: 'Only machine guns and rockets hurt aircraft' },
  gains: { head: 'Headshot', assist: 'Assist', spot: 'Spotting assist', up: 'Teammate revived', take: 'Point taken', car: 'Vehicle destroyed', station: 'Station set up', haul: 'Supplies delivered', supply: 'Teammate resupplied' },
  weTook: (at) => `We took ${at}`, theyTook: (at) => `They took ${at}`, gone: (at) => `We lost ${at}`,
  go: 'Take the points', goHow: 'Stand in the circle until the flag is all the way up', goEyes: 'Left thumb walks, right thumb aims', goAbove: 'Left thumb walks, right thumb shoots', ranks: 'Hold the score at the top to see the ranking',
  tooLong: 'You stayed in their base too long', fell: 'You fell', buried: 'A falling house got you', broke: (car) => `Destroyed: ${car}`, chute: 'Parachute open', chuteOff: (k) => `${k} lets go of it`, own: 'Your own weapon got you', by: (who, gun, far) => `${who} got you with: ${gun}. Distance: ${far}`, head: 'Headshot',
  leave: 'This is their base. Get out!', pin: 'Hold [E] to unpin the post', mend: 'Hold [E] to repair', hold: (what) => `Hold “${what}”`, getIn: (car) => `Get in: ${car}`,
  holding: 'Holding', lowering: 'Pulling their flag down', taking: 'Taking it', theyHold: 'They hold it', theyTake: 'They are taking it', even: 'Even numbers, stuck', post: (at, word, a, b) => `${at}  ${word}  ${a} vs ${b}`,
  isQuiet: ' (silenced)', isBurst: ' (burst)', loading: 'Reloading', nightOn: 'Dark mode on, [N] turns it off', nightOff: '[N] turns on dark mode', hasTool: 'You have the unzip tool',
  gears: {
    armor: ['Armor', '30% less damage to the body'], helmet: ['Armor and helmet', '30% less damage to head and body, a bit slower'],
    night: ['Dark mode', 'White pages last half as long, and you can see through smoke'], tool: ['Unzip tool', 'Shows enemy pinned posts, they don’t go off under you, and you can unpin them'],
  },
  jobs: {
    assault: ['Assault', 'Best with rifles, comes in with one throwable and can shoot right after running. Has 2 adrenaline shots: 15% faster for 10 seconds'], medic: ['Medic', 'Best with submachine guns, heals teammates within 5 cells. Has a revive kit: hold for 2 seconds to get a fallen teammate up, 3 uses, 10 seconds apart'], support: ['Support', 'Best with machine guns. Has an ammo box: teammates within 5 cells of it get ammo and gear'],
    engineer: ['Engineer', 'Best with shotguns, has a rocket launcher, holds [E] to repair vehicles and cover. Builds cover in 3 seconds, carries 2'], sniper: ['Sniper', 'Best with sniper rifles, heard less far and never on the map when shooting. Has a spyglass: hold it on an enemy for half a second and the whole team sees them on the map for 10 seconds'],
  },
  items: { boost: ['Adrenaline', '15% faster for 10 seconds', 'Boost'], shock: ['Revive kit', 'Hold for 2 seconds to revive', 'Revive'], box: ['Ammo box', 'Put it down to supply teammates', 'Box'], cover: ['Cover', 'Hold for 3 seconds to build', 'Cover'], glass: ['Spyglass', 'Hold to look and mark enemies', 'Spy'] },
  waits: (n, far) => `Help can still come for ${n} s. ${far === null ? 'No medic near who can help' : `Nearest medic: ${far} cells away`}`, upBy: (who) => `${who} got you back up`, helped: (who) => `You got ${who} back up`, canHelp: (who) => `Hold [F] to revive ${who}`, helping: (who) => `Reviving ${who}. Let go to stop`, savedBy: (who) => `${who} is getting you up`,
  drag: (who) => `Hold [E] to drag ${who}`, tow: 'Drag', towing: 'Dragging. Let go to stop', towedBy: (who, n) => `${who} is dragging you. Help can still come for ${n} s`, packOf: (job, gun) => `Take this pack: ${job}, ${gun}`, grab: 'Take', picked: (job, gun) => `Now: ${job}, ${gun}`,
  noRoom: 'No room for cover here', found: 'An enemy sniper has marked you', boosted: 'Boosted', boxLeft: (n) => `Ammo box: ${n} supplies left`, building: 'UNDER CONSTRUCTION',
  chores: { deploy: ['Hold [E] to set up the relay station', 'Set up'], load: ['Hold [E] to load', 'Load'], unload: ['Hold [E] to unload', 'Unload'] },
  baseHow: 'Drive within 12 cells of the flag of a point you hold', baseWho: 'Good spot. An engineer has to set it up', truckFill: 'Drive back to base to load', truckGo: (n) => `${n} supplies on board. Drive to the relay station`, truckNone: 'No relay station yet. Set up the base truck first', truckWho: 'Only a support can drive it and load it', store: (n, most) => `Relay station: ${n} / ${most} supplies`,
  up1: ['Our relay station is up', 'Their relay station is up', 'Get ammo and gear next to it. The map now shows enemies'], down1: { base: ['Our base truck is gone', 'Their base truck is gone'], station: ['Our relay station is gone', 'Their relay station is gone'] }, noStation: 'There is no other in this match', blind: 'The map only shows enemies that snipers mark now', loaded: 'Loaded', unloaded: (n) => `Delivered ${n} supplies`,
  vehicles: 'Combat vehicles', withCars: 'On', noCars: 'Off', garage: 'Vehicles (× is how many fit in)', cars: { bike: 'Shortcut Bike', jeep: 'Bookmark Jeep', apc: 'Installer Carrier', tank: 'Scrollbar Tank', heli: 'Spinner Helicopter', plane: 'Paper Plane', base: 'Router Base Truck', truck: 'Packet Truck', station: 'Relay Station' }, seats: (n) => `Seats ${n}`,
  carHow: { wheels: '{up} {down} to drive, {left} {right} to steer, {use} to get out, number keys for seats', heli: '{jump} up, {duck} down, {move} to fly, {use} to jump out', plane: '{up} for speed, steer with the mouse, {zoom} drops bombs, {use} to jump out' },
  carPad: { wheels: '{lstick} to drive and steer, {north} to get out, {l1} {r1} for seats', heli: '{south} up, {east} down, {lstick} to fly, {rstick} to turn, {north} to jump out', plane: 'push {lstick} up for speed, steer with {rstick}, {l2} drops bombs, {north} to jump out' },
  wheel: 'Drive', seat: 'Seat', in: 'Get in', out: 'Get out', fix: 'Repair', up: 'Up', down: 'Down', drop: 'Bomb', small: 'MG',
  speed: (n) => `Speed ${n}`, flight: (n, high) => `Speed ${n}  Height ${high}`,
  arms: { rocket: 'Upload Launcher', topGun: 'Rapid Clicker', autoGun: 'Refresh Cannon', cannon: 'Scroll Cannon', missile: 'Push Rockets', planeGun: 'Nose Gun', bomb: 'Attachment Bomb', ram: 'Run over', wreck: 'Exploding vehicle', fall: 'Fall', rubble: 'Falling house' },
  guns: { ticker: ['Ticker machine gun', 'Light, keeps you quick, 70 rounds'], bigFile: ['Large file machine gun', 'Slow and heavy, reaches far'], liveGun: ['Livestream machine gun', 'Fastest of all, 150 rounds, wild from afar'], splitGun: ['Split-screen double barrel', 'Two shots, deadly up close'], slugGun: ['Pinned post slug gun', 'One solid slug, good at range'] },
  about: {
    popGun: 'Big magazine, can fire bursts', pistol: 'Accurate, takes a silencer', patcher: 'Very steady, takes a silencer', magnifier: 'Has a scope', searchBox: 'Has a scope, the most accurate',
    errorNade: 'Goes off 1.6 seconds after the throw and breaks walls', whitePage: 'Enemies who see it go blind for a moment', mosaic: 'Blocks the view for 16 seconds', pinMine: 'Lies on the ground until an enemy or their vehicle touches it',
  },
  heads: ['Site map', 'Top stories', 'Hot links', 'Top downloads', 'Best of forum'], send: 'Submit', enter: 'Enter site', ok: 'OK',
};

const fr: Words = {
  level_: 'Difficulté', alike: 'Seule l’apparence change', start: 'Lancer', anew: 'Recommencer', quit_: 'Autre partie', title: NAME.other,
  lead: 'Tenez plus de points et videz le trafic adverse.',
  intro: 'Une grande carte, cinq points. Restez sur un point pour le prendre. L’équipe qui en tient le plus vide le trafic de l’autre, et chaque retour en jeu coûte aussi du trafic. Le premier à 0 perd. Un médecin peut vous relever dans les 30 secondes, sans coût. Vos alliés peuvent d’abord vous traîner à l’abri. Chaque joueur à terre laisse un sac pendant 30 secondes : quiconque le prend change tout son équipement. On peut entrer dans les maisons et les détruire~, et piloter tous les véhicules~. Chaque équipe a un camion-base. Conduisez-le près d’un de vos points : un ingénieur en fait une station relais où tout le monde se ravitaille. Les soutiens y apportent des provisions en camion. La carte ne montre les ennemis qu’avec une station ; sinon, seulement ceux que les snipers repèrent. <b class="us">▼ bleu : coéquipiers</b>, <b class="them">◆ rouge : ennemis</b>, bord jaune : votre escouade.',
  looks: { eyes: 'Vue subjective 3D', above: 'Vue de haut' }, turnTo: { eyes: 'Passer en vue subjective', above: 'Passer en vue de haut' },
  people: 'Joueurs', computer: 'Bots', round: 'Partie',
  easy: 'Facile', normal: 'Normal', hard: 'Difficile', short: 'Courte', middle: 'Moyenne', long: 'Longue', versus: (n) => `${n} vs ${n}`,
  hands: [['=Pouce gauche', 'glissez pour marcher, à fond pour courir ; en véhicule, il dirige'], ['=Pouce droit', 'vue subjective : glissez pour viser, le tir part tout seul sur la cible ; vue de haut : glissez pour tirer'], ['=Lancer', 'en vue de haut, tirez plus loin pour lancer plus loin, puis relâchez'], ['=Bouton jaune', 'monter, descendre ou prendre un sac ; maintenir pour traîner un allié à terre, retirer un post ou réparer'], ['=Cercle blanc', 'objet de la classe ; maintenir pour l’abri et la longue-vue'], ['=Icônes d’armes', 'armes, ou places du véhicule'], ['=Score en haut', 'maintenir pour les scores'], ['=À l’horizontale', 'Tournez le téléphone pour voir plus large']],
  keys: [['move', 'marcher, conduire'], ['run', 'courir (sans tirer)'], ['fire=Souris', 'viser, tirer~, diriger l’avion~'], ['zoom', 'lunette, silencieux, rafale, lancer court~, deuxième arme du véhicule~'], ['use', 'monter, descendre ou prendre un sac ; maintenir pour traîner un allié à terre, retirer un post ou réparer'], ['jump duck', 'sauter et s’accroupir~, monter et descendre en hélicoptère~'], ['slot1 slot2 slot3 slot4 slot5', 'armes, ou places du véhicule'], ['item', 'objet de la classe : un appui pour l’adrénaline, le défibrillateur et la caisse, maintenir pour l’abri et la longue-vue'], ['reload', 'recharger'], ['night', 'mode sombre'], ['flip', 'changer de vue'], ['score', 'scores'], ['leave', 'changer de classe et d’armes'], ['mute', 'couper le son'], ['pause=Échap', 'pause']],
  pad: [['={lstick}', 'marcher, conduire~, piloter l’hélicoptère~'], ['={rstick}', 'viser~, diriger l’avion~'], ['run', 'appuyer une fois pour courir, jusqu’à relâcher le stick'], ['fire', 'tirer'], ['zoom', 'lunette, silencieux, rafale, lancer court~, deuxième arme du véhicule~'], ['reload', 'recharger'], ['use', 'monter, descendre ou prendre un sac ; maintenir pour traîner un allié à terre, retirer un post ou réparer'], ['prev next', 'armes, ou places du véhicule'], ['jump', 'sauter~, monter en hélicoptère~'], ['duck', 's’accroupir~, descendre en hélicoptère~'], ['item', 'objet de la classe ; maintenir pour l’abri et la longue-vue'], ['score', 'maintenir pour les scores'], ['night', 'mode sombre'], ['flip', 'changer de vue'], ['mute', 'couper le son'], ['pause', 'pause, et changer de classe et d’armes']],
  hero: (name) => `Votre animal : ${name} (seule l’apparence change)`, you: 'Vous',
  pistols: 'Pistolet', deploy: 'Entrée', deploys: { spawn: 'Départ', job: 'Classe', main: 'Arme', gear: 'Matériel' }, kinds: ['Fusils', 'PM', 'Lourdes', 'À pompe', 'Snipers'], best: '★ Spécialité de la classe : +15 % de dégâts, recharge 25 % plus courte', throws: 'À lancer', tools: 'Protection et outils', prevPage: 'Page précédente', nextPage: 'Page suivante', free: 'Libre', safe: 'Sûr',
  home: 'Base', key: (n) => `Touche ${n}`, colon: ' : ',
  ready: 'Choisissez classe et armes', wait: (secs) => `Prêt dans ${secs} s`, from: (place) => (place ? `Entrer en ${place}` : 'Entrer à la base'),
  life: 'Vie', armor: 'Gilet', helmet: ' +C',
  aim: 'VISER\nTIRER', fire: 'FEU', jump: 'Saut', duck: 'Accroupi', zoom: 'Lunette', quiet: 'Discret', burst: 'Rafale', lob: 'Court', reload: 'Charger', use: 'Retirer', night: 'Sombre', view: 'Vue', pause: 'Pause',
  paused: 'Pause', resume: 'Continuer', other: 'Changer de classe, d’armes ou d’entrée', restart: 'Nouvelle partie', hall: 'Retour à la liste',
  turning: 'Vitesse de rotation', slower: 'Moins vite', faster: 'Plus vite', auto: 'Tir auto sur la cible', on: 'Oui', off: 'Non',
  again: 'Rejouer', broken: 'Affichage impossible', brokenWhy: 'WebGL est désactivé dans ce navigateur. Activez l’accélération matérielle dans les réglages, ou essayez un autre navigateur.', stuck: 'Cette page ne répond pas',
  won: 'Victoire', lost: 'Défaite', story: (a, b, m, s) => `Trafic restant : ${a} contre ${b}. Durée : ${m} min ${s} s`,
  ours: 'Nous', theirs: 'Eux', kills: 'Éliminés', deaths: 'Chutes', taken: 'Drapeaux', assists: 'Aides', score: 'Score',
  ranking: 'Classement', back: 'Retour', bounce: { steel: 'Les balles ricochent : roquettes, canons ou explosifs', air: 'Seules mitrailleuses et roquettes touchent les appareils' },
  gains: { head: 'Tir à la tête', assist: 'Aide', spot: 'Repérage', up: 'Allié relevé', take: 'Point pris', car: 'Véhicule détruit', station: 'Relais déployé', haul: 'Livraison', supply: 'Allié ravitaillé' },
  weTook: (at) => `Nous avons pris ${at}`, theyTook: (at) => `Ils ont pris ${at}`, gone: (at) => `${at} est perdu`,
  go: 'Prenez les points', goHow: 'Restez dans le cercle jusqu’à ce que le drapeau soit levé', goEyes: 'Pouce gauche : marcher, droit : viser', goAbove: 'Pouce gauche : marcher, droit : tirer', ranks: 'Maintenez le score en haut pour voir le classement',
  tooLong: 'Trop longtemps dans la base ennemie', fell: 'Vous êtes tombé de haut', buried: 'Une maison vous est tombée dessus', broke: (car) => `Détruit : ${car}`, chute: 'Parachute ouvert', chuteOff: (k) => `${k} pour le lâcher`, own: 'Votre propre arme vous a eu', by: (who, gun, far) => `Éliminé par : ${who}. Arme : ${gun}. Distance : ${far}`, head: 'Tête',
  leave: 'C’est la base ennemie. Sortez !', pin: 'Maintenez [E] pour retirer le post', mend: 'Maintenez [E] pour réparer', hold: (what) => `Maintenez « ${what} »`, getIn: (car) => `Monter : ${car}`,
  holding: 'Point tenu', lowering: 'Leur drapeau descend', taking: 'Prise en cours', theyHold: 'Tenu par l’ennemi', theyTake: 'L’ennemi le prend', even: 'Égalité, rien ne bouge', post: (at, word, a, b) => `${at}  ${word}  ${a} vs ${b}`,
  isQuiet: ' (silencieux)', isBurst: ' (rafale)', loading: 'Recharge', nightOn: 'Mode sombre actif, [N] pour couper', nightOff: '[N] : mode sombre', hasTool: 'Outil de décompression',
  gears: {
    armor: ['Gilet', '30 % de dégâts en moins au corps'], helmet: ['Gilet et casque', '30 % de dégâts en moins à la tête et au corps, un peu plus lent'],
    night: ['Mode sombre', 'Pages blanches deux fois plus courtes, et on voit à travers la fumée'], tool: ['Outil de décompression', 'Montre les posts épinglés ennemis, qui n’explosent pas sous vos pas, et permet de les retirer'],
  },
  jobs: {
    assault: ['Assaut', 'Spécialité : fusils. Entre avec un objet à lancer, tire juste après une course. 2 doses d’adrénaline : 15 % plus rapide pendant 10 secondes'], medic: ['Médecin', 'Spécialité : mitraillettes. Soigne les coéquipiers à moins de 5 cases. Défibrillateur : maintenir 2 secondes pour relever un coéquipier, 3 fois, toutes les 10 secondes'], support: ['Soutien', 'Spécialité : mitrailleuses. Caisse de munitions : ravitaille les coéquipiers à moins de 5 cases'],
    engineer: ['Ingénieur', 'Spécialité : fusils à pompe. Lance-roquettes, maintenir [E] répare les véhicules et les abris. Construit un abri en 3 secondes, en porte 2'], sniper: ['Sniper', 'Spécialité : fusils à lunette. Tirs entendus de moins loin, invisibles sur la carte. Longue-vue : visez un ennemi une demi-seconde et toute l’équipe le voit 10 secondes sur la carte'],
  },
  items: { boost: ['Adrénaline', '15 % plus rapide pendant 10 secondes', 'Dose'], shock: ['Défibrillateur', 'Maintenir 2 secondes pour relever', 'Relever'], box: ['Caisse de munitions', 'À poser pour ravitailler l’équipe', 'Caisse'], cover: ['Abri', 'Maintenir 3 secondes pour construire', 'Abri'], glass: ['Longue-vue', 'Maintenir pour repérer les ennemis', 'Repérer'] },
  waits: (n, far) => `Secours possible encore ${n} s. ${far === null ? 'Aucun médecin disponible' : `Médecin le plus proche : ${far} cases`}`, upBy: (who) => `Relevé par : ${who}`, helped: (who) => `Vous avez relevé : ${who}`, canHelp: (who) => `Maintenez [F] : relever ${who}`, helping: (who) => `Secours en cours : ${who}. Relâchez pour arrêter`, savedBy: (who) => `${who} est en train de vous relever`,
  drag: (who) => `Maintenez [E] pour traîner ${who}`, tow: 'Traîner', towing: 'Vous traînez un allié. Relâchez pour arrêter', towedBy: (who, n) => `${who} vous traîne. Secours possible encore ${n} s`, packOf: (job, gun) => `Prendre ce sac : ${job}, ${gun}`, grab: 'Prendre', picked: (job, gun) => `Équipement : ${job}, ${gun}`,
  noRoom: 'Pas la place pour un abri ici', found: 'Un sniper ennemi vous a repéré', boosted: 'Accéléré', boxLeft: (n) => `Caisse : encore ${n} unités`, building: 'EN TRAVAUX',
  chores: { deploy: ['Maintenir [E] pour déployer la station relais', 'Déployer'], load: ['Maintenir [E] pour remplir le camion', 'Remplir'], unload: ['Maintenir [E] pour décharger', 'Vider'] },
  baseHow: 'Roulez à moins de 12 cases du drapeau d’un de vos points', baseWho: 'Bon endroit. Un ingénieur doit déployer la station', truckFill: 'Retournez à la base pour charger', truckGo: (n) => `${n} unités à bord. Roulez vers la station relais`, truckNone: 'Pas encore de station relais. Déployez d’abord le camion-base', truckWho: 'Seul un soutien peut le conduire et le charger', store: (n, most) => `Station relais : ${n} / ${most} unités`,
  up1: ['Notre station relais est prête', 'La station relais ennemie est prête', 'Munitions et matériel à côté. La carte montre maintenant les ennemis'], down1: { base: ['Notre camion-base est détruit', 'Le camion-base ennemi est détruit'], station: ['Notre station relais est détruite', 'La station relais ennemie est détruite'] }, noStation: 'Il n’y en aura pas d’autre dans cette partie', blind: 'La carte ne montre plus que les ennemis repérés par les snipers', loaded: 'Chargé', unloaded: (n) => `${n} unités livrées`,
  vehicles: 'Véhicules de combat', withCars: 'Avec', noCars: 'Sans', garage: 'Véhicules (× : nombre de places)', cars: { bike: 'Moto Raccourci', jeep: 'Jeep Favori', apc: 'Blindé Installateur', tank: 'Char Défilement', heli: 'Hélico Chargement', plane: 'Avion en papier', base: 'Camion-base Routeur', truck: 'Camion à paquets', station: 'Station relais' }, seats: (n) => `${n} places`,
  carHow: { wheels: '{up} {down} pour avancer et reculer, {left} {right} pour tourner, {use} pour descendre, chiffres pour les places', heli: '{jump} monte, {duck} descend, {move} pour voler, {use} pour sauter', plane: '{up} pour accélérer, souris pour diriger, {zoom} pour les bombes, {use} pour sauter' },
  carPad: { wheels: '{lstick} pour conduire et tourner, {north} pour descendre, {l1} {r1} pour les places', heli: '{south} monte, {east} descend, {lstick} pour voler, {rstick} pour tourner, {north} pour sauter', plane: '{lstick} vers l’avant pour accélérer, {rstick} pour diriger, {l2} pour les bombes, {north} pour sauter' },
  wheel: 'Pilote', seat: 'Place', in: 'Monter', out: 'Sortir', fix: 'Réparer', up: 'Haut', down: 'Bas', drop: 'Bombe', small: 'Mitr.',
  speed: (n) => `Vitesse ${n}`, flight: (n, high) => `Vitesse ${n}  Altitude ${high}`,
  arms: { rocket: 'Lance-envois', topGun: 'Clic-mitrailleuse', autoGun: 'Canon Actualiser', cannon: 'Canon Défilement', missile: 'Roquettes Push', planeGun: 'Mitrailleuse de nez', bomb: 'Bombe jointe', ram: 'Percuté', wreck: 'Véhicule explosé', fall: 'Chute', rubble: 'Maison effondrée' },
  guns: { ticker: ['Mitrailleuse défilante', 'Légère et mobile, 70 balles'], bigFile: ['Mitrailleuse gros fichier', 'Lente et lourde, porte loin'], liveGun: ['Mitrailleuse en direct', 'La plus rapide, 150 balles, imprécise de loin'], splitGun: ['Double canon écran partagé', 'Deux coups, mortels de près'], slugGun: ['Fusil à balle épinglée', 'Une seule balle, précise de loin'] },
  about: {
    popGun: 'Grand chargeur, tir en rafale possible', pistol: 'Précis, silencieux possible', patcher: 'Très stable, silencieux possible', magnifier: 'Avec lunette', searchBox: 'Avec lunette, le plus précis',
    errorNade: 'Explose 1,6 seconde après le lancer et perce les murs', whitePage: 'Aveugle un instant les ennemis qui la voient', mosaic: 'Bloque la vue pendant 16 secondes', pinMine: 'Reste au sol et explose sous un ennemi ou son véhicule',
  },
  heads: ['Plan du site', 'À la une', 'Liens du jour', 'Top des fichiers', 'Le forum'], send: 'Envoyer', enter: 'Entrer', ok: 'OK',
};

const de: Words = {
  level_: 'Stufe', alike: 'Nur das Aussehen ist anders', start: 'Starten', anew: 'Neustart', quit_: 'Anderes Spiel', title: NAME.other,
  lead: 'Halte mehr Punkte und lass den Gegnern den Traffic ausgehen.',
  intro: 'Eine große Karte, fünf Punkte. Stell dich auf einen Punkt, um ihn zu erobern. Wer mehr Punkte hält, lässt den Traffic der Gegner sinken, und auch jede Rückkehr kostet Traffic. Wer zuerst bei 0 ist, verliert. Ein Sanitäter kann dir 30 Sekunden lang wieder aufhelfen, das kostet nichts. Vorher können dich andere in Sicherheit ziehen. Wer zu Boden geht, lässt 30 Sekunden lang einen Rucksack liegen. Jeder kann ihn nehmen und tauscht damit die ganze Ausrüstung. Häuser kann man betreten und sprengen~, alle Fahrzeuge kann man fahren~. Jedes Team hat einen Basiswagen. Fahrt ihn zu einem eigenen Punkt, dann macht ein Techniker daraus eine Relaisstation, an der alle Munition bekommen. Versorger bringen mit Lastern Vorräte dorthin. Nur mit einer Station zeigt die Karte Gegner, sonst nur die, die Scharfschützen markieren. <b class="us">Blau ▼ ist dein Team</b>, <b class="them">Rot ◆ sind Gegner</b>, gelber Rand: dein Trupp.',
  looks: { eyes: 'Ego-Sicht 3D', above: 'Von oben' }, turnTo: { eyes: 'Zur Ego-Sicht', above: 'Zur Sicht von oben' },
  people: 'Spieler', computer: 'Bots', round: 'Runde',
  easy: 'Leicht', normal: 'Normal', hard: 'Schwer', short: 'Kurz', middle: 'Mittel', long: 'Lang', versus: (n) => `${n} gegen ${n}`,
  hands: [['=Linker Daumen', 'ziehen zum Gehen, ganz durchziehen zum Rennen; im Fahrzeug lenkt er'], ['=Rechter Daumen', 'Ego-Sicht: ziehen zum Zielen, auf dem Ziel wird von selbst gefeuert; von oben: ziehen zum Schießen'], ['=Werfen', 'von oben: weiter ziehen wirft weiter, loslassen wirft'], ['=Gelbe Taste', 'ein- und aussteigen, Rucksack nehmen; halten: Verletzte ziehen, Pins lösen oder reparieren'], ['=Weißer Ring', 'Gegenstand deiner Klasse, für Deckung und Fernglas halten'], ['=Waffensymbole', 'Waffen, im Fahrzeug die Plätze'], ['=Spielstand oben', 'halten für den Punktestand'], ['=Querformat', 'Im Querformat siehst du mehr']],
  keys: [['move', 'gehen, fahren'], ['run', 'rennen (ohne Schießen)'], ['fire=Maus', 'zielen, schießen~, Flugzeug lenken~'], ['zoom', 'Zielfernrohr, Schalldämpfer, Salve, kurzer Wurf~, zweite Waffe im Fahrzeug~'], ['use', 'ein- und aussteigen, Rucksack nehmen; halten: Verletzte ziehen, Pins lösen oder reparieren'], ['jump duck', 'springen und ducken~, im Hubschrauber hoch und runter~'], ['slot1 slot2 slot3 slot4 slot5', 'Waffen, im Fahrzeug die Plätze'], ['item', 'Gegenstand deiner Klasse: tippen für Adrenalin, Defibrillator und Munitionskiste, halten für Deckung und Fernglas'], ['reload', 'nachladen'], ['night', 'Dunkelmodus'], ['flip', 'Sicht wechseln'], ['score', 'Punktestand'], ['leave', 'Klasse und Waffen wechseln'], ['mute', 'stumm'], ['pause=Esc', 'Pause']],
  pad: [['={lstick}', 'gehen, fahren~, Hubschrauber fliegen~'], ['={rstick}', 'zielen~, Flugzeug lenken~'], ['run', 'einmal drücken zum Rennen, bis du den Stick loslässt'], ['fire', 'schießen'], ['zoom', 'Zielfernrohr, Schalldämpfer, Salve, kurzer Wurf~, zweite Waffe im Fahrzeug~'], ['reload', 'nachladen'], ['use', 'ein- und aussteigen, Rucksack nehmen; halten: Verletzte ziehen, Pins lösen oder reparieren'], ['prev next', 'Waffen, im Fahrzeug die Plätze'], ['jump', 'springen~, Hubschrauber hoch~'], ['duck', 'ducken~, Hubschrauber runter~'], ['item', 'Gegenstand deiner Klasse, für Deckung und Fernglas halten'], ['score', 'halten für den Punktestand'], ['night', 'Dunkelmodus'], ['flip', 'Sicht wechseln'], ['mute', 'stumm'], ['pause', 'Pause, auch Klasse und Waffen wechseln']],
  hero: (name) => `Dein Tier: ${name} (nur das Aussehen ändert sich)`, you: 'Du',
  pistols: 'Pistole', deploy: 'Einsatz', deploys: { spawn: 'Einstieg', job: 'Klasse', main: 'Waffe', gear: 'Ausrüstung' }, kinds: ['Gewehre', 'MPs', 'MGs', 'Flinten', 'Sniper'], best: '★ Stärke dieser Klasse: +15 % Schaden, 25 % schnelleres Nachladen', throws: 'Wurfobjekte', tools: 'Schutz und Werkzeug', prevPage: 'Vorige Seite', nextPage: 'Nächste Seite', free: 'Frei', safe: 'Sicher',
  home: 'Basis', key: (n) => `Taste ${n}`, colon: ': ',
  ready: 'Klasse und Waffen wählen', wait: (secs) => `Bereit in ${secs} s`, from: (place) => (place ? `Einstieg bei ${place}` : 'Einstieg in der Basis'),
  life: 'Leben', armor: 'Weste', helmet: ' +H',
  aim: 'ZIELEN\nFEUERN', fire: 'FEUER', jump: 'Sprung', duck: 'Ducken', zoom: 'Zoom', quiet: 'Leise', burst: 'Salve', lob: 'Kurz', reload: 'Laden', use: 'Lösen', night: 'Dunkel', view: 'Sicht', pause: 'Pause',
  paused: 'Pause', resume: 'Weiter', other: 'Klasse, Waffen oder Einstieg ändern', restart: 'Neue Runde', hall: 'Zur Liste',
  turning: 'Drehtempo', slower: 'Langsamer', faster: 'Schneller', auto: 'Automatisch feuern', on: 'An', off: 'Aus',
  again: 'Noch mal', broken: 'Keine Anzeige möglich', brokenWhy: 'WebGL ist in diesem Browser aus. Schalte in den Einstellungen die Hardwarebeschleunigung ein oder nimm einen anderen Browser.', stuck: 'Diese Seite reagiert nicht',
  won: 'Gewonnen', lost: 'Verloren', story: (a, b, m, s) => `Traffic übrig: ${a} zu ${b}. Dauer: ${m} min ${s} s`,
  ours: 'Wir', theirs: 'Gegner', kills: 'Treffer', deaths: 'Ausfälle', taken: 'Flaggen', assists: 'Hilfen', score: 'Punkte',
  ranking: 'Rangliste', back: 'Zurück', bounce: { steel: 'Kugeln prallen ab: Raketen, Kanonen oder Sprengstoff', air: 'Nur MGs und Raketen treffen Fluggeräte' },
  gains: { head: 'Kopfschuss', assist: 'Vorarbeit', spot: 'Aufklärung', up: 'Aufgeholfen', take: 'Punkt erobert', car: 'Fahrzeug zerstört', station: 'Station aufgebaut', haul: 'Nachschub geliefert', supply: 'Munition verteilt' },
  weTook: (at) => `Wir haben ${at}`, theyTook: (at) => `Gegner haben ${at}`, gone: (at) => `${at} verloren`,
  go: 'Hol dir die Punkte', goHow: 'Bleib im Kreis, bis die Fahne ganz oben ist', goEyes: 'Links gehen, rechts zielen', goAbove: 'Links gehen, rechts schießen', ranks: 'Den Spielstand oben halten zeigt die Rangliste',
  tooLong: 'Zu lange in der gegnerischen Basis', fell: 'Du bist abgestürzt', buried: 'Ein einstürzendes Haus hat dich erwischt', broke: (car) => `Zerstört: ${car}`, chute: 'Fallschirm offen', chuteOff: (k) => `${k} löst ihn`, own: 'Deine eigene Waffe hat dich erwischt', by: (who, gun, far) => `Ausgeschaltet von: ${who}. Waffe: ${gun}. Entfernung: ${far}`, head: 'Kopf',
  leave: 'Das ist die gegnerische Basis. Raus hier!', pin: '[E] halten, um den Post zu lösen', mend: '[E] halten zum Reparieren', hold: (what) => `„${what}“ halten`, getIn: (car) => `Einsteigen: ${car}`,
  holding: 'Gehalten', lowering: 'Ihre Fahne sinkt', taking: 'Wird erobert', theyHold: 'Gegner halten ihn', theyTake: 'Gegner erobern ihn', even: 'Gleichstand, nichts geht', post: (at, word, a, b) => `${at}  ${word}  ${a} zu ${b}`,
  isQuiet: ' (leise)', isBurst: ' (Salve)', loading: 'Lädt nach', nightOn: 'Dunkelmodus an, [N] schaltet aus', nightOff: '[N]: Dunkelmodus', hasTool: 'Entpack-Werkzeug dabei',
  gears: {
    armor: ['Weste', '30 % weniger Schaden am Körper'], helmet: ['Weste und Helm', '30 % weniger Schaden an Kopf und Körper, etwas langsamer'],
    night: ['Dunkelmodus', 'Weiße Seiten blenden nur halb so lang, und du siehst durch Rauch'], tool: ['Entpack-Werkzeug', 'Zeigt angepinnte Posts der Gegner, sie gehen unter dir nicht hoch, und du kannst sie entfernen'],
  },
  jobs: {
    assault: ['Sturm', 'Stark mit Gewehren, kommt mit einem Wurfobjekt, schießt sofort nach dem Rennen. 2 Adrenalinspritzen: 10 Sekunden lang 15 % schneller'], medic: ['Sanitäter', 'Stark mit Maschinenpistolen, heilt Mitspieler im Umkreis von 5 Feldern. Defibrillator: 2 Sekunden halten hilft Gefallenen auf, 3 Mal, alle 10 Sekunden'], support: ['Versorger', 'Stark mit Maschinengewehren. Munitionskiste: versorgt Mitspieler im Umkreis von 5 Feldern'],
    engineer: ['Techniker', 'Stark mit Schrotflinten, hat einen Raketenwerfer, [E] halten repariert Fahrzeuge und Deckungen. Baut in 3 Sekunden eine Deckung, trägt 2'], sniper: ['Scharfschütze', 'Stark mit Scharfschützengewehren, weniger weit zu hören und beim Schießen nie auf der Karte. Fernglas: eine halbe Sekunde auf einen Gegner, und das ganze Team sieht ihn 10 Sekunden auf der Karte'],
  },
  items: { boost: ['Adrenalin', '10 Sekunden lang 15 % schneller', 'Tempo'], shock: ['Defibrillator', '2 Sekunden halten zum Aufhelfen', 'Retten'], box: ['Munitionskiste', 'Hinstellen und das Team versorgen', 'Kiste'], cover: ['Deckung', '3 Sekunden halten zum Bauen', 'Bauen'], glass: ['Fernglas', 'Halten und Gegner markieren', 'Spähen'] },
  waits: (n, far) => `Hilfe noch ${n} s möglich. ${far === null ? 'Kein Sanitäter in Reichweite' : `Nächster Sanitäter: ${far} Felder`}`, upBy: (who) => `Aufgeholfen von: ${who}`, helped: (who) => `Du hast aufgeholfen: ${who}`, canHelp: (who) => `[F] halten: ${who} aufhelfen`, helping: (who) => `Hilfe für ${who} läuft. Loslassen bricht ab`, savedBy: (who) => `${who} hilft dir gerade auf`,
  drag: (who) => `[E] halten: ${who} wegziehen`, tow: 'Ziehen', towing: 'Du ziehst jemanden. Loslassen zum Ablegen', towedBy: (who, n) => `${who} zieht dich weg. Hilfe noch ${n} s möglich`, packOf: (job, gun) => `Rucksack nehmen: ${job}, ${gun}`, grab: 'Nehmen', picked: (job, gun) => `Jetzt: ${job}, ${gun}`,
  noRoom: 'Hier ist kein Platz für Deckung', found: 'Ein gegnerischer Scharfschütze hat dich markiert', boosted: 'Schneller', boxLeft: (n) => `Kiste: noch ${n} Vorräte`, building: 'IM AUFBAU',
  chores: { deploy: ['[E] halten: Relaisstation aufbauen', 'Aufbauen'], load: ['[E] halten: beladen', 'Beladen'], unload: ['[E] halten: entladen', 'Entladen'] },
  baseHow: 'Fahr bis auf 12 Felder an die Flagge eines eigenen Punkts', baseWho: 'Guter Platz. Ein Techniker muss sie aufbauen', truckFill: 'Zum Beladen zurück zum Start fahren', truckGo: (n) => `${n} Vorräte an Bord. Fahr zur Relaisstation`, truckNone: 'Noch keine Relaisstation. Baut zuerst den Basiswagen auf', truckWho: 'Nur ein Versorger kann ihn fahren und beladen', store: (n, most) => `Relaisstation: ${n} / ${most} Vorräte`,
  up1: ['Unsere Relaisstation steht', 'Ihre Relaisstation steht', 'Daneben gibt es Munition und Ausrüstung. Die Karte zeigt jetzt Gegner'], down1: { base: ['Unser Basiswagen ist zerstört', 'Ihr Basiswagen ist zerstört'], station: ['Unsere Relaisstation ist zerstört', 'Ihre Relaisstation ist zerstört'] }, noStation: 'In dieser Runde gibt es keine neue', blind: 'Die Karte zeigt nur noch Gegner, die Scharfschützen markieren', loaded: 'Beladen', unloaded: (n) => `${n} Vorräte geliefert`,
  vehicles: 'Kampffahrzeuge', withCars: 'Mit', noCars: 'Ohne', garage: 'Fahrzeuge (× zeigt die Plätze)', cars: { bike: 'Verknüpfungs-Motorrad', jeep: 'Lesezeichen-Jeep', apc: 'Installer-Transporter', tank: 'Scrollbalken-Panzer', heli: 'Ladekreis-Hubschrauber', plane: 'Papierflieger', base: 'Router-Basiswagen', truck: 'Paketlaster', station: 'Relaisstation' }, seats: (n) => `${n} Plätze`,
  carHow: { wheels: '{up} {down} zum Fahren, {left} {right} zum Lenken, {use} zum Aussteigen, Zifferntasten für die Plätze', heli: '{jump} hoch, {duck} runter, {move} zum Fliegen, {use} zum Abspringen', plane: '{up} gibt Gas, Maus lenkt, {zoom} wirft Bomben, {use} zum Abspringen' },
  carPad: { wheels: '{lstick} zum Fahren und Lenken, {north} zum Aussteigen, {l1} {r1} für die Plätze', heli: '{south} hoch, {east} runter, {lstick} zum Fliegen, {rstick} zum Drehen, {north} zum Abspringen', plane: '{lstick} nach vorn gibt Gas, {rstick} lenkt, {l2} wirft Bomben, {north} zum Abspringen' },
  wheel: 'Fahrer', seat: 'Platz', in: 'Rein', out: 'Raus', fix: 'Repar.', up: 'Hoch', down: 'Runter', drop: 'Bombe', small: 'MG',
  speed: (n) => `Tempo ${n}`, flight: (n, high) => `Tempo ${n}  Höhe ${high}`,
  arms: { rocket: 'Upload-Werfer', topGun: 'Klick-MG', autoGun: 'Neulade-Kanone', cannon: 'Scroll-Kanone', missile: 'Push-Raketen', planeGun: 'Bug-MG', bomb: 'Anhang-Bombe', ram: 'Überfahren', wreck: 'Fahrzeugexplosion', fall: 'Sturz', rubble: 'Hauseinsturz' },
  guns: { ticker: ['Laufband-MG', 'Leicht und beweglich, 70 Schuss'], bigFile: ['Großdatei-MG', 'Langsam und schwer, trifft weit'], liveGun: ['Livestream-MG', 'Am schnellsten, 150 Schuss, streut weit'], splitGun: ['Splitscreen-Doppellauf', 'Zwei Schuss, tödlich aus der Nähe'], slugGun: ['Angepinnte Flinte', 'Ein einzelnes Geschoss, gut auf Distanz'] },
  about: {
    popGun: 'Großes Magazin, kann Salven', pistol: 'Genau, mit Schalldämpfer möglich', patcher: 'Sehr ruhig, mit Schalldämpfer möglich', magnifier: 'Mit Zielfernrohr', searchBox: 'Mit Zielfernrohr, am genauesten',
    errorNade: 'Explodiert 1,6 Sekunden nach dem Wurf und sprengt Wände', whitePage: 'Wer sie sieht, ist kurz geblendet', mosaic: 'Nimmt 16 Sekunden die Sicht', pinMine: 'Liegt am Boden, bis ein Gegner oder sein Fahrzeug darüberkommt',
  },
  heads: ['Übersicht', 'Top-News', 'Heiße Links', 'Top-Downloads', 'Aus dem Forum'], send: 'Senden', enter: 'Zur Seite', ok: 'OK',
};

const pt: Words = {
  level_: 'Dificuldade', alike: 'Só a aparência muda', start: 'Começar', anew: 'Recomeçar', quit_: 'Outra partida', title: NAME.other,
  lead: 'Tenha mais pontos e esgote o tráfego do outro time.',
  intro: 'Um mapa enorme, cinco pontos. Fique em um ponto para tomá-lo. O time que tem mais pontos derruba o tráfego do outro, e cada volta ao jogo também custa tráfego. Quem chegar a 0 primeiro perde. Um médico pode levantar você em até 30 segundos, sem custo. Antes disso, aliados podem arrastar você para um lugar seguro. Quem cai deixa uma mochila por 30 segundos. Qualquer um pode pegá-la, e ela troca todo o equipamento. Dá para entrar nas casas e derrubá-las~, e dirigir todos os veículos~. Cada time tem um caminhão-base. Leve-o até um ponto seu, e um engenheiro o transforma em estação de sinal, onde todos pegam munição. Suportes levam suprimentos de caminhão. O mapa só mostra inimigos com uma estação; sem ela, só os que os atiradores marcam. <b class="us">▼ azul: seu time</b>, <b class="them">◆ vermelho: inimigos</b>, borda amarela: seu esquadrão.',
  looks: { eyes: 'Primeira pessoa 3D', above: 'Vista de cima' }, turnTo: { eyes: 'Mudar para primeira pessoa', above: 'Mudar para vista de cima' },
  people: 'Jogadores', computer: 'Bots', round: 'Partida',
  easy: 'Fácil', normal: 'Normal', hard: 'Difícil', short: 'Curta', middle: 'Média', long: 'Longa', versus: (n) => `${n} x ${n}`,
  hands: [['=Polegar esquerdo', 'arraste para andar, até o fim para correr; no veículo, ele dirige'], ['=Polegar direito', 'em primeira pessoa, arraste para mirar e o tiro sai sozinho no alvo; de cima, arraste para atirar'], ['=Arremesso', 'de cima, puxe mais para jogar mais longe e solte'], ['=Botão amarelo', 'entrar, sair ou pegar uma mochila; segurar para arrastar um aliado caído, tirar um post ou consertar'], ['=Círculo branco', 'item da classe; segure para barreira e luneta de espião'], ['=Ícones de armas', 'armas, ou lugares do veículo'], ['=Placar no topo', 'segurar para ver o placar'], ['=Na horizontal', 'Vire o celular de lado para ver mais']],
  keys: [['move', 'andar, dirigir'], ['run', 'correr (sem atirar)'], ['fire=Mouse', 'mirar, atirar~, guiar o avião~'], ['zoom', 'luneta, silenciador, rajada, arremesso curto~, segunda arma do veículo~'], ['use', 'entrar, sair ou pegar uma mochila; segurar para arrastar um aliado caído, tirar um post ou consertar'], ['jump duck', 'pular e agachar~, subir e descer no helicóptero~'], ['slot1 slot2 slot3 slot4 slot5', 'armas, ou lugares do veículo'], ['item', 'item da classe: toque para adrenalina, desfibrilador e caixa, segure para barreira e luneta de espião'], ['reload', 'recarregar'], ['night', 'modo escuro'], ['flip', 'mudar a vista'], ['score', 'placar'], ['leave', 'trocar de classe e armas'], ['mute', 'sem som'], ['pause=Esc', 'pausa']],
  pad: [['={lstick}', 'andar, dirigir~, pilotar o helicóptero~'], ['={rstick}', 'mirar~, guiar o avião~'], ['run', 'aperte uma vez para correr até soltar o analógico'], ['fire', 'atirar'], ['zoom', 'luneta, silenciador, rajada, arremesso curto~, segunda arma do veículo~'], ['reload', 'recarregar'], ['use', 'entrar, sair ou pegar uma mochila; segurar para arrastar um aliado caído, tirar um post ou consertar'], ['prev next', 'armas, ou lugares do veículo'], ['jump', 'pular~, subir no helicóptero~'], ['duck', 'agachar~, descer no helicóptero~'], ['item', 'item da classe; segure para barreira e luneta de espião'], ['score', 'segurar para ver o placar'], ['night', 'modo escuro'], ['flip', 'mudar a vista'], ['mute', 'sem som'], ['pause', 'pausa, e trocar de classe e armas']],
  hero: (name) => `Seu bicho: ${name} (só muda a aparência)`, you: 'Você',
  pistols: 'Pistola', deploy: 'Entrada', deploys: { spawn: 'Local', job: 'Classe', main: 'Arma', gear: 'Equipamento' }, kinds: ['Fuzis', 'SMGs', 'Pesadas', 'Escopetas', 'Snipers'], best: '★ Especialidade da classe: +15% de dano, recarga 25% mais rápida', throws: 'Arremessos', tools: 'Proteção e ferramentas', prevPage: 'Página anterior', nextPage: 'Próxima página', free: 'Livre', safe: 'Seguro',
  home: 'Base', key: (n) => `Tecla ${n}`, colon: ': ',
  ready: 'Escolha a classe e as armas', wait: (secs) => `Pronto em ${secs} s`, from: (place) => (place ? `Entrar em ${place}` : 'Entrar pela base'),
  life: 'Vida', armor: 'Colete', helmet: ' +C',
  aim: 'MIRAR\nATIRAR', fire: 'FOGO', jump: 'Pular', duck: 'Agachar', zoom: 'Luneta', quiet: 'Silêncio', burst: 'Rajada', lob: 'Curto', reload: 'Recarga', use: 'Tirar', night: 'Escuro', view: 'Vista', pause: 'Pausa',
  paused: 'Pausa', resume: 'Continuar', other: 'Trocar classe, armas ou entrada', restart: 'Nova partida', hall: 'Voltar à lista',
  turning: 'Velocidade de giro', slower: 'Mais devagar', faster: 'Mais rápido', auto: 'Tiro automático no alvo', on: 'Sim', off: 'Não',
  again: 'Jogar de novo', broken: 'Não dá para exibir', brokenWhy: 'O WebGL está desligado neste navegador. Ligue a aceleração de hardware nas configurações ou use outro navegador.', stuck: 'Esta página não está respondendo',
  won: 'Vocês venceram', lost: 'Vocês perderam', story: (a, b, m, s) => `Tráfego restante: ${a} a ${b}. Tempo: ${m} min ${s} s`,
  ours: 'Nós', theirs: 'Eles', kills: 'Abates', deaths: 'Quedas', taken: 'Bandeiras', assists: 'Assist.', score: 'Pontos',
  ranking: 'Ranking', back: 'Voltar', bounce: { steel: 'Balas não furam blindagem: use foguetes, canhões ou explosivos', air: 'Só metralhadoras e foguetes ferem aeronaves' },
  gains: { head: 'Tiro na cabeça', assist: 'Assistência', spot: 'Alvo marcado', up: 'Aliado salvo', take: 'Ponto tomado', car: 'Veículo destruído', station: 'Estação montada', haul: 'Entrega feita', supply: 'Aliado abastecido' },
  weTook: (at) => `Tomamos ${at}`, theyTook: (at) => `Eles tomaram ${at}`, gone: (at) => `Perdemos ${at}`,
  go: 'Tome os pontos', goHow: 'Fique no círculo até a bandeira subir toda', goEyes: 'Esquerda anda, direita mira', goAbove: 'Esquerda anda, direita atira', ranks: 'Segure o placar no topo para ver o ranking',
  tooLong: 'Tempo demais na base inimiga', fell: 'Você caiu', buried: 'Uma casa caiu em cima de você', broke: (car) => `Destruído: ${car}`, chute: 'Paraquedas aberto', chuteOff: (k) => `${k} solta o paraquedas`, own: 'Sua própria arma pegou você', by: (who, gun, far) => `Derrubado por: ${who}. Arma: ${gun}. Distância: ${far}`, head: 'Cabeça',
  leave: 'Esta é a base inimiga. Saia!', pin: 'Segure [E] para tirar o post', mend: 'Segure [E] para consertar', hold: (what) => `Segure “${what}”`, getIn: (car) => `Entrar: ${car}`,
  holding: 'Ponto seguro', lowering: 'Baixando a bandeira deles', taking: 'Tomando', theyHold: 'É deles', theyTake: 'Eles estão tomando', even: 'Empate, tudo parado', post: (at, word, a, b) => `${at}  ${word}  ${a} x ${b}`,
  isQuiet: ' (silenciada)', isBurst: ' (rajada)', loading: 'Recarregando', nightOn: 'Modo escuro ligado, [N] desliga', nightOff: '[N]: modo escuro', hasTool: 'Com ferramenta de extração',
  gears: {
    armor: ['Colete', '30% menos dano no corpo'], helmet: ['Colete e capacete', '30% menos dano na cabeça e no corpo, um pouco mais lento'],
    night: ['Modo escuro', 'Páginas brancas duram metade, e dá para ver através da fumaça'], tool: ['Ferramenta de extração', 'Mostra os posts fixados do inimigo, que não explodem com você, e permite tirá-los'],
  },
  jobs: {
    assault: ['Assalto', 'Especialista em fuzis. Entra com um arremesso e atira logo depois de correr. 2 doses de adrenalina: 15% mais rápido por 10 segundos'], medic: ['Médico', 'Especialista em submetralhadoras. Cura colegas a até 5 casas. Desfibrilador: segure 2 segundos para levantar um colega caído, 3 vezes, a cada 10 segundos'], support: ['Suporte', 'Especialista em metralhadoras. Caixa de munição: abastece colegas a até 5 casas'],
    engineer: ['Engenheiro', 'Especialista em escopetas. Tem lança-foguetes, e segurar [E] conserta veículos e barreiras. Monta uma barreira em 3 segundos, leva 2'], sniper: ['Atirador', 'Especialista em rifles de precisão. Tiros se ouvem menos longe e não aparecem no mapa. Luneta de espião: meio segundo em um inimigo e o time todo o vê no mapa por 10 segundos'],
  },
  items: { boost: ['Adrenalina', '15% mais rápido por 10 segundos', 'Turbo'], shock: ['Desfibrilador', 'Segure 2 segundos para levantar', 'Socorro'], box: ['Caixa de munição', 'Ponha no chão para abastecer o time', 'Caixa'], cover: ['Barreira', 'Segure 3 segundos para montar', 'Barreira'], glass: ['Luneta de espião', 'Segure para marcar inimigos', 'Espiar'] },
  waits: (n, far) => `Ainda dá para ser salvo por ${n} s. ${far === null ? 'Nenhum médico disponível' : `Médico mais perto: ${far} casas`}`, upBy: (who) => `Quem levantou você: ${who}`, helped: (who) => `Você levantou: ${who}`, canHelp: (who) => `Segure [F]: levantar ${who}`, helping: (who) => `Levantando ${who}. Solte para parar`, savedBy: (who) => `${who} está levantando você`,
  drag: (who) => `Segure [E] para arrastar ${who}`, tow: 'Puxar', towing: 'Arrastando. Solte para parar', towedBy: (who, n) => `${who} está arrastando você. Ainda dá para ser salvo por ${n} s`, packOf: (job, gun) => `Pegar a mochila: ${job}, ${gun}`, grab: 'Pegar', picked: (job, gun) => `Agora: ${job}, ${gun}`,
  noRoom: 'Não há espaço para a barreira aqui', found: 'Um atirador inimigo marcou você', boosted: 'Acelerado', boxLeft: (n) => `Caixa: restam ${n} suprimentos`, building: 'EM CONSTRUÇÃO',
  chores: { deploy: ['Segure [E] para montar a estação de sinal', 'Montar'], load: ['Segure [E] para carregar', 'Carregar'], unload: ['Segure [E] para descarregar', 'Entregar'] },
  baseHow: 'Leve até 12 casas da bandeira de um ponto seu', baseWho: 'Bom lugar. Um engenheiro precisa montar', truckFill: 'Volte à base para carregar', truckGo: (n) => `${n} suprimentos a bordo. Vá até a estação de sinal`, truckNone: 'Ainda não há estação de sinal. Monte primeiro o caminhão-base', truckWho: 'Só um suporte dirige e carrega o caminhão', store: (n, most) => `Estação de sinal: ${n} / ${most} suprimentos`,
  up1: ['Nossa estação de sinal está pronta', 'A estação de sinal inimiga está pronta', 'Munição e itens ao lado dela. O mapa agora mostra inimigos'], down1: { base: ['Nosso caminhão-base foi destruído', 'O caminhão-base inimigo foi destruído'], station: ['Nossa estação de sinal foi destruída', 'A estação de sinal inimiga foi destruída'] }, noStation: 'Não haverá outra nesta partida', blind: 'O mapa agora só mostra inimigos marcados por atiradores', loaded: 'Carregado', unloaded: (n) => `${n} suprimentos entregues`,
  vehicles: 'Veículos de combate', withCars: 'Com', noCars: 'Sem', garage: 'Veículos (× é quantos cabem)', cars: { bike: 'Moto Atalho', jeep: 'Jipe Favorito', apc: 'Blindado Instalador', tank: 'Tanque Rolagem', heli: 'Helicóptero Carregando', plane: 'Avião de papel', base: 'Caminhão-base Roteador', truck: 'Caminhão de pacotes', station: 'Estação de sinal' }, seats: (n) => `${n} lugares`,
  carHow: { wheels: '{up} {down} para dirigir, {left} {right} para virar, {use} para sair, números para os lugares', heli: '{jump} sobe, {duck} desce, {move} para voar, {use} para pular', plane: '{up} acelera, mouse guia, {zoom} solta bombas, {use} para pular' },
  carPad: { wheels: '{lstick} para dirigir e virar, {north} para sair, {l1} {r1} para os lugares', heli: '{south} sobe, {east} desce, {lstick} para voar, {rstick} para virar, {north} para pular', plane: '{lstick} para a frente acelera, {rstick} guia, {l2} solta bombas, {north} para pular' },
  wheel: 'Piloto', seat: 'Lugar', in: 'Entrar', out: 'Sair', fix: 'Consertar', up: 'Subir', down: 'Descer', drop: 'Bomba', small: 'Metr.',
  speed: (n) => `Velocidade ${n}`, flight: (n, high) => `Velocidade ${n}  Altura ${high}`,
  arms: { rocket: 'Lança-uploads', topGun: 'Metralhadora Clique', autoGun: 'Canhão Atualizar', cannon: 'Canhão Rolagem', missile: 'Foguetes Push', planeGun: 'Metralhadora do nariz', bomb: 'Bomba Anexo', ram: 'Atropelamento', wreck: 'Veículo explodindo', fall: 'Queda', rubble: 'Casa caindo' },
  guns: { ticker: ['Metralhadora letreiro', 'Leve e ágil, 70 tiros'], bigFile: ['Metralhadora arquivo grande', 'Lenta e pesada, alcança longe'], liveGun: ['Metralhadora ao vivo', 'A mais rápida, 150 tiros, imprecisa de longe'], splitGun: ['Cano duplo tela dividida', 'Dois tiros, mortal de perto'], slugGun: ['Escopeta post fixado', 'Um projétil só, boa de longe'] },
  about: {
    popGun: 'Pente grande, atira em rajada', pistol: 'Precisa, aceita silenciador', patcher: 'Muito estável, aceita silenciador', magnifier: 'Com luneta', searchBox: 'Com luneta, o mais preciso',
    errorNade: 'Explode 1,6 segundo depois do arremesso e abre paredes', whitePage: 'Cega por um momento os inimigos que olham', mosaic: 'Tapa a visão por 16 segundos', pinMine: 'Fica no chão até um inimigo ou o veículo dele passar',
  },
  heads: ['Mapa do site', 'Destaques', 'Links do dia', 'Mais baixados', 'Do fórum'], send: 'Enviar', enter: 'Entrar', ok: 'OK',
};

export const ALL = { zh, en, fr, de, pt };
/** The language of the page, for words that other games own. */
export const LANG = ((l) => (l in ALL ? l : 'en'))(document.documentElement.lang.slice(0, 2).toLowerCase()) as keyof typeof ALL;
export const T: Words = ALL[LANG];
/** The keys that stand in [brackets] in a line, and the actions they belong to: players may have chosen others. */
const KEYS: Record<string, 'use' | 'item' | 'night'> = { E: 'use', F: 'item', N: 'night' };
export const named = (s: string, cap: (act: 'use' | 'item' | 'night') => string): string => s.replace(/\[([EFN])\]/g, (_, k: string) => cap(KEYS[k]));
/** What stands between ~two of these~ is only said in a match with what fights and flies. */
export const withCars = (s: string, cars: boolean): string => s.replace(/~(.*?)~/g, cars ? '$1' : '');
export const gun = (g: Arm): [name: string, about: string] => (g in ARMS ? [ARMS[g as Owned][0], T.about[g as Owned] ?? ARMS[g as Owned][1]] : g in T.guns ? [...T.guns[g as NewGun]] : [T.arms[g as Exclude<Arm, GunId>], '']);
export const SIGNS: Record<Gear, string> = { armor: '🛡', helmet: '⛑', night: '🌙', tool: '🔧' };
