// Every word of the brawl, in the five languages of the website. The page's own `lang` picks one.
import type { HeroId, Rescue, Size } from './data';

/** What the game is called: in Chinese, and everywhere else. Written down only here. */
const NAME = { zh: '打下线', other: 'Knocked Offline' };

export interface Words {
  level_: string; anew: string; title: string; intro: string;
  blue: string; orange: string; lives(n: number): string; score(blue: number, orange: number): string;
  you: string; me(name: string): string;
  go: string; extra: string; out(name: string): string; broken: string; won: string; lost: string; draw: string;
  /** On a button of the page they fight on. */
  button: string;
  /** Keys are in brackets. W, A, S and D stand for the keys in their place, whatever is printed on them. */
  tips: string[]; tipsTouch: string[]; first: string; firstTouch: string;
  walk: string; twice: string; leap: string; strike: string; hitUp: string; own: string; way: string; block: string; blockAir: string; drop: string; mute: string;
  /** The same for a gamepad, with {south} and the like for what is printed on its buttons. */
  firstPad: string; tipsPad: string[]; padWalk: string; padJump: string; padHit: string; padOwn: string; padBlock: string; padMenu: string;
  thumbs: string; turn: string; thumbWalk: string; thumbHit: string; thumbHold: string; thumbBack: string;
  /** On round buttons, so as short as can be. */
  hit: string; jump: string; guard: string; back: string; backIn(n: number): string;
  easy: string; normal: string; hard: string; start: string;
  paused: string; resume: string; swap: string; again: string; hall: string;
  stats: [string, string, string, string];
  more(size: Size, rescue: Rescue, secs: number): string;
  /** By the hero: the name, the trick in one or two short words, and what it does. */
  heroes: Record<HeroId, [string, string, string]>;
}

const zh: Words = {
  level_: '难度', anew: '重新开始', title: NAME.zh, intro: '6 对 6。把对手打飞出窗口，先让对面用完 20 条命。',
  blue: '蓝队', orange: '橙队', lives: (n) => `剩 ${n} 条命`, score: (a, b) => `蓝队剩 ${a} 条命，橙队剩 ${b} 条命`,
  you: '你', me: (n) => `${n}（你）`,
  go: '开打！', extra: '加时：先出界的队输', out: (n) => `${n} 出界`, broken: '盾碎了', won: '蓝队赢了', lost: '橙队赢了', draw: '平局',
  button: '加载更多',
  tips: ['被打得越多，百分比越高，下一次飞得越远', '掉出去了？按住 [W] 再按 [K] 回来', '按住 [J] 蓄力，松开打得更重', '对手举盾时，蓄力重击能把盾打碎', '空中按住 [S] 再按 [J]，可以把人砸下去'],
  tipsTouch: ['左手推向上或下，再按“打”，能上挑或下砸', '掉出去了？跳两次后再按一下就是回场', '按住“打”蓄力，松开打得更重', '被打得越多，百分比越高，下一次飞得越远'],
  first: '把对手打飞出窗口。按 [Esc] 暂停', firstTouch: '把对手打飞出窗口',
  walk: '[A] [D] 走', twice: '[空格] 跳，能跳两次', leap: '[空格] 跳', strike: '[J] 打，按住蓄力，可加 [W] [S]', hitUp: '[J] 打，可加 [W] [S]', own: '[K] 绝活', way: '[W]+[K] 回场', block: '[L] 举盾', blockAir: '[L] 举盾，空中是闪避', drop: '[S] 穿下平台', mute: '[M] 静音',
  firstPad: '把对手打飞出窗口。按 {menu} 暂停', tipsPad: ['被打得越多，百分比越高，下一次飞得越远', '掉出去了？跳两次后再按一下 {south} 就是回场', '按住 {west} 蓄力，松开打得更重', '对手举盾时，蓄力重击能把盾打碎', '空中推下 {lstick} 再按 {west}，可以把人砸下去'], padWalk: '{lstick} 走，推下穿过平台', padJump: '{south} 跳，能跳两次，掉出去后再按是回场', padHit: '{west} 打，按住蓄力，可加上下', padOwn: '{east} 绝活', padBlock: '{l1} {r1} 举盾，空中是闪避', padMenu: '{menu} 开打和暂停，{view} 静音',
  thumbs: '左手推着走，右手四个按键。', turn: '横过来看得更宽。', thumbWalk: '左手推左右走，推下穿过平台', thumbHit: '推上或下再按“打”，上挑或下砸', thumbHold: '按住“打”蓄力', thumbBack: '跳两次后再按一下“跳”，回场',
  hit: '打', jump: '跳', guard: '盾', back: '回场', backIn: (n) => `${n} 秒后回来`,
  easy: '轻松', normal: '普通', hard: '难', start: '开打',
  paused: '暂停', resume: '继续', swap: '换角色', again: '再来一局', hall: '全部游戏',
  stats: ['角色', '击飞', '出界', '伤害'],
  more: (size, rescue, secs) => `体型：${{ light: '轻', middle: '中', heavy: '重' }[size]}　回场：${{ fly: '向上飞一段', hook: '用绳子拉回平台', dash: '向上猛冲' }[rescue]}　绝活间隔 ${secs} 秒`,
  heroes: {
    badger: ['蜜獾', '删除', '抡起删除键重重一击，对手百分比高时最能打飞。'],
    kangaroo: ['袋鼠', '复制粘贴', '复制一个分身，替你追着打几秒。'],
    bat: ['蝙蝠', '声波', '朝前方喊出一片声波，推开所有人。'],
    shark: ['鲨鱼', '冲浪', '踩着浪往前猛冲，撞飞一路上的人。'],
    rabbit: ['兔子', '刷新', '炸开身边的人，回到两秒前的位置，刚受的伤也退掉大半。'],
    elephant: ['大象', '吸尘器', '把前面的人吸过来，再一口喷飞。'],
    croc: ['鳄鱼', '咬住', '扑上去咬住一个人再甩出去，举盾也挡不住，自己还会回一点。'],
    gorilla: ['大猩猩', '回车', '砸地震飞两边的人。在空中用会先砸下来。'],
    frog: ['青蛙', '跳转', '踩着对手的头连跳三次，跳的时候打不到你。'],
    pig: ['小猪', '银行卡', '甩出会飞回来的银行卡，来回都能打人。打中人攒金币，越多越疼。'],
    armadillo: ['犰狳', '胶水', '挤出一滩胶水，踩上去的人走不快也跳不高，还会受伤。'],
    lion: ['狮子', '置顶', '扔出图钉把人钉住一秒，被钉住的人更容易打飞。'],
  },
};

