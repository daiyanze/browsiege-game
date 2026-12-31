// Every word of the shooter, in the five languages of the website. The page's own `lang` picks one.
// Numbers of the weapons come from data.ts, so that a change there never leaves a wrong one here.
import { HERO_WORDS } from '../../../shared/content/words';
import type { HeroId } from '../../../shared/content/cast';
import { FLY, GUNS, SMOKE, type Buy, type GunId, type Shelf } from './data';
import type { MapId } from './maps';

/** What the game is called outside of China. Only here, and in the page's head. */
const NAME = 'Zip Bomb';
const mag = (g: GunId): number => GUNS[g].mag;

/** Name, and what it is good for. In all of these texts, what stands in [ ] is a key or the mouse. */
export type Goods = Record<Buy, [name: string, about: string]>;
export interface Words {
  title: string; intro: string;
  /** What the two marks over the heads mean. */
  mates: string; foes: string;
  eyes: string; above: string;
  /** The parts of the first panel, for the buttons that open them where there is not enough room, and what closes them. */
  parts: Record<'maps' | 'rules' | 'animal' | 'keys', string>; chosen: string;
  size: string; level: string; side: string; length: string;
  easy: string; normal: string; hard: string; raid: string; guard: string; versus(n: number): string; rounds(n: number): string;
  /** On the little plans, so as short as can be. */
  raidShort: string; guardShort: string;
  maps: Record<MapId, [name: string, about: string]>;
  you: string; hero(name: string): string;
  keys: [key: string, does: string][]; pad: [button: string, does: string][];
  /** The same for two thumbs, and what stands on the buttons under them, as short as can be. */
  thumbs: [thumb: string, does: string][]; quotes: [string, string];
  aim: string; fire: string; hop: string; duck: string; zoom: string; hush: string; salvo: string; lob: string; load: string; use: string; dark: string; view: string; stop: string; store: string; lay: string; next: string; fast: string;
  shut: string; autoFire: string; sound: string; on: string; off: string; touchShop: string; touchShelf(name: string): string; seeing(name: string): string;
  stage: string; hall: string; broken: string; brokenWhy: string;
  paused: string; resume: string; toEyes: string; toAbove: string; quit: string; sens: string; slower: string; faster: string; again: string;
  won: string; lost: string; score(a: number, b: number): string; ours: string; theirs: string; kills: string; deaths: string; out: string;
  fps(people: number, look: string, fps: number, sharp: number): string; rates(people: number): string; mean: string; low: string;
  hp: string; armor: string; left(n: number): string; bomb: string; bombT(n: number): string; over: string;
  /** The page that does not answer, over the whole screen. */
  stuck: string;
  youRaid: string; youGuard: string; raidCarry: string; raidEscort: string; guardJob: string;
  swapped(side: string): string; round(n: number): string; go: string; set(site: string): string; setRaid: string; setGuard(secs: number): string;
  roundWon: string; roundLost: string; blast: string; unplugged: string; guardsDown: string; raidersDown: string; time: string;
  head: string; quiet: string; burst: string; reload: string; carrying: string; hasTool: string; nightOn: string; nightOff: string;
  down: string; watching(name: string): string; plant: string; unplug: string; swap(gun: string): string;
  shop: string; shelf(name: string): string; padShop: string; padShelf(name: string): string; from(n: number): string; have: string; full: string; bag(n: number): string; back: string;
  shelves: Record<Shelf, string>; goods: Goods;
  /** Painted on the walls and the covers, which are parts of a page. */
  heads: string[]; buy: string; cart: string; ok: string;
}

