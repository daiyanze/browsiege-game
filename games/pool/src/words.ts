// Every word of the billiards game, in the five languages of the website. The page's own `lang` picks one.
// Where a function takes a name, null is the one who plays: "you".
import type { HeroId } from '../../../shared/content/cast';
import { HERO_WORDS } from '../../../shared/content/words';
import { type Kind } from './data';
import type { Foul, News, Option } from './rules';

type Why = Extract<News, { n: 'frame' }>['why'];
type Who = string | null;

const zh = {
  title: '清空回收站', intro: '球袋就是回收站，把桌面清空。', hall: '返回列表', none: '这个浏览器不支持 3D 画面，打不开这个游戏。',
  rules: '玩法', kinds: { nine: '美式 9 球', eight: '中式八球', snooker: '斯诺克' } as Record<Kind, string>,
  about: { nine: '每杆先碰号码最小的，打进 9 号就赢', eight: '清完自己那组，再打进 8 号', snooker: '红球、彩球轮流打，分高的赢' } as Record<Kind, string>,
  foe: '对手', bot: '电脑', two: '两人同屏', level: '电脑难度', levels: ['轻松', '普通', '困难'], race: '先赢几局', races: (n: number) => (n === 1 ? '1 局' : `${n} 局`), reds: '红球', reds15: '15 颗', reds6: '6 颗，快局',
  guide: '辅助线', guides: ['关', '短', '长'], hero: '你的角色', swap: '换角色', start: '开球',
  pause: '暂停', resume: '继续', concede: '这局认输', settings: '改设置', again: '再来一场', mute: '静音', loud: '开声音',
  top: '俯视', deep: '3D', push: '推杆', pushOn: '这杆推杆', spin: '打点', white: '拖动白球，放好再打',
  power: '力度', fingers: '拖动桌面瞄准，拖得越慢转得越细。点两个弯箭头，每次只转一点点，按住就一直转。按住右边的力度条往下拉，松手就打。3D 里球在滚时，拖动画面能转镜头。点右边的小球杆，再把杆尾往上拖，就能抬高球杆。同时打白球的左边或右边，白球会走弧线。',
  keys: [[['鼠标'], '瞄准'], [['按住左键往后拉'], '力度，松手击球'], [['Shift'], '细调'], [['V'], '换视角'], [['滚轮'], '3D 远近'], [['Q', 'E'], '抬高、放低杆尾'], [['W', 'A', 'S', 'D'], '打点']] as [string[], string][],
  pads: [['lstick', '瞄准'], ['cross', '细调'], ['r2', '按住蓄力，松手击球'], ['rstick', '打点'], ['up', '抬高杆尾'], ['north', '换视角']] as [string, string][],
  lift: '抬高杆尾',
  fine: '微调', fineLeft: '向左微调', fineRight: '向右微调',
  first: '先碰', on: '该打', run: '单杆', left: '台面还剩', solid: '全色', stripe: '花色', open: '还没分组', frames: (a: number, b: number, n: number) => `${a} : ${b} 抢 ${n}`, count: (n: number) => `犯规 ${n}`,
  red: '红球', colour: '彩球', any: '自由球', colours: ['黄球', '绿球', '棕球', '蓝球', '粉球', '黑球'],
  fouls: { white: '白球进袋', air: '没碰到球', wrong: '先碰了别的球', rail: '没有球进袋，也没有球碰库', soft: '开球太轻，碰库的球不到 4 颗', pot: '打进了不该进的球', nine: '', behind: '直接打了开球线后面的球' } as Record<Foul, string>,
  foul: (n: Who, why: string) => `${n ?? '你'}犯规：${why}`, foeFoul: (why: string) => `对手犯规：${why}`,
  options: {
    accept: ['我来打', '接受现在的球形'], back: ['让对手打', '对手接着打现在的球形'], mine: ['重摆，我开球', ''], theirs: ['重摆，对手开球', ''], place: ['我来打', '白球放在开球线后面'],
    spot: ['8 号摆回去，接着打', ''], break: ['重摆重开', ''], play: ['我来打', '从现在的位置打'], again: ['让对手再打一杆', '从现在的位置打'], replay: ['摆回原位，让对手重打', '所有球回到上一杆之前'],
  } as Record<Option, [string, string]>,
  /** What the computer has chosen. */
  chosen: { accept: '自己打', back: '让你打', mine: '重摆，自己开球', theirs: '重摆，你开球', place: '自己打', spot: '8 号摆回去，接着打', break: '重摆重开', play: '自己打', again: '让你再打一杆', replay: '摆回原位，让你重打' } as Record<Option, string>,
  says: (n: string, what: string) => `${n}：${what}`, asked: (n: string, what: string) => `${n}，${what}`, join: '，',
  playFree: '自由球：打哪颗都行，先瞄准它', playHand: '白球放在 D 形区里',
  asks: { back: '开球没进球，过线的球也不到 3 颗，怎么办？', pushed: '对手推了一杆，谁来打？', black: '开球打进了 8 号，怎么办？', soft: '对手开球太轻，怎么办？' },
  why: { pot: '清空了', fouls: '连续三次犯规', eight: '8 号进得不是时候', points: '分数更高', missed: '连续三次没碰到该打的球', gave: '认输' } as Record<Why, string>,
  youWin: '你赢了！', youLose: '你输了', wins: (n: string) => `${n}赢了！`, frameYou: '这局你赢', frameLost: '这局输了', frameWins: (n: string) => `这局${n}赢`,
  turnYou: '轮到你', turn: (n: string) => `轮到${n}`, breaks: (n: Who) => `${n ?? '你'}开球`, again3: '再犯规一次就输掉这局', points: (n: number) => `对手得 ${n} 分`, group: (n: Who, g: string) => `${n ?? '你'}打${g}`, warned: '再打不到就输掉这局', pushed: (n: Who) => `${n ?? '你'}推杆`, free: '自由球', respot: '平分，重摆黑球',
  score: (a: number, b: number) => `${a} : ${b}`, best: (n: number) => `最高单杆 ${n}`,
};
type Words = typeof zh;
/** The name outside of Chinese. It stands here only. */
const NAME = 'Empty Trash';

