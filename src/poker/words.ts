// Everything the poker table says, in the five languages of the website. Foreign wording has not been read by native speakers.
import type { HeroId } from '../content/cast';
import { HERO_WORDS } from '../content/words';
import type { StyleId } from './bots';
import { FLUSH, FOUR, FULL, HIGH, PAIR, PAIRS, RANKS, STRAIGHT, THREE, type Made } from './hand';

/** `cards` are shown below, such as "10h 10d". */
export interface Rule { head: string; text: string; cards?: string }
const r = (n: number) => RANKS[n];
const top = (m: Made) => m.ranks[0] === 12;

const zh = {
  title: '全选', lead: '六个人，一桌 Cookie，最后全归一个人。', name: (h: HeroId) => HERO_WORDS.zh[h][0], hall: '返回列表',
  card: (sign: string, s: number) => `${['红桃', '方片', '黑桃', '梅花'][s]} ${sign}`,
  start: '开始', resume: '继续上一局', levels: ['轻松', '普通', '难'], level: '电脑水平', rules: '规则', quit: '回到首页', close: '知道了',
  menu: '菜单', paused: '菜单', back: '回到牌桌', sound: '声音', helper: '牌型和赢面提示', on: '开', off: '关', notes: '对手笔记', notesHead: ['', '入局', '翻牌前加注', '翻牌后弃牌'], notesHint: '数字是这一局里看到的，手数越多越准。', gone: (n: number) => `第 ${n} 名`,
  keys: 'F 弃牌，C 或空格 跟注，R 或回车 加注，← → 调大小，1 半池，2 满池，按住 A 全选，V 换视角，Esc 菜单',
  pad: '{no} 弃牌，{yes} 跟注，{west} 加注，{cross} 调大小，{l1} 半池，{r1} 满池，按住 {north} 全选，{view} 换视角，{menu} 菜单',
  style: '牌桌样式', view: '视角', flat: '俯视', tilt: '斜俯视', cloth: '桌布', frame: '桌框',
  cloths: { green: '墨绿', blue: '宝蓝', red: '酒红', violet: '紫色', grey: '深灰', sand: '沙色' }, woods: { maple: '枫木', oak: '橡木', cherry: '樱桃木', walnut: '胡桃木', ebony: '乌木' },
  you: '你', hand: (n: number) => `第 ${n} 手`, blinds: (s: string, b: string) => `盲注 ${s} / ${b}`, up: (n: number) => `${n} 手后涨`, pot: '底池', dealer: '庄家位',
  fold: '弃牌', check: '过牌', call: '跟注', bet: '下注', raise: '加到', allIn: '全选', half: '半池', full: '满池', amount: '加注大小',
  sureFold: '可以过牌，确定弃？', sureAll: '确定全选？', skip: '跳到结果', next: '下一手',
  did: { small: '小盲', big: '大盲', fold: '弃牌', check: '过牌', call: '跟注', bet: '下注', raise: '加注' }, all: '全选',
  turn: '轮到你', waiting: (n: string) => `等${n}`, wins: (n: string, amount: string, hand: string) => `${n}赢了 ${amount}${hand && `，${hand}`}`,
  made: (m: Made): string => {
    const [a, b] = m.ranks;
    return m.kind === HIGH ? `高牌 ${r(a)}` : m.kind === PAIR ? `一对 ${r(a)}` : m.kind === PAIRS ? `两对 ${r(a)} 和 ${r(b)}` : m.kind === THREE ? `三条 ${r(a)}` : m.kind === STRAIGHT ? `顺子，到 ${r(a)}` : m.kind === FLUSH ? `同花，${r(a)} 最大` : m.kind === FULL ? `葫芦 ${r(a)} 带 ${r(b)}` : m.kind === FOUR ? `四条 ${r(a)}` : top(m) ? '皇家同花顺' : `同花顺，到 ${r(a)}`;
  },
  flushDraw: '差一张同花', straightDraw: '差一张顺子', best: (n: number) => `起手牌排前 ${n}%`, odds: '赢面约',
  won: '全桌都归你了', lost: (n: number) => `第 ${n} 名`, about: (n: number) => `打了 ${n} 手`, wonBy: (n: string) => `你的 Cookie 被${n}拿走了`, again: '再来一局', stillIn: '还在桌上',
  styles: {
    rock: '只玩好牌，很少加注。它一加注就该小心。', hunter: '玩得少，一进来就猛加。拿到真牌再接。', caller: '什么都想跟，舍不得弃。别诈它，有牌就多下。', liar: '经常诈唬。中等的牌也值得跟到底。', reader: '记得你怎么打，会跟着变。你也要变。',
  } as Record<StyleId, string>,
  table: '这一桌的对手', foes: '五种打法', anyone: '每局随机来五只动物，一只一种打法。开局后在菜单的规则里看谁是哪种。',
  book: [
    { head: '目标', text: '每人 2,000 块 Cookie 开局，输光就离桌，最后剩下的人赢。Cookie 只在这一局里有用，不能买，也不能换钱。' },
    { head: '一手牌', text: '每人两张底牌，只有自己看得见。桌上先翻三张，再翻一张，再翻一张。每翻一次，大家轮流下注一次。' },
    { head: '轮到你时', text: '没人下注，可以过牌或者下注。有人下了，要么跟上同样多，要么加注，要么弃牌。弃了牌，之前下的就拿不回来。' },
    { head: '盲注', text: '庄家位（D）后面的两个人必须先下小盲和大盲。每 8 手涨一次，庄家位每手往后挪一位。' },
    { head: '全选', text: '把 Cookie 全部押上。不够跟的时候也能全选，但只能赢走每个人和你一样多的那份，多出来的归别人争。' },
    { head: '比大小', text: '七张牌里挑最好的五张。从大到小：' },
  ] as Rule[],
  ranks: ['同花顺', '四条', '葫芦（三带二）', '同花', '顺子', '三条', '两对', '一对', '高牌'],
};
export type Words = typeof zh;
const en: Words = {
  title: 'Select All', lead: 'Six players, one table of cookies. In the end, one of you has them all.', name: (h) => HERO_WORDS.en[h][0], hall: 'All games',
  card: (sign, s) => `${sign} of ${['hearts', 'diamonds', 'spades', 'clubs'][s]}`,
  start: 'Start', resume: 'Continue', levels: ['Easy', 'Normal', 'Hard'], level: 'Computer level', rules: 'Rules', quit: 'Home', close: 'Got it',
  menu: 'Menu', paused: 'Menu', back: 'Back to the table', sound: 'Sound', helper: 'Show my hand and odds', on: 'On', off: 'Off', notes: 'Notes on the others', notesHead: ['', 'Plays', 'Raises first', 'Folds later'], notesHint: 'As seen in this game. The more hands, the better the numbers.', gone: (n) => `Out, no. ${n}`,
  keys: 'F fold, C or space call, R or Enter raise, ← → amount, 1 half pot, 2 pot, hold A all in, V view, Esc menu',
  pad: '{no} fold, {yes} call, {west} raise, {cross} amount, {l1} half pot, {r1} pot, hold {north} all in, {view} view, {menu} menu',
  style: 'Table style', view: 'View', flat: 'From above', tilt: 'At a slant', cloth: 'Cloth', frame: 'Frame',
  cloths: { green: 'Green', blue: 'Blue', red: 'Wine red', violet: 'Violet', grey: 'Grey', sand: 'Sand' }, woods: { maple: 'Maple', oak: 'Oak', cherry: 'Cherry', walnut: 'Walnut', ebony: 'Ebony' },
  you: 'You', hand: (n) => `Hand ${n}`, blinds: (s, b) => `Blinds ${s} / ${b}`, up: (n) => `up in ${n}`, pot: 'Pot', dealer: 'Dealer button',
  fold: 'Fold', check: 'Check', call: 'Call', bet: 'Bet', raise: 'Raise to', allIn: 'All in', half: '½ pot', full: 'Pot', amount: 'Size of the raise',
  sureFold: 'Checking is free. Fold?', sureAll: 'Really all in?', skip: 'Skip to the end', next: 'Next hand',
  did: { small: 'Small blind', big: 'Big blind', fold: 'Fold', check: 'Check', call: 'Call', bet: 'Bet', raise: 'Raise' }, all: 'All in',
  turn: 'Your turn', waiting: (n) => `${n} to act`, wins: (n, amount, hand) => `${n} won ${amount}${hand && `: ${hand}`}`,
  made: (m) => {
    const [a, b] = m.ranks;
    return m.kind === HIGH ? `${r(a)} high` : m.kind === PAIR ? `pair of ${r(a)}s` : m.kind === PAIRS ? `two pair, ${r(a)}s and ${r(b)}s` : m.kind === THREE ? `three ${r(a)}s` : m.kind === STRAIGHT ? `straight to the ${r(a)}` : m.kind === FLUSH ? `flush, ${r(a)} high` : m.kind === FULL ? `full house, ${r(a)}s and ${r(b)}s` : m.kind === FOUR ? `four ${r(a)}s` : top(m) ? 'royal flush' : `straight flush to the ${r(a)}`;
  },
  flushDraw: 'one card from a flush', straightDraw: 'one card from a straight', best: (n) => `top ${n}% of starting hands`, odds: 'Odds about',
  won: 'It is all yours', lost: (n) => `Place ${n} of 6`, about: (n) => `Hands played: ${n}`, wonBy: (n) => `${n} took your cookies`, again: 'Play again', stillIn: 'still in',
  styles: {
    rock: 'Plays good cards only and seldom raises. When it does, take care.', hunter: 'Plays few hands, but hard. Meet it with a real hand.', caller: 'Calls anything and hates to fold. Do not bluff it. Bet your good hands big.', liar: 'Bluffs a lot. A middling hand may be worth a call.', reader: 'Remembers how you play and adapts. So should you.',
  },
  table: 'At this table', foes: 'Five ways to play', anyone: 'Every game brings five animals at random, each with its own way to play. Once it has begun, the rules in the menu say who is who.',
  book: [
    { head: 'The goal', text: 'Everybody starts with 2,000 cookies and leaves when they are gone. The last one at the table wins. Cookies only count in this game. They cannot be bought or turned into money.' },
    { head: 'A hand', text: 'Everybody gets two cards that only they can see. Three cards are turned up on the table, then one more, then the last. There is a round of betting before the first and after each of these.' },
    { head: 'Your turn', text: 'If nobody has bet, check or bet. If somebody has, call the same amount, raise it, or fold. When you fold, what you have put in is gone.' },
    { head: 'Blinds', text: 'The two players after the dealer button (D) must bet first, the small and the big blind. They go up every 8 hands, and the button moves on after each hand.' },
    { head: 'All in', text: 'Bets everything you have. You can also do it when you have too little to call. Then you can only win as much from each player as you put in yourself. The others play for the rest.' },
    { head: 'Which hand wins', text: 'The best five of the seven cards count. From best to worst:' },
  ],
  ranks: ['Straight flush', 'Four of a kind', 'Full house', 'Flush', 'Straight', 'Three of a kind', 'Two pair', 'Pair', 'High card'],
};
const fr: Words = {
  title: 'Select All', lead: 'Six joueurs, une table de cookies. À la fin, un seul les a tous.', name: (h) => HERO_WORDS.fr[h][0], hall: 'Tous les jeux',
  card: (sign, s) => `${sign} de ${['cœur', 'carreau', 'pique', 'trèfle'][s]}`,
  start: 'Jouer', resume: 'Reprendre', levels: ['Facile', 'Normal', 'Difficile'], level: 'Niveau de l’ordinateur', rules: 'Règles', quit: 'Accueil', close: 'Compris',
  menu: 'Menu', paused: 'Menu', back: 'Retour à la table', sound: 'Son', helper: 'Afficher ma main et mes chances', on: 'Oui', off: 'Non', notes: 'Notes sur les autres', notesHead: ['', 'Joue', 'Relance d’entrée', 'Passe ensuite'], notesHint: 'Vu pendant cette partie. Plus il y a de mains, plus c’est fiable.', gone: (n) => `Sorti, ${n}e`,
  keys: 'F passer, C ou espace suivre, R ou Entrée relancer, ← → montant, 1 demi-pot, 2 pot, maintenir A tapis, V vue, Échap menu',
  pad: '{no} passer, {yes} suivre, {west} relancer, {cross} montant, {l1} demi-pot, {r1} pot, maintenir {north} tapis, {view} vue, {menu} menu',
  style: 'Style de la table', view: 'Vue', flat: 'De dessus', tilt: 'En biais', cloth: 'Tapis', frame: 'Cadre',
  cloths: { green: 'Vert', blue: 'Bleu', red: 'Bordeaux', violet: 'Violet', grey: 'Gris', sand: 'Sable' }, woods: { maple: 'Érable', oak: 'Chêne', cherry: 'Cerisier', walnut: 'Noyer', ebony: 'Ébène' },
  you: 'Vous', hand: (n) => `Main ${n}`, blinds: (s, b) => `Blindes ${s} / ${b}`, up: (n) => `hausse dans ${n}`, pot: 'Pot', dealer: 'Bouton du donneur',
  fold: 'Passer', check: 'Parole', call: 'Suivre', bet: 'Miser', raise: 'Relancer', allIn: 'Tapis', half: '½ pot', full: 'Pot', amount: 'Montant de la relance',
  sureFold: 'Parole est gratuit. Passer ?', sureAll: 'Vraiment tapis ?', skip: 'Voir le résultat', next: 'Main suivante',
  did: { small: 'Petite blinde', big: 'Grosse blinde', fold: 'Passe', check: 'Parole', call: 'Suit', bet: 'Mise', raise: 'Relance' }, all: 'Tapis',
  turn: 'À vous', waiting: (n) => `Au tour de : ${n}`, wins: (n, amount, hand) => `${n} : +${amount}${hand && `, ${hand}`}`,
  made: (m) => {
    const [a, b] = m.ranks;
    return m.kind === HIGH ? `carte haute ${r(a)}` : m.kind === PAIR ? `paire de ${r(a)}` : m.kind === PAIRS ? `deux paires, ${r(a)} et ${r(b)}` : m.kind === THREE ? `brelan de ${r(a)}` : m.kind === STRAIGHT ? `suite, hauteur ${r(a)}` : m.kind === FLUSH ? `couleur, hauteur ${r(a)}` : m.kind === FULL ? `full, ${r(a)} et ${r(b)}` : m.kind === FOUR ? `carré de ${r(a)}` : top(m) ? 'quinte flush royale' : `quinte flush, hauteur ${r(a)}`;
  },
  flushDraw: 'à une carte de la couleur', straightDraw: 'à une carte de la suite', best: (n) => `parmi les ${n} % meilleures mains`, odds: 'Chances',
  won: 'Tout est à vous', lost: (n) => `Place : ${n} sur 6`, about: (n) => `Mains jouées : ${n}`, wonBy: (n) => `Vos cookies sont partis chez : ${n}`, again: 'Rejouer', stillIn: 'encore en jeu',
  styles: {
    rock: 'Ne joue que les bonnes cartes et relance rarement. S’il relance, méfiance.', hunter: 'Joue peu de mains, mais très fort. Attendez une vraie main.', caller: 'Suit tout et déteste passer. Ne bluffez pas, misez gros avec vos bonnes mains.', liar: 'Bluffe souvent. Une main moyenne mérite parfois de suivre.', reader: 'Retient votre façon de jouer et s’adapte. Faites de même.',
  },
  table: 'À cette table', foes: 'Cinq façons de jouer', anyone: 'Chaque partie réunit cinq animaux au hasard, chacun avec sa façon de jouer. Une fois la partie lancée, les règles du menu disent qui joue comment.',
  book: [
    { head: 'Le but', text: 'Chacun commence avec 2 000 cookies et quitte la table quand il n’en a plus. Le dernier gagne. Les cookies ne comptent que dans cette partie. On ne peut ni les acheter ni les échanger contre de l’argent.' },
    { head: 'Une main', text: 'Chacun reçoit deux cartes qu’il est seul à voir. On retourne trois cartes sur la table, puis une, puis la dernière. On mise avant les premières et après chaque étape.' },
    { head: 'À votre tour', text: 'Si personne n’a misé : parole ou miser. Sinon : suivre le même montant, relancer ou passer. En passant, vous perdez ce que vous avez déjà mis.' },
    { head: 'Les blindes', text: 'Les deux joueurs après le bouton (D) misent d’office la petite et la grosse blinde. Elles montent toutes les 8 mains, et le bouton avance à chaque main.' },
    { head: 'Tapis', text: 'Vous misez tout. C’est aussi possible quand vous avez trop peu pour suivre. Vous ne pouvez alors gagner de chacun que ce que vous avez mis vous-même. Les autres jouent le reste.' },
    { head: 'Quelle main gagne', text: 'Les cinq meilleures des sept cartes comptent. De la plus forte à la plus faible :' },
  ],
  ranks: ['Quinte flush', 'Carré', 'Full', 'Couleur', 'Suite', 'Brelan', 'Deux paires', 'Paire', 'Carte haute'],
};
const de: Words = {
  title: 'Select All', lead: 'Sechs Spieler, ein Tisch voller Cookies. Am Ende hat einer alle.', name: (h) => HERO_WORDS.de[h][0], hall: 'Alle Spiele',
  card: (sign, s) => `${['Herz', 'Karo', 'Pik', 'Kreuz'][s]} ${sign}`,
  start: 'Los', resume: 'Weiterspielen', levels: ['Leicht', 'Normal', 'Schwer'], level: 'Stärke des Computers', rules: 'Regeln', quit: 'Startseite', close: 'Verstanden',
  menu: 'Menü', paused: 'Menü', back: 'Zurück an den Tisch', sound: 'Ton', helper: 'Mein Blatt und Chancen zeigen', on: 'An', off: 'Aus', notes: 'Notizen zu den anderen', notesHead: ['', 'Spielt mit', 'Erhöht zu Beginn', 'Steigt später aus'], notesHint: 'In diesem Spiel gesehen. Je mehr Hände, desto genauer.', gone: (n) => `Raus, Platz ${n}`,
  keys: 'F aussteigen, C oder Leertaste mitgehen, R oder Enter erhöhen, ← → Betrag, 1 halber Pot, 2 Pot, A halten alles, V Ansicht, Esc Menü',
  pad: '{no} aussteigen, {yes} mitgehen, {west} erhöhen, {cross} Betrag, {l1} halber Pot, {r1} Pot, {north} halten alles, {view} Ansicht, {menu} Menü',
  style: 'Tisch gestalten', view: 'Ansicht', flat: 'Von oben', tilt: 'Schräg', cloth: 'Tuch', frame: 'Rahmen',
  cloths: { green: 'Grün', blue: 'Blau', red: 'Weinrot', violet: 'Violett', grey: 'Grau', sand: 'Sand' }, woods: { maple: 'Ahorn', oak: 'Eiche', cherry: 'Kirsche', walnut: 'Nussbaum', ebony: 'Ebenholz' },
  you: 'Du', hand: (n) => `Hand ${n}`, blinds: (s, b) => `Blinds ${s} / ${b}`, up: (n) => `steigen in ${n}`, pot: 'Pot', dealer: 'Dealer-Button',
  fold: 'Aussteigen', check: 'Schieben', call: 'Mitgehen', bet: 'Setzen', raise: 'Erhöhen', allIn: 'All-in', half: '½ Pot', full: 'Pot', amount: 'Höhe des Einsatzes',
  sureFold: 'Gratis. Doch raus?', sureAll: 'Wirklich all-in?', skip: 'Zum Ergebnis', next: 'Nächste Hand',
  did: { small: 'Small Blind', big: 'Big Blind', fold: 'Raus', check: 'Schiebt', call: 'Geht mit', bet: 'Setzt', raise: 'Erhöht' }, all: 'All-in',
  turn: 'Du bist dran', waiting: (n) => `${n} ist dran`, wins: (n, amount, hand) => `${n}: +${amount}${hand && `, ${hand}`}`,
  made: (m) => {
    const [a, b] = m.ranks;
    return m.kind === HIGH ? `höchste Karte ${r(a)}` : m.kind === PAIR ? `ein Paar ${r(a)}` : m.kind === PAIRS ? `zwei Paare, ${r(a)} und ${r(b)}` : m.kind === THREE ? `Drilling ${r(a)}` : m.kind === STRAIGHT ? `Straße bis ${r(a)}` : m.kind === FLUSH ? `Flush, ${r(a)} hoch` : m.kind === FULL ? `Full House, ${r(a)} und ${r(b)}` : m.kind === FOUR ? `Vierling ${r(a)}` : top(m) ? 'Royal Flush' : `Straight Flush bis ${r(a)}`;
  },
  flushDraw: 'eine Karte fehlt zum Flush', straightDraw: 'eine Karte fehlt zur Straße', best: (n) => `unter den besten ${n} % der Starthände`, odds: 'Chance etwa',
  won: 'Alles gehört dir', lost: (n) => `Platz ${n} von 6`, about: (n) => `Gespielte Hände: ${n}`, wonBy: (n) => `Deine Cookies hat jetzt: ${n}`, again: 'Noch einmal', stillIn: 'noch dabei',
  styles: {
    rock: 'Spielt nur gute Karten und erhöht selten. Wenn doch, sei vorsichtig.', hunter: 'Spielt wenige Hände, aber hart. Halte mit einem echten Blatt dagegen.', caller: 'Geht bei allem mit und steigt ungern aus. Nicht bluffen, mit guten Karten hoch setzen.', liar: 'Blufft oft. Auch ein mittleres Blatt kann reichen.', reader: 'Merkt sich, wie du spielst, und passt sich an. Mach es genauso.',
  },
  table: 'An diesem Tisch', foes: 'Fünf Spielweisen', anyone: 'In jedem Spiel kommen fünf zufällige Tiere, jedes mit eigener Spielweise. Sobald es läuft, steht in den Regeln im Menü, wer wie spielt.',
  book: [
    { head: 'Das Ziel', text: 'Alle beginnen mit 2.000 Cookies und gehen, wenn sie keine mehr haben. Wer übrig bleibt, gewinnt. Cookies zählen nur in diesem Spiel. Man kann sie nicht kaufen und nicht zu Geld machen.' },
    { head: 'Eine Hand', text: 'Jeder bekommt zwei Karten, die nur er sieht. Auf dem Tisch werden drei Karten aufgedeckt, dann eine, dann die letzte. Gesetzt wird vor den ersten und nach jedem Aufdecken.' },
    { head: 'Wenn du dran bist', text: 'Hat niemand gesetzt, kannst du schieben oder setzen. Sonst gehst du mit, erhöhst oder steigst aus. Beim Aussteigen ist weg, was du schon gesetzt hast.' },
    { head: 'Blinds', text: 'Die beiden nach dem Dealer-Button (D) müssen zuerst setzen, den Small und den Big Blind. Sie steigen alle 8 Hände, und der Button wandert nach jeder Hand weiter.' },
    { head: 'All-in', text: 'Du setzt alles. Das geht auch, wenn du zu wenig zum Mitgehen hast. Dann gewinnst du von jedem höchstens so viel, wie du selbst gesetzt hast. Um den Rest spielen die anderen.' },
    { head: 'Welches Blatt gewinnt', text: 'Es zählen die besten fünf der sieben Karten. Vom besten zum schlechtesten:' },
  ],
  ranks: ['Straight Flush', 'Vierling', 'Full House', 'Flush', 'Straße', 'Drilling', 'Zwei Paare', 'Ein Paar', 'Höchste Karte'],
};
const pt: Words = {
  title: 'Select All', lead: 'Seis jogadores, uma mesa de cookies. No fim, um só fica com todos.', name: (h) => HERO_WORDS.pt[h][0], hall: 'Todos os jogos',
  card: (sign, s) => `${sign} de ${['copas', 'ouros', 'espadas', 'paus'][s]}`,
  start: 'Jogar', resume: 'Continuar', levels: ['Fácil', 'Normal', 'Difícil'], level: 'Nível do computador', rules: 'Regras', quit: 'Início', close: 'Entendi',
  menu: 'Menu', paused: 'Menu', back: 'Voltar à mesa', sound: 'Som', helper: 'Mostrar minha mão e chances', on: 'Sim', off: 'Não', notes: 'Notas sobre os outros', notesHead: ['', 'Joga', 'Aumenta no início', 'Desiste depois'], notesHint: 'Visto nesta partida. Quanto mais mãos, mais certo.', gone: (n) => `Fora, ${n}º`,
  keys: 'F desistir, C ou espaço pagar, R ou Enter aumentar, ← → valor, 1 meio pote, 2 pote, segurar A all-in, V vista, Esc menu',
  pad: '{no} desistir, {yes} pagar, {west} aumentar, {cross} valor, {l1} meio pote, {r1} pote, segurar {north} all-in, {view} vista, {menu} menu',
  style: 'Estilo da mesa', view: 'Vista', flat: 'De cima', tilt: 'Inclinada', cloth: 'Pano', frame: 'Moldura',
  cloths: { green: 'Verde', blue: 'Azul', red: 'Vinho', violet: 'Violeta', grey: 'Cinza', sand: 'Areia' }, woods: { maple: 'Bordo', oak: 'Carvalho', cherry: 'Cerejeira', walnut: 'Nogueira', ebony: 'Ébano' },
  you: 'Você', hand: (n) => `Mão ${n}`, blinds: (s, b) => `Blinds ${s} / ${b}`, up: (n) => `sobem em ${n}`, pot: 'Pote', dealer: 'Botão do dealer',
  fold: 'Desistir', check: 'Passar', call: 'Pagar', bet: 'Apostar', raise: 'Aumentar', allIn: 'All-in', half: '½ pote', full: 'Pote', amount: 'Valor do aumento',
  sureFold: 'Passar é grátis. Desistir?', sureAll: 'All-in mesmo?', skip: 'Ir ao resultado', next: 'Próxima mão',
  did: { small: 'Small blind', big: 'Big blind', fold: 'Desiste', check: 'Passa', call: 'Paga', bet: 'Aposta', raise: 'Aumenta' }, all: 'All-in',
  turn: 'Sua vez', waiting: (n) => `Vez de: ${n}`, wins: (n, amount, hand) => `${n}: +${amount}${hand && `, ${hand}`}`,
  made: (m) => {
    const [a, b] = m.ranks;
    return m.kind === HIGH ? `carta alta ${r(a)}` : m.kind === PAIR ? `par de ${r(a)}` : m.kind === PAIRS ? `dois pares, ${r(a)} e ${r(b)}` : m.kind === THREE ? `trinca de ${r(a)}` : m.kind === STRAIGHT ? `sequência até ${r(a)}` : m.kind === FLUSH ? `flush, ${r(a)} alto` : m.kind === FULL ? `full house, ${r(a)} e ${r(b)}` : m.kind === FOUR ? `quadra de ${r(a)}` : top(m) ? 'royal flush' : `straight flush até ${r(a)}`;
  },
  flushDraw: 'falta uma carta para o flush', straightDraw: 'falta uma carta para a sequência', best: (n) => `entre as ${n}% melhores mãos`, odds: 'Chance de',
  won: 'É tudo seu', lost: (n) => `${n}º lugar de 6`, about: (n) => `Mãos jogadas: ${n}`, wonBy: (n) => `Seus cookies agora são de: ${n}`, again: 'Jogar de novo', stillIn: 'ainda na mesa',
  styles: {
    rock: 'Só joga cartas boas e raramente aumenta. Quando aumenta, cuidado.', hunter: 'Joga poucas mãos, mas com força. Enfrente com uma mão de verdade.', caller: 'Paga tudo e odeia desistir. Não blefe, aposte alto com mãos boas.', liar: 'Blefa muito. Uma mão média pode valer a pena.', reader: 'Lembra como você joga e se adapta. Faça o mesmo.',
  },
  table: 'Nesta mesa', foes: 'Cinco jeitos de jogar', anyone: 'Cada partida traz cinco animais ao acaso, cada um com seu jeito de jogar. Depois de começar, as regras no menu dizem quem joga como.',
  book: [
    { head: 'O objetivo', text: 'Todos começam com 2.000 cookies e saem quando eles acabam. Quem sobra vence. Os cookies só valem nesta partida. Não dá para comprar nem trocar por dinheiro.' },
    { head: 'Uma mão', text: 'Cada um recebe duas cartas que só ele vê. Três cartas são abertas na mesa, depois mais uma, depois a última. Há apostas antes das primeiras e depois de cada abertura.' },
    { head: 'Na sua vez', text: 'Se ninguém apostou, passe ou aposte. Se alguém apostou, pague o mesmo valor, aumente ou desista. Quem desiste perde o que já colocou.' },
    { head: 'Blinds', text: 'Os dois depois do botão (D) são obrigados a apostar primeiro, o small e o big blind. Eles sobem a cada 8 mãos, e o botão anda depois de cada mão.' },
    { head: 'All-in', text: 'Você aposta tudo. Também vale quando não tem o bastante para pagar. Nesse caso, só pode ganhar de cada um o mesmo que você colocou. Os outros disputam o resto.' },
    { head: 'Qual mão vence', text: 'Valem as cinco melhores das sete cartas. Da mais forte à mais fraca:' },
  ],
  ranks: ['Straight flush', 'Quadra', 'Full house', 'Flush', 'Sequência', 'Trinca', 'Dois pares', 'Par', 'Carta alta'],
};
/** One of each, from the best down, for the rules page. */
export const SAMPLES = ['5s 6s 7s 8s 9s', 'Qh Qd Qs Qc 4d', 'Kh Kd Kc 8s 8d', '3h 7h 9h Jh Ah', '6d 7s 8c 9h 10s', '7h 7s 7d Kc 2s', 'Ah As 9d 9c 5h', '10h 10c Ad 6s 3c', 'As Jd 8h 5c 2d'];
export const TONGUES = { zh: '中文', en: 'English', fr: 'Français', de: 'Deutsch', pt: 'Português' };
export const WORDS = { zh, en, fr, de, pt };
export type Lang = keyof typeof WORDS;