const zh: Words = {
  title: '拆包', intro: '一边把压缩包炸弹放到 A 点或 B 点，另一边守住或拆掉它。打的时候按 [V] 随时切换视角。',
  mates: '蓝色▼是队友', foes: '红色◆是敌人',
  eyes: '第一人称 3D', above: '斜俯视',
  parts: { maps: '地图', rules: '对局', animal: '角色', keys: '操作' }, chosen: '好了',
  size: '人数', level: '电脑', side: '先当', length: '先赢',
  easy: '简单', normal: '普通', hard: '困难', raid: '进攻方', guard: '防守方', versus: (n) => `${n} 对 ${n}`, rounds: (n) => `${n} 回合`,
  raidShort: '进攻', guardShort: '防守',
  maps: {
    shop: ['商品页', '小，对称，三条路'],
    beach: ['海边壁纸', '绕着礁石走，中间有岔开的洞'],
    retro: ['旧版首页', '六个格子，门对着门，左边一条长导航'],
    bistro: ['美食博客', '像菜谱一样绕，厨房通两边，侧边有花园'],
    carousel: ['轮播大厅', '一个大厅，高横幅隔成窄道'],
  },
  you: '你', hero: (n) => `你是${n}（角色只换样子，能力都一样）`,
  keys: [['WASD', '走'], ['鼠标', '瞄准开枪'], ['右键', '开镜、消音器、三连发，投掷物轻抛'], ['R', '换弹'], ['E', '按住放炸弹、拆炸弹，点一下捡枪'], ['B', '买装备'], ['1 2 3 4', '换武器，连按 4 换投掷物'], ['G', '丢下主武器'], ['空格', '跳'], ['C', '蹲'], ['Shift', '轻走，没有脚步声'], ['V', '换视角'], ['M', '静音'], ['Tab', '按住看战绩'], ['P', '暂停']],
  pad: [['{lstick}', '走，轻推没有脚步声'], ['{rstick}', '瞄准'], ['{r2}', '开枪'], ['{l2}', '开镜、消音器、三连发，投掷物轻抛'], ['{west}', '换弹'], ['{north}', '按住放炸弹、拆炸弹，点一下捡枪'], ['{l1} {r1}', '换武器'], ['{south}', '跳'], ['{east}', '蹲'], ['{up}', '买装备'], ['{down}', '丢下主武器'], ['{right}', '换视角'], ['{view}', '按住看战绩'], ['{menu}', '暂停']],
  thumbs: [['左手', '走，轻推没有脚步声'], ['右手', '第一人称：拖动瞄准，对准敌人自动开火'], ['右手', '斜俯视：拖动瞄准开枪，松手扔出投掷物'], ['下面一排', '换武器，再点一下投掷物换下一种'], ['上方比分', '按住看战绩']], quotes: ['“', '”'],
  aim: '瞄准\n开枪', fire: '开火', hop: '跳', duck: '蹲', zoom: '镜', hush: '消音', salvo: '连发', lob: '轻抛', load: '换弹', use: '使用', dark: '夜间', view: '视角', stop: '暂停', store: '买', lay: '丢下', next: '换人', fast: '快进',
  shut: '关闭', autoFire: '对准敌人自动开火', sound: '声音', on: '开', off: '关', touchShop: '买装备：点一类', touchShelf: (s) => `${s}：点一下就买`, seeing: (n) => `正在看${n}`,
  stage: '游戏画面', hall: '全部游戏', broken: '打不开', brokenWhy: '这个浏览器没有打开 WebGL，画不了立体画面。请换一个浏览器，或者在设置里打开硬件加速。',
  paused: '暂停', resume: '继续', toEyes: '换成第一人称 3D', toAbove: '换成斜俯视', quit: '重新开局', sens: '瞄准快慢', slower: '慢一点', faster: '快一点', again: '再来一局',
  won: '你们赢了', lost: '你们输了', score: (a, b) => `${a} 比 ${b}`, ours: '我方', theirs: '对手', kills: '击倒', deaths: '倒下', out: '已倒下',
  fps: (p, l, f, s) => `${p} 人  ${l}  ${f} 帧  清晰度 ${s}%`, rates: (n) => `${n} 人时的帧率`, mean: '平均', low: '最慢的 1%',
  hp: '生命', armor: '护甲', left: (n) => `剩 ${n} 人`, bomb: '炸弹', bombT: (n) => `炸弹 ${n}`, over: '结束',
  stuck: '此页面没有响应',
  youRaid: '你是进攻方', youGuard: '你是防守方', raidCarry: '炸弹在你身上，去 A 点或 B 点按住 [E] 放下', raidEscort: '护送带炸弹的队友去 A 点或 B 点', guardJob: '守住 A 点和 B 点，炸弹放下后按住 [E] 拆掉',
  swapped: (s) => `换边，${s}`, round: (n) => `第 ${n} 回合`, go: '开始', set: (s) => `炸弹放在 ${s} 点`, setRaid: '守住它，直到解压完成', setGuard: (n) => `${n} 秒内拆掉它`,
  roundWon: '这回合赢了', roundLost: '这回合输了', blast: '压缩包炸开了', unplugged: '炸弹被拆掉了', guardsDown: '防守方全部倒下', raidersDown: '进攻方全部倒下', time: '时间到，炸弹没放下',
  head: '爆头', quiet: '（消音）', burst: '（三连发）', reload: '换弹', carrying: '带着炸弹', hasTool: '有解压工具', nightOn: '夜间模式开着，按 [N] 关', nightOff: '按 [N] 开夜间模式',
  down: '你倒下了，下一回合再来', watching: (n) => `正在看${n}，[点鼠标]换人，按住 [F] 快进`, plant: '按住 [E] 放炸弹', unplug: '按住 [E] 拆炸弹', swap: (g) => `按 [E] 换成${g}`,
  shop: '买装备：先按数字选一类', shelf: (s) => `${s}：按数字买，按 0 返回`, from: (n) => `◆ ${n} 起`, have: '已有', full: '带满了', bag: (n) => `，带着 ${n} 个`, back: '返回',
  padShop: '买装备：{yes} 选一类，{no} 关掉', padShelf: (s) => `${s}：{yes} 买，{no} 返回`,
  shelves: { pistols: '手枪', shotguns: '霰弹枪', smgs: '冲锋枪', rifles: '步枪', snipers: '狙击枪', machine: '机枪', gear: '投掷物和装备' },
  goods: {
    hammer: ['DEL 键锤', '贴身横扫，背后一锤倒'],
    popGun: ['弹窗手枪', '弹匣大，[右键]切换三连发'],
    pistol: ['Ping 手枪', '准，[右键]装消音器'],
    tabGun: ['标签页手枪', '伤害和速度都均衡'],
    capsLock: ['大写锁定', '一发很重，后坐力大'],
    cookieGun: ['Cookie 手枪', '几乎无视护甲'],
    copyPaste: ['复制粘贴双枪', `两把一起打，${mag('copyPaste')} 发`],
    spread: ['粘贴霰弹', '贴近一枪一个'],
    massMail: ['群发霰弹', '按住连发的霰弹'],
    noTrace: ['无痕冲锋枪', '自带消音，听不见'],
    spamGun: ['垃圾邮件枪', '射速快，打远了会散'],
    refresher: ['刷新冲锋枪', '便宜又稳'],
    loader: ['下载冲锋枪', '每发更重，射速慢'],
    endless: ['无限滚动', `${mag('endless')} 发弹匣，射速最快`],
    lagGun: ['卡顿枪', '爆头必倒，打中会变慢'],
    patcher: ['补丁步枪', '很稳，[右键]装消音器'],
    magnifier: ['放大镜步枪', '[右键]放大瞄准'],
    searchBox: ['搜索框步枪', '[右键]放大瞄准，最准'],
    cursor: ['光标狙击枪', '轻便，拿着跑得快'],
    loadBeam: ['加载条光束', '先读条，一发倒，穿过掩体'],
    crawler: ['爬虫连狙', '连发的狙击枪，很重'],
    firewall: ['防火墙连狙', `连发的狙击枪，${mag('firewall')} 发`],
    flooder: ['洪水机枪', `${mag('flooder')} 发不用换弹`],
    errorNade: ['报错手雷', `扔出去 ${FLY.fuse} 秒后爆炸`],
    whitePage: ['白屏闪光', '看到的敌人眼前一片白'],
    mosaic: ['马赛克烟雾', `挡住视线 ${SMOKE.secs} 秒`],
    pinMine: ['置顶图钉', '丢在地上，敌人踩上就炸'],
    armor: ['护甲', '身体少受三成伤害'],
    helmet: ['护甲加头盔', '头和身体都少受三成'],
    tool: ['解压工具', '拆炸弹的时间减半'],
    night: ['夜间模式', '白屏减半，按 [N] 看穿烟雾'],
  },
  heads: ['今日热门', '相关推荐', '编辑精选', '新品上架'], buy: '立即购买', cart: '加入购物车', ok: '确定',
};