const some = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

const en: Words = {
  level_: 'Difficulty', anew: 'Start over', title: NAME.other, intro: 'Six against six. Knock your rivals out of the window until they run out of their 20 lives.',
  blue: 'Blue', orange: 'Orange', lives: (n) => some(n, 'life', 'lives'), score: (a, b) => `Blue has ${some(a, 'life', 'lives')} left, Orange ${b}`,
  you: 'You', me: (n) => `${n} (you)`,
  go: 'Go!', extra: 'Overtime: the first team to lose someone loses', out: (n) => `${n} offline`, broken: 'Shield broken', won: 'Blue wins', lost: 'Orange wins', draw: 'A draw',
  button: 'Load more',
  tips: ['The more you get hit, the higher your percentage and the farther you fly', 'Fell off? Hold [W] and press [K] to get back', 'Hold [J] to charge, let go to hit harder', 'A fully charged blow breaks a raised shield', 'In the air, hold [S] and press [J] to smash someone down'],
  tipsTouch: ['Push the stick up or down and press Hit to strike that way', 'Fell off? After two jumps, press once more to get back', 'Hold Hit to charge, let go to hit harder', 'The higher the percentage, the farther the next hit sends you'],
  first: 'Knock your rivals out of the window. [Esc] pauses', firstTouch: 'Knock your rivals out of the window',
  walk: '[A] [D] walk', twice: '[Space] jump, twice in a row', leap: '[Space] jump', strike: '[J] hit, hold to charge, add [W] or [S]', hitUp: '[J] hit, add [W] or [S]', own: '[K] special', way: '[W]+[K] get back', block: '[L] shield', blockAir: '[L] shield, or dodge in the air', drop: '[S] drop through', mute: '[M] sound',
  firstPad: 'Knock your rivals out of the window. {menu} pauses', tipsPad: ['The more you get hit, the higher your percentage and the farther you fly', 'Fell off? After two jumps, press {south} once more to get back', 'Hold {west} to charge, let go to hit harder', 'A fully charged blow breaks a raised shield', 'In the air, push {lstick} down and press {west} to smash someone down'], padWalk: '{lstick} walk, down to drop through', padJump: '{south} jump, twice in a row, once more to get back', padHit: '{west} hit, hold to charge, add up or down', padOwn: '{east} special', padBlock: '{l1} {r1} shield, or dodge in the air', padMenu: '{menu} fight or pause, {view} sound',
  thumbs: 'Left thumb walks, right thumb has four buttons.', turn: 'Turn your phone to see more.', thumbWalk: 'Left thumb walks, pull down to drop through', thumbHit: 'Push up or down, then Hit, to strike that way', thumbHold: 'Hold Hit to charge', thumbBack: 'After two jumps, Jump once more gets you back',
  hit: 'Hit', jump: 'Jump', guard: 'Shield', back: 'Back', backIn: (n) => `Back in ${n}`,
  easy: 'Easy', normal: 'Normal', hard: 'Hard', start: 'Fight',
  paused: 'Paused', resume: 'Resume', swap: 'Change animal', again: 'Play again', hall: 'All games',
  stats: ['Animal', 'KOs', 'Falls', 'Damage'],
  more: (size, rescue, secs) => `Weight: ${{ light: 'light', middle: 'medium', heavy: 'heavy' }[size]} · Gets back by ${{ fly: 'flying up', hook: 'a rope to the page', dash: 'a dash upwards' }[rescue]} · Special every ${secs} s`,
  heroes: {
    badger: ['Honey badger', 'Delete', 'Swings a Delete key. Nothing sends a badly hurt rival farther.'],
    kangaroo: ['Kangaroo', 'Copy', 'Makes a copy that chases rivals for a few seconds.'],
    bat: ['Bat', 'Screech', 'Screams a wave of sound that pushes everyone in front away.'],
    shark: ['Shark', 'Surf', 'Rides a wave straight ahead and rams everyone on the way.'],
    rabbit: ['Rabbit', 'Refresh', 'Blasts whoever is near, then goes back two seconds and undoes most of the damage.'],
    elephant: ['Elephant', 'Vacuum', 'Sucks in whoever is in front, then blows them away.'],
    croc: ['Crocodile', 'Bite', 'Grabs a rival and throws them, shield or not, and heals a little.'],
    gorilla: ['Gorilla', 'Enter', 'Pounds the ground and blasts both sides. In the air it slams down first.'],
    frog: ['Frog', 'Redirect', 'Bounces off three heads in a row. Nobody can hit it meanwhile.'],
    pig: ['Piggy', 'Bank card', 'Throws a card that comes back and hits both ways. Every hit earns coins, and coins make it hurt more.'],
    armadillo: ['Armadillo', 'Glue', 'Squirts a puddle that hurts, slows and keeps jumps low.'],
    lion: ['Lion', 'Pin', 'Throws a pushpin that holds a rival for a second and makes them easier to send flying.'],
  },
};

