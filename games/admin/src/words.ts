// Everything the card game says, in the five languages of the website.
import type { HeroId } from '../../../shared/content/cast';
import { TABLE_WORDS } from '../../../shared/content/table-words';
import { HERO_WORDS } from '../../../shared/content/words';
import type { Kind } from './rules';

/** A line of the rules page: a heading, words, and hands of cards such as "10h 10d". The jokers are "GJ" (grey) and "CJ" (in colour). */
export interface Rule { head: string; text: string; cards?: string[] }
const EXAMPLES = { kinds: ['9s', '6h 6c', 'Qh Qs Qc 4d', '10h 10d 10c 7s 7h'], rows: ['5s 6h 7d 8c 9s', '7s 7h 8d 8c 9s 9h', '8h 8s 8c 9h 9d 9c 3s 5d'], four: ['Kh Ks Kd Kc 3h 7s'], bombs: ['5h 5d 5s 5c', 'GJ CJ'] };

const zh = {
  ...TABLE_WORDS.zh,
  title: '斗地主', lead: '一个人抢到管理员权限，另外两个人联手把他拉下来。', name: (h: HeroId) => HERO_WORDS.zh[h][0], hall: '返回列表',
  card: (r: string, s: number) => `${['红桃', '方片', '黑桃', '梅花'][s]} ${r}`, jokers: ['灰色王', '彩色王'],
  start: '发牌', levels: ['轻松', '普通', '难'], level: '电脑水平', rules: '规则', quit: '换一场', anew: '重新开始', tongue: '语言', close: '知道了',
  paused: '暂停', back: '继续',
  you: '你', admin: '管理员', guest: '访客', left: (n: number) => `${n} 张`,
  kitty: '三张底牌', hidden: '当上管理员就归你',
  askBid: '你要当管理员吗？分越高，输赢越大', noBid: '不当', bid: (n: number) => `${n} 分`, best: (who: string, n: number) => `${who}出了 ${n} 分`, open: '谁来当管理员？', again: '都不当，重新发牌', becomes: (who: string, me: boolean) => (me ? '你是管理员，三张底牌归你' : `${who}是管理员，拿走三张底牌`),
  play: '出牌', pass: '不要', hint: '提示', yourTurn: '轮到你', nothing: '没有能压过的牌', wrong: '这几张不能一起出', small: '压不过桌上的牌', waiting: (n: string) => `等${n}`, leads: (n: string) => (n ? `${n}先出` : '你先出，什么牌都可以'), takes: (_me: boolean) => '收下这一轮',
  mate: (n: string) => `桌上是同伴${n}的牌，可以不要`,
  kinds: { single: '单张', pair: '对子', three: '三张', three1: '三带一', three2: '三带一对', run: '顺子', runs: '连对', plane: '飞机', plane1: '飞机带单张', plane2: '飞机带对子', four1: '四带二', four2: '四带两对', bomb: '炸弹', rocket: '火箭' } as Record<Kind, string>,
  worth: (bid: number, times: number) => `${bid} 分${times > 1 ? ` ×${times}` : ''}`, bidding: '叫分',
  won: '你们赢了', lost: '你们输了', wonAlone: '一个打两个，你赢了', lostAlone: '一个打两个，你输了',
  why: (who: string, me: boolean) => `${me ? '你' : who}先出完了`, spring: '对方没出过第二手，再翻倍', again2: '再来一局', hand: '本局', total: '总分',
  tableRules: [
    { head: '目标', text: '3 个人，54 张牌。一个是管理员，另外两个是访客。管理员先出完就赢，两个访客里有一个先出完，两人一起赢。' },
    { head: '谁当管理员', text: '每人先拿 17 张，轮流出 1、2、3 分，或者不当，后面的要比前面的高。分最高的当管理员，拿走三张底牌，先出牌。都不当就重新发牌。' },
    { head: '怎么出', text: '后面的人出同一种牌、一样多张、但是更大，或者不要。另外两家都不要，最后出牌的人重新出。' },
    { head: '大小', text: '彩色王最大，然后是灰色王、2、A、K、Q、J、10，一直到 3。不分花色。', cards: ['CJ', 'GJ', '2s', 'Ah', 'Kd'] },
    { head: '能一起出的牌', text: '单张、对子、三张。三张可以带一张或者一对。', cards: EXAMPLES.kinds },
    { head: '连着的牌', text: '5 张以上的顺子，3 对以上的连对，2 组以上连着的三张叫飞机，每组可以带一张或者一对。2 和王不能连。', cards: EXAMPLES.rows },
    { head: '四带二', text: '四张一样的可以带两张牌或者两对。这样出不算炸弹。', cards: EXAMPLES.four },
    { head: '炸弹和火箭', text: '四张一样的是炸弹，能管所有别的牌，大的管小的。两张王一起是火箭，什么都能管。每出一次，分数翻倍。', cards: EXAMPLES.bombs },
    { head: '记分', text: '管理员赢了，每个访客输给他叫的分，输了就赔给每个访客。访客一次都没出过，或者管理员只出过一次，再翻倍。' },
  ] as Rule[],
};
export type Words = typeof zh;
const en: Words = {
  ...TABLE_WORDS.en,
  title: 'Fight the Landlord', lead: 'One player takes the admin rights. The other two team up to bring them down.', name: (h) => HERO_WORDS.en[h][0], hall: 'All games',
  card: (r, s) => `${r} of ${['hearts', 'diamonds', 'spades', 'clubs'][s]}`, jokers: ['Grey joker', 'Colour joker'],
  start: 'Deal', levels: ['Easy', 'Normal', 'Hard'], level: 'Computer players', rules: 'Rules', quit: 'Other game', anew: 'Restart', tongue: 'Language', close: 'Got it',
  paused: 'Paused', back: 'Back to the table',
  you: 'You', admin: 'Admin', guest: 'Guest', left: (n) => `${n} card${n === 1 ? '' : 's'}`,
  kitty: 'The three extra cards', hidden: 'These go to the admin',
  askBid: 'Do you want to be the admin? The higher the bid, the more is at stake', noBid: 'No', bid: (n) => `Bid ${n}`, best: (who, n) => `${who}: ${n}`, open: 'Who wants to be the admin?', again: 'Nobody wants to. New deal', becomes: (who, me) => (me ? 'You are the admin and get the three cards' : `${who} is the admin and gets the three cards`),
  play: 'Play', pass: 'Pass', hint: 'Hint', yourTurn: 'Your turn', nothing: 'You have nothing higher', wrong: 'Those cards don’t go together', small: 'That doesn’t beat the table', waiting: (n) => `Waiting for ${n}`, leads: (n) => (n ? `${n} leads` : 'You lead with anything'), takes: (me) => (me ? 'win the round' : 'wins the round'),
  mate: (n) => `Those are from ${n}, your partner. You may pass`,
  kinds: { single: 'Single', pair: 'Pair', three: 'Three', three1: 'Three and one', three2: 'Three and a pair', run: 'Run', runs: 'Pairs in a row', plane: 'Plane', plane1: 'Plane with singles', plane2: 'Plane with pairs', four1: 'Four and two', four2: 'Four and two pairs', bomb: 'Bomb', rocket: 'Rocket' },
  worth: (bid, times) => `${bid} pt${bid === 1 ? '' : 's'}${times > 1 ? ` ×${times}` : ''}`, bidding: 'Bidding',
  won: 'Your side wins', lost: 'Your side loses', wonAlone: 'One against two, and you win', lostAlone: 'One against two, and you lose',
  why: (who, me) => (me ? 'You were out of cards first' : `${who} was out of cards first`), spring: 'The losers never got going: doubled again', again2: 'Next hand', hand: 'Hand', total: 'Total',
  tableRules: [
    { head: 'The goal', text: 'Three players, 54 cards. One is the admin, the other two are guests. The admin wins by running out of cards first. If either guest is out first, both guests win.' },
    { head: 'Becoming admin', text: 'Everybody gets 17 cards. In turn, bid 1, 2 or 3 points, higher than the last bid, or say no. The highest bidder is the admin, gets the three extra cards and plays first. If nobody bids, there is a new deal.' },
    { head: 'Taking turns', text: 'Play the same kind and number of cards, but higher, or pass. When the two others pass, the last to play leads again.' },
    { head: 'High and low', text: 'The colour joker is highest, then the grey joker, 2, A, K, Q, J, 10 and down to 3. Suits do not count.', cards: ['CJ', 'GJ', '2s', 'Ah', 'Kd'] },
    { head: 'What goes together', text: 'Singles, pairs and threes. A three may take one card or one pair along.', cards: EXAMPLES.kinds },
    { head: 'Cards in a row', text: 'Runs of five or more, three or more pairs in a row, and two or more threes in a row, called a plane. Each three may take a card or a pair along. Twos and jokers are never part of a row.', cards: EXAMPLES.rows },
    { head: 'Four and two', text: 'Four alike may take two cards or two pairs along. That is not a bomb.', cards: EXAMPLES.four },
    { head: 'Bombs and the rocket', text: 'Four alike are a bomb and beat everything else, and a higher bomb beats a lower one. Both jokers are the rocket and beat anything. Each one doubles the score.', cards: EXAMPLES.bombs },
    { head: 'The score', text: 'If the admin wins, each guest pays the bid. If not, the admin pays each guest. It doubles again if the guests never laid a card, or the admin only once.' },
  ],
};
const fr: Words = {
  ...TABLE_WORDS.fr,
  title: 'Dou Dizhu', lead: 'Un joueur prend les droits d’admin. Les deux autres s’allient pour le faire tomber.', name: (h) => HERO_WORDS.fr[h][0], hall: 'Tous les jeux',
  card: (r, s) => `${r} de ${['cœur', 'carreau', 'pique', 'trèfle'][s]}`, jokers: ['Joker gris', 'Joker en couleur'],
  start: 'Distribuer', levels: ['Facile', 'Normal', 'Difficile'], level: 'Niveau de l’ordinateur', rules: 'Règles', quit: 'Autre partie', anew: 'Recommencer', tongue: 'Langue', close: 'Compris',
  paused: 'Pause', back: 'Reprendre',
  you: 'Vous', admin: 'Admin', guest: 'Invité', left: (n) => `${n} carte${n > 1 ? 's' : ''}`,
  kitty: 'Les trois cartes en plus', hidden: 'Elles vont à l’admin',
  askBid: 'Voulez-vous être l’admin ? Plus l’enchère est haute, plus l’enjeu est grand', noBid: 'Non', bid: (n) => `${n} point${n > 1 ? 's' : ''}`, best: (who, n) => `${who} : ${n}`, open: 'Qui veut être l’admin ?', again: 'Personne n’en veut. Nouvelle donne', becomes: (who, me) => (me ? 'Vous êtes l’admin et recevez les trois cartes' : `Admin : ${who}, qui reçoit les trois cartes`),
  play: 'Jouer', pass: 'Passer', hint: 'Aide', yourTurn: 'À vous', nothing: 'Vous n’avez rien de plus fort', wrong: 'Ces cartes ne vont pas ensemble', small: 'Pas assez fort', waiting: (n) => `Au tour de : ${n}`, leads: (n) => (n ? `${n} commence` : 'Commencez avec ce que vous voulez'), takes: (me) => (me ? 'remportez le tour' : 'remporte le tour'),
  mate: (n) => `Ce sont les cartes de votre allié (${n}). Vous pouvez passer`,
  kinds: { single: 'Carte seule', pair: 'Paire', three: 'Brelan', three1: 'Brelan et une carte', three2: 'Brelan et une paire', run: 'Suite', runs: 'Suite de paires', plane: 'Avion', plane1: 'Avion et cartes', plane2: 'Avion et paires', four1: 'Carré et deux cartes', four2: 'Carré et deux paires', bomb: 'Bombe', rocket: 'Fusée' },
  worth: (bid, times) => `${bid} pt${bid > 1 ? 's' : ''}${times > 1 ? ` ×${times}` : ''}`, bidding: 'Enchères',
  won: 'Votre camp gagne', lost: 'Votre camp perd', wonAlone: 'Seul contre deux, vous gagnez', lostAlone: 'Seul contre deux, vous perdez',
  why: (who, me) => (me ? 'Vous avez fini vos cartes en premier' : `Premier sans cartes : ${who}`), spring: 'Les perdants n’ont pas pu démarrer : encore doublé', again2: 'Manche suivante', hand: 'Manche', total: 'Total',
  tableRules: [
    { head: 'Le but', text: 'Trois joueurs, 54 cartes. L’un est l’admin, les deux autres sont les invités. L’admin gagne s’il finit ses cartes en premier. Si un invité finit avant lui, les deux invités gagnent.' },
    { head: 'Devenir admin', text: 'Chacun reçoit 17 cartes. À tour de rôle, misez 1, 2 ou 3 points, plus que la mise d’avant, ou refusez. La plus haute mise fait l’admin, qui prend les trois cartes en plus et joue en premier. Si personne ne mise, on redistribue.' },
    { head: 'Chacun son tour', text: 'Jouez la même combinaison, avec autant de cartes, mais plus forte, ou passez. Quand les deux autres passent, le dernier à avoir joué recommence.' },
    { head: 'Du plus fort au plus faible', text: 'Le joker en couleur est le plus fort, puis le joker gris, 2, A, K, Q, J, 10 et ainsi de suite jusqu’au 3. Les couleurs ne comptent pas.', cards: ['CJ', 'GJ', '2s', 'Ah', 'Kd'] },
    { head: 'Ce qui va ensemble', text: 'Carte seule, paire et brelan. Un brelan peut emporter une carte ou une paire.', cards: EXAMPLES.kinds },
    { head: 'Cartes qui se suivent', text: 'Suite d’au moins cinq cartes, au moins trois paires qui se suivent, et au moins deux brelans qui se suivent, appelés avion. Chaque brelan peut emporter une carte ou une paire. Les deux et les jokers n’entrent jamais dans une suite.', cards: EXAMPLES.rows },
    { head: 'Carré et deux', text: 'Quatre cartes identiques peuvent emporter deux cartes ou deux paires. Ce n’est alors pas une bombe.', cards: EXAMPLES.four },
    { head: 'Bombes et fusée', text: 'Quatre cartes identiques forment une bombe, qui bat tout le reste. Une bombe plus haute bat une plus basse. Les deux jokers forment la fusée, qui bat tout. Chacune double les points.', cards: EXAMPLES.bombs },
    { head: 'Les points', text: 'Si l’admin gagne, chaque invité lui paie la mise. Sinon, il la paie à chaque invité. Les points doublent encore si les invités n’ont rien posé, ou l’admin une seule fois.' },
  ],
};
const de: Words = {
  ...TABLE_WORDS.de,
  title: 'Dou Dizhu', lead: 'Einer holt sich die Admin-Rechte. Die beiden anderen tun sich zusammen und stürzen ihn.', name: (h) => HERO_WORDS.de[h][0], hall: 'Alle Spiele',
  card: (r, s) => `${['Herz', 'Karo', 'Pik', 'Kreuz'][s]} ${r}`, jokers: ['Grauer Joker', 'Bunter Joker'],
  start: 'Geben', levels: ['Leicht', 'Normal', 'Schwer'], level: 'Stärke des Computers', rules: 'Regeln', quit: 'Anderes Spiel', anew: 'Neustart', tongue: 'Sprache', close: 'Verstanden',
  paused: 'Pause', back: 'Weiter',
  you: 'Du', admin: 'Admin', guest: 'Gast', left: (n) => `${n} Karte${n === 1 ? '' : 'n'}`,
  kitty: 'Die drei Zusatzkarten', hidden: 'Die bekommt der Admin',
  askBid: 'Willst du Admin sein? Je höher das Gebot, desto mehr steht auf dem Spiel', noBid: 'Nein', bid: (n) => `${n} Punkt${n === 1 ? '' : 'e'}`, best: (who, n) => `${who}: ${n}`, open: 'Wer will Admin sein?', again: 'Keiner will. Neu geben', becomes: (who, me) => (me ? 'Du bist Admin und bekommst die drei Karten' : `Admin mit den drei Karten: ${who}`),
  play: 'Legen', pass: 'Passen', hint: 'Tipp', yourTurn: 'Du bist dran', nothing: 'Du hast nichts Höheres', wrong: 'Diese Karten passen nicht zusammen', small: 'Das ist nicht hoch genug', waiting: (n) => `${n} ist dran`, leads: (n) => (n ? `${n} beginnt` : 'Du beginnst, mit was du willst'), takes: (me) => (me ? 'gewinnst die Runde' : 'gewinnt die Runde'),
  mate: (n) => `Das liegt von ${n}, auf deiner Seite. Du kannst passen`,
  kinds: { single: 'Einzelkarte', pair: 'Paar', three: 'Drilling', three1: 'Drilling mit Karte', three2: 'Drilling mit Paar', run: 'Straße', runs: 'Paarstraße', plane: 'Flieger', plane1: 'Flieger mit Karten', plane2: 'Flieger mit Paaren', four1: 'Vierling mit zwei', four2: 'Vierling mit Paaren', bomb: 'Bombe', rocket: 'Rakete' },
  worth: (bid, times) => `${bid} Pkt.${times > 1 ? ` ×${times}` : ''}`, bidding: 'Gebote',
  won: 'Deine Seite gewinnt', lost: 'Deine Seite verliert', wonAlone: 'Allein gegen zwei gewonnen', lostAlone: 'Allein gegen zwei verloren',
  why: (who, me) => (me ? 'Du warst zuerst alle Karten los' : `Zuerst alle Karten los: ${who}`), spring: 'Die Verlierer kamen nie in Gang: noch einmal verdoppelt', again2: 'Nächste Runde', hand: 'Runde', total: 'Gesamt',
  tableRules: [
    { head: 'Das Ziel', text: 'Drei Spieler, 54 Karten. Einer ist Admin, die beiden anderen sind Gäste. Der Admin gewinnt, wenn er zuerst alle Karten los ist. Ist ein Gast vorher fertig, gewinnen beide Gäste.' },
    { head: 'Admin werden', text: 'Jeder bekommt 17 Karten. Reihum bietest du 1, 2 oder 3 Punkte, mehr als das letzte Gebot, oder lehnst ab. Das höchste Gebot macht den Admin. Er bekommt die drei Zusatzkarten und beginnt. Bietet keiner, wird neu gegeben.' },
    { head: 'Reihum', text: 'Lege dieselbe Kombination mit gleich vielen Karten, aber höher, oder passe. Passen beide anderen, beginnt wieder, wer zuletzt gelegt hat.' },
    { head: 'Hoch und niedrig', text: 'Der bunte Joker ist am höchsten, dann der graue Joker, 2, A, K, Q, J, 10 und so weiter bis zur 3. Farben zählen nicht.', cards: ['CJ', 'GJ', '2s', 'Ah', 'Kd'] },
    { head: 'Was zusammenpasst', text: 'Einzelkarten, Paare und Drillinge. Ein Drilling darf eine Karte oder ein Paar mitnehmen.', cards: EXAMPLES.kinds },
    { head: 'Karten in Folge', text: 'Straßen ab fünf Karten, mindestens drei Paare in Folge und mindestens zwei Drillinge in Folge, der Flieger. Jeder Drilling darf eine Karte oder ein Paar mitnehmen. Zweien und Joker gehören nie in eine Folge.', cards: EXAMPLES.rows },
    { head: 'Vierling mit zwei', text: 'Vier gleiche Karten dürfen zwei Karten oder zwei Paare mitnehmen. Das ist dann keine Bombe.', cards: EXAMPLES.four },
    { head: 'Bomben und Rakete', text: 'Vier gleiche Karten sind eine Bombe und schlagen alles andere, eine höhere Bombe schlägt eine niedrigere. Beide Joker sind die Rakete und schlagen alles. Jede verdoppelt die Punkte.', cards: EXAMPLES.bombs },
    { head: 'Die Punkte', text: 'Gewinnt der Admin, zahlt ihm jeder Gast das Gebot. Sonst zahlt er es jedem Gast. Haben die Gäste nie gelegt oder der Admin nur einmal, wird noch einmal verdoppelt.' },
  ],
};
const pt: Words = {
  ...TABLE_WORDS.pt,
  title: 'Dou Dizhu', lead: 'Um jogador pega os direitos de admin. Os outros dois se unem para derrubá-lo.', name: (h) => HERO_WORDS.pt[h][0], hall: 'Todos os jogos',
  card: (r, s) => `${r} de ${['copas', 'ouros', 'espadas', 'paus'][s]}`, jokers: ['Curinga cinza', 'Curinga colorido'],
  start: 'Dar as cartas', levels: ['Fácil', 'Normal', 'Difícil'], level: 'Nível do computador', rules: 'Regras', quit: 'Outra partida', anew: 'Recomeçar', tongue: 'Idioma', close: 'Entendi',
  paused: 'Pausa', back: 'Continuar',
  you: 'Você', admin: 'Admin', guest: 'Convidado', left: (n) => `${n} carta${n === 1 ? '' : 's'}`,
  kitty: 'As três cartas extras', hidden: 'Elas vão para o admin',
  askBid: 'Quer ser o admin? Quanto maior o lance, mais está em jogo', noBid: 'Não', bid: (n) => `${n} ponto${n === 1 ? '' : 's'}`, best: (who, n) => `${who}: ${n}`, open: 'Quem quer ser o admin?', again: 'Ninguém quer. Novas cartas', becomes: (who, me) => (me ? 'Você é o admin e recebe as três cartas' : `Admin: ${who}, que recebe as três cartas`),
  play: 'Jogar', pass: 'Passar', hint: 'Dica', yourTurn: 'Sua vez', nothing: 'Você não tem nada maior', wrong: 'Essas cartas não combinam', small: 'Não supera a mesa', waiting: (n) => `Vez de: ${n}`, leads: (n) => (n ? `${n} começa` : 'Comece com o que quiser'), takes: (me) => (me ? 'ganhou a rodada' : 'ganha a rodada'),
  mate: (n) => `Essas cartas são do seu lado (${n}). Você pode passar`,
  kinds: { single: 'Carta única', pair: 'Par', three: 'Trinca', three1: 'Trinca e uma carta', three2: 'Trinca e um par', run: 'Sequência', runs: 'Sequência de pares', plane: 'Avião', plane1: 'Avião com cartas', plane2: 'Avião com pares', four1: 'Quadra e duas cartas', four2: 'Quadra e dois pares', bomb: 'Bomba', rocket: 'Foguete' },
  worth: (bid, times) => `${bid} pt${bid === 1 ? '' : 's'}${times > 1 ? ` ×${times}` : ''}`, bidding: 'Lances',
  won: 'Seu lado venceu', lost: 'Seu lado perdeu', wonAlone: 'Um contra dois, e você venceu', lostAlone: 'Um contra dois, e você perdeu',
  why: (who, me) => (me ? 'Você ficou sem cartas primeiro' : `Primeiro sem cartas: ${who}`), spring: 'Quem perdeu nem começou: dobra de novo', again2: 'Próxima mão', hand: 'Mão', total: 'Total',
  tableRules: [
    { head: 'O objetivo', text: 'Três jogadores, 54 cartas. Um é o admin, os outros dois são os convidados. O admin vence se ficar sem cartas primeiro. Se um convidado terminar antes, os dois convidados vencem.' },
    { head: 'Virar admin', text: 'Cada um recebe 17 cartas. Na sua vez, ofereça 1, 2 ou 3 pontos, mais que o lance anterior, ou recuse. O maior lance vira o admin, recebe as três cartas extras e joga primeiro. Se ninguém quiser, as cartas são dadas de novo.' },
    { head: 'Um de cada vez', text: 'Jogue a mesma combinação, com o mesmo número de cartas, mas maior, ou passe. Quando os outros dois passam, quem jogou por último começa de novo.' },
    { head: 'Do maior ao menor', text: 'O curinga colorido é o maior, depois o curinga cinza, 2, A, K, Q, J, 10 e assim até o 3. Os naipes não contam.', cards: ['CJ', 'GJ', '2s', 'Ah', 'Kd'] },
    { head: 'O que combina', text: 'Carta única, par e trinca. Uma trinca pode levar uma carta ou um par.', cards: EXAMPLES.kinds },
    { head: 'Cartas em sequência', text: 'Sequências de cinco cartas ou mais, três ou mais pares seguidos, e duas ou mais trincas seguidas, o avião. Cada trinca pode levar uma carta ou um par. Dois e curingas nunca entram numa sequência.', cards: EXAMPLES.rows },
    { head: 'Quadra e duas', text: 'Quatro cartas iguais podem levar duas cartas ou dois pares. Assim não é uma bomba.', cards: EXAMPLES.four },
    { head: 'Bombas e foguete', text: 'Quatro cartas iguais são uma bomba e vencem todo o resto, e uma bomba maior vence uma menor. Os dois curingas são o foguete e vencem tudo. Cada um dobra os pontos.', cards: EXAMPLES.bombs },
    { head: 'Os pontos', text: 'Se o admin vence, cada convidado paga o lance. Se não, ele paga a cada convidado. Dobra de novo se os convidados nunca jogaram, ou o admin só uma vez.' },
  ],
};
/** What each language calls itself. */
export const TONGUES = { zh: '中文', en: 'English', fr: 'Français', de: 'Deutsch', pt: 'Português' };
export const WORDS = { zh, en, fr, de, pt };
export type Lang = keyof typeof WORDS;
