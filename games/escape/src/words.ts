// Every word of the escape, in the five languages of the website. The page's own `lang` picks one.
import type { GunKind } from './guns';
import { HERO_WORDS, type HeroWords } from '../../../shared/content/words';
import { SHOP_WORDS, type ShopWords } from './shop-words';

export interface Words {
  title: string; intro: string;
  /** What to press, and what it does. */
  keys: [string, string][]; fingers: [string, string][];
  /** The same for a gamepad, with {south} and the like for what is printed on its buttons. */
  padKeys: [string, string][]; padJump: string; padTurned: string;
  start: string; again: string; resume: string; restart: string; paused: string; soundOff: string; soundOn: string; hall: string; useIt: string;
  /** The first one is the player. */
  names: string[]; guns: Record<GunKind, string>; items: Record<'freeze' | 'wall' | 'nade', string>;
  shop: ShopWords;
  heroes: HeroWords;
  /** Choosing one: the heading, a line on how gifts work, the two buttons, and what it costs in percent. */
  pick: string; pickSub: string; leave: string; change: string; traits(speed: number, dmg: number): string;
  /** Said once, at the first box and at the first hole. */
  jumpTip: string; jumpSub: string; gapSub: string;
  /** Ways to look at it: from above, from behind the hero, through their eyes. */
  view: string; views: [string, string, string];
  noItem: string; leap: string; reloading: string; popup: string;
  holds: [string, string][]; runs: string[]; opened: string[]; hurry: string;
  board: string; boardSub(s: number): string; boardLeft(s: number): string;
  fuse(s: number): string; go: string; goSub(s: number): string;
  alive(n: number): string; hunt(n: number): string;
  first(who: string): string; firstSub: string; youTurned: string; youTurnedTouch: string; youTurnedKeys: string;
  /** Lines of the feed, with {a} and {b} for names. */
  fed: { first: string; crash: string; pit: string; bite: string; got: string };
  won: string; left: string; lost: string;
  wonStory(n: number, time: string): string; leftStory(n: number): string; lostStory(stage: number): string;
  bitten(stage: number, how: 'crash' | 'pit' | '', bites: number): string; late: string; time(m: number, s: number): string;
  out(kills: number): string; missed: string; zombie(bites: number): string; record(plays: number, wins: number): string;
  gates: [string, string]; captcha: string; tab: string; crash: [string, string];
  /** Big words on the floor: footer, download, comments, picture, home. */
  floor: string[]; cookie: string; ok: string;
  /** Labels of the blocks, by the Chinese one in map.ts. */
  labels: Record<string, string>;
}

/** 0.9 as −10%. */
const share = (v: number, same: string) => { const n = Math.round((v - 1) * 100); return n ? `${n > 0 ? '+' : '−'}${Math.abs(n)}%` : same; };

