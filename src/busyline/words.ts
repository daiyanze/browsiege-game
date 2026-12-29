// Every word of this game, in the five languages of the website. The page's own `lang` picks one.
// The names of the weapons are those of the unpacking.
import { T as ARMS } from '../unpack/words';
import type { Gear, GunId } from './data';

/** The name of the game, and nowhere else. */
const NAME = { zh: '占线', other: 'Busy Line' };

export interface Words {
  title: string;
  /** May hold <b class="us"> and <b class="them">. */
  intro: string; looks: Record<'eyes' | 'above', string>; turnTo: Record<'eyes' | 'above', string>;
  people: string; computer: string; round: string;
  easy: string; normal: string; hard: string; short: string; middle: string; long: string; versus(n: number): string;
  /** What two thumbs do, and what the keys do: the thumb or the key, and what for. */
  hands: [string, string][]; keys: [string, string][];
  hero(name: string): string; you: string;
  where: string; numbers: string; mains: string; more: string; pistols: string; gear: string;
  home: string; key(n: number): string; colon: string;
  ready: string; wait(secs: number): string; from(place: string | null): string; space: string;
  life: string; armor: string; helmet: string;
  /** On round buttons of 54 pixels, so as short as can be. */
  aim: string; fire: string; jump: string; duck: string; zoom: string; quiet: string; burst: string; lob: string; reload: string; use: string; night: string; view: string; pause: string;
  paused: string; resume: string; other: string; restart: string; hall: string;
  turning: string; slower: string; faster: string; auto: string; sound: string; on: string; off: string;
  again: string; broken: string; brokenWhy: string; stuck: string;
  won: string; lost: string; story(ours: number, theirs: number, mins: number, secs: number): string;
  ours: string; theirs: string; kills: string; deaths: string; taken: string;
  weTook(at: string): string; theyTook(at: string): string; gone(at: string): string;
  go: string; goHow: string; goEyes: string; goAbove: string;
  tooLong: string; own: string; by(who: string, gun: string, far: number): string; head: string;
  leave: string; pin: string; pinTouch: string;
  holding: string; lowering: string; taking: string; theyHold: string; theyTake: string; even: string; post(at: string, word: string, a: number, b: number): string;
  isQuiet: string; isBurst: string; loading: string; nightOn: string; nightOff: string; hasTool: string;
  gears: Record<Gear, [name: string, about: string]>;
  /** What does something else here than there, or tells of a key there. */
  about: Partial<Record<GunId, string>>;
  /** Written on the walls. */
  heads: string[]; send: string; click: string; enter: string; ok: string;
}

