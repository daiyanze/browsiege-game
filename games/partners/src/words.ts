// Everything the card game says, in the five languages of the website.
import type { HeroId } from '../../../shared/content/cast';
import { TABLE_WORDS } from '../../../shared/content/table-words';
import { HERO_WORDS } from '../../../shared/content/words';
import type { Kind, Rule as RuleSet } from './rules';

/** A line of the rules page: a heading, words, and hands of cards such as "10h 10d". */
export interface Rule { head: string; text: string; cards?: string[] }

const zh = {
  ...TABLE_WORDS.zh,
  title: '谁是队友', lead: '两张红色的 10 决定谁和谁一队。先别说，慢慢猜。', name: (h: HeroId) => HERO_WORDS.zh[h][0], hall: '返回列表',
  card: (r: string, s: number) => `${['红桃', '方片', '黑桃', '梅花'][s]} ${r}`,
  start: '发牌', levels: ['轻松', '普通', '难'], level: '电脑水平', rules: '规则', quit: '回到首页', mute: '静音', unmute: '开声音', close: '知道了',
  pad: '{lstick} 选牌，{yes} 拿起或放下，{west} 提示，{north} 出牌，{no} 不要，{menu} 规则、声音和首页',
  you: '你', friend: '队友', foe: '对手', unsure: '还不知道', red: '有红十', plain: '没有红十', left: (n: number) => `${n} 张`, place: (n: number) => `第 ${n} 个出完`,
  play: '出牌', pass: '不要', hint: '提示', yourLead: '轮到你', yourTurn: '轮到你', nothing: '没有能压过的牌', wrong: '这几张不能一起出', small: '压不过桌上的牌', waiting: (n: string) => `等${n}出牌`, leads: (n: string) => (n ? `${n}先出` : '你先出，什么牌都可以'), takes: (_me: boolean) => '收下这一轮',
  asks: {
    show: '你有红十，要亮出来吗？分数翻倍，大家都知道谁和谁一队。', showTwo: '两张红十都在你手里，要亮吗？分数翻倍，你一个打三个。', call: '你有炸弹，要揪红十吗？拿红十的人必须亮出来，分数翻倍。',
    raise: '对方翻倍了，要顶回去吗？分数再翻倍。', yield: '有人揪红十，两张都在你手里。要投降吗？只按没翻倍算输。',
    fork: (r: string) => `有人出了单张 ${r}，你有一对，要叉吗？只有第四张 ${r} 能管住你。`, hook: (r: string) => `有人用一对 ${r} 叉牌，最后一张在你手里，要勾吗？勾了没人能管。`,
  },
  does: { show: '亮红十', call: '揪红十', raise: '顶', yield: '投降', fork: '叉！', hook: '勾！' }, doesNot: '不了',
  kinds: { single: '单张', pair: '对子', run: '龙', runs: '双龙', bomb: '炮', four: '轰', reds: '双红十' } as Record<Kind, string>, topBomb: '44A 炮', blackTens: '双黑十',
  times: (n: number) => `×${n}`, won: '你们赢了', lost: '你们输了', wonAlone: '一个打三个，你赢了', lostAlone: '一个打三个，你输了',
  drawn: '平局', spring: '春天！第一个出完，再翻倍。',
  places: (at: number[]) => `红十排第 ${at.join('、')} 名`, also: (times: number) => `，翻倍后 ×${times}`,
  ruleset: '规则', ruleNames: { classic: '原味', bounty: '悬赏', even: '公平' } as Record<RuleSet, string>,
  ruleAbout: { classic: '家乡的玩法，不公平但原汁原味：红十更容易赢', bounty: '输赢和原味一样，打败红十得分更多', even: '看两张红十的名次，两边机会一样' } as Record<RuleSet, string>,
  why: (n: number, times: number) => `抓住 ${n} 人${times > 1 ? `，翻倍后 ×${times}` : ''}`, gave: '拿两张红十的人投降了', again: '再来一局', hand: '本局', total: '总分', best: '出完了',
  /** What each set of rules says about winning, for the page of rules. */
  ruleRules: {
    classic: [
      { head: '两人一队的输赢', text: '最后一名不是红十，红十一队赢。红十两人排第 3 和第 4，另一队赢。红十有一人排最后、另一人排第 1 或第 2，是平局。' },
      { head: '一个打三个的输赢', text: '拿着两张红十的人，只有最后一个出完才输。他第一个出完，一次抓三个人，叫春天，分数再翻倍。' },
      { head: '记分', text: '对手每有一个人没出完就分出了输赢，算抓住一个，得 1 分，输的两人各扣同样的分。一个打三个时，只有被抓的人各扣 1 分；那一个人输了，付给三个人每人 1 分。亮或揪、顶和春天都乘在一起，最高 ×8。' },
    ],
    bounty: [
      { head: '两人一队的输赢', text: '最后一名不是红十，红十一队赢。红十两人排第 3 和第 4，另一队赢。红十有一人排最后、另一人排第 1 或第 2，是平局。' },
      { head: '一个打三个的输赢', text: '拿着两张红十的人，只有最后一个出完才输。他第一个出完，一次抓三个人，叫春天，分数再翻倍。' },
      { head: '记分', text: '红十一队赢，每抓住一个得 1 分，输的两人各扣同样的分。另一队赢，抓住一个红十得 2 分，两人各得 4 分。一个打三个时，只有被抓的人各扣 1 分；那一个人输了，付给三个人每人 4 分。亮或揪、顶和春天都乘在一起，最高 ×8。' },
    ],
    even: [
      { head: '两人一队的输赢', text: '把两张红十的名次加起来：小于 5，红十一队赢；等于 5，平局；大于 5，另一队赢。' },
      { head: '一个打三个的输赢', text: '拿着两张红十的人第 1 个出完就赢，第 2 个是平局，第 3 或第 4 个就输。他第一个出完，一次抓三个人，叫春天，分数再翻倍。' },
      { head: '记分', text: '名次加起来是 3 或 7，赢的每人 2 分；是 4 或 6，赢的每人 1 分。一个打三个时，那一个人第 1 个出完，从三个人各得 1 分；第 3 个出完，付给每人 1 分；第 4 个，付给每人 2 分。亮或揪、顶和春天都乘在一起，最高 ×8。' },
    ],
  } as Record<RuleSet, Rule[]>,
  tableRules: [
    { head: '目标', text: '4 个人，52 张牌，没有大小王，每人 13 张。先出完的排在前面，四个人出完牌的顺序决定输赢。' },
    { head: '谁和谁一队', text: '拿到红桃 10 和方片 10 的两个人是一队，另外两人是一队。两张都在一个人手里，就是一个打三个。红十出现在桌上之前，没人知道。', cards: ['10h 10d'] },
    { head: '怎么出', text: '第一局拿红桃 3 的人先出，以后上一局第一个出完的人先出。后面的人出同一种牌、但是更大，或者不要。大家都不要，最后出牌的人重新出。' },
    { head: '能一起出的牌', text: '单张、对子、龙（3 张以上连着的牌）、双龙（3 对以上连着的牌）。2 不能放进龙里。龙要和桌上的一样长。', cards: ['9s', '6h 6c', '8s 9d 10c Jh', '4s 4h 5c 5d 6s 6h'] },
    { head: '大小', text: '2 最大，然后是 A、K、Q、J、10，一直到 3。单张、对子、炮和轰都一样。' },
    { head: '炮', text: '三张一样的，能管单张、对子和龙。44A 是最大的炮。', cards: ['7s 7h 7d', '4s 4h Ac'] },
    { head: '轰', text: '四张一样的，能管双龙和所有的炮。2222 是最大的轰。', cards: ['9s 9h 9d 9c'] },
    { head: '双红十和双黑十', text: '双红十能管任何牌，只有双黑十能管它。管住之后谁都不能再管，由出双黑十的人接着出牌。双黑十平时就是一对普通的 10，比它大的对子或者炮都能管。', cards: ['10h 10d', '10s 10c'] },
    { head: '叉和勾', text: '有人出单张时，手里有一对同样的牌，可以马上插进来出，叫叉。拿着第四张的人可以再用它管住，叫勾，勾是最大的。' },
    { head: '亮、揪、顶', text: '开局时，有红十的人可以亮出来，有炸弹的人可以揪，两种都会公开队伍，分数翻倍。另一队可以顶，再翻倍。' },
    { head: '字节币', text: '打完一局得 60，赢的每 1 分再得 80。轻松减半，难多一半。输了不扣。' },
  ] as Rule[],
};
export type Words = typeof zh;
const en: Words = {
  ...TABLE_WORDS.en,
  title: 'Hidden Partners', lead: 'Two red tens decide who is on whose side. Nobody tells. Work it out.', name: (h) => HERO_WORDS.en[h][0], hall: 'All games',
  card: (r, s) => `${r} of ${['hearts', 'diamonds', 'spades', 'clubs'][s]}`,
  start: 'Deal', levels: ['Easy', 'Normal', 'Hard'], level: 'Computer players', rules: 'Rules', quit: 'Front page', mute: 'Mute', unmute: 'Sound on', close: 'Got it',
  pad: '{lstick} chooses a card, {yes} picks it up or puts it back, {west} hint, {north} play, {no} pass, {menu} rules, sound and front page',
  you: 'You', friend: 'Partner', foe: 'Opponent', unsure: 'Unknown', red: 'Red ten', plain: 'No red ten', left: (n) => `${n} card${n === 1 ? '' : 's'}`, place: (n) => `Out ${['first', 'second', 'third', 'fourth'][n - 1]}`,
  play: 'Play', pass: 'Pass', hint: 'Hint', yourLead: 'Your turn', yourTurn: 'Your turn', nothing: 'You have nothing higher', wrong: 'Those cards don’t go together', small: 'That doesn’t beat the table', waiting: (n) => `Waiting for ${n}`, leads: (n) => (n ? `${n} leads` : 'You lead with anything'), takes: (me) => (me ? 'win the round' : 'wins the round'),
  asks: {
    show: 'You hold a red ten. Show it? The score doubles and everyone sees the teams.', showTwo: 'You hold both red tens. Show them? The score doubles and you face all three.', call: 'You hold a bomb. Call out the red tens? Their holders must show them, and the score doubles.',
    raise: 'The other side doubled. Double again?', yield: 'Someone called and you hold both red tens. Give up? You lose only the undoubled score.',
    fork: (r) => `Someone played a single ${r} and you have a pair. Cut in? Only the fourth ${r} can stop you.`, hook: (r) => `Someone cut in with a pair of ${r}s and you hold the last one. Cut back? Nothing beats it.`,
  },
  does: { show: 'Show', call: 'Call', raise: 'Double', yield: 'Give up', fork: 'Cut in!', hook: 'Cut back!' }, doesNot: 'No',
  kinds: { single: 'Single', pair: 'Pair', run: 'Run', runs: 'Double run', bomb: 'Bomb', four: 'Big bomb', reds: 'Red tens' }, topBomb: '4-4-A bomb', blackTens: 'Black tens',
  times: (n) => `×${n}`, won: 'Your side wins', lost: 'Your side loses', wonAlone: 'One against three, and you win', lostAlone: 'One against three, and you lose',
  drawn: 'A draw', spring: 'A clean sweep, doubled again. ',
  places: (at) => `Red tens came ${at.map((n) => ['first', 'second', 'third', 'fourth'][n - 1]).join(' and ')}`, also: (times) => `, doubled to ×${times}`,
  ruleset: 'Rules', ruleNames: { classic: 'Classic', bounty: 'Bounty', even: 'Even' },
  ruleAbout: { classic: 'As played back home: not fair, but the real thing. Red tens win more', bounty: 'Classic, but beating the red tens pays more', even: 'The places of both red tens decide, with equal chances' },
  why: (n, times) => `${n} caught with cards${times > 1 ? `, doubled to ×${times}` : ''}`, gave: 'The holder of both red tens gave up', again: 'Next hand', hand: 'Hand', total: 'Total', best: 'Out of cards',
  /** What each set of rules says about winning, for the page of rules. */
  ruleRules: {
    classic: [
      { head: 'Two against two', text: 'If neither red ten comes last, the red tens win. If they come third and fourth, the other side wins. If one comes last and the other first or second, it is a draw.' },
      { head: 'One against three', text: 'Whoever holds both red tens loses only by coming last. Going out first catches all three: a clean sweep, and the points double again.' },
      { head: 'The score', text: 'Every opponent still holding cards when it is decided is caught, for 1 point each, and both losers pay that much. One against three, only those who are caught pay 1 each, and the one who loses pays 1 to each of the three. Showing or calling, doubling and the clean sweep multiply, up to ×8.' },
    ],
    bounty: [
      { head: 'Two against two', text: 'If neither red ten comes last, the red tens win. If they come third and fourth, the other side wins. If one comes last and the other first or second, it is a draw.' },
      { head: 'One against three', text: 'Whoever holds both red tens loses only by coming last. Going out first catches all three: a clean sweep, and the points double again.' },
      { head: 'The score', text: 'The red tens get 1 point for each opponent caught, and both losers pay that much. The other side gets 2 points for each red ten caught, 4 for each of them. One against three, only those who are caught pay 1 each, and the one who loses pays 4 to each of the three. Showing or calling, doubling and the clean sweep multiply, up to ×8.' },
    ],
    even: [
      { head: 'Two against two', text: 'Add up the places of both red tens. Less than 5 and they win, exactly 5 is a draw, more than 5 and the other side wins.' },
      { head: 'One against three', text: 'Whoever holds both red tens wins by going out first. Second is a draw, third or fourth loses. Going out first catches all three: a clean sweep, and the points double again.' },
      { head: 'The score', text: 'When the places add up to 3 or 7, each winner gets 2 points, for 4 or 6 it is 1. One against three, the one who is first gets 1 from each of the three, third pays 1 to each, and fourth pays 2 to each. Showing or calling, doubling and the clean sweep multiply, up to ×8.' },
    ],
  },
  tableRules: [
    { head: 'The goal', text: 'Four players, 52 cards, no jokers, 13 cards each. Get rid of your cards early: the order in which the four go out decides who wins.' },
    { head: 'The sides', text: 'Whoever gets the ten of hearts and the ten of diamonds are partners, and the other two are partners. Both in one hand means one against three. Until a red ten is on the table, nobody knows.', cards: ['10h 10d'] },
    { head: 'Taking turns', text: 'In the first hand the three of hearts leads, later whoever was out first. Then play the same kind of cards but higher, or pass. When all pass, the last to play leads again.' },
    { head: 'What goes together', text: 'Singles, pairs, runs of three cards or more, and double runs of three pairs or more. A two never goes in a run. A run must be as long as the one on the table.', cards: ['9s', '6h 6c', '8s 9d 10c Jh', '4s 4h 5c 5d 6s 6h'] },
    { head: 'High and low', text: 'The two is highest, then A, K, Q, J, 10 and down to 3, for singles, pairs and bombs alike.' },
    { head: 'Bombs', text: 'Three of a kind beat singles, pairs and runs. 4-4-A is the highest of these bombs.', cards: ['7s 7h 7d', '4s 4h Ac'] },
    { head: 'Big bombs', text: 'Four of a kind beat double runs and every bomb of three. 2-2-2-2 is the highest.', cards: ['9s 9h 9d 9c'] },
    { head: 'Red tens and black tens', text: 'The two red tens together beat everything, and only the two black tens beat them. Nothing beats the black tens then, and whoever played them leads. Otherwise the black tens are a plain pair, beaten by any higher pair or a bomb.', cards: ['10h 10d', '10s 10c'] },
    { head: 'Cutting in', text: 'When someone plays a single and you hold a pair of the same, you may cut in out of turn. The holder of the fourth card may cut back, and nothing beats that.' },
    { head: 'Doubling', text: 'Before play, a holder of a red ten may show it, and a player with a bomb may call them out. Either way the sides are known and the score doubles. The other side may double once more.' },
    { head: 'Bytes', text: 'A finished hand earns 60, and every point won 80 more. Easy pays half, hard half as much again. Losing costs nothing.' },
  ],
};
const fr: Words = {
  ...TABLE_WORDS.fr,
  title: 'Hidden Partners', lead: 'Deux dix rouges décident des équipes. Personne ne dit rien. À vous de deviner.', name: (h) => HERO_WORDS.fr[h][0], hall: 'Tous les jeux',
  card: (r, s) => `${r} de ${['cœur', 'carreau', 'pique', 'trèfle'][s]}`,
  start: 'Distribuer', levels: ['Facile', 'Normal', 'Difficile'], level: 'Niveau de l’ordinateur', rules: 'Règles', quit: 'Accueil', mute: 'Couper le son', unmute: 'Activer le son', close: 'Compris',
  pad: '{lstick} pour choisir une carte, {yes} pour la prendre ou la reposer, {west} aide, {north} jouer, {no} passer, {menu} règles, son et accueil',
  you: 'Vous', friend: 'Allié', foe: 'Adversaire', unsure: 'Inconnu', red: 'Dix rouge', plain: 'Sans dix rouge', left: (n) => `${n} carte${n === 1 ? '' : 's'}`, place: (n) => (n === 1 ? 'Sorti en 1er' : `Sorti en ${n}e`),
  play: 'Jouer', pass: 'Passer', hint: 'Aide', yourLead: 'À vous', yourTurn: 'À vous', nothing: 'Vous n’avez rien de plus fort', wrong: 'Ces cartes ne vont pas ensemble', small: 'Pas assez fort', waiting: (n) => `Au tour de : ${n}`, leads: (n) => (n ? `${n} commence` : 'Vous commencez, jouez ce que vous voulez'), takes: (me) => (me ? 'remportez le tour' : 'remporte le tour'),
  asks: {
    show: 'Vous avez un dix rouge. Le montrer ? Les points doublent et tout le monde voit les équipes.', showTwo: 'Vous avez les deux dix rouges. Les montrer ? Les points doublent et vous jouez seul contre trois.', call: 'Vous avez une bombe. Réclamer les dix rouges ? Il faudra les montrer, et les points doublent.',
    raise: 'L’autre camp a doublé. Doubler encore ?', yield: 'On réclame les dix rouges et vous avez les deux. Abandonner ? Vous ne perdez que les points non doublés.',
    fork: (r) => `Quelqu’un a joué un ${r} seul et vous en avez deux. Couper ? Seul le quatrième ${r} peut vous arrêter.`, hook: (r) => `Quelqu’un a coupé avec deux ${r} et vous avez le dernier. Surcouper ? Rien ne le bat.`,
  },
  does: { show: 'Montrer', call: 'Réclamer', raise: 'Doubler', yield: 'Abandonner', fork: 'Couper !', hook: 'Surcouper !' }, doesNot: 'Non',
  kinds: { single: 'Carte seule', pair: 'Paire', run: 'Suite', runs: 'Double suite', bomb: 'Bombe', four: 'Grosse bombe', reds: 'Dix rouges' }, topBomb: 'Bombe 4-4-A', blackTens: 'Dix noirs',
  times: (n) => `×${n}`, won: 'Votre camp gagne', lost: 'Votre camp perd', wonAlone: 'Seul contre trois, vous gagnez', lostAlone: 'Seul contre trois, vous perdez',
  drawn: 'Égalité', spring: 'Grand chelem, encore doublé. ',
  places: (at) => `Places des dix rouges : ${at.join(' et ')}`, also: (times) => `, points ×${times}`,
  ruleset: 'Règles', ruleNames: { classic: 'Classique', bounty: 'Prime', even: 'Équilibré' },
  ruleAbout: { classic: 'Comme au pays : pas équitable, mais authentique. Les dix rouges gagnent plus souvent', bounty: 'Comme en classique, mais battre les dix rouges rapporte plus', even: 'Les places des deux dix rouges décident, à chances égales' },
  why: (n, times) => `Joueurs pris avec des cartes : ${n}${times > 1 ? `, points ×${times}` : ''}`, gave: 'Le joueur aux deux dix rouges a abandonné', again: 'Manche suivante', hand: 'Manche', total: 'Total', best: 'Plus de cartes',
  /** What each set of rules says about winning, for the page of rules. */
  ruleRules: {
    classic: [
      { head: 'Deux contre deux', text: 'Si aucun dix rouge ne finit dernier, les dix rouges gagnent. S’ils finissent troisième et quatrième, l’autre camp gagne. Si l’un finit dernier et l’autre premier ou deuxième, c’est une égalité.' },
      { head: 'Un contre trois', text: 'Qui a les deux dix rouges ne perd qu’en finissant dernier. Sortir en premier prend les trois autres : c’est un grand chelem, et les points doublent encore.' },
      { head: 'Les points', text: 'Chaque adversaire qui a encore des cartes quand tout est décidé est pris et rapporte 1 point, et les deux perdants paient autant. À un contre trois, seuls les joueurs pris paient 1 point chacun, et le joueur seul, s’il perd, paie 1 point à chacun des trois. Montrer ou réclamer, doubler et le grand chelem se multiplient, jusqu’à ×8.' },
    ],
    bounty: [
      { head: 'Deux contre deux', text: 'Si aucun dix rouge ne finit dernier, les dix rouges gagnent. S’ils finissent troisième et quatrième, l’autre camp gagne. Si l’un finit dernier et l’autre premier ou deuxième, c’est une égalité.' },
      { head: 'Un contre trois', text: 'Qui a les deux dix rouges ne perd qu’en finissant dernier. Sortir en premier prend les trois autres : c’est un grand chelem, et les points doublent encore.' },
      { head: 'Les points', text: 'Les dix rouges gagnent 1 point par adversaire pris, et les deux perdants paient autant. L’autre camp gagne 2 points par dix rouge pris, soit 4 pour chacun. À un contre trois, seuls les joueurs pris paient 1 point chacun, et le joueur seul, s’il perd, paie 4 points à chacun des trois. Montrer ou réclamer, doubler et le grand chelem se multiplient, jusqu’à ×8.' },
    ],
    even: [
      { head: 'Deux contre deux', text: 'Additionnez les places des deux dix rouges. Moins de 5, ils gagnent. Exactement 5, c’est une égalité. Plus de 5, l’autre camp gagne.' },
      { head: 'Un contre trois', text: 'Qui a les deux dix rouges gagne en sortant premier. Deuxième, c’est une égalité. Troisième ou quatrième, c’est perdu. Sortir en premier prend les trois autres : c’est un grand chelem, et les points doublent encore.' },
      { head: 'Les points', text: 'Si la somme des places est 3 ou 7, chaque gagnant reçoit 2 points, si elle est 4 ou 6, il en reçoit 1. À un contre trois, le joueur seul reçoit 1 point de chacun s’il sort premier. Troisième, il paie 1 point à chacun, et quatrième, 2 points. Montrer ou réclamer, doubler et le grand chelem se multiplient, jusqu’à ×8.' },
    ],
  },
  tableRules: [
    { head: 'Le but', text: 'Quatre joueurs, 52 cartes sans joker, 13 cartes chacun. Débarrassez-vous vite de vos cartes : l’ordre de sortie des quatre joueurs décide de la victoire.' },
    { head: 'Les camps', text: 'Ceux qui reçoivent le dix de cœur et le dix de carreau sont alliés, les deux autres aussi. Les deux dans la même main : un contre trois. Tant qu’aucun dix rouge n’est sur la table, personne ne le sait.', cards: ['10h 10d'] },
    { head: 'Chacun son tour', text: 'À la première manche, le trois de cœur commence, ensuite c’est le premier sorti de la manche d’avant. Jouez la même combinaison en plus fort, ou passez. Quand tous passent, le dernier à avoir joué recommence.' },
    { head: 'Ce qui va ensemble', text: 'Carte seule, paire, suite d’au moins trois cartes, double suite d’au moins trois paires. Un deux n’entre jamais dans une suite. Une suite doit être aussi longue que celle de la table.', cards: ['9s', '6h 6c', '8s 9d 10c Jh', '4s 4h 5c 5d 6s 6h'] },
    { head: 'Du plus fort au plus faible', text: 'Le deux est le plus fort, puis A, K, Q, J, 10 et ainsi de suite jusqu’au 3, pour les cartes seules, les paires et les bombes.' },
    { head: 'Bombes', text: 'Trois cartes identiques battent cartes seules, paires et suites. 4-4-A est la plus forte de ces bombes.', cards: ['7s 7h 7d', '4s 4h Ac'] },
    { head: 'Grosses bombes', text: 'Quatre cartes identiques battent les doubles suites et toutes les bombes de trois. 2-2-2-2 est la plus forte.', cards: ['9s 9h 9d 9c'] },
    { head: 'Dix rouges et dix noirs', text: 'Les deux dix rouges ensemble battent tout, et seuls les deux dix noirs les battent. Plus rien ne peut alors les battre, et leur joueur recommence. Sinon, les dix noirs sont une simple paire, battue par une paire plus forte ou une bombe.', cards: ['10h 10d', '10s 10c'] },
    { head: 'Couper', text: 'Quand quelqu’un joue une carte seule et que vous avez la paire de même valeur, vous pouvez couper sans attendre votre tour. Celui qui a la quatrième carte peut surcouper, et rien ne bat cela.' },
    { head: 'Doubler', text: 'Avant de jouer, qui a un dix rouge peut le montrer, et qui a une bombe peut réclamer les dix rouges. Dans les deux cas, les camps sont connus et les points doublent. L’autre camp peut doubler encore une fois.' },
    { head: 'Octets', text: 'Une manche terminée rapporte 60, et chaque point gagné 80 de plus. Moitié moins en facile, moitié plus en difficile. Perdre ne coûte rien.' },
  ],
};
const de: Words = {
  ...TABLE_WORDS.de,
  title: 'Hidden Partners', lead: 'Zwei rote Zehnen entscheiden, wer zusammenspielt. Keiner verrät es. Find es heraus.', name: (h) => HERO_WORDS.de[h][0], hall: 'Alle Spiele',
  card: (r, s) => `${['Herz', 'Karo', 'Pik', 'Kreuz'][s]} ${r}`,
  start: 'Geben', levels: ['Leicht', 'Normal', 'Schwer'], level: 'Stärke des Computers', rules: 'Regeln', quit: 'Startseite', mute: 'Ton aus', unmute: 'Ton an', close: 'Verstanden',
  pad: '{lstick} wählt eine Karte, {yes} nimmt sie auf oder legt sie zurück, {west} Tipp, {north} legen, {no} passen, {menu} Regeln, Ton und Startseite',
  you: 'Du', friend: 'Partner', foe: 'Gegner', unsure: 'Unbekannt', red: 'Rote Zehn', plain: 'Keine rote Zehn', left: (n) => `${n} Karte${n === 1 ? '' : 'n'}`, place: (n) => `Als ${n}. fertig`,
  play: 'Legen', pass: 'Passen', hint: 'Tipp', yourLead: 'Du bist dran', yourTurn: 'Du bist dran', nothing: 'Du hast nichts Höheres', wrong: 'Diese Karten passen nicht zusammen', small: 'Das ist nicht hoch genug', waiting: (n) => `${n} ist dran`, leads: (n) => (n ? `${n} beginnt` : 'Du beginnst und legst, was du willst'), takes: (me) => (me ? 'gewinnst die Runde' : 'gewinnt die Runde'),
  asks: {
    show: 'Du hast eine rote Zehn. Zeigen? Die Punkte verdoppeln sich und alle sehen die Teams.', showTwo: 'Du hast beide roten Zehnen. Zeigen? Die Punkte verdoppeln sich und du spielst allein gegen drei.', call: 'Du hast eine Bombe. Die roten Zehnen aufrufen? Sie müssen gezeigt werden, und die Punkte verdoppeln sich.',
    raise: 'Die andere Seite hat verdoppelt. Noch einmal verdoppeln?', yield: 'Die roten Zehnen wurden aufgerufen und du hast beide. Aufgeben? Du verlierst nur die einfachen Punkte.',
    fork: (r) => `Jemand hat eine einzelne ${r} gelegt und du hast ein Paar davon. Dazwischengehen? Nur die vierte ${r} kann dich stoppen.`, hook: (r) => `Jemand ging mit zwei ${r} dazwischen und du hast die letzte. Kontern? Nichts schlägt das.`,
  },
  does: { show: 'Zeigen', call: 'Aufrufen', raise: 'Verdoppeln', yield: 'Aufgeben', fork: 'Dazwischen!', hook: 'Kontern!' }, doesNot: 'Nein',
  kinds: { single: 'Einzelkarte', pair: 'Paar', run: 'Straße', runs: 'Doppelstraße', bomb: 'Bombe', four: 'Große Bombe', reds: 'Rote Zehnen' }, topBomb: '4-4-A-Bombe', blackTens: 'Schwarze Zehnen',
  times: (n) => `×${n}`, won: 'Deine Seite gewinnt', lost: 'Deine Seite verliert', wonAlone: 'Allein gegen drei gewonnen', lostAlone: 'Allein gegen drei verloren',
  drawn: 'Unentschieden', spring: 'Durchmarsch, noch einmal verdoppelt. ',
  places: (at) => `Plätze der roten Zehnen: ${at.join(' und ')}`, also: (times) => `, Punkte ×${times}`,
  ruleset: 'Regeln', ruleNames: { classic: 'Klassisch', bounty: 'Prämie', even: 'Gerecht' },
  ruleAbout: { classic: 'Wie in der Heimat: nicht gerecht, aber echt. Rote Zehnen gewinnen öfter', bounty: 'Wie klassisch, aber wer die roten Zehnen schlägt, bekommt mehr', even: 'Die Plätze beider roten Zehnen entscheiden, mit gleichen Chancen' },
  why: (n, times) => `Mit Karten erwischt: ${n}${times > 1 ? `, Punkte ×${times}` : ''}`, gave: 'Wer beide roten Zehnen hatte, hat aufgegeben', again: 'Nächste Runde', hand: 'Runde', total: 'Gesamt', best: 'Keine Karten mehr',
  /** What each set of rules says about winning, for the page of rules. */
  ruleRules: {
    classic: [
      { head: 'Zwei gegen zwei', text: 'Wird keine rote Zehn Letzter, gewinnen die roten Zehnen. Werden sie Dritter und Vierter, gewinnt die andere Seite. Wird eine Letzter und die andere Erster oder Zweiter, ist es unentschieden.' },
      { head: 'Einer gegen drei', text: 'Wer beide roten Zehnen hat, verliert nur als Letzter. Wer damit als Erster fertig ist, erwischt alle drei: ein Durchmarsch, und die Punkte verdoppeln sich noch einmal.' },
      { head: 'Die Punkte', text: 'Jeder Gegner, der bei der Entscheidung noch Karten hat, ist erwischt und bringt 1 Punkt, und beide Verlierer zahlen so viel. Bei einem gegen drei zahlen nur die Erwischten je 1 Punkt, und verliert der Einzelne, zahlt er jedem der drei 1 Punkt. Zeigen oder Aufrufen, Verdoppeln und der Durchmarsch werden multipliziert, bis ×8.' },
    ],
    bounty: [
      { head: 'Zwei gegen zwei', text: 'Wird keine rote Zehn Letzter, gewinnen die roten Zehnen. Werden sie Dritter und Vierter, gewinnt die andere Seite. Wird eine Letzter und die andere Erster oder Zweiter, ist es unentschieden.' },
      { head: 'Einer gegen drei', text: 'Wer beide roten Zehnen hat, verliert nur als Letzter. Wer damit als Erster fertig ist, erwischt alle drei: ein Durchmarsch, und die Punkte verdoppeln sich noch einmal.' },
      { head: 'Die Punkte', text: 'Die roten Zehnen bekommen 1 Punkt je erwischtem Gegner, und beide Verlierer zahlen so viel. Die andere Seite bekommt 2 Punkte je erwischter roter Zehn, also 4 für jeden. Bei einem gegen drei zahlen nur die Erwischten je 1 Punkt, und verliert der Einzelne, zahlt er jedem der drei 4 Punkte. Zeigen oder Aufrufen, Verdoppeln und der Durchmarsch werden multipliziert, bis ×8.' },
    ],
    even: [
      { head: 'Zwei gegen zwei', text: 'Zähle die Plätze beider roten Zehnen zusammen. Unter 5 gewinnen sie, genau 5 ist unentschieden, über 5 gewinnt die andere Seite.' },
      { head: 'Einer gegen drei', text: 'Wer beide roten Zehnen hat, gewinnt als Erster. Zweiter ist unentschieden, Dritter oder Vierter verliert. Wer damit als Erster fertig ist, erwischt alle drei: ein Durchmarsch, und die Punkte verdoppeln sich noch einmal.' },
      { head: 'Die Punkte', text: 'Ergeben die Plätze 3 oder 7, bekommt jeder Gewinner 2 Punkte, bei 4 oder 6 ist es 1. Bei einem gegen drei bekommt der Einzelne als Erster 1 Punkt von jedem. Als Dritter zahlt er jedem 1 Punkt, als Vierter 2. Zeigen oder Aufrufen, Verdoppeln und der Durchmarsch werden multipliziert, bis ×8.' },
    ],
  },
  tableRules: [
    { head: 'Das Ziel', text: 'Vier Spieler, 52 Karten ohne Joker, 13 Karten für jeden. Werde deine Karten früh los: Die Reihenfolge, in der die vier fertig werden, entscheidet.' },
    { head: 'Die Seiten', text: 'Wer die Herz-Zehn und wer die Karo-Zehn bekommt, spielt zusammen, die anderen beiden auch. Beide auf einer Hand heißt einer gegen drei. Bis eine rote Zehn auf dem Tisch liegt, weiß es niemand.', cards: ['10h 10d'] },
    { head: 'Reihum', text: 'In der ersten Runde beginnt die Herz-Drei, danach, wer zuletzt als Erster fertig war. Lege die gleiche Art von Karten, aber höher, oder passe. Passen alle, beginnt, wer zuletzt gelegt hat.' },
    { head: 'Was zusammenpasst', text: 'Einzelkarten, Paare, Straßen ab drei Karten und Doppelstraßen ab drei Paaren. Eine Zwei gehört nie in eine Straße. Eine Straße muss so lang sein wie die auf dem Tisch.', cards: ['9s', '6h 6c', '8s 9d 10c Jh', '4s 4h 5c 5d 6s 6h'] },
    { head: 'Hoch und niedrig', text: 'Die Zwei ist am höchsten, dann A, K, Q, J, 10 und so weiter bis zur 3. Das gilt für Einzelkarten, Paare und Bomben.' },
    { head: 'Bomben', text: 'Drei gleiche Karten schlagen Einzelkarten, Paare und Straßen. 4-4-A ist die höchste dieser Bomben.', cards: ['7s 7h 7d', '4s 4h Ac'] },
    { head: 'Große Bomben', text: 'Vier gleiche Karten schlagen Doppelstraßen und jede Bombe aus drei Karten. 2-2-2-2 ist die höchste.', cards: ['9s 9h 9d 9c'] },
    { head: 'Rote und schwarze Zehnen', text: 'Beide roten Zehnen zusammen schlagen alles, und nur die beiden schwarzen Zehnen schlagen sie. Dann schlägt sie nichts mehr, und wer sie gelegt hat, beginnt neu. Sonst sind die schwarzen Zehnen ein normales Paar, das ein höheres Paar oder eine Bombe schlägt.', cards: ['10h 10d', '10s 10c'] },
    { head: 'Dazwischengehen', text: 'Legt jemand eine Einzelkarte und du hast ein Paar vom gleichen Wert, darfst du sofort dazwischengehen. Wer die vierte Karte hat, darf kontern, und das schlägt nichts.' },
    { head: 'Verdoppeln', text: 'Vor dem Spiel darf man eine rote Zehn zeigen oder mit einer Bombe die roten Zehnen aufrufen. In beiden Fällen sind die Seiten bekannt und die Punkte verdoppeln sich. Die andere Seite darf noch einmal verdoppeln.' },
    { head: 'Bytes', text: 'Eine beendete Runde bringt 60, jeder gewonnene Punkt 80 dazu. Leicht gibt die Hälfte, schwer anderthalbmal so viel. Verlieren kostet nichts.' },
  ],
};
const pt: Words = {
  ...TABLE_WORDS.pt,
  title: 'Hidden Partners', lead: 'Dois dez vermelhos decidem quem joga com quem. Ninguém conta. Descubra.', name: (h) => HERO_WORDS.pt[h][0], hall: 'Todos os jogos',
  card: (r, s) => `${r} de ${['copas', 'ouros', 'espadas', 'paus'][s]}`,
  start: 'Dar as cartas', levels: ['Fácil', 'Normal', 'Difícil'], level: 'Nível do computador', rules: 'Regras', quit: 'Início', mute: 'Desligar o som', unmute: 'Ligar o som', close: 'Entendi',
  pad: '{lstick} escolhe uma carta, {yes} pega ou devolve, {west} dica, {north} jogar, {no} passar, {menu} regras, som e página inicial',
  you: 'Você', friend: 'Parceiro', foe: 'Rival', unsure: 'Mistério', red: 'Dez vermelho', plain: 'Sem dez vermelho', left: (n) => `${n} carta${n === 1 ? '' : 's'}`, place: (n) => `Saiu em ${n}º`,
  play: 'Jogar', pass: 'Passar', hint: 'Dica', yourLead: 'Sua vez', yourTurn: 'Sua vez', nothing: 'Você não tem nada maior', wrong: 'Essas cartas não combinam', small: 'Não vence as cartas da mesa', waiting: (n) => `Vez de: ${n}`, leads: (n) => (n ? `${n} começa` : 'Você começa, jogue o que quiser'), takes: () => 'venceu a rodada',
  asks: {
    show: 'Você tem um dez vermelho. Mostrar? Os pontos dobram e todos veem as equipes.', showTwo: 'Você tem os dois dez vermelhos. Mostrar? Os pontos dobram e você joga contra os três.', call: 'Você tem uma bomba. Chamar os dez vermelhos? Quem tem precisa mostrar, e os pontos dobram.',
    raise: 'O outro lado dobrou. Dobrar de novo?', yield: 'Chamaram os dez vermelhos e você tem os dois. Desistir? Você perde só os pontos sem dobrar.',
    fork: (r) => `Alguém jogou um ${r} sozinho e você tem um par. Cortar? Só o quarto ${r} pode parar você.`, hook: (r) => `Alguém cortou com um par de ${r} e você tem o último. Rebater? Nada vence isso.`,
  },
  does: { show: 'Mostrar', call: 'Chamar', raise: 'Dobrar', yield: 'Desistir', fork: 'Cortar!', hook: 'Rebater!' }, doesNot: 'Não',
  kinds: { single: 'Carta única', pair: 'Par', run: 'Sequência', runs: 'Sequência dupla', bomb: 'Bomba', four: 'Bomba grande', reds: 'Dez vermelhos' }, topBomb: 'Bomba 4-4-A', blackTens: 'Dez pretos',
  times: (n) => `×${n}`, won: 'Seu lado venceu', lost: 'Seu lado perdeu', wonAlone: 'Você venceu contra três', lostAlone: 'Você perdeu contra três',
  drawn: 'Empate', spring: 'Varrida, dobra de novo. ',
  places: (at) => `Lugares dos dez vermelhos: ${at.map((n) => `${n}º`).join(' e ')}`, also: (times) => `, pontos ×${times}`,
  ruleset: 'Regras', ruleNames: { classic: 'Clássico', bounty: 'Prêmio', even: 'Justo' },
  ruleAbout: { classic: 'Como se joga lá em casa: não é justo, mas é autêntico. Os dez vermelhos vencem mais', bounty: 'Como no clássico, mas vencer os dez vermelhos rende mais', even: 'Os lugares dos dois dez vermelhos decidem, com chances iguais' },
  why: (n, times) => `Pegos com cartas: ${n}${times > 1 ? `, pontos ×${times}` : ''}`, gave: 'Quem tinha os dois dez vermelhos desistiu', again: 'Próxima mão', hand: 'Esta mão', total: 'Total', best: 'Sem cartas',
  /** What each set of rules says about winning, for the page of rules. */
  ruleRules: {
    classic: [
      { head: 'Dois contra dois', text: 'Se nenhum dez vermelho ficar em último, os dez vermelhos vencem. Se ficarem em terceiro e quarto, o outro lado vence. Se um ficar em último e o outro em primeiro ou segundo, é empate.' },
      { head: 'Um contra três', text: 'Quem tem os dois dez vermelhos só perde se ficar em último. Sair em primeiro pega os três: é uma varrida, e os pontos dobram de novo.' },
      { head: 'Os pontos', text: 'Cada rival que ainda tem cartas quando tudo se decide é pego e vale 1 ponto, e os dois perdedores pagam esse valor. No um contra três, só quem foi pego paga 1 ponto, e quem joga sozinho, se perder, paga 1 ponto a cada um dos três. Mostrar ou chamar, dobrar e a varrida se multiplicam, até ×8.' },
    ],
    bounty: [
      { head: 'Dois contra dois', text: 'Se nenhum dez vermelho ficar em último, os dez vermelhos vencem. Se ficarem em terceiro e quarto, o outro lado vence. Se um ficar em último e o outro em primeiro ou segundo, é empate.' },
      { head: 'Um contra três', text: 'Quem tem os dois dez vermelhos só perde se ficar em último. Sair em primeiro pega os três: é uma varrida, e os pontos dobram de novo.' },
      { head: 'Os pontos', text: 'Os dez vermelhos ganham 1 ponto por rival pego, e os dois perdedores pagam esse valor. O outro lado ganha 2 pontos por dez vermelho pego, ou seja, 4 para cada um. No um contra três, só quem foi pego paga 1 ponto, e quem joga sozinho, se perder, paga 4 pontos a cada um dos três. Mostrar ou chamar, dobrar e a varrida se multiplicam, até ×8.' },
    ],
    even: [
      { head: 'Dois contra dois', text: 'Some os lugares dos dois dez vermelhos. Menos de 5, eles vencem. Exatamente 5 é empate. Mais de 5, o outro lado vence.' },
      { head: 'Um contra três', text: 'Quem tem os dois dez vermelhos vence se sair em primeiro. Em segundo é empate, em terceiro ou quarto perde. Sair em primeiro pega os três: é uma varrida, e os pontos dobram de novo.' },
      { head: 'Os pontos', text: 'Se os lugares somam 3 ou 7, cada vencedor ganha 2 pontos, se somam 4 ou 6, ganha 1. No um contra três, quem joga sozinho recebe 1 ponto de cada um se sair em primeiro. Em terceiro paga 1 ponto a cada um, e em quarto paga 2. Mostrar ou chamar, dobrar e a varrida se multiplicam, até ×8.' },
    ],
  },
  tableRules: [
    { head: 'O objetivo', text: 'Quatro jogadores, 52 cartas sem curinga, 13 para cada um. Livre-se logo das suas cartas: a ordem em que os quatro saem decide quem vence.' },
    { head: 'Os lados', text: 'Quem recebe o dez de copas e quem recebe o dez de ouros são parceiros, e os outros dois também. Os dois na mesma mão: um contra três. Até um dez vermelho aparecer na mesa, ninguém sabe.', cards: ['10h 10d'] },
    { head: 'A vez de cada um', text: 'Na primeira mão começa quem tem o três de copas, depois, quem saiu primeiro na mão anterior. Jogue o mesmo tipo de cartas, só que maior, ou passe. Quando todos passam, quem jogou por último começa de novo.' },
    { head: 'O que combina', text: 'Carta única, par, sequência de três cartas ou mais e sequência dupla de três pares ou mais. O dois nunca entra em sequência. A sequência precisa ter o tamanho da que está na mesa.', cards: ['9s', '6h 6c', '8s 9d 10c Jh', '4s 4h 5c 5d 6s 6h'] },
    { head: 'Da maior para a menor', text: 'O dois é a maior, depois A, K, Q, J, 10 e assim até o 3, em cartas únicas, pares e bombas.' },
    { head: 'Bombas', text: 'Três cartas iguais vencem cartas únicas, pares e sequências. 4-4-A é a maior dessas bombas.', cards: ['7s 7h 7d', '4s 4h Ac'] },
    { head: 'Bombas grandes', text: 'Quatro cartas iguais vencem sequências duplas e qualquer bomba de três. 2-2-2-2 é a maior.', cards: ['9s 9h 9d 9c'] },
    { head: 'Dez vermelhos e dez pretos', text: 'Os dois dez vermelhos juntos vencem tudo, e só os dois dez pretos vencem os vermelhos. Nesse caso, nada mais vence os pretos, e quem os jogou começa de novo. Fora isso, os dez pretos são um par comum, que perde para um par maior ou uma bomba.', cards: ['10h 10d', '10s 10c'] },
    { head: 'Cortar', text: 'Quando alguém joga uma carta única e você tem um par igual, pode cortar fora da sua vez. Quem tem a quarta carta pode rebater, e nada vence isso.' },
    { head: 'Dobrar', text: 'Antes de jogar, quem tem um dez vermelho pode mostrar, e quem tem uma bomba pode chamar os dez vermelhos. Nos dois casos, todos conhecem os lados e os pontos dobram. O outro lado pode dobrar mais uma vez.' },
    { head: 'Bytes', text: 'Cada mão terminada rende 60, e cada ponto ganho mais 80. No fácil é a metade, no difícil é uma vez e meia. Perder não custa nada.' },
  ],
};
/** What each language calls itself. */
export const TONGUES = { zh: '中文', en: 'English', fr: 'Français', de: 'Deutsch', pt: 'Português' };
export const WORDS = { zh, en, fr, de, pt };
export type Lang = keyof typeof WORDS;