const zh: Words = {
  title: '撤离 404',
  intro: '网页感染了。十二个人从页脚往顶部逃，路上守住四个点，最后挤上“新标签页”。被抓到的人会变成丧尸，回头追自己的队友。',
  keys: [['W A S D', '走'], ['鼠标', '瞄准，按住开枪'], ['空格', '跳上箱子和台阶，跳过缺口，掉下去就变丧尸'], ['E 或右键', '用道具，变丧尸后是猛扑'], ['R', '装弹'], ['B', SHOP_WORDS.zh.key], SHOP_WORDS.zh.fetch],
  fingers: [['按住屏幕拖动', '走'], ['开枪', '自动'], ['跳跃', '走到箱子或缺口边自动跳，另一只手点屏幕也能跳，掉下去就变丧尸'], ['右下按钮', '用道具，变丧尸后是猛扑'], SHOP_WORDS.zh.fetch],
  padKeys: [['{lstick}', '走'], ['{rstick}', '瞄准，不推时自动对准最近的丧尸'], ['{r2}', '开枪'], ['{south}', '跳上箱子和台阶，跳过缺口，掉下去就变丧尸'], ['{l2} 或 {east}', '用道具，变丧尸后是猛扑'], ['{west}', '装弹'], ['{north}', SHOP_WORDS.zh.key], ['{menu}', '暂停'], SHOP_WORDS.zh.fetch],
  padJump: '按 {south} 跳', padTurned: '去抓剩下的人，按 {r2} 可以猛扑',
  start: '开始撤离', again: '再来一局', resume: '继续', restart: '重新开始', paused: '暂停', soundOff: '关闭声音', soundOn: '打开声音', hall: '全部游戏', useIt: '使用道具',
  names: ['你', '已读不回', '旁观者', '第一名', '原作者', '路人', '优等生', '夜猫子', '懒骨头', '前排观众', '置顶', '匿名用户'],
  guns: { ...SHOP_WORDS.zh.guns, rifle: '步枪', shotgun: '霰弹枪', smg: '冲锋枪', hammer: 'DEL 键锤', shield: '广告拦截盾', rocket: 'DDoS 火箭筒', dart: '光标飞镖', loadBeam: '加载条光束', pinMine: '置顶图钉', webCrawler: '网络爬虫', wifiRouter: 'Wi-Fi 路由器', scrollSaw: '滚动条电锯', lagGun: '卡顿枪' }, items: { nade: SHOP_WORDS.zh.nade, freeze: '冰冻', wall: '火墙' },
  shop: SHOP_WORDS.zh, heroes: HERO_WORDS.zh, pick: '选一个角色', pickSub: '绝活会自己触发，变成丧尸后就没有了。队友也各有绝活。', leave: '出发', change: '换角色', traits: (s, d) => `走路 ${share(s, '标准')}，枪伤 ${share(d, '标准')}`,
  jumpTip: '按 [空格] 跳', jumpSub: '亮边的箱子和台阶都能跳上去', gapSub: '掉进缺口会直接变成丧尸',
  view: '视角', views: ['俯视', '3D 背后', '3D 第一人称'],
  noItem: '没有道具', leap: '猛扑', reloading: '装弹中', popup: '弹窗',
  holds: [['守住下载门', '下载完门才会开'], ['站进圈里完成验证', '圈里人越多越快'], ['守到图片加载完', '加载出来的部分就是桥'], ['守住，鼠标正在赶来', '等它来点开新标签页']],
  runs: ['往上跑，去下载门', '穿过评论区', '去断开的图片', '最后一段，冲向新标签页'],
  opened: ['门开了，快走', '验证通过，门开了', '桥通了，快过去'], hurry: '蓝屏马上从下面追上来',
  board: '站到按钮上', boardSub: (s) => `${s} 秒后点击，不在上面的人会被留下`, boardLeft: (s) => `站到按钮上，还剩 ${s} 秒`,
  fuse: (s) => `${s} 秒后有人变异，先往上跑`, go: '一起逃到页面顶部', goSub: (s) => `${s} 秒后，队伍里会有一个人变成丧尸`,
  alive: (n) => `${n} 人还活着`, hunt: (n) => `抓住剩下的 ${n} 个人`,
  first: (w) => `${w}变异了`, firstSub: '被抓到就会变成丧尸，快跑', youTurned: '你变成丧尸了', youTurnedTouch: '去抓剩下的人，按右下按钮可以猛扑', youTurnedKeys: '去抓剩下的人，点鼠标或按 [E] 可以猛扑',
  fed: { first: '{a} 变异了', crash: '{a} 被崩溃的网页吞掉', pit: '{a} 掉进缺口，变成丧尸', bite: '{a} 感染了 {b}', got: '拿到 {a}' },
  won: '撤离成功', left: '你被留下了', lost: '全员感染',
  wonStory: (n, t) => `12 个人里有 ${n} 个跑了出去，用了 ${t}。`, leftStory: (n) => `${n} 个队友跑了出去。`, lostStory: (s) => `没有人到达终点，倒在第 ${s} 关，共 4 关。`,
  bitten: (s, c, n) => `你在第 ${s} 关${c === 'pit' ? '掉进缺口变成丧尸' : c ? '被蓝屏吞掉' : '被感染'}，之后又感染了 ${n} 个人。`, late: '鼠标点下去的时候，你不在按钮上。', time: (m, s) => `${m} 分 ${s} 秒`,
  out: (n) => `逃出，击倒 ${n}`, missed: '没赶上', zombie: (n) => `丧尸，感染 ${n}`, record: (p, w) => `一共玩了 ${p} 局，撤离 ${w} 次`,
  gates: ['正在下载 出口.zip', '安全验证'], captcha: '我不是丧尸', tab: '新标签页', crash: ['这部分网页已经崩溃。', '别回头，往上跑。'],
  floor: ['页脚', '下载', '评论区', '图片', '首页'], cookie: '接受 Cookie？', ok: '好', labels: {},
};

