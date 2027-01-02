// Every word of the game, in the five languages of the website. The page's own `lang` picks one.
import type { HeroId } from './data';
import { later } from './words-more';

/** What the game is called: only here, so that it can still be changed. */
const NAME = { zh: '结束任务', en: 'End Task', fr: 'Fin de tâche', de: 'Task beenden', pt: 'Finalizar tarefa' };
export interface Hero { name: string; about: string; f: string; u: string; d: string; super: string }
export interface Words {
  level_: string; anew: string; kind_: string; title: string; intro: string;
  /** Against the computer, two at one computer, practice. */
  kinds: [string, string, string]; levels: [string, string, string];
  /** What to choose now: for a team, for two players in turn, for practice. */
  pick: (n: number) => string; pickTwo: (player: number, n: number) => string; pickOne: [string, string]; ready: string;
  random: string; start: string; loading: string; failed: string; one: string; two: string; cpu: string;
  heroes: Record<HeroId, Hero>; moves: string;
  /**
   * Lines about how to play. <l> and the like become a key, a button of a gamepad or a button on the screen, and
   * %f %u %d %s the moves of the hero.
   */
  keys: string[]; more: string[]; tips: string[];
  /** Where the hands of the second player go, and what a gamepad is for then. */
  second: string[]; padTwo: string;
  /** On the thumb buttons, as short as can be. */
  light: string; heavy: string; trick: string; roll: string; super: string;
  /** How a line names the stick of a phone. */
  stick: { move: string; up: string; down: string };
  space: string; enter: string; num: string;
  round: (a: string, b: string) => string; go: string; ko: string; time: string; draw: string; perfect: string; through: string; crack: string; tech: string; empty: string; ex: string; slip: string;
  hits: string; stuck: (name: string) => string;
  won: string; lost: string; wins: (who: string) => string; stats: [string, string, string, string];
  practice: string; dummy: string; dummies: [string, string, string]; damage: string; total: string; best: string;
  again: string; other: string; hall: string; paused: string; resume: string; battery: string;
}