const en: Words = {
  title: NAME, intro: 'One team plants the zip bomb at A or B, the other holds the sites or takes it apart. Press [V] at any time to change the view.',
  mates: 'Blue ▼ is your team', foes: 'Red ◆ is the enemy',
  eyes: 'First person 3D', above: 'From above',
  parts: { maps: 'Map', rules: 'Match', animal: 'Animal', keys: 'Controls' }, chosen: 'Done',
  size: 'Teams', level: 'Computer', side: 'Start as', length: 'First to',
  easy: 'Easy', normal: 'Normal', hard: 'Hard', raid: 'Attackers', guard: 'Defenders', versus: (n) => `${n} v ${n}`, rounds: (n) => `${n} rounds`,
  raidShort: 'Attack', guardShort: 'Defend',
  maps: {
    shop: ['Product page', 'Small and even, three ways'],
    beach: ['Beach wallpaper', 'Around the rocks, with a cave that forks'],
    retro: ['Old homepage', 'Six cells, door to door, and a long side menu'],
    bistro: ['Food blog', 'Winds like a recipe, with a kitchen and a garden'],
    carousel: ['Carousel hall', 'One hall, tall banners, narrow lanes'],
  },
  you: 'You', hero: (n) => `You are the ${n.toLowerCase()} (only the looks differ, all play the same)`,
  keys: [['WASD', 'move'], ['Mouse', 'aim and shoot'], ['Right button', 'scope, silencer, burst, short throw'], ['R', 'reload'], ['E', 'hold to plant or defuse, tap to pick up a gun'], ['B', 'buy'], ['1 2 3 4', 'weapons, 4 again for the next throwable'], ['G', 'drop your main gun'], ['Space', 'jump'], ['C', 'crouch'], ['Shift', 'walk without a sound'], ['V', 'view'], ['M', 'mute'], ['Tab', 'hold to see the scoreboard'], ['P', 'pause']],
  pad: [['{lstick}', 'move, push lightly to walk without a sound'], ['{rstick}', 'aim'], ['{r2}', 'shoot'], ['{l2}', 'scope, silencer, burst, short throw'], ['{west}', 'reload'], ['{north}', 'hold to plant or defuse, tap to pick up a gun'], ['{l1} {r1}', 'weapons'], ['{south}', 'jump'], ['{east}', 'crouch'], ['{up}', 'buy'], ['{down}', 'drop your main gun'], ['{right}', 'view'], ['{view}', 'hold to see the scoreboard'], ['{menu}', 'pause']],
  thumbs: [['Left thumb', 'move, push lightly to walk without a sound'], ['Right thumb', 'first person: drag to aim, it shoots by itself on target'], ['Right thumb', 'from above: drag to aim and shoot, let go to throw'], ['Bottom row', 'weapons, again for the next throwable'], ['Score on top', 'hold to see the scoreboard']], quotes: ['“', '”'],
  aim: 'AIM\nSHOOT', fire: 'FIRE', hop: 'Jump', duck: 'Crouch', zoom: 'Scope', hush: 'Quiet', salvo: 'Burst', lob: 'Lob', load: 'Reload', use: 'Use', dark: 'Dark', view: 'View', stop: 'Pause', store: 'Buy', lay: 'Drop', next: 'Next', fast: 'Faster',
  shut: 'Close', autoFire: 'Auto-fire on target', sound: 'Sound', on: 'On', off: 'Off', touchShop: 'Buy: tap a shelf', touchShelf: (s) => `${s}: tap to buy`, seeing: (n) => `Watching: ${n}`,
  stage: 'The game', hall: 'All games', broken: 'It won’t open', brokenWhy: 'This browser has WebGL turned off, so it can’t draw in 3D. Try another browser, or turn on hardware acceleration in the settings.',
  paused: 'Paused', resume: 'Resume', toEyes: 'Switch to first person', toAbove: 'Switch to the view from above', quit: 'New match', sens: 'Aim speed', slower: 'Slower', faster: 'Faster', again: 'Play again',
  won: 'You won', lost: 'You lost', score: (a, b) => `${a} to ${b}`, ours: 'Your team', theirs: 'Enemies', kills: 'Kills', deaths: 'Deaths', out: 'Down',
  fps: (p, l, f, s) => `${p} players  ${l}  ${f} fps  sharpness ${s}%`, rates: (n) => `Frame rate with ${n} players`, mean: 'Average', low: 'Slowest 1%',
  hp: 'Health', armor: 'Armor', left: (n) => `${n} left`, bomb: 'Bomb', bombT: (n) => `Bomb ${n}`, over: 'Over',
  stuck: 'This page isn’t responding',
  youRaid: 'You attack', youGuard: 'You defend', raidCarry: 'You have the bomb. Go to A or B and hold [E] to plant it', raidEscort: 'Escort the teammate with the bomb to A or B', guardJob: 'Hold A and B. Once the bomb is planted, hold [E] to defuse it',
  swapped: (s) => `Sides swapped. ${s}`, round: (n) => `Round ${n}`, go: 'Go', set: (s) => `Bomb planted at ${s}`, setRaid: 'Guard it until it is unpacked', setGuard: (n) => `Defuse it within ${n} seconds`,
  roundWon: 'Round won', roundLost: 'Round lost', blast: 'The zip bomb went off', unplugged: 'The bomb was defused', guardsDown: 'All defenders are down', raidersDown: 'All attackers are down', time: 'Time ran out before the bomb was planted',
  head: 'Headshot', quiet: ' (silenced)', burst: ' (burst)', reload: 'Reloading', carrying: 'You carry the bomb', hasTool: 'Unzip tool', nightOn: 'Dark mode on, [N] to turn off', nightOff: '[N] for dark mode',
  down: 'You are down until the next round', watching: (n) => `Watching: ${n}. [Click] for the next one, hold [F] to speed up`, plant: 'Hold [E] to plant the bomb', unplug: 'Hold [E] to defuse the bomb', swap: (g) => `[E] to take: ${g}`,
  shop: 'Buy: press a number to choose a shelf', shelf: (s) => `${s}: a number buys, 0 goes back`, from: (n) => `from ◆ ${n}`, have: 'Owned', full: 'Full', bag: (n) => `, you have ${n}`, back: 'Back',
  padShop: 'Buy: {yes} opens a shelf, {no} closes the shop', padShelf: (s) => `${s}: {yes} buys, {no} goes back`,
  shelves: { pistols: 'Pistols', shotguns: 'Shotguns', smgs: 'SMGs', rifles: 'Rifles', snipers: 'Snipers', machine: 'Machine gun', gear: 'Throwables and gear' },
  goods: {
    hammer: ['DEL hammer', 'Sweeps up close, one blow from behind'],
    popGun: ['Pop-up pistol', 'Big magazine, [right button] for bursts'],
    pistol: ['Ping pistol', 'Accurate, [right button] for the silencer'],
    tabGun: ['Tab pistol', 'Balanced damage and speed'],
    capsLock: ['Caps Lock pistol', 'Heavy shots, strong recoil'],
    cookieGun: ['Cookie pistol', 'Goes almost straight through armor'],
    copyPaste: ['Copy & paste pair', `One in each hand, ${mag('copyPaste')} rounds`],
    spread: ['Paste shotgun', 'One shot each, up close'],
    massMail: ['Mass mail shotgun', 'Hold to keep firing'],
    noTrace: ['Incognito SMG', 'Always silent'],
    spamGun: ['Spam SMG', 'Fires fast, scatters from afar'],
    refresher: ['Refresh SMG', 'Cheap and steady'],
    loader: ['Download SMG', 'Heavier shots, slower fire'],
    endless: ['Endless scroll SMG', `${mag('endless')} rounds, the fastest fire`],
    lagGun: ['Lag gun', 'A headshot always drops, hits slow down'],
    patcher: ['Patch rifle', 'Very steady, [right button] for the silencer'],
    magnifier: ['Magnifier rifle', '[Right button] zooms in'],
    searchBox: ['Search bar rifle', '[Right button] zooms in, most accurate'],
    cursor: ['Cursor sniper', 'Light, you run fast with it'],
    loadBeam: ['Loading beam', 'Loads first, then one shot drops, even through cover'],
    crawler: ['Crawler marksman', 'A sniper that keeps firing, very heavy'],
    firewall: ['Firewall marksman', `A sniper that keeps firing, ${mag('firewall')} rounds`],
    flooder: ['Flood machine gun', `${mag('flooder')} rounds before a reload`],
    errorNade: ['Error grenade', `Blows up ${FLY.fuse} seconds after the throw`],
    whitePage: ['White screen flash', 'Enemies who see it see only white'],
    mosaic: ['Pixel smoke', `Blocks the view for ${SMOKE.secs} seconds`],
    pinMine: ['Pinned post', 'Lies on the ground and blows up when stepped on'],
    armor: ['Armor', 'Body hits hurt 30% less'],
    helmet: ['Armor and helmet', 'Head and body hits hurt 30% less'],
    tool: ['Unzip tool', 'Halves the time to defuse'],
    night: ['Dark mode', 'Halves white screens, [N] sees through smoke'],
  },
  heads: ['Trending today', 'Related', 'Editor’s picks', 'New in'], buy: 'Buy now', cart: 'Add to cart', ok: 'OK',
};