const zh: Words = {
  title: NAME.zh,
  intro: '一张大地图，五个点。站在点里把它抢过来，占得多的一方会让对面的流量一直掉，倒下的人每次重生也要扣流量，流量先到 0 的一方输。<b class="us">蓝色▼是队友</b>，<b class="them">红色◆是敌人</b>，黄边▼是你的小队，会跟着你走。',
  looks: { eyes: '第一人称 3D', above: '斜俯视' }, turnTo: { eyes: '换成第一人称 3D', above: '换成斜俯视' },
  people: '人数', computer: '电脑', round: '一局',
  easy: '简单', normal: '普通', hard: '困难', short: '短', middle: '中', long: '长', versus: (n) => `${n} 对 ${n}`,
  hands: [['左手', '拖动走路，推到底就跑'], ['右手', '第一人称拖动瞄准，对准敌人会自动开火；斜俯视拖动开枪'], ['投掷物', '斜俯视里拉得越远扔得越远，松手扔出'], ['', '手机横过来视野更宽']],
  keys: [['WASD', '走'], ['Shift', '跑，跑的时候不能开枪'], ['鼠标', '瞄准开枪'], ['右键', '开镜、消音器、三连发，投掷物轻抛'], ['R', '换弹'], ['1 2 3 4', '主武器、手枪、锤子、投掷物'], ['空格', '跳'], ['C', '蹲，没有脚步声'], ['E', '拆图钉'], ['N', '夜间模式'], ['V', '换视角'], ['Tab', '看成绩'], ['K', '回去换武器'], ['M', '静音'], ['Esc', '暂停']],
  hero: (name) => `你是${name}（角色只换样子，能力都一样）`, you: '你',
  where: '从哪里上场', numbers: '（按数字键也行）', mains: '主武器', more: '，往下滑还有手枪和投掷物', pistols: '手枪', gear: '投掷物和装备',
  home: '起点', key: (n) => `按 ${n}`, colon: '：',
  ready: '选好武器就上场', wait: (secs) => `${secs} 秒后可以上场`, from: (place) => `从${place ? ` ${place} 点` : '起点'}上场`, space: '（空格）',
  life: '生命', armor: '护甲', helmet: '+盔',
  aim: '瞄准\n开枪', fire: '开火', jump: '跳', duck: '蹲', zoom: '镜', quiet: '消音', burst: '连发', lob: '轻抛', reload: '换弹', use: '拆', night: '夜间', view: '视角', pause: '暂停',
  paused: '暂停', resume: '继续', other: '换武器和重生点', restart: '重新开局', hall: '返回列表',
  turning: '转动快慢', slower: '慢一点', faster: '快一点', auto: '对准敌人自动开火', sound: '声音', on: '开', off: '关',
  again: '再来一局', broken: '画不出来', brokenWhy: '这个浏览器没有开启 WebGL。请在浏览器设置里打开硬件加速，或者换一个浏览器。', stuck: '此页面没有响应',
  won: '你们赢了', lost: '你们输了', story: (a, b, m, s) => `剩余流量 ${a} 比 ${b}，打了 ${m} 分 ${s} 秒`,
  ours: '我方', theirs: '对手', kills: '击倒', deaths: '倒下', taken: '占点',
  weTook: (at) => `我们占了 ${at}`, theyTook: (at) => `对面占了 ${at}`, gone: (at) => `${at} 丢了`,
  go: '去抢点', goHow: '站在圈里，旗子升满就是你们的', goEyes: '左手走，右手拖动瞄准', goAbove: '左手走，右手拖动开枪',
  tooLong: '你在对面的起点待太久了', own: '你被自己的手雷炸倒了', by: (who, gun, far) => `${who}用${gun}打倒了你，相距 ${far} 格`, head: '爆头',
  leave: '这里是对面的起点，快离开', pin: '按住 E 拆掉图钉', pinTouch: '按住“拆”拆掉图钉',
  holding: '守着', lowering: '正在拔掉对面的旗', taking: '正在占领', theyHold: '对面守着', theyTake: '对面正在占领', even: '人数一样，僵住了', post: (at, word, a, b) => `${at} 点  ${word}  ${a} 对 ${b}`,
  isQuiet: '（消音）', isBurst: '（三连发）', loading: '换弹', nightOn: '夜间模式开着，按 N 关', nightOff: '按 N 开夜间模式', hasTool: '有解压工具',
  gears: {
    armor: ['护甲', '身体少受三成伤害'], helmet: ['护甲加头盔', '头和身体都少受三成，走得慢一点'],
    night: ['夜间模式', '白屏减半，打开后能看穿烟雾'], tool: ['解压工具', '看得见敌人的图钉，踩不响，还能拆掉'],
  },
  about: {
    popGun: '弹匣大，可以切换三连发', pistol: '准，可以装消音器', patcher: '很稳，可以装消音器', magnifier: '能放大瞄准', searchBox: '能放大瞄准，最准',
    errorNade: '扔出去 1.6 秒后爆炸，带 2 个', whitePage: '看到的敌人眼前一片白，带 2 个', mosaic: '挡住视线 16 秒，带 2 个', pinMine: '丢在地上，敌人踩上就炸，带 3 个',
  },
  heads: ['网站导航', '今日要闻', '热门链接', '下载排行', '论坛精华'], send: '提交', click: '点这里', enter: '进入网站', ok: '确定',
};

