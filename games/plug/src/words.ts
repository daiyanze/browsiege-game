// Every word of the game, in the five languages of the website. The page's own `lang` picks one.
import { HERO_WORDS } from '../../../shared/content/words';
import type { Change, HeroId, PluginId, Role } from './data';

type Skills = [passive: string, one: [string, string], two: [string, string], ult: [string, string]];
export interface Words {
  title: string; intro: string; start: string; hall: string; soundOff: string; soundOn: string; paused: string; resume: string; anew: string; change: string; again: string; pause: string;
  pick: string; pickSub: string; level: string; levels: [string, string, string]; go: string; roles: Record<Role, string>; always: string; from: string;
  /** What the keys do, each after its key. */
  move: string; hit: string; skill: string; ult: string; shop: string; home: string; call: string; aim: string; touch: string;
  how: [string, string, string, string];
  you: string; blue: string; orange: string; boss: string; floor: [string, string, string, string]; labels: string[];
  calls: { come: string; back: string; boss: string }; said: { come: string; back: string; boss: string };
  /** The line under the strip. */
  line: Record<'first' | 'free' | 'pulling' | 'open' | 'ours' | 'homing' | 'bought' | 'shot' | 'low' | 'cover' | 'shield' | 'fold' | 'perk', string>; back(n: number): string;
  big: Record<'wave' | 'soon' | 'boss' | 'bossWon' | 'bossLost' | 'turn' | 'late' | 'final' | 'ult' | 'opened' | 'oursOpen' | 'shut' | 'oursShut', string>; small: Partial<Record<'wave' | 'boss' | 'bossWon' | 'bossLost' | 'late' | 'final' | 'opened' | 'oursOpen' | 'plugged', string>>;
  tower(ours: boolean): string; pulled(ours: boolean): string; streak(name: string, n: number): string; lanes: [string, string, string];
  shopTitle: string; shopSub: string; bytes: string; buy: string; better: string; full: string; most: string; dear(n: number): string; sell: string; close: string; have: string; wait: string; good: string;
  perk: string; changes: Record<Change, string>;
  won: string; lost: string; story(won: boolean, min: string, a: number, b: number): string; table: [string, string, string, string]; none: string;
  names: Record<HeroId, string>; skills: Record<HeroId, Skills>; plugins: Record<PluginId, [string, string]>;
}
/** The name outside of Chinese. It stands here only. */
const NAME = 'Pull the Plug';
const names = (l: keyof typeof HERO_WORDS) => Object.fromEntries(Object.entries(HERO_WORDS[l]).map(([k, v]) => [k, v[0]])) as Record<HeroId, string>;

