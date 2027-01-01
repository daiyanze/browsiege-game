// Every word of the football match, in the five languages of the website. The page's own `lang` picks one.
import type { AnimalId } from './data';
import type { SetKind } from './sim';

/** What the game is called everywhere but in Chinese. It is written here and nowhere else in the game. */
const TITLE = 'Into the Net';

/** What stands in [ ] is a key. */
type Pair = [keys: string, touch: string];
export interface Words {
  title: string; intro: string; loading: string;
  team: [string, string]; names: Record<AnimalId, string>;
  set: Record<SetKind, string>; mind: [string, string, string]; levels: [string, string, string]; minutes(n: number): string;
  goal: string; own: string; foul: string; yellow: string; red: string; offside: string; half: string; over: string;
  saved(who: string): string; post: string; miss: string; replay: string;
  right: string; left: string; won: string; lost: string; draw: string;
  /** What to press when a set piece is the player's: with keys, and with thumbs. */
  how: Record<SetKind, Pair>;
  first: Pair;
  stats: string[];
  /** The buttons for thumbs, with the ball and without. As short as can be: they are round. */
  buttons: Record<'shoot' | 'pass' | 'through' | 'lob' | 'sprint', [string, string]>;
  formation: string; difficulty: string; length: string; tactics: string; tactic: string;
  /** The table of keys: with the ball, without it, and what both share. */
  withBall: string; without: string;
  k: Record<'pass' | 'through' | 'press' | 'slide' | 'lob' | 'shoot' | 'swap' | 'help' | 'run' | 'sprint' | 'mute', string>;
  hints: [string, string, string, string];
  start: string; paused: string; resume: string; restart: string; again: string; other: string; hall: string;
  turn: string; turnWhy: string; upright: string;
}

const zh: Words = {
  title: '进网', intro: '11 对 11，上下半场。你带蓝色的标签队，电脑带红色的窗口队。', loading: '正在进场…',
  team: ['标签队', '窗口队'],
  names: {
    gorilla: '大猩猩', croc: '鳄鱼', elephant: '大象', turtle: '乌龟', beaver: '河狸', fox: '狐狸', badger: '蜜獾', octopus: '章鱼', squirrel: '松鼠', kangaroo: '袋鼠', rabbit: '兔子',
    panda: '熊猫', pig: '小猪', lion: '狮子', llama: '羊驼', goat: '山羊', raccoon: '浣熊', shark: '鲨鱼', rooster: '公鸡', penguin: '企鹅', hamster: '仓鼠', frog: '青蛙',
  },
  set: { kickoff: '开球', throw: '界外球', goalkick: '球门球', corner: '角球', free: '任意球', penalty: '点球' },
  mind: ['防守', '均衡', '进攻'], levels: ['轻松', '普通', '难'], minutes: (n) => `${n} 分钟`,
  goal: '进球了！', own: '（乌龙球）', foul: '犯规', yellow: '黄牌', red: '红牌罚下', offside: '越位', half: '中场休息', over: '比赛结束',
  saved: (who) => `${who}扑出去了！`, post: '打中门框！', miss: '踢偏了', replay: '回放',
  right: '向右进攻 →', left: '← 向左进攻', won: '赢了！', lost: '输了', draw: '踢平了',
  how: {
    kickoff: ['按 [S] 传球开球', '按“传球”开球'], throw: ['[方向键]选人，按 [S] 掷球', '推摇杆选人，按“传球”掷球'], goalkick: ['[S] 短传，按住 [A] 开大脚', '“传球”短传，按住“长传”开大脚'],
    corner: ['按住 [A] 传到门前，[S] 短传', '按住“长传”传到门前'], free: ['离门近时按住 [D] 射门，[S] 传球', '离门近时按住“射门”，或者“传球”'], penalty: ['按住上或下选边，再按 [D] 射门', '推摇杆选边，再按“射门”'],
  },
  first: ['[方向键]跑，[S] 传球，按住 [D] 射门。没球时 [S] 逼抢，[A] 铲球，[Q] 换人', '左手推着跑，右手传球和射门。没球时按键会变成抢球'],
  stats: ['控球', '射门', '射正', '传球成功', '扑救', '角球', '犯规', '越位', '黄牌 / 红牌'],
  buttons: { shoot: ['射门', '叫人抢'], pass: ['传球', '逼抢'], through: ['直塞', '换人'], lob: ['长传', '铲球'], sprint: ['冲刺', '冲刺'] },
  formation: '阵型', difficulty: '难度', length: '每半场', tactics: '打法', tactic: '1 防守　2 均衡　3 进攻',
  withBall: '有球', without: '没球',
  k: { pass: '短传', through: '直塞', press: '按住逼抢', slide: '铲球', lob: '长传', shoot: '射门，按住蓄力', swap: '换人', help: '按住叫队友抢', run: '跑动', sprint: '冲刺', mute: '静音' },
  hints: ['射门和长传按住蓄力，太久会踢高', '传完接着跑，就能要回来', '射门时推上或推下，选球门的边', '没球时按住“逼抢”会自己贴上去'],
  start: '开球', paused: '暂停', resume: '继续', restart: '重新开始', again: '再踢一场', other: '换阵型', hall: '全部游戏',
  turn: '把手机横过来', turnWhy: '横着能看到更多球场，按键也不挡人。', upright: '就这样竖着踢',
};