const en: Words = {
  title: 'Exit 404',
  intro: 'The page is infected. Twelve of you run from the footer to the top, hold four spots on the way and squeeze onto “New tab”. Whoever gets caught turns into a zombie and goes after the rest.',
  keys: [['W A S D', 'walk'], ['Mouse', 'aim, hold to shoot'], ['Space', 'jump onto boxes and over gaps, falling in turns you zombie'], ['E or right click', 'use item, or pounce as a zombie'], ['R', 'reload'], ['B', SHOP_WORDS.en.key], SHOP_WORDS.en.fetch],
  fingers: [['Hold and drag', 'walk'], ['Shooting', 'automatic'], ['Jumping', 'automatic at boxes and gaps, or tap with the other thumb. Falling in turns you zombie'], ['Bottom right', 'use item, or pounce as a zombie'], SHOP_WORDS.en.fetch],
  padKeys: [['{lstick}', 'walk'], ['{rstick}', 'aim, or let go to aim at the nearest zombie'], ['{r2}', 'shoot'], ['{south}', 'jump onto boxes and over gaps, falling in turns you zombie'], ['{l2} or {east}', 'use item, or pounce as a zombie'], ['{west}', 'reload'], ['{north}', SHOP_WORDS.en.key], ['{menu}', 'pause'], SHOP_WORDS.en.fetch],
  padJump: 'Press {south} to jump', padTurned: 'Catch the others. Press {r2} to pounce',
  start: 'Start running', again: 'Play again', resume: 'Resume', restart: 'Restart', paused: 'Paused', soundOff: 'Sound off', soundOn: 'Sound on', hall: 'All games', useIt: 'Use item',
  names: ['You', 'Seen 21:04', 'Lurker', 'First!', 'OP', 'Passerby', 'Hall Monitor', 'Night Owl', 'Slacker', 'Front Row', 'Pinned', 'Anonymous'],
  guns: { ...SHOP_WORDS.en.guns, rifle: 'Rifle', shotgun: 'Shotgun', smg: 'SMG', hammer: 'DEL hammer', shield: 'Ad block shield', rocket: 'DDoS launcher', dart: 'Cursor dart', loadBeam: 'Loading beam', pinMine: 'Pinned post', webCrawler: 'Web crawler', wifiRouter: 'Wi-Fi router', scrollSaw: 'Scrollbar saw', lagGun: 'Lag gun' }, items: { nade: SHOP_WORDS.en.nade, freeze: 'Freeze', wall: 'Firewall' },
  shop: SHOP_WORDS.en, heroes: HERO_WORDS.en, pick: 'Choose your hero', pickSub: 'Gifts go off by themselves and are gone once you turn. Your teammates have theirs too.', leave: 'Go', change: 'Change hero', traits: (s, d) => `Speed ${share(s, 'normal')}, gun damage ${share(d, 'normal')}`,
  jumpTip: 'Press [Space] to jump', jumpSub: 'You can jump onto anything with a bright rim', gapSub: 'Fall into a gap and you turn zombie',
  view: 'View', views: ['From above', '3D behind', '3D first person'],
  noItem: 'No item', leap: 'Pounce', reloading: 'reloading', popup: 'A popup',
  holds: [['Hold the download gate', 'It opens when the download is done'], ['Stand in the circle to verify', 'More people make it faster'], ['Hold until the picture loads', 'What has loaded is your bridge'], ['Hold on, the cursor is coming', 'It will click the new tab for you']],
  runs: ['Run up to the download gate', 'Cross the comments', 'Get to the broken picture', 'Last stretch, to the new tab'],
  opened: ['Gate open, go', 'Verified, gate open', 'The bridge is up, cross'], hurry: 'The blue screen is coming from below',
  board: 'Get on the button', boardSub: (s) => `Click in ${s} seconds. Anyone not on it stays behind`, boardLeft: (s) => `Get on the button, ${s} s left`,
  fuse: (s) => `Someone turns in ${s} s, run up`, go: 'Reach the top of the page', goSub: (s) => `In ${s} seconds one of you turns into a zombie`,
  alive: (n) => `${n} still human`, hunt: (n) => `Catch the last ${n}`,
  first: (w) => `${w} has turned`, firstSub: 'Get caught and you turn too. Run', youTurned: 'You are a zombie', youTurnedTouch: 'Catch the others. The button pounces', youTurnedKeys: 'Catch the others. Click or press [E] to pounce',
  fed: { first: '{a} has turned', crash: '{a} was lost to the crash', pit: '{a} fell in and turned', bite: '{a} infected {b}', got: 'Got {a}' },
  won: 'You got out', left: 'Left behind', lost: 'All infected',
  wonStory: (n, t) => `${n} of 12 got away in ${t}.`, leftStory: (n) => `${n} of your team got away.`, lostStory: (s) => `Nobody reached the end. It was over at stage ${s} of 4.`,
  bitten: (s, c, n) => `You ${c === 'pit' ? 'fell into a gap' : c ? 'were lost to the crash' : 'were infected'} at stage ${s} and infected ${n} more.`, late: 'You were not on the button when it was clicked.', time: (m, s) => `${m} min ${s} s`,
  out: (n) => `Out, downed ${n}`, missed: 'Too late', zombie: (n) => `Zombie, infected ${n}`, record: (p, w) => `Rounds: ${p}, escapes: ${w}`,
  gates: ['Downloading exit.zip', 'Security check'], captcha: 'I’m not a zombie', tab: 'New tab', crash: ['This part of the page has crashed.', 'Don’t look back. Run up.'],
  floor: ['FOOTER', 'DOWNLOAD', 'COMMENTS', 'IMAGE', 'HOME'], cookie: 'Cookies?', ok: 'OK',
  labels: { 相关链接: 'Links', 回到顶部: 'To top', 恭喜中奖: 'YOU WON', 联系我们: 'Contact us', 搜索本站: 'Search this site', 取消: 'Cancel', 重试: 'Try again', '我第一个！': 'First!', 说得对: 'This.', 来得真早: 'Here early', '广告': 'AD', 看过了: 'Read it', '有人吗？': 'Anyone?', 快跑: 'Run', 换一张: 'New one', 跳过: 'Skip', 图片加载失败: 'Image failed', 搜索: 'Search', 登录: 'Log in', 限时: 'HURRY', 导航: 'Menu', 首页: 'Home', 关于: 'About' },
};