const en: Words = {
  title: NAME, intro: 'The pockets are the trash. Clear the table.', hall: 'All games', none: 'This browser cannot show 3D pictures, so the game does not run here.',
  rules: 'Game', kinds: { nine: '9-ball', eight: 'Chinese 8-ball', snooker: 'Snooker' },
  about: { nine: 'Hit the lowest number first. Pot the 9 to win', eight: 'Clear your own group, then pot the 8', snooker: 'Reds and colours in turn. More points win' },
  foe: 'Opponent', bot: 'Computer', two: '2 players', level: 'Computer level', levels: ['Easy', 'Normal', 'Hard'], race: 'Frames to win', races: (n) => `${n}`, reds: 'Red balls', reds15: '15', reds6: '6, quick',
  guide: 'Aiming line', guides: ['Off', 'Short', 'Long'], hero: 'Your character', swap: 'Change', start: 'Break',
  pause: 'Pause', resume: 'Resume', concede: 'Give up frame', settings: 'Settings', again: 'Play again', mute: 'Sound off', loud: 'Sound on',
  top: 'Top', deep: '3D', push: 'Push', pushOn: 'Push on', spin: 'Spin', white: 'Drag the white ball, then shoot',
  power: 'Power', fingers: 'Drag on the table to aim, slowly for small turns. Tap the curved arrows to turn by a hair, hold them to go on. Pull the bar on the right down and let go to shoot. In 3D, drag while the balls roll to look around. Tap the small cue on the right and drag its back up to raise it. Hit the white ball left or right of its middle as well, and it runs in a curve.',
  keys: [[['Mouse'], 'aim'], [['Hold and pull back'], 'power, let go to shoot'], [['Shift'], 'fine aim'], [['V'], 'view'], [['Wheel'], '3D distance'], [['Q', 'E'], 'raise or lower the cue'], [['W', 'A', 'S', 'D'], 'spin']],
  pads: [['lstick', 'aim'], ['cross', 'fine aim'], ['r2', 'hold for power, let go to shoot'], ['rstick', 'spin'], ['up', 'raise the cue'], ['north', 'view']],
  lift: 'Raise the cue',
  fine: 'Fine', fineLeft: 'Aim a little to the left', fineRight: 'Aim a little to the right',
  first: 'Hit first', on: 'Ball on', run: 'Break', left: 'Left', solid: 'Solids', stripe: 'Stripes', open: 'Open', frames: (a, b, n) => `${a} : ${b}, first to ${n}`, count: (n) => `Fouls ${n}`,
  red: 'Red', colour: 'A colour', any: 'Free ball', colours: ['Yellow', 'Green', 'Brown', 'Blue', 'Pink', 'Black'],
  fouls: { white: 'the white ball was potted', air: 'no ball was hit', wrong: 'the wrong ball was hit first', rail: 'nothing was potted and no ball reached a cushion', soft: 'soft break, fewer than 4 balls reached a cushion', pot: 'the wrong ball was potted', nine: '', behind: 'a ball behind the line was hit directly' },
  foul: (n, why) => `Foul by ${n ?? 'you'}: ${why}`, foeFoul: (why) => `Your opponent fouled: ${why}`,
  options: {
    accept: ['I play', 'Take the table as it is'], back: ['They play', 'They go on from here'], mine: ['Rack again, I break', ''], theirs: ['Rack again, they break', ''], place: ['I play', 'White ball behind the line'],
    spot: ['Put the 8 back and go on', ''], break: ['Rack and break again', ''], play: ['I play', 'From where the balls are'], again: ['They play again', 'From where the balls are'], replay: ['Put it all back, they play again', 'As it was before the last shot'],
  },
  chosen: { accept: 'I play', back: 'you play', mine: 'rack again, I break', theirs: 'rack again, you break', place: 'I play', spot: 'the 8 goes back, I go on', break: 'rack and break again', play: 'I play', again: 'you play again', replay: 'all goes back, you play again' },
  says: (n, what) => `${n}: ${what}`, asked: (n, what) => `${n}: ${what}`, join: ', ',
  playFree: 'Free ball: hit any ball, aim at it first', playHand: 'White ball inside the D',
  asks: { back: 'Nothing was potted and fewer than 3 balls crossed the line. What now?', pushed: 'Your opponent pushed out. Who plays?', black: 'The 8 went in on the break. What now?', soft: 'The break was too soft. What now?' },
  why: { pot: 'Table cleared', fouls: 'Three fouls in a row', eight: 'The 8 went in at the wrong time', points: 'More points', missed: 'Missed the ball on three times', gave: 'Gave up' },
  youWin: 'You win!', youLose: 'You lose', wins: (n) => `${n} wins!`, frameYou: 'You win the frame', frameLost: 'You lose the frame', frameWins: (n) => `${n} wins the frame`,
  turnYou: 'Your turn', turn: (n) => `${n}’s turn`, breaks: (n) => (n ? `${n} breaks` : 'You break'), again3: 'one more foul loses the frame', points: (n) => `${n} points to the other side`, group: (n, g) => (n ? `${n} plays ${g.toLowerCase()}` : `You play ${g.toLowerCase()}`), warned: 'Miss again and the frame is lost', pushed: (n) => (n ? `${n} pushes out` : 'You push out'), free: 'free ball', respot: 'Level on points, the black goes back',
  score: (a, b) => `${a} : ${b}`, best: (n) => `highest break ${n}`,
};