const fr: Words = {
  level_: 'Difficulté', anew: 'Recommencer', title: NAME.other, intro: 'Six contre six. Éjectez vos rivaux de la fenêtre jusqu’à épuiser leurs 20 vies.',
  blue: 'Bleus', orange: 'Orange', lives: (n) => `${n} ${n < 2 ? 'vie' : 'vies'}`, score: (a, b) => `Il reste ${a} ${a < 2 ? 'vie' : 'vies'} aux Bleus et ${b} aux Orange`,
  you: 'Vous', me: (n) => `${n} (vous)`,
  go: 'Partez !', extra: 'Prolongation : la première équipe éjectée perd', out: (n) => `${n} hors ligne`, broken: 'Bouclier brisé', won: 'Les Bleus gagnent', lost: 'Les Orange gagnent', draw: 'Égalité',
  button: 'Voir plus',
  tips: ['Plus vous prenez de coups, plus votre pourcentage monte et plus vous volez loin', 'Tombé ? Maintenez [W] et appuyez sur [K] pour revenir', 'Maintenez [J] pour charger, relâchez pour frapper plus fort', 'Un coup chargé à fond brise un bouclier levé', 'En l’air, maintenez [S] et appuyez sur [J] pour écraser un rival'],
  tipsTouch: ['Poussez vers le haut ou le bas, puis Coup, pour frapper par là', 'Tombé ? Après deux sauts, appuyez encore pour revenir', 'Maintenez Coup pour charger, relâchez pour frapper plus fort', 'Plus le pourcentage est haut, plus le prochain coup vous envoie loin'],
  first: 'Éjectez vos rivaux de la fenêtre. [Échap] met en pause', firstTouch: 'Éjectez vos rivaux de la fenêtre',
  walk: '[A] [D] marcher', twice: '[Espace] sauter, deux fois de suite', leap: '[Espace] sauter', strike: '[J] frapper, maintenir pour charger, avec [W] ou [S]', hitUp: '[J] frapper, avec [W] ou [S]', own: '[K] spécial', way: '[W]+[K] revenir', block: '[L] bouclier', blockAir: '[L] bouclier, esquive en l’air', drop: '[S] descendre', mute: '[M] son',
  firstPad: 'Éjectez vos rivaux de la fenêtre. {menu} met en pause', tipsPad: ['Plus vous prenez de coups, plus votre pourcentage monte et plus vous volez loin', 'Tombé ? Après deux sauts, appuyez encore sur {south} pour revenir', 'Maintenez {west} pour charger, relâchez pour frapper plus fort', 'Un coup chargé à fond brise un bouclier levé', 'En l’air, poussez {lstick} vers le bas et appuyez sur {west} pour écraser un rival'], padWalk: '{lstick} marcher, vers le bas pour descendre', padJump: '{south} sauter, deux fois de suite, encore une pour revenir', padHit: '{west} frapper, maintenir pour charger, avec haut ou bas', padOwn: '{east} spécial', padBlock: '{l1} {r1} bouclier, esquive en l’air', padMenu: '{menu} combattre ou pause, {view} son',
  thumbs: 'Le pouce gauche déplace, le droit a quatre boutons.', turn: 'Tournez le téléphone pour voir plus large.', thumbWalk: 'Pouce gauche pour marcher, vers le bas pour descendre', thumbHit: 'Haut ou bas, puis Coup, pour frapper par là', thumbHold: 'Maintenez Coup pour charger', thumbBack: 'Après deux sauts, Saut encore une fois pour revenir',
  hit: 'Coup', jump: 'Saut', guard: 'Bloc', back: 'Retour', backIn: (n) => `Retour dans ${n} s`,
  easy: 'Facile', normal: 'Normal', hard: 'Difficile', start: 'Combattre',
  paused: 'Pause', resume: 'Reprendre', swap: 'Changer d’animal', again: 'Rejouer', hall: 'Tous les jeux',
  stats: ['Animal', 'KO', 'Chutes', 'Dégâts'],
  more: (size, rescue, secs) => `Poids : ${{ light: 'léger', middle: 'moyen', heavy: 'lourd' }[size]} · Retour : ${{ fly: 'en volant', hook: 'avec une corde', dash: 'd’un bond vers le haut' }[rescue]} · Spécial toutes les ${secs} s`,
  heroes: {
    badger: ['Ratel', 'Suppr', 'Abat une touche Suppr. Rien n’envoie plus loin un rival mal en point.'],
    kangaroo: ['Kangourou', 'Copie', 'Crée un double qui poursuit vos rivaux quelques secondes.'],
    bat: ['Chauve-souris', 'Cri', 'Pousse un cri qui repousse tout le monde devant elle.'],
    shark: ['Requin', 'Surf', 'Fonce sur une vague et percute tout sur son passage.'],
    rabbit: ['Lapin', 'Actualiser', 'Souffle ses voisins, revient deux secondes en arrière et efface presque tous les dégâts récents.'],
    elephant: ['Éléphant', 'Aspirateur', 'Aspire ceux qui sont devant, puis les souffle au loin.'],
    croc: ['Crocodile', 'Morsure', 'Attrape un rival et le jette, bouclier ou non, et se soigne un peu.'],
    gorilla: ['Gorille', 'Entrée', 'Frappe le sol et projette les deux côtés. En l’air, il s’écrase d’abord.'],
    frog: ['Grenouille', 'Redirection', 'Rebondit sur trois têtes de suite. Intouchable pendant ce temps.'],
    pig: ['Cochon', 'Carte', 'Lance une carte bancaire qui revient et frappe deux fois. Chaque coup rapporte des pièces, et plus il en a, plus ça fait mal.'],
    armadillo: ['Tatou', 'Colle', 'Verse une flaque qui blesse, ralentit et empêche de sauter haut.'],
    lion: ['Lion', 'Épingler', 'Lance une punaise qui cloue un rival une seconde. Il s’envole alors plus facilement.'],
  },
};

