// Everything the card game says, in the five languages of the website.
import type { HeroId } from '../../../shared/content/cast';
import { TABLE_WORDS } from '../../../shared/content/table-words';
import { HERO_WORDS } from '../../../shared/content/words';
import type { Kind } from './rules';

/** A line of the rules page: a heading, words, and hands of cards such as "10h 10d". */
export interface Rule { head: string; text: string; cards?: string[] }

const zh = {
  ...TABLE_WORDS.zh,
  title: '最大化', lead: '2 最大。用更大的牌压过别人，最先出完就赢。', name: (h: HeroId) => HERO_WORDS.zh[h][0], hall: '返回列表',
  card: (r: string, s: number) => `${['红桃', '方片', '黑桃', '梅花'][s]} ${r}`,
  start: '发牌', levels: ['轻松', '普通', '难'], level: '电脑水平', rules: '规则', quit: '回到首页', mute: '静音', unmute: '开声音', close: '知道了',
  lengths: (n: number) => [`打到 ${n} 分`, '只打一局'], length: '打多久', resume: '接着打', single: '一局定输赢', match: (round: number, goal: number, wide: boolean) => wide ? `第 ${round} 局，有人满 ${goal} 分就结束，分少的赢` : `第 ${round} 局，满 ${goal} 分结束`,
  pad: '{lstick} 选牌，{yes} 拿起或放下，{l1} {r1} 选牌型，{west} 提示，{north} 出牌，{no} 不要，{menu} 规则、声音和首页',
  you: '你', left: (n: number) => `${n} 张`, points: (n: number) => `${n} 分`,
  play: '出牌', pass: '不要', hint: '提示', yourLead: '轮到你', yourTurn: '轮到你', nothing: '没有能压过的牌', wrong: '这几张不能一起出', small: '压不过桌上的牌', count: (n: number) => `要出 ${n} 张`,
  opens: '第一手要带上方片 3', pressed: '下家只剩一张，单张要出最大的', waiting: (n: string) => `等${n}出牌`, leads: (n: string, opens: boolean) => (n ? `${n}先出` : opens ? '你先出，要带上方片 3' : '你先出，什么牌都可以'), takes: (_me: boolean) => '收下这一轮',
  kinds: { single: '单张', pair: '对子', three: '三张', straight: '顺子', flush: '同花', house: '葫芦', four: '四条', royal: '同花顺' } as Record<Kind, string>, sets: ['顺子', '同花', '葫芦', '四条', '同花顺'],
  won: '你最先出完', lost: (n: string) => `${n}最先出完`, wonMatch: '你赢了这场', lostMatch: (n: string[]) => `${n.join('、')}赢了这场`,
  why: (goal: number) => `剩一张记 1 分，有人满 ${goal} 分就结束，分最少的赢`, whyOne: '剩的牌越少越好', whyMatch: (goal: number, n: number) => `有人满 ${goal} 分了，一共打了 ${n} 局`, dear: (n: number, k: number) => `${n} 张，每张算 ${k} 分`,
  out: '出完了', again: '再来一场', next: '下一局', hand: '本局', total: '总分',
  tableRules: [
    { head: '目标', text: '4 个人，52 张牌，每人 13 张。最先把手里的牌出完就赢这一局。' },
    { head: '大小', text: '2 最大，然后是 A、K、Q、J、10，一直到 3。点数一样时比花色：黑桃最大，然后是红桃、梅花、方片。', cards: ['2s', '2h', '2c', '2d'] },
    { head: '怎么出', text: '第一局拿方片 3 的人先出，而且要带上它，以后上一局的赢家先出。后面的人要出同样张数、更大的牌，或者不要。不要以后，这一轮还能再出。其他三个人都不要，最后出牌的人重新出。' },
    { head: '单张、对子、三张', text: '对子和三张要点数一样。只能用对子管对子，三张管三张。', cards: ['9s', '6h 6c', '8d 8h 8s'] },
    { head: '五张一起出', text: '从小到大：顺子、同花、葫芦、四条带一张、同花顺。大的牌型能管小的牌型。', cards: ['5c 6d 7h 8s 9d', '3h 6h 9h Jh Kh', '7c 7h 7s 4d 4c', '9d 9c 9h 9s 3c', '6s 7s 8s 9s 10s'] },
    { head: '同一种牌型', text: '顺子和同花比最大的那张，葫芦比三张的点数，四条比四张的点数。2 不能放进顺子，最大的顺子是 10 J Q K A。', cards: ['10d Jc Qh Kc As'] },
    { head: '下家只剩一张', text: '这时你出单张，必须出手里最大的，不能故意放下家走。' },
    { head: '记分', text: '有人出完，这一局就结束。每剩一张记 1 分，剩 10 张以上每张 2 分，13 张一张没出每张 3 分。有人满 30 分整场结束，分最少的人赢。' },
  ] as Rule[],
};
export type Words = typeof zh;
const en: Words = {
  ...TABLE_WORDS.en,
  title: 'Maximize', lead: 'Twos are highest. Beat the cards on the table and be the first to run out.', name: (h) => HERO_WORDS.en[h][0], hall: 'All games',
  card: (r, s) => `${r} of ${['hearts', 'diamonds', 'spades', 'clubs'][s]}`,
  start: 'Deal', levels: ['Easy', 'Normal', 'Hard'], level: 'Computer players', rules: 'Rules', quit: 'Front page', mute: 'Mute', unmute: 'Sound on', close: 'Got it',
  lengths: (n) => [`Play to ${n}`, 'One hand'], length: 'Length of the game', resume: 'Continue', single: 'One hand decides', match: (round, goal, wide) => wide ? `Hand ${round}. The game ends at ${goal} points, and the fewest win` : `Hand ${round}, ends at ${goal}`,
  pad: '{lstick} chooses a card, {yes} picks it up or puts it back, {l1} {r1} choose a kind of five, {west} hint, {north} play, {no} pass, {menu} rules, sound and front page',
  you: 'You', left: (n) => `${n} card${n === 1 ? '' : 's'}`, points: (n) => `${n} pt${n === 1 ? '' : 's'}`,
  play: 'Play', pass: 'Pass', hint: 'Hint', yourLead: 'Your turn', yourTurn: 'Your turn', nothing: 'You have nothing higher', wrong: 'Those cards don’t go together', small: 'That doesn’t beat the table', count: (n) => n === 1 ? 'Play a single card' : `Play ${n} cards`,
  opens: 'Your play must include the three of diamonds', pressed: 'The next player has one card, so a single must be your highest', waiting: (n) => `Waiting for ${n}`, leads: (n, opens) => (n ? `${n} leads` : opens ? 'You lead, with the three of diamonds' : 'You lead with anything'), takes: (me) => (me ? 'win the round' : 'wins the round'),
  kinds: { single: 'Single', pair: 'Pair', three: 'Three of a kind', straight: 'Straight', flush: 'Flush', house: 'Full house', four: 'Four of a kind', royal: 'Straight flush' }, sets: ['Straight', 'Flush', 'Full house', 'Four', 'Str. flush'],
  won: 'You are out first', lost: (n) => `${n} is out first`, wonMatch: 'You win the game', lostMatch: (n) => `${n.join(' and ')} win${n.length > 1 ? '' : 's'} the game`,
  why: (goal) => `Every card left is 1 point. The game ends at ${goal}, and the fewest win`, whyOne: 'The fewer cards left, the better', whyMatch: (goal, n) => `Somebody reached ${goal} points after ${n} hand${n === 1 ? '' : 's'}`, dear: (n, k) => `${n} cards at ${k} each`,
  out: 'Out of cards', again: 'New game', next: 'Next hand', hand: 'Hand', total: 'Total',
  tableRules: [
    { head: 'The goal', text: 'Four players, 52 cards, 13 each. The first to run out of cards wins the hand.' },
    { head: 'High and low', text: 'The two is highest, then A, K, Q, J, 10 and down to 3. Between equal cards the suit decides: spades are highest, then hearts, clubs and diamonds.', cards: ['2s', '2h', '2c', '2d'] },
    { head: 'Taking turns', text: 'In the first hand the three of diamonds leads and must be played. Later the last winner leads. Then play the same number of cards, but higher, or pass. After a pass you may still play later in the round. When the other three pass, the last to play leads again.' },
    { head: 'One, two or three cards', text: 'Pairs and threes have the same rank. Only a pair beats a pair, and only a three beats a three.', cards: ['9s', '6h 6c', '8d 8h 8s'] },
    { head: 'Five cards', text: 'From low to high: straight, flush, full house, four of a kind with one more card, straight flush. A higher kind beats every lower one.', cards: ['5c 6d 7h 8s 9d', '3h 6h 9h Jh Kh', '7c 7h 7s 4d 4c', '9d 9c 9h 9s 3c', '6s 7s 8s 9s 10s'] },
    { head: 'Two of one kind', text: 'Straights and flushes compare their highest card, full houses their three, and fours their four. A two never goes in a straight, so 10 J Q K A is the highest.', cards: ['10d Jc Qh Kc As'] },
    { head: 'One card left', text: 'When the next player has only one card, a single from you must be your highest.' },
    { head: 'The score', text: 'A hand ends when somebody is out. Every card left is 1 point, with ten or more 2 points each, and with all thirteen 3 points each. When somebody reaches 30 points the game ends, and the fewest points win.' },
  ],
};
const fr: Words = {
  ...TABLE_WORDS.fr,
  title: 'Maximize', lead: 'Le deux est le plus fort. Battez les cartes de la table et videz votre main en premier.', name: (h) => HERO_WORDS.fr[h][0], hall: 'Tous les jeux',
  card: (r, s) => `${r} de ${['cœur', 'carreau', 'pique', 'trèfle'][s]}`,
  start: 'Distribuer', levels: ['Facile', 'Normal', 'Difficile'], level: 'Niveau de l’ordinateur', rules: 'Règles', quit: 'Accueil', mute: 'Couper le son', unmute: 'Activer le son', close: 'Compris',
  lengths: (n) => [`Jusqu’à ${n} points`, 'Une manche'], length: 'Durée de la partie', resume: 'Reprendre', single: 'Une seule manche', match: (round, goal, wide) => wide ? `Manche ${round}. Fin à ${goal} points, le plus petit total gagne` : `Manche ${round}, fin à ${goal}`,
  pad: '{lstick} pour choisir une carte, {yes} pour la prendre ou la reposer, {l1} {r1} type de main, {west} aide, {north} jouer, {no} passer, {menu} règles, son et accueil',
  you: 'Vous', left: (n) => `${n} carte${n === 1 ? '' : 's'}`, points: (n) => `${n} pt${n > 1 ? 's' : ''}`,
  play: 'Jouer', pass: 'Passer', hint: 'Aide', yourLead: 'À vous', yourTurn: 'À vous', nothing: 'Vous n’avez rien de plus fort', wrong: 'Ces cartes ne vont pas ensemble', small: 'Pas assez fort', count: (n) => n === 1 ? 'Jouez une seule carte' : `Jouez ${n} cartes`,
  opens: 'Il faut jouer le trois de carreau', pressed: 'Le suivant n’a qu’une carte : seule votre plus forte carte peut être jouée seule', waiting: (n) => `Au tour de : ${n}`, leads: (n, opens) => (n ? `${n} commence` : opens ? 'Vous commencez, avec le trois de carreau' : 'Vous commencez, jouez ce que vous voulez'), takes: (me) => (me ? 'remportez le tour' : 'remporte le tour'),
  kinds: { single: 'Carte seule', pair: 'Paire', three: 'Brelan', straight: 'Suite', flush: 'Couleur', house: 'Full', four: 'Carré', royal: 'Quinte flush' }, sets: ['Suite', 'Couleur', 'Full', 'Carré', 'Q. flush'],
  won: 'Vous finissez en premier', lost: (n) => `${n} finit en premier`, wonMatch: 'Vous gagnez la partie', lostMatch: (n) => `${n.join(' et ')} gagne${n.length > 1 ? 'nt' : ''} la partie`,
  why: (goal) => `Chaque carte restante vaut 1 point. Fin à ${goal}, le plus petit total gagne`, whyOne: 'Moins il reste de cartes, mieux c’est', whyMatch: (goal, n) => `${goal} points atteints après ${n} manche${n === 1 ? '' : 's'}`, dear: (n, k) => `${n} cartes à ${k} points`,
  out: 'Plus de cartes', again: 'Nouvelle partie', next: 'Manche suivante', hand: 'Manche', total: 'Total',
  tableRules: [
    { head: 'Le but', text: 'Quatre joueurs, 52 cartes, 13 chacun. Le premier qui n’a plus de cartes gagne la manche.' },
    { head: 'Du plus fort au plus faible', text: 'Le deux est le plus fort, puis A, K, Q, J, 10 et ainsi de suite jusqu’au 3. À valeur égale, la couleur décide : pique, puis cœur, trèfle et carreau.', cards: ['2s', '2h', '2c', '2d'] },
    { head: 'Chacun son tour', text: 'À la première manche, le trois de carreau commence et doit être joué. Ensuite, le dernier gagnant commence. Jouez le même nombre de cartes, en plus fort, ou passez. Après avoir passé, vous pouvez encore jouer dans le tour. Quand les trois autres passent, le dernier à avoir joué recommence.' },
    { head: 'Une, deux ou trois cartes', text: 'Les cartes d’une paire ou d’un brelan ont la même valeur. Seule une paire bat une paire, et seul un brelan bat un brelan.', cards: ['9s', '6h 6c', '8d 8h 8s'] },
    { head: 'Cinq cartes', text: 'Du plus faible au plus fort : suite, couleur, full, carré avec une carte de plus, quinte flush. Un type plus fort bat tous les plus faibles.', cards: ['5c 6d 7h 8s 9d', '3h 6h 9h Jh Kh', '7c 7h 7s 4d 4c', '9d 9c 9h 9s 3c', '6s 7s 8s 9s 10s'] },
    { head: 'Deux mains du même type', text: 'Suites et couleurs comparent leur plus forte carte, les fulls leur brelan et les carrés leur valeur. Un deux n’entre jamais dans une suite : 10 J Q K A est la plus forte.', cards: ['10d Jc Qh Kc As'] },
    { head: 'Plus qu’une carte', text: 'Quand le joueur suivant n’a plus qu’une carte, une carte seule doit être votre plus forte.' },
    { head: 'Les points', text: 'La manche s’arrête dès que quelqu’un n’a plus de cartes. Chaque carte restante vaut 1 point, 2 points à partir de dix cartes, 3 points avec les treize. Dès que quelqu’un atteint 30 points, la partie est finie et le plus petit total gagne.' },
  ],
};
const de: Words = {
  ...TABLE_WORDS.de,
  title: 'Maximize', lead: 'Die Zwei ist am höchsten. Überbiete die Karten auf dem Tisch und werde als Erster fertig.', name: (h) => HERO_WORDS.de[h][0], hall: 'Alle Spiele',
  card: (r, s) => `${['Herz', 'Karo', 'Pik', 'Kreuz'][s]} ${r}`,
  start: 'Geben', levels: ['Leicht', 'Normal', 'Schwer'], level: 'Stärke des Computers', rules: 'Regeln', quit: 'Startseite', mute: 'Ton aus', unmute: 'Ton an', close: 'Verstanden',
  lengths: (n) => [`Bis ${n} Punkte`, 'Eine Runde'], length: 'Länge des Spiels', resume: 'Weiterspielen', single: 'Eine Runde entscheidet', match: (round, goal, wide) => wide ? `Runde ${round}. Bei ${goal} Punkten ist Schluss, die wenigsten gewinnen` : `Runde ${round}, Ende bei ${goal}`,
  pad: '{lstick} wählt eine Karte, {yes} nimmt sie auf oder legt sie zurück, {l1} {r1} Fünfer wählen, {west} Tipp, {north} legen, {no} passen, {menu} Regeln, Ton und Startseite',
  you: 'Du', left: (n) => `${n} Karte${n === 1 ? '' : 'n'}`, points: (n) => `${n} Pkt.`,
  play: 'Legen', pass: 'Passen', hint: 'Tipp', yourLead: 'Du bist dran', yourTurn: 'Du bist dran', nothing: 'Du hast nichts Höheres', wrong: 'Diese Karten passen nicht zusammen', small: 'Das ist nicht hoch genug', count: (n) => n === 1 ? 'Lege eine einzelne Karte' : `Lege ${n} Karten`,
  opens: 'Die Karo-Drei muss dabei sein', pressed: 'Der Nächste hat nur eine Karte: Einzeln geht nur deine höchste', waiting: (n) => `${n} ist dran`, leads: (n, opens) => (n ? `${n} beginnt` : opens ? 'Du beginnst mit der Karo-Drei' : 'Du beginnst und legst, was du willst'), takes: (me) => (me ? 'gewinnst den Stich' : 'gewinnt den Stich'),
  kinds: { single: 'Einzelkarte', pair: 'Paar', three: 'Drilling', straight: 'Straße', flush: 'Flush', house: 'Full House', four: 'Vierling', royal: 'Straight Flush' }, sets: ['Straße', 'Flush', 'Full House', 'Vierling', 'Str. Flush'],
  won: 'Du bist als Erster fertig', lost: (n) => `${n} ist zuerst fertig`, wonMatch: 'Du gewinnst das Spiel', lostMatch: (n) => `${n.join(' und ')} gewinn${n.length > 1 ? 'en' : 't'} das Spiel`,
  why: (goal) => `Jede übrige Karte zählt 1 Punkt. Bei ${goal} ist Schluss, die wenigsten gewinnen`, whyOne: 'Je weniger Karten übrig, desto besser', whyMatch: (goal, n) => `${goal} Punkte erreicht nach ${n} Runde${n === 1 ? '' : 'n'}`, dear: (n, k) => `${n} Karten zu je ${k}`,
  out: 'Keine Karten mehr', again: 'Neues Spiel', next: 'Nächste Runde', hand: 'Runde', total: 'Gesamt',
  tableRules: [
    { head: 'Das Ziel', text: 'Vier Spieler, 52 Karten, 13 für jeden. Wer zuerst keine Karten mehr hat, gewinnt die Runde.' },
    { head: 'Hoch und niedrig', text: 'Die Zwei ist am höchsten, dann A, K, Q, J, 10 und so weiter bis zur 3. Bei gleichem Wert entscheidet die Farbe: Pik ist am höchsten, dann Herz, Kreuz und Karo.', cards: ['2s', '2h', '2c', '2d'] },
    { head: 'Reihum', text: 'In der ersten Runde beginnt die Karo-Drei und muss gelegt werden. Danach beginnt der letzte Gewinner. Lege gleich viele Karten, aber höher, oder passe. Wer gepasst hat, darf später im selben Stich wieder legen. Passen die anderen drei, beginnt, wer zuletzt gelegt hat.' },
    { head: 'Eine, zwei oder drei Karten', text: 'Paare und Drillinge haben denselben Wert. Nur ein Paar schlägt ein Paar, nur ein Drilling einen Drilling.', cards: ['9s', '6h 6c', '8d 8h 8s'] },
    { head: 'Fünf Karten', text: 'Von niedrig nach hoch: Straße, Flush, Full House, Vierling mit einer weiteren Karte, Straight Flush. Eine höhere Art schlägt jede niedrigere.', cards: ['5c 6d 7h 8s 9d', '3h 6h 9h Jh Kh', '7c 7h 7s 4d 4c', '9d 9c 9h 9s 3c', '6s 7s 8s 9s 10s'] },
    { head: 'Zweimal dieselbe Art', text: 'Bei Straßen und Flushs zählt die höchste Karte, beim Full House der Drilling, beim Vierling die Vier. Eine Zwei gehört nie in eine Straße, die höchste ist 10 J Q K A.', cards: ['10d Jc Qh Kc As'] },
    { head: 'Nur noch eine Karte', text: 'Hat der nächste Spieler nur noch eine Karte, muss deine Einzelkarte deine höchste sein.' },
    { head: 'Die Punkte', text: 'Eine Runde endet, sobald jemand fertig ist. Jede übrige Karte zählt 1 Punkt, ab zehn Karten je 2 Punkte, bei allen dreizehn je 3. Erreicht jemand 30 Punkte, ist das Spiel aus, und die wenigsten Punkte gewinnen.' },
  ],
};
const pt: Words = {
  ...TABLE_WORDS.pt,
  title: 'Maximize', lead: 'O dois é a maior carta. Vença as cartas da mesa e seja o primeiro a ficar sem nenhuma.', name: (h) => HERO_WORDS.pt[h][0], hall: 'Todos os jogos',
  card: (r, s) => `${r} de ${['copas', 'ouros', 'espadas', 'paus'][s]}`,
  start: 'Dar as cartas', levels: ['Fácil', 'Normal', 'Difícil'], level: 'Nível do computador', rules: 'Regras', quit: 'Início', mute: 'Desligar o som', unmute: 'Ligar o som', close: 'Entendi',
  lengths: (n) => [`Até ${n} pontos`, 'Uma mão'], length: 'Duração do jogo', resume: 'Continuar', single: 'Uma mão decide', match: (round, goal, wide) => wide ? `Mão ${round}. Acaba com ${goal} pontos, e quem tem menos vence` : `Mão ${round}, acaba com ${goal}`,
  pad: '{lstick} escolhe uma carta, {yes} pega ou devolve, {l1} {r1} tipo de cinco cartas, {west} dica, {north} jogar, {no} passar, {menu} regras, som e página inicial',
  you: 'Você', left: (n) => `${n} carta${n === 1 ? '' : 's'}`, points: (n) => `${n} pt${n === 1 ? '' : 's'}`,
  play: 'Jogar', pass: 'Passar', hint: 'Dica', yourLead: 'Sua vez', yourTurn: 'Sua vez', nothing: 'Você não tem nada maior', wrong: 'Essas cartas não combinam', small: 'Não vence as cartas da mesa', count: (n) => n === 1 ? 'Jogue uma carta só' : `Jogue ${n} cartas`,
  opens: 'A jogada precisa ter o três de ouros', pressed: 'O próximo tem só uma carta: sozinha, só a sua maior', waiting: (n) => `Vez de: ${n}`, leads: (n, opens) => (n ? `${n} começa` : opens ? 'Você começa, com o três de ouros' : 'Você começa, jogue o que quiser'), takes: () => 'venceu a rodada',
  kinds: { single: 'Carta única', pair: 'Par', three: 'Trinca', straight: 'Sequência', flush: 'Flush', house: 'Full house', four: 'Quadra', royal: 'Straight flush' }, sets: ['Sequência', 'Flush', 'Full house', 'Quadra', 'Str. flush'],
  won: 'Você saiu primeiro', lost: (n) => `${n} saiu primeiro`, wonMatch: 'Você venceu o jogo', lostMatch: (n) => `${n.join(' e ')} venc${n.length > 1 ? 'eram' : 'eu'} o jogo`,
  why: (goal) => `Cada carta que sobra vale 1 ponto. Acaba com ${goal}, e quem tem menos vence`, whyOne: 'Quanto menos cartas sobrarem, melhor', whyMatch: (goal, n) => `Alguém chegou a ${goal} pontos após ${n} ${n === 1 ? 'mão' : 'mãos'}`, dear: (n, k) => `${n} cartas a ${k} cada`,
  out: 'Sem cartas', again: 'Novo jogo', next: 'Próxima mão', hand: 'Esta mão', total: 'Total',
  tableRules: [
    { head: 'O objetivo', text: 'Quatro jogadores, 52 cartas, 13 para cada um. Quem fica sem cartas primeiro vence a mão.' },
    { head: 'Da maior para a menor', text: 'O dois é a maior, depois A, K, Q, J, 10 e assim até o 3. Com o mesmo valor, o naipe decide: espadas é o maior, depois copas, paus e ouros.', cards: ['2s', '2h', '2c', '2d'] },
    { head: 'A vez de cada um', text: 'Na primeira mão começa o três de ouros, e ele precisa ser jogado. Depois, começa quem venceu a mão anterior. Jogue o mesmo número de cartas, só que maiores, ou passe. Quem passou ainda pode jogar na mesma rodada. Quando os outros três passam, quem jogou por último começa de novo.' },
    { head: 'Uma, duas ou três cartas', text: 'Par e trinca têm cartas do mesmo valor. Só um par vence um par, e só uma trinca vence uma trinca.', cards: ['9s', '6h 6c', '8d 8h 8s'] },
    { head: 'Cinco cartas', text: 'Do menor para o maior: sequência, flush, full house, quadra com mais uma carta, straight flush. Um tipo maior vence todos os menores.', cards: ['5c 6d 7h 8s 9d', '3h 6h 9h Jh Kh', '7c 7h 7s 4d 4c', '9d 9c 9h 9s 3c', '6s 7s 8s 9s 10s'] },
    { head: 'Dois do mesmo tipo', text: 'Sequência e flush comparam a maior carta, full house a trinca, e quadra o valor das quatro. O dois nunca entra em sequência, então 10 J Q K A é a maior.', cards: ['10d Jc Qh Kc As'] },
    { head: 'Só mais uma carta', text: 'Quando o próximo jogador tem só uma carta, sua carta única precisa ser a maior da sua mão.' },
    { head: 'Os pontos', text: 'A mão acaba quando alguém fica sem cartas. Cada carta que sobra vale 1 ponto, com dez ou mais vale 2, e com todas as treze vale 3. Quando alguém chega a 30 pontos o jogo acaba, e quem tem menos pontos vence.' },
  ],
};
/** What each language calls itself. */
export const TONGUES = { zh: '中文', en: 'English', fr: 'Français', de: 'Deutsch', pt: 'Português' };
export const WORDS = { zh, en, fr, de, pt };
export type Lang = keyof typeof WORDS;