const fr: Words = {
  title: 'Exit 404',
  intro: 'La page est infectée. À douze, vous courez du pied de page jusqu’en haut, vous tenez quatre positions et vous montez sur «\u00a0Nouvel onglet\u00a0». Qui se fait attraper devient zombie et poursuit les autres.',
  keys: [['W A S D', 'marcher'], ['Souris', 'viser, maintenir pour tirer'], ['Espace', 'sauter sur les caisses et les trous, y tomber rend zombie'], ['E ou clic droit', 'objet, ou attaque en zombie'], ['R', 'recharger'], ['B', SHOP_WORDS.fr.key], SHOP_WORDS.fr.fetch],
  fingers: [['Glisser le doigt', 'marcher'], ['Tir', 'automatique'], ['Saut', 'automatique devant une caisse ou un trou, ou touchez avec l’autre pouce. Y tomber rend zombie'], ['Bouton en bas à droite', 'objet, ou attaque en zombie'], SHOP_WORDS.fr.fetch],
  padKeys: [['{lstick}', 'marcher'], ['{rstick}', 'viser, ou relâcher pour viser le zombie le plus proche'], ['{r2}', 'tirer'], ['{south}', 'sauter sur les caisses et les trous, y tomber rend zombie'], ['{l2} ou {east}', 'objet, ou attaque en zombie'], ['{west}', 'recharger'], ['{north}', SHOP_WORDS.fr.key], ['{menu}', 'pause'], SHOP_WORDS.fr.fetch],
  padJump: '{south} pour sauter', padTurned: 'Attrapez les autres. {r2} pour attaquer',
  start: 'Fuir', again: 'Rejouer', resume: 'Reprendre', restart: 'Recommencer', paused: 'Pause', soundOff: 'Couper le son', soundOn: 'Activer le son', hall: 'Tous les jeux', useIt: 'Utiliser l’objet',
  names: ['Vous', 'Vu à 21h04', 'Fantôme', 'Preums', 'Auteur', 'Passant', 'Premier rang', 'Insomniaque', 'Glandeur', 'Spectateur', 'Épinglé', 'Anonyme'],
  guns: { ...SHOP_WORDS.fr.guns, rifle: 'Fusil', shotgun: 'Fusil à pompe', smg: 'Mitraillette', hammer: 'Marteau DEL', shield: 'Bouclier antipub', rocket: 'Lance-DDoS', dart: 'Fléchette curseur', loadBeam: 'Rayon de chargement', pinMine: 'Post épinglé', webCrawler: 'Robot d’indexation', wifiRouter: 'Routeur Wi-Fi', scrollSaw: 'Scie de défilement', lagGun: 'Pistolet à lag' }, items: { nade: SHOP_WORDS.fr.nade, freeze: 'Gel', wall: 'Pare-feu' },
  shop: SHOP_WORDS.fr, heroes: HERO_WORDS.fr, pick: 'Choisissez un héros', pickSub: 'Les dons se déclenchent seuls et disparaissent une fois zombie. Vos coéquipiers ont aussi les leurs.', leave: 'Partir', change: 'Changer de héros', traits: (s, d) => `Vitesse ${share(s, 'normale')}, dégâts ${share(d, 'normaux')}`,
  jumpTip: '[Espace] pour sauter', jumpSub: 'On peut monter sur tout ce qui a un bord clair', gapSub: 'Qui tombe dans un trou devient zombie',
  view: 'Vue', views: ['De haut', '3D de dos', '3D subjective'],
  noItem: 'Aucun objet', leap: 'Attaque', reloading: 'recharge', popup: 'Un pop-up',
  holds: [['Tenez la porte', 'Elle s’ouvre à la fin du téléchargement'], ['Restez dans le cercle', 'Plus vous êtes nombreux, plus ça va vite'], ['Tenez jusqu’au bout du chargement', 'L’image chargée sert de pont'], ['Tenez bon, le curseur arrive', 'Il va cliquer sur le nouvel onglet']],
  runs: ['Montez jusqu’à la porte', 'Traversez les commentaires', 'Rejoignez l’image cassée', 'Dernière ligne droite'],
  opened: ['Porte ouverte, filez', 'Vérifié, porte ouverte', 'Le pont est prêt, traversez'], hurry: 'L’écran bleu monte derrière vous',
  board: 'Montez sur le bouton', boardSub: (s) => `Clic dans ${s} secondes. Les autres resteront là`, boardLeft: (s) => `Sur le bouton\u00a0! Encore ${s} s`,
  fuse: (s) => `Un zombie dans ${s} s, montez`, go: 'Fuyez en haut de la page', goSub: (s) => `Dans ${s} secondes, l’un de vous devient zombie`,
  alive: (n) => `Encore humains\u00a0: ${n}`, hunt: (n) => `À attraper\u00a0: ${n}`,
  first: (w) => `Mutation\u00a0: ${w}`, firstSub: 'Qui se fait attraper devient zombie. Courez', youTurned: 'Vous êtes un zombie', youTurnedTouch: 'Attrapez les autres. Le bouton lance l’attaque', youTurnedKeys: 'Attrapez les autres. Clic ou [E] pour attaquer',
  fed: { first: 'Mutation\u00a0: {a}', crash: 'Avalé par le plantage\u00a0: {a}', pit: 'Tombé dans un trou\u00a0: {a}', bite: '{a} a infecté {b}', got: 'Obtenu\u00a0: {a}' },
  won: 'Vous êtes dehors', left: 'Abandonné', lost: 'Tous infectés',
  wonStory: (n, t) => `${n} sur 12 se sont enfuis en ${t}.`, leftStory: (n) => `Coéquipiers sauvés\u00a0: ${n}.`, lostStory: (s) => `Personne n’est arrivé au bout. Fin à l’étape ${s} sur 4.`,
  bitten: (s, c, n) => `${c === 'pit' ? 'Vous êtes tombé dans un trou' : c ? 'Le plantage vous a eu' : 'Vous avez été infecté'} à l’étape ${s}. Vos victimes ensuite\u00a0: ${n}.`, late: 'Vous n’étiez pas sur le bouton au moment du clic.', time: (m, s) => `${m} min ${s} s`,
  out: (n) => `Dehors, abattus\u00a0: ${n}`, missed: 'Trop tard', zombie: (n) => `Zombie, infectés\u00a0: ${n}`, record: (p, w) => `Parties\u00a0: ${p}, évasions\u00a0: ${w}`,
  gates: ['Téléchargement de sortie.zip', 'Vérification'], captcha: 'Pas un zombie', tab: 'Nouvel onglet', crash: ['Cette partie de la page a planté.', 'Ne vous retournez pas. Montez.'],
  floor: ['PIED', 'FICHIER', 'AVIS', 'IMAGE', 'ACCUEIL'], cookie: 'Cookies\u00a0?', ok: 'OK',
  labels: { 相关链接: 'Liens', 回到顶部: 'En haut', 恭喜中奖: 'GAGNÉ\u00a0!', 联系我们: 'Contact', 搜索本站: 'Rechercher', 取消: 'Annuler', 重试: 'Réessayer', '我第一个！': 'Preums\u00a0!', 说得对: 'Tout pareil', 来得真早: 'Je regarde', '广告': 'PUB', 看过了: 'Lu', '有人吗？': 'Il y a qqn\u00a0?', 快跑: 'Fuyez', 换一张: 'Autre', 跳过: 'Passer', 图片加载失败: 'Image absente', 搜索: 'Chercher', 登录: 'Connexion', 限时: 'VITE', 导航: 'Menu', 首页: 'Accueil', 关于: 'À propos' },
};

