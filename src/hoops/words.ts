// Every word of the basketball game, in the five languages of the website. The page's own `lang` picks one.
import type { HeroId, Role, Stats } from './data';
import type { ShotKind } from './sim';

/** What the four buttons do in every situation: shoot, pass, move, guard. Empty when they do nothing. */
export type Now = 'ball' | 'out' | 'mate' | 'foe' | 'air';
type Four = [string, string, string, string];
type Shown = 'run' | 'three' | 'middle' | 'close' | 'pass' | 'steal' | 'board' | 'block';
export const STATS: (Shown & keyof Stats)[] = ['run', 'three', 'middle', 'close', 'pass', 'steal', 'board', 'block'];

export interface Words {
  title: string; intro: string;
  /** Name, and a line about it. */
  heroes: Record<HeroId, [string, string]>;
  /** Name, and what it is there for. */
  roles: Record<Role, [string, string]>;
  stats: Record<Shown, string>;
  kinds: Record<ShotKind, string>;
  levels: [string, string, string];
  play: string; paused: string; resume: string; again: string; swap: string; hall: string; soundOn: string; soundOff: string;
  keys(set: string): string; arrows: string; steer: string; mute: string; wide: string;
  /** Around names and values. */
  you(name: string): string; best(name: string): string;
  win: string; lose: string; table: [string, string, string, string, string, string, string];
  /** Shouted over the court, so short. */
  extra: string; late: string; out: string; blocked: string; stolen: string; cleared: string; uncleared: string; stuck: string; call: string; three: string; dunk: string; assist: string; huh: string;
  does: Record<Now, Four>;
  /** The same on the round buttons of a phone: one short word each. */
  short: Record<Now, Four>;
  /** The table in the pause: what a button is for with the ball, with a friend having it, and in defence. */
  when: [string, string, string]; how: [string, string, string][];
  tips: { out: string; stopped: string; open(key: string): string; near: string; mate: string; foe: string; tip: string; air: string };
}

/** The name outside of Chinese. It stands here only. */
const NAME = 'Popup Hoops';

const zh: Words = {
  title: '弹窗篮球', intro: '半场 3 对 3，打 5 分钟。你操作一名球员，两名队友由电脑帮忙。',
  heroes: {
    rabbit: ['兔子', '跑得最快，运球最稳，专门甩开人再传球。'], fox: ['狐狸', '传球最准，手也最快，最会抢断。'],
    frog: ['青蛙', '跳得高的三分手，不容易被盖。'], penguin: ['企鹅', '三分最准，站到空位就投。'],
    badger: ['蜜獾', '什么都会一点，中投最可靠。'], kangaroo: ['袋鼠', '弹跳最好，能从很远起跳灌篮。'],
    croc: ['鳄鱼', '篮下得分强，也能抢板和盖帽。'], pig: ['小猪', '近投和中投都行，跑得比别的内线快。'],
    elephant: ['大象', '力气最大，篮板最强，走得最慢。'], gorilla: ['大猩猩', '盖帽最强，谁进内线都要小心。'],
  },
  roles: {
    PG: ['控卫', '组织进攻。传出的球，队友跑着就能接。'], SG: ['分卫', '外线得分。背对篮筐方向投篮是后仰。'], SF: ['小前锋', '中距离得分。会后仰，也会灌篮。'],
    PF: ['大前锋', '篮下得分。会勾手、灌篮和卡位。'], C: ['中锋', '守篮下，抢篮板，替队友挡人。'],
  },
  stats: { run: '速度', three: '三分', middle: '中投', close: '近投', pass: '传球', steal: '抢断', board: '篮板', block: '盖帽' },
  kinds: { jump: '跳投', fade: '后仰', hook: '勾手', layup: '上篮', dunk: '灌篮' },
  levels: ['轻松', '普通', '难'],
  play: '上场', paused: '暂停', resume: '继续', again: '再来一局', swap: '换角色', hall: '返回列表', soundOn: '打开声音', soundOff: '关掉声音',
  keys: (set) => `键位：${set}`, arrows: '方向键', steer: '移动', mute: '静音', wide: '横过来能看到整个半场',
  you: (name) => `${name}（你）`, best: (name) => `本场最佳：${name}`,
  win: '蓝队赢了', lose: '红队赢了', table: ['球员', '得分', '篮板', '助攻', '抢断', '盖帽', '命中'],
  extra: '加时一分钟', late: '进攻超时', out: '出界', blocked: '盖帽！', stolen: '抢断！', cleared: '可以进攻了', uncleared: '先把球带出三分线', stuck: '已经收球，只能投或传', call: '传我！', three: '三分！', dunk: '灌篮！', assist: '助攻', huh: '？',
  does: { ball: ['投篮', '传球', '突破', '背身顶'], out: ['', '传球', '突破', '背身顶'], mate: ['', '要球', '', '挡人'], foe: ['盖帽', '抢断', '举手', '贴防'], air: ['抢板', '', '', '卡位'] },
  short: { ball: ['投', '传', '突', '顶'], out: ['投', '传', '突', '顶'], mate: ['投', '要球', '突', '挡'], foe: ['盖', '断', '举手', '防'], air: ['抢板', '传', '突', '卡位'] },
  when: ['自己拿球', '队友拿球', '防守'],
  how: [['按住投篮，轻点假动作', '', '盖帽，球弹出来时抢板'], ['传球，加方向选队友', '要球', '抢断'], ['加方向突破', '', '举手干扰投篮'], ['背身顶人', '给队友挡人', '贴身防守，抢板时卡位']],
  tips: { out: '先把球带出三分线', stopped: '已经收球，投或者传', open: (k) => `按住 ${k} 再松开就出手，轻点是假动作`, near: '朝篮筐跑着投，就是上篮或灌篮', mate: '跑到空位，再要球', foe: '站在他和篮筐之间，等他起跳再盖', tip: '跳球', air: '到橙色圈里起跳抢板' },
};

