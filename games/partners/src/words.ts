// Everything the card game says, in the five languages of the website.
import type { HeroId } from '../../../shared/content/cast';
import { TABLE_WORDS } from '../../../shared/content/table-words';
import { HERO_WORDS } from '../../../shared/content/words';
import type { Kind } from './rules';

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
  why: (n: number, times: number) => `${n} 人还有牌${times > 1 ? `，翻了 ${times} 倍` : ''}`, gave: '拿两张红十的人投降了', again: '再来一局', hand: '本局', total: '总分', best: '出完了',
  tableRules: [
    { head: '目标', text: '4 个人，52 张牌，没有大小王，每人 13 张。你这一队的人全部出完牌，就赢了。' },
    { head: '谁和谁一队', text: '拿到红桃 10 和方片 10 的两个人是一队，另外两人是一队。两张都在一个人手里，就是一个打三个。红十出现在桌上之前，没人知道。', cards: ['10h 10d'] },
    { head: '怎么出', text: '第一局拿红桃 3 的人先出，以后上一局第一个出完的人先出。后面的人出同一种牌、但是更大，或者不要。大家都不要，最后出牌的人重新出。' },
    { head: '能一起出的牌', text: '单张、对子、龙（3 张以上连着的牌）、双龙（3 对以上连着的牌）。2 不能放进龙里。龙要和桌上的一样长。', cards: ['9s', '6h 6c', '8s 9d 10c Jh', '4s 4h 5c 5d 6s 6h'] },
    { head: '大小', text: '2 最大，然后是 A、K、Q、J、10，一直到 3。单张、对子、炮和轰都一样。' },
    { head: '炮', text: '三张一样的，能管单张、对子和龙。44A 是最大的炮。', cards: ['7s 7h 7d', '4s 4h Ac'] },
    { head: '轰', text: '四张一样的，能管双龙和所有的炮。2222 是最大的轰。', cards: ['9s 9h 9d 9c'] },
    { head: '双红十和双黑十', text: '双红十能管任何牌，只有双黑十能管它。管住之后谁都不能再管，由出双黑十的人接着出牌。双黑十平时就是一对普通的 10，比它大的对子或者炮都能管。', cards: ['10h 10d', '10s 10c'] },
    { head: '叉和勾', text: '有人出单张时，手里有一对同样的牌，可以马上插进来出，叫叉。拿着第四张的人可以再用它管住，叫勾，勾是最大的。' },
    { head: '亮、揪、顶', text: '开局时，有红十的人可以亮出来，有炸弹的人可以揪，两种都会公开队伍，分数翻倍。另一队可以顶，再翻倍。' },
    { head: '记分', text: '输的那队每剩一个人有牌，每人扣 1 分，赢的人每人加同样的分。一个打三个时，那一个人按三倍算。' },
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
  why: (n, times) => `${n} still held cards${times > 1 ? `, doubled to ×${times}` : ''}`, gave: 'The holder of both red tens gave up', again: 'Next hand', hand: 'Hand', total: 'Total', best: 'Out of cards',
  tableRules: [
    { head: 'The goal', text: 'Four players, 52 cards, no jokers, 13 cards each. Your side wins when all of its players are out of cards.' },
    { head: 'The sides', text: 'Whoever gets the ten of hearts and the ten of diamonds are partners, and the other two are partners. Both in one hand means one against three. Until a red ten is on the table, nobody knows.', cards: ['10h 10d'] },
    { head: 'Taking turns', text: 'In the first hand the three of hearts leads, later whoever was out first. Then play the same kind of cards but higher, or pass. When all pass, the last to play leads again.' },
    { head: 'What goes together', text: 'Singles, pairs, runs of three cards or more, and double runs of three pairs or more. A two never goes in a run. A run must be as long as the one on the table.', cards: ['9s', '6h 6c', '8s 9d 10c Jh', '4s 4h 5c 5d 6s 6h'] },
    { head: 'High and low', text: 'The two is highest, then A, K, Q, J, 10 and down to 3, for singles, pairs and bombs alike.' },
    { head: 'Bombs', text: 'Three of a kind beat singles, pairs and runs. 4-4-A is the highest of these bombs.', cards: ['7s 7h 7d', '4s 4h Ac'] },
    { head: 'Big bombs', text: 'Four of a kind beat double runs and every bomb of three. 2-2-2-2 is the highest.', cards: ['9s 9h 9d 9c'] },
    { head: 'Red tens and black tens', text: 'The two red tens together beat everything, and only the two black tens beat them. Nothing beats the black tens then, and whoever played them leads. Otherwise the black tens are a plain pair, beaten by any higher pair or a bomb.', cards: ['10h 10d', '10s 10c'] },
    { head: 'Cutting in', text: 'When someone plays a single and you hold a pair of the same, you may cut in out of turn. The holder of the fourth card may cut back, and nothing beats that.' },
    { head: 'Doubling', text: 'Before play, a holder of a red ten may show it, and a player with a bomb may call them out. Either way the sides are known and the score doubles. The other side may double once more.' },
    { head: 'The score', text: 'For each player of the losing side still holding cards, every loser pays 1 and every winner gets 1. One against three counts three times for the one.' },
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
  why: (n, times) => `Joueurs avec des cartes en main : ${n}${times > 1 ? `, points ×${times}` : ''}`, gave: 'Le joueur aux deux dix rouges a abandonné', again: 'Manche suivante', hand: 'Manche', total: 'Total', best: 'Plus de cartes',
  tableRules: [
    { head: 'Le but', text: 'Quatre joueurs, 52 cartes sans joker, 13 cartes chacun. Votre camp gagne quand tous ses joueurs n’ont plus de cartes.' },
    { head: 'Les camps', text: 'Ceux qui reçoivent le dix de cœur et le dix de carreau sont alliés, les deux autres aussi. Les deux dans la même main : un contre trois. Tant qu’aucun dix rouge n’est sur la table, personne ne le sait.', cards: ['10h 10d'] },
    { head: 'Chacun son tour', text: 'À la première manche, le trois de cœur commence, ensuite c’est le premier sorti de la manche d’avant. Jouez la même combinaison en plus fort, ou passez. Quand tous passent, le dernier à avoir joué recommence.' },
    { head: 'Ce qui va ensemble', text: 'Carte seule, paire, suite d’au moins trois cartes, double suite d’au moins trois paires. Un deux n’entre jamais dans une suite. Une suite doit être aussi longue que celle de la table.', cards: ['9s', '6h 6c', '8s 9d 10c Jh', '4s 4h 5c 5d 6s 6h'] },
    { head: 'Du plus fort au plus faible', text: 'Le deux est le plus fort, puis A, K, Q, J, 10 et ainsi de suite jusqu’au 3, pour les cartes seules, les paires et les bombes.' },
    { head: 'Bombes', text: 'Trois cartes identiques battent cartes seules, paires et suites. 4-4-A est la plus forte de ces bombes.', cards: ['7s 7h 7d', '4s 4h Ac'] },
    { head: 'Grosses bombes', text: 'Quatre cartes identiques battent les doubles suites et toutes les bombes de trois. 2-2-2-2 est la plus forte.', cards: ['9s 9h 9d 9c'] },
    { head: 'Dix rouges et dix noirs', text: 'Les deux dix rouges ensemble battent tout, et seuls les deux dix noirs les battent. Plus rien ne peut alors les battre, et leur joueur recommence. Sinon, les dix noirs sont une simple paire, battue par une paire plus forte ou une bombe.', cards: ['10h 10d', '10s 10c'] },
    { head: 'Couper', text: 'Quand quelqu’un joue une carte seule et que vous avez la paire de même valeur, vous pouvez couper sans attendre votre tour. Celui qui a la quatrième carte peut surcouper, et rien ne bat cela.' },
    { head: 'Doubler', text: 'Avant de jouer, qui a un dix rouge peut le montrer, et qui a une bombe peut réclamer les dix rouges. Dans les deux cas, les camps sont connus et les points doublent. L’autre camp peut doubler encore une fois.' },
    { head: 'Les points', text: 'Pour chaque perdant qui a encore des cartes, chaque perdant perd 1 point et chaque gagnant en gagne 1. À un contre trois, cela compte triple pour le joueur seul.' },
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
  why: (n, times) => `Spieler mit Karten auf der Hand: ${n}${times > 1 ? `, Punkte ×${times}` : ''}`, gave: 'Wer beide roten Zehnen hatte, hat aufgegeben', again: 'Nächste Runde', hand: 'Runde', total: 'Gesamt', best: 'Keine Karten mehr',
  tableRules: [
    { head: 'Das Ziel', text: 'Vier Spieler, 52 Karten ohne Joker, 13 Karten für jeden. Deine Seite gewinnt, wenn alle ihre Spieler keine Karten mehr haben.' },
    { head: 'Die Seiten', text: 'Wer die Herz-Zehn und wer die Karo-Zehn bekommt, spielt zusammen, die anderen beiden auch. Beide auf einer Hand heißt einer gegen drei. Bis eine rote Zehn auf dem Tisch liegt, weiß es niemand.', cards: ['10h 10d'] },
    { head: 'Reihum', text: 'In der ersten Runde beginnt die Herz-Drei, danach, wer zuletzt als Erster fertig war. Lege die gleiche Art von Karten, aber höher, oder passe. Passen alle, beginnt, wer zuletzt gelegt hat.' },
    { head: 'Was zusammenpasst', text: 'Einzelkarten, Paare, Straßen ab drei Karten und Doppelstraßen ab drei Paaren. Eine Zwei gehört nie in eine Straße. Eine Straße muss so lang sein wie die auf dem Tisch.', cards: ['9s', '6h 6c', '8s 9d 10c Jh', '4s 4h 5c 5d 6s 6h'] },
    { head: 'Hoch und niedrig', text: 'Die Zwei ist am höchsten, dann A, K, Q, J, 10 und so weiter bis zur 3. Das gilt für Einzelkarten, Paare und Bomben.' },
    { head: 'Bomben', text: 'Drei gleiche Karten schlagen Einzelkarten, Paare und Straßen. 4-4-A ist die höchste dieser Bomben.', cards: ['7s 7h 7d', '4s 4h Ac'] },
    { head: 'Große Bomben', text: 'Vier gleiche Karten schlagen Doppelstraßen und jede Bombe aus drei Karten. 2-2-2-2 ist die höchste.', cards: ['9s 9h 9d 9c'] },
    { head: 'Rote und schwarze Zehnen', text: 'Beide roten Zehnen zusammen schlagen alles, und nur die beiden schwarzen Zehnen schlagen sie. Dann schlägt sie nichts mehr, und wer sie gelegt hat, beginnt neu. Sonst sind die schwarzen Zehnen ein normales Paar, das ein höheres Paar oder eine Bombe schlägt.', cards: ['10h 10d', '10s 10c'] },
    { head: 'Dazwischengehen', text: 'Legt jemand eine Einzelkarte und du hast ein Paar vom gleichen Wert, darfst du sofort dazwischengehen. Wer die vierte Karte hat, darf kontern, und das schlägt nichts.' },
    { head: 'Verdoppeln', text: 'Vor dem Spiel darf man eine rote Zehn zeigen oder mit einer Bombe die roten Zehnen aufrufen. In beiden Fällen sind die Seiten bekannt und die Punkte verdoppeln sich. Die andere Seite darf noch einmal verdoppeln.' },
    { head: 'Die Punkte', text: 'Für jeden Verlierer, der noch Karten hat, verliert jeder Verlierer 1 Punkt und jeder Gewinner bekommt 1. Bei einem gegen drei zählt es für den Einzelnen dreifach.' },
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
  why: (n, times) => `Jogadores ainda com cartas: ${n}${times > 1 ? `, pontos ×${times}` : ''}`, gave: 'Quem tinha os dois dez vermelhos desistiu', again: 'Próxima mão', hand: 'Esta mão', total: 'Total', best: 'Sem cartas',
  tableRules: [
    { head: 'O objetivo', text: 'Quatro jogadores, 52 cartas sem curinga, 13 para cada um. Seu lado vence quando todos os jogadores dele ficam sem cartas.' },
    { head: 'Os lados', text: 'Quem recebe o dez de copas e quem recebe o dez de ouros são parceiros, e os outros dois também. Os dois na mesma mão: um contra três. Até um dez vermelho aparecer na mesa, ninguém sabe.', cards: ['10h 10d'] },
    { head: 'A vez de cada um', text: 'Na primeira mão começa quem tem o três de copas, depois, quem saiu primeiro na mão anterior. Jogue o mesmo tipo de cartas, só que maior, ou passe. Quando todos passam, quem jogou por último começa de novo.' },
    { head: 'O que combina', text: 'Carta única, par, sequência de três cartas ou mais e sequência dupla de três pares ou mais. O dois nunca entra em sequência. A sequência precisa ter o tamanho da que está na mesa.', cards: ['9s', '6h 6c', '8s 9d 10c Jh', '4s 4h 5c 5d 6s 6h'] },
    { head: 'Da maior para a menor', text: 'O dois é a maior, depois A, K, Q, J, 10 e assim até o 3, em cartas únicas, pares e bombas.' },
    { head: 'Bombas', text: 'Três cartas iguais vencem cartas únicas, pares e sequências. 4-4-A é a maior dessas bombas.', cards: ['7s 7h 7d', '4s 4h Ac'] },
    { head: 'Bombas grandes', text: 'Quatro cartas iguais vencem sequências duplas e qualquer bomba de três. 2-2-2-2 é a maior.', cards: ['9s 9h 9d 9c'] },
    { head: 'Dez vermelhos e dez pretos', text: 'Os dois dez vermelhos juntos vencem tudo, e só os dois dez pretos vencem os vermelhos. Nesse caso, nada mais vence os pretos, e quem os jogou começa de novo. Fora isso, os dez pretos são um par comum, que perde para um par maior ou uma bomba.', cards: ['10h 10d', '10s 10c'] },
    { head: 'Cortar', text: 'Quando alguém joga uma carta única e você tem um par igual, pode cortar fora da sua vez. Quem tem a quarta carta pode rebater, e nada vence isso.' },
    { head: 'Dobrar', text: 'Antes de jogar, quem tem um dez vermelho pode mostrar, e quem tem uma bomba pode chamar os dez vermelhos. Nos dois casos, todos conhecem os lados e os pontos dobram. O outro lado pode dobrar mais uma vez.' },
    { head: 'Os pontos', text: 'Para cada perdedor que ainda tem cartas, cada perdedor perde 1 ponto e cada vencedor ganha 1. No um contra três, vale o triplo para quem joga sozinho.' },
  ],
};
/** What each language calls itself. */
export const TONGUES = { zh: '中文', en: 'English', fr: 'Français', de: 'Deutsch', pt: 'Português' };
export const WORDS = { zh, en, fr, de, pt };
export type Lang = keyof typeof WORDS;