const de: Words = {
  level_: 'Stufe', anew: 'Neu beginnen', title: NAME.other, intro: 'Sechs gegen sechs. Schleudert die anderen aus dem Fenster, bis ihre 20 Leben weg sind.',
  blue: 'Blau', orange: 'Orange', lives: (n) => `${n} Leben`, score: (a, b) => `Blau hat noch ${a} Leben, Orange ${b}`,
  you: 'Du', me: (n) => `${n} (du)`,
  go: 'Los!', extra: 'Verlängerung: Wer zuerst rausfliegt, verliert', out: (n) => `${n} offline`, broken: 'Schild kaputt', won: 'Blau gewinnt', lost: 'Orange gewinnt', draw: 'Unentschieden',
  button: 'Mehr laden',
  tips: ['Je mehr du einsteckst, desto höher die Prozente und desto weiter fliegst du', 'Rausgefallen? Halte [W] und drück [K], um zurückzukommen', 'Halte [J] zum Aufladen, lass los und schlag härter zu', 'Ein voll aufgeladener Schlag zerbricht jeden Schild', 'Halte in der Luft [S] und drück [J], um jemanden runterzuschlagen'],
  tipsTouch: ['Zieh nach oben oder unten und drück Hau, um dorthin zu schlagen', 'Rausgefallen? Nach zwei Sprüngen noch mal drücken bringt dich zurück', 'Halte Hau zum Aufladen, lass los und schlag härter zu', 'Je höher die Prozente, desto weiter fliegst du beim nächsten Treffer'],
  first: 'Schleudere die anderen aus dem Fenster. [Esc] macht Pause', firstTouch: 'Schleudere die anderen aus dem Fenster',
  walk: '[A] [D] laufen', twice: '[Leertaste] springen, auch zweimal', leap: '[Leertaste] springen', strike: '[J] schlagen, halten lädt auf, dazu [W] oder [S]', hitUp: '[J] schlagen, dazu [W] oder [S]', own: '[K] Spezial', way: '[W]+[K] zurück', block: '[L] Schild', blockAir: '[L] Schild, in der Luft ausweichen', drop: '[S] durchfallen', mute: '[M] Ton',
  firstPad: 'Schleudere die anderen aus dem Fenster. {menu} macht Pause', tipsPad: ['Je mehr du einsteckst, desto höher die Prozente und desto weiter fliegst du', 'Rausgefallen? Nach zwei Sprüngen bringt dich {south} noch mal zurück', 'Halte {west} zum Aufladen, lass los und schlag härter zu', 'Ein voll aufgeladener Schlag zerbricht jeden Schild', 'Zieh in der Luft {lstick} nach unten und drück {west}, um jemanden runterzuschlagen'], padWalk: '{lstick} laufen, nach unten zum Durchfallen', padJump: '{south} springen, auch zweimal, noch mal bringt dich zurück', padHit: '{west} schlagen, halten lädt auf, dazu hoch oder runter', padOwn: '{east} Spezial', padBlock: '{l1} {r1} Schild, in der Luft ausweichen', padMenu: '{menu} kämpfen und Pause, {view} Ton',
  thumbs: 'Links läufst du, rechts sind vier Knöpfe.', turn: 'Quer siehst du mehr.', thumbWalk: 'Links laufen, nach unten ziehen zum Durchfallen', thumbHit: 'Hoch oder runter ziehen, dann Hau', thumbHold: 'Hau halten zum Aufladen', thumbBack: 'Nach zwei Sprüngen noch mal Sprung bringt dich zurück',
  hit: 'Hau', jump: 'Sprung', guard: 'Schild', back: 'Zurück', backIn: (n) => `Zurück in ${n}`,
  easy: 'Leicht', normal: 'Normal', hard: 'Schwer', start: 'Kämpfen',
  paused: 'Pause', resume: 'Weiter', swap: 'Tier wechseln', again: 'Noch einmal', hall: 'Alle Spiele',
  stats: ['Tier', 'K.o.', 'Abflüge', 'Schaden'],
  more: (size, rescue, secs) => `Gewicht: ${{ light: 'leicht', middle: 'mittel', heavy: 'schwer' }[size]} · Zurück: ${{ fly: 'fliegt hoch', hook: 'am Seil', dash: 'schießt nach oben' }[rescue]} · Spezial alle ${secs} s`,
  heroes: {
    badger: ['Honigdachs', 'Entf', 'Schlägt mit der Entf-Taste zu. Nichts schleudert Angeschlagene weiter.'],
    kangaroo: ['Känguru', 'Kopie', 'Macht eine Kopie, die ein paar Sekunden lang Gegner jagt.'],
    bat: ['Fledermaus', 'Schrei', 'Schreit eine Schallwelle, die alle vor ihr wegdrückt.'],
    shark: ['Hai', 'Surfen', 'Rast auf einer Welle nach vorn und rammt alle im Weg.'],
    rabbit: ['Hase', 'Neu laden', 'Sprengt alle neben sich weg, springt zwei Sekunden zurück und macht den meisten Schaden ungeschehen.'],
    elephant: ['Elefant', 'Sauger', 'Saugt alle vor sich an und pustet sie dann weg.'],
    croc: ['Krokodil', 'Biss', 'Packt einen Gegner und wirft ihn, trotz Schild, und heilt sich etwas.'],
    gorilla: ['Gorilla', 'Enter', 'Haut auf den Boden und schleudert beide Seiten weg. In der Luft kracht er erst runter.'],
    frog: ['Frosch', 'Umleitung', 'Hüpft über drei Köpfe hintereinander. Solange trifft ihn niemand.'],
    pig: ['Schweinchen', 'Bankkarte', 'Wirft eine Karte, die zurückkommt und zweimal trifft. Jeder Treffer bringt Münzen, und die machen sie stärker.'],
    armadillo: ['Gürteltier', 'Kleber', 'Spritzt eine Pfütze, die wehtut, bremst und Sprünge niedrig hält.'],
    lion: ['Löwe', 'Anpinnen', 'Wirft eine Pinnnadel, die Gegner eine Sekunde festhält. Dann fliegen sie leichter.'],
  },
};