const en: Words = {
  title: TITLE, intro: '11 against 11, two halves. You lead the blue Tabs, the computer leads the red Popups.', loading: 'Walking onto the pitch…',
  team: ['Tabs', 'Popups'],
  names: {
    gorilla: 'Gorilla', croc: 'Crocodile', elephant: 'Elephant', turtle: 'Turtle', beaver: 'Beaver', fox: 'Fox', badger: 'Honey badger', octopus: 'Octopus', squirrel: 'Squirrel', kangaroo: 'Kangaroo', rabbit: 'Rabbit',
    panda: 'Panda', pig: 'Piggy', lion: 'Lion', llama: 'Alpaca', goat: 'Goat', raccoon: 'Raccoon', shark: 'Shark', rooster: 'Rooster', penguin: 'Penguin', hamster: 'Hamster', frog: 'Frog',
  },
  set: { kickoff: 'Kick-off', throw: 'Throw-in', goalkick: 'Goal kick', corner: 'Corner', free: 'Free kick', penalty: 'Penalty' },
  mind: ['Defend', 'Balanced', 'Attack'], levels: ['Easy', 'Normal', 'Hard'], minutes: (n) => `${n} min`,
  goal: 'Goal!', own: ' (own goal)', foul: 'Foul', yellow: 'Yellow card', red: 'Red card', offside: 'Offside', half: 'Half-time', over: 'Full time',
  saved: (who) => `${who} saves!`, post: 'Off the woodwork!', miss: 'Wide!', replay: 'Replay',
  right: 'Attack this way →', left: '← Attack this way', won: 'You won!', lost: 'You lost', draw: 'A draw',
  how: {
    kickoff: ['Press [S] to pass and kick off', 'Tap Pass to kick off'], throw: ['Aim with [the arrows], press [S] to throw', 'Aim with the stick, tap Pass to throw'], goalkick: ['[S] plays it short, hold [A] to go long', 'Pass plays it short, hold Lob to go long'],
    corner: ['Hold [A] to cross it, [S] plays it short', 'Hold Lob to cross it'], free: ['Close to goal hold [D] to shoot, [S] passes', 'Close to goal hold Shoot, or tap Pass'], penalty: ['Hold up or down to pick a side, then [D]', 'Push the stick to pick a side, then Shoot'],
  },
  first: ['[Arrows] run, [S] passes, hold [D] to shoot. Without the ball: [S] press, [A] slide, [Q] switch', 'Left thumb runs, right thumb plays the ball. Without it, the buttons win it back'],
  stats: ['Possession', 'Shots', 'On target', 'Passes completed', 'Saves', 'Corners', 'Fouls', 'Offsides', 'Yellow / red cards'],
  buttons: { shoot: ['Shoot', 'Help'], pass: ['Pass', 'Press'], through: ['Through', 'Switch'], lob: ['Lob', 'Slide'], sprint: ['Sprint', 'Sprint'] },
  formation: 'Formation', difficulty: 'Difficulty', length: 'Each half', tactics: 'Tactics', tactic: '1 defend · 2 balanced · 3 attack',
  withBall: 'With the ball', without: 'Without it',
  k: { pass: 'pass', through: 'through ball', press: 'hold to press', slide: 'slide', lob: 'lob', shoot: 'shoot, hold for power', swap: 'switch', help: 'hold: team presses', run: 'run', sprint: 'sprint', mute: 'sound off' },
  hints: ['Hold Shoot and Lob for power. Too long goes over', 'Pass, keep running and get it back', 'Push up or down as you shoot to pick a corner', 'Without the ball, hold Press to close in'],
  start: 'Kick off', paused: 'Paused', resume: 'Resume', restart: 'Start over', again: 'Play again', other: 'Change formation', hall: 'All games',
  turn: 'Turn your phone sideways', turnWhy: 'You see more of the pitch, and the buttons hide less of it.', upright: 'Play upright anyway',
};