const zh: Words = {
  level_: '难度', anew: '重新开始', kind_: '玩法', title: NAME.zh, intro: '选三只动物组队，一只接一只上场，把对面三只都打到“未响应”。',
  kinds: ['打电脑', '两人对打', '练习'], levels: ['轻松', '普通', '难'],
  pick: (n) => `按出场次序选，还差 ${n} 只`, pickTwo: (p, n) => `玩家 ${p} 选第 ${n} 只`, pickOne: ['选你要练的', '选对手'], ready: '选好了，点已选的可以换',
  random: '随机', start: '开打', loading: '正在请它们过来', failed: '没加载出来，再按一次开打', one: '玩家 1', two: '玩家 2', cpu: '电脑',
  heroes: {
    ...later('zh'),
    badger: { name: '蜜獾', about: '各项均衡，键锤够得远，还能从地下钻到人背后。', f: '横扫', u: '钻天', d: '打洞', super: '狂按删除' },
    kangaroo: { name: '袋鼠', about: '出手最快，适合贴身连打。', f: '连环拳', u: '升空连踢', d: '旋风尾', super: '蓄力重拳' },
    gorilla: { name: '大猩猩', about: '慢，但是打得最重，抱住就挡不了。', f: '回车飞键', u: '抱摔', d: '连环捶地', super: '砸穿窗口' },
    fox: { name: '狐狸', about: '打得最远，被人贴身就吃亏。', f: '钓鱼钩', u: '后空翻踢', d: '钓鱼邮件', super: '垃圾邮件雨' },
    rabbit: { name: '兔子', about: '跳得最高，能踩着人的头连跳，血最少。', f: '加载圈', u: '旋身兔跳', d: '踩头', super: '耳朵风车' },
    penguin: { name: '企鹅', about: '远处扔关闭按钮，近处趴下一滑到底。', f: '肚皮滑行', u: '振翅升空', d: '扔关闭键', super: '一滑到底' },
  },
  moves: '绝活',
  keys: ['<move> 走，连按两下跑，<down> 蹲，<jump> 跳', '<l> 轻，<h> 重，<t> 绝活，<r> 翻滚，<s> 大招', '往后就是防守'],
  more: ['<t> %f', '<up>+<t> %u', '<down>+<t> %d', '<s> %s，用 50% 电量', '按住 <s> 是终结招，用 100% 电量，每只一场一次', '按住 <t> 绝活更强，用 25% 电量', '往后是防守，扫腿要蹲着防，空中来的要站着防', '贴近时往前加 <h> 是投，被投时马上按 <h> 能挣脱', '防守时按 <r> 能滚出来，用 25% 电量', '连招从轻到重：<l> <l> <h> <t> <s>', '搓招也行，伤害一样：下、前加 <l> 是%f，下、上加 <l> 是%u，下、下加 <l> 是%d'],
  tips: ['<l> <l> <h> 连着按就是一套，打中后再接 <t>', '往后是防守，对面扫腿要蹲着防', '电量到 50% 就能按 <s> 放大招', '把对面逼到窗口边，两下重的能把窗口撞破', '贴近时往前加 <h> 是投，防守挡不住'],
  second: ['玩家 2：方向键走、蹲、跳', '小键盘 [1] 轻，[2] 重，[3] 绝活，[0] 翻滚，[回车] 大招', '没有小键盘：[,] 轻，[.] 重，[/] 绝活，右 [Shift] 翻滚，[回车] 大招'],
  padTwo: '接一个手柄归玩家 2，接两个就一人一个',
  light: '轻', heavy: '重', trick: '绝', roll: '闪', super: '大招', stick: { move: '摇杆', up: '上', down: '下' }, space: '空格', enter: '回车', num: '小键盘',
  round: (a, b) => `${a} 对 ${b}`, go: '开打！', ko: '任务已结束', time: '时间到', draw: '一起倒下', perfect: '毫发无伤', through: '撞进下一个标签页', crack: '窗口裂了', tech: '挣脱', empty: '电量不够', ex: '强化', slip: '脱身',
  hits: '连击', stuck: (n) => `${n} 未响应`,
  won: '你们赢了', lost: '你们输了', wins: (w) => `${w}赢了`, stats: ['用时', '打出伤害', '最长连击', '撞破窗口'],
  practice: '练习', dummy: '对手', dummies: ['站着', '防守', '还手'], damage: '伤害', total: '一套', best: '最高',
  again: '再打一场', other: '换人', hall: '所有游戏', paused: '暂停', resume: '继续', battery: '电量',
};
const en: Words = {
  level_: 'Difficulty', anew: 'Start over', kind_: 'Mode', title: NAME.en, intro: 'Pick a team of three. They fight one after another until all three on the other side stop responding.',
  kinds: ['Versus computer', 'Two players', 'Practice'], levels: ['Easy', 'Normal', 'Hard'],
  pick: (n) => `Pick in the order they fight, ${n} to go`, pickTwo: (p, n) => `Player ${p}, pick number ${n}`, pickOne: ['Pick who to practise', 'Pick an opponent'], ready: 'Ready. Press a picked one to swap it',
  random: 'Random', start: 'Fight', loading: 'Calling them in', failed: 'That did not load. Press Fight again', one: 'Player 1', two: 'Player 2', cpu: 'Computer',
  heroes: {
    ...later('en'),
    badger: { name: 'Honey badger', about: 'Good at everything. Long reach, and digs its way behind you.', f: 'Wide Sweep', u: 'Sky Drill', d: 'Burrow', super: 'Mash Delete' },
    kangaroo: { name: 'Kangaroo', about: 'The fastest hands. Best up close.', f: 'Quick Fists', u: 'Rising Kicks', d: 'Tail Spin', super: 'The Big Punch' },
    gorilla: { name: 'Gorilla', about: 'Slow, but hits hardest, and nobody blocks a hug.', f: 'Flying Enter', u: 'Bear Hug Drop', d: 'Ground Pound', super: 'Through the Window' },
    fox: { name: 'Fox', about: 'The longest reach. Weak when someone gets close.', f: 'Hook', u: 'Backflip Kick', d: 'Phishing Mail', super: 'Spam Storm' },
    rabbit: { name: 'Rabbit', about: 'Jumps highest and hops from head to head. Least life.', f: 'Loading Wheel', u: 'Spinning Hop', d: 'Head Stomp', super: 'Ear Pinwheel' },
    penguin: { name: 'Penguin', about: 'Throws close buttons from afar, then slides in on its belly.', f: 'Belly Slide', u: 'Flap Up', d: 'Close Button', super: 'Endless Slide' },
  },
  moves: 'Specials',
  keys: ['<move> walk, tap twice to run, <down> crouch, <jump> jump', '<l> light, <h> heavy, <t> special, <r> roll, <s> super', 'Hold back to block'],
  more: ['<t> %f', '<up>+<t> %u', '<down>+<t> %d', '<s> %s, uses 50% battery', 'Hold <s> for the finisher: 100% battery, once a match for each animal', 'Hold <t> for a stronger special, 25% battery', 'Hold back to block. Block sweeps crouching, jump attacks standing', 'Up close, forward and <h> throws. Press <h> at once to break free', '<r> while blocking rolls out, 25% battery', 'Combos go from light to heavy: <l> <l> <h> <t> <s>', 'Motions work too, with the same damage: down, forward, <l> %f; down, up, <l> %u; down, down, <l> %d'],
  tips: ['<l> <l> <h> is a combo. If it lands, go on with <t>', 'Hold back to block, and crouch against sweeps', 'At 50% battery, <s> does a super', 'Push them to the edge: two heavy hits break the window', 'Up close, forward and <h> throws, even if they block'],
  second: ['Player 2: arrow keys to walk, crouch and jump', 'Number pad: [1] light, [2] heavy, [3] special, [0] roll, [Enter] super', 'No number pad: [,] light, [.] heavy, [/] special, right [Shift] roll, [Enter] super'],
  padTwo: 'One gamepad belongs to player 2. With two, everybody has one',
  light: 'Light', heavy: 'Heavy', trick: 'Spec.', roll: 'Roll', super: 'Super', stick: { move: 'Stick', up: 'Up', down: 'Down' }, space: 'Space', enter: 'Enter', num: 'Num',
  round: (a, b) => `${a} vs ${b}`, go: 'Fight!', ko: 'Task ended', time: 'Time out', draw: 'Both down', perfect: 'Untouched', through: 'Into the next tab', crack: 'The window cracks', tech: 'Broke free', empty: 'Low battery', ex: 'Boosted', slip: 'Slipped out',
  hits: 'hits', stuck: (n) => `${n} is not responding`,
  won: 'Your team wins', lost: 'Your team lost', wins: (w) => `${w} wins`, stats: ['Time', 'Damage dealt', 'Longest combo', 'Windows broken'],
  practice: 'Practice', dummy: 'Opponent', dummies: ['Stands', 'Blocks', 'Fights back'], damage: 'Damage', total: 'Combo', best: 'Best',
  again: 'Fight again', other: 'Change team', hall: 'All games', paused: 'Paused', resume: 'Go on', battery: 'Battery',
};
const fr: Words = {
  level_: 'Difficulté', anew: 'Recommencer', kind_: 'Mode', title: NAME.fr, intro: 'Formez une équipe de trois. Ils se battent l’un après l’autre, jusqu’à ce que les trois d’en face ne répondent plus.',
  kinds: ['Contre l’ordinateur', 'Deux joueurs', 'Entraînement'], levels: ['Facile', 'Normal', 'Difficile'],
  pick: (n) => `Choisissez dans l’ordre d’entrée, encore ${n}`, pickTwo: (p, n) => `Joueur ${p}, choix numéro ${n}`, pickOne: ['Choisissez votre animal', 'Choisissez l’adversaire'], ready: 'C’est prêt. Touchez un animal choisi pour en changer',
  random: 'Au hasard', start: 'Combattre', loading: 'Ils arrivent', failed: 'Chargement échoué. Appuyez encore sur Combattre', one: 'Joueur 1', two: 'Joueur 2', cpu: 'Ordinateur',
  heroes: {
    ...later('fr'),
    badger: { name: 'Ratel', about: 'Bon partout. Frappe loin et creuse pour passer derrière.', f: 'Grand balayage', u: 'Vrille', d: 'Terrier', super: 'Suppr en folie' },
    kangaroo: { name: 'Kangourou', about: 'Les poings les plus rapides, redoutable de près.', f: 'Poings éclair', u: 'Coups montants', d: 'Queue tournante', super: 'Le gros poing' },
    gorilla: { name: 'Gorille', about: 'Lent, mais frappe le plus fort. Ses prises ne se parent pas.', f: 'Entrée volante', u: 'Grande étreinte', d: 'Coups au sol', super: 'À travers la vitre' },
    fox: { name: 'Renard', about: 'La plus longue portée. Fragile de près.', f: 'Hameçon', u: 'Salto', d: 'Faux courriel', super: 'Pluie de spam' },
    rabbit: { name: 'Lapin', about: 'Saute le plus haut et rebondit sur les têtes. Peu de vie.', f: 'Roue de chargement', u: 'Bond vrillé', d: 'Saute-tête', super: 'Moulin à oreilles' },
    penguin: { name: 'Manchot', about: 'Lance des croix de loin, puis glisse sur le ventre.', f: 'Glissade', u: 'Envol', d: 'Croix volante', super: 'Glissade sans fin' },
  },
  moves: 'Techniques',
  keys: ['<move> marcher, deux fois pour courir, <down> s’accroupir, <jump> sauter', '<l> léger, <h> fort, <t> technique, <r> roulade, <s> super', 'Reculez pour parer'],
  more: ['<t> %f', '<up>+<t> %u', '<down>+<t> %d', '<s> %s, 50 % de batterie', 'Maintenez <s> pour le coup final : 100 % de batterie, une fois par match et par animal', 'Maintenez <t> pour une technique plus forte, 25 % de batterie', 'Reculez pour parer. Accroupi contre les balayages, debout contre les sauts', 'De près, avant et <h> projette. Appuyez aussitôt sur <h> pour vous libérer', '<r> en parant : roulade, 25 % de batterie', 'Enchaînez du léger au fort : <l> <l> <h> <t> <s>', 'Les mouvements marchent aussi, mêmes dégâts : bas, avant, <l> %f ; bas, haut, <l> %u ; bas, bas, <l> %d'],
  tips: ['<l> <l> <h> est un enchaînement. S’il touche, continuez avec <t>', 'Reculez pour parer, accroupi contre les balayages', 'À 50 % de batterie, <s> lance un super', 'Poussez-les au bord : deux coups forts brisent la fenêtre', 'De près, avant et <h> projette, même s’ils parent'],
  second: ['Joueur 2 : flèches pour marcher, s’accroupir et sauter', 'Pavé numérique : [1] léger, [2] fort, [3] technique, [0] roulade, [Entrée] super', 'Sans pavé : [;] léger, [:] fort, [!] technique, [Maj] droite roulade, [Entrée] super'],
  padTwo: 'Une manette seule est pour le joueur 2. Avec deux, chacun la sienne',
  light: 'Léger', heavy: 'Fort', trick: 'Tech.', roll: 'Roule', super: 'Super', stick: { move: 'Stick', up: 'Haut', down: 'Bas' }, space: 'Espace', enter: 'Entrée', num: 'Pavé',
  round: (a, b) => `${a} contre ${b}`, go: 'Combattez !', ko: 'Tâche terminée', time: 'Temps écoulé', draw: 'Tous deux à terre', perfect: 'Intact', through: 'Dans l’onglet suivant', crack: 'La fenêtre se fissure', tech: 'Libéré', empty: 'Batterie faible', ex: 'Renforcé', slip: 'Échappé',
  hits: 'coups', stuck: (n) => `${n} ne répond pas`,
  won: 'Votre équipe gagne', lost: 'Votre équipe a perdu', wins: (w) => `${w} gagne`, stats: ['Temps', 'Dégâts infligés', 'Plus long combo', 'Fenêtres brisées'],
  practice: 'Entraînement', dummy: 'Adversaire', dummies: ['Immobile', 'Pare', 'Riposte'], damage: 'Dégâts', total: 'Combo', best: 'Record',
  again: 'Rejouer', other: 'Changer d’équipe', hall: 'Tous les jeux', paused: 'Pause', resume: 'Reprendre', battery: 'Batterie',
};
const de: Words = {
  level_: 'Stufe', anew: 'Neu beginnen', kind_: 'Modus', title: NAME.de, intro: 'Stell ein Dreierteam auf. Sie kämpfen nacheinander, bis drüben alle drei nicht mehr reagieren.',
  kinds: ['Gegen Computer', 'Zu zweit', 'Training'], levels: ['Leicht', 'Normal', 'Schwer'],
  pick: (n) => `Wähle in Kampfreihenfolge, noch ${n}`, pickTwo: (p, n) => `Spieler ${p}, Wahl Nummer ${n}`, pickOne: ['Wähle dein Tier', 'Wähle den Gegner'], ready: 'Bereit. Tippe ein gewähltes Tier an, um zu tauschen',
  random: 'Zufall', start: 'Kämpfen', loading: 'Sie kommen gleich', failed: 'Laden fehlgeschlagen. Drück noch einmal Kämpfen', one: 'Spieler 1', two: 'Spieler 2', cpu: 'Computer',
  heroes: {
    ...later('de'),
    badger: { name: 'Honigdachs', about: 'Kann alles. Schlägt weit und gräbt sich hinter dich.', f: 'Rundumschlag', u: 'Himmelsbohrer', d: 'Tunnel', super: 'Entf-Gewitter' },
    kangaroo: { name: 'Känguru', about: 'Die schnellsten Fäuste, stark aus der Nähe.', f: 'Faustwirbel', u: 'Steigkicks', d: 'Schweifkreisel', super: 'Die dicke Faust' },
    gorilla: { name: 'Gorilla', about: 'Langsam, schlägt am härtesten. Griffe kann keiner blocken.', f: 'Fliegendes Enter', u: 'Umarmung', d: 'Bodentrommeln', super: 'Durchs Fenster' },
    fox: { name: 'Fuchs', about: 'Die größte Reichweite, aber schwach aus der Nähe.', f: 'Angelhaken', u: 'Rückwärtssalto', d: 'Phishing-Mail', super: 'Spam-Regen' },
    rabbit: { name: 'Hase', about: 'Springt am höchsten und hüpft über Köpfe. Wenig Leben.', f: 'Laderad', u: 'Drehsprung', d: 'Kopfhüpfer', super: 'Ohrenwindrad' },
    penguin: { name: 'Pinguin', about: 'Wirft Schließen-Knöpfe und rutscht auf dem Bauch heran.', f: 'Bauchrutsche', u: 'Flügelschlag', d: 'Schließen-Wurf', super: 'Endlosrutsche' },
  },
  moves: 'Spezial',
  keys: ['<move> gehen, zweimal tippen zum Rennen, <down> ducken, <jump> springen', '<l> leicht, <h> hart, <t> Spezial, <r> Rolle, <s> Super', 'Zurück heißt blocken'],
  more: ['<t> %f', '<up>+<t> %u', '<down>+<t> %d', '<s> %s, 50 % Akku', '<s> halten: Endschlag, 100 % Akku, einmal pro Kampf und Tier', '<t> halten: stärkeres Spezial, 25 % Akku', 'Zurück blockt. Feger geduckt blocken, Sprungangriffe im Stehen', 'Nah dran wirft vor und <h>. Sofort <h> drücken befreit dich', '<r> beim Blocken rollt heraus, 25 % Akku', 'Kombos gehen von leicht nach hart: <l> <l> <h> <t> <s>', 'Eingaben gehen auch, gleicher Schaden: runter, vor, <l> %f; runter, hoch, <l> %u; runter, runter, <l> %d'],
  tips: ['<l> <l> <h> ist eine Kombo. Wenn sie trifft, weiter mit <t>', 'Zurück blockt, gegen Feger geduckt', 'Ab 50 % Akku geht mit <s> ein Super', 'Dräng sie an den Rand: Zwei harte Treffer brechen das Fenster', 'Nah dran wirft vor und <h>, auch wenn sie blocken'],
  second: ['Spieler 2: Pfeiltasten zum Gehen, Ducken und Springen', 'Ziffernblock: [1] leicht, [2] hart, [3] Spezial, [0] Rolle, [Enter] Super', 'Ohne Ziffernblock: [,] leicht, [.] hart, [-] Spezial, rechte [Umschalt] Rolle, [Enter] Super'],
  padTwo: 'Ein Gamepad gehört Spieler 2. Mit zweien hat jeder eins',
  light: 'Leicht', heavy: 'Hart', trick: 'Spez.', roll: 'Rolle', super: 'Super', stick: { move: 'Stick', up: 'Hoch', down: 'Runter' }, space: 'Leertaste', enter: 'Enter', num: 'Num',
  round: (a, b) => `${a} gegen ${b}`, go: 'Los!', ko: 'Task beendet', time: 'Zeit abgelaufen', draw: 'Beide am Boden', perfect: 'Unberührt', through: 'Ab in den nächsten Tab', crack: 'Das Fenster bekommt Risse', tech: 'Befreit', empty: 'Akku zu schwach', ex: 'Verstärkt', slip: 'Entwischt',
  hits: 'Treffer', stuck: (n) => `${n} reagiert nicht`,
  won: 'Dein Team gewinnt', lost: 'Dein Team verliert', wins: (w) => `${w} gewinnt`, stats: ['Zeit', 'Schaden', 'Längste Kombo', 'Fenster zerbrochen'],
  practice: 'Training', dummy: 'Gegner', dummies: ['Steht', 'Blockt', 'Wehrt sich'], damage: 'Schaden', total: 'Kombo', best: 'Rekord',
  again: 'Noch ein Kampf', other: 'Team wechseln', hall: 'Alle Spiele', paused: 'Pause', resume: 'Weiter', battery: 'Akku',
};
const pt: Words = {
  level_: 'Dificuldade', anew: 'Recomeçar', kind_: 'Modo', title: NAME.pt, intro: 'Monte um time de três. Eles lutam um depois do outro até os três do outro lado pararem de responder.',
  kinds: ['Contra o computador', 'Dois jogadores', 'Treino'], levels: ['Fácil', 'Normal', 'Difícil'],
  pick: (n) => `Escolha na ordem de entrada, ${n === 1 ? 'falta 1' : `faltam ${n}`}`, pickTwo: (p, n) => `Jogador ${p}, escolha número ${n}`, pickOne: ['Escolha seu animal', 'Escolha o adversário'], ready: 'Tudo pronto. Toque em um escolhido para trocar',
  random: 'Sortear', start: 'Lutar', loading: 'Eles já vêm', failed: 'Não carregou. Aperte Lutar de novo', one: 'Jogador 1', two: 'Jogador 2', cpu: 'Computador',
  heroes: {
    ...later('pt'),
    badger: { name: 'Ratel', about: 'Bom em tudo. Alcança longe e cava para sair atrás de você.', f: 'Varrida', u: 'Broca', d: 'Toca', super: 'Delete sem parar' },
    kangaroo: { name: 'Canguru', about: 'Os punhos mais rápidos, ótimo de perto.', f: 'Socos rápidos', u: 'Chutes no ar', d: 'Rabo giratório', super: 'O Grande Soco' },
    gorilla: { name: 'Gorila', about: 'Lento, mas bate mais forte. Agarrão não se defende.', f: 'Enter voador', u: 'Abraço', d: 'Pancadas no chão', super: 'Através da janela' },
    fox: { name: 'Raposa', about: 'O maior alcance. Sofre de perto.', f: 'Anzol', u: 'Mortal com chute', d: 'Correio falso', super: 'Chuva de spam' },
    rabbit: { name: 'Coelho', about: 'Pula mais alto e quica nas cabeças. Pouca vida.', f: 'Roda de carregar', u: 'Salto giratório', d: 'Pisão', super: 'Cata-vento' },
    penguin: { name: 'Pinguim', about: 'Joga botões de fechar de longe e desliza de barriga.', f: 'Deslize', u: 'Bater de asas', d: 'Botão de fechar', super: 'Deslize sem fim' },
  },
  moves: 'Especiais',
  keys: ['<move> andar, dois toques para correr, <down> agachar, <jump> pular', '<l> leve, <h> forte, <t> especial, <r> rolar, <s> super', 'Para trás é defesa'],
  more: ['<t> %f', '<up>+<t> %u', '<down>+<t> %d', '<s> %s, usa 50% da bateria', 'Segure <s> para o golpe final: 100% da bateria, uma vez por luta para cada animal', 'Segure <t> para um especial mais forte, 25% da bateria', 'Para trás defende. Rasteiras se defendem agachado, ataques do alto em pé', 'De perto, frente e <h> arremessa. Aperte <h> na hora para se soltar', '<r> na defesa rola para fora, 25% da bateria', 'Combos vão do leve ao forte: <l> <l> <h> <t> <s>', 'Sequências também servem, com o mesmo dano: baixo, frente, <l> %f; baixo, cima, <l> %u; baixo, baixo, <l> %d'],
  tips: ['<l> <l> <h> é um combo. Se acertar, emende com <t>', 'Para trás defende, agachado contra rasteiras', 'Com 50% da bateria, <s> solta um super', 'Leve o rival até a borda: dois golpes fortes quebram a janela', 'De perto, frente e <h> arremessa, mesmo quem se defende'],
  second: ['Jogador 2: setas para andar, agachar e pular', 'Teclado numérico: [1] leve, [2] forte, [3] especial, [0] rolar, [Enter] super', 'Sem teclado numérico: [,] leve, [.] forte, [;] especial, [Shift] direito rolar, [Enter] super'],
  padTwo: 'Um controle só fica com o jogador 2. Com dois, cada um usa o seu',
  light: 'Leve', heavy: 'Forte', trick: 'Esp.', roll: 'Rolar', super: 'Super', stick: { move: 'Direcional', up: 'Cima', down: 'Baixo' }, space: 'Espaço', enter: 'Enter', num: 'Num',
  round: (a, b) => `${a} contra ${b}`, go: 'Lutem!', ko: 'Tarefa finalizada', time: 'Tempo esgotado', draw: 'Os dois no chão', perfect: 'Sem um arranhão', through: 'Para a próxima aba', crack: 'A janela rachou', tech: 'Soltou-se', empty: 'Bateria fraca', ex: 'Reforçado', slip: 'Escapou',
  hits: 'golpes', stuck: (n) => `${n} não responde`,
  won: 'Seu time venceu', lost: 'Seu time perdeu', wins: (w) => `${w} venceu`, stats: ['Tempo', 'Dano causado', 'Maior combo', 'Janelas quebradas'],
  practice: 'Treino', dummy: 'Adversário', dummies: ['Parado', 'Defende', 'Revida'], damage: 'Dano', total: 'Combo', best: 'Recorde',
  again: 'Lutar de novo', other: 'Trocar o time', hall: 'Todos os jogos', paused: 'Pausa', resume: 'Continuar', battery: 'Bateria',
};