const pt: Words = {
  level_: 'Dificuldade', anew: 'Recomeçar', title: NAME.other, intro: 'Seis contra seis. Jogue os rivais para fora da janela até acabarem as 20 vidas deles.',
  blue: 'Azul', orange: 'Laranja', lives: (n) => some(n, 'vida', 'vidas'), score: (a, b) => `Azul com ${some(a, 'vida', 'vidas')}, Laranja com ${b}`,
  you: 'Você', me: (n) => `${n} (você)`,
  go: 'Valendo!', extra: 'Prorrogação: o primeiro time a cair perde', out: (n) => `${n} offline`, broken: 'Escudo quebrado', won: 'O Azul venceu', lost: 'O Laranja venceu', draw: 'Empate',
  button: 'Ver mais',
  tips: ['Quanto mais você apanha, maior a porcentagem e mais longe você voa', 'Caiu? Segure [W] e aperte [K] para voltar', 'Segure [J] para carregar e solte para bater mais forte', 'Um golpe totalmente carregado quebra o escudo', 'No ar, segure [S] e aperte [J] para derrubar alguém'],
  tipsTouch: ['Empurre para cima ou para baixo e aperte Bater para golpear nessa direção', 'Caiu? Depois de dois pulos, aperte mais uma vez para voltar', 'Segure Bater para carregar e solte para bater mais forte', 'Quanto maior a porcentagem, mais longe o próximo golpe joga você'],
  first: 'Jogue os rivais para fora da janela. [Esc] pausa', firstTouch: 'Jogue os rivais para fora da janela',
  walk: '[A] [D] andar', twice: '[Espaço] pular, até duas vezes', leap: '[Espaço] pular', strike: '[J] bater, segure para carregar, com [W] ou [S]', hitUp: '[J] bater, com [W] ou [S]', own: '[K] especial', way: '[W]+[K] voltar', block: '[L] escudo', blockAir: '[L] escudo, no ar é esquiva', drop: '[S] descer', mute: '[M] som',
  firstPad: 'Jogue os rivais para fora da janela. {menu} pausa', tipsPad: ['Quanto mais você apanha, maior a porcentagem e mais longe você voa', 'Caiu? Depois de dois pulos, aperte {south} mais uma vez para voltar', 'Segure {west} para carregar e solte para bater mais forte', 'Um golpe totalmente carregado quebra o escudo', 'No ar, empurre {lstick} para baixo e aperte {west} para derrubar alguém'], padWalk: '{lstick} andar, para baixo para descer', padJump: '{south} pular, até duas vezes, mais uma para voltar', padHit: '{west} bater, segure para carregar, com cima ou baixo', padOwn: '{east} especial', padBlock: '{l1} {r1} escudo, no ar é esquiva', padMenu: '{menu} lutar e pausar, {view} som',
  thumbs: 'O polegar esquerdo anda, o direito tem quatro botões.', turn: 'Vire o celular para ver mais.', thumbWalk: 'Polegar esquerdo anda, puxe para baixo para descer', thumbHit: 'Para cima ou para baixo e Bater golpeia nessa direção', thumbHold: 'Segure Bater para carregar', thumbBack: 'Depois de dois pulos, Pular de novo traz você de volta',
  hit: 'Bater', jump: 'Pular', guard: 'Escudo', back: 'Voltar', backIn: (n) => `Volta em ${n} s`,
  easy: 'Fácil', normal: 'Normal', hard: 'Difícil', start: 'Lutar',
  paused: 'Pausa', resume: 'Continuar', swap: 'Trocar de bicho', again: 'Jogar de novo', hall: 'Todos os jogos',
  stats: ['Bicho', 'Nocautes', 'Quedas', 'Dano'],
  more: (size, rescue, secs) => `Peso: ${{ light: 'leve', middle: 'médio', heavy: 'pesado' }[size]} · Volta: ${{ fly: 'voando', hook: 'com uma corda', dash: 'com um impulso para cima' }[rescue]} · Especial a cada ${secs} s`,
  heroes: {
    badger: ['Ratel', 'Delete', 'Desce a tecla Delete com tudo. Nada joga mais longe quem já apanhou muito.'],
    kangaroo: ['Canguru', 'Copiar', 'Cria uma cópia que persegue os rivais por alguns segundos.'],
    bat: ['Morcego', 'Grito', 'Solta um grito que empurra todos à frente.'],
    shark: ['Tubarão', 'Surfe', 'Avança numa onda e atropela quem estiver no caminho.'],
    rabbit: ['Coelho', 'Atualizar', 'Explode quem está perto, volta dois segundos no tempo e desfaz quase todo o dano recente.'],
    elephant: ['Elefante', 'Aspirador', 'Suga quem está na frente e depois sopra para longe.'],
    croc: ['Crocodilo', 'Mordida', 'Agarra um rival e o arremessa, com ou sem escudo, e se cura um pouco.'],
    gorilla: ['Gorila', 'Enter', 'Soca o chão e joga longe os dois lados. No ar, primeiro despenca.'],
    frog: ['Sapo', 'Redirecionar', 'Quica em três cabeças seguidas. Enquanto isso, ninguém o acerta.'],
    pig: ['Porquinho', 'Cartão', 'Lança um cartão que volta e acerta na ida e na volta. Cada acerto rende moedas, e quanto mais moedas, mais dói.'],
    armadillo: ['Tatu', 'Cola', 'Espirra uma poça que machuca, deixa lento e atrapalha os pulos.'],
    lion: ['Leão', 'Fixar', 'Atira uma tachinha que prende o rival por um segundo. Preso, ele voa mais fácil.'],
  },
};

export const ALL = { zh, en, fr, de, pt };
export const LANG = document.documentElement.lang.slice(0, 2).toLowerCase();
export const T: Words = ALL[LANG as 'zh'] || en;