const fr: Words = {
  title: NAME, intro: 'Une équipe pose la bombe zip en A ou en B, l’autre défend les sites ou la désamorce. Appuyez sur [V] à tout moment pour changer de vue.',
  mates: '▼ bleu : votre équipe', foes: '◆ rouge : l’ennemi',
  eyes: '3D à la première personne', above: 'Vue du dessus',
  parts: { maps: 'Carte', rules: 'Partie', animal: 'Animal', keys: 'Commandes' }, chosen: 'OK',
  size: 'Équipes', level: 'Ordinateur', side: 'Commencer en', length: 'Victoire à',
  easy: 'Facile', normal: 'Normal', hard: 'Difficile', raid: 'Attaque', guard: 'Défense', versus: (n) => `${n} contre ${n}`, rounds: (n) => `${n} manches`,
  raidShort: 'Attaque', guardShort: 'Défense',
  maps: {
    shop: ['Fiche produit', 'Petite et symétrique, trois chemins'],
    beach: ['Fond d’écran plage', 'Autour des rochers, avec une grotte à deux issues'],
    retro: ['Vieille page d’accueil', 'Six cases, porte à porte, et un long menu'],
    bistro: ['Blog de cuisine', 'Sinueux comme une recette, cuisine et jardin'],
    carousel: ['Hall du carrousel', 'Un grand hall, hautes bannières, allées étroites'],
  },
  you: 'Vous', hero: (n) => `Votre personnage : ${n} (seule l’apparence change)`,
  keys: [['WASD / ZQSD', 'se déplacer'], ['Souris', 'viser et tirer'], ['Clic droit', 'lunette, silencieux, rafale, lancer court'], ['R', 'recharger'], ['E', 'maintenir pour poser ou désamorcer, appuyer pour ramasser une arme'], ['B', 'acheter'], ['1 2 3 4', 'armes, encore 4 pour le projectile suivant'], ['G', 'lâcher l’arme principale'], ['Espace', 'sauter'], ['C', 's’accroupir'], ['Maj', 'marcher sans bruit'], ['V', 'vue'], ['M', 'couper le son'], ['Tab', 'maintenir pour voir le tableau des scores'], ['P', 'pause']],
  pad: [['{lstick}', 'se déplacer, pousser un peu pour marcher sans bruit'], ['{rstick}', 'viser'], ['{r2}', 'tirer'], ['{l2}', 'lunette, silencieux, rafale, lancer court'], ['{west}', 'recharger'], ['{north}', 'maintenir pour poser ou désamorcer, appuyer pour ramasser une arme'], ['{l1} {r1}', 'armes'], ['{south}', 'sauter'], ['{east}', 's’accroupir'], ['{up}', 'acheter'], ['{down}', 'lâcher l’arme principale'], ['{right}', 'vue'], ['{view}', 'maintenir pour voir le tableau des scores'], ['{menu}', 'pause']],
  thumbs: [['Pouce gauche', 'se déplacer, doucement pour marcher sans bruit'], ['Pouce droit', 'première personne : glisser pour viser, le tir part seul sur la cible'], ['Pouce droit', 'vue du dessus : glisser pour viser et tirer, lâcher pour lancer'], ['Rangée du bas', 'armes, encore une fois pour le projectile suivant'], ['Score en haut', 'maintenir pour voir le tableau des scores']], quotes: ['« ', ' »'],
  aim: 'VISER\nTIRER', fire: 'FEU', hop: 'Saut', duck: 'Accroupi', zoom: 'Lunette', hush: 'Discret', salvo: 'Rafale', lob: 'Court', load: 'Charger', use: 'Agir', dark: 'Sombre', view: 'Vue', stop: 'Pause', store: 'Achats', lay: 'Lâcher', next: 'Suivant', fast: 'Vite',
  shut: 'Fermer', autoFire: 'Tir auto sur la cible', sound: 'Son', on: 'Oui', off: 'Non', touchShop: 'Achats : touchez un rayon', touchShelf: (s) => `${s} : touchez pour acheter`, seeing: (n) => `Vous suivez : ${n}`,
  stage: 'Le jeu', hall: 'Tous les jeux', broken: 'Impossible d’ouvrir le jeu', brokenWhy: 'WebGL est désactivé dans ce navigateur, la 3D ne peut pas s’afficher. Essayez un autre navigateur ou activez l’accélération matérielle dans les réglages.',
  paused: 'Pause', resume: 'Reprendre', toEyes: 'Passer à la première personne', toAbove: 'Passer à la vue du dessus', quit: 'Nouvelle partie', sens: 'Vitesse de visée', slower: 'Moins vite', faster: 'Plus vite', again: 'Rejouer',
  won: 'Victoire', lost: 'Défaite', score: (a, b) => `${a} à ${b}`, ours: 'Votre équipe', theirs: 'Ennemis', kills: 'Éliminations', deaths: 'Chutes', out: 'À terre',
  fps: (p, l, f, s) => `${p} joueurs  ${l}  ${f} i/s  netteté ${s} %`, rates: (n) => `Images par seconde à ${n} joueurs`, mean: 'Moyenne', low: '1 % les plus lentes',
  hp: 'Vie', armor: 'Gilet', left: (n) => `reste ${n}`, bomb: 'Bombe', bombT: (n) => `Bombe ${n}`, over: 'Fini',
  stuck: 'Cette page ne répond pas',
  youRaid: 'Vous attaquez', youGuard: 'Vous défendez', raidCarry: 'Vous avez la bombe. Allez en A ou en B et maintenez [E] pour la poser', raidEscort: 'Escortez le porteur de la bombe jusqu’en A ou en B', guardJob: 'Tenez A et B. Une fois la bombe posée, maintenez [E] pour la désamorcer',
  swapped: (s) => `Changement de camp. ${s}`, round: (n) => `Manche ${n}`, go: 'C’est parti', set: (s) => `Bombe posée en ${s}`, setRaid: 'Protégez-la jusqu’à la fin de la décompression', setGuard: (n) => `Désamorcez-la en ${n} secondes`,
  roundWon: 'Manche gagnée', roundLost: 'Manche perdue', blast: 'La bombe zip a explosé', unplugged: 'La bombe est désamorcée', guardsDown: 'Toute la défense est à terre', raidersDown: 'Toute l’attaque est à terre', time: 'Temps écoulé, bombe non posée',
  head: 'Tête', quiet: ' (silencieux)', burst: ' (rafale)', reload: 'Recharge', carrying: 'Vous portez la bombe', hasTool: 'Outil de décompression', nightOn: 'Mode sombre actif, [N] pour couper', nightOff: '[N] pour le mode sombre',
  down: 'Vous êtes à terre jusqu’à la prochaine manche', watching: (n) => `Vous suivez : ${n}. [Clic] pour changer, [F] maintenu pour accélérer`, plant: 'Maintenez [E] pour poser la bombe', unplug: 'Maintenez [E] pour désamorcer', swap: (g) => `[E] pour prendre : ${g}`,
  shop: 'Achats : un chiffre pour choisir un rayon', shelf: (s) => `${s} : un chiffre achète, 0 pour revenir`, from: (n) => `dès ◆ ${n}`, have: 'Acquis', full: 'Plein', bag: (n) => `, vous en avez ${n}`, back: 'Retour',
  padShop: 'Achats : {yes} ouvre un rayon, {no} ferme la boutique', padShelf: (s) => `${s} : {yes} achète, {no} pour revenir`,
  shelves: { pistols: 'Pistolets', shotguns: 'Fusils à pompe', smgs: 'Mitraillettes', rifles: 'Fusils', snipers: 'Snipers', machine: 'Mitrailleuse', gear: 'Projectiles et matériel' },
  goods: {
    hammer: ['Marteau DEL', 'Balaie de près, un coup suffit dans le dos'],
    popGun: ['Pistolet pop-up', 'Grand chargeur, [clic droit] pour la rafale'],
    pistol: ['Pistolet Ping', 'Précis, [clic droit] pour le silencieux'],
    tabGun: ['Pistolet onglet', 'Dégâts et cadence équilibrés'],
    capsLock: ['Pistolet Verr. Maj', 'Tirs lourds, fort recul'],
    cookieGun: ['Pistolet cookie', 'Ignore presque les gilets'],
    copyPaste: ['Duo copier-coller', `Un dans chaque main, ${mag('copyPaste')} balles`],
    spread: ['Fusil à coller', 'De près, un tir suffit'],
    massMail: ['Pompe à publipostage', 'Maintenez pour tirer en continu'],
    noTrace: ['Mitraillette incognito', 'Toujours silencieuse'],
    spamGun: ['Mitraillette à spam', 'Tire vite, se disperse de loin'],
    refresher: ['Mitraillette F5', 'Pas chère et stable'],
    loader: ['Mitraillette download', 'Tirs plus lourds, cadence lente'],
    endless: ['Mitraillette sans fin', `${mag('endless')} balles, la cadence la plus rapide`],
    lagGun: ['Pistolet à lag', 'Fatal à la tête, ralentit à l’impact'],
    patcher: ['Fusil patch', 'Très stable, [clic droit] pour le silencieux'],
    magnifier: ['Fusil loupe', '[Clic droit] pour zoomer'],
    searchBox: ['Fusil barre de recherche', '[Clic droit] pour zoomer, le plus précis'],
    cursor: ['Sniper curseur', 'Léger, on court vite avec'],
    loadBeam: ['Rayon de chargement', 'Se charge, puis un tir suffit, même à travers les abris'],
    crawler: ['Sniper crawler', 'Sniper en rafale, très lourd'],
    firewall: ['Sniper pare-feu', `Sniper en rafale, ${mag('firewall')} balles`],
    flooder: ['Mitrailleuse flood', `${mag('flooder')} balles sans recharger`],
    errorNade: ['Grenade erreur', `Explose ${String(FLY.fuse).replace('.', ',')} seconde après le lancer`],
    whitePage: ['Flash page blanche', 'Les ennemis qui le voient sont éblouis'],
    mosaic: ['Fumée pixelisée', `Cache la vue pendant ${SMOKE.secs} secondes`],
    pinMine: ['Post épinglé', 'Posé au sol, explose quand on marche dessus'],
    armor: ['Gilet', 'Corps : 30 % de dégâts en moins'],
    helmet: ['Gilet et casque', 'Tête et corps : 30 % de dégâts en moins'],
    tool: ['Outil de décompression', 'Désamorce deux fois plus vite'],
    night: ['Mode sombre', 'Éblouit moitié moins, [N] pour voir à travers la fumée'],
  },
  heads: ['Tendances', 'À voir aussi', 'Nos coups de cœur', 'Nouveautés'], buy: 'Acheter', cart: 'Ajouter au panier', ok: 'OK',
};

