// Everything one can read, in five languages.
import type { Level, TableId, Tag } from './data';

/** The working title. It stands only here. */
export const NAME = { zh: '弹珠台', en: 'Pinball', fr: 'Flipper', de: 'Flipper', pt: 'Pinball' };

export interface Words {
  intro: string; start: string; hall: string; levels: Record<Level, string>;
  /** Each table: its name, and what is special inside. */
  tables: Record<TableId, [string, string]>;
  tasks: Partial<Record<Tag, (n: number) => string>>;
  /** `{left}` is the key or button of an action. */
  keys: string; thumbs: string; pull: string; pullTouch: string; push: string; eye: string;
  left: string; right: string; plunge: string; pushL: string; pushR: string;
  paused: string; resume: string; again: string; swap: string; rules: string; leaves: string;
  over: string; clear: string; task: string; tilt: string; saved: string; multi: string; mult: (n: number) => string;
  score: string; best: string; record: string; balls: string; time: string; done: string; first: (n: string) => string; took: (m: number, s: number) => string;
}

const zh: Words = {
  intro: '十张弹珠台，里面的结构张张不同。做完三个任务就算通关，之后继续刷分。', start: '开始', hall: '全部游戏', levels: { easy: '轻松', normal: '普通', hard: '困难' },
  tables: {
    home: ['首页', '缓冲器和坡道，左边蹲着吞球怪，右边架着二层平台，自带拨片'],
    servers: ['机房', '两条坡道交叉，机柜二层有自己的拨片，下面是炮台和三个转盘'],
    spam: ['垃圾邮件', '钉子和风车，球漏进五个收件格，过传送带，下面等着吞球怪'],
    firewall: ['防火墙', '砖墙和三个守卫挡着核心，两门炮台能轰，还有一条坡道走后门'],
    router: ['路由器', '四个传送口，中间天线一直转，四条坡道上下交叉'],
    split: ['分屏', '左右两张窄台，中间一扇门，上面悬着一个窗口，还有传送口'],
    loading: ['正在加载', '一大一小两个圆环在转，三个点绕着核心，两边是转盘和炮台'],
    scroll: ['无限下滑', '三层楼的长台，底楼上方还钉着一个窗口，电梯和传送口通各层'],
    feed: ['推荐算法', '三块磁铁轮流把球拉弯，中间悬着二层平台，两边是炮台'],
    chat: ['群聊', '十个缓冲器、六个拨片，锁两颗球，第三颗进去一起放出来'],
  },
  tasks: { deck: (n) => `冲上二层 ${n} 次`, arm: (n) => `碰风车 ${n} 次`, eat: (n) => `喂吞球怪 ${n} 次`, cannon: (n) => `用炮台发射 ${n} 次`, captive: (n) => `撞关住的球 ${n} 次`, disc: (n) => `滚上转盘 ${n} 次`, mover: (n) => `打中移动靶 ${n} 次`, bump: (n) => `撞缓冲器 ${n} 次`, bank: (n) => `打倒整排靶子 ${n} 次`, target: (n) => `打中靶子 ${n} 次`, spin: (n) => `转门转 ${n} 圈`, ramp: (n) => `冲上坡道 ${n} 次`, hole: (n) => `打进球洞 ${n} 次`, peg: (n) => `碰钉子 ${n} 次`, lanes: (n) => `点亮全部字母 ${n} 次`, brick: (n) => `打掉砖块 ${n} 块`, core: (n) => `打中核心 ${n} 次`, port: (n) => `传送 ${n} 次`, cross: (n) => `穿过中间的门 ${n} 次`, up: (n) => `坐电梯上楼 ${n} 次`, magnet: (n) => `被磁铁拉弯 ${n} 次`, lock: (n) => `锁球 ${n} 次`, multi: (n) => `三球齐放 ${n} 次` },
  keys: '{left} {right} 拨片，按住 {pull} 再松开发球，{push} 推台，{eye} 看全台，{pause} 暂停', thumbs: '点左半边、右半边打拨片。球在发射道里时，按住右半边再松开发球', pull: '按住 {pull}，松开发球', pullTouch: '按住右半边，松开发球', push: '推台', eye: '看全台',
  left: '左拨片', right: '右拨片', plunge: '发球', pushL: '往左推', pushR: '往右推',
  paused: '已暂停', resume: '继续', again: '再来一局', swap: '换一张台', rules: '字母全亮，得分倍数加一；做完一个任务，掉的球会回来一阵；做完两个，多一颗球。推台太狠会锁台，拨片就不动了。亮着的箭头是中奖目标。点亮 BACK，两边和中间都会帮你把球救回来。球进了炮台，按拨片发射。', leaves: '回到选台',
  over: '球打完了', clear: '通关！', task: '任务完成', tilt: '推太狠，锁台了', saved: '球回来了', multi: '三球齐放！', mult: (n) => `${n} 倍`,
  score: '得分', best: '最好', record: '新纪录！', balls: '剩下的球', time: '用时', done: '完成的任务', first: (n) => `${n} 分最高，赢了！`, took: (m, s) => `${m} 分 ${s} 秒`,
};
const en: Words = {
  intro: 'Ten pinball tables, each built differently inside. Finish three tasks to clear a table, then play on for points.', start: 'Start', hall: 'All games', levels: { easy: 'Easy', normal: 'Normal', hard: 'Hard' },
  tables: {
    home: ['Home Page', 'Bumpers, a ramp, a beast on the left and a raised deck with its own flippers'],
    servers: ['Server Room', 'Crossing ramps, a rack upstairs with its own flippers, a cannon and spinning fans'],
    spam: ['Spam Folder', 'Pins and windmills drip the ball into five trays, over a belt, towards a beast'],
    firewall: ['Firewall', 'Bricks and three guards protect the core. Use two cannons or the back door'],
    router: ['Router', 'Four portals, aerials that turn in the middle, and four crossing ramps'],
    split: ['Split Screen', 'Two narrow tables, a door and portals between them, and a window hanging above'],
    loading: ['Loading', 'Two rings turn, three dots circle the core, with plates and cannons beside them'],
    scroll: ['Endless Scroll', 'Three floors and a pinned window over the lowest. Lifts and portals join them'],
    feed: ['The Algorithm', 'Three magnets bend the ball’s path around a raised deck, cannons on both sides'],
    chat: ['Group Chat', 'Ten bumpers, six flippers. Lock two balls, and the third frees them all'],
  },
  tasks: { deck: (n) => `Get up to the deck: ${n}`, arm: (n) => `Hit the windmills: ${n}`, eat: (n) => `Feed the beast ${n} times`, cannon: (n) => `Fire the cannon ${n} times`, captive: (n) => `Hit the caged ball: ${n}`, disc: (n) => `Roll onto plates: ${n}`, mover: (n) => `Hit moving targets: ${n}`, bump: (n) => `Hit bumpers ${n} times`, bank: (n) => `Clear target rows: ${n}`, target: (n) => `Hit targets ${n} times`, spin: (n) => `Turn the spinners ${n} times`, ramp: (n) => `Ride the ramps: ${n}`, hole: (n) => `Sink the ball ${n} times`, peg: (n) => `Touch pins ${n} times`, lanes: (n) => `Light all letters: ${n}`, brick: (n) => `Break ${n} bricks`, core: (n) => `Hit the core ${n} times`, port: (n) => `Teleport ${n} times`, cross: (n) => `Pass the middle door: ${n}`, up: (n) => `Take a lift up: ${n}`, magnet: (n) => `Get bent by magnets: ${n}`, lock: (n) => `Lock balls: ${n}`, multi: (n) => `Free three balls: ${n}` },
  keys: '{left} {right} flippers, hold {pull} and let go to shoot, {push} to nudge, {eye} whole table, {pause} to pause', thumbs: 'Tap the left or right half for the flippers. With a ball in the lane, hold the right half and let go to shoot', pull: 'Hold {pull}, let go to shoot', pullTouch: 'Hold the right half, let go to shoot', push: 'Nudge', eye: 'Whole table',
  left: 'Left flipper', right: 'Right flipper', plunge: 'Shoot', pushL: 'Nudge left', pushR: 'Nudge right',
  paused: 'Paused', resume: 'Resume', again: 'Play again', swap: 'Other table', rules: 'All letters lit: points count once more. One task done: lost balls come back for a while. Two done: an extra ball in play. Nudge too hard and the table tilts, and the flippers go dead. The lit arrow points to the jackpot. Light BACK and the table saves balls at both sides and in the middle. In the cannon, a flipper fires.', leaves: 'Choose a table',
  over: 'Out of balls', clear: 'Table cleared!', task: 'Task done', tilt: 'Tilt!', saved: 'Ball saved', multi: 'Three balls!', mult: (n) => `×${n}`,
  score: 'Score', best: 'Best', record: 'New record!', balls: 'Balls left', time: 'Time', done: 'Tasks done', first: (n) => `${n} has the top score and wins!`, took: (m, s) => `${m} min ${s} s`,
};
const fr: Words = {
  intro: 'Dix flippers, tous bâtis autrement à l’intérieur. Trois missions pour réussir une table, puis on joue pour les points.', start: 'Jouer', hall: 'Tous les jeux', levels: { easy: 'Facile', normal: 'Normal', hard: 'Difficile' },
  tables: {
    home: ['Page d’accueil', 'Bumpers, rampe, un monstre à gauche et un étage avec ses propres batteurs'],
    servers: ['Salle serveurs', 'Rampes croisées, un étage avec ses batteurs, un canon et des ventilateurs'],
    spam: ['Dossier spam', 'Clous et moulins, cinq bacs, un tapis roulant, et un monstre en dessous'],
    firewall: ['Pare-feu', 'Briques et trois gardes protègent le cœur. Deux canons ou la porte de derrière'],
    router: ['Routeur', 'Quatre portails, des antennes qui tournent et quatre rampes croisées'],
    split: ['Écran partagé', 'Deux tables étroites, une porte, des portails et une fenêtre suspendue'],
    loading: ['Chargement', 'Deux anneaux tournent, trois points autour du cœur, plateaux et canons à côté'],
    scroll: ['Défilement infini', 'Trois étages et une fenêtre épinglée, reliés par ascenseurs et portails'],
    feed: ['L’algorithme', 'Trois aimants dévient la bille autour d’un étage suspendu, canons des deux côtés'],
    chat: ['Groupe', 'Dix bumpers, six batteurs. Bloquez deux billes, la troisième libère tout'],
  },
  tasks: { deck: (n) => `Monter à l’étage : ${n}`, arm: (n) => `Toucher les moulins : ${n}`, eat: (n) => `Nourrir le monstre : ${n}`, cannon: (n) => `Tirs de canon : ${n}`, captive: (n) => `Bille en cage : ${n}`, disc: (n) => `Plateaux tournants : ${n}`, mover: (n) => `Cibles mobiles : ${n}`, bump: (n) => `Toucher les bumpers : ${n}`, bank: (n) => `Abattre des rangées : ${n}`, target: (n) => `Toucher les cibles : ${n}`, spin: (n) => `Tours de tourniquet : ${n}`, ramp: (n) => `Monter les rampes : ${n}`, hole: (n) => `Entrer dans le trou : ${n}`, peg: (n) => `Toucher les clous : ${n}`, lanes: (n) => `Lettres au complet : ${n}`, brick: (n) => `Casser des briques : ${n}`, core: (n) => `Toucher le cœur : ${n}`, port: (n) => `Se téléporter : ${n}`, cross: (n) => `Porte du milieu : ${n}`, up: (n) => `Prendre l’ascenseur : ${n}`, magnet: (n) => `Dévié par les aimants : ${n}`, lock: (n) => `Bloquer des billes : ${n}`, multi: (n) => `Libérer trois billes : ${n}` },
  keys: '{left} {right} batteurs, maintenir {pull} puis lâcher pour lancer, {push} secouer, {eye} table entière, {pause} pause', thumbs: 'Touchez la moitié gauche ou droite pour les batteurs. Bille dans le couloir : maintenez à droite et lâchez', pull: 'Maintenez {pull} et lâchez', pullTouch: 'Maintenez à droite et lâchez', push: 'Secouer', eye: 'Table entière',
  left: 'Batteur gauche', right: 'Batteur droit', plunge: 'Lancer', pushL: 'Secouer à gauche', pushR: 'Secouer à droite',
  paused: 'Pause', resume: 'Reprendre', again: 'Rejouer', swap: 'Autre table', rules: 'Toutes les lettres allumées : le multiplicateur monte. Une mission faite : les billes perdues reviennent un moment. Deux : une bille de plus en jeu. Trop secouer fait tilt, et les batteurs s’arrêtent. La flèche allumée mène au jackpot. BACK allumé : la table sauve les billes des deux côtés et au milieu. Dans le canon, un batteur tire.', leaves: 'Choisir une table',
  over: 'Plus de billes', clear: 'Table réussie !', task: 'Mission faite', tilt: 'Tilt !', saved: 'Bille sauvée', multi: 'Trois billes !', mult: (n) => `×${n}`,
  score: 'Score', best: 'Record', record: 'Nouveau record !', balls: 'Billes restantes', time: 'Durée', done: 'Missions faites', first: (n) => `${n} a le meilleur score et gagne !`, took: (m, s) => `${m} min ${s} s`,
};
const de: Words = {
  intro: 'Zehn Flippertische, jeder innen anders gebaut. Drei Aufgaben schaffen einen Tisch, danach geht es um Punkte.', start: 'Los', hall: 'Alle Spiele', levels: { easy: 'Leicht', normal: 'Normal', hard: 'Schwer' },
  tables: {
    home: ['Startseite', 'Bumper, Rampe, links ein Monster, rechts ein Oberdeck mit eigenen Flippern'],
    servers: ['Serverraum', 'Kreuzende Rampen, ein Oberdeck mit eigenen Flippern, Kanone und Lüfter'],
    spam: ['Spamordner', 'Stifte und Windmühlen, fünf Fächer, ein Förderband und darunter ein Monster'],
    firewall: ['Firewall', 'Ziegel und drei Wachen schützen den Kern. Zwei Kanonen oder die Hintertür'],
    router: ['Router', 'Vier Portale, drehende Antennen in der Mitte und vier kreuzende Rampen'],
    split: ['Split-Screen', 'Zwei schmale Tische, Tür und Portale dazwischen, darüber ein Fenster'],
    loading: ['Lädt', 'Zwei Ringe drehen sich, drei Punkte um den Kern, daneben Teller und Kanonen'],
    scroll: ['Endlos scrollen', 'Drei Etagen und ein angeheftetes Fenster, verbunden durch Aufzüge und Portale'],
    feed: ['Der Algorithmus', 'Drei Magnete lenken die Kugel um ein Oberdeck, Kanonen auf beiden Seiten'],
    chat: ['Gruppenchat', 'Zehn Bumper, sechs Flipper. Zwei Kugeln sperren, die dritte befreit alle'],
  },
  tasks: { deck: (n) => `Aufs Oberdeck: ${n}`, arm: (n) => `Windmühlen treffen: ${n}`, eat: (n) => `Monster füttern: ${n}`, cannon: (n) => `Kanone abfeuern: ${n}`, captive: (n) => `Käfigkugel treffen: ${n}`, disc: (n) => `Auf Drehteller rollen: ${n}`, mover: (n) => `Bewegte Ziele: ${n}`, bump: (n) => `Bumper treffen: ${n}`, bank: (n) => `Reihen abräumen: ${n}`, target: (n) => `Ziele treffen: ${n}`, spin: (n) => `Drehtor drehen: ${n}`, ramp: (n) => `Rampen hochfahren: ${n}`, hole: (n) => `Ins Loch treffen: ${n}`, peg: (n) => `Stifte berühren: ${n}`, lanes: (n) => `Alle Buchstaben an: ${n}`, brick: (n) => `Ziegel zerbrechen: ${n}`, core: (n) => `Kern treffen: ${n}`, port: (n) => `Teleportieren: ${n}`, cross: (n) => `Durch die Mitteltür: ${n}`, up: (n) => `Aufzug nehmen: ${n}`, magnet: (n) => `Magnete lenken um: ${n}`, lock: (n) => `Kugeln sperren: ${n}`, multi: (n) => `Drei Kugeln frei: ${n}` },
  keys: '{left} {right} Flipper, {pull} halten und loslassen zum Abschuss, {push} rütteln, {eye} ganzer Tisch, {pause} Pause', thumbs: 'Linke oder rechte Hälfte antippen für die Flipper. Liegt eine Kugel in der Bahn: rechts halten und loslassen', pull: '{pull} halten, dann loslassen', pullTouch: 'Rechts halten, dann loslassen', push: 'Rütteln', eye: 'Ganzer Tisch',
  left: 'Linker Flipper', right: 'Rechter Flipper', plunge: 'Abschuss', pushL: 'Nach links rütteln', pushR: 'Nach rechts rütteln',
  paused: 'Pause', resume: 'Weiter', again: 'Noch einmal', swap: 'Anderer Tisch', rules: 'Alle Buchstaben an: Punkte zählen einmal mehr. Eine Aufgabe fertig: verlorene Kugeln kommen eine Weile zurück. Zwei: eine Kugel mehr im Spiel. Wer zu stark rüttelt, löst Tilt aus, dann stehen die Flipper still. Der helle Pfeil zeigt zum Jackpot. Leuchtet BACK, rettet der Tisch Kugeln an beiden Seiten und in der Mitte. In der Kanone schießt ein Flipper.', leaves: 'Tisch wählen',
  over: 'Keine Kugeln mehr', clear: 'Tisch geschafft!', task: 'Aufgabe fertig', tilt: 'Tilt!', saved: 'Kugel gerettet', multi: 'Drei Kugeln!', mult: (n) => `×${n}`,
  score: 'Punkte', best: 'Rekord', record: 'Neuer Rekord!', balls: 'Kugeln übrig', time: 'Zeit', done: 'Aufgaben fertig', first: (n) => `${n} hat die meisten Punkte und gewinnt!`, took: (m, s) => `${m} min ${s} s`,
};
const pt: Words = {
  intro: 'Dez mesas de pinball, cada uma diferente por dentro. Três tarefas vencem a mesa, depois é jogar por pontos.', start: 'Jogar', hall: 'Todos os jogos', levels: { easy: 'Fácil', normal: 'Normal', hard: 'Difícil' },
  tables: {
    home: ['Página inicial', 'Bumpers, rampa, um monstro à esquerda e um andar alto com flippers próprios'],
    servers: ['Sala de servidores', 'Rampas cruzadas, um andar alto com flippers próprios, canhão e ventiladores'],
    spam: ['Caixa de spam', 'Pinos e moinhos, cinco bandejas, uma esteira e um monstro embaixo'],
    firewall: ['Firewall', 'Tijolos e três guardas protegem o núcleo. Dois canhões ou a porta dos fundos'],
    router: ['Roteador', 'Quatro portais, antenas que giram no meio e quatro rampas cruzadas'],
    split: ['Tela dividida', 'Duas mesas estreitas, porta e portais no meio e uma janela suspensa'],
    loading: ['Carregando', 'Dois anéis giram, três pontos orbitam o núcleo, com pratos e canhões ao lado'],
    scroll: ['Rolagem infinita', 'Três andares e uma janela fixada, ligados por elevadores e portais'],
    feed: ['O algoritmo', 'Três ímãs entortam o caminho em volta de um andar alto, canhões dos dois lados'],
    chat: ['Conversa em grupo', 'Dez bumpers, seis flippers. Prenda duas bolas e a terceira solta todas'],
  },
  tasks: { deck: (n) => `Subir ao andar alto: ${n}`, arm: (n) => `Acertar moinhos: ${n}`, eat: (n) => `Alimentar o monstro: ${n}`, cannon: (n) => `Tiros de canhão: ${n}`, captive: (n) => `Bola na gaiola: ${n}`, disc: (n) => `Pratos giratórios: ${n}`, mover: (n) => `Alvos móveis: ${n}`, bump: (n) => `Acertar bumpers: ${n}`, bank: (n) => `Filas derrubadas: ${n}`, target: (n) => `Acertar alvos: ${n}`, spin: (n) => `Voltas da roleta: ${n}`, ramp: (n) => `Subir as rampas: ${n}`, hole: (n) => `Cair no buraco: ${n}`, peg: (n) => `Tocar nos pinos: ${n}`, lanes: (n) => `Letras completas: ${n}`, brick: (n) => `Quebrar tijolos: ${n}`, core: (n) => `Acertar o núcleo: ${n}`, port: (n) => `Teleportar: ${n}`, cross: (n) => `Porta do meio: ${n}`, up: (n) => `Pegar o elevador: ${n}`, magnet: (n) => `Desvio dos ímãs: ${n}`, lock: (n) => `Prender bolas: ${n}`, multi: (n) => `Soltar três bolas: ${n}` },
  keys: '{left} {right} flippers, segure {pull} e solte para lançar, {push} sacudir, {eye} mesa inteira, {pause} pausar', thumbs: 'Toque na metade esquerda ou direita para os flippers. Com a bola no canal, segure à direita e solte', pull: 'Segure {pull} e solte', pullTouch: 'Segure à direita e solte', push: 'Sacudir', eye: 'Mesa inteira',
  left: 'Flipper esquerdo', right: 'Flipper direito', plunge: 'Lançar', pushL: 'Sacudir à esquerda', pushR: 'Sacudir à direita',
  paused: 'Pausado', resume: 'Continuar', again: 'Jogar de novo', swap: 'Outra mesa', rules: 'Todas as letras acesas: os pontos valem mais uma vez. Uma tarefa feita: bolas perdidas voltam por um tempo. Duas: mais uma bola em jogo. Sacudir demais dá tilt, e os flippers param. A seta acesa aponta para o jackpot. Com BACK aceso, a mesa salva bolas dos dois lados e no meio. No canhão, um flipper dispara.', leaves: 'Escolher mesa',
  over: 'Acabaram as bolas', clear: 'Mesa vencida!', task: 'Tarefa feita', tilt: 'Tilt!', saved: 'Bola salva', multi: 'Três bolas!', mult: (n) => `×${n}`,
  score: 'Pontos', best: 'Recorde', record: 'Novo recorde!', balls: 'Bolas restantes', time: 'Tempo', done: 'Tarefas feitas', first: (n) => `${n} fez mais pontos e venceu!`, took: (m, s) => `${m} min ${s} s`,
};
export const ALL = { zh, en, fr, de, pt };
const asked = typeof document === 'undefined' ? 'en' : document.documentElement.lang.slice(0, 2).toLowerCase();
export const lang = (asked in ALL ? asked : 'en') as keyof typeof ALL;
export const T: Words = ALL[lang];
export const name = NAME[lang];
/** The same task where the number stands beside it. */
export const short = (tag: Tag, n: number): string => T.tasks[tag]!(n).replace(/\s*:?\s*\d+(\s*(次|圈|块|times)$)?/, '');
/** Numbers as they are written there. */
export const count = (n: number): string => n.toLocaleString({ zh: 'en', en: 'en', fr: 'fr', de: 'de', pt: 'pt-BR' }[lang]);