const de: Words = {
  title: 'Exit 404',
  intro: 'Die Seite ist infiziert. Zu zwölft rennt ihr von der Fußzeile nach ganz oben, haltet unterwegs vier Stellungen und drängt euch auf „Neuer Tab“. Wer erwischt wird, wird zum Zombie und jagt die anderen.',
  keys: [['W A S D', 'laufen'], ['Maus', 'zielen, gedrückt halten zum Schießen'], ['Leertaste', 'auf Kisten und über Lücken springen, wer hineinfällt, wird Zombie'], ['E oder Rechtsklick', 'Gegenstand, als Zombie Angriff'], ['R', 'nachladen'], ['B', SHOP_WORDS.de.key], SHOP_WORDS.de.fetch],
  fingers: [['Halten und ziehen', 'laufen'], ['Schießen', 'automatisch'], ['Springen', 'automatisch an Kisten und Lücken, oder mit dem anderen Daumen tippen. Wer hineinfällt, wird Zombie'], ['Knopf unten rechts', 'Gegenstand, als Zombie Angriff'], SHOP_WORDS.de.fetch],
  padKeys: [['{lstick}', 'laufen'], ['{rstick}', 'zielen, losgelassen zielst du auf den nächsten Zombie'], ['{r2}', 'schießen'], ['{south}', 'auf Kisten und über Lücken springen, wer hineinfällt, wird Zombie'], ['{l2} oder {east}', 'Gegenstand, als Zombie Angriff'], ['{west}', 'nachladen'], ['{north}', SHOP_WORDS.de.key], ['{menu}', 'Pause'], SHOP_WORDS.de.fetch],
  padJump: '{south} zum Springen', padTurned: 'Fang die anderen. {r2} zum Angreifen',
  start: 'Los, raus hier', again: 'Noch eine Runde', resume: 'Weiter', restart: 'Neu starten', paused: 'Pause', soundOff: 'Ton aus', soundOn: 'Ton an', hall: 'Alle Spiele', useIt: 'Gegenstand benutzen',
  names: ['Du', 'Gelesen 21:04', 'Mitleser', 'Erster!', 'OP', 'Passant', 'Streber', 'Nachteule', 'Faulpelz', 'Erste Reihe', 'Angepinnt', 'Anonym'],
  guns: { ...SHOP_WORDS.de.guns, rifle: 'Gewehr', shotgun: 'Schrotflinte', smg: 'MP', hammer: 'DEL-Hammer', shield: 'Werbeblocker-Schild', rocket: 'DDoS-Werfer', dart: 'Cursor-Pfeil', loadBeam: 'Ladebalken-Strahl', pinMine: 'Angepinnter Post', webCrawler: 'Web-Crawler', wifiRouter: 'WLAN-Router', scrollSaw: 'Scrollbalken-Säge', lagGun: 'Lag-Pistole' }, items: { nade: SHOP_WORDS.de.nade, freeze: 'Frost', wall: 'Firewall' },
  shop: SHOP_WORDS.de, heroes: HERO_WORDS.de, pick: 'Wähle deinen Helden', pickSub: 'Gaben wirken von selbst und sind weg, sobald du Zombie bist. Dein Team hat auch welche.', leave: 'Los', change: 'Anderer Held', traits: (s, d) => `Tempo ${share(s, 'normal')}, Waffenschaden ${share(d, 'normal')}`,
  jumpTip: '[Leertaste] zum Springen', jumpSub: 'Auf alles mit hellem Rand kannst du springen', gapSub: 'Wer in eine Lücke fällt, wird zum Zombie',
  view: 'Ansicht', views: ['Von oben', '3D von hinten', '3D Ich-Sicht'],
  noItem: 'Kein Gegenstand', leap: 'Angriff', reloading: 'lädt nach', popup: 'Ein Pop-up',
  holds: [['Haltet das Download-Tor', 'Es öffnet, wenn der Download fertig ist'], ['Bleibt im Kreis', 'Je mehr drin stehen, desto schneller'], ['Haltet, bis das Bild geladen ist', 'Der geladene Teil ist eure Brücke'], ['Haltet durch, der Zeiger kommt', 'Er klickt den neuen Tab für euch an']],
  runs: ['Hoch zum Download-Tor', 'Durch die Kommentare', 'Zum kaputten Bild', 'Endspurt zum neuen Tab'],
  opened: ['Tor offen, los', 'Geprüft, Tor offen', 'Die Brücke steht, rüber'], hurry: 'Von unten kommt der Bluescreen',
  board: 'Rauf auf den Knopf', boardSub: (s) => `Klick in ${s} Sekunden. Wer nicht drauf steht, bleibt hier`, boardLeft: (s) => `Rauf auf den Knopf, noch ${s} s`,
  fuse: (s) => `Mutation in ${s} s, lauft hoch`, go: 'Flieht nach ganz oben', goSub: (s) => `In ${s} Sekunden wird einer von euch zum Zombie`,
  alive: (n) => `Noch Menschen: ${n}`, hunt: (n) => `Noch zu fangen: ${n}`,
  first: (w) => `Mutiert: ${w}`, firstSub: 'Wer erwischt wird, wird zum Zombie. Lauf', youTurned: 'Du bist ein Zombie', youTurnedTouch: 'Fang die anderen. Der Knopf startet den Angriff', youTurnedKeys: 'Fang die anderen. Klick oder [E] zum Angreifen',
  fed: { first: 'Mutiert: {a}', crash: 'Vom Absturz erwischt: {a}', pit: 'In die Lücke gefallen: {a}', bite: '{a} infiziert {b}', got: 'Erhalten: {a}' },
  won: 'Entkommen', left: 'Zurückgelassen', lost: 'Alle infiziert',
  wonStory: (n, t) => `${n} von 12 sind in ${t} entkommen.`, leftStory: (n) => `Entkommen aus deinem Team: ${n}.`, lostStory: (s) => `Niemand kam ans Ziel. Schluss in Abschnitt ${s} von 4.`,
  bitten: (s, c, n) => `In Abschnitt ${s} ${c === 'pit' ? 'bist du in eine Lücke gefallen' : c ? 'hat dich der Absturz erwischt' : 'hat dich ein Zombie infiziert'}. Danach von dir infiziert: ${n}.`, late: 'Beim Klick standest du nicht auf dem Knopf.', time: (m, s) => `${m} min ${s} s`,
  out: (n) => `Entkommen, erledigt: ${n}`, missed: 'Zu spät', zombie: (n) => `Zombie, infiziert: ${n}`, record: (p, w) => `Runden: ${p}, entkommen: ${w}`,
  gates: ['Download: ausgang.zip', 'Sicherheitsprüfung'], captcha: 'Kein Zombie', tab: 'Neuer Tab', crash: ['Dieser Teil der Seite ist abgestürzt.', 'Nicht umdrehen. Nach oben.'],
  floor: ['FUSS', 'DOWNLOAD', 'FORUM', 'BILD', 'START'], cookie: 'Cookies?', ok: 'OK',
  labels: { 相关链接: 'Links', 回到顶部: 'Hoch', 恭喜中奖: 'GEWONNEN', 联系我们: 'Kontakt', 搜索本站: 'Seite durchsuchen', 取消: 'Abbrechen', 重试: 'Nochmal', '我第一个！': 'Erster!', 说得对: 'Stimmt genau', 来得真早: 'Ich schau zu', '广告': 'WERBUNG', 看过了: 'Gelesen', '有人吗？': 'Jemand da?', 快跑: 'Lauft', 换一张: 'Neues', 跳过: 'Weiter', 图片加载失败: 'Bild fehlt', 搜索: 'Suche', 登录: 'Anmelden', 限时: 'NUR HEUTE', 导航: 'Menü', 首页: 'Start', 关于: 'Über uns' },
};