const de: Words = {
  title: NAME, intro: 'Ein Team legt die Zip-Bombe bei A oder B, das andere hält die Plätze oder entschärft sie. Mit [V] wechselst du jederzeit die Ansicht.',
  mates: 'Blau ▼ ist dein Team', foes: 'Rot ◆ ist der Gegner',
  eyes: '3D aus der Ich-Sicht', above: 'Von oben',
  parts: { maps: 'Karte', rules: 'Partie', animal: 'Tier', keys: 'Steuerung' }, chosen: 'Fertig',
  size: 'Teams', level: 'Computer', side: 'Zuerst', length: 'Sieg bei',
  easy: 'Leicht', normal: 'Normal', hard: 'Schwer', raid: 'Angriff', guard: 'Abwehr', versus: (n) => `${n} gegen ${n}`, rounds: (n) => `${n} Runden`,
  raidShort: 'Angriff', guardShort: 'Abwehr',
  maps: {
    shop: ['Produktseite', 'Klein und gleichmäßig, drei Wege'],
    beach: ['Strand-Hintergrund', 'Um die Felsen, mit einer Höhle, die sich gabelt'],
    retro: ['Alte Startseite', 'Sechs Felder, Tür an Tür, und ein langes Menü'],
    bistro: ['Food-Blog', 'Verwinkelt wie ein Rezept, mit Küche und Garten'],
    carousel: ['Karussell-Halle', 'Eine Halle, hohe Banner, schmale Gänge'],
  },
  you: 'Du', hero: (n) => `Deine Figur: ${n} (nur das Aussehen ist anders)`,
  keys: [['WASD', 'gehen'], ['Maus', 'zielen und schießen'], ['Rechtsklick', 'Zielfernrohr, Schalldämpfer, Dreierstoß, kurzer Wurf'], ['R', 'nachladen'], ['E', 'halten zum Legen oder Entschärfen, tippen zum Aufheben'], ['B', 'kaufen'], ['1 2 3 4', 'Waffen, nochmal 4 für das nächste Wurfgeschoss'], ['G', 'Hauptwaffe ablegen'], ['Leertaste', 'springen'], ['C', 'ducken'], ['Umschalt', 'leise gehen'], ['V', 'Ansicht'], ['M', 'Ton aus'], ['Tab', 'halten für die Punktetafel'], ['P', 'Pause']],
  pad: [['{lstick}', 'gehen, leicht drücken geht leise'], ['{rstick}', 'zielen'], ['{r2}', 'schießen'], ['{l2}', 'Zielfernrohr, Schalldämpfer, Dreierstoß, kurzer Wurf'], ['{west}', 'nachladen'], ['{north}', 'halten zum Legen oder Entschärfen, tippen zum Aufheben'], ['{l1} {r1}', 'Waffen'], ['{south}', 'springen'], ['{east}', 'ducken'], ['{up}', 'kaufen'], ['{down}', 'Hauptwaffe ablegen'], ['{right}', 'Ansicht'], ['{view}', 'halten für die Punktetafel'], ['{menu}', 'Pause']],
  thumbs: [['Linker Daumen', 'gehen, leicht drücken für lautlose Schritte'], ['Rechter Daumen', 'Ich-Sicht: ziehen zum Zielen, auf dem Ziel schießt es von selbst'], ['Rechter Daumen', 'von oben: ziehen zum Zielen und Schießen, loslassen zum Werfen'], ['Untere Reihe', 'Waffen, noch einmal für das nächste Wurfgerät'], ['Punktestand oben', 'halten für die Punktetafel']], quotes: ['„', '“'],
  aim: 'ZIELEN\nFEUERN', fire: 'FEUER', hop: 'Sprung', duck: 'Ducken', zoom: 'Zoom', hush: 'Leise', salvo: 'Salve', lob: 'Kurz', load: 'Laden', use: 'Nutzen', dark: 'Dunkel', view: 'Sicht', stop: 'Pause', store: 'Kaufen', lay: 'Ablegen', next: 'Nächster', fast: 'Schnell',
  shut: 'Schließen', autoFire: 'Automatisch feuern', sound: 'Ton', on: 'An', off: 'Aus', touchShop: 'Kaufen: Regal antippen', touchShelf: (s) => `${s}: antippen zum Kaufen`, seeing: (n) => `Du siehst: ${n}`,
  stage: 'Das Spiel', hall: 'Alle Spiele', broken: 'Lässt sich nicht öffnen', brokenWhy: 'In diesem Browser ist WebGL aus, deshalb geht 3D nicht. Nimm einen anderen Browser oder schalte in den Einstellungen die Hardwarebeschleunigung ein.',
  paused: 'Pause', resume: 'Weiter', toEyes: 'Zur Ich-Sicht wechseln', toAbove: 'Zur Ansicht von oben wechseln', quit: 'Neues Spiel', sens: 'Zieltempo', slower: 'Langsamer', faster: 'Schneller', again: 'Noch einmal',
  won: 'Gewonnen', lost: 'Verloren', score: (a, b) => `${a} zu ${b}`, ours: 'Dein Team', theirs: 'Gegner', kills: 'Treffer', deaths: 'Ausfälle', out: 'Am Boden',
  fps: (p, l, f, s) => `${p} Spieler  ${l}  ${f} FPS  Schärfe ${s} %`, rates: (n) => `Bildrate mit ${n} Spielern`, mean: 'Schnitt', low: 'Langsamstes 1 %',
  hp: 'Leben', armor: 'Weste', left: (n) => `noch ${n}`, bomb: 'Bombe', bombT: (n) => `Bombe ${n}`, over: 'Ende',
  stuck: 'Diese Seite reagiert nicht',
  youRaid: 'Du greifst an', youGuard: 'Du verteidigst', raidCarry: 'Du hast die Bombe. Geh zu A oder B und halte [E], um sie zu legen', raidEscort: 'Begleite den Bombenträger zu A oder B', guardJob: 'Halte A und B. Liegt die Bombe, halte [E], um sie zu entschärfen',
  swapped: (s) => `Seitenwechsel. ${s}`, round: (n) => `Runde ${n}`, go: 'Los', set: (s) => `Bombe liegt bei ${s}`, setRaid: 'Beschütze sie, bis sie entpackt ist', setGuard: (n) => `Entschärfe sie in ${n} Sekunden`,
  roundWon: 'Runde gewonnen', roundLost: 'Runde verloren', blast: 'Die Zip-Bombe ist explodiert', unplugged: 'Die Bombe ist entschärft', guardsDown: 'Die ganze Abwehr liegt am Boden', raidersDown: 'Der ganze Angriff liegt am Boden', time: 'Zeit abgelaufen, keine Bombe gelegt',
  head: 'Kopftreffer', quiet: ' (gedämpft)', burst: ' (Dreierstoß)', reload: 'Lädt nach', carrying: 'Du trägst die Bombe', hasTool: 'Entpack-Werkzeug', nightOn: 'Dunkelmodus an, [N] zum Ausschalten', nightOff: '[N] für den Dunkelmodus',
  down: 'Du bist bis zur nächsten Runde raus', watching: (n) => `Du siehst: ${n}. [Klick] wechselt, [F] halten spult vor`, plant: '[E] halten, um die Bombe zu legen', unplug: '[E] halten, um zu entschärfen', swap: (g) => `[E] zum Nehmen: ${g}`,
  shop: 'Kaufen: Zahl drücken und ein Regal wählen', shelf: (s) => `${s}: Zahl kauft, 0 geht zurück`, from: (n) => `ab ◆ ${n}`, have: 'Vorhanden', full: 'Voll', bag: (n) => `, du hast ${n}`, back: 'Zurück',
  padShop: 'Kaufen: {yes} öffnet ein Regal, {no} schließt den Laden', padShelf: (s) => `${s}: {yes} kauft, {no} geht zurück`,
  shelves: { pistols: 'Pistolen', shotguns: 'Flinten', smgs: 'MPs', rifles: 'Gewehre', snipers: 'Sniper', machine: 'Maschinengewehr', gear: 'Würfe und Ausrüstung' },
  goods: {
    hammer: ['DEL-Hammer', 'Trifft ganz nah, von hinten reicht ein Schlag'],
    popGun: ['Pop-up-Pistole', 'Großes Magazin, [Rechtsklick] für Dreierstöße'],
    pistol: ['Ping-Pistole', 'Genau, [Rechtsklick] für den Schalldämpfer'],
    tabGun: ['Tab-Pistole', 'Schaden und Tempo ausgewogen'],
    capsLock: ['Feststell-Pistole', 'Schwere Schüsse, starker Rückstoß'],
    cookieGun: ['Cookie-Pistole', 'Geht fast ganz durch Westen'],
    copyPaste: ['Kopier-Duo', `Eine in jeder Hand, ${mag('copyPaste')} Schuss`],
    spread: ['Einfüge-Flinte', 'Aus der Nähe reicht ein Schuss'],
    massMail: ['Serienmail-Flinte', 'Gedrückt halten für Dauerfeuer'],
    noTrace: ['Inkognito-MP', 'Immer lautlos'],
    spamGun: ['Spam-MP', 'Schießt schnell, streut in der Ferne'],
    refresher: ['F5-MP', 'Günstig und ruhig'],
    loader: ['Download-MP', 'Schwerere Schüsse, langsamer'],
    endless: ['Endlos-MP', `${mag('endless')} Schuss, schießt am schnellsten`],
    lagGun: ['Lag-Pistole', 'Kopftreffer sitzen immer, Treffer bremsen'],
    patcher: ['Patch-Gewehr', 'Sehr ruhig, [Rechtsklick] für den Schalldämpfer'],
    magnifier: ['Lupen-Gewehr', '[Rechtsklick] vergrößert'],
    searchBox: ['Suchleisten-Gewehr', '[Rechtsklick] vergrößert, am genauesten'],
    cursor: ['Cursor-Sniper', 'Leicht, du läufst schnell damit'],
    loadBeam: ['Ladebalken-Strahl', 'Lädt erst, dann reicht ein Schuss, auch durch Deckung'],
    crawler: ['Crawler-Sniper', 'Sniper mit Dauerfeuer, sehr schwer'],
    firewall: ['Firewall-Sniper', `Sniper mit Dauerfeuer, ${mag('firewall')} Schuss`],
    flooder: ['Flut-MG', `${mag('flooder')} Schuss ohne Nachladen`],
    errorNade: ['Fehler-Granate', `Explodiert ${String(FLY.fuse).replace('.', ',')} Sekunden nach dem Wurf`],
    whitePage: ['Weißbild-Blitz', 'Gegner, die ihn sehen, sehen nur Weiß'],
    mosaic: ['Pixelrauch', `Nimmt ${SMOKE.secs} Sekunden lang die Sicht`],
    pinMine: ['Angepinnter Post', 'Liegt am Boden und explodiert beim Drauftreten'],
    armor: ['Weste', '30 % weniger Schaden am Körper'],
    helmet: ['Weste und Helm', '30 % weniger Schaden an Kopf und Körper'],
    tool: ['Entpack-Werkzeug', 'Halbiert die Zeit zum Entschärfen'],
    night: ['Dunkelmodus', 'Blendet nur halb so lang, mit [N] siehst du durch Rauch'],
  },
  heads: ['Heute beliebt', 'Mehr davon', 'Unsere Tipps', 'Neu im Shop'], buy: 'Jetzt kaufen', cart: 'In den Warenkorb', ok: 'OK',
};