const en: Words = {
  title: NAME, intro: 'Half court, 3 on 3, five minutes. You play one animal, the computer plays your two teammates.',
  heroes: {
    rabbit: ['Rabbit', 'The fastest, with the safest dribble. Shake your guard off, then pass.'], fox: ['Fox', 'The best passer, with the quickest paws for a steal.'],
    frog: ['Frog', 'A high-jumping shooter who is hard to block.'], penguin: ['Penguin', 'The best from three. Get open and let it fly.'],
    badger: ['Honey badger', 'A bit of everything, and deadly from mid-range.'], kangaroo: ['Kangaroo', 'The highest jump: takes off for a dunk from far out.'],
    croc: ['Crocodile', 'Scores under the hoop, rebounds and blocks.'], pig: ['Piggy', 'Good close up and from mid-range, and quick for a big one.'],
    elephant: ['Elephant', 'The strongest, best on the boards, and the slowest.'], gorilla: ['Gorilla', 'The best blocker. Nobody is safe near this hoop.'],
  },
  roles: {
    PG: ['Point guard', 'Runs the attack. Teammates catch these passes at full speed.'], SG: ['Shooting guard', 'Scores from outside. Steer away from the hoop for a fadeaway.'], SF: ['Small forward', 'Scores from mid-range, with fadeaways and dunks.'],
    PF: ['Power forward', 'Scores inside with hooks and dunks, and boxes out.'], C: ['Center', 'Guards the hoop, rebounds and sets screens.'],
  },
  stats: { run: 'Speed', three: 'Threes', middle: 'Mid', close: 'Inside', pass: 'Pass', steal: 'Steal', board: 'Rebound', block: 'Block' },
  kinds: { jump: 'Jumper', fade: 'Fadeaway', hook: 'Hook', layup: 'Layup', dunk: 'Dunk' },
  levels: ['Easy', 'Normal', 'Hard'],
  play: 'Play', paused: 'Paused', resume: 'Resume', again: 'Play again', swap: 'Change player', hall: 'All games', soundOn: 'Sound on', soundOff: 'Sound off',
  keys: (set) => `Keys: ${set}`, arrows: 'Arrow keys', steer: 'move', mute: 'mute', wide: 'Turn your phone to see the whole court',
  you: (name) => `${name} (you)`, best: (name) => `Best player: ${name}`,
  win: 'Blue wins', lose: 'Red wins', table: ['Player', 'PTS', 'REB', 'AST', 'STL', 'BLK', 'FG'],
  extra: 'One more minute', late: 'Shot clock!', out: 'Out', blocked: 'Blocked!', stolen: 'Stolen!', cleared: 'Go!', uncleared: 'Take it behind the arc first', stuck: 'No more dribbling: shoot or pass', call: 'Over here!', three: 'Three!', dunk: 'Dunk!', assist: 'Assist', huh: '?',
  does: { ball: ['Shoot', 'Pass', 'Drive', 'Post up'], out: ['', 'Pass', 'Drive', 'Post up'], mate: ['', 'Call for it', '', 'Screen'], foe: ['Block', 'Steal', 'Hands up', 'Stay close'], air: ['Rebound', '', '', 'Box out'] },
  short: { ball: ['Shoot', 'Pass', 'Drive', 'Post'], out: ['Shoot', 'Pass', 'Drive', 'Post'], mate: ['Shoot', 'Call', 'Drive', 'Screen'], foe: ['Block', 'Steal', 'Hands', 'Guard'], air: ['Jump', 'Pass', 'Drive', 'Box out'] },
  when: ['You have the ball', 'A teammate has it', 'Defence'],
  how: [['Hold to shoot, tap to fake', '', 'Block, or jump for a rebound'], ['Pass; steer to pick who', 'Call for the ball', 'Steal'], ['Drive where you steer', '', 'Hands up against a shot'], ['Back your guard down', 'Screen for a teammate', 'Stay close, or box out']],
  tips: { out: 'Take the ball behind the arc first', stopped: 'No more dribbling: shoot or pass', open: (k) => `Hold ${k} to shoot, tap it to fake`, near: 'Run at the hoop and shoot for a layup or a dunk', mate: 'Get open, then call for the ball', foe: 'Stay between them and the hoop, and block once they jump', tip: 'Jump ball', air: 'Jump inside the orange ring for the rebound' },
};

