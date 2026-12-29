// Every word of the sea battle, in the five languages of the website. The page's own `lang` picks one.
import { HERO_WORDS } from '../content/words';
import type { HeroId } from '../content/cast';
import type { Kind, Plane, Skill } from './data';
import type { HitKind } from './sim';
import type { ChartId } from './chart';

/** The name of the game, and nowhere else. */
const NAME = { zh: '封锁端口', other: 'Port Blocked' };
/** One line for each way to play: keys and mouse, a gamepad with its buttons as `Pad.fill` wants them, and thumbs. */
export type Said = [keys: string, pad: string, touch: string];
export interface Words {
  title: string;
  kinds: Record<Kind, string>; about: Record<Kind, string>; stats: [hp: string, speed: string, range: string, hiding: string];
  charts: Record<ChartId, string>; skills: Record<Skill, string>; bells: string[];
  he: string; ap: string; torp: string; control: string; planes: Record<Plane, string>;
  hits: Record<HitKind | 'fire' | 'flood' | 'sunk' | 'spotted' | 'plane', string>;
  broke: Record<'turret' | 'rudder' | 'engine', string>;
  mode: string; duel: string; few: string; versus(a: number, b: number): string; sea: string; computer: string; levels: [string, string, string];
  aboutDuel: string; aboutFew: string; bestFew(stars: string): string;
  dress: string; flag: string; coat: string; plain: string; dressed: string; worn(flag: string, coat: string): string;
  start: string; help: string; hall: string; back: string;
  paused: string; controls: string; resume: string; quit: string; again: string; settings: string; sound: string; on: string; off: string;
  marks: string; keys: [string, string][]; pad: [string, string][]; hands: [string, string][];
  /** On round buttons of 54 pixels, so as short as can be. */
  fire: string; scope: string; zoom: string; lock: string; map: string; pause: string; strike: string; home: string; fast: string; slow: string; more: string; less: string;
  knots: string; km(n: number): string; secs(n: number): string;
  seen: string; damage: string; fires(n: number): string; floods(n: number): string; aground: string; far: string; auto: Said;
  chart: Said; close: string;
  begin: Record<'duel' | 'few', string>; ring: string; outside: string;
  sank(a: string, b: string): string; lost(b: string): string; ship(name: string, kind: string): string; you: string; watch(n: string): Said; torpWarn: string; raid: string; kill(n: string): string;
  fly: { take: Said; none: string; start: Said; drop: Said; wait(n: number): string; live: string; lost: string };
  won: string; defeat: string; even: string; story: Record<'sunkAll' | 'allLost' | 'timeUs' | 'timeThem' | 'timeFew', string>; took(s: string): string;
  table: [string, string, string, string, string, string, string]; no3d: string;
}