const zh: Words = {
  title: '拔网线', intro: '五对五。带着小弹窗推倒防火墙，拔掉对面主机的电源。', start: '开始', hall: '返回列表', soundOff: '关声音', soundOn: '开声音', paused: '暂停', resume: '继续', anew: '重新开始', change: '换角色', again: '再来一局', pause: '暂停',
  pick: '选一个角色', pickSub: '其余九个由电脑玩：四个帮你，五个对付你。', level: '对手', levels: ['轻松', '普通', '困难'], go: '出发', roles: { front: '前排', fight: '战士', shoot: '射手', mage: '法师', help: '辅助' }, always: '一直有效', from: '5 级学会',
  move: '走', hit: '攻击', skill: '技能', ult: '大招', shop: '商店', home: '回家', call: '喊队友', aim: '瞄准', touch: '左手拖动走路，右手按攻击和技能。轻点技能自动瞄准，按住拖动自己瞄准。',
  how: ['跟着蓝色小弹窗走，防火墙先打它们。', '一路的防火墙全拆掉，站到插头旁 3 秒，把它拔掉。', '拔掉一个插头就能打主机。打到蓝屏，再站到旁边拔总电源。', '打赢赚字节，在商店买插件，回家装上。'],
  you: '你', blue: '蓝队', orange: '橙队', boss: '系统更新', floor: ['评论', '评论', '首页', '首页'], labels: ['限时秒杀', '第一名', '免费领取', '沙发', '最后一天', '路过'],
  calls: { come: '集合', back: '撤退', boss: '打首领' }, said: { come: '到我这里集合！', back: '先撤！', boss: '去打首领！' },
  line: { first: '跟着蓝色小弹窗，去拆橙队外面的防火墙', free: '防火墙没了，站到插头旁 3 秒把它拔掉', pulling: '正在拔，别动', open: '橙队主机蓝屏了，站到旁边拔总电源！', ours: '我们的主机蓝屏了，快赶走来拔电源的！', homing: '正在回家，别动', bought: '插件买好了，回家装上', shot: '防火墙在打你，往后退！', low: '血不多了，回家恢复', cover: '等小弹窗先进去，防火墙先打它们', shield: '先拔掉一个插头，才能打主机', fold: '折叠内容里，外面的人看不见你', perk: '选一个加强' }, back: (n) => `${n} 秒后回来`,
  big: { wave: '小弹窗出发了', soon: '首领 20 秒后出现', boss: '首领“系统更新”来了', bossWon: '橙队防火墙正在重启', bossLost: '我们的防火墙正在重启', turn: '滚动条换方向了', late: '网速加快', final: '服务器要关了', ult: '学会大招了', opened: '橙队主机蓝屏了', oursOpen: '我们的主机蓝屏了', shut: '橙队主机重启好了', oursShut: '主机救回来了' }, small: { wave: '跟着它们一起推', boss: '打赢它，对面防火墙停 15 秒', bossWon: '15 秒内不会还手，快推！', bossLost: '守住 15 秒！', late: '小弹窗越来越强', final: '两边主机都在掉血，先撑不住的输', opened: '站到旁边 3 秒，拔掉总电源', oursOpen: '赶走拔电源的人', plugged: '这一路的小弹窗变强了' },
  tower: (o) => (o ? '我们丢了一座防火墙' : '拆掉一座防火墙'), pulled: (o) => (o ? '我们的插头被拔了' : '拔掉一个插头'), streak: (n, k) => `${n} 连赢 ${k} 次`, lanes: ['上路', '中路', '下路'],
  shopTitle: '插件商店', shopSub: '逛商店时比赛暂停', bytes: '字节', buy: '买下', better: '升级', full: '最多装 4 个', most: '已满级', dear: (n) => `还差 ${n}`, sell: '卖掉', close: '关上', have: '已装', wait: '回家装上', good: '适合你',
  perk: '选一个加强', changes: { cd: '冷却缩短 28%', dmg: '效果提高 35%', wide: '范围扩大 32%', long: '时间延长 45%', more: '次数加三分之一', far: '距离加长 35%' },
  won: '拔掉了！', lost: '被拔了', story: (w, m, a, b) => `${w ? '橙队' : '蓝队'}掉线了。打了 ${m}，比分 ${a} 比 ${b}。`, table: ['击败', '掉线', '助攻', '伤害'], none: '还没买插件',
  names: names('zh'),
  skills: {
    elephant: ['4 秒没挨打，就会慢慢回血。', ['吸尘器', '卷起面前的敌人，甩到身后。'], ['工具栏', '立起一排工具栏，敌人过不去，3 秒后消失。'], ['跺脚', '震晕身边一圈敌人。']],
    turtle: ['站着不动时，防御变高。', ['冲壳', '缩进壳里往前冲，撞晕第一个敌人。'], ['分担', '替附近队友挨一部分伤害。'], ['防护罩', '附近队友受到的伤害少四成多，持续 4 秒。']],
    badger: ['血越少，打得越疼。', ['重锤', '砸面前一片，让敌人变慢。'], ['打洞', '钻到地下往前冲，能穿墙，途中打不着。'], ['连砸', '一边走一边连砸五下。']],
    croc: ['咬残血的对手会回血。', ['咬住', '扑过去咬住一个对手，拖着走。'], ['甩尾', '甩中身边一圈敌人，让他们变慢。'], ['大口', '一口咬下面前一片，咬到多少回多少血。']],
    penguin: ['每第四下攻击会多弹一个敌人。', ['关闭按钮', '扔出关闭按钮，在三个敌人之间弹。'], ['滑行', '滑出一段，之后走得更快。'], ['冰道', '往前铺一条冰，站在上面的敌人变慢、掉血。']],
    flamingo: ['一直打同一个目标，越打越快。', ['摆拍', '站着不动时射得更快更远，一走就停。'], ['跳开', '跳出一段，下一次攻击更疼。'], ['闪光灯', '停下来蓄力，射出一道很长的光。']],
    octopus: ['放完技能，下一次攻击同时打三个目标。', ['墨水', '泼一滩墨水，站在里面会掉血、变慢。'], ['八只手', '连续抽打附近的敌人八下。'], ['漩涡', '把一片敌人往中间拉。']],
    fox: ['技能打中对手，会偷到字节。', ['钓鱼邮件', '放一封邮件，敌人踩上就炸，还会晕。最多三封。'], ['替身', '留下一个假的自己，真的隐身溜走。'], ['群发垃圾', '往一片地方连着扔 16 封邮件。']],
    bee: ['附近的队友走得更快。', ['送蜜', '飞到队友身边，两个人都得到护盾。'], ['蜂蜜', '泼一滩蜂蜜，敌人变慢、掉血。'], ['蜂群', '一群蜜蜂围着队友转，蜇靠近的敌人。']],
    capybara: ['被晕、被减速的时间更短。', ['加载中', '加载圈转满后，给周围的队友回血。'], ['泡泡', '推开身边的敌人，让他们变慢。'], ['温泉', '挖一池温泉，队友泡在里面一直回血。']],
  },
  plugins: {
    double: ['双击', '攻击 +{}'], boost: ['加速器', '攻击速度 +{}'], cache: ['大缓存', '最多血量 +{}'], virus: ['杀毒软件', '防御 +{}'], compute: ['算力', '技能效果 +{}'], saver: ['省电模式', '技能冷却 -{}'], shortcut: ['快捷方式', '走路速度 +{}'], autosave: ['自动保存', '每秒回血 +{}'],
    download: ['下载器', '攻击回血，伤害的 {}'], backup: ['云备份', '血少时得到护盾 {}，每分钟一次'], adblock: ['广告拦截', '小弹窗和防火墙的伤害 -{}'], cleaner: ['清理大师', '对小弹窗和野怪伤害 +{}'], crack: ['破解器', '对防火墙和主机伤害 +{}'], lag: ['卡顿', '攻击让对手变慢 {}'], echo: ['回声', '把挨的攻击弹回 {}'], pierce: ['穿透', '无视对手防御的 {}'],
  },
};
const en: Words = {
  title: NAME, intro: 'Five against five. Push with your popups, break the firewalls and pull the plug on the other computer.', start: 'Play', hall: 'All games', soundOff: 'Sound off', soundOn: 'Sound on', paused: 'Paused', resume: 'Continue', anew: 'Start over', change: 'Other animal', again: 'Play again', pause: 'Pause',
  pick: 'Pick an animal', pickSub: 'The computer plays the other nine: four with you, five against you.', level: 'Opponents', levels: ['Easy', 'Normal', 'Hard'], go: 'Go', roles: { front: 'Tank', fight: 'Fighter', shoot: 'Shooter', mage: 'Mage', help: 'Support' }, always: 'Always on', from: 'From level 5',
  move: 'Walk', hit: 'Attack', skill: 'Skills', ult: 'Big skill', shop: 'Shop', home: 'Go home', call: 'Call the team', aim: 'Aim', touch: 'Drag on the left to walk, attack and use skills on the right. Tap a skill to aim by itself, hold and drag to aim it yourself.',
  how: ['Walk with the blue popups. Firewalls shoot at them first.', 'Once a lane has no firewalls, stand by the plug for 3 seconds to pull it.', 'One plug out, and the computer can be hurt. At the blue screen, stand by it and pull the main plug.', 'Earn bytes, buy plug-ins in the shop and go home to install them.'],
  you: 'You', blue: 'Blue', orange: 'Orange', boss: 'System update', floor: ['Comments', 'Comments', 'Home', 'Home'], labels: ['Flash sale', 'First!', 'Free gift', 'Me too', 'Last day', 'Just passing'],
  calls: { come: 'Gather', back: 'Retreat', boss: 'Boss' }, said: { come: 'Gather around me!', back: 'Fall back!', boss: 'Let’s take the boss!' },
  line: { first: 'Follow the blue popups to the first orange firewall', free: 'No firewalls left here: stand by the plug for 3 seconds', pulling: 'Pulling. Don’t move', open: 'Orange has a blue screen: stand by it and pull the main plug!', ours: 'Our computer has a blue screen. Keep them away from it!', homing: 'Going home. Don’t move', bought: 'Bought. Go home to install it', shot: 'The firewall is shooting at you. Step back!', low: 'Low health. Go home to recover', cover: 'Let the popups go in first, firewalls shoot at them', shield: 'Pull one plug before you attack the computer', fold: 'Nobody outside sees you in folded text', perk: 'Pick an upgrade' }, back: (n) => `Back in ${n}`,
  big: { wave: 'The popups are on their way', soon: 'The boss comes in 20 seconds', boss: 'The boss is here: System update', bossWon: 'Orange firewalls are restarting', bossLost: 'Our firewalls are restarting', turn: 'The scrollbar has turned', late: 'Faster connection', final: 'The server is closing', ult: 'Big skill unlocked', opened: 'Orange has a blue screen', oursOpen: 'We have a blue screen', shut: 'Orange has restarted', oursShut: 'Our computer is saved' }, small: { wave: 'Push together with them', boss: 'Beat it and the other firewalls stop for 15 seconds', bossWon: 'They can’t shoot for 15 seconds. Push!', bossLost: 'Hold out for 15 seconds!', late: 'Popups grow stronger and stronger', final: 'Both computers lose health. The first to go loses', opened: 'Stand by it for 3 seconds to pull the main plug', oursOpen: 'Drive away whoever pulls the plug', plugged: 'Popups in this lane are stronger now' },
  tower: (o) => (o ? 'We lost a firewall' : 'Firewall down'), pulled: (o) => (o ? 'They pulled one of our plugs' : 'Plug pulled'), streak: (n, k) => `${n}: ${k} in a row`, lanes: ['Top lane', 'Middle lane', 'Bottom lane'],
  shopTitle: 'Plug-in shop', shopSub: 'The match waits while you shop', bytes: 'bytes', buy: 'Buy', better: 'Upgrade', full: 'Only 4 fit', most: 'Highest level', dear: (n) => `${n} more needed`, sell: 'Sell', close: 'Close', have: 'Installed', wait: 'Go home to install', good: 'Good for you',
  perk: 'Pick an upgrade', changes: { cd: 'ready 28% sooner', dmg: '35% stronger', wide: '32% wider', long: 'lasts 45% longer', more: 'a third more often', far: 'reaches 35% further' },
  won: 'Unplugged!', lost: 'Unplugged', story: (w, m, a, b) => `${w ? 'Orange' : 'Blue'} went offline after ${m}. Score ${a} to ${b}.`, table: ['Beaten', 'Offline', 'Helped', 'Damage'], none: 'No plug-ins yet',
  names: names('en'),
  skills: {
    elephant: ['Heals slowly after 4 seconds without a hit.', ['Vacuum', 'Grabs an enemy in front and throws it behind you.'], ['Toolbar', 'Puts up a row of tools that enemies can’t pass for 3 seconds.'], ['Stomp', 'Stuns every enemy around you.']],
    turtle: ['Tougher while standing still.', ['Shell slide', 'Slides ahead and stuns the first enemy it hits.'], ['Share', 'Takes a part of the damage for friends nearby.'], ['Safe mode', 'Friends nearby take over 40% less damage for 4 seconds.']],
    badger: ['The less health, the harder it hits.', ['Hammer', 'Smashes the ground in front and slows enemies.'], ['Dig', 'Dives ahead under the ground, even through walls. Nothing can hit it.'], ['Hammer time', 'Five smashes in a row while walking.']],
    croc: ['Heals when it bites weak opponents.', ['Hold on', 'Jumps at an opponent, bites and drags it along.'], ['Tail', 'Hits everyone around and slows them.'], ['Big bite', 'Bites everything in front and heals from it.']],
    penguin: ['Every fourth attack jumps to one more enemy.', ['Close button', 'Throws a close button that bounces between three enemies.'], ['Slide', 'Slides ahead, then walks faster.'], ['Ice lane', 'Lays ice ahead that slows and hurts enemies.']],
    flamingo: ['Attacks faster and faster on the same target.', ['Pose', 'Shoots faster and further while standing still.'], ['Hop', 'Hops away. The next attack hurts more.'], ['Flash', 'Stops, charges and fires a very long beam.']],
    octopus: ['After a skill, the next attack hits three targets.', ['Ink', 'A puddle that slows and hurts whoever stands in it.'], ['Eight arms', 'Eight quick hits on enemies nearby.'], ['Whirlpool', 'Pulls everyone in an area to its middle.']],
    fox: ['Skills that hit opponents steal bytes.', ['Phishing mail', 'A mail that blows up and stuns when stepped on. Up to three.'], ['Double', 'Leaves a false fox behind and slips away unseen.'], ['Spam', 'Throws 16 mails at one area.']],
    bee: ['Friends nearby walk faster.', ['Delivery', 'Flies to a friend. Both get a shield.'], ['Honey', 'A puddle of honey that slows and hurts enemies.'], ['Swarm', 'Bees circle a friend and sting whoever comes close.']],
    capybara: ['Stuns and slows wear off sooner.', ['Loading', 'Heals friends around once the circle is full.'], ['Bubble', 'Pushes enemies away and slows them.'], ['Hot spring', 'A pool that keeps healing friends in it.']],
  },
  plugins: {
    double: ['Double-click', 'Attack +{}'], boost: ['Booster', 'Attack speed +{}'], cache: ['Big cache', 'Health +{}'], virus: ['Antivirus', 'Armor +{}'], compute: ['Computing power', 'Skills +{}'], saver: ['Power saver', 'Skill wait -{}'], shortcut: ['Shortcut', 'Walking speed +{}'], autosave: ['Autosave', 'Heals {} a second'],
    download: ['Downloader', 'Attacks heal {} of their damage'], backup: ['Cloud backup', 'Shield of {} at low health, once a minute'], adblock: ['Ad blocker', 'Damage from popups and firewalls -{}'], cleaner: ['Cleaner', 'Damage to popups and monsters +{}'], crack: ['Cracker', 'Damage to firewalls and computer +{}'], lag: ['Lag', 'Attacks slow by {}'], echo: ['Echo', 'Returns {} of attacks'], pierce: ['Bypass', 'Ignores {} of armor'],
  },
};
const fr: Words = {
  title: NAME, intro: 'Cinq contre cinq. Avancez avec vos pop-up, détruisez les pare-feu et débranchez l’ordinateur adverse.', start: 'Jouer', hall: 'Tous les jeux', soundOff: 'Couper le son', soundOn: 'Mettre le son', paused: 'Pause', resume: 'Continuer', anew: 'Recommencer', change: 'Autre animal', again: 'Rejouer', pause: 'Pause',
  pick: 'Choisissez un animal', pickSub: 'L’ordinateur joue les neuf autres : quatre avec vous, cinq contre vous.', level: 'Adversaires', levels: ['Facile', 'Normal', 'Difficile'], go: 'C’est parti', roles: { front: 'Rempart', fight: 'Combattant', shoot: 'Tireur', mage: 'Mage', help: 'Soutien' }, always: 'Toujours actif', from: 'Dès le niveau 5',
  move: 'Marcher', hit: 'Attaquer', skill: 'Techniques', ult: 'Grande technique', shop: 'Boutique', home: 'Rentrer', call: 'Appeler l’équipe', aim: 'Viser', touch: 'Glissez à gauche pour marcher, attaquez à droite. Touchez une technique pour viser tout seul, maintenez et glissez pour viser vous-même.',
  how: ['Avancez avec les pop-up bleus : les pare-feu les visent d’abord.', 'Quand une voie n’a plus de pare-feu, restez 3 secondes près de la prise pour la débrancher.', 'Une prise en moins, et l’ordinateur devient vulnérable. À l’écran bleu, débranchez la prise principale.', 'Gagnez des octets, achetez des extensions et rentrez les installer.'],
  you: 'Vous', blue: 'Bleus', orange: 'Orange', boss: 'Mise à jour', floor: ['Avis', 'Avis', 'Accueil', 'Accueil'], labels: ['Vente flash', 'Premier !', 'Gratuit', 'Moi aussi', 'Dernier jour', 'Je passe'],
  calls: { come: 'Ici', back: 'Repli', boss: 'Boss' }, said: { come: 'Tous avec moi !', back: 'On se replie !', boss: 'On prend le boss !' },
  line: { first: 'Suivez les pop-up bleus jusqu’au premier pare-feu orange', free: 'Plus de pare-feu ici : restez 3 secondes près de la prise', pulling: 'Vous débranchez. Ne bougez pas', open: 'Écran bleu chez les orange : débranchez la prise principale !', ours: 'Écran bleu chez nous. Chassez-les de l’ordinateur !', homing: 'Retour. Ne bougez pas', bought: 'Acheté. Rentrez pour l’installer', shot: 'Le pare-feu vous vise. Reculez !', low: 'Peu de vie. Rentrez vous soigner', cover: 'Laissez passer les pop-up, le pare-feu les vise d’abord', shield: 'Débranchez une prise avant d’attaquer l’ordinateur', fold: 'Dans le texte replié, personne ne vous voit', perk: 'Choisissez une amélioration' }, back: (n) => `Retour dans ${n} s`,
  big: { wave: 'Les pop-up sont en route', soon: 'Le boss arrive dans 20 secondes', boss: 'Le boss est là : Mise à jour', bossWon: 'Les pare-feu orange redémarrent', bossLost: 'Nos pare-feu redémarrent', turn: 'La barre a changé de sens', late: 'Connexion plus rapide', final: 'Le serveur va fermer', ult: 'Grande technique apprise', opened: 'Écran bleu chez les orange', oursOpen: 'Écran bleu chez nous', shut: 'Les orange ont redémarré', oursShut: 'Notre ordinateur est sauvé' }, small: { wave: 'Avancez avec eux', boss: 'Battez-le : les pare-feu adverses s’arrêtent 15 secondes', bossWon: '15 secondes sans riposte. Foncez !', bossLost: 'Tenez 15 secondes !', late: 'Les pop-up sont de plus en plus forts', final: 'Les deux ordinateurs perdent de la vie. Le premier à céder perd', opened: 'Restez 3 secondes à côté pour débrancher', oursOpen: 'Chassez celui qui débranche', plugged: 'Les pop-up de cette voie sont plus forts' },
  tower: (o) => (o ? 'Nous perdons un pare-feu' : 'Pare-feu détruit'), pulled: (o) => (o ? 'Une de nos prises est débranchée' : 'Prise débranchée'), streak: (n, k) => `${n} : ${k} d’affilée`, lanes: ['Voie du haut', 'Voie du milieu', 'Voie du bas'],
  shopTitle: 'Extensions', shopSub: 'Le match attend pendant vos achats', bytes: 'octets', buy: 'Acheter', better: 'Améliorer', full: '4 au maximum', most: 'Niveau maximal', dear: (n) => `Il manque ${n}`, sell: 'Vendre', close: 'Fermer', have: 'Installées', wait: 'Rentrez pour installer', good: 'Pour vous',
  perk: 'Choisissez une amélioration', changes: { cd: 'prête 28 % plus tôt', dmg: '35 % plus forte', wide: '32 % plus large', long: 'dure 45 % de plus', more: 'un tiers de coups en plus', far: 'porte 35 % plus loin' },
  won: 'Débranché !', lost: 'Débranchés', story: (w, m, a, b) => `Les ${w ? 'orange' : 'bleus'} sont hors ligne après ${m}. Score : ${a} à ${b}.`, table: ['Battus', 'Tombé', 'Aides', 'Dégâts'], none: 'Pas encore d’extension',
  names: names('fr'),
  skills: {
    elephant: ['Se soigne après 4 secondes sans coup.', ['Aspirateur', 'Attrape un ennemi devant et le jette derrière.'], ['Barre d’outils', 'Dresse un mur que les ennemis ne passent pas pendant 3 secondes.'], ['Coup de pied', 'Étourdit tous les ennemis autour.']],
    turtle: ['Plus solide à l’arrêt.', ['Glissade', 'Fonce dans sa carapace et étourdit le premier ennemi.'], ['Partage', 'Prend une part des dégâts des amis proches.'], ['Mode sans échec', 'Les amis proches subissent 40 % de dégâts en moins pendant 4 secondes.']],
    badger: ['Moins il a de vie, plus il frappe fort.', ['Marteau', 'Frappe devant et ralentit.'], ['Tunnel', 'Fonce sous terre, même à travers les murs. Rien ne le touche.'], ['Marteau fou', 'Cinq coups de suite en marchant.']],
    croc: ['Se soigne en mordant les adversaires affaiblis.', ['Mâchoire', 'Saute sur un adversaire, le mord et le traîne.'], ['Queue', 'Frappe tout autour et ralentit.'], ['Grande bouchée', 'Mord tout ce qui est devant et se soigne.']],
    penguin: ['Une attaque sur quatre rebondit une fois.', ['Bouton fermer', 'Lance un bouton qui rebondit entre trois ennemis.'], ['Glisse', 'Glisse, puis marche plus vite.'], ['Voie de glace', 'Pose de la glace qui ralentit et blesse.']],
    flamingo: ['Tire de plus en plus vite sur la même cible.', ['Pose', 'À l’arrêt, tire plus vite et plus loin.'], ['Saut', 'Saute plus loin. L’attaque suivante fait plus mal.'], ['Flash', 'S’arrête, charge et tire un très long rayon.']],
    octopus: ['Après une technique, l’attaque suivante touche trois cibles.', ['Encre', 'Une flaque qui ralentit et blesse.'], ['Huit bras', 'Huit coups rapides sur les ennemis proches.'], ['Tourbillon', 'Attire tout le monde vers le centre.']],
    fox: ['Ses techniques volent des octets aux adversaires.', ['Mail piégé', 'Explose et étourdit quand on marche dessus. Trois au plus.'], ['Double', 'Laisse un faux renard et s’éclipse, invisible.'], ['Spam', 'Lance 16 mails sur une zone.']],
    bee: ['Les amis proches marchent plus vite.', ['Livraison', 'Vole vers un ami. Un bouclier pour les deux.'], ['Miel', 'Une flaque de miel qui ralentit et blesse.'], ['Essaim', 'Des abeilles tournent autour d’un ami et piquent.']],
    capybara: ['Étourdi et ralenti moins longtemps.', ['Chargement', 'Soigne les amis autour quand l’anneau est plein.'], ['Bulle', 'Repousse et ralentit les ennemis.'], ['Source chaude', 'Un bassin qui soigne les amis.']],
  },
  plugins: {
    double: ['Double-clic', 'Attaque +{}'], boost: ['Accélérateur', 'Vitesse d’attaque +{}'], cache: ['Grand cache', 'Vie +{}'], virus: ['Antivirus', 'Armure +{}'], compute: ['Calcul', 'Techniques +{}'], saver: ['Éco d’énergie', 'Attente des techniques -{}'], shortcut: ['Raccourci', 'Vitesse de marche +{}'], autosave: ['Autosauvegarde', 'Soigne {} par seconde'],
    download: ['Téléchargeur', 'Les attaques soignent {} des dégâts'], backup: ['Sauvegarde', 'Bouclier de {} quand la vie baisse, une fois par minute'], adblock: ['Antipub', 'Dégâts des pop-up et pare-feu -{}'], cleaner: ['Nettoyeur', 'Dégâts aux pop-up et monstres +{}'], crack: ['Craqueur', 'Dégâts aux pare-feu et à l’ordinateur +{}'], lag: ['Latence', 'Les attaques ralentissent de {}'], echo: ['Écho', 'Renvoie {} des attaques'], pierce: ['Contournement', 'Ignore {} de l’armure'],
  },
};
const de: Words = {
  title: NAME, intro: 'Fünf gegen fünf. Rück mit deinen Pop-ups vor, brich die Firewalls und zieh dem anderen Rechner den Stecker.', start: 'Spielen', hall: 'Alle Spiele', soundOff: 'Ton aus', soundOn: 'Ton an', paused: 'Pause', resume: 'Weiter', anew: 'Neu starten', change: 'Anderes Tier', again: 'Noch einmal', pause: 'Pause',
  pick: 'Wähl ein Tier', pickSub: 'Die anderen neun spielt der Computer: vier mit dir, fünf gegen dich.', level: 'Gegner', levels: ['Leicht', 'Normal', 'Schwer'], go: 'Los', roles: { front: 'Tank', fight: 'Kämpfer', shoot: 'Schütze', mage: 'Magier', help: 'Helfer' }, always: 'Immer aktiv', from: 'Ab Stufe 5',
  move: 'Laufen', hit: 'Angreifen', skill: 'Fähigkeiten', ult: 'Große Fähigkeit', shop: 'Laden', home: 'Nach Hause', call: 'Team rufen', aim: 'Zielen', touch: 'Links ziehen zum Laufen, rechts angreifen. Fähigkeit antippen zielt von selbst, halten und ziehen zielt genau.',
  how: ['Lauf mit den blauen Pop-ups. Firewalls schießen zuerst auf sie.', 'Hat ein Weg keine Firewall mehr, stell dich 3 Sekunden an den Stecker und zieh ihn.', 'Ist ein Stecker raus, wird der Rechner verwundbar. Beim Bluescreen zieh den Hauptstecker.', 'Verdien Bytes, kauf Plug-ins und geh nach Hause, um sie einzubauen.'],
  you: 'Du', blue: 'Blau', orange: 'Orange', boss: 'Systemupdate', floor: ['Kommentare', 'Kommentare', 'Start', 'Start'], labels: ['Blitzangebot', 'Erster!', 'Gratis', 'Ich auch', 'Letzter Tag', 'Nur kurz da'],
  calls: { come: 'Sammeln', back: 'Zurück', boss: 'Boss' }, said: { come: 'Alle zu mir!', back: 'Rückzug!', boss: 'Wir holen den Boss!' },
  line: { first: 'Folg den blauen Pop-ups zur ersten orangen Firewall', free: 'Keine Firewall mehr: Stell dich 3 Sekunden an den Stecker', pulling: 'Du ziehst. Nicht bewegen', open: 'Bluescreen bei Orange: Zieh den Hauptstecker!', ours: 'Bluescreen bei uns. Vertreib sie vom Rechner!', homing: 'Es geht nach Hause. Nicht bewegen', bought: 'Gekauft. Geh zum Einbauen nach Hause', shot: 'Die Firewall schießt auf dich. Zurück!', low: 'Wenig Leben. Erhol dich zu Hause', cover: 'Lass die Pop-ups vor, Firewalls schießen zuerst auf sie', shield: 'Zieh erst einen Stecker, dann greif den Rechner an', fold: 'Im eingeklappten Text sieht dich niemand', perk: 'Wähl eine Verbesserung' }, back: (n) => `Zurück in ${n} s`,
  big: { wave: 'Die Pop-ups sind unterwegs', soon: 'Der Boss kommt in 20 Sekunden', boss: 'Der Boss ist da: Systemupdate', bossWon: 'Orange Firewalls starten neu', bossLost: 'Unsere Firewalls starten neu', turn: 'Die Bildlaufleiste hat gedreht', late: 'Schnellere Leitung', final: 'Der Server schließt', ult: 'Große Fähigkeit gelernt', opened: 'Bluescreen bei Orange', oursOpen: 'Bluescreen bei uns', shut: 'Orange läuft wieder', oursShut: 'Unser Rechner ist gerettet' }, small: { wave: 'Rück mit ihnen vor', boss: 'Besieg ihn: Die anderen Firewalls stehen 15 Sekunden still', bossWon: '15 Sekunden ohne Gegenwehr. Los!', bossLost: 'Halt 15 Sekunden durch!', late: 'Die Pop-ups werden immer stärker', final: 'Beide Rechner verlieren Leben. Wer zuerst ausgeht, verliert', opened: 'Stell dich 3 Sekunden daneben und zieh', oursOpen: 'Vertreib, wer den Stecker zieht', plugged: 'Pop-ups auf diesem Weg sind jetzt stärker' },
  tower: (o) => (o ? 'Wir verlieren eine Firewall' : 'Firewall zerstört'), pulled: (o) => (o ? 'Sie haben einen Stecker gezogen' : 'Stecker gezogen'), streak: (n, k) => `${n}: ${k} in Folge`, lanes: ['Oberer Weg', 'Mittlerer Weg', 'Unterer Weg'],
  shopTitle: 'Plug-in-Laden', shopSub: 'Solange du einkaufst, steht das Spiel', bytes: 'Bytes', buy: 'Kaufen', better: 'Verbessern', full: 'Nur 4 passen', most: 'Höchste Stufe', dear: (n) => `Es fehlen ${n}`, sell: 'Verkaufen', close: 'Schließen', have: 'Eingebaut', wait: 'Zu Hause einbauen', good: 'Gut für dich',
  perk: 'Wähl eine Verbesserung', changes: { cd: '28 % früher bereit', dmg: '35 % stärker', wide: '32 % breiter', long: 'hält 45 % länger', more: 'ein Drittel öfter', far: 'reicht 35 % weiter' },
  won: 'Stecker gezogen!', lost: 'Ausgesteckt', story: (w, m, a, b) => `${w ? 'Orange' : 'Blau'} ist nach ${m} offline. Stand ${a} zu ${b}.`, table: ['Besiegt', 'Offline', 'Hilfen', 'Schaden'], none: 'Noch kein Plug-in',
  names: names('de'),
  skills: {
    elephant: ['Heilt sich nach 4 Sekunden ohne Treffer.', ['Staubsauger', 'Packt einen Gegner vor sich und wirft ihn hinter sich.'], ['Werkzeugleiste', 'Stellt eine Wand auf, die Gegner 3 Sekunden aufhält.'], ['Stampfen', 'Betäubt alle Gegner ringsum.']],
    turtle: ['Im Stehen widerstandsfähiger.', ['Panzerrutsche', 'Rutscht vor und betäubt den ersten Gegner.'], ['Teilen', 'Übernimmt einen Teil des Schadens für Freunde.'], ['Abgesicherter Modus', 'Freunde in der Nähe nehmen 4 Sekunden lang über 40 % weniger Schaden.']],
    badger: ['Je weniger Leben, desto härter schlägt er zu.', ['Hammer', 'Schlägt vor sich zu und bremst Gegner.'], ['Graben', 'Saust unter der Erde vor, auch durch Wände. Nichts trifft ihn.'], ['Hammerserie', 'Fünf Schläge hintereinander im Laufen.']],
    croc: ['Heilt sich, wenn es schwache Gegner beißt.', ['Festbeißen', 'Springt einen Gegner an und schleppt ihn mit.'], ['Schwanz', 'Trifft alle ringsum und bremst sie.'], ['Großer Biss', 'Beißt alles vor sich und heilt sich dabei.']],
    penguin: ['Jeder vierte Angriff springt weiter.', ['Schließen-Knopf', 'Wirft einen Knopf, der zwischen drei Gegnern springt.'], ['Rutschen', 'Rutscht vor und läuft dann schneller.'], ['Eisbahn', 'Legt Eis aus, das bremst und schadet.']],
    flamingo: ['Schießt auf dasselbe Ziel immer schneller.', ['Pose', 'Schießt im Stehen schneller und weiter.'], ['Hüpfer', 'Hüpft weg. Der nächste Angriff tut mehr weh.'], ['Blitzlicht', 'Bleibt stehen, lädt und feuert einen langen Strahl.']],
    octopus: ['Nach einer Fähigkeit trifft der nächste Angriff drei Ziele.', ['Tinte', 'Eine Pfütze, die bremst und schadet.'], ['Acht Arme', 'Acht schnelle Schläge auf Gegner in der Nähe.'], ['Strudel', 'Zieht alle im Umkreis in die Mitte.']],
    fox: ['Treffer mit Fähigkeiten stehlen Bytes.', ['Phishing-Mail', 'Explodiert und betäubt, wer darauf tritt. Bis zu drei.'], ['Doppelgänger', 'Lässt einen falschen Fuchs zurück und schleicht davon.'], ['Spam', 'Wirft 16 Mails auf eine Stelle.']],
    bee: ['Freunde in der Nähe laufen schneller.', ['Lieferung', 'Fliegt zu einem Freund. Beide bekommen einen Schild.'], ['Honig', 'Eine Honigpfütze, die bremst und schadet.'], ['Schwarm', 'Bienen kreisen um einen Freund und stechen.']],
    capybara: ['Betäubt und gebremst wird es kürzer.', ['Lädt noch', 'Heilt Freunde ringsum, sobald der Kreis voll ist.'], ['Blase', 'Stößt Gegner weg und bremst sie.'], ['Heiße Quelle', 'Ein Becken, das Freunde darin heilt.']],
  },
  plugins: {
    double: ['Doppelklick', 'Angriff +{}'], boost: ['Turbo', 'Angriffstempo +{}'], cache: ['Großer Cache', 'Leben +{}'], virus: ['Virenschutz', 'Rüstung +{}'], compute: ['Rechenkraft', 'Fähigkeiten +{}'], saver: ['Stromsparen', 'Wartezeit -{}'], shortcut: ['Abkürzung', 'Lauftempo +{}'], autosave: ['Autospeichern', 'Heilt {} pro Sekunde'],
    download: ['Downloader', 'Angriffe heilen {} des Schadens'], backup: ['Cloud-Backup', 'Schild von {} bei wenig Leben, einmal pro Minute'], adblock: ['Werbeblocker', 'Schaden von Pop-ups und Firewalls -{}'], cleaner: ['Aufräumer', 'Schaden an Pop-ups und Monstern +{}'], crack: ['Knacker', 'Schaden an Firewalls und Rechner +{}'], lag: ['Verzögerung', 'Angriffe bremsen um {}'], echo: ['Echo', 'Wirft {} der Angriffe zurück'], pierce: ['Umgehung', 'Ignoriert {} der Rüstung'],
  },
};
const pt: Words = {
  title: NAME, intro: 'Cinco contra cinco. Avance com seus pop-ups, derrube os firewalls e tire o outro computador da tomada.', start: 'Jogar', hall: 'Todos os jogos', soundOff: 'Desligar som', soundOn: 'Ligar som', paused: 'Pausa', resume: 'Continuar', anew: 'Recomeçar', change: 'Outro animal', again: 'Jogar de novo', pause: 'Pausa',
  pick: 'Escolha um animal', pickSub: 'O computador joga com os outros nove: quatro com você, cinco contra.', level: 'Adversários', levels: ['Fácil', 'Normal', 'Difícil'], go: 'Vamos', roles: { front: 'Tanque', fight: 'Lutador', shoot: 'Atirador', mage: 'Mago', help: 'Suporte' }, always: 'Sempre ativo', from: 'A partir do nível 5',
  move: 'Andar', hit: 'Atacar', skill: 'Habilidades', ult: 'Habilidade maior', shop: 'Loja', home: 'Voltar', call: 'Chamar o time', aim: 'Mirar', touch: 'Arraste à esquerda para andar e ataque à direita. Toque numa habilidade para mirar sozinha, segure e arraste para mirar você.',
  how: ['Ande com os pop-ups azuis: os firewalls atiram neles primeiro.', 'Sem firewalls no caminho, fique 3 segundos junto à tomada para desligar.', 'Com uma tomada fora, o computador fica vulnerável. Na tela azul, puxe a tomada principal.', 'Ganhe bytes, compre plug-ins e volte para instalar.'],
  you: 'Você', blue: 'Azul', orange: 'Laranja', boss: 'Atualização', floor: ['Comentários', 'Comentários', 'Início', 'Início'], labels: ['Oferta', 'Primeiro!', 'Grátis', 'Eu também', 'Último dia', 'De passagem'],
  calls: { come: 'Juntar', back: 'Recuar', boss: 'Chefe' }, said: { come: 'Todos comigo!', back: 'Recuar!', boss: 'Vamos ao chefe!' },
  line: { first: 'Siga os pop-ups azuis até o primeiro firewall laranja', free: 'Sem firewalls aqui: fique 3 segundos junto à tomada', pulling: 'Puxando. Não se mexa', open: 'Tela azul no laranja: puxe a tomada principal!', ours: 'Tela azul no nosso. Afaste quem tentar puxar!', homing: 'Voltando. Não se mexa', bought: 'Comprado. Volte para instalar', shot: 'O firewall está atirando em você. Recue!', low: 'Pouca vida. Volte para se recuperar', cover: 'Deixe os pop-ups irem na frente, o firewall mira neles', shield: 'Puxe uma tomada antes de atacar o computador', fold: 'No texto recolhido ninguém de fora vê você', perk: 'Escolha uma melhoria' }, back: (n) => `De volta em ${n} s`,
  big: { wave: 'Os pop-ups estão a caminho', soon: 'O chefe chega em 20 segundos', boss: 'O chefe chegou: Atualização', bossWon: 'Firewalls laranja reiniciando', bossLost: 'Nossos firewalls reiniciando', turn: 'A barra mudou de sentido', late: 'Conexão mais rápida', final: 'O servidor vai fechar', ult: 'Habilidade maior aprendida', opened: 'Tela azul no laranja', oursOpen: 'Tela azul no nosso', shut: 'O laranja reiniciou', oursShut: 'Nosso computador foi salvo' }, small: { wave: 'Avance com eles', boss: 'Vença e os firewalls deles param por 15 segundos', bossWon: '15 segundos sem resposta. Avance!', bossLost: 'Aguente 15 segundos!', late: 'Os pop-ups ficam cada vez mais fortes', final: 'Os dois computadores perdem vida. O primeiro a cair perde', opened: 'Fique 3 segundos ao lado para puxar', oursOpen: 'Afaste quem está puxando', plugged: 'Os pop-ups deste caminho estão mais fortes' },
  tower: (o) => (o ? 'Perdemos um firewall' : 'Firewall derrubado'), pulled: (o) => (o ? 'Puxaram uma tomada nossa' : 'Tomada puxada'), streak: (n, k) => `${n}: ${k} seguidas`, lanes: ['Caminho de cima', 'Caminho do meio', 'Caminho de baixo'],
  shopTitle: 'Loja de plug-ins', shopSub: 'A partida espera enquanto você compra', bytes: 'bytes', buy: 'Comprar', better: 'Melhorar', full: 'Só cabem 4', most: 'Nível máximo', dear: (n) => `Faltam ${n}`, sell: 'Vender', close: 'Fechar', have: 'Instalados', wait: 'Volte para instalar', good: 'Bom para você',
  perk: 'Escolha uma melhoria', changes: { cd: 'pronta 28% antes', dmg: '35% mais forte', wide: '32% mais larga', long: 'dura 45% mais', more: 'um terço a mais de golpes', far: 'alcança 35% mais' },
  won: 'Fora da tomada!', lost: 'Desligados', story: (w, m, a, b) => `O time ${w ? 'laranja' : 'azul'} caiu depois de ${m}. Placar: ${a} a ${b}.`, table: ['Vencidos', 'Quedas', 'Ajudas', 'Dano'], none: 'Nenhum plug-in ainda',
  names: names('pt'),
  skills: {
    elephant: ['Recupera vida após 4 segundos sem golpes.', ['Aspirador', 'Agarra um inimigo à frente e joga para trás.'], ['Barra de tarefas', 'Ergue uma parede que barra os inimigos por 3 segundos.'], ['Pisão', 'Atordoa todos os inimigos em volta.']],
    turtle: ['Mais resistente parada.', ['Casco veloz', 'Desliza e atordoa o primeiro inimigo.'], ['Dividir', 'Recebe parte do dano dos amigos próximos.'], ['Modo seguro', 'Amigos próximos sofrem 40% menos dano por 4 segundos.']],
    badger: ['Quanto menos vida, mais forte bate.', ['Martelo', 'Bate à frente e deixa os inimigos lentos.'], ['Cavar', 'Avança por baixo da terra, até por paredes. Nada o atinge.'], ['Martelada', 'Cinco golpes seguidos andando.']],
    croc: ['Recupera vida ao morder adversários fracos.', ['Abocanhar', 'Salta num adversário, morde e arrasta.'], ['Cauda', 'Atinge todos em volta e deixa lentos.'], ['Mordidona', 'Morde tudo à frente e recupera vida.']],
    penguin: ['Um ataque em cada quatro quica mais uma vez.', ['Botão fechar', 'Joga um botão que quica entre três inimigos.'], ['Deslizar', 'Desliza e depois anda mais rápido.'], ['Pista de gelo', 'Faz gelo que deixa lento e fere.']],
    flamingo: ['Atira cada vez mais rápido no mesmo alvo.', ['Pose', 'Parado, atira mais rápido e mais longe.'], ['Salto', 'Salta. O próximo ataque dói mais.'], ['Flash', 'Para, carrega e dispara um raio bem longo.']],
    octopus: ['Depois de uma habilidade, o próximo ataque atinge três alvos.', ['Tinta', 'Uma poça que deixa lento e fere.'], ['Oito braços', 'Oito golpes rápidos em quem está perto.'], ['Redemoinho', 'Puxa todos para o meio.']],
    fox: ['Habilidades que acertam roubam bytes.', ['E-mail falso', 'Explode e atordoa quem pisa. Até três.'], ['Sósia', 'Deixa uma raposa falsa e foge sem ser vista.'], ['Spam', 'Joga 16 e-mails numa área.']],
    bee: ['Amigos próximos andam mais rápido.', ['Entrega', 'Voa até um amigo. Os dois ganham escudo.'], ['Mel', 'Uma poça de mel que deixa lento e fere.'], ['Enxame', 'Abelhas giram em volta de um amigo e picam.']],
    capybara: ['Fica atordoada e lenta por menos tempo.', ['Carregando', 'Cura os amigos em volta quando o círculo enche.'], ['Bolha', 'Empurra os inimigos e deixa lentos.'], ['Águas termais', 'Uma piscina que cura os amigos.']],
  },
  plugins: {
    double: ['Clique duplo', 'Ataque +{}'], boost: ['Acelerador', 'Velocidade de ataque +{}'], cache: ['Cache grande', 'Vida +{}'], virus: ['Antivírus', 'Armadura +{}'], compute: ['Processamento', 'Habilidades +{}'], saver: ['Economia', 'Espera das habilidades -{}'], shortcut: ['Atalho', 'Velocidade +{}'], autosave: ['Salvar sozinho', 'Cura {} por segundo'],
    download: ['Baixador', 'Ataques curam {} do dano'], backup: ['Backup', 'Escudo de {} com pouca vida, uma vez por minuto'], adblock: ['Bloqueador', 'Dano de pop-ups e firewalls -{}'], cleaner: ['Limpador', 'Dano a pop-ups e monstros +{}'], crack: ['Quebrador', 'Dano a firewalls e computador +{}'], lag: ['Lentidão', 'Ataques deixam {} mais lento'], echo: ['Eco', 'Devolve {} dos ataques'], pierce: ['Desvio', 'Ignora {} da armadura'],
  },
};
export const WORDS = { zh, en, fr, de, pt };
const lang = (typeof document === 'undefined' ? 'zh' : document.documentElement.lang || 'en').slice(0, 2) as keyof typeof WORDS;
export const T: Words = WORDS[lang] ?? en;
export const clock = (secs: number): string => { const s = Math.max(0, Math.floor(secs)); return `${Math.floor(s / 60)}:${`${s % 60}`.padStart(2, '0')}`; };