const fr: Words = {
  title: NAME, intro: 'Demi-terrain, 3 contre 3, cinq minutes. Vous jouez un animal, l’ordinateur joue vos deux équipiers.',
  heroes: {
    rabbit: ['Lapin', 'Le plus rapide, avec le dribble le plus sûr. Semez votre garde, puis passez.'], fox: ['Renard', 'Le meilleur passeur, et les pattes les plus vives pour intercepter.'],
    frog: ['Grenouille', 'Tireuse au grand saut, difficile à contrer.'], penguin: ['Manchot', 'Le meilleur à trois points. Démarquez-vous et tirez.'],
    badger: ['Ratel', 'Sait tout faire, redoutable à mi-distance.'], kangaroo: ['Kangourou', 'Le plus grand saut : s’envole de loin pour dunker.'],
    croc: ['Crocodile', 'Marque sous le panier, prend des rebonds et contre.'], pig: ['Cochon', 'Bon de près et à mi-distance, et vif pour un intérieur.'],
    elephant: ['Éléphant', 'Le plus fort, roi du rebond, et le plus lent.'], gorilla: ['Gorille', 'Le meilleur contreur. Près de ce panier, gare à vous.'],
  },
  roles: {
    PG: ['Meneur', 'Dirige l’attaque. Ses passes s’attrapent en pleine course.'], SG: ['Arrière', 'Marque de loin. Tirez en vous éloignant du panier pour un tir en recul.'], SF: ['Ailier', 'Marque à mi-distance, avec tirs en recul et dunks.'],
    PF: ['Ailier fort', 'Marque à l’intérieur, bras roulé ou dunk, et fait barrage au rebond.'], C: ['Pivot', 'Garde le panier, prend les rebonds et pose des écrans.'],
  },
  stats: { run: 'Vitesse', three: '3 points', middle: 'Mi-dist.', close: 'Près', pass: 'Passe', steal: 'Intercep.', board: 'Rebond', block: 'Contre' },
  kinds: { jump: 'Tir', fade: 'Tir en recul', hook: 'Bras roulé', layup: 'Double-pas', dunk: 'Dunk' },
  levels: ['Facile', 'Normal', 'Difficile'],
  play: 'Jouer', paused: 'Pause', resume: 'Reprendre', again: 'Rejouer', swap: 'Changer de joueur', hall: 'Tous les jeux', soundOn: 'Activer le son', soundOff: 'Couper le son',
  keys: (set) => `Touches : ${set}`, arrows: 'Flèches', steer: 'bouger', mute: 'couper le son', wide: 'Tournez le téléphone pour voir tout le terrain',
  you: (name) => `${name} (vous)`, best: (name) => `Meilleur joueur : ${name}`,
  win: 'Les bleus gagnent', lose: 'Les rouges gagnent', table: ['Joueur', 'PTS', 'REB', 'PD', 'INT', 'CTR', 'TIRS'],
  extra: 'Encore une minute', late: 'Temps écoulé !', out: 'Sortie', blocked: 'Contré !', stolen: 'Intercepté !', cleared: 'À l’attaque !', uncleared: 'D’abord derrière la ligne à 3 points', stuck: 'Dribble fini : tir ou passe', call: 'Par ici !', three: 'Trois points !', dunk: 'Dunk !', assist: 'Passe décisive', huh: '?',
  does: { ball: ['Tirer', 'Passer', 'Percer', 'Dos au panier'], out: ['', 'Passer', 'Percer', 'Dos au panier'], mate: ['', 'Demander', '', 'Écran'], foe: ['Contrer', 'Intercepter', 'Mains en l’air', 'Coller'], air: ['Rebond', '', '', 'Barrage'] },
  short: { ball: ['Tir', 'Passe', 'Percer', 'Dos'], out: ['Tir', 'Passe', 'Percer', 'Dos'], mate: ['Tir', 'Appel', 'Percer', 'Écran'], foe: ['Contre', 'Voler', 'Mains', 'Coller'], air: ['Sauter', 'Passe', 'Percer', 'Barrer'] },
  when: ['Vous avez le ballon', 'Un équipier l’a', 'Défense'],
  how: [['Maintenir : tir, toucher : feinte', '', 'Contre, ou saut au rebond'], ['Passe, dirigez pour choisir', 'Demander le ballon', 'Interception'], ['Percer là où vous dirigez', '', 'Mains en l’air contre un tir'], ['Reculer sur le défenseur', 'Écran pour un équipier', 'Coller, ou barrage au rebond']],
  tips: { out: 'Sortez d’abord derrière la ligne à 3 points', stopped: 'Dribble fini : tirez ou passez', open: (k) => `Maintenez ${k} pour tirer, touchez pour feinter`, near: 'Courez vers le panier et tirez : double-pas ou dunk', mate: 'Démarquez-vous, puis demandez le ballon', foe: 'Restez entre lui et le panier, contrez quand il saute', tip: 'Entre-deux', air: 'Sautez dans le cercle orange pour le rebond' },
};

