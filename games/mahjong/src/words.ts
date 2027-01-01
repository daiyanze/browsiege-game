// Everything this game says, in the five languages of the website. What hands are counted for is in fans.ts.
import type { HeroId } from '../../../shared/content/cast';
import { TABLE_WORDS } from '../../../shared/content/table-words';
import { HERO_WORDS } from '../../../shared/content/words';
import type { Kind } from './tiles';

/** A line of the rules page: a heading, words, and tiles such as "123m 5z". */
export interface Rule { head: string; text: string; cards?: string }
/** What can be done with a tile. */
export type Call = 'chow' | 'pung' | 'kong' | 'win';

const suited = (k: Kind, suits: string[], honors: string[], join: (n: number, s: string) => string): string => (k >= 34 ? `${honors[7]} ${k - 33}` : k >= 27 ? honors[k - 27] : join((k % 9) + 1, suits[Math.floor(k / 9)]));

const zh = {
  ...TABLE_WORDS.zh,
  title: '碎片整理', lead: '桌面上全是碎片。凑成四组加一对，就能胡牌。', name: (h: HeroId) => HERO_WORDS.zh[h][0], hall: '返回列表',
  suits: ['万', '筒', '条'], tile: (k: Kind) => suited(k, ['万', '筒', '条'], ['东风', '南风', '西风', '北风', '红中', '发财', '白板', '花牌'], (n, s) => '一二三四五六七八九'[n - 1] + s),
  start: '开局', resume: '接着打', levels: ['轻松', '普通', '难'], level: '电脑水平', rule: '打法', kinds: { gb: '国标', sc: '四川' }, length: '打几盘', hands: (n: number) => `${n} 盘`, swaps: '换三张', rules: '规则', quit: '回到首页', mute: '静音', unmute: '开声音', close: '知道了',
  pad: '{lstick} 选牌，{yes} 拿起或确定，{west} 提示，{north} 打出，{menu} 规则、声音和首页',
  you: '你', winds: ['东', '南', '西', '北'], windsFull: ['东风', '南风', '西风', '北风'], round: (n: number, all: number) => `${n}/${all} 盘`, roundWind: (w: string) => `${w}圈`, dealer: '庄', dealerFull: '庄家', left: '剩余', without: (s: string) => `缺${s}`, total: '总分',
  drop: '打出', hint: '提示', swap: '换出', pass: '过', back: '返回', calls: { chow: '吃', pung: '碰', kong: '杠', win: '胡' } as Record<Call, string>, flower: '补花',
  pickSwap: (n: number) => `选 ${n} 张同花色的牌换走`, swapWay: (n: string) => `换给${n}`, waitSwap: '等其他人换牌', pickVoid: '这一盘不要哪种花色？', waitVoid: '等其他人定缺', got: '亮着的是换来的牌',
  yourTurn: '轮到你，选一张打出', clear: (s: string) => `先把${s}打完`, take: (n: string, t: string) => `${n}打出${t}，要吗？`, rob: (n: string, t: string) => `${n}用${t}加杠，可以抢`, waiting: (n: string) => `等${n}出牌`, out: '你已经胡了，看他们打完', cannot: '现在不能打这张',
  ready: '你在听', would: '打出后听', few: (n: number) => `灰色的不够 ${n} 番`, hintDrop: (t: string) => `建议打${t}`, hintDo: { chow: '建议吃', pung: '建议碰', kong: '建议杠', win: '可以胡了', pass: '建议过' } as Record<Call | 'pass', string>,
  won1: (n: string, me: boolean) => `${me ? '你' : n}胡了`, dry: '流局，没有人胡', half: '这一盘打完了', self: '自摸', from: (n: string) => `${n}点炮`, points: (n: number, gb: boolean) => `${n} ${gb ? '番' : '分'}`, kongs: '杠', notReady: '查叫', next: '下一盘', again: '再来一局',
  won: '你的分最高，你赢了', tied: '分数一样，一起赢', lost: (n: string) => `${n}的分最高，赢了`,
  tableRules: [
    { head: '目标', text: '每人 13 张牌，轮流摸一张、打一张。凑成四组加一对就能胡。一组是同花色的三张连号，或者三张一样的。', cards: '123m 456p 777s 222z 55p' },
    { head: '吃、碰、杠', text: '别人打出的牌也能拿。碰：你有两张一样的。杠：四张一样的，杠完再补一张。吃：和手里两张凑成连号，只能拿上家的，四川打法没有吃。', cards: '555p 8888s' },
    { head: '胡', text: '差一张时叫听牌。那张牌自己摸到，或者别人打出来，都能胡。选中一张牌，会显示打出后听什么、值多少。' },
    { head: '特别的牌型', text: '七个对子也能胡。国标还有十三幺，和几种不靠的牌。', cards: '1199m 3355p 2288s 77s' },
    { head: '国标', text: '144 张牌，有风、箭和花。不算花牌要满 8 番才能胡。点炮的人付 8 加番数，另外两家各付 8；自摸时三家都付 8 加番数。花牌自动补，每张 1 番。', cards: '1z 5z 6z 7z' },
    { head: '国标怎么凑 8 番', text: '常见的有：清一色 24，清龙 16，花龙 8，三色三同顺 8，碰碰和 6，混一色 6，三色三步高 6，全求人 6。能加起来算。', cards: '123m 456p 789s' },
    { head: '四川', text: '108 张牌，只有万、筒、条。先定缺：选一种花色不要，手里有就得先打掉。有人胡了，其他人接着打，直到三个人胡或者牌摸完。' },
    { head: '四川怎么算分', text: '平胡 1 分，对对胡 2，清一色 4，七对 4。带根、金钩钓、杠上花、杠上炮、抢杠、海底各翻一倍，最多 8 分。自摸每家多付 1 分。' },
    { head: '四川的杠和查叫', text: '暗杠每家付 2 分，别人打出来的由他付 2 分，碰了再杠每家付 1 分。牌摸完时，没听牌的人赔给听牌的人，杠来的分也退回。放过一次胡，摸牌前只能胡更大的。' },
  ] as Rule[],
};
export type Words = typeof zh;
const en: Words = {
  ...TABLE_WORDS.en,
  title: 'Defrag', lead: 'Fragments everywhere. Sort them into four sets and a pair to win.', name: (h) => HERO_WORDS.en[h][0], hall: 'All games',
  suits: ['characters', 'dots', 'bamboo'], tile: (k) => suited(k, ['characters', 'dots', 'bamboo'], ['East', 'South', 'West', 'North', 'Red dragon', 'Green dragon', 'White dragon', 'Flower'], (n, s) => `${n} ${s}`),
  start: 'Deal', resume: 'Continue', levels: ['Easy', 'Normal', 'Hard'], level: 'Computer players', rule: 'Rules', kinds: { gb: 'Official', sc: 'Sichuan' }, length: 'Hands in a game', hands: (n) => `${n} hands`, swaps: 'Swap three', rules: 'Rules', quit: 'Front page', mute: 'Mute', unmute: 'Sound on', close: 'Got it',
  pad: '{lstick} chooses a tile, {yes} picks it up or confirms, {west} hint, {north} discard, {menu} rules, sound and front page',
  you: 'You', winds: ['E', 'S', 'W', 'N'], windsFull: ['East', 'South', 'West', 'North'], round: (n, all) => `Hand ${n}/${all}`, roundWind: (w) => `${w} round`, dealer: 'D', dealerFull: 'Dealer', left: 'Left', without: (s) => `Without ${s}`, total: 'Total',
  drop: 'Discard', hint: 'Hint', swap: 'Swap', pass: 'Pass', back: 'Back', calls: { chow: 'Chow', pung: 'Pung', kong: 'Kong', win: 'Win' }, flower: 'Flower',
  pickSwap: (n) => `Pick ${n} tiles of one suit to give away`, swapWay: (n) => `They go to ${n}`, waitSwap: 'The others are choosing', pickVoid: 'Which suit will you do without?', waitVoid: 'The others are choosing a suit', got: 'The bright tiles are new',
  yourTurn: 'Your turn: pick a tile to discard', clear: (s) => `Discard your ${s} first`, take: (n, t) => `${n} discarded ${t}. Take it?`, rob: (n, t) => `${n} adds ${t} to a kong. Rob it?`, waiting: (n) => `Waiting for ${n}`, out: 'You’re done. The others play on', cannot: 'You can’t discard that now',
  ready: 'Waiting for', would: 'Then waiting for', few: (n) => `Grey ones make fewer than ${n} points`, hintDrop: (t) => `Try discarding ${t}`, hintDo: { chow: 'Take the chow', pung: 'Take the pung', kong: 'Make the kong', win: 'You can win now', pass: 'Better to pass' },
  won1: (n, me) => (me ? 'You win the hand' : `${n} wins the hand`), dry: 'No tiles left, nobody wins', half: 'The hand is over', self: 'Self-drawn', from: (n) => `From ${n}`, points: (n) => `${n} point${n === 1 ? '' : 's'}`, kongs: 'Kongs', notReady: 'Not ready', next: 'Next hand', again: 'Play again',
  won: 'You have the most points. You win!', tied: 'Level on points, so you share the win', lost: (n) => `${n} wins with the most points`,
  tableRules: [
    { head: 'The goal', text: 'Everybody has 13 tiles, and in turn draws one and discards one. Four sets and a pair win. A set is three in a row of one suit, or three of a kind.', cards: '123m 456p 777s 222z 55p' },
    { head: 'Chow, pung and kong', text: 'You can also take a discard. Pung: you hold two of the same. Kong: four of a kind, and you draw one more. Chow: a row with two of yours, only from the player before you, and never in Sichuan.', cards: '555p 8888s' },
    { head: 'Winning', text: 'With one tile missing you are ready. Draw it or take it from a discard. Pick a tile up to see what you would be waiting for without it, and what that is worth.' },
    { head: 'Special hands', text: 'Seven pairs win too. The official rules also have the thirteen orphans and a few hands where nothing fits.', cards: '1199m 3355p 2288s 77s' },
    { head: 'Official rules', text: '144 tiles with winds, dragons and flowers. You need 8 points, flowers not counted. Whoever discards the tile pays 8 plus the points, the other two pay 8. If you drew it yourself all three pay 8 plus the points. A flower is replaced and gives 1.', cards: '1z 5z 6z 7z' },
    { head: 'How to get to 8', text: 'Often seen: full flush 24, pure straight 16, mixed straight 8, mixed triple chow 8, all pungs 6, half flush 6, mixed shifted chows 6, melded hand 6. They add up.', cards: '123m 456p 789s' },
    { head: 'Sichuan', text: '108 tiles, only characters, dots and bamboo. First choose a suit to do without: its tiles have to go before any other. After a win the others play on, until three have won or the tiles run out.' },
    { head: 'Points in Sichuan', text: 'Basic hand 1, all pungs 2, full flush 4, seven pairs 4. Doubled for each four of a kind, one tile left, after a kong, thrown after a kong, robbing a kong and the last tile, up to 8. If you draw it yourself, everybody adds 1.' },
    { head: 'Kongs and the end in Sichuan', text: 'A concealed kong gets 2 from everybody, one from a discard 2 from that player, one added to a pung 1 from everybody. When the tiles run out, whoever isn’t ready pays those who are and gives kong points back. If you pass on a win, only a bigger one counts until you draw.' },
  ],
};
const fr: Words = {
  ...TABLE_WORDS.fr,
  title: 'Defrag', lead: 'Des fragments partout. Formez quatre groupes et une paire pour gagner.', name: (h) => HERO_WORDS.fr[h][0], hall: 'Tous les jeux',
  suits: ['caractères', 'cercles', 'bambous'], tile: (k) => suited(k, ['caractères', 'cercles', 'bambous'], ['Est', 'Sud', 'Ouest', 'Nord', 'Dragon rouge', 'Dragon vert', 'Dragon blanc', 'Fleur'], (n, s) => `${n} ${s}`),
  start: 'Distribuer', resume: 'Continuer', levels: ['Facile', 'Normal', 'Difficile'], level: 'Niveau de l’ordinateur', rule: 'Règles', kinds: { gb: 'Officielles', sc: 'Sichuan' }, length: 'Mains par partie', hands: (n) => `${n} mains`, swaps: 'Échange de trois', rules: 'Règles', quit: 'Accueil', mute: 'Couper le son', unmute: 'Activer le son', close: 'Compris',
  pad: '{lstick} pour choisir une tuile, {yes} pour la prendre ou valider, {west} aide, {north} rejeter, {menu} règles, son et accueil',
  you: 'Vous', winds: ['E', 'S', 'O', 'N'], windsFull: ['Est', 'Sud', 'Ouest', 'Nord'], round: (n, all) => `Main ${n}/${all}`, roundWind: (w) => `Tour ${w}`, dealer: 'D', dealerFull: 'Donneur', left: 'Reste', without: (s) => `Sans ${s}`, total: 'Total',
  drop: 'Rejeter', hint: 'Aide', swap: 'Échanger', pass: 'Passer', back: 'Retour', calls: { chow: 'Chow', pung: 'Pung', kong: 'Kong', win: 'Gagner' }, flower: 'Fleur',
  pickSwap: (n) => `Choisissez ${n} tuiles d’une même famille à donner`, swapWay: (n) => `Pour : ${n}`, waitSwap: 'Les autres choisissent', pickVoid: 'De quelle famille vous passez-vous ?', waitVoid: 'Les autres choisissent leur famille', got: 'Les tuiles claires sont nouvelles',
  yourTurn: 'À vous : choisissez une tuile à rejeter', clear: (s) => `Rejetez d’abord vos ${s}`, take: (n, t) => `${n} rejette ${t}. La prendre ?`, rob: (n, t) => `${n} ajoute ${t} à un kong. Le voler ?`, waiting: (n) => `Au tour de : ${n}`, out: 'Vous avez gagné. Les autres continuent', cannot: 'Impossible de la rejeter maintenant',
  ready: 'Vous attendez', would: 'Vous attendrez', few: (n) => `En gris : moins de ${n} points`, hintDrop: (t) => `Essayez de rejeter ${t}`, hintDo: { chow: 'Prenez le chow', pung: 'Prenez le pung', kong: 'Faites le kong', win: 'Vous pouvez gagner', pass: 'Mieux vaut passer' },
  won1: (n, me) => (me ? 'Vous gagnez la main' : `${n} gagne la main`), dry: 'Plus de tuiles, personne ne gagne', half: 'La main est finie', self: 'Tirée soi-même', from: (n) => `De : ${n}`, points: (n) => `${n} point${n < 2 ? '' : 's'}`, kongs: 'Kongs', notReady: 'Pas prêt', next: 'Main suivante', again: 'Rejouer',
  won: 'Vous avez le plus de points. Gagné !', tied: 'Égalité : la victoire est partagée', lost: (n) => `${n} gagne avec le plus de points`,
  tableRules: [
    { head: 'Le but', text: 'Chacun a 13 tuiles, en tire une et en rejette une à son tour. Quatre groupes et une paire gagnent. Un groupe, c’est trois tuiles qui se suivent dans une famille, ou trois identiques.', cards: '123m 456p 777s 222z 55p' },
    { head: 'Chow, pung et kong', text: 'On peut aussi prendre un rejet. Pung : vous avez deux tuiles identiques. Kong : quatre identiques, et on en tire une de plus. Chow : une suite avec deux des vôtres, seulement du joueur précédent, et jamais au Sichuan.', cards: '555p 8888s' },
    { head: 'Gagner', text: 'Quand il ne manque qu’une tuile, vous êtes prêt. Tirez-la ou prenez-la d’un rejet. Prenez une tuile en main pour voir ce que vous attendriez sans elle, et ce que cela vaut.' },
    { head: 'Les mains spéciales', text: 'Sept paires gagnent aussi. Les règles officielles ont encore les treize orphelins et quelques mains dépareillées.', cards: '1199m 3355p 2288s 77s' },
    { head: 'Règles officielles', text: '144 tuiles avec vents, dragons et fleurs. Il faut 8 points, sans compter les fleurs. Celui qui rejette la tuile paie 8 plus les points, les deux autres 8. Si vous la tirez vous-même, tous paient 8 plus les points. Une fleur est remplacée et donne 1.', cards: '1z 5z 6z 7z' },
    { head: 'Comment arriver à 8', text: 'Souvent : une seule famille 24, dragon pur 16, dragon mixte 8, triple chow mixte 8, tout en pungs 6, famille et honneurs 6, chows mixtes décalés 6, tout exposé 6. On additionne.', cards: '123m 456p 789s' },
    { head: 'Sichuan', text: '108 tuiles, seulement caractères, cercles et bambous. Choisissez d’abord une famille dont vous vous passez : ses tuiles partent avant toutes les autres. Après une victoire les autres continuent, jusqu’à trois gagnants ou la fin des tuiles.' },
    { head: 'Les points au Sichuan', text: 'Main simple 1, tout en pungs 2, une seule famille 4, sept paires 4. Doublé pour chaque carré, une seule tuile en main, tuile du kong, rejet après un kong, kong volé et dernière tuile, jusqu’à 8. Tirée soi-même : chacun ajoute 1.' },
    { head: 'Kongs et fin au Sichuan', text: 'Un kong caché reçoit 2 de chacun, un kong sur un rejet 2 de ce joueur, un kong ajouté à un pung 1 de chacun. À la fin des tuiles, qui n’est pas prêt paie ceux qui le sont et rend les points des kongs. Si vous laissez passer une victoire, seule une plus grande compte jusqu’à votre tirage.' },
  ],
};
const de: Words = {
  ...TABLE_WORDS.de,
  title: 'Defrag', lead: 'Überall Fragmente. Ordne sie zu vier Sätzen und einem Paar, dann gewinnst du.', name: (h) => HERO_WORDS.de[h][0], hall: 'Alle Spiele',
  suits: ['Zeichen', 'Kreise', 'Bambus'], tile: (k) => suited(k, ['Zeichen', 'Kreise', 'Bambus'], ['Ost', 'Süd', 'West', 'Nord', 'Roter Drache', 'Grüner Drache', 'Weißer Drache', 'Blume'], (n, s) => `${s} ${n}`),
  start: 'Geben', resume: 'Weiterspielen', levels: ['Leicht', 'Normal', 'Schwer'], level: 'Stärke des Computers', rule: 'Regeln', kinds: { gb: 'Offiziell', sc: 'Sichuan' }, length: 'Runden pro Spiel', hands: (n) => `${n} Runden`, swaps: 'Drei tauschen', rules: 'Regeln', quit: 'Startseite', mute: 'Ton aus', unmute: 'Ton an', close: 'Verstanden',
  pad: '{lstick} wählt einen Stein, {yes} nimmt ihn auf oder bestätigt, {west} Tipp, {north} abwerfen, {menu} Regeln, Ton und Startseite',
  you: 'Du', winds: ['O', 'S', 'W', 'N'], windsFull: ['Ost', 'Süd', 'West', 'Nord'], round: (n, all) => `Runde ${n}/${all}`, roundWind: (w) => `${w}runde`, dealer: 'G', dealerFull: 'Geber', left: 'Übrig', without: (s) => `Ohne ${s}`, total: 'Gesamt',
  drop: 'Abwerfen', hint: 'Tipp', swap: 'Tauschen', pass: 'Passen', back: 'Zurück', calls: { chow: 'Chow', pung: 'Pung', kong: 'Kong', win: 'Gewinn' }, flower: 'Blume',
  pickSwap: (n) => `Wähle ${n} Steine einer Farbe zum Weggeben`, swapWay: (n) => `An: ${n}`, waitSwap: 'Die anderen wählen noch', pickVoid: 'Auf welche Farbe verzichtest du?', waitVoid: 'Die anderen wählen ihre Farbe', got: 'Die hellen Steine sind neu',
  yourTurn: 'Du bist dran: Wähle einen Stein zum Abwerfen', clear: (s) => `Wirf zuerst ${s} ab`, take: (n, t) => `${n} wirft ${t} ab. Nehmen?`, rob: (n, t) => `${n} legt ${t} zum Kong. Rauben?`, waiting: (n) => `Am Zug: ${n}`, out: 'Du bist fertig. Die anderen spielen weiter', cannot: 'Den kannst du jetzt nicht abwerfen',
  ready: 'Du wartest auf', would: 'Dann wartest du auf', few: (n) => `Grau: weniger als ${n} Punkte`, hintDrop: (t) => `Wirf am besten ab: ${t}`, hintDo: { chow: 'Nimm den Chow', pung: 'Nimm den Pung', kong: 'Mach den Kong', win: 'Du kannst gewinnen', pass: 'Besser passen' },
  won1: (n, me) => (me ? 'Du gewinnst die Runde' : `${n} gewinnt die Runde`), dry: 'Keine Steine mehr, niemand gewinnt', half: 'Die Runde ist vorbei', self: 'Selbst gezogen', from: (n) => `Von: ${n}`, points: (n) => `${n} Punkt${n === 1 ? '' : 'e'}`, kongs: 'Kongs', notReady: 'Nicht bereit', next: 'Nächste Runde', again: 'Noch einmal',
  won: 'Du hast die meisten Punkte. Gewonnen!', tied: 'Gleich viele Punkte: geteilter Sieg', lost: (n) => `Die meisten Punkte und der Sieg: ${n}`,
  tableRules: [
    { head: 'Das Ziel', text: 'Jeder hat 13 Steine, zieht der Reihe nach einen und wirft einen ab. Vier Sätze und ein Paar gewinnen. Ein Satz sind drei aufeinanderfolgende Steine einer Farbe oder drei gleiche.', cards: '123m 456p 777s 222z 55p' },
    { head: 'Chow, Pung und Kong', text: 'Du kannst auch einen Abwurf nehmen. Pung: Du hast zwei gleiche. Kong: vier gleiche, und du ziehst noch einen. Chow: eine Folge mit zwei von deinen, nur vom Spieler vor dir und in Sichuan gar nicht.', cards: '555p 8888s' },
    { head: 'Gewinnen', text: 'Fehlt nur noch ein Stein, bist du bereit. Zieh ihn oder nimm ihn von einem Abwurf. Nimm einen Stein auf, dann siehst du, worauf du ohne ihn wartest und was das wert ist.' },
    { head: 'Besondere Hände', text: 'Auch sieben Paare gewinnen. Offiziell gibt es noch die dreizehn Waisen und ein paar Hände, in denen nichts passt.', cards: '1199m 3355p 2288s 77s' },
    { head: 'Offizielle Regeln', text: '144 Steine mit Winden, Drachen und Blumen. Du brauchst 8 Punkte, Blumen zählen dafür nicht. Wer den Stein abwirft, zahlt 8 plus die Punkte, die beiden anderen 8. Ziehst du ihn selbst, zahlen alle 8 plus die Punkte. Eine Blume wird ersetzt und gibt 1.', cards: '1z 5z 6z 7z' },
    { head: 'So kommst du auf 8', text: 'Häufig sind: reine Farbe 24, reiner Drache 16, gemischter Drache 8, drei Farben, ein Chow 8, nur Pungs 6, halbe Farbe 6, gemischte versetzte Chows 6, alles offen 6. Alles wird addiert.', cards: '123m 456p 789s' },
    { head: 'Sichuan', text: '108 Steine, nur Zeichen, Kreise und Bambus. Wähle zuerst eine Farbe, auf die du verzichtest: Ihre Steine müssen vor allen anderen weg. Nach einem Gewinn spielen die anderen weiter, bis drei gewonnen haben oder die Steine ausgehen.' },
    { head: 'Punkte in Sichuan', text: 'Einfache Hand 1, nur Pungs 2, reine Farbe 4, sieben Paare 4. Verdoppelt für jeden Vierling, nur einen Stein übrig, Stein nach dem Kong, Abwurf nach Kong, geraubten Kong und letzten Stein, höchstens 8. Selbst gezogen: Jeder zahlt 1 mehr.' },
    { head: 'Kongs und Ende in Sichuan', text: 'Ein verdeckter Kong bekommt 2 von jedem, einer mit einem Abwurf 2 von diesem Spieler, einer aus einem Pung 1 von jedem. Gehen die Steine aus, zahlt, wer nicht bereit ist, an alle, die es sind, und gibt Kong-Punkte zurück. Lässt du einen Gewinn aus, zählt bis zu deinem nächsten Zug nur ein größerer.' },
  ],
};
const pt: Words = {
  ...TABLE_WORDS.pt,
  title: 'Defrag', lead: 'Fragmentos por toda parte. Forme quatro grupos e um par para vencer.', name: (h) => HERO_WORDS.pt[h][0], hall: 'Todos os jogos',
  suits: ['caracteres', 'círculos', 'bambus'], tile: (k) => suited(k, ['caracteres', 'círculos', 'bambus'], ['Leste', 'Sul', 'Oeste', 'Norte', 'Dragão vermelho', 'Dragão verde', 'Dragão branco', 'Flor'], (n, s) => `${n} ${s}`),
  start: 'Distribuir', resume: 'Continuar', levels: ['Fácil', 'Normal', 'Difícil'], level: 'Nível do computador', rule: 'Regras', kinds: { gb: 'Oficiais', sc: 'Sichuan' }, length: 'Mãos por partida', hands: (n) => `${n} mãos`, swaps: 'Trocar três', rules: 'Regras', quit: 'Início', mute: 'Sem som', unmute: 'Com som', close: 'Entendi',
  pad: '{lstick} escolhe uma peça, {yes} pega ou confirma, {west} dica, {north} descartar, {menu} regras, som e início',
  you: 'Você', winds: ['L', 'S', 'O', 'N'], windsFull: ['Leste', 'Sul', 'Oeste', 'Norte'], round: (n, all) => `Mão ${n}/${all}`, roundWind: (w) => `Rod. ${w}`, dealer: 'D', dealerFull: 'Quem deu as peças', left: 'Restam', without: (s) => `Sem ${s}`, total: 'Total',
  drop: 'Descartar', hint: 'Dica', swap: 'Trocar', pass: 'Passar', back: 'Voltar', calls: { chow: 'Chow', pung: 'Pung', kong: 'Kong', win: 'Vencer' }, flower: 'Flor',
  pickSwap: (n) => `Escolha ${n} peças do mesmo naipe para dar`, swapWay: (n) => `Para: ${n}`, waitSwap: 'Os outros estão escolhendo', pickVoid: 'Qual naipe você dispensa?', waitVoid: 'Os outros escolhem o naipe', got: 'As peças claras são novas',
  yourTurn: 'Sua vez: escolha uma peça para descartar', clear: (s) => `Descarte primeiro seus ${s}`, take: (n, t) => `${n} descartou ${t}. Pegar?`, rob: (n, t) => `${n} põe ${t} num kong. Roubar?`, waiting: (n) => `Vez de: ${n}`, out: 'Você já venceu. Os outros continuam', cannot: 'Essa peça não pode agora',
  ready: 'Você espera', would: 'Depois você espera', few: (n) => `Em cinza: menos de ${n} pontos`, hintDrop: (t) => `Tente descartar ${t}`, hintDo: { chow: 'Pegue o chow', pung: 'Pegue o pung', kong: 'Faça o kong', win: 'Você pode vencer', pass: 'Melhor passar' },
  won1: (n, me) => (me ? 'Você vence a mão' : `${n} vence a mão`), dry: 'Acabaram as peças, ninguém vence', half: 'A mão acabou', self: 'Comprada', from: (n) => `De: ${n}`, points: (n) => `${n} ponto${n === 1 ? '' : 's'}`, kongs: 'Kongs', notReady: 'Sem espera', next: 'Próxima mão', again: 'Jogar de novo',
  won: 'Você tem mais pontos. Vitória!', tied: 'Empate: a vitória é dividida', lost: (n) => `${n} vence com mais pontos`,
  tableRules: [
    { head: 'O objetivo', text: 'Cada um tem 13 peças e, na sua vez, compra uma e descarta uma. Quatro grupos e um par vencem. Um grupo são três peças seguidas do mesmo naipe, ou três iguais.', cards: '123m 456p 777s 222z 55p' },
    { head: 'Chow, pung e kong', text: 'Também dá para pegar um descarte. Pung: você tem duas iguais. Kong: quatro iguais, e você compra mais uma. Chow: uma sequência com duas suas, só de quem joga antes de você, e nunca em Sichuan.', cards: '555p 8888s' },
    { head: 'Vencer', text: 'Quando falta só uma peça, você está pronto. Compre-a ou pegue-a de um descarte. Levante uma peça para ver o que você esperaria sem ela e quanto vale.' },
    { head: 'Mãos especiais', text: 'Sete pares também vencem. Nas regras oficiais há ainda os treze órfãos e algumas mãos soltas.', cards: '1199m 3355p 2288s 77s' },
    { head: 'Regras oficiais', text: '144 peças, com ventos, dragões e flores. São precisos 8 pontos, sem contar flores. Quem descarta a peça paga 8 mais os pontos, os outros dois pagam 8. Se você mesmo comprar, todos pagam 8 mais os pontos. A flor é trocada e vale 1.', cards: '1z 5z 6z 7z' },
    { head: 'Como chegar a 8', text: 'Comuns: naipe único 24, dragão puro 16, dragão misto 8, chow triplo misto 8, só pungs 6, naipe e honras 6, chows mistos em escada 6, tudo exposto 6. Os pontos se somam.', cards: '123m 456p 789s' },
    { head: 'Sichuan', text: '108 peças, só caracteres, círculos e bambus. Primeiro escolha um naipe que você dispensa: as peças dele saem antes de todas. Depois de uma vitória os outros continuam, até três vencerem ou acabarem as peças.' },
    { head: 'Pontos em Sichuan', text: 'Mão simples 1, só pungs 2, naipe único 4, sete pares 4. Dobra para cada quadra, só uma peça na mão, peça do kong, descarte após kong, roubo do kong e última peça, até 8. Se você mesmo comprar, cada um paga 1 a mais.' },
    { head: 'Kongs e fim em Sichuan', text: 'Um kong oculto recebe 2 de cada um, um kong de descarte 2 desse jogador, um kong feito de um pung 1 de cada um. Quando as peças acabam, quem não está pronto paga a quem está e devolve os pontos dos kongs. Se você deixar passar uma vitória, só uma maior vale até você comprar.' },
  ],
};
export const WORDS = { zh, en, fr, de, pt };
export type Lang = keyof typeof WORDS;
export const TONGUES: Record<Lang, string> = { zh: '中文', en: 'English', fr: 'Français', de: 'Deutsch', pt: 'Português' };