const fr: Words = {
  title: NAME, intro: 'Les poches sont la corbeille. Videz la table.', hall: 'Tous les jeux', none: 'Ce navigateur n’affiche pas la 3D, le jeu ne peut pas démarrer.',
  rules: 'Jeu', kinds: { nine: 'Jeu de la 9', eight: 'Jeu de la 8 chinois', snooker: 'Snooker' },
  about: { nine: 'Touchez d’abord le plus petit numéro. La 9 fait gagner', eight: 'Videz votre groupe, puis rentrez la 8', snooker: 'Rouges et couleurs en alternance, aux points' },
  foe: 'Adversaire', bot: 'Ordinateur', two: 'À deux', level: 'Niveau de l’ordinateur', levels: ['Facile', 'Normal', 'Difficile'], race: 'Manches à gagner', races: (n) => `${n}`, reds: 'Billes rouges', reds15: '15', reds6: '6, rapide',
  guide: 'Ligne de visée', guides: ['Non', 'Courte', 'Longue'], hero: 'Votre personnage', swap: 'Changer', start: 'Casser',
  pause: 'Pause', resume: 'Reprendre', concede: 'Céder la manche', settings: 'Réglages', again: 'Rejouer', mute: 'Couper le son', loud: 'Activer le son',
  top: 'Dessus', deep: '3D', push: 'Push', pushOn: 'Push actif', spin: 'Effet', white: 'Placez la blanche, puis tirez',
  power: 'Force', fingers: 'Glissez sur la table pour viser, lentement pour affiner. Touchez les flèches courbes pour tourner d’un rien, maintenez-les pour continuer. Tirez la barre de droite vers le bas et lâchez pour jouer. En 3D, glissez pendant que les billes roulent pour regarder autour. Touchez la petite queue à droite et tirez son talon vers le haut pour la relever. Avec de l’effet à gauche ou à droite, la blanche part en courbe.',
  keys: [[['Souris'], 'viser'], [['Maintenir et reculer'], 'force, lâcher pour tirer'], [['Shift'], 'affiner'], [['V'], 'vue'], [['Molette'], 'distance 3D'], [['Q', 'E'], 'relever ou baisser la queue'], [['W', 'A', 'S', 'D'], 'effet']],
  pads: [['lstick', 'viser'], ['cross', 'affiner'], ['r2', 'maintenir pour la force, lâcher pour tirer'], ['rstick', 'effet'], ['up', 'relever la queue'], ['north', 'vue']],
  lift: 'Relever la queue',
  fine: 'Fin', fineLeft: 'Viser un peu à gauche', fineRight: 'Viser un peu à droite',
  first: 'À toucher', on: 'À jouer', run: 'Série', left: 'Reste', solid: 'Pleines', stripe: 'Rayées', open: 'Libre', frames: (a, b, n) => `${a} : ${b}, en ${n}`, count: (n) => `Fautes ${n}`,
  red: 'Rouge', colour: 'Une couleur', any: 'Bille libre', colours: ['Jaune', 'Verte', 'Marron', 'Bleue', 'Rose', 'Noire'],
  fouls: { white: 'la blanche est rentrée', air: 'aucune bille touchée', wrong: 'mauvaise bille touchée d’abord', rail: 'aucune bille rentrée ni à la bande', soft: 'casse trop douce, moins de 4 billes à la bande', pot: 'mauvaise bille rentrée', nine: '', behind: 'bille derrière la ligne touchée directement' },
  foul: (n, why) => (n ? `Faute, ${n} : ${why}` : `Votre faute : ${why}`), foeFoul: (why) => `Faute adverse : ${why}`,
  options: {
    accept: ['Je joue', 'La table reste comme ça'], back: ['L’adversaire joue', 'La table reste comme ça'], mine: ['On replace tout, je casse', ''], theirs: ['On replace tout, l’adversaire casse', ''], place: ['Je joue', 'Blanche derrière la ligne'],
    spot: ['Replacer la 8 et continuer', ''], break: ['Replacer tout et recasser', ''], play: ['Je joue', 'Depuis la position actuelle'], again: ['L’adversaire rejoue', 'Depuis la position actuelle'], replay: ['Tout remettre, l’adversaire rejoue', 'Comme avant le dernier coup'],
  },
  chosen: { accept: 'je joue', back: 'à vous de jouer', mine: 'on replace tout, je casse', theirs: 'on replace tout, vous cassez', place: 'je joue', spot: 'la 8 revient, je continue', break: 'on replace tout, je recasse', play: 'je joue', again: 'vous rejouez', replay: 'on remet tout, vous rejouez' },
  says: (n, what) => `${n} : ${what}`, asked: (n, what) => `${n} : ${what}`, join: ', ',
  playFree: 'Bille libre : n’importe laquelle, visez-la d’abord', playHand: 'Blanche dans le D',
  asks: { back: 'Rien n’est rentré et moins de 3 billes ont passé la ligne. Que faire ?', pushed: 'L’adversaire a fait un push. Qui joue ?', black: 'La 8 est rentrée à la casse. Que faire ?', soft: 'La casse était trop douce. Que faire ?' },
  why: { pot: 'Table vidée', fouls: 'Trois fautes de suite', eight: 'La 8 est rentrée au mauvais moment', points: 'Plus de points', missed: 'Bille à jouer manquée trois fois', gave: 'Abandon' },
  youWin: 'Vous gagnez !', youLose: 'Vous perdez', wins: (n) => `${n} gagne !`, frameYou: 'Manche gagnée', frameLost: 'Manche perdue', frameWins: (n) => `Manche pour ${n}`,
  turnYou: 'À vous', turn: (n) => `Au tour de : ${n}`, breaks: (n) => (n ? `${n} casse` : 'À vous de casser'), again3: 'encore une faute et la manche est perdue', points: (n) => `${n} points pour l’autre`, group: (n, g) => `${n ?? 'Vous'} : ${g.toLowerCase()}`, warned: 'Encore un raté et la manche est perdue', pushed: (n) => (n ? `${n} fait un push` : 'Vous faites un push'), free: 'bille libre', respot: 'Égalité, la noire revient',
  score: (a, b) => `${a} : ${b}`, best: (n) => `meilleure série ${n}`,
};