const fr: Words = {
  title: TITLE, intro: 'À 11 contre 11, en deux mi-temps. À vous les Onglets bleus, à l’ordinateur les Pop-ups rouges.', loading: 'Entrée sur le terrain…',
  team: ['Onglets', 'Pop-ups'],
  names: {
    gorilla: 'Gorille', croc: 'Crocodile', elephant: 'Éléphant', turtle: 'Tortue', beaver: 'Castor', fox: 'Renard', badger: 'Ratel', octopus: 'Pieuvre', squirrel: 'Écureuil', kangaroo: 'Kangourou', rabbit: 'Lapin',
    panda: 'Panda', pig: 'Cochon', lion: 'Lion', llama: 'Alpaga', goat: 'Bouc', raccoon: 'Raton laveur', shark: 'Requin', rooster: 'Coq', penguin: 'Manchot', hamster: 'Hamster', frog: 'Grenouille',
  },
  set: { kickoff: 'Coup d’envoi', throw: 'Touche', goalkick: 'Six mètres', corner: 'Corner', free: 'Coup franc', penalty: 'Penalty' },
  mind: ['Défense', 'Équilibre', 'Attaque'], levels: ['Facile', 'Normal', 'Difficile'], minutes: (n) => `${n} min`,
  goal: 'But !', own: ' (contre son camp)', foul: 'Faute', yellow: 'Carton jaune', red: 'Carton rouge', offside: 'Hors-jeu', half: 'Mi-temps', over: 'Fin du match',
  saved: (who) => `Arrêt : ${who} !`, post: 'Sur le montant !', miss: 'À côté !', replay: 'Ralenti',
  right: 'Attaquez par ici →', left: '← Attaquez par ici', won: 'Gagné !', lost: 'Perdu', draw: 'Match nul',
  how: {
    kickoff: ['[S] pour passer et engager', '« Passe » pour engager'], throw: ['Visez avec [les flèches], [S] pour lancer', 'Visez avec le stick, « Passe » pour lancer'], goalkick: ['[S] joue court, maintenez [A] pour dégager', '« Passe » joue court, maintenez « Long »'],
    corner: ['Maintenez [A] pour centrer, [S] joue court', 'Maintenez « Long » pour centrer'], free: ['Près du but, maintenez [D] pour tirer, [S] passe', 'Près du but, maintenez « Tir », ou « Passe »'], penalty: ['Haut ou bas pour choisir le côté, puis [D]', 'Stick pour choisir le côté, puis « Tir »'],
  },
  first: ['[Flèches] : courir, [S] : passe, [D] maintenu : tir. Sans ballon, [S] : presser, [A] : tacle, [Q] : changer', 'Pouce gauche pour courir, pouce droit pour jouer. Sans ballon, les boutons servent à le reprendre'],
  stats: ['Possession', 'Tirs', 'Tirs cadrés', 'Passes réussies', 'Arrêts', 'Corners', 'Fautes', 'Hors-jeu', 'Cartons jaunes / rouges'],
  buttons: { shoot: ['Tir', 'Aide'], pass: ['Passe', 'Presser'], through: ['Prof.', 'Changer'], lob: ['Long', 'Tacle'], sprint: ['Sprint', 'Sprint'] },
  formation: 'Système', difficulty: 'Difficulté', length: 'Mi-temps', tactics: 'Tactique', tactic: '1 défense · 2 équilibre · 3 attaque',
  withBall: 'Avec le ballon', without: 'Sans le ballon',
  k: { pass: 'passe', through: 'en profondeur', press: 'maintenir : presser', slide: 'tacle', lob: 'long', shoot: 'tir, maintenir : force', swap: 'changer', help: 'maintenir : aide', run: 'courir', sprint: 'sprint', mute: 'couper le son' },
  hints: ['Maintenez « Tir » ou « Long » pour la force. Trop, c’est au-dessus', 'Passez, continuez à courir et redemandez-la', 'Poussez vers le haut ou le bas en tirant pour choisir le côté', 'Sans ballon, maintenez « Presser » pour vous rapprocher'],
  start: 'Coup d’envoi', paused: 'Pause', resume: 'Reprendre', restart: 'Recommencer', again: 'Rejouer', other: 'Changer de système', hall: 'Tous les jeux',
  turn: 'Tournez le téléphone', turnWhy: 'À l’horizontale, on voit mieux le terrain et les boutons gênent moins.', upright: 'Jouer à la verticale',
};