const pt: Words = {
  title: 'Exit 404',
  intro: 'A página foi infectada. Doze pessoas correm do rodapé até o topo, seguram quatro pontos no caminho e sobem em “Nova guia”. Quem é pego vira zumbi e vai atrás dos outros.',
  keys: [['W A S D', 'andar'], ['Mouse', 'mirar, segure para atirar'], ['Espaço', 'pular em caixas e sobre buracos, quem cai vira zumbi'], ['E ou botão direito', 'usar item, ou atacar como zumbi'], ['R', 'recarregar'], ['B', SHOP_WORDS.pt.key], SHOP_WORDS.pt.fetch],
  fingers: [['Segure e arraste', 'andar'], ['Tiro', 'automático'], ['Pulo', 'automático em caixas e buracos, ou toque com o outro polegar'], ['Botão no canto direito', 'usar item, ou atacar como zumbi'], SHOP_WORDS.pt.fetch],
  padKeys: [['{lstick}', 'andar'], ['{rstick}', 'mirar, ou solte para mirar no zumbi mais próximo'], ['{r2}', 'atirar'], ['{south}', 'pular em caixas e sobre buracos, quem cai vira zumbi'], ['{l2} ou {east}', 'usar item, ou atacar como zumbi'], ['{west}', 'recarregar'], ['{north}', SHOP_WORDS.pt.key], ['{menu}', 'pausar'], SHOP_WORDS.pt.fetch],
  padJump: '{south} para pular', padTurned: 'Pegue os outros. {r2} para atacar',
  start: 'Começar a fuga', again: 'Jogar de novo', resume: 'Continuar', restart: 'Recomeçar', paused: 'Pausa', soundOff: 'Desligar som', soundOn: 'Ligar som', hall: 'Todos os jogos', useIt: 'Usar item',
  names: ['Você', 'Visto às 21:04', 'Fantasma', 'Primeiro!', 'Autor', 'Figurante', 'CDF', 'Coruja', 'Enrolão', 'Plateia', 'Fixado', 'Anônimo'],
  guns: { ...SHOP_WORDS.pt.guns, rifle: 'Fuzil', shotgun: 'Espingarda', smg: 'Submetralhadora', hammer: 'Martelo DEL', shield: 'Escudo antianúncio', rocket: 'Lança-DDoS', dart: 'Dardo de cursor', loadBeam: 'Raio de carregamento', pinMine: 'Post fixado', webCrawler: 'Rastreador web', wifiRouter: 'Roteador Wi-Fi', scrollSaw: 'Serra de rolagem', lagGun: 'Arma de lag' }, items: { nade: SHOP_WORDS.pt.nade, freeze: 'Gelo', wall: 'Firewall' },
  shop: SHOP_WORDS.pt, heroes: HERO_WORDS.pt, pick: 'Escolha seu herói', pickSub: 'Os dons disparam sozinhos e somem quando você vira zumbi. Seus colegas também têm os deles.', leave: 'Partir', change: 'Trocar de herói', traits: (s, d) => `Velocidade ${share(s, 'normal')}, dano das armas ${share(d, 'normal')}`,
  jumpTip: '[Espaço] para pular', jumpSub: 'Dá para subir em tudo que tem borda clara', gapSub: 'Quem cai num buraco vira zumbi',
  view: 'Visão', views: ['De cima', '3D por trás', '3D 1ª pessoa'],
  noItem: 'Sem item', leap: 'Bote', reloading: 'recarregando', popup: 'Um pop-up',
  holds: [['Segurem o portão', 'Ele abre quando o download terminar'], ['Fiquem no círculo', 'Quanto mais gente, mais rápido'], ['Segurem até a imagem carregar', 'A parte carregada é a ponte'], ['Aguentem, o cursor está vindo', 'Ele vai clicar na nova guia']],
  runs: ['Subam até o portão', 'Atravessem os comentários', 'Vão até a imagem quebrada', 'Reta final até a nova guia'],
  opened: ['Portão aberto, vão', 'Verificado, portão aberto', 'A ponte está pronta, passem'], hurry: 'A tela azul vem subindo',
  board: 'Subam no botão', boardSub: (s) => `Clique em ${s} segundos. Quem não estiver em cima fica`, boardLeft: (s) => `Subam no botão, faltam ${s} s`,
  fuse: (s) => `Mutação em ${s} s, subam`, go: 'Fujam até o topo da página', goSub: (s) => `Em ${s} segundos, um de vocês vira zumbi`,
  alive: (n) => `Ainda humanos: ${n}`, hunt: (n) => `Faltam pegar: ${n}`,
  first: (w) => `Virou zumbi: ${w}`, firstSub: 'Quem é pego vira zumbi. Corra', youTurned: 'Você virou zumbi', youTurnedTouch: 'Pegue os outros. O botão dá o bote', youTurnedKeys: 'Pegue os outros. Clique ou [E] para atacar',
  fed: { first: '{a} virou zumbi', crash: 'Engolido pela falha: {a}', pit: 'Caiu no buraco: {a}', bite: '{a} infectou {b}', got: 'Pegou: {a}' },
  won: 'Você escapou', left: 'Ficou para trás', lost: 'Todos infectados',
  wonStory: (n, t) => `${n} de 12 escaparam em ${t}.`, leftStory: (n) => `Colegas que escaparam: ${n}.`, lostStory: (s) => `Ninguém chegou ao fim. Acabou na etapa ${s} de 4.`,
  bitten: (s, c, n) => `${c === 'pit' ? 'Você caiu num buraco' : c ? 'A falha pegou você' : 'Você foi infectado'} na etapa ${s}. Infectados por você depois: ${n}.`, late: 'Você não estava no botão na hora do clique.', time: (m, s) => `${m} min ${s} s`,
  out: (n) => `Escapou, derrubou ${n}`, missed: 'Tarde demais', zombie: (n) => `Zumbi, infectou ${n}`, record: (p, w) => `Partidas: ${p}, fugas: ${w}`,
  gates: ['Baixando saida.zip', 'Verificação'], captcha: 'Não sou zumbi', tab: 'Nova guia', crash: ['Esta parte da página travou.', 'Não olhe para trás. Suba.'],
  floor: ['RODAPÉ', 'BAIXAR', 'FÓRUM', 'IMAGEM', 'INÍCIO'], cookie: 'Cookies?', ok: 'OK',
  labels: { 相关链接: 'Links', 回到顶部: 'Ao topo', 恭喜中奖: 'GANHOU!', 联系我们: 'Contato', 搜索本站: 'Buscar no site', 取消: 'Cancelar', 重试: 'De novo', '我第一个！': 'Primeiro!', 说得对: 'Concordo', 来得真早: 'Só olhando', '广告': 'ANÚNCIO', 看过了: 'Lido', '有人吗？': 'Tem alguém?', 快跑: 'Corram', 换一张: 'Outra', 跳过: 'Pular', 图片加载失败: 'Imagem falhou', 搜索: 'Buscar', 登录: 'Entrar', 限时: 'SÓ HOJE', 导航: 'Menu', 首页: 'Início', 关于: 'Sobre' },
};

export const ALL = { zh, en, fr, de, pt };
export const T: Words = ALL[document.documentElement.lang.slice(0, 2).toLowerCase() as 'zh'] || en;