export const ALL = { zh, en, fr, de, pt };
export const T: Words = ALL[document.documentElement.lang.slice(0, 2).toLowerCase() as 'zh'] || en;

export type Device = 'keys' | 'pad' | 'touch';
/** The names a line uses, for whatever the player holds. Keys are named by where they are on an American keyboard, and the page writes what is printed there. */
const NAMES: Record<Device, Record<string, string>> = {
  keys: { move: '[A] [D]', up: '[W]', jump: '[W]', down: '[S]', l: '[J]', h: '[K]', t: '[L]', r: '[I]', s: `[${T.space}]` },
  pad: { move: '{lstick}', up: '{up}', jump: '{south}', down: '{down}', l: '{west}', h: '{north}', t: '{east}', r: '{r1}', s: '{r2}' },
  touch: { move: `[${T.stick.move}]`, up: `[${T.stick.up}]`, jump: `[${T.stick.up}]`, down: `[${T.stick.down}]`, l: `[${T.light}]`, h: `[${T.heavy}]`, t: `[${T.trick}]`, r: `[${T.roll}]`, s: `[${T.super}]` },
};
/** A line for one device: what stands in [ ] is a key or a button on the screen, in { } a button as `Pad.cap` wants it. */
export function line(text: string, device: Device, hero: HeroId): string {
  const h = T.heroes[hero];
  return text.replace(/%([fuds])/g, (_, m: string) => (m === 's' ? h.super : h[m as 'f'])).replace(/<(\w+)>/g, (_, k: string) => NAMES[device][k]);
}