const de: Words = {
  title: TITLE, intro: '11 gegen 11, zwei Halbzeiten. Du führst die blauen Tabs, der Computer die roten Popups.', loading: 'Einlauf der Teams …',
  team: ['Tabs', 'Popups'],
  names: {
    gorilla: 'Gorilla', croc: 'Krokodil', elephant: 'Elefant', turtle: 'Schildkröte', beaver: 'Biber', fox: 'Fuchs', badger: 'Honigdachs', octopus: 'Krake', squirrel: 'Eichhörnchen', kangaroo: 'Känguru', rabbit: 'Hase',
    panda: 'Panda', pig: 'Schweinchen', lion: 'Löwe', llama: 'Alpaka', goat: 'Ziegenbock', raccoon: 'Waschbär', shark: 'Hai', rooster: 'Hahn', penguin: 'Pinguin', hamster: 'Hamster', frog: 'Frosch',
  },
  set: { kickoff: 'Anstoß', throw: 'Einwurf', goalkick: 'Abstoß', corner: 'Ecke', free: 'Freistoß', penalty: 'Elfmeter' },
  mind: ['Defensiv', 'Normal', 'Offensiv'], levels: ['Leicht', 'Normal', 'Schwer'], minutes: (n) => `${n} Min.`,
  goal: 'Tor!', own: ' (Eigentor)', foul: 'Foul', yellow: 'Gelbe Karte', red: 'Rote Karte', offside: 'Abseits', half: 'Halbzeit', over: 'Abpfiff',
  saved: (who) => `${who} hält!`, post: 'Aluminium!', miss: 'Vorbei!', replay: 'Zeitlupe',
  right: 'Angriff hier lang →', left: '← Angriff hier lang', won: 'Gewonnen!', lost: 'Verloren', draw: 'Unentschieden',
  how: {
    kickoff: ['[S] zum Anstoß', '„Pass“ zum Anstoß'], throw: ['Mit [den Pfeilen] zielen, [S] wirft ein', 'Mit dem Stick zielen, „Pass“ wirft ein'], goalkick: ['[S] spielt kurz, [A] halten für weit', '„Pass“ spielt kurz, „Hoch“ halten für weit'],
    corner: ['[A] halten zum Flanken, [S] spielt kurz', '„Hoch“ halten zum Flanken'], free: ['Nah am Tor [D] halten zum Schuss, [S] passt', 'Nah am Tor „Schuss“ halten, oder „Pass“'], penalty: ['Hoch oder runter wählt die Ecke, dann [D]', 'Stick wählt die Ecke, dann „Schuss“'],
  },
  first: ['[Pfeile] laufen, [S] passt, [D] halten schießt. Ohne Ball: [S] Druck, [A] Grätsche, [Q] Wechsel', 'Linker Daumen läuft, rechter spielt. Ohne Ball holen die Tasten ihn zurück'],
  stats: ['Ballbesitz', 'Schüsse', 'Aufs Tor', 'Angekommene Pässe', 'Paraden', 'Ecken', 'Fouls', 'Abseits', 'Gelbe / Rote Karten'],
  buttons: { shoot: ['Schuss', 'Hilfe'], pass: ['Pass', 'Druck'], through: ['Steil', 'Wechsel'], lob: ['Hoch', 'Grätsche'], sprint: ['Sprint', 'Sprint'] },
  formation: 'Formation', difficulty: 'Stufe', length: 'Halbzeit', tactics: 'Taktik', tactic: '1 defensiv · 2 normal · 3 offensiv',
  withBall: 'Mit Ball', without: 'Ohne Ball',
  k: { pass: 'Pass', through: 'Steilpass', press: 'halten: Druck', slide: 'Grätsche', lob: 'hoher Ball', shoot: 'Schuss, halten: Kraft', swap: 'Wechsel', help: 'halten: Team hilft', run: 'laufen', sprint: 'Sprint', mute: 'Ton aus' },
  hints: ['„Schuss“ und „Hoch“ halten für mehr Kraft. Zu lange geht drüber', 'Passen, weiterlaufen und den Ball zurückbekommen', 'Beim Schuss hoch oder runter drücken wählt die Ecke', 'Ohne Ball „Druck“ halten, um heranzurücken'],
  start: 'Anstoß', paused: 'Pause', resume: 'Weiter', restart: 'Neu starten', again: 'Noch einmal', other: 'Formation ändern', hall: 'Alle Spiele',
  turn: 'Dreh dein Handy quer', turnWhy: 'So siehst du mehr vom Platz, und die Tasten verdecken weniger.', upright: 'Trotzdem hochkant spielen',
};