const pt: Words = {
  title: NAME, intro: 'Um time planta a bomba zip em A ou B, o outro defende os pontos ou desarma a bomba. Aperte [V] a qualquer momento para mudar a visão.',
  mates: '▼ azul é o seu time', foes: '◆ vermelho é o inimigo',
  eyes: '3D em primeira pessoa', above: 'Visto de cima',
  parts: { maps: 'Mapa', rules: 'Partida', animal: 'Animal', keys: 'Controles' }, chosen: 'Pronto',
  size: 'Times', level: 'Computador', side: 'Começar em', length: 'Vence com',
  easy: 'Fácil', normal: 'Normal', hard: 'Difícil', raid: 'Ataque', guard: 'Defesa', versus: (n) => `${n} contra ${n}`, rounds: (n) => `${n} rodadas`,
  raidShort: 'Ataque', guardShort: 'Defesa',
  maps: {
    shop: ['Página de produto', 'Pequeno e simétrico, três caminhos'],
    beach: ['Papel de parede de praia', 'Em volta das pedras, com uma caverna que se divide'],
    retro: ['Página inicial antiga', 'Seis células, porta com porta, e um menu comprido'],
    bistro: ['Blog de culinária', 'Cheio de curvas como uma receita, com cozinha e jardim'],
    carousel: ['Salão do carrossel', 'Um salão, banners altos, corredores estreitos'],
  },
  you: 'Você', hero: (n) => `Seu personagem: ${n} (só a aparência muda)`,
  keys: [['WASD', 'andar'], ['Mouse', 'mirar e atirar'], ['Botão direito', 'mira, silenciador, rajada, arremesso curto'], ['R', 'recarregar'], ['E', 'segure para plantar ou desarmar, toque para pegar uma arma'], ['B', 'comprar'], ['1 2 3 4', 'armas, 4 de novo para o próximo arremessável'], ['G', 'largar a arma principal'], ['Espaço', 'pular'], ['C', 'agachar'], ['Shift', 'andar sem barulho'], ['V', 'visão'], ['M', 'desligar o som'], ['Tab', 'segure para ver o placar'], ['P', 'pausa']],
  pad: [['{lstick}', 'andar, empurre de leve para não fazer barulho'], ['{rstick}', 'mirar'], ['{r2}', 'atirar'], ['{l2}', 'mira, silenciador, rajada, arremesso curto'], ['{west}', 'recarregar'], ['{north}', 'segure para plantar ou desarmar, toque para pegar uma arma'], ['{l1} {r1}', 'armas'], ['{south}', 'pular'], ['{east}', 'agachar'], ['{up}', 'comprar'], ['{down}', 'largar a arma principal'], ['{right}', 'visão'], ['{view}', 'segure para ver o placar'], ['{menu}', 'pausa']],
  thumbs: [['Polegar esquerdo', 'andar, de leve para não fazer barulho'], ['Polegar direito', 'primeira pessoa: arraste para mirar, atira sozinho no alvo'], ['Polegar direito', 'de cima: arraste para mirar e atirar, solte para lançar'], ['Fileira de baixo', 'armas, de novo para o próximo arremesso'], ['Placar no alto', 'segure para ver o placar']], quotes: ['“', '”'],
  aim: 'MIRAR\nATIRAR', fire: 'FOGO', hop: 'Pular', duck: 'Agachar', zoom: 'Luneta', hush: 'Silêncio', salvo: 'Rajada', lob: 'Curto', load: 'Recarga', use: 'Usar', dark: 'Escuro', view: 'Vista', stop: 'Pausa', store: 'Loja', lay: 'Largar', next: 'Próximo', fast: 'Rápido',
  shut: 'Fechar', autoFire: 'Tiro automático no alvo', sound: 'Som', on: 'Sim', off: 'Não', touchShop: 'Comprar: toque numa prateleira', touchShelf: (s) => `${s}: toque para comprar`, seeing: (n) => `Assistindo: ${n}`,
  stage: 'O jogo', hall: 'Todos os jogos', broken: 'Não foi possível abrir', brokenWhy: 'O WebGL está desligado neste navegador, então o 3D não aparece. Tente outro navegador ou ligue a aceleração de hardware nas configurações.',
  paused: 'Pausa', resume: 'Continuar', toEyes: 'Mudar para primeira pessoa', toAbove: 'Mudar para a visão de cima', quit: 'Nova partida', sens: 'Velocidade da mira', slower: 'Mais lento', faster: 'Mais rápido', again: 'Jogar de novo',
  won: 'Vocês venceram', lost: 'Vocês perderam', score: (a, b) => `${a} a ${b}`, ours: 'Seu time', theirs: 'Inimigos', kills: 'Abates', deaths: 'Quedas', out: 'No chão',
  fps: (p, l, f, s) => `${p} jogadores  ${l}  ${f} fps  nitidez ${s}%`, rates: (n) => `Quadros por segundo com ${n} jogadores`, mean: 'Média', low: '1% mais lentos',
  hp: 'Vida', armor: 'Colete', left: (n) => `restam ${n}`, bomb: 'Bomba', bombT: (n) => `Bomba ${n}`, over: 'Fim',
  stuck: 'Esta página não está respondendo',
  youRaid: 'Você ataca', youGuard: 'Você defende', raidCarry: 'A bomba está com você. Vá até A ou B e segure [E] para plantar', raidEscort: 'Escolte quem leva a bomba até A ou B', guardJob: 'Defenda A e B. Com a bomba plantada, segure [E] para desarmar',
  swapped: (s) => `Troca de lado. ${s}`, round: (n) => `Rodada ${n}`, go: 'Valendo', set: (s) => `Bomba plantada em ${s}`, setRaid: 'Proteja a bomba até terminar de descompactar', setGuard: (n) => `Desarme em ${n} segundos`,
  roundWon: 'Rodada vencida', roundLost: 'Rodada perdida', blast: 'A bomba zip explodiu', unplugged: 'A bomba foi desarmada', guardsDown: 'Toda a defesa caiu', raidersDown: 'Todo o ataque caiu', time: 'O tempo acabou sem bomba plantada',
  head: 'Na cabeça', quiet: ' (silenciada)', burst: ' (rajada)', reload: 'Recarregando', carrying: 'Você leva a bomba', hasTool: 'Ferramenta de extração', nightOn: 'Modo escuro ligado, [N] desliga', nightOff: '[N] liga o modo escuro',
  down: 'Você caiu e volta na próxima rodada', watching: (n) => `Assistindo: ${n}. [Clique] para trocar, segure [F] para acelerar`, plant: 'Segure [E] para plantar a bomba', unplug: 'Segure [E] para desarmar', swap: (g) => `[E] para pegar: ${g}`,
  shop: 'Comprar: aperte um número para escolher', shelf: (s) => `${s}: um número compra, 0 volta`, from: (n) => `a partir de ◆ ${n}`, have: 'Já tem', full: 'Cheio', bag: (n) => `, você tem ${n}`, back: 'Voltar',
  padShop: 'Comprar: {yes} abre uma prateleira, {no} fecha a loja', padShelf: (s) => `${s}: {yes} compra, {no} volta`,
  shelves: { pistols: 'Pistolas', shotguns: 'Espingardas', smgs: 'SMGs', rifles: 'Fuzis', snipers: 'Snipers', machine: 'Metralhadora', gear: 'Arremessáveis e itens' },
  goods: {
    hammer: ['Martelo DEL', 'Varre de perto, pelas costas basta um golpe'],
    popGun: ['Pistola pop-up', 'Pente grande, [botão direito] para rajada'],
    pistol: ['Pistola Ping', 'Precisa, [botão direito] para o silenciador'],
    tabGun: ['Pistola de aba', 'Dano e velocidade equilibrados'],
    capsLock: ['Pistola Caps Lock', 'Tiros pesados, muito coice'],
    cookieGun: ['Pistola cookie', 'Quase ignora o colete'],
    copyPaste: ['Dupla copiar e colar', `Uma em cada mão, ${mag('copyPaste')} tiros`],
    spread: ['Escopeta de colar', 'De perto, um tiro basta'],
    massMail: ['Escopeta de mala direta', 'Segure para continuar atirando'],
    noTrace: ['SMG anônima', 'Sempre silenciosa'],
    spamGun: ['SMG de spam', 'Atira rápido, espalha de longe'],
    refresher: ['SMG F5', 'Barata e estável'],
    loader: ['SMG de download', 'Tiros mais pesados, mais lenta'],
    endless: ['SMG infinita', `${mag('endless')} tiros, a que atira mais rápido`],
    lagGun: ['Arma de lag', 'Na cabeça sempre derruba, e deixa lento'],
    patcher: ['Fuzil de patch', 'Muito estável, [botão direito] para o silenciador'],
    magnifier: ['Fuzil lupa', '[Botão direito] aproxima'],
    searchBox: ['Fuzil barra de busca', '[Botão direito] aproxima, o mais preciso'],
    cursor: ['Sniper cursor', 'Leve, dá para correr rápido'],
    loadBeam: ['Raio de carregamento', 'Carrega antes, um tiro basta, até através de proteções'],
    crawler: ['Sniper rastreador', 'Sniper automático, muito pesado'],
    firewall: ['Sniper firewall', `Sniper automático, ${mag('firewall')} tiros`],
    flooder: ['Metralhadora flood', `${mag('flooder')} tiros sem recarregar`],
    errorNade: ['Granada de erro', `Explode ${String(FLY.fuse).replace('.', ',')} segundo depois do arremesso`],
    whitePage: ['Flash de tela branca', 'Inimigos que olham só veem branco'],
    mosaic: ['Fumaça pixelada', `Tapa a visão por ${SMOKE.secs} segundos`],
    pinMine: ['Post fixado', 'Fica no chão e explode quando pisam'],
    armor: ['Colete', '30% menos dano no corpo'],
    helmet: ['Colete e capacete', '30% menos dano na cabeça e no corpo'],
    tool: ['Ferramenta de extração', 'Desarma na metade do tempo'],
    night: ['Modo escuro', 'Tela branca dura metade, [N] vê através da fumaça'],
  },
  heads: ['Em alta hoje', 'Relacionados', 'Escolhas da equipe', 'Novidades'], buy: 'Comprar', cart: 'Pôr no carrinho', ok: 'OK',
};