const en: Words = {
  title: NAME.other,
  intro: 'One big map, five points. Stand on a point to take it. The team that holds more drains the other team’s traffic, and every comeback costs traffic too. First to hit 0 loses. <b class="us">Blue ▼ are teammates</b>, <b class="them">red ◆ are enemies</b>, and a yellow rim marks your squad, which follows you.',
  looks: { eyes: 'First person 3D', above: 'From above' }, turnTo: { eyes: 'Switch to first person', above: 'Switch to view from above' },
  people: 'Players', computer: 'Bots', round: 'Match',
  easy: 'Easy', normal: 'Normal', hard: 'Hard', short: 'Short', middle: 'Medium', long: 'Long', versus: (n) => `${n} vs ${n}`,
  hands: [['Left thumb', 'drag to walk, push all the way to run'], ['Right thumb', 'first person: drag to aim, and it fires by itself on target; from above: drag to shoot'], ['Throwing', 'from above, pull further to throw further, let go to throw'], ['', 'Turn the phone sideways to see more']],
  keys: [['WASD', 'walk'], ['Shift', 'run (no shooting)'], ['Mouse', 'aim and shoot'], ['Right button', 'scope, silencer, burst, short throw'], ['R', 'reload'], ['1 2 3 4', 'main gun, pistol, hammer, throwable'], ['Space', 'jump'], ['C', 'crouch, silent steps'], ['E', 'unpin a post'], ['N', 'dark mode'], ['V', 'change view'], ['Tab', 'scores'], ['K', 'change weapons'], ['M', 'mute'], ['Esc', 'pause']],
  hero: (name) => `You are: ${name} (looks only, all play the same)`, you: 'You',
  where: 'Where to come in', numbers: ' (number keys work too)', mains: 'Main gun', more: ' (scroll for pistols and gear)', pistols: 'Pistol', gear: 'Throwables and gear',
  home: 'Base', key: (n) => `Press ${n}`, colon: ': ',
  ready: 'Pick your weapons and go in', wait: (secs) => `Ready in ${secs} s`, from: (place) => `Go in at ${place ?? 'base'}`, space: ' (Space)',
  life: 'Health', armor: 'Armor', helmet: ' +H',
  aim: 'AIM\nSHOOT', fire: 'FIRE', jump: 'Jump', duck: 'Crouch', zoom: 'Scope', quiet: 'Quiet', burst: 'Burst', lob: 'Lob', reload: 'Reload', use: 'Unpin', night: 'Dark', view: 'View', pause: 'Pause',
  paused: 'Paused', resume: 'Continue', other: 'Change weapons or spawn', restart: 'New match', hall: 'Back to list',
  turning: 'Turning speed', slower: 'Slower', faster: 'Faster', auto: 'Auto-fire on target', sound: 'Sound', on: 'On', off: 'Off',
  again: 'Play again', broken: 'Cannot draw', brokenWhy: 'WebGL is off in this browser. Turn on hardware acceleration in its settings, or try another browser.', stuck: 'This page isn’t responding',
  won: 'You won', lost: 'You lost', story: (a, b, m, s) => `Traffic left: ${a} to ${b}. Time: ${m} min ${s} s`,
  ours: 'Us', theirs: 'Them', kills: 'Kills', deaths: 'Deaths', taken: 'Points',
  weTook: (at) => `We took ${at}`, theyTook: (at) => `They took ${at}`, gone: (at) => `We lost ${at}`,
  go: 'Take the points', goHow: 'Stand in the circle until the flag is all the way up', goEyes: 'Left thumb walks, right thumb aims', goAbove: 'Left thumb walks, right thumb shoots',
  tooLong: 'You stayed in their base too long', own: 'Your own grenade got you', by: (who, gun, far) => `${who} got you with: ${gun}. Distance: ${far}`, head: 'Headshot',
  leave: 'This is their base. Get out!', pin: 'Hold E to unpin the post', pinTouch: 'Hold “Unpin” to unpin the post',
  holding: 'Holding', lowering: 'Pulling their flag down', taking: 'Taking it', theyHold: 'They hold it', theyTake: 'They are taking it', even: 'Even numbers, stuck', post: (at, word, a, b) => `${at}  ${word}  ${a} vs ${b}`,
  isQuiet: ' (silenced)', isBurst: ' (burst)', loading: 'Reloading', nightOn: 'Dark mode on, N turns it off', nightOff: 'N turns on dark mode', hasTool: 'You have the unzip tool',
  gears: {
    armor: ['Armor', '30% less damage to the body'], helmet: ['Armor and helmet', '30% less damage to head and body, a bit slower'],
    night: ['Dark mode', 'White pages last half as long, and you can see through smoke'], tool: ['Unzip tool', 'Shows enemy pinned posts, they don’t go off under you, and you can unpin them'],
  },
  about: {
    popGun: 'Big magazine, can fire bursts', pistol: 'Accurate, takes a silencer', patcher: 'Very steady, takes a silencer', magnifier: 'Has a scope', searchBox: 'Has a scope, the most accurate',
    errorNade: 'Goes off 1.6 seconds after the throw. You carry 2', whitePage: 'Enemies who see it go blind for a moment. You carry 2', mosaic: 'Blocks the view for 16 seconds. You carry 2', pinMine: 'Lies on the ground until an enemy steps on it. You carry 3',
  },
  heads: ['Site map', 'Top stories', 'Hot links', 'Top downloads', 'Best of forum'], send: 'Submit', click: 'Click me', enter: 'Enter site', ok: 'OK',
};