const de: Words = {
  title: NAME, intro: 'Die Taschen sind der Papierkorb. Räum den Tisch leer.', hall: 'Alle Spiele', none: 'Dieser Browser zeigt keine 3D-Bilder, das Spiel läuft hier nicht.',
  rules: 'Spiel', kinds: { nine: '9-Ball', eight: 'China-8-Ball', snooker: 'Snooker' },
  about: { nine: 'Triff zuerst die kleinste Zahl. Die 9 gewinnt', eight: 'Erst die eigene Gruppe, dann die 8', snooker: 'Rot und Farbe im Wechsel, nach Punkten' },
  foe: 'Gegner', bot: 'Computer', two: 'Zu zweit', level: 'Computer-Stufe', levels: ['Leicht', 'Normal', 'Schwer'], race: 'Spiele zum Sieg', races: (n) => `${n}`, reds: 'Rote Kugeln', reds15: '15', reds6: '6, kurz',
  guide: 'Ziellinie', guides: ['Aus', 'Kurz', 'Lang'], hero: 'Deine Figur', swap: 'Wechseln', start: 'Anstoßen',
  pause: 'Pause', resume: 'Weiter', concede: 'Spiel aufgeben', settings: 'Einstellungen', again: 'Noch mal', mute: 'Ton aus', loud: 'Ton an',
  top: 'Oben', deep: '3D', push: 'Push', pushOn: 'Push an', spin: 'Effet', white: 'Weiße hinlegen, dann stoßen',
  power: 'Kraft', fingers: 'Zieh über den Tisch, um zu zielen, langsam für kleine Schritte. Tipp auf die gebogenen Pfeile für winzige Schritte, halte sie zum Weiterdrehen. Zieh den Balken rechts nach unten und lass los, um zu stoßen. In 3D siehst du dich durch Ziehen um, während die Kugeln rollen. Tipp rechts auf den kleinen Queue und zieh sein Ende nach oben, um ihn anzuheben. Mit Effet links oder rechts läuft die Weiße dann im Bogen.',
  keys: [[['Maus'], 'zielen'], [['Halten und zurückziehen'], 'Kraft, loslassen zum Stoß'], [['Shift'], 'fein'], [['V'], 'Ansicht'], [['Mausrad'], '3D-Abstand'], [['Q', 'E'], 'Queue heben oder senken'], [['W', 'A', 'S', 'D'], 'Effet']],
  pads: [['lstick', 'zielen'], ['cross', 'fein'], ['r2', 'halten für Kraft, loslassen zum Stoß'], ['rstick', 'Effet'], ['up', 'Queue anheben'], ['north', 'Ansicht']],
  lift: 'Queue anheben',
  fine: 'Fein', fineLeft: 'Ein wenig nach links zielen', fineRight: 'Ein wenig nach rechts zielen',
  first: 'Zuerst', on: 'Dran', run: 'Serie', left: 'Übrig', solid: 'Volle', stripe: 'Halbe', open: 'Offen', frames: (a, b, n) => `${a} : ${b}, bis ${n}`, count: (n) => `Fouls ${n}`,
  red: 'Rot', colour: 'Eine Farbe', any: 'Freie Kugel', colours: ['Gelb', 'Grün', 'Braun', 'Blau', 'Pink', 'Schwarz'],
  fouls: { white: 'die Weiße fiel', air: 'keine Kugel getroffen', wrong: 'falsche Kugel zuerst getroffen', rail: 'keine Kugel fiel oder kam an die Bande', soft: 'Anstoß zu schwach, weniger als 4 Kugeln an der Bande', pot: 'falsche Kugel versenkt', nine: '', behind: 'Kugel hinter der Linie direkt getroffen' },
  foul: (n, why) => (n ? `Foul, ${n}: ${why}` : `Dein Foul: ${why}`), foeFoul: (why) => `Foul des Gegners: ${why}`,
  options: {
    accept: ['Ich spiele', 'Der Tisch bleibt, wie er ist'], back: ['Der Gegner spielt', 'Der Tisch bleibt, wie er ist'], mine: ['Neu aufbauen, ich stoße an', ''], theirs: ['Neu aufbauen, Gegner stößt an', ''], place: ['Ich spiele', 'Weiße hinter der Linie'],
    spot: ['Die 8 zurücklegen, weiter', ''], break: ['Neu aufbauen und anstoßen', ''], play: ['Ich spiele', 'So, wie die Kugeln liegen'], again: ['Der Gegner spielt noch mal', 'So, wie die Kugeln liegen'], replay: ['Alles zurück, Gegner spielt noch mal', 'Wie vor dem letzten Stoß'],
  },
  chosen: { accept: 'ich spiele', back: 'du spielst', mine: 'neu aufbauen, ich stoße an', theirs: 'neu aufbauen, du stößt an', place: 'ich spiele', spot: 'die 8 kommt zurück, ich mache weiter', break: 'neu aufbauen, ich stoße an', play: 'ich spiele', again: 'du spielst noch mal', replay: 'alles zurück, du spielst noch mal' },
  says: (n, what) => `${n}: ${what}`, asked: (n, what) => `${n}: ${what}`, join: ', ',
  playFree: 'Freie Kugel: jede zählt, ziel zuerst darauf', playHand: 'Weiße ins D legen',
  asks: { back: 'Nichts fiel und weniger als 3 Kugeln kamen über die Linie. Was nun?', pushed: 'Der Gegner hat einen Push gespielt. Wer spielt?', black: 'Die 8 fiel beim Anstoß. Was nun?', soft: 'Der Anstoß war zu schwach. Was nun?' },
  why: { pot: 'Tisch abgeräumt', fouls: 'Drei Fouls in Folge', eight: 'Die 8 fiel zur falschen Zeit', points: 'Mehr Punkte', missed: 'Dreimal nicht getroffen', gave: 'Aufgegeben' },
  youWin: 'Du gewinnst!', youLose: 'Du verlierst', wins: (n) => `${n} gewinnt!`, frameYou: 'Spiel gewonnen', frameLost: 'Spiel verloren', frameWins: (n) => `Spiel für ${n}`,
  turnYou: 'Du bist dran', turn: (n) => `${n} ist dran`, breaks: (n) => (n ? `${n} stößt an` : 'Du stößt an'), again3: 'noch ein Foul und das Spiel ist verloren', points: (n) => `${n} Punkte für die andere Seite`, group: (n, g) => (n ? `${n} spielt ${g}` : `Du spielst ${g}`), warned: 'Noch ein Fehler und das Spiel ist verloren', pushed: (n) => (n ? `${n} spielt einen Push` : 'Du spielst einen Push'), free: 'freie Kugel', respot: 'Gleichstand, Schwarz kommt zurück',
  score: (a, b) => `${a} : ${b}`, best: (n) => `höchste Serie ${n}`,
};