const de: Words = {
  title: NAME, intro: 'Halbes Feld, 3 gegen 3, fünf Minuten. Du spielst ein Tier, der Computer spielt deine zwei Mitspieler.',
  heroes: {
    rabbit: ['Hase', 'Am schnellsten und mit dem sichersten Dribbling. Häng alle ab, dann pass.'], fox: ['Fuchs', 'Passt am besten und hat die flinksten Pfoten beim Ballklau.'],
    frog: ['Frosch', 'Werfer mit hohem Sprung, schwer zu blocken.'], penguin: ['Pinguin', 'Der beste Dreierwerfer. Lauf dich frei und wirf.'],
    badger: ['Honigdachs', 'Kann von allem etwas, stark aus der Halbdistanz.'], kangaroo: ['Känguru', 'Springt am höchsten und hebt von weit draußen zum Dunk ab.'],
    croc: ['Krokodil', 'Punktet unterm Korb, holt Rebounds und blockt.'], pig: ['Schwein', 'Trifft nah und aus der Halbdistanz, flink für einen Großen.'],
    elephant: ['Elefant', 'Am stärksten, holt die meisten Rebounds, läuft am langsamsten.'], gorilla: ['Gorilla', 'Der beste Blocker. An diesem Korb ist niemand sicher.'],
  },
  roles: {
    PG: ['Aufbau', 'Lenkt den Angriff. Diese Pässe fängt man im vollen Lauf.'], SG: ['Werfer', 'Punktet von außen. Lenk vom Korb weg für einen Wurf im Rückfallen.'], SF: ['Flügel', 'Punktet aus der Halbdistanz, im Rückfallen und mit Dunks.'],
    PF: ['Großer Flügel', 'Punktet innen mit Hakenwurf und Dunk und boxt aus.'], C: ['Center', 'Bewacht den Korb, holt Rebounds und stellt Blöcke.'],
  },
  stats: { run: 'Tempo', three: 'Dreier', middle: 'Mitte', close: 'Nah', pass: 'Pass', steal: 'Klauen', board: 'Rebound', block: 'Block' },
  kinds: { jump: 'Wurf', fade: 'Rückfaller', hook: 'Hakenwurf', layup: 'Korbleger', dunk: 'Dunk' },
  levels: ['Leicht', 'Normal', 'Schwer'],
  play: 'Spielen', paused: 'Pause', resume: 'Weiter', again: 'Noch einmal', swap: 'Tier wechseln', hall: 'Alle Spiele', soundOn: 'Ton an', soundOff: 'Ton aus',
  keys: (set) => `Tasten: ${set}`, arrows: 'Pfeiltasten', steer: 'laufen', mute: 'Ton aus', wide: 'Dreh das Handy, um das ganze Feld zu sehen',
  you: (name) => `${name} (du)`, best: (name) => `Bester Spieler: ${name}`,
  win: 'Blau gewinnt', lose: 'Rot gewinnt', table: ['Spieler', 'PKT', 'REB', 'AST', 'STL', 'BLK', 'FG'],
  extra: 'Noch eine Minute', late: 'Zeit abgelaufen!', out: 'Aus', blocked: 'Geblockt!', stolen: 'Geklaut!', cleared: 'Los!', uncleared: 'Erst hinter die Dreierlinie', stuck: 'Dribbling vorbei: Wurf oder Pass', call: 'Hierher!', three: 'Dreier!', dunk: 'Dunk!', assist: 'Vorlage', huh: '?',
  does: { ball: ['Werfen', 'Passen', 'Durchziehen', 'Rücken zum Korb'], out: ['', 'Passen', 'Durchziehen', 'Rücken zum Korb'], mate: ['', 'Ball fordern', '', 'Block stellen'], foe: ['Blocken', 'Klauen', 'Hände hoch', 'Eng decken'], air: ['Rebound', '', '', 'Ausboxen'] },
  short: { ball: ['Wurf', 'Pass', 'Zug', 'Rücken'], out: ['Wurf', 'Pass', 'Zug', 'Rücken'], mate: ['Wurf', 'Rufen', 'Zug', 'Stellen'], foe: ['Block', 'Klauen', 'Hände', 'Decken'], air: ['Sprung', 'Pass', 'Zug', 'Boxen'] },
  when: ['Du hast den Ball', 'Ein Mitspieler hat ihn', 'Abwehr'],
  how: [['Halten: Wurf, tippen: Finte', '', 'Blocken oder Rebound'], ['Pass, lenk zum Mitspieler', 'Ball fordern', 'Ball klauen'], ['Durchziehen, wohin du lenkst', '', 'Hände hoch gegen den Wurf'], ['Mit dem Rücken schieben', 'Block für Mitspieler', 'Eng decken oder ausboxen']],
  tips: { out: 'Bring den Ball erst hinter die Dreierlinie', stopped: 'Dribbling vorbei: wirf oder pass', open: (k) => `${k} halten zum Werfen, antippen zum Täuschen`, near: 'Lauf zum Korb und wirf: Korbleger oder Dunk', mate: 'Lauf dich frei, dann fordere den Ball', foe: 'Bleib zwischen Gegner und Korb, blocke erst beim Absprung', tip: 'Sprungball', air: 'Spring im orangen Ring zum Rebound' },
};