const pt: Words = {
  title: TITLE, intro: '11 contra 11, em dois tempos. Você comanda as Abas, de azul. O computador, os Pop-ups, de vermelho.', loading: 'Entrando em campo…',
  team: ['Abas', 'Pop-ups'],
  names: {
    gorilla: 'Gorila', croc: 'Crocodilo', elephant: 'Elefante', turtle: 'Tartaruga', beaver: 'Castor', fox: 'Raposa', badger: 'Ratel', octopus: 'Polvo', squirrel: 'Esquilo', kangaroo: 'Canguru', rabbit: 'Coelho',
    panda: 'Panda', pig: 'Porquinho', lion: 'Leão', llama: 'Alpaca', goat: 'Bode', raccoon: 'Guaxinim', shark: 'Tubarão', rooster: 'Galo', penguin: 'Pinguim', hamster: 'Hamster', frog: 'Sapo',
  },
  set: { kickoff: 'Saída de bola', throw: 'Lateral', goalkick: 'Tiro de meta', corner: 'Escanteio', free: 'Falta', penalty: 'Pênalti' },
  mind: ['Defesa', 'Equilíbrio', 'Ataque'], levels: ['Fácil', 'Normal', 'Difícil'], minutes: (n) => `${n} min`,
  goal: 'Gol!', own: ' (contra)', foul: 'Falta', yellow: 'Cartão amarelo', red: 'Cartão vermelho', offside: 'Impedimento', half: 'Intervalo', over: 'Fim de jogo',
  saved: (who) => `Defesa: ${who}!`, post: 'Na trave!', miss: 'Para fora!', replay: 'Replay',
  right: 'Ataque para lá →', left: '← Ataque para lá', won: 'Vitória!', lost: 'Derrota', draw: 'Empate',
  how: {
    kickoff: ['Aperte [S] para dar a saída', 'Toque em “Passe” para dar a saída'], throw: ['Mire com [as setas], [S] cobra', 'Mire com o direcional, “Passe” cobra'], goalkick: ['[S] sai curto, segure [A] para o chutão', '“Passe” sai curto, segure “Longa” para o chutão'],
    corner: ['Segure [A] para cruzar, [S] toca curto', 'Segure “Longa” para cruzar'], free: ['Perto do gol segure [D] para chutar, [S] passa', 'Perto do gol segure “Chute”, ou “Passe”'], penalty: ['Cima ou baixo escolhe o canto, depois [D]', 'O direcional escolhe o canto, depois “Chute”'],
  },
  first: ['[Setas] correm, [S] passa, segure [D] para chutar. Sem a bola: [S] pressiona, [A] carrinho, [Q] troca', 'Polegar esquerdo corre, o direito joga. Sem a bola, os botões servem para roubá-la'],
  stats: ['Posse de bola', 'Chutes', 'No gol', 'Passes certos', 'Defesas', 'Escanteios', 'Faltas', 'Impedimentos', 'Amarelos / vermelhos'],
  buttons: { shoot: ['Chute', 'Ajuda'], pass: ['Passe', 'Pressão'], through: ['Enfiada', 'Trocar'], lob: ['Longa', 'Carrinho'], sprint: ['Correr', 'Correr'] },
  formation: 'Formação', difficulty: 'Dificuldade', length: 'Cada tempo', tactics: 'Tática', tactic: '1 defesa · 2 equilíbrio · 3 ataque',
  withBall: 'Com a bola', without: 'Sem a bola',
  k: { pass: 'passe', through: 'enfiada', press: 'segure: pressão', slide: 'carrinho', lob: 'bola longa', shoot: 'chute, segure: força', swap: 'trocar', help: 'segure: time ajuda', run: 'andar', sprint: 'correr', mute: 'sem som' },
  hints: ['Segure “Chute” e “Longa” para dar força. Demais, vai por cima', 'Passe, continue correndo e receba de volta', 'Empurre para cima ou para baixo ao chutar para escolher o canto', 'Sem a bola, segure “Pressão” para chegar junto'],
  start: 'Jogar', paused: 'Pausa', resume: 'Continuar', restart: 'Recomeçar', again: 'Jogar de novo', other: 'Mudar formação', hall: 'Todos os jogos',
  turn: 'Vire o celular de lado', turnWhy: 'Você vê mais do campo, e os botões atrapalham menos.', upright: 'Jogar em pé mesmo',
};

export const ALL = { zh, en, fr, de, pt };
export const T: Words = ALL[document.documentElement.lang.slice(0, 2).toLowerCase() as 'zh'] || en;
const BUTTONS: Record<string, string> = { S: 'south', W: 'north', A: 'west', D: 'east', Q: 'l1' };
/** The same line for a gamepad, with its buttons as `Pad.fill` wants them. Whatever else is a key are the arrows. */
export const forPad = (s: string): string => s.replace(/\[(.+?)\]/g, (_, k: string) => `{${BUTTONS[k] ?? 'lstick'}}`);
export const plain = (s: string): string => s.replace(/[[\]]/g, '');