const fr: Words = {
  title: NAME.other,
  intro: 'Une grande carte, cinq points. Restez sur un point pour le prendre. L’équipe qui en tient le plus vide le trafic de l’autre, et chaque retour en jeu coûte aussi du trafic. Le premier à 0 perd. <b class="us">▼ bleu : coéquipiers</b>, <b class="them">◆ rouge : ennemis</b>, bord jaune : votre escouade, qui vous suit.',
  looks: { eyes: 'Vue subjective 3D', above: 'Vue de haut' }, turnTo: { eyes: 'Passer en vue subjective', above: 'Passer en vue de haut' },
  people: 'Joueurs', computer: 'Bots', round: 'Partie',
  easy: 'Facile', normal: 'Normal', hard: 'Difficile', short: 'Courte', middle: 'Moyenne', long: 'Longue', versus: (n) => `${n} vs ${n}`,
  hands: [['Pouce gauche', 'glissez pour marcher, à fond pour courir'], ['Pouce droit', 'vue subjective : glissez pour viser, le tir part tout seul sur la cible ; vue de haut : glissez pour tirer'], ['Lancer', 'en vue de haut, tirez plus loin pour lancer plus loin, puis relâchez'], ['', 'Tournez le téléphone pour voir plus large']],
  keys: [['ZQSD', 'marcher'], ['Maj', 'courir (sans tirer)'], ['Souris', 'viser et tirer'], ['Clic droit', 'lunette, silencieux, rafale, lancer court'], ['R', 'recharger'], ['1 2 3 4', 'arme, pistolet, marteau, objet à lancer'], ['Espace', 'sauter'], ['C', 's’accroupir, sans bruit'], ['E', 'retirer un post épinglé'], ['N', 'mode sombre'], ['V', 'changer de vue'], ['Tab', 'scores'], ['K', 'changer d’armes'], [',', 'couper le son'], ['Échap', 'pause']],
  hero: (name) => `Votre animal : ${name} (seule l’apparence change)`, you: 'Vous',
  where: 'Où entrer en jeu', numbers: ' (ou touches 1 à 6)', mains: 'Arme principale', more: ' (pistolets et équipement plus bas)', pistols: 'Pistolet', gear: 'Objets à lancer et équipement',
  home: 'Base', key: (n) => `Touche ${n}`, colon: ' : ',
  ready: 'Choisissez vos armes et entrez', wait: (secs) => `Prêt dans ${secs} s`, from: (place) => (place ? `Entrer en ${place}` : 'Entrer à la base'), space: ' (Espace)',
  life: 'Vie', armor: 'Gilet', helmet: ' +C',
  aim: 'VISER\nTIRER', fire: 'FEU', jump: 'Saut', duck: 'Accroupi', zoom: 'Lunette', quiet: 'Discret', burst: 'Rafale', lob: 'Court', reload: 'Charger', use: 'Retirer', night: 'Sombre', view: 'Vue', pause: 'Pause',
  paused: 'Pause', resume: 'Continuer', other: 'Changer d’armes ou d’entrée', restart: 'Nouvelle partie', hall: 'Retour à la liste',
  turning: 'Vitesse de rotation', slower: 'Moins vite', faster: 'Plus vite', auto: 'Tir auto sur la cible', sound: 'Son', on: 'Oui', off: 'Non',
  again: 'Rejouer', broken: 'Affichage impossible', brokenWhy: 'WebGL est désactivé dans ce navigateur. Activez l’accélération matérielle dans les réglages, ou essayez un autre navigateur.', stuck: 'Cette page ne répond pas',
  won: 'Victoire', lost: 'Défaite', story: (a, b, m, s) => `Trafic restant : ${a} contre ${b}. Durée : ${m} min ${s} s`,
  ours: 'Nous', theirs: 'Eux', kills: 'Éliminés', deaths: 'Chutes', taken: 'Points',
  weTook: (at) => `Nous avons pris ${at}`, theyTook: (at) => `Ils ont pris ${at}`, gone: (at) => `${at} est perdu`,
  go: 'Prenez les points', goHow: 'Restez dans le cercle jusqu’à ce que le drapeau soit levé', goEyes: 'Pouce gauche : marcher, droit : viser', goAbove: 'Pouce gauche : marcher, droit : tirer',
  tooLong: 'Trop longtemps dans la base ennemie', own: 'Votre propre grenade vous a eu', by: (who, gun, far) => `Éliminé par : ${who}. Arme : ${gun}. Distance : ${far}`, head: 'Tête',
  leave: 'C’est la base ennemie. Sortez !', pin: 'Maintenez E pour retirer le post', pinTouch: 'Maintenez « Retirer » pour enlever le post',
  holding: 'Point tenu', lowering: 'Leur drapeau descend', taking: 'Prise en cours', theyHold: 'Tenu par l’ennemi', theyTake: 'L’ennemi le prend', even: 'Égalité, rien ne bouge', post: (at, word, a, b) => `${at}  ${word}  ${a} vs ${b}`,
  isQuiet: ' (silencieux)', isBurst: ' (rafale)', loading: 'Recharge', nightOn: 'Mode sombre actif, N pour couper', nightOff: 'N : mode sombre', hasTool: 'Outil de décompression',
  gears: {
    armor: ['Gilet', '30 % de dégâts en moins au corps'], helmet: ['Gilet et casque', '30 % de dégâts en moins à la tête et au corps, un peu plus lent'],
    night: ['Mode sombre', 'Pages blanches deux fois plus courtes, et on voit à travers la fumée'], tool: ['Outil de décompression', 'Montre les posts épinglés ennemis, qui n’explosent pas sous vos pas, et permet de les retirer'],
  },
  about: {
    popGun: 'Grand chargeur, tir en rafale possible', pistol: 'Précis, silencieux possible', patcher: 'Très stable, silencieux possible', magnifier: 'Avec lunette', searchBox: 'Avec lunette, le plus précis',
    errorNade: 'Explose 1,6 seconde après le lancer. Vous en avez 2', whitePage: 'Aveugle un instant les ennemis qui la voient. Vous en avez 2', mosaic: 'Bloque la vue pendant 16 secondes. Vous en avez 2', pinMine: 'Reste au sol et explose sous un ennemi. Vous en avez 3',
  },
  heads: ['Plan du site', 'À la une', 'Liens du jour', 'Top des fichiers', 'Le forum'], send: 'Envoyer', click: 'Cliquez ici', enter: 'Entrer', ok: 'OK',
};