const pt: Words = {
  title: NAME, intro: 'Meia quadra, 3 contra 3, cinco minutos. Você joga com um bicho, e o computador joga com seus dois colegas.',
  heroes: {
    rabbit: ['Coelho', 'O mais rápido, com o drible mais seguro. Deixe a marcação para trás e passe.'], fox: ['Raposa', 'O melhor passe e as patas mais rápidas para roubar a bola.'],
    frog: ['Sapo', 'Arremessador que salta alto, difícil de bloquear.'], penguin: ['Pinguim', 'O melhor de três. Fique livre e arremesse.'],
    badger: ['Ratel', 'Faz de tudo um pouco e é certeiro da média distância.'], kangaroo: ['Canguru', 'O maior salto: decola de longe para enterrar.'],
    croc: ['Crocodilo', 'Pontua embaixo da cesta, pega rebote e dá toco.'], pig: ['Porquinho', 'Bom de perto e da média distância, e ágil para o garrafão.'],
    elephant: ['Elefante', 'O mais forte, o melhor no rebote e o mais lento.'], gorilla: ['Gorila', 'O melhor no toco. Perto desta cesta, ninguém está a salvo.'],
  },
  roles: {
    PG: ['Armador', 'Comanda o ataque. Os colegas recebem seus passes em plena corrida.'], SG: ['Ala-armador', 'Pontua de fora. Arremesse se afastando da cesta para cair para trás.'], SF: ['Ala', 'Pontua da média distância, caindo para trás ou enterrando.'],
    PF: ['Ala-pivô', 'Pontua por dentro com gancho e enterrada, e protege o rebote.'], C: ['Pivô', 'Protege a cesta, pega rebotes e faz corta-luz.'],
  },
  stats: { run: 'Rapidez', three: 'De três', middle: 'Média', close: 'Perto', pass: 'Passe', steal: 'Roubo', board: 'Rebote', block: 'Toco' },
  kinds: { jump: 'Arremesso', fade: 'Para trás', hook: 'Gancho', layup: 'Bandeja', dunk: 'Enterrada' },
  levels: ['Fácil', 'Normal', 'Difícil'],
  play: 'Jogar', paused: 'Pausa', resume: 'Continuar', again: 'Jogar de novo', swap: 'Trocar de bicho', hall: 'Todos os jogos', soundOn: 'Ligar som', soundOff: 'Desligar som',
  keys: (set) => `Teclas: ${set}`, arrows: 'Setas', steer: 'mover', mute: 'sem som', wide: 'Vire o celular para ver a quadra toda',
  you: (name) => `${name} (você)`, best: (name) => `Melhor em quadra: ${name}`,
  win: 'O azul venceu', lose: 'O vermelho venceu', table: ['Jogador', 'PTS', 'REB', 'AST', 'ROB', 'TOC', 'ARR'],
  extra: 'Mais um minuto', late: 'Tempo esgotado!', out: 'Fora', blocked: 'Toco!', stolen: 'Roubou!', cleared: 'Pode atacar!', uncleared: 'Antes, saia da linha de três', stuck: 'Acabou o drible: arremesse ou passe', call: 'Aqui!', three: 'De três!', dunk: 'Enterrada!', assist: 'Assistência', huh: '?',
  does: { ball: ['Arremessar', 'Passar', 'Infiltrar', 'De costas'], out: ['', 'Passar', 'Infiltrar', 'De costas'], mate: ['', 'Pedir a bola', '', 'Corta-luz'], foe: ['Dar toco', 'Roubar', 'Mãos ao alto', 'Colar'], air: ['Rebote', '', '', 'Proteger'] },
  short: { ball: ['Chute', 'Passe', 'Entrar', 'Costas'], out: ['Chute', 'Passe', 'Entrar', 'Costas'], mate: ['Chute', 'Pedir', 'Entrar', 'Luz'], foe: ['Toco', 'Roubar', 'Mãos', 'Colar'], air: ['Saltar', 'Passe', 'Entrar', 'Travar'] },
  when: ['Você tem a bola', 'Um colega tem', 'Defesa'],
  how: [['Segure: arremesso, toque: finta', '', 'Toco, ou salto no rebote'], ['Passe, direcione para escolher', 'Pedir a bola', 'Roubar a bola'], ['Infiltrar para onde direcionar', '', 'Mãos ao alto contra o arremesso'], ['Empurrar de costas', 'Corta-luz para um colega', 'Colar, ou proteger o rebote']],
  tips: { out: 'Antes, leve a bola para fora da linha de três', stopped: 'Acabou o drible: arremesse ou passe', open: (k) => `Segure ${k} para arremessar, toque para fintar`, near: 'Corra para a cesta e arremesse: bandeja ou enterrada', mate: 'Fique livre e peça a bola', foe: 'Fique entre ele e a cesta e dê o toco quando ele saltar', tip: 'Bola ao alto', air: 'Salte no círculo laranja para pegar o rebote' },
};

export const ALL = { zh, en, fr, de, pt };
export const T: Words = ALL[document.documentElement.lang.slice(0, 2).toLowerCase() as 'zh'] || en;