const zh: Words = {
  title: NAME.zh,
  kinds: { dd: '驱逐舰', ca: '巡洋舰', bb: '战列舰', cv: '航母' },
  about: { dd: '小而快，难被发现。摸近了放鱼雷，被发现就放烟。', ca: '射得快，什么都能打。雷达能照出烟里的船。', bb: '血最厚，炮最重，射得最远。转身和装弹都慢。', cv: '不靠炮，靠三种纸飞机中队。飞机你亲自开，船躲在后面。' },
  stats: ['血量', '航速', '射程', '隐蔽'],
  charts: { strip: '侧边栏', popups: '弹窗群岛', hero: '大横幅' },
  skills: { smoke: '烟幕', boost: '加速', radar: '雷达', heal: '维修', spotter: '远射', guard: '战斗机' },
  bells: ['倒车', '停', '1/4', '1/2', '3/4', '全速'],
  he: '高爆弹', ap: '穿甲弹', torp: '鱼雷', control: '损管', planes: { rocket: '火箭机', torp: '鱼雷机', bomb: '轰炸机' },
  hits: { deep: '击中核心', hit: '击穿', over: '过穿', bounce: '弹开', stop: '没打穿', torp: '鱼雷命中', fire: '起火', flood: '漏水', sunk: '击沉', spotted: '发现', plane: '击落飞机' },
  broke: { turret: '炮塔被打坏', rudder: '舵机被打坏', engine: '发动机被打坏' },
  mode: '模式', duel: '歼灭战', few: '以少胜多', versus: (a, b) => `${a} 对 ${b}`, sea: '海域', computer: '电脑', levels: ['轻松', '普通', '困难'],
  aboutDuel: '两队船数和舰种一样，打沉对面全部船就赢。', aboutFew: '敌人多，一开始就全在场，但还没发现你们。你们装弹快、更耐打，每打沉一艘就回血。', bestFew: (s) => `最好成绩 ${s}`,
  dress: '换旗帜和涂漆', flag: '旗帜', coat: '船体涂漆', plain: '原色', dressed: '选好了', worn: (f, c) => `旗帜 ${f} · 涂漆 ${c}`,
  start: '开船', help: '看操作', hall: '返回列表', back: '返回',
  paused: '暂停', controls: '操作', resume: '继续', quit: '退出这一局', again: '再来一局', settings: '改设置', sound: '声音', on: '开', off: '关',
  marks: '瞄准镜里的横线标着 10、20、30 节：敌舰横着走多少节，就把它放在那条线上，炮弹正好打中。',
  keys: [['W S', '加一档、减一档'], ['A D', '转舵，松开回正'], ['Q E', '把舵定住'], ['Shift', '进出瞄准镜'], ['滚轮', '瞄准镜倍数'], ['右键', '按住看四周，炮不动'], ['单击', '打一座炮塔'], ['双击', '齐射'], ['按住', '一座接一座打'], ['1 2', '高爆弹、穿甲弹'], ['3', '鱼雷，再按换宽窄'], ['X', '锁定准星旁的敌舰'], ['R', '损管：灭火、堵漏'], ['T Y', '两个技能'], ['M', '大地图，点一下自动航行'],
    ['1 2 3', '航母：起飞一个中队'], ['鼠标 A D', '飞机转向'], ['W S', '飞机加速、减速'], ['单击', '飞机进攻，再按投下'], ['F', '召回飞机'], ['Tab', '按住看战绩'], ['N', '静音'], ['Esc', '暂停']],
  pad: [['{lstick}', '转舵'], ['{up} {down}', '加一档、减一档'], ['{rstick}', '瞄准'], ['{l2}', '进出瞄准镜'], ['{r3}', '瞄准镜倍数'], ['{r2}', '开炮，按住一座接一座打'], ['{r1}', '齐射'], ['{left} {right}', '换炮弹、鱼雷'], ['{south}', '锁定准星旁的敌舰'], ['{west}', '损管：灭火、堵漏'], ['{north} {east}', '两个技能'], ['{view}', '大地图，选好地方自动航行'],
    ['{left} {right}', '航母：选中队'], ['{r2}', '起飞、进攻、投下'], ['{lstick}', '飞机转向、加减速'], ['{east}', '召回飞机'], ['{l1}', '按住看战绩'], ['{menu}', '暂停']],
  hands: [['左拇指', '左右拖转舵'], ['快 慢', '加一档、减一档'], ['右拇指', '拖动瞄准，从开炮键上拖也行'], ['开炮', '齐射，按住接着打'], ['镜', '进出瞄准镜'], ['下方图标', '换炮弹和鱼雷，再点鱼雷换宽窄'], ['上方图标', '损管和两个技能'], ['小地图', '点开后选地方自动航行'], ['航母', '点飞机图标起飞，左拇指转向，进攻键按两次']],
  fire: '开炮', scope: '镜', zoom: '倍数', lock: '锁定', map: '地图', pause: '暂停', strike: '进攻', home: '召回', fast: '加速', slow: '减速', more: '快', less: '慢',
  knots: '节', km: (n) => `${n.toFixed(1)} km`, secs: (n) => `${n.toFixed(1)} 秒`,
  seen: '被发现', damage: '伤害', fires: (n) => `起火 ×${n}`, floods: (n) => `漏水 ×${n}`, aground: '搁浅了，倒车退出来', far: '超出射程', auto: ['自动航行中，按 A 或 D 取消', '自动航行中，推 {lstick} 取消', '自动航行中，转舵就取消'],
  chart: ['点一下海面，船就自己开过去。按 M 关掉。', '{lstick} 移动，{south} 让船开过去，{east} 关掉', '点一下海面，船就自己开过去'], close: '关闭',
  begin: { duel: '击沉所有敌舰', few: '敌人还没发现你，逐个打' }, ring: '可活动的海域开始缩小', outside: '你在圈外，正在掉血',
  sank: (a, b) => `${a} 击沉 ${b}`, lost: (b) => `${b} 沉没`, ship: (n, k) => `${n}（${k}）`, you: '你', watch: (n) => [`你的船沉了，正在看 ${n}。单击换一艘，Esc 退出`, `你的船沉了，正在看 ${n}。{r2} 换一艘，{menu} 退出`, `你的船沉了，正在看 ${n}。点一下换一艘`], torpWarn: '小心鱼雷！', raid: '敌机来袭！', kill: (n) => `击沉 ${n}`,
  fly: { take: ['按 1、2、3 起飞一个中队', '{left} {right} 选中队，{r2} 起飞', '点飞机图标起飞一个中队'], none: '飞机还没补好', start: ['单击开始进攻，瞄准圈会慢慢收小', '{r2} 开始进攻，瞄准圈会慢慢收小', '按进攻开始，瞄准圈会慢慢收小'], drop: ['单击投下', '{r2} 投下', '再按一次投下'], wait: (n) => `下一批 ${n.toFixed(1)} 秒后就位`, live: '橙色一段鱼雷还没生效', lost: '中队没了' },
  won: '胜利', defeat: '失败', even: '平局', story: { sunkAll: '敌舰全部击沉', allLost: '己方全部沉没', timeUs: '时间到，剩余血量更多', timeThem: '时间到，剩余血量更少', timeFew: '时间到，还有敌舰没沉' }, took: (s) => `用时 ${s}`,
  table: ['舰长', '舰种', '伤害', '击沉', '命中', '起火', '漏水'], no3d: '这个浏览器不支持 3D（WebGL），换一个浏览器再试。',
};
const en: Words = {
  title: NAME.other,
  kinds: { dd: 'Destroyer', ca: 'Cruiser', bb: 'Battleship', cv: 'Carrier' },
  about: { dd: 'Small, fast and hard to spot. Sneak in with torpedoes, hide in smoke.', ca: 'Fires fast and handles anything. Radar finds ships in smoke.', bb: 'Most health, biggest guns, longest range. Slow to turn and reload.', cv: 'No big guns, but three paper plane squadrons that you fly yourself.' },
  stats: ['Health', 'Speed', 'Range', 'Stealth'],
  charts: { strip: 'Sidebar', popups: 'Pop-up Isles', hero: 'Big Banner' },
  skills: { smoke: 'Smoke', boost: 'Boost', radar: 'Radar', heal: 'Repair', spotter: 'Range', guard: 'Fighters' },
  bells: ['Back', 'Stop', '1/4', '1/2', '3/4', 'Full'],
  he: 'Explosive', ap: 'Piercing', torp: 'Torpedo', control: 'Damage', planes: { rocket: 'Rockets', torp: 'Torpedo', bomb: 'Bombs' },
  hits: { deep: 'Core hit', hit: 'Penetration', over: 'Overpenetration', bounce: 'Bounced', stop: 'Not through', torp: 'Torpedo hit', fire: 'Fire', flood: 'Flooding', sunk: 'Sunk', spotted: 'Spotted', plane: 'Plane shot down' },
  broke: { turret: 'Turret out', rudder: 'Rudder out', engine: 'Engine out' },
  mode: 'Mode', duel: 'Fleet battle', few: 'Outnumbered', versus: (a, b) => `${a} vs ${b}`, sea: 'Sea', computer: 'Computer', levels: ['Easy', 'Normal', 'Hard'],
  aboutDuel: 'Both fleets have the same ships. Sink all of theirs to win.', aboutFew: 'There are many of them, but they have not noticed you yet. You reload faster, take more, and heal with every ship you sink.', bestFew: (s) => `Best ${s}`,
  dress: 'Flag and paint', flag: 'Flag', coat: 'Hull paint', plain: 'Plain', dressed: 'Done', worn: (f, c) => `Flag: ${f} · Paint: ${c}`,
  start: 'Set sail', help: 'Controls', hall: 'All games', back: 'Back',
  paused: 'Paused', controls: 'Controls', resume: 'Resume', quit: 'Leave this battle', again: 'Play again', settings: 'Change setup', sound: 'Sound', on: 'on', off: 'off',
  marks: 'The line in the spyglass is marked in 10, 20 and 30 knots. Put a ship on the mark for the speed at which it crosses, and the shells will meet it.',
  keys: [['W S', 'Speed up, slow down'], ['A D', 'Rudder, straight when let go'], ['Q E', 'Keep the rudder set'], ['Shift', 'Spyglass'], ['Wheel', 'Zoom of the spyglass'], ['Right button', 'Hold to look around'], ['Click', 'Fire one turret'], ['Double click', 'Fire all'], ['Hold', 'One after the other'], ['1 2', 'Explosive, piercing'], ['3', 'Torpedoes, again for the spread'], ['X', 'Lock the ship at the crosshair'], ['R', 'Put out fires, stop leaks'], ['T Y', 'Both abilities'], ['M', 'Chart, click to sail there'],
    ['1 2 3', 'Carrier: launch a squadron'], ['Mouse A D', 'Turn the planes'], ['W S', 'Planes faster, slower'], ['Click', 'Planes attack, again to drop'], ['F', 'Call the planes back'], ['Tab', 'Hold for the scores'], ['N', 'Mute'], ['Esc', 'Pause']],
  pad: [['{lstick}', 'Rudder'], ['{up} {down}', 'Speed up, slow down'], ['{rstick}', 'Aim'], ['{l2}', 'Spyglass'], ['{r3}', 'Zoom of the spyglass'], ['{r2}', 'Fire, hold for one after the other'], ['{r1}', 'Fire all'], ['{left} {right}', 'Shells and torpedoes'], ['{south}', 'Lock the ship at the crosshair'], ['{west}', 'Put out fires, stop leaks'], ['{north} {east}', 'Both abilities'], ['{view}', 'Chart, pick a place to sail to'],
    ['{left} {right}', 'Carrier: pick a squadron'], ['{r2}', 'Launch, attack, drop'], ['{lstick}', 'Turn the planes, faster, slower'], ['{east}', 'Call the planes back'], ['{l1}', 'Hold for the scores'], ['{menu}', 'Pause']],
  hands: [['Left thumb', 'Drag sideways to steer'], ['+ −', 'Speed up, slow down'], ['Right thumb', 'Drag to aim, also from the fire button'], ['Fire', 'Fires all, hold to go on'], ['Scope', 'Spyglass'], ['Lower icons', 'Shells and torpedoes, tap again for the spread'], ['Upper icons', 'Damage control and abilities'], ['Small map', 'Tap it, then pick a place to sail to'], ['Carrier', 'Tap a plane to launch, steer with the left thumb, press Attack twice']],
  fire: 'Fire', scope: 'Scope', zoom: 'Zoom', lock: 'Lock', map: 'Map', pause: 'Pause', strike: 'Attack', home: 'Recall', fast: 'Fast', slow: 'Slow', more: '+', less: '−',
  knots: 'kn', km: (n) => `${n.toFixed(1)} km`, secs: (n) => `${n.toFixed(1)} s`,
  seen: 'Spotted', damage: 'Damage', fires: (n) => `Fire ×${n}`, floods: (n) => `Leak ×${n}`, aground: 'Aground, go astern', far: 'Out of range', auto: ['Autopilot, A or D to steer yourself', 'Autopilot, {lstick} to steer yourself', 'Autopilot, steer to take over'],
  chart: ['Click on the sea and the ship sails there. M closes the chart.', '{lstick} to move, {south} to sail there, {east} to close', 'Tap the sea and the ship sails there'], close: 'Close',
  begin: { duel: 'Sink every enemy ship', few: 'They have not seen you yet. Take them one by one' }, ring: 'The battle area is shrinking', outside: 'Outside the area, losing health',
  sank: (a, b) => `${a} sank ${b}`, lost: (b) => `${b} went down`, ship: (n, k) => `${n} (${k})`, you: 'You', watch: (n) => [`Your ship is gone. Watching ${n}. Click for another, Esc to leave`, `Your ship is gone. Watching ${n}. {r2} for another, {menu} to leave`, `Your ship is gone. Watching ${n}. Tap for another`], torpWarn: 'Torpedoes!', raid: 'Enemy planes!', kill: (n) => `${n} sunk`,
  fly: { take: ['1, 2 or 3 launches a squadron', '{left} {right} to pick a squadron, {r2} to launch', 'Tap a plane to launch a squadron'], none: 'Those planes are not ready yet', start: ['Click to begin the attack, the circle will tighten', '{r2} to begin the attack, the circle will tighten', 'Press Attack, the circle will tighten'], drop: ['Click to drop', '{r2} to drop', 'Press again to drop'], wait: (n) => `Next three ready in ${n.toFixed(1)} s`, live: 'Torpedoes are not live in the orange part', lost: 'Squadron lost' },
  won: 'Victory', defeat: 'Defeat', even: 'Draw', story: { sunkAll: 'All enemy ships sunk', allLost: 'All your ships were lost', timeUs: 'Time is up, your fleet has more health', timeThem: 'Time is up, your fleet has less health', timeFew: 'Time is up, some of them still float' }, took: (s) => `Time ${s}`,
  table: ['Captain', 'Ship', 'Damage', 'Sunk', 'Hits', 'Fires', 'Leaks'], no3d: 'This browser has no 3D (WebGL). Please try another one.',
};
const fr: Words = {
  title: NAME.other,
  kinds: { dd: 'Destroyer', ca: 'Croiseur', bb: 'Cuirassé', cv: 'Porte-avions' },
  about: { dd: 'Petit, rapide, discret. Approche-toi avec tes torpilles, cache-toi dans la fumée.', ca: 'Tire vite et sait tout faire. Son radar voit dans la fumée.', bb: 'Le plus solide, les plus gros canons, la plus longue portée. Lent à virer et à recharger.', cv: 'Pas de gros canons, mais trois escadrilles en papier que tu pilotes.' },
  stats: ['Santé', 'Vitesse', 'Portée', 'Discrétion'],
  charts: { strip: 'Barre latérale', popups: 'Îles pop-up', hero: 'Grande bannière' },
  skills: { smoke: 'Fumée', boost: 'Turbo', radar: 'Radar', heal: 'Réparer', spotter: 'Portée', guard: 'Chasseurs' },
  bells: ['Arrière', 'Stop', '1/4', '1/2', '3/4', 'Toute'],
  he: 'Explosif', ap: 'Perforant', torp: 'Torpille', control: 'Avaries', planes: { rocket: 'Roquettes', torp: 'Torpilles', bomb: 'Bombes' },
  hits: { deep: 'Citadelle touchée', hit: 'Pénétration', over: 'Traversé', bounce: 'Ricochet', stop: 'Non percé', torp: 'Torpille au but', fire: 'Incendie', flood: 'Voie d’eau', sunk: 'Coulé', spotted: 'Repéré', plane: 'Avion abattu' },
  broke: { turret: 'Tourelle hors service', rudder: 'Gouvernail hors service', engine: 'Moteur hors service' },
  mode: 'Mode', duel: 'Bataille', few: 'En infériorité', versus: (a, b) => `${a} contre ${b}`, sea: 'Mer', computer: 'Ordinateur', levels: ['Facile', 'Normal', 'Difficile'],
  aboutDuel: 'Les deux flottes ont les mêmes navires. Coule tous ceux d’en face.', aboutFew: 'Ils sont nombreux, mais ne t’ont pas encore vu. Tu recharges plus vite, tu encaisses plus et chaque navire coulé te soigne.', bestFew: (s) => `Record ${s}`,
  dress: 'Pavillon et peinture', flag: 'Pavillon', coat: 'Peinture de coque', plain: 'Sans', dressed: 'C’est bon', worn: (f, c) => `Pavillon : ${f} · Peinture : ${c}`,
  start: 'Appareiller', help: 'Commandes', hall: 'Tous les jeux', back: 'Retour',
  paused: 'Pause', controls: 'Commandes', resume: 'Reprendre', quit: 'Quitter la bataille', again: 'Rejouer', settings: 'Changer les réglages', sound: 'Son', on: 'activé', off: 'coupé',
  marks: 'La ligne de la longue-vue porte des repères de 10, 20 et 30 nœuds. Place le navire sur le repère de sa vitesse de passage et les obus l’atteindront.',
  keys: [['W S', 'Accélérer, ralentir'], ['A D', 'Barre, droite si tu lâches'], ['Q E', 'Bloquer la barre'], ['Maj', 'Longue-vue'], ['Molette', 'Zoom de la longue-vue'], ['Clic droit', 'Maintenir pour regarder autour'], ['Clic', 'Tirer avec une tourelle'], ['Double clic', 'Tout tirer'], ['Maintenir', 'L’une après l’autre'], ['1 2', 'Explosif, perforant'], ['3', 'Torpilles, encore pour l’écart'], ['X', 'Verrouiller le navire visé'], ['R', 'Éteindre, colmater'], ['T Y', 'Les deux capacités'], ['M', 'Carte, clique pour y aller'],
    ['1 2 3', 'Porte-avions : lancer une escadrille'], ['Souris A D', 'Faire virer les avions'], ['W S', 'Avions plus vite, moins vite'], ['Clic', 'Attaquer, encore pour larguer'], ['F', 'Rappeler les avions'], ['Tab', 'Maintenir pour les scores'], ['N', 'Couper le son'], ['Échap', 'Pause']],
  pad: [['{lstick}', 'Barre'], ['{up} {down}', 'Accélérer, ralentir'], ['{rstick}', 'Viser'], ['{l2}', 'Longue-vue'], ['{r3}', 'Zoom de la longue-vue'], ['{r2}', 'Tirer, maintenir pour enchaîner'], ['{r1}', 'Tout tirer'], ['{left} {right}', 'Obus et torpilles'], ['{south}', 'Verrouiller le navire visé'], ['{west}', 'Éteindre, colmater'], ['{north} {east}', 'Les deux capacités'], ['{view}', 'Carte, choisir où aller'],
    ['{left} {right}', 'Porte-avions : choisir une escadrille'], ['{r2}', 'Décoller, attaquer, larguer'], ['{lstick}', 'Virer, accélérer, ralentir'], ['{east}', 'Rappeler les avions'], ['{l1}', 'Maintenir pour les scores'], ['{menu}', 'Pause']],
  hands: [['Pouce gauche', 'Glisse sur le côté pour barrer'], ['+ −', 'Accélérer, ralentir'], ['Pouce droit', 'Glisse pour viser, même depuis le bouton de tir'], ['Feu', 'Tout tirer, maintenir pour continuer'], ['Vue', 'Longue-vue'], ['Icônes du bas', 'Obus et torpilles, touche encore pour l’écart'], ['Icônes du haut', 'Avaries et capacités'], ['Petite carte', 'Touche-la, puis choisis où aller'], ['Porte-avions', 'Touche un avion pour le lancer, vire du pouce gauche, appuie deux fois sur Attaque']],
  fire: 'Feu', scope: 'Vue', zoom: 'Zoom', lock: 'Cible', map: 'Carte', pause: 'Pause', strike: 'Attaque', home: 'Rappel', fast: 'Vite', slow: 'Lent', more: '+', less: '−',
  knots: 'nd', km: (n) => `${n.toFixed(1).replace('.', ',')} km`, secs: (n) => `${n.toFixed(1).replace('.', ',')} s`,
  seen: 'Repéré', damage: 'Dégâts', fires: (n) => `Feu ×${n}`, floods: (n) => `Eau ×${n}`, aground: 'Échoué, fais marche arrière', far: 'Hors de portée', auto: ['Pilote automatique, A ou D pour reprendre la barre', 'Pilote automatique, {lstick} pour reprendre la barre', 'Pilote automatique, barre pour reprendre la main'],
  chart: ['Clique sur la mer et le navire s’y rend. M ferme la carte.', '{lstick} pour bouger, {south} pour y aller, {east} pour fermer', 'Touche la mer et le navire s’y rend'], close: 'Fermer',
  begin: { duel: 'Coule tous les navires ennemis', few: 'Ils ne t’ont pas encore vu. Prends-les un par un' }, ring: 'La zone de combat rétrécit', outside: 'Hors de la zone, tu perds de la santé',
  sank: (a, b) => `${a} a coulé ${b}`, lost: (b) => `${b} a sombré`, ship: (n, k) => `${n} (${k})`, you: 'Toi', watch: (n) => [`Ton navire a coulé. Tu suis ${n}. Clique pour changer, Échap pour quitter`, `Ton navire a coulé. Tu suis ${n}. {r2} pour changer, {menu} pour quitter`, `Ton navire a coulé. Tu suis ${n}. Touche pour changer`], torpWarn: 'Torpilles !', raid: 'Avions ennemis !', kill: (n) => `${n} coulé`,
  fly: { take: ['1, 2 ou 3 lance une escadrille', '{left} {right} pour choisir, {r2} pour décoller', 'Touche un avion pour lancer une escadrille'], none: 'Ces avions ne sont pas encore prêts', start: ['Clique pour attaquer, le cercle se resserre', '{r2} pour attaquer, le cercle se resserre', 'Appuie sur Attaque, le cercle se resserre'], drop: ['Clique pour larguer', '{r2} pour larguer', 'Appuie encore pour larguer'], wait: (n) => `Trois suivants dans ${n.toFixed(1).replace('.', ',')} s`, live: 'Torpilles inactives dans la partie orange', lost: 'Escadrille perdue' },
  won: 'Victoire', defeat: 'Défaite', even: 'Égalité', story: { sunkAll: 'Tous les navires ennemis sont coulés', allLost: 'Tous tes navires sont perdus', timeUs: 'Temps écoulé, ta flotte a plus de santé', timeThem: 'Temps écoulé, ta flotte a moins de santé', timeFew: 'Temps écoulé, il en reste à flot' }, took: (s) => `Durée ${s}`,
  table: ['Capitaine', 'Navire', 'Dégâts', 'Coulés', 'Touchés', 'Feux', 'Voies d’eau'], no3d: 'Ce navigateur n’a pas la 3D (WebGL). Essaie avec un autre.',
};
const de: Words = {
  title: NAME.other,
  kinds: { dd: 'Zerstörer', ca: 'Kreuzer', bb: 'Schlachtschiff', cv: 'Flugzeugträger' },
  about: { dd: 'Klein, schnell, schwer zu entdecken. Schleich dich mit Torpedos an, versteck dich im Rauch.', ca: 'Schießt schnell und kann alles. Das Radar findet Schiffe im Rauch.', bb: 'Am zähsten, größte Kanonen, größte Reichweite. Dreht und lädt langsam.', cv: 'Keine großen Kanonen, aber drei Papierflieger-Staffeln, die du selbst fliegst.' },
  stats: ['Leben', 'Tempo', 'Reichweite', 'Tarnung'],
  charts: { strip: 'Seitenleiste', popups: 'Pop-up-Inseln', hero: 'Großes Banner' },
  skills: { smoke: 'Rauch', boost: 'Schub', radar: 'Radar', heal: 'Reparatur', spotter: 'Weitschuss', guard: 'Jäger' },
  bells: ['Zurück', 'Stopp', '1/4', '1/2', '3/4', 'Voll'],
  he: 'Spreng', ap: 'Panzer', torp: 'Torpedo', control: 'Schaden', planes: { rocket: 'Raketen', torp: 'Torpedos', bomb: 'Bomben' },
  hits: { deep: 'Kerntreffer', hit: 'Durchschlag', over: 'Glatt durch', bounce: 'Abgeprallt', stop: 'Nicht durch', torp: 'Torpedotreffer', fire: 'Brand', flood: 'Wassereinbruch', sunk: 'Versenkt', spotted: 'Entdeckt', plane: 'Flugzeug abgeschossen' },
  broke: { turret: 'Turm ausgefallen', rudder: 'Ruder ausgefallen', engine: 'Maschine ausgefallen' },
  mode: 'Modus', duel: 'Flottenschlacht', few: 'Unterzahl', versus: (a, b) => `${a} gegen ${b}`, sea: 'Seegebiet', computer: 'Computer', levels: ['Leicht', 'Normal', 'Schwer'],
  aboutDuel: 'Beide Flotten haben die gleichen Schiffe. Versenke alle Gegner.', aboutFew: 'Sie sind viele, haben dich aber noch nicht bemerkt. Du lädst schneller, hältst mehr aus und jedes versenkte Schiff heilt dich.', bestFew: (s) => `Bestes Ergebnis ${s}`,
  dress: 'Flagge und Anstrich', flag: 'Flagge', coat: 'Rumpfanstrich', plain: 'Ohne', dressed: 'Fertig', worn: (f, c) => `Flagge: ${f} · Anstrich: ${c}`,
  start: 'Auslaufen', help: 'Steuerung', hall: 'Alle Spiele', back: 'Zurück',
  paused: 'Pause', controls: 'Steuerung', resume: 'Weiter', quit: 'Schlacht verlassen', again: 'Noch einmal', settings: 'Einstellungen ändern', sound: 'Ton', on: 'an', off: 'aus',
  marks: 'Die Linie im Fernrohr hat Marken für 10, 20 und 30 Knoten. Setz ein Schiff auf die Marke für sein Quertempo, dann treffen die Granaten.',
  keys: [['W S', 'Schneller, langsamer'], ['A D', 'Ruder, losgelassen geradeaus'], ['Q E', 'Ruder feststellen'], ['Umschalt', 'Fernrohr'], ['Mausrad', 'Vergrößerung'], ['Rechte Taste', 'Halten zum Umsehen'], ['Klick', 'Ein Turm feuert'], ['Doppelklick', 'Alle feuern'], ['Halten', 'Einer nach dem anderen'], ['1 2', 'Spreng-, Panzergranaten'], ['3', 'Torpedos, nochmal für die Streuung'], ['X', 'Schiff am Fadenkreuz erfassen'], ['R', 'Löschen, abdichten'], ['T Y', 'Beide Fähigkeiten'], ['M', 'Seekarte, Klick fährt hin'],
    ['1 2 3', 'Träger: Staffel starten'], ['Maus A D', 'Flugzeuge lenken'], ['W S', 'Flugzeuge schneller, langsamer'], ['Klick', 'Angreifen, nochmal zum Abwerfen'], ['F', 'Flugzeuge zurückrufen'], ['Tab', 'Halten für die Punkte'], ['N', 'Stumm'], ['Esc', 'Pause']],
  pad: [['{lstick}', 'Ruder'], ['{up} {down}', 'Schneller, langsamer'], ['{rstick}', 'Zielen'], ['{l2}', 'Fernrohr'], ['{r3}', 'Vergrößerung'], ['{r2}', 'Feuern, halten für nacheinander'], ['{r1}', 'Alle feuern'], ['{left} {right}', 'Granaten und Torpedos'], ['{south}', 'Schiff am Fadenkreuz erfassen'], ['{west}', 'Löschen, abdichten'], ['{north} {east}', 'Beide Fähigkeiten'], ['{view}', 'Seekarte, Ziel wählen'],
    ['{left} {right}', 'Träger: Staffel wählen'], ['{r2}', 'Starten, angreifen, abwerfen'], ['{lstick}', 'Lenken, schneller, langsamer'], ['{east}', 'Flugzeuge zurückrufen'], ['{l1}', 'Halten für die Punkte'], ['{menu}', 'Pause']],
  hands: [['Linker Daumen', 'Seitlich ziehen zum Steuern'], ['+ −', 'Schneller, langsamer'], ['Rechter Daumen', 'Ziehen zum Zielen, auch vom Feuerknopf aus'], ['Feuer', 'Alle feuern, halten für weiter'], ['Rohr', 'Fernrohr'], ['Untere Symbole', 'Granaten und Torpedos, nochmal tippen für die Streuung'], ['Obere Symbole', 'Schadensabwehr und Fähigkeiten'], ['Kleine Karte', 'Antippen, dann ein Ziel wählen'], ['Träger', 'Flugzeug antippen zum Starten, links lenken, zweimal Angriff drücken']],
  fire: 'Feuer', scope: 'Rohr', zoom: 'Zoom', lock: 'Ziel', map: 'Karte', pause: 'Pause', strike: 'Angriff', home: 'Zurück', fast: 'Schnell', slow: 'Langs.', more: '+', less: '−',
  knots: 'kn', km: (n) => `${n.toFixed(1).replace('.', ',')} km`, secs: (n) => `${n.toFixed(1).replace('.', ',')} s`,
  seen: 'Entdeckt', damage: 'Schaden', fires: (n) => `Brand ×${n}`, floods: (n) => `Leck ×${n}`, aground: 'Aufgelaufen, fahr rückwärts', far: 'Außer Reichweite', auto: ['Autopilot, A oder D übernimmt', 'Autopilot, {lstick} übernimmt', 'Autopilot, lenken übernimmt'],
  chart: ['Klick aufs Meer und das Schiff fährt hin. M schließt die Karte.', '{lstick} bewegt, {south} fährt hin, {east} schließt', 'Tipp aufs Meer und das Schiff fährt hin'], close: 'Schließen',
  begin: { duel: 'Versenke alle gegnerischen Schiffe', few: 'Sie haben dich noch nicht gesehen. Nimm sie einzeln' }, ring: 'Das Kampfgebiet schrumpft', outside: 'Außerhalb des Gebiets, du verlierst Leben',
  sank: (a, b) => `${a} versenkt ${b}`, lost: (b) => `${b} ist gesunken`, ship: (n, k) => `${n} (${k})`, you: 'Du', watch: (n) => [`Dein Schiff ist weg. Du siehst ${n}. Klick für ein anderes, Esc zum Verlassen`, `Dein Schiff ist weg. Du siehst ${n}. {r2} für ein anderes, {menu} zum Verlassen`, `Dein Schiff ist weg. Du siehst ${n}. Tippen für ein anderes`], torpWarn: 'Torpedos!', raid: 'Feindliche Flugzeuge!', kill: (n) => `${n} versenkt`,
  fly: { take: ['1, 2 oder 3 startet eine Staffel', '{left} {right} wählt eine Staffel, {r2} startet', 'Tipp auf ein Flugzeug, um eine Staffel zu starten'], none: 'Diese Flugzeuge sind noch nicht bereit', start: ['Klick beginnt den Angriff, der Kreis wird enger', '{r2} beginnt den Angriff, der Kreis wird enger', 'Drück Angriff, der Kreis wird enger'], drop: ['Klick zum Abwerfen', '{r2} zum Abwerfen', 'Nochmal drücken zum Abwerfen'], wait: (n) => `Nächste drei in ${n.toFixed(1).replace('.', ',')} s`, live: 'Im orangen Teil sind Torpedos noch nicht scharf', lost: 'Staffel verloren' },
  won: 'Sieg', defeat: 'Niederlage', even: 'Unentschieden', story: { sunkAll: 'Alle gegnerischen Schiffe versenkt', allLost: 'Alle eigenen Schiffe verloren', timeUs: 'Zeit um, deine Flotte hat mehr Leben', timeThem: 'Zeit um, deine Flotte hat weniger Leben', timeFew: 'Zeit um, einige schwimmen noch' }, took: (s) => `Zeit ${s}`,
  table: ['Kapitän', 'Schiff', 'Schaden', 'Versenkt', 'Treffer', 'Brände', 'Lecks'], no3d: 'Dieser Browser hat kein 3D (WebGL). Bitte nimm einen anderen.',
};
const pt: Words = {
  title: NAME.other,
  kinds: { dd: 'Contratorpedeiro', ca: 'Cruzador', bb: 'Encouraçado', cv: 'Porta-aviões' },
  about: { dd: 'Pequeno, rápido e difícil de ver. Chegue perto com torpedos e suma na fumaça.', ca: 'Atira rápido e serve para tudo. O radar acha navios na fumaça.', bb: 'O mais resistente, maiores canhões, maior alcance. Vira e recarrega devagar.', cv: 'Sem canhões grandes, mas com três esquadrões de papel que você pilota.' },
  stats: ['Vida', 'Velocidade', 'Alcance', 'Discrição'],
  charts: { strip: 'Barra lateral', popups: 'Ilhas pop-up', hero: 'Bannerzão' },
  skills: { smoke: 'Fumaça', boost: 'Turbo', radar: 'Radar', heal: 'Reparo', spotter: 'Alcance', guard: 'Caças' },
  bells: ['Ré', 'Parar', '1/4', '1/2', '3/4', 'Total'],
  he: 'Explosivo', ap: 'Perfurante', torp: 'Torpedo', control: 'Avarias', planes: { rocket: 'Foguetes', torp: 'Torpedos', bomb: 'Bombas' },
  hits: { deep: 'Acerto no núcleo', hit: 'Penetração', over: 'Atravessou', bounce: 'Ricochete', stop: 'Não furou', torp: 'Torpedo acertou', fire: 'Incêndio', flood: 'Alagamento', sunk: 'Afundado', spotted: 'Avistado', plane: 'Avião abatido' },
  broke: { turret: 'Torre quebrada', rudder: 'Leme quebrado', engine: 'Motor quebrado' },
  mode: 'Modo', duel: 'Batalha', few: 'Em desvantagem', versus: (a, b) => `${a} contra ${b}`, sea: 'Mar', computer: 'Computador', levels: ['Fácil', 'Normal', 'Difícil'],
  aboutDuel: 'As duas frotas têm os mesmos navios. Afunde todos os deles.', aboutFew: 'Eles são muitos, mas ainda não viram você. Você recarrega mais rápido, aguenta mais e se cura a cada navio afundado.', bestFew: (s) => `Recorde ${s}`,
  dress: 'Bandeira e pintura', flag: 'Bandeira', coat: 'Pintura do casco', plain: 'Sem', dressed: 'Pronto', worn: (f, c) => `Bandeira: ${f} · Pintura: ${c}`,
  start: 'Zarpar', help: 'Controles', hall: 'Todos os jogos', back: 'Voltar',
  paused: 'Pausa', controls: 'Controles', resume: 'Continuar', quit: 'Sair da batalha', again: 'Jogar de novo', settings: 'Mudar opções', sound: 'Som', on: 'ligado', off: 'desligado',
  marks: 'A linha da luneta tem marcas de 10, 20 e 30 nós. Ponha o navio na marca da velocidade com que ele cruza, e os tiros vão encontrá-lo.',
  keys: [['W S', 'Acelerar, reduzir'], ['A D', 'Leme, volta ao meio ao soltar'], ['Q E', 'Travar o leme'], ['Shift', 'Luneta'], ['Roda', 'Zoom da luneta'], ['Botão direito', 'Segure para olhar em volta'], ['Clique', 'Atira uma torre'], ['Clique duplo', 'Atira todas'], ['Segurar', 'Uma depois da outra'], ['1 2', 'Explosivo, perfurante'], ['3', 'Torpedos, de novo muda o leque'], ['X', 'Travar o navio na mira'], ['R', 'Apagar fogo, vedar'], ['T Y', 'As duas habilidades'], ['M', 'Carta, clique para navegar até lá'],
    ['1 2 3', 'Porta-aviões: lançar um esquadrão'], ['Mouse A D', 'Virar os aviões'], ['W S', 'Aviões mais rápido, mais devagar'], ['Clique', 'Atacar, de novo para soltar'], ['F', 'Chamar os aviões de volta'], ['Tab', 'Segure para ver os pontos'], ['N', 'Sem som'], ['Esc', 'Pausa']],
  pad: [['{lstick}', 'Leme'], ['{up} {down}', 'Acelerar, reduzir'], ['{rstick}', 'Mirar'], ['{l2}', 'Luneta'], ['{r3}', 'Zoom da luneta'], ['{r2}', 'Atirar, segure para uma após a outra'], ['{r1}', 'Atirar todas'], ['{left} {right}', 'Munição e torpedos'], ['{south}', 'Travar o navio na mira'], ['{west}', 'Apagar fogo, vedar'], ['{north} {east}', 'As duas habilidades'], ['{view}', 'Carta, escolha para onde ir'],
    ['{left} {right}', 'Porta-aviões: escolher um esquadrão'], ['{r2}', 'Decolar, atacar, soltar'], ['{lstick}', 'Virar, acelerar, reduzir'], ['{east}', 'Chamar os aviões de volta'], ['{l1}', 'Segure para ver os pontos'], ['{menu}', 'Pausa']],
  hands: [['Polegar esquerdo', 'Arraste para os lados para virar'], ['+ −', 'Acelerar, reduzir'], ['Polegar direito', 'Arraste para mirar, também a partir do botão de tiro'], ['Fogo', 'Atira todas, segure para continuar'], ['Mira', 'Luneta'], ['Ícones de baixo', 'Munição e torpedos, toque de novo para o leque'], ['Ícones de cima', 'Avarias e habilidades'], ['Mapa pequeno', 'Toque nele e escolha para onde ir'], ['Porta-aviões', 'Toque num avião para lançar, vire com o polegar esquerdo, aperte Atacar duas vezes']],
  fire: 'Fogo', scope: 'Mira', zoom: 'Zoom', lock: 'Alvo', map: 'Mapa', pause: 'Pausa', strike: 'Atacar', home: 'Volta', fast: 'Rápido', slow: 'Lento', more: '+', less: '−',
  knots: 'nós', km: (n) => `${n.toFixed(1).replace('.', ',')} km`, secs: (n) => `${n.toFixed(1).replace('.', ',')} s`,
  seen: 'Avistado', damage: 'Dano', fires: (n) => `Fogo ×${n}`, floods: (n) => `Água ×${n}`, aground: 'Encalhado, dê ré', far: 'Fora de alcance', auto: ['Piloto automático, A ou D para assumir', 'Piloto automático, {lstick} para assumir', 'Piloto automático, vire para assumir'],
  chart: ['Clique no mar e o navio vai até lá. M fecha a carta.', '{lstick} move, {south} navega até lá, {east} fecha', 'Toque no mar e o navio vai até lá'], close: 'Fechar',
  begin: { duel: 'Afunde todos os navios inimigos', few: 'Eles ainda não viram você. Pegue um de cada vez' }, ring: 'A área de batalha está encolhendo', outside: 'Fora da área, perdendo vida',
  sank: (a, b) => `${a} afundou ${b}`, lost: (b) => `${b} afundou`, ship: (n, k) => `${n} (${k})`, you: 'Você', watch: (n) => [`Seu navio afundou. Vendo ${n}. Clique para trocar, Esc para sair`, `Seu navio afundou. Vendo ${n}. {r2} para trocar, {menu} para sair`, `Seu navio afundou. Vendo ${n}. Toque para trocar`], torpWarn: 'Torpedos!', raid: 'Aviões inimigos!', kill: (n) => `${n} afundado`,
  fly: { take: ['1, 2 ou 3 lança um esquadrão', '{left} {right} escolhe o esquadrão, {r2} lança', 'Toque num avião para lançar um esquadrão'], none: 'Esses aviões ainda não estão prontos', start: ['Clique para atacar, o círculo vai fechando', '{r2} para atacar, o círculo vai fechando', 'Aperte Atacar, o círculo vai fechando'], drop: ['Clique para soltar', '{r2} para soltar', 'Aperte de novo para soltar'], wait: (n) => `Próximos três em ${n.toFixed(1).replace('.', ',')} s`, live: 'Na parte laranja os torpedos ainda não estão ativos', lost: 'Esquadrão perdido' },
  won: 'Vitória', defeat: 'Derrota', even: 'Empate', story: { sunkAll: 'Todos os navios inimigos afundados', allLost: 'Todos os seus navios se perderam', timeUs: 'Tempo esgotado, sua frota tem mais vida', timeThem: 'Tempo esgotado, sua frota tem menos vida', timeFew: 'Tempo esgotado, alguns ainda flutuam' }, took: (s) => `Tempo ${s}`,
  table: ['Capitão', 'Navio', 'Dano', 'Afundados', 'Acertos', 'Fogos', 'Água'], no3d: 'Este navegador não tem 3D (WebGL). Tente outro.',
};

export const ALL = { zh, en, fr, de, pt };
export const LANG = ((l) => (l in ALL ? l : 'en'))(document.documentElement.lang.slice(0, 2).toLowerCase()) as keyof typeof ALL;
export const T: Words = ALL[LANG];
export const heroName = (id: HeroId): string => HERO_WORDS[LANG][id][0];
export const SIGNS: Record<Skill, string> = { smoke: '☁', boost: '»', radar: '◎', heal: '✚', spotter: '⌖', guard: '▲' };
export const stars = (n: number): string => '★'.repeat(n) + '☆'.repeat(3 - n);