const de: Words = {
  title: NAME.other,
  intro: 'Eine große Karte, fünf Punkte. Stell dich auf einen Punkt, um ihn zu erobern. Wer mehr Punkte hält, lässt den Traffic der Gegner sinken, und auch jede Rückkehr kostet Traffic. Wer zuerst bei 0 ist, verliert. <b class="us">Blau ▼ ist dein Team</b>, <b class="them">Rot ◆ sind Gegner</b>, gelber Rand: dein Trupp, der dir folgt.',
  looks: { eyes: 'Ego-Sicht 3D', above: 'Von oben' }, turnTo: { eyes: 'Zur Ego-Sicht', above: 'Zur Sicht von oben' },
  people: 'Spieler', computer: 'Bots', round: 'Runde',
  easy: 'Leicht', normal: 'Normal', hard: 'Schwer', short: 'Kurz', middle: 'Mittel', long: 'Lang', versus: (n) => `${n} gegen ${n}`,
  hands: [['Linker Daumen', 'ziehen zum Gehen, ganz durchziehen zum Rennen'], ['Rechter Daumen', 'Ego-Sicht: ziehen zum Zielen, auf dem Ziel wird von selbst gefeuert; von oben: ziehen zum Schießen'], ['Werfen', 'von oben: weiter ziehen wirft weiter, loslassen wirft'], ['', 'Im Querformat siehst du mehr']],
  keys: [['WASD', 'gehen'], ['Umschalt', 'rennen (ohne Schießen)'], ['Maus', 'zielen und schießen'], ['Rechtsklick', 'Zielfernrohr, Schalldämpfer, Salve, kurzer Wurf'], ['R', 'nachladen'], ['1 2 3 4', 'Hauptwaffe, Pistole, Hammer, Wurfobjekt'], ['Leertaste', 'springen'], ['C', 'ducken, lautlos'], ['E', 'Post lösen'], ['N', 'Dunkelmodus'], ['V', 'Sicht wechseln'], ['Tab', 'Punktestand'], ['K', 'Waffen wechseln'], ['M', 'stumm'], ['Esc', 'Pause']],
  hero: (name) => `Dein Tier: ${name} (nur das Aussehen ändert sich)`, you: 'Du',
  where: 'Einstieg', numbers: ' (auch mit Zifferntasten)', mains: 'Hauptwaffe', more: ' (Pistolen und Ausrüstung weiter unten)', pistols: 'Pistole', gear: 'Wurfobjekte und Ausrüstung',
  home: 'Basis', key: (n) => `Taste ${n}`, colon: ': ',
  ready: 'Waffen wählen und los', wait: (secs) => `Bereit in ${secs} s`, from: (place) => (place ? `Einstieg bei ${place}` : 'Einstieg in der Basis'), space: ' (Leertaste)',
  life: 'Leben', armor: 'Weste', helmet: ' +H',
  aim: 'ZIELEN\nFEUERN', fire: 'FEUER', jump: 'Sprung', duck: 'Ducken', zoom: 'Zoom', quiet: 'Leise', burst: 'Salve', lob: 'Kurz', reload: 'Laden', use: 'Lösen', night: 'Dunkel', view: 'Sicht', pause: 'Pause',
  paused: 'Pause', resume: 'Weiter', other: 'Waffen oder Einstieg ändern', restart: 'Neue Runde', hall: 'Zur Liste',
  turning: 'Drehtempo', slower: 'Langsamer', faster: 'Schneller', auto: 'Automatisch feuern', sound: 'Ton', on: 'An', off: 'Aus',
  again: 'Noch mal', broken: 'Keine Anzeige möglich', brokenWhy: 'WebGL ist in diesem Browser aus. Schalte in den Einstellungen die Hardwarebeschleunigung ein oder nimm einen anderen Browser.', stuck: 'Diese Seite reagiert nicht',
  won: 'Gewonnen', lost: 'Verloren', story: (a, b, m, s) => `Traffic übrig: ${a} zu ${b}. Dauer: ${m} min ${s} s`,
  ours: 'Wir', theirs: 'Gegner', kills: 'Treffer', deaths: 'Ausfälle', taken: 'Punkte',
  weTook: (at) => `Wir haben ${at}`, theyTook: (at) => `Gegner haben ${at}`, gone: (at) => `${at} verloren`,
  go: 'Hol dir die Punkte', goHow: 'Bleib im Kreis, bis die Fahne ganz oben ist', goEyes: 'Links gehen, rechts zielen', goAbove: 'Links gehen, rechts schießen',
  tooLong: 'Zu lange in der gegnerischen Basis', own: 'Deine eigene Granate hat dich erwischt', by: (who, gun, far) => `Ausgeschaltet von: ${who}. Waffe: ${gun}. Entfernung: ${far}`, head: 'Kopf',
  leave: 'Das ist die gegnerische Basis. Raus hier!', pin: 'E halten, um den Post zu lösen', pinTouch: '„Lösen“ halten, um den Post zu entfernen',
  holding: 'Gehalten', lowering: 'Ihre Fahne sinkt', taking: 'Wird erobert', theyHold: 'Gegner halten ihn', theyTake: 'Gegner erobern ihn', even: 'Gleichstand, nichts geht', post: (at, word, a, b) => `${at}  ${word}  ${a} zu ${b}`,
  isQuiet: ' (leise)', isBurst: ' (Salve)', loading: 'Lädt nach', nightOn: 'Dunkelmodus an, N schaltet aus', nightOff: 'N: Dunkelmodus', hasTool: 'Entpack-Werkzeug dabei',
  gears: {
    armor: ['Weste', '30 % weniger Schaden am Körper'], helmet: ['Weste und Helm', '30 % weniger Schaden an Kopf und Körper, etwas langsamer'],
    night: ['Dunkelmodus', 'Weiße Seiten blenden nur halb so lang, und du siehst durch Rauch'], tool: ['Entpack-Werkzeug', 'Zeigt angepinnte Posts der Gegner, sie gehen unter dir nicht hoch, und du kannst sie entfernen'],
  },
  about: {
    popGun: 'Großes Magazin, kann Salven', pistol: 'Genau, mit Schalldämpfer möglich', patcher: 'Sehr ruhig, mit Schalldämpfer möglich', magnifier: 'Mit Zielfernrohr', searchBox: 'Mit Zielfernrohr, am genauesten',
    errorNade: 'Explodiert 1,6 Sekunden nach dem Wurf. Du hast 2', whitePage: 'Wer sie sieht, ist kurz geblendet. Du hast 2', mosaic: 'Nimmt 16 Sekunden die Sicht. Du hast 2', pinMine: 'Liegt am Boden, bis ein Gegner darauftritt. Du hast 3',
  },
  heads: ['Übersicht', 'Top-News', 'Heiße Links', 'Top-Downloads', 'Aus dem Forum'], send: 'Senden', click: 'Klick mich', enter: 'Zur Seite', ok: 'OK',
};

