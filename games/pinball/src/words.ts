// Everything one can read, in five languages.
import type { Level, TableId, Tag } from './data';

/** The working title. It stands only here. */
export const NAME = { zh: '跳出率', other: 'Bounce Rate' };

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
    home: ['首页', '三个缓冲器、一条坡道，中间蹲着吞球怪，打三下它就张嘴'],
    servers: ['机房', '两条坡道上下交叉，其中一条会分岔，中间有风扇和炮台'],
    spam: ['垃圾邮件', '一大片钉子漏进五个收件格，下面有来回跑的靶子'],
    firewall: ['防火墙', '三层砖墙挡着核心，两个守卫绕着转，用左边的炮台轰开'],
    router: ['路由器', '四个传送口，中间的坡道轮流往左右送球'],
    split: ['分屏', '左右两张窄台，中间一扇门，还有一条翻墙坡道'],
    loading: ['正在加载', '圆环一直在转，里面有两个点绕着核心跑，两边是转盘'],
    scroll: ['无限下滑', '三层楼的长台，电梯轮流到二楼和顶楼，二楼有吞球怪'],
    feed: ['推荐算法', '三块磁铁轮流把球拉弯，还有绕圈的缓冲器和转盘'],
    chat: ['群聊', '八个缓冲器、四个拨片，锁住两颗球，第三颗进去一起放出来'],
  },
  tasks: { eat: (n) => `喂吞球怪 ${n} 次`, cannon: (n) => `用炮台发射 ${n} 次`, captive: (n) => `撞关住的球 ${n} 次`, disc: (n) => `滚上转盘 ${n} 次`, mover: (n) => `打中移动靶 ${n} 次`, bump: (n) => `撞缓冲器 ${n} 次`, bank: (n) => `打倒整排靶子 ${n} 次`, target: (n) => `打中靶子 ${n} 次`, spin: (n) => `转门转 ${n} 圈`, ramp: (n) => `冲上坡道 ${n} 次`, hole: (n) => `打进球洞 ${n} 次`, peg: (n) => `碰钉子 ${n} 次`, lanes: (n) => `点亮全部字母 ${n} 次`, brick: (n) => `打掉砖块 ${n} 块`, core: (n) => `打中核心 ${n} 次`, port: (n) => `传送 ${n} 次`, cross: (n) => `穿过中间的门 ${n} 次`, up: (n) => `坐电梯上楼 ${n} 次`, magnet: (n) => `被磁铁拉弯 ${n} 次`, lock: (n) => `锁球 ${n} 次`, multi: (n) => `三球齐放 ${n} 次` },
  keys: '{left} {right} 拨片，按住 {pull} 再松开发球，{push} 推台，{eye} 看全台，{pause} 暂停', thumbs: '点左半边、右半边打拨片。球在发射道里时，按住右半边再松开发球', pull: '按住 {pull}，松开发球', pullTouch: '按住右半边，松开发球', push: '推台', eye: '看全台',
  left: '左拨片', right: '右拨片', plunge: '发球', pushL: '往左推', pushR: '往右推',
  paused: '已暂停', resume: '继续', again: '再来一局', swap: '换一张台', rules: '字母全亮，得分倍数加一；做完一个任务，掉的球会回来一阵；做完两个，多一颗球。推台太狠会锁台，拨片就不动了。亮着的箭头是中奖目标。点亮 BACK，两边和中间都会帮你把球救回来。球进了炮台，按拨片发射。', leaves: '回到选台',
  over: '球打完了', clear: '通关！', task: '任务完成', tilt: '推太狠，锁台了', saved: '球回来了', multi: '三球齐放！', mult: (n) => `${n} 倍`,
  score: '得分', best: '最好', record: '新纪录！', balls: '剩下的球', time: '用时', done: '完成的任务', first: (n) => `${n} 分最高，赢了！`, took: (m, s) => `${m} 分 ${s} 秒`,
};
const en: Words = {
  intro: 'Ten pinball tables, each built differently inside. Finish three tasks to clear a table, then play on for points.', start: 'Start', hall: 'All games', levels: { easy: 'Easy', normal: 'Normal', hard: 'Hard' },
  tables: {
    home: ['Home Page', 'Three bumpers, a ramp, and a beast in the middle that opens its mouth after three hits'],
    servers: ['Server Room', 'Two ramps cross and one of them forks, with a fan and a cannon between them'],
    spam: ['Spam Folder', 'A forest of pins drips into five trays, with a moving target below'],
    firewall: ['Firewall', 'Bricks and two circling guards protect the core. Blast through with the cannon'],
    router: ['Router', 'Four portals, and a ramp that sends balls left and right in turn'],
    split: ['Split Screen', 'Two narrow tables with a door between them and a ramp over the wall'],
    loading: ['Loading', 'A ring keeps turning, two dots circle the core, and plates spin beside it'],
    scroll: ['Endless Scroll', 'Three floors. The lift goes to the second and the top in turn, past a beast'],
    feed: ['The Algorithm', 'Three magnets bend the ball’s path, among circling bumpers and a spinning plate'],
    chat: ['Group Chat', 'Eight bumpers, four flippers. Lock two balls, and the third frees them all'],
  },
  tasks: { eat: (n) => `Feed the beast ${n} times`, cannon: (n) => `Fire the cannon ${n} times`, captive: (n) => `Hit the caged ball: ${n}`, disc: (n) => `Roll onto plates: ${n}`, mover: (n) => `Hit moving targets: ${n}`, bump: (n) => `Hit bumpers ${n} times`, bank: (n) => `Clear target rows: ${n}`, target: (n) => `Hit targets ${n} times`, spin: (n) => `Turn the spinners ${n} times`, ramp: (n) => `Ride the ramps: ${n}`, hole: (n) => `Sink the ball ${n} times`, peg: (n) => `Touch pins ${n} times`, lanes: (n) => `Light all letters: ${n}`, brick: (n) => `Break ${n} bricks`, core: (n) => `Hit the core ${n} times`, port: (n) => `Teleport ${n} times`, cross: (n) => `Pass the middle door: ${n}`, up: (n) => `Take a lift up: ${n}`, magnet: (n) => `Get bent by magnets: ${n}`, lock: (n) => `Lock balls: ${n}`, multi: (n) => `Free three balls: ${n}` },
  keys: '{left} {right} flippers, hold {pull} and let go to shoot, {push} to nudge, {eye} whole table, {pause} to pause', thumbs: 'Tap the left or right half for the flippers. With a ball in the lane, hold the right half and let go to shoot', pull: 'Hold {pull}, let go to shoot', pullTouch: 'Hold the right half, let go to shoot', push: 'Nudge', eye: 'Whole table',
  left: 'Left flipper', right: 'Right flipper', plunge: 'Shoot', pushL: 'Nudge left', pushR: 'Nudge right',
  paused: 'Paused', resume: 'Resume', again: 'Play again', swap: 'Other table', rules: 'All letters lit: points count once more. One task done: lost balls come back for a while. Two done: an extra ball in play. Nudge too hard and the table tilts, and the flippers go dead. The lit arrow points to the jackpot. Light BACK and the table saves balls at both sides and in the middle. In the cannon, a flipper fires.', leaves: 'Choose a table',
  over: 'Out of balls', clear: 'Table cleared!', task: 'Task done', tilt: 'Tilt!', saved: 'Ball saved', multi: 'Three balls!', mult: (n) => `×${n}`,
  score: 'Score', best: 'Best', record: 'New record!', balls: 'Balls left', time: 'Time', done: 'Tasks done', first: (n) => `${n} has the top score and wins!`, took: (m, s) => `${m} min ${s} s`,
};
const fr: Words = {
  intro: 'Dix flippers, tous bâtis autrement à l’intérieur. Trois missions pour réussir une table, puis on joue pour les points.', start: 'Jouer', hall: 'Tous les jeux', levels: { easy: 'Facile', normal: 'Normal', hard: 'Difficile' },
  tables: {
    home: ['Page d’accueil', 'Trois bumpers, une rampe, et un monstre qui ouvre la gueule après trois coups'],
    servers: ['Salle serveurs', 'Deux rampes se croisent, l’une bifurque, avec un ventilateur et un canon'],
    spam: ['Dossier spam', 'Une forêt de clous, cinq bacs, et une cible mobile en dessous'],
    firewall: ['Pare-feu', 'Des briques et deux gardes protègent le cœur. Percez au canon'],
    router: ['Routeur', 'Quatre portails, et une rampe qui envoie à gauche puis à droite'],
    split: ['Écran partagé', 'Deux tables étroites, une porte entre elles et une rampe par-dessus le mur'],
    loading: ['Chargement', 'Un anneau tourne, deux points gravitent autour du cœur, des plateaux à côté'],
    scroll: ['Défilement infini', 'Trois étages, un ascenseur vers le deuxième ou le dernier, et un monstre'],
    feed: ['L’algorithme', 'Trois aimants dévient la bille, entre bumpers en orbite et plateau tournant'],
    chat: ['Groupe', 'Huit bumpers, quatre batteurs. Bloquez deux billes, la troisième libère tout'],
  },
  tasks: { eat: (n) => `Nourrir le monstre : ${n}`, cannon: (n) => `Tirs de canon : ${n}`, captive: (n) => `Bille en cage : ${n}`, disc: (n) => `Plateaux tournants : ${n}`, mover: (n) => `Cibles mobiles : ${n}`, bump: (n) => `Toucher les bumpers : ${n}`, bank: (n) => `Abattre des rangées : ${n}`, target: (n) => `Toucher les cibles : ${n}`, spin: (n) => `Tours de tourniquet : ${n}`, ramp: (n) => `Monter les rampes : ${n}`, hole: (n) => `Entrer dans le trou : ${n}`, peg: (n) => `Toucher les clous : ${n}`, lanes: (n) => `Lettres au complet : ${n}`, brick: (n) => `Casser des briques : ${n}`, core: (n) => `Toucher le cœur : ${n}`, port: (n) => `Se téléporter : ${n}`, cross: (n) => `Porte du milieu : ${n}`, up: (n) => `Prendre l’ascenseur : ${n}`, magnet: (n) => `Dévié par les aimants : ${n}`, lock: (n) => `Bloquer des billes : ${n}`, multi: (n) => `Libérer trois billes : ${n}` },
  keys: '{left} {right} batteurs, maintenir {pull} puis lâcher pour lancer, {push} secouer, {eye} table entière, {pause} pause', thumbs: 'Touchez la moitié gauche ou droite pour les batteurs. Bille dans le couloir : maintenez à droite et lâchez', pull: 'Maintenez {pull} et lâchez', pullTouch: 'Maintenez à droite et lâchez', push: 'Secouer', eye: 'Table entière',
  left: 'Batteur gauche', right: 'Batteur droit', plunge: 'Lancer', pushL: 'Secouer à gauche', pushR: 'Secouer à droite',
  paused: 'Pause', resume: 'Reprendre', again: 'Rejouer', swap: 'Autre table', rules: 'Toutes les lettres allumées : le multiplicateur monte. Une mission faite : les billes perdues reviennent un moment. Deux : une bille de plus en jeu. Trop secouer fait tilt, et les batteurs s’arrêtent. La flèche allumée mène au jackpot. BACK allumé : la table sauve les billes des deux côtés et au milieu. Dans le canon, un batteur tire.', leaves: 'Choisir une table',
  over: 'Plus de billes', clear: 'Table réussie !', task: 'Mission faite', tilt: 'Tilt !', saved: 'Bille sauvée', multi: 'Trois billes !', mult: (n) => `×${n}`,
  score: 'Score', best: 'Record', record: 'Nouveau record !', balls: 'Billes restantes', time: 'Durée', done: 'Missions faites', first: (n) => `${n} a le meilleur score et gagne !`, took: (m, s) => `${m} min ${s} s`,
};
const de: Words = {
  intro: 'Zehn Flippertische, jeder innen anders gebaut. Drei Aufgaben schaffen einen Tisch, danach geht es um Punkte.', start: 'Los', hall: 'Alle Spiele', levels: { easy: 'Leicht', normal: 'Normal', hard: 'Schwer' },
  tables: {
    home: ['Startseite', 'Drei Bumper, eine Rampe und ein Monster, das nach drei Treffern das Maul öffnet'],
    servers: ['Serverraum', 'Zwei Rampen kreuzen sich, eine gabelt sich, dazwischen Lüfter und Kanone'],
    spam: ['Spamordner', 'Ein Wald aus Stiften über fünf Fächern, darunter ein bewegliches Ziel'],
    firewall: ['Firewall', 'Ziegel und zwei kreisende Wachen schützen den Kern. Die Kanone bricht durch'],
    router: ['Router', 'Vier Portale und eine Rampe, die abwechselnd nach links und rechts führt'],
    split: ['Split-Screen', 'Zwei schmale Tische, eine Tür dazwischen und eine Rampe über die Wand'],
    loading: ['Lädt', 'Ein Ring dreht sich, zwei Punkte umkreisen den Kern, daneben Drehteller'],
    scroll: ['Endlos scrollen', 'Drei Etagen, ein Aufzug abwechselnd in die zweite und oberste, und ein Monster'],
    feed: ['Der Algorithmus', 'Drei Magnete lenken die Kugel um, dazu kreisende Bumper und ein Drehteller'],
    chat: ['Gruppenchat', 'Acht Bumper, vier Flipper. Zwei Kugeln sperren, die dritte befreit alle'],
  },
  tasks: { eat: (n) => `Monster füttern: ${n}`, cannon: (n) => `Kanone abfeuern: ${n}`, captive: (n) => `Käfigkugel treffen: ${n}`, disc: (n) => `Auf Drehteller rollen: ${n}`, mover: (n) => `Bewegte Ziele: ${n}`, bump: (n) => `Bumper treffen: ${n}`, bank: (n) => `Reihen abräumen: ${n}`, target: (n) => `Ziele treffen: ${n}`, spin: (n) => `Drehtor drehen: ${n}`, ramp: (n) => `Rampen hochfahren: ${n}`, hole: (n) => `Ins Loch treffen: ${n}`, peg: (n) => `Stifte berühren: ${n}`, lanes: (n) => `Alle Buchstaben an: ${n}`, brick: (n) => `Ziegel zerbrechen: ${n}`, core: (n) => `Kern treffen: ${n}`, port: (n) => `Teleportieren: ${n}`, cross: (n) => `Durch die Mitteltür: ${n}`, up: (n) => `Aufzug nehmen: ${n}`, magnet: (n) => `Magnete lenken um: ${n}`, lock: (n) => `Kugeln sperren: ${n}`, multi: (n) => `Drei Kugeln frei: ${n}` },
  keys: '{left} {right} Flipper, {pull} halten und loslassen zum Abschuss, {push} rütteln, {eye} ganzer Tisch, {pause} Pause', thumbs: 'Linke oder rechte Hälfte antippen für die Flipper. Liegt eine Kugel in der Bahn: rechts halten und loslassen', pull: '{pull} halten, dann loslassen', pullTouch: 'Rechts halten, dann loslassen', push: 'Rütteln', eye: 'Ganzer Tisch',
  left: 'Linker Flipper', right: 'Rechter Flipper', plunge: 'Abschuss', pushL: 'Nach links rütteln', pushR: 'Nach rechts rütteln',
  paused: 'Pause', resume: 'Weiter', again: 'Noch einmal', swap: 'Anderer Tisch', rules: 'Alle Buchstaben an: Punkte zählen einmal mehr. Eine Aufgabe fertig: verlorene Kugeln kommen eine Weile zurück. Zwei: eine Kugel mehr im Spiel. Wer zu stark rüttelt, löst Tilt aus, dann stehen die Flipper still. Der helle Pfeil zeigt zum Jackpot. Leuchtet BACK, rettet der Tisch Kugeln an beiden Seiten und in der Mitte. In der Kanone schießt ein Flipper.', leaves: 'Tisch wählen',
  over: 'Keine Kugeln mehr', clear: 'Tisch geschafft!', task: 'Aufgabe fertig', tilt: 'Tilt!', saved: 'Kugel gerettet', multi: 'Drei Kugeln!', mult: (n) => `×${n}`,
  score: 'Punkte', best: 'Rekord', record: 'Neuer Rekord!', balls: 'Kugeln übrig', time: 'Zeit', done: 'Aufgaben fertig', first: (n) => `${n} hat die meisten Punkte und gewinnt!`, took: (m, s) => `${m} min ${s} s`,
};
const pt: Words = {
  intro: 'Dez mesas de pinball, cada uma diferente por dentro. Três tarefas vencem a mesa, depois é jogar por pontos.', start: 'Jogar', hall: 'Todos os jogos', levels: { easy: 'Fácil', normal: 'Normal', hard: 'Difícil' },
  tables: {
    home: ['Página inicial', 'Três bumpers, uma rampa e um monstro que abre a boca depois de três golpes'],
    servers: ['Sala de servidores', 'Duas rampas se cruzam e uma se divide, com ventilador e canhão no meio'],
    spam: ['Caixa de spam', 'Uma floresta de pinos sobre cinco bandejas, com um alvo móvel embaixo'],
    firewall: ['Firewall', 'Tijolos e dois guardas protegem o núcleo. Abra caminho com o canhão'],
    router: ['Roteador', 'Quatro portais e uma rampa que manda para a esquerda e a direita'],
    split: ['Tela dividida', 'Duas mesas estreitas com uma porta no meio e uma rampa por cima do muro'],
    loading: ['Carregando', 'Um anel gira, dois pontos orbitam o núcleo, e há pratos giratórios ao lado'],
    scroll: ['Rolagem infinita', 'Três andares, um elevador que alterna entre o segundo e o último, e um monstro'],
    feed: ['O algoritmo', 'Três ímãs entortam o caminho, entre bumpers em órbita e um prato giratório'],
    chat: ['Conversa em grupo', 'Oito bumpers, quatro flippers. Prenda duas bolas e a terceira solta todas'],
  },
  tasks: { eat: (n) => `Alimentar o monstro: ${n}`, cannon: (n) => `Tiros de canhão: ${n}`, captive: (n) => `Bola na gaiola: ${n}`, disc: (n) => `Pratos giratórios: ${n}`, mover: (n) => `Alvos móveis: ${n}`, bump: (n) => `Acertar bumpers: ${n}`, bank: (n) => `Filas derrubadas: ${n}`, target: (n) => `Acertar alvos: ${n}`, spin: (n) => `Voltas da roleta: ${n}`, ramp: (n) => `Subir as rampas: ${n}`, hole: (n) => `Cair no buraco: ${n}`, peg: (n) => `Tocar nos pinos: ${n}`, lanes: (n) => `Letras completas: ${n}`, brick: (n) => `Quebrar tijolos: ${n}`, core: (n) => `Acertar o núcleo: ${n}`, port: (n) => `Teleportar: ${n}`, cross: (n) => `Porta do meio: ${n}`, up: (n) => `Pegar o elevador: ${n}`, magnet: (n) => `Desvio dos ímãs: ${n}`, lock: (n) => `Prender bolas: ${n}`, multi: (n) => `Soltar três bolas: ${n}` },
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
export const name = lang === 'zh' ? NAME.zh : NAME.other;
/** The same task where the number stands beside it. */
export const short = (tag: Tag, n: number): string => T.tasks[tag]!(n).replace(/\s*:?\s*\d+(\s*(次|圈|块|times)$)?/, '');
/** Numbers as they are written there. */
export const count = (n: number): string => n.toLocaleString({ zh: 'en', en: 'en', fr: 'fr', de: 'de', pt: 'pt-BR' }[lang]);