const pt: Words = {
  title: NAME, intro: 'As caçapas são a lixeira. Limpe a mesa.', hall: 'Todos os jogos', none: 'Este navegador não mostra imagens 3D, então o jogo não abre aqui.',
  rules: 'Jogo', kinds: { nine: 'Bola 9', eight: 'Bola 8 chinesa', snooker: 'Snooker' },
  about: { nine: 'Acerte primeiro o menor número. A 9 dá a vitória', eight: 'Limpe o seu grupo e depois mate a 8', snooker: 'Vermelhas e coloridas, vence quem fizer mais pontos' },
  foe: 'Adversário', bot: 'Computador', two: 'A dois', level: 'Nível do computador', levels: ['Fácil', 'Normal', 'Difícil'], race: 'Partidas para vencer', races: (n) => `${n}`, reds: 'Bolas vermelhas', reds15: '15', reds6: '6, rápido',
  guide: 'Linha de mira', guides: ['Não', 'Curta', 'Longa'], hero: 'Seu personagem', swap: 'Trocar', start: 'Dar a saída',
  pause: 'Pausa', resume: 'Continuar', concede: 'Desistir da partida', settings: 'Ajustes', again: 'Jogar de novo', mute: 'Desligar som', loud: 'Ligar som',
  top: 'Topo', deep: '3D', push: 'Push', pushOn: 'Push ativo', spin: 'Efeito', white: 'Posicione a branca e jogue',
  power: 'Força', fingers: 'Arraste na mesa para mirar, devagar para ajustes finos. Toque nas setas curvas para girar um tiquinho, segure para continuar. Puxe a barra da direita para baixo e solte para jogar. Em 3D, arraste enquanto as bolas rolam para olhar em volta. Toque no taco pequeno à direita e arraste a ponta de trás para cima para erguê-lo. Com efeito à esquerda ou à direita, a branca faz uma curva.',
  keys: [[['Mouse'], 'mirar'], [['Segurar e puxar para trás'], 'força, soltar para jogar'], [['Shift'], 'ajuste fino'], [['V'], 'visão'], [['Rodinha'], 'distância 3D'], [['Q', 'E'], 'erguer ou baixar o taco'], [['W', 'A', 'S', 'D'], 'efeito']],
  pads: [['lstick', 'mirar'], ['cross', 'ajuste fino'], ['r2', 'segurar para força, soltar para jogar'], ['rstick', 'efeito'], ['up', 'erguer o taco'], ['north', 'visão']],
  lift: 'Erguer o taco',
  fine: 'Fino', fineLeft: 'Mirar um pouco à esquerda', fineRight: 'Mirar um pouco à direita',
  first: 'Acertar', on: 'Da vez', run: 'Série', left: 'Restam', solid: 'Lisas', stripe: 'Listradas', open: 'Aberta', frames: (a, b, n) => `${a} : ${b}, até ${n}`, count: (n) => `Faltas ${n}`,
  red: 'Vermelha', colour: 'Uma colorida', any: 'Bola livre', colours: ['Amarela', 'Verde', 'Marrom', 'Azul', 'Rosa', 'Preta'],
  fouls: { white: 'a branca caiu', air: 'nenhuma bola foi atingida', wrong: 'bola errada atingida primeiro', rail: 'nenhuma bola caiu nem tocou a tabela', soft: 'saída fraca, menos de 4 bolas na tabela', pot: 'bola errada na caçapa', nine: '', behind: 'bola atrás da linha atingida direto' },
  foul: (n, why) => (n ? `Falta, ${n}: ${why}` : `Sua falta: ${why}`), foeFoul: (why) => `Falta do adversário: ${why}`,
  options: {
    accept: ['Eu jogo', 'A mesa fica como está'], back: ['O adversário joga', 'A mesa fica como está'], mine: ['Arrumar de novo, eu saio', ''], theirs: ['Arrumar de novo, o adversário sai', ''], place: ['Eu jogo', 'Branca atrás da linha'],
    spot: ['Repor a 8 e continuar', ''], break: ['Arrumar e sair de novo', ''], play: ['Eu jogo', 'Com as bolas onde estão'], again: ['O adversário joga de novo', 'Com as bolas onde estão'], replay: ['Voltar tudo, ele joga de novo', 'Como antes da última tacada'],
  },
  chosen: { accept: 'eu jogo', back: 'você joga', mine: 'arrumar de novo, eu saio', theirs: 'arrumar de novo, você sai', place: 'eu jogo', spot: 'a 8 volta e eu continuo', break: 'arrumar de novo, eu saio', play: 'eu jogo', again: 'você joga de novo', replay: 'volta tudo, você joga de novo' },
  says: (n, what) => `${n}: ${what}`, asked: (n, what) => `${n}: ${what}`, join: ', ',
  playFree: 'Bola livre: vale qualquer uma, mire nela primeiro', playHand: 'Branca dentro do D',
  asks: { back: 'Nada caiu e menos de 3 bolas passaram da linha. E agora?', pushed: 'O adversário fez um push. Quem joga?', black: 'A 8 caiu na saída. E agora?', soft: 'A saída foi fraca demais. E agora?' },
  why: { pot: 'Mesa limpa', fouls: 'Três faltas seguidas', eight: 'A 8 caiu na hora errada', points: 'Mais pontos', missed: 'Errou a bola da vez três vezes', gave: 'Desistência' },
  youWin: 'Você venceu!', youLose: 'Você perdeu', wins: (n) => `${n} venceu!`, frameYou: 'Partida ganha', frameLost: 'Partida perdida', frameWins: (n) => `Partida para ${n}`,
  turnYou: 'Sua vez', turn: (n) => `Vez de: ${n}`, breaks: (n) => (n ? `${n} dá a saída` : 'Você dá a saída'), again3: 'mais uma falta e a partida está perdida', points: (n) => `${n} pontos para o outro lado`, group: (n, g) => `${n ?? 'Você'}: ${g.toLowerCase()}`, warned: 'Mais um erro e a partida está perdida', pushed: (n) => (n ? `${n} faz um push` : 'Você faz um push'), free: 'bola livre', respot: 'Empate, a preta volta',
  score: (a, b) => `${a} : ${b}`, best: (n) => `maior série ${n}`,
};

const ALL = { zh, en, fr, de, pt };
const said = document.documentElement.lang.slice(0, 2).toLowerCase() as keyof typeof ALL, lang = said in ALL ? said : 'en';
export const T: Words = ALL[lang];
export const nameOf = (h: HeroId): string => HERO_WORDS[lang][h][0];