const pt: Words = {
  title: NAME.other,
  intro: 'Um mapa enorme, cinco pontos. Fique em um ponto para tomá-lo. O time que tem mais pontos derruba o tráfego do outro, e cada volta ao jogo também custa tráfego. Quem chegar a 0 primeiro perde. <b class="us">▼ azul: seu time</b>, <b class="them">◆ vermelho: inimigos</b>, borda amarela: seu esquadrão, que segue você.',
  looks: { eyes: 'Primeira pessoa 3D', above: 'Vista de cima' }, turnTo: { eyes: 'Mudar para primeira pessoa', above: 'Mudar para vista de cima' },
  people: 'Jogadores', computer: 'Bots', round: 'Partida',
  easy: 'Fácil', normal: 'Normal', hard: 'Difícil', short: 'Curta', middle: 'Média', long: 'Longa', versus: (n) => `${n} x ${n}`,
  hands: [['Polegar esquerdo', 'arraste para andar, até o fim para correr'], ['Polegar direito', 'em primeira pessoa, arraste para mirar e o tiro sai sozinho no alvo; de cima, arraste para atirar'], ['Arremesso', 'de cima, puxe mais para jogar mais longe e solte'], ['', 'Vire o celular de lado para ver mais']],
  keys: [['WASD', 'andar'], ['Shift', 'correr (sem atirar)'], ['Mouse', 'mirar e atirar'], ['Botão direito', 'luneta, silenciador, rajada, arremesso curto'], ['R', 'recarregar'], ['1 2 3 4', 'arma, pistola, martelo, arremesso'], ['Espaço', 'pular'], ['C', 'agachar, sem barulho'], ['E', 'tirar um post fixado'], ['N', 'modo escuro'], ['V', 'mudar a vista'], ['Tab', 'placar'], ['K', 'trocar de armas'], ['M', 'sem som'], ['Esc', 'pausa']],
  hero: (name) => `Seu bicho: ${name} (só muda a aparência)`, you: 'Você',
  where: 'Onde entrar', numbers: ' (ou teclas numéricas)', mains: 'Arma principal', more: ' (pistolas e equipamento mais abaixo)', pistols: 'Pistola', gear: 'Arremessos e equipamento',
  home: 'Base', key: (n) => `Tecla ${n}`, colon: ': ',
  ready: 'Escolha as armas e entre', wait: (secs) => `Pronto em ${secs} s`, from: (place) => (place ? `Entrar em ${place}` : 'Entrar pela base'), space: ' (Espaço)',
  life: 'Vida', armor: 'Colete', helmet: ' +C',
  aim: 'MIRAR\nATIRAR', fire: 'FOGO', jump: 'Pular', duck: 'Agachar', zoom: 'Luneta', quiet: 'Silêncio', burst: 'Rajada', lob: 'Curto', reload: 'Recarga', use: 'Tirar', night: 'Escuro', view: 'Vista', pause: 'Pausa',
  paused: 'Pausa', resume: 'Continuar', other: 'Trocar armas ou entrada', restart: 'Nova partida', hall: 'Voltar à lista',
  turning: 'Velocidade de giro', slower: 'Mais devagar', faster: 'Mais rápido', auto: 'Tiro automático no alvo', sound: 'Som', on: 'Sim', off: 'Não',
  again: 'Jogar de novo', broken: 'Não dá para exibir', brokenWhy: 'O WebGL está desligado neste navegador. Ligue a aceleração de hardware nas configurações ou use outro navegador.', stuck: 'Esta página não está respondendo',
  won: 'Vocês venceram', lost: 'Vocês perderam', story: (a, b, m, s) => `Tráfego restante: ${a} a ${b}. Tempo: ${m} min ${s} s`,
  ours: 'Nós', theirs: 'Eles', kills: 'Abates', deaths: 'Quedas', taken: 'Pontos',
  weTook: (at) => `Tomamos ${at}`, theyTook: (at) => `Eles tomaram ${at}`, gone: (at) => `Perdemos ${at}`,
  go: 'Tome os pontos', goHow: 'Fique no círculo até a bandeira subir toda', goEyes: 'Esquerda anda, direita mira', goAbove: 'Esquerda anda, direita atira',
  tooLong: 'Tempo demais na base inimiga', own: 'Sua própria granada pegou você', by: (who, gun, far) => `Derrubado por: ${who}. Arma: ${gun}. Distância: ${far}`, head: 'Cabeça',
  leave: 'Esta é a base inimiga. Saia!', pin: 'Segure E para tirar o post', pinTouch: 'Segure “Tirar” para remover o post',
  holding: 'Ponto seguro', lowering: 'Baixando a bandeira deles', taking: 'Tomando', theyHold: 'É deles', theyTake: 'Eles estão tomando', even: 'Empate, tudo parado', post: (at, word, a, b) => `${at}  ${word}  ${a} x ${b}`,
  isQuiet: ' (silenciada)', isBurst: ' (rajada)', loading: 'Recarregando', nightOn: 'Modo escuro ligado, N desliga', nightOff: 'N: modo escuro', hasTool: 'Com ferramenta de extração',
  gears: {
    armor: ['Colete', '30% menos dano no corpo'], helmet: ['Colete e capacete', '30% menos dano na cabeça e no corpo, um pouco mais lento'],
    night: ['Modo escuro', 'Páginas brancas duram metade, e dá para ver através da fumaça'], tool: ['Ferramenta de extração', 'Mostra os posts fixados do inimigo, que não explodem com você, e permite tirá-los'],
  },
  about: {
    popGun: 'Pente grande, atira em rajada', pistol: 'Precisa, aceita silenciador', patcher: 'Muito estável, aceita silenciador', magnifier: 'Com luneta', searchBox: 'Com luneta, o mais preciso',
    errorNade: 'Explode 1,6 segundo depois do arremesso. Você leva 2', whitePage: 'Cega por um momento os inimigos que olham. Você leva 2', mosaic: 'Tapa a visão por 16 segundos. Você leva 2', pinMine: 'Fica no chão até um inimigo pisar. Você leva 3',
  },
  heads: ['Mapa do site', 'Destaques', 'Links do dia', 'Mais baixados', 'Do fórum'], send: 'Enviar', click: 'Clique aqui', enter: 'Entrar', ok: 'OK',
};

export const ALL = { zh, en, fr, de, pt };
/** The language of the page, for words that other games own. */
export const LANG = ((l) => (l in ALL ? l : 'en'))(document.documentElement.lang.slice(0, 2).toLowerCase()) as keyof typeof ALL;
export const T: Words = ALL[LANG];
export const gun = (g: GunId): [name: string, about: string] => [ARMS[g][0], T.about[g] ?? ARMS[g][1]];
export const SIGNS: Record<Gear, string> = { armor: '🛡', helmet: '⛑', night: '🌙', tool: '🔧' };