export const ALL = { zh, en, fr, de, pt };
export type Lang = keyof typeof ALL;
// Tools that run without a page get Chinese.
const said = typeof document === 'undefined' ? 'zh' : document.documentElement.lang.slice(0, 2).toLowerCase();
export const LANG: Lang = said in ALL ? (said as Lang) : 'en';
/** The words of the page. */
export const S: Words = ALL[LANG];
/** What can be bought, and the shelves, in the language of the page. */
export const T: Goods = S.goods;
export const SHELF: Record<Shelf, string> = S.shelves;
const BUTTONS: Record<string, string> = { V: 'right', N: 'left', E: 'north', F: 'east', 点鼠标: 'south', Click: 'south', Clic: 'south', Klick: 'south', Clique: 'south' };
/** The same line for a gamepad, with its buttons as `Pad.fill` wants them. Whatever is left is the right mouse button. */
export const forPad = (s: string): string => s.replace(/\[(.+?)\]/g, (_, k: string) => `{${BUTTONS[k] ?? 'l2'}}`);
/** The same for two thumbs, with what stands on the buttons. `right` is what the right mouse button would do. */
export const forTouch = (s: string, right = S.zoom): string => s.replace(/\[(.+?)\]/g, (_, k: string) => S.quotes.join({ right: S.view, left: S.dark, north: S.use, east: S.fast, south: S.next }[BUTTONS[k]] ?? right));
export const plain = (s: string): string => s.replace(/[[\]]/g, '');
export const heroName = (id: HeroId): string => HERO_WORDS[LANG][id][0];
