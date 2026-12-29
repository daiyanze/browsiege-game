// Every word of the game, in the five languages of the website. The page's own `lang` picks one.
import type { HeroId, ItemId } from './data';

/** What the game is called: only here, so that it can still be changed. */
const NAME = { zh: '全部关闭', other: 'Close All' };
type Hero = { name: string; about: string; forward: string; up: string; down: string };
export interface Words {
  title: string; intro: string;
  heroes: Record<HeroId, Hero>;
  items: Record<ItemId, { name: string; about: string }>;
  /** Beside a hero: what the special is called, and what the four bars are. */
  special: string; meters: [string, string, string, string];
  levels: [string, string, string]; start: string;
  /** Under the start page and in the pause, with keys and with thumbs. What stands in [ ] is a key, here and in the tips. */
  keys: string[]; more: string[]; thumbs: string[];
  /** On the thumb buttons, as short as can be. */
  hit: string; jump: string; trick: string; swap: string;
  /** On the page behind the way: a heading and a button for each stretch. */
  signs: string[]; buttons: string[];
  boss: string; bossTitle: string;
  first: string; firstTouch: string;
  /** One for each stretch. */
  tips: string[]; tipsTouch: string[];
  /** How fast somebody hits, in the units of a download. */
  speed: string; units: [string, string, string, string];
  ahead: string; combo: string; fight: string; clear: string; restarting: string; dazed: string; full: string; empty: string;
  move(name: string): string; took(name: string, about: string): string; about(name: string, about: string): string; tries(n: number): string;
  won: string; lost: string; stats: string[];
  again: string; other: string; hall: string; paused: string; resume: string; soundOn: string; soundOff: string; turn: string;
}

const zh: Words = {
  title: NAME.zh,
  intro: '带两个队友一路打过去，把弹窗全关掉，最后关掉“强制重启”。',
  heroes: {
    badger: { name: '蜜獾', about: '各项均衡，键锤一扫一大片。', forward: '横扫', up: '挑飞', down: '砸地' },
    kangaroo: { name: '袋鼠', about: '出拳最快，连击最长，单下较轻。', forward: '连环拳', up: '挑飞', down: '砸地' },
    gorilla: { name: '大猩猩', about: '出手慢、打得重，砸地范围最大。', forward: '回车飞键', up: '挑飞', down: '砸地' },
    fox: { name: '狐狸', about: '打得远，能把远处的怪钩到面前。', forward: '钓鱼钩', up: '挑飞', down: '砸地' },
  },
  items: { coffee: { name: '咖啡', about: '回血，队友也回一点' }, lag: { name: '卡顿', about: '所有怪物变慢 7 秒' }, cut: { name: '断电', about: '全屏打倒' } },
  special: '绝活', meters: ['血量', '力量', '速度', '出手'],
  levels: ['轻松', '普通', '难'], start: '出发',
  keys: ['[W] [A] [S] [D] 走，连按两下跑', '[J] 打', '[空格] 跳', '[K] 绝活，可加 [W] [S]', '[L] 用道具', '[Q] 换道具'],
  more: ['[J] 连按四下是一套', '[K] 绝活', '[W]+[K] 挑飞', '[S]+[K] 砸地', '[J]+[空格] 震开，花一点血', '搓招省一半能量：[S] [D] [J] 绝活，[S] [W] [J] 挑飞，[S] [S] [J] 砸地'],
  thumbs: ['“打”连点四下是一套', '推上加“绝活”是挑飞，推下是砸地', '“打”和“跳”一起按能震开，花一点血', '搓招省一半能量：下、前、打是绝活，下、上、打是挑飞，下、下、打是砸地'],
  hit: '打', jump: '跳', trick: '绝活', swap: '换道具',
  signs: ['首页', '限时特价', '自动播放', '最新评论', '系统更新'],
  buttons: ['了解更多', '加入购物车', '播放下一个', '展开回复', '稍后提醒'],
  boss: '强制重启', bossTitle: '正在更新',
  first: '[W] [A] [S] [D] 走，[J] 打，[空格]跳，往右前进', firstTouch: '左手推着走，往右前进',
  tips: ['[J] 连按四下，最后一下打飞。被围住时 [J] 和[空格]一起按', '[K] 放绝活。加 [W] 是挑飞，加 [S] 是砸地', '先按 [S] 再按 [D]，马上按 [J]：同样的绝活，能量只要一半', '[L] 用道具，[Q] 换下一个。打碎图片框能找到道具', '看地上的红圈，躲开再还手。它卡住时打得最痛快'],
  tipsTouch: ['连点“打”四下，最后一下打飞。被围住时“打”和“跳”一起按', '“绝活”加推上是挑飞，加推下是砸地', '摇杆从下转到前，马上点“打”：同样的绝活，能量只要一半', '点道具就用掉，旁边的小圆换下一个', '看地上的红圈，躲开再还手'],
  speed: '手速', units: ['KB/s', 'MB/s', 'GB/s', 'TB/s'],
  ahead: '前进', combo: '连击', fight: '弹窗来了！', clear: '清空！', restarting: '正在重启，快躲远！', dazed: '卡住了，快打！', full: '背包满了，先用一个', empty: '能量不够',
  move: (name) => `${name}！`, took: (name, about) => `${name}：${about}`, about: (name, about) => `${name}：${about}`, tries: (n) => `再来 ${n} 次`,
  won: '全部关闭！', lost: '页面没关完', stats: ['用时', '关掉弹窗', '最高连击', '受到伤害', '搓招次数', '剩余次数'],
  again: '再来一次', other: '换角色', hall: '全部游戏', paused: '暂停', resume: '继续', soundOn: '打开声音', soundOff: '关掉声音', turn: '把手机横过来玩',
};

const en: Words = {
  title: NAME.other,
  intro: 'Fight your way across the page with two teammates, shut every popup, then shut down Forced Restart.',
  heroes: {
    badger: { name: 'Honey badger', about: 'good at everything, and one swing of the key clears a crowd.', forward: 'Key sweep', up: 'Launcher', down: 'Ground slam' },
    kangaroo: { name: 'Kangaroo', about: 'the fastest fists and the longest combos, but light hits.', forward: 'Punch flurry', up: 'Launcher', down: 'Ground slam' },
    gorilla: { name: 'Gorilla', about: 'slow and heavy, with the widest ground slam.', forward: 'Flying Enter', up: 'Launcher', down: 'Ground slam' },
    fox: { name: 'Fox', about: 'a long reach, and a hook that pulls far foes close.', forward: 'Fishing hook', up: 'Launcher', down: 'Ground slam' },
  },
  items: { coffee: { name: 'Coffee', about: 'heals you, and your team a little' }, lag: { name: 'Lag', about: 'slows every foe for 7 seconds' }, cut: { name: 'Power cut', about: 'knocks down everything on screen' } },
  special: 'Special', meters: ['Health', 'Power', 'Speed', 'Attack rate'],
  levels: ['Easy', 'Normal', 'Hard'], start: 'Go',
  keys: ['[W] [A] [S] [D] walk, tap twice to run', '[J] hit', '[Space] jump', '[K] special, also with [W] or [S]', '[L] use item', '[Q] swap item'],
  more: ['[J] four times is a combo', '[K] special', '[W]+[K] launcher', '[S]+[K] ground slam', '[J]+[Space] shove everyone away for a little health', 'Moves cost half the energy: [S] [D] [J] special, [S] [W] [J] launcher, [S] [S] [J] ground slam'],
  thumbs: ['Tap Hit four times for a combo', 'Push up and tap Special to launch, push down to slam', 'Hit and Jump together shove everyone away for a little health', 'Moves cost half the energy: down, forward, Hit for the special; down, up, Hit to launch; down, down, Hit to slam'],
  hit: 'Hit', jump: 'Jump', trick: 'Special', swap: 'Swap item',
  signs: ['Home', 'Flash sale', 'Autoplay', 'New comments', 'System update'],
  buttons: ['Learn more', 'Add to cart', 'Play next', 'Show replies', 'Remind me later'],
  boss: 'Forced Restart', bossTitle: 'Updating',
  first: '[W] [A] [S] [D] to walk, [J] to hit, [Space] to jump. Head right', firstTouch: 'Push with your left thumb and head right',
  tips: ['Tap [J] four times, the last hit sends them flying. Surrounded? Press [J] and [Space] together', '[K] is your special. Add [W] to launch, add [S] to slam', 'Press [S], then [D], then [J] at once: the same special for half the energy', '[L] uses an item, [Q] picks the next. Broken picture boxes hide more', 'Watch for red circles, dodge, then hit back. Strike hardest when it freezes'],
  tipsTouch: ['Tap Hit four times, the last one sends them flying. Surrounded? Hit and Jump together', 'Special with the stick up launches, with the stick down slams', 'Roll the stick from down to forward, then tap Hit: the same special for half the energy', 'Tap the item to use it, the small button picks the next', 'Watch for red circles, dodge, then hit back'],
  speed: 'Speed', units: ['KB/s', 'MB/s', 'GB/s', 'TB/s'],
  ahead: 'Go', combo: 'hits', fight: 'Popups!', clear: 'All clear!', restarting: 'Restarting, get away!', dazed: 'It froze, hit it!', full: 'Bag full, use something first', empty: 'Not enough energy',
  move: (name) => `${name}!`, took: (name, about) => `${name}: ${about}`, about: (name, about) => `${name}: ${about}`, tries: (n) => (n === 1 ? '1 retry' : `${n} retries`),
  won: 'All closed!', lost: 'Still open', stats: ['Time', 'Popups closed', 'Best combo', 'Damage taken', 'Moves done', 'Retries left'],
  again: 'Play again', other: 'Change hero', hall: 'All games', paused: 'Paused', resume: 'Resume', soundOn: 'Sound on', soundOff: 'Sound off', turn: 'Turn your phone sideways',
};

const fr: Words = {
  title: NAME.other,
  intro: 'Traversez la page avec deux coéquipiers, fermez tous les pop-\u2060ups, puis éteignez Redémarrage Forcé.',
  heroes: {
    badger: { name: 'Ratel', about: 'bon partout, un coup de touche balaie la foule.', forward: 'Balayage', up: 'Envol', down: 'Choc au sol' },
    kangaroo: { name: 'Kangourou', about: 'les poings les plus rapides, les plus longs combos, mais des coups légers.', forward: 'Rafale de poings', up: 'Envol', down: 'Choc au sol' },
    gorilla: { name: 'Gorille', about: 'lent et lourd, avec le plus large choc au sol.', forward: 'Entrée volante', up: 'Envol', down: 'Choc au sol' },
    fox: { name: 'Renard', about: 'frappe de loin et ramène les ennemis avec son hameçon.', forward: 'Hameçon', up: 'Envol', down: 'Choc au sol' },
  },
  items: { coffee: { name: 'Café', about: 'vous soigne, et un peu l’équipe' }, lag: { name: 'Lag', about: 'ralentit tous les ennemis 7 secondes' }, cut: { name: 'Coupure', about: 'renverse tout à l’écran' } },
  special: 'Spécial', meters: ['Vie', 'Force', 'Vitesse', 'Cadence'],
  levels: ['Facile', 'Normal', 'Difficile'], start: 'C’est parti',
  // The keys are read by where they are, so on a French keyboard they have other letters.
  keys: ['[Z] [Q] [S] [D] marcher, deux fois pour courir', '[J] frapper', '[Espace] sauter', '[K] spécial, aussi avec [Z] ou [S]', '[L] utiliser l’objet', '[A] changer d’objet'],
  more: ['[J] quatre fois fait un combo', '[K] spécial', '[Z]+[K] envol', '[S]+[K] choc au sol', '[J]+[Espace] repousse tout le monde contre un peu de vie', 'Les enchaînements coûtent moitié moins d’énergie\u202f: [S] [D] [J] spécial, [S] [Z] [J] envol, [S] [S] [J] choc au sol'],
  thumbs: ['Touchez Coup quatre fois pour un combo', 'Spécial avec le stick en haut\u202f: envol, en bas\u202f: choc au sol', 'Coup et Saut ensemble repoussent tout le monde contre un peu de vie', 'Les enchaînements coûtent moitié moins d’énergie\u202f: bas, avant, Coup pour le spécial\u202f; bas, haut, Coup pour l’envol\u202f; bas, bas, Coup pour le choc'],
  hit: 'Coup', jump: 'Saut', trick: 'Spécial', swap: 'Changer d’objet',
  signs: ['Accueil', 'Vente flash', 'Lecture auto', 'Commentaires', 'Mise à jour'],
  buttons: ['En savoir plus', 'Au panier', 'Vidéo suivante', 'Voir les réponses', 'Plus tard'],
  boss: 'Redémarrage Forcé', bossTitle: 'Mise à jour',
  first: '[Z] [Q] [S] [D] pour marcher, [J] pour frapper, [Espace] pour sauter. Allez à droite', firstTouch: 'Poussez du pouce gauche et allez à droite',
  tips: ['[J] quatre fois, le dernier coup les envoie valser. Encerclé\u202f? [J] et [Espace] ensemble', '[K] lance votre spécial. Avec [Z], l’envol. Avec [S], le choc au sol', '[S], puis [D], puis [J] aussitôt\u202f: le même spécial pour moitié moins d’énergie', '[L] utilise un objet, [A] passe au suivant. Cassez les cadres d’image pour en trouver', 'Évitez les cercles rouges, puis ripostez. Frappez fort quand il se fige'],
  tipsTouch: ['Touchez Coup quatre fois, le dernier les envoie valser. Encerclé\u202f? Coup et Saut ensemble', 'Spécial avec le stick en haut\u202f: envol. En bas\u202f: choc au sol', 'Roulez le stick du bas vers l’avant, puis Coup\u202f: le même spécial pour moitié moins d’énergie', 'Touchez l’objet pour l’utiliser, le petit bouton passe au suivant', 'Évitez les cercles rouges, puis ripostez'],
  speed: 'Vitesse', units: ['Ko/s', 'Mo/s', 'Go/s', 'To/s'],
  ahead: 'Avancez', combo: 'coups', fight: 'Des pop-\u2060ups\u202f!', clear: 'Tout est fermé\u202f!', restarting: 'Il redémarre, éloignez-vous\u202f!', dazed: 'Il est figé, frappez\u202f!', full: 'Sac plein, utilisez un objet', empty: 'Pas assez d’énergie',
  move: (name) => `${name}\u202f!`, took: (name, about) => `${name}\u202f: ${about}`, about: (name, about) => `${name}\u202f: ${about}`, tries: (n) => `${n} essai${n > 1 ? 's' : ''}`,
  won: 'Tout est fermé\u202f!', lost: 'Encore ouvert', stats: ['Temps', 'Pop-\u2060ups fermés', 'Meilleur combo', 'Dégâts subis', 'Enchaînements', 'Essais restants'],
  again: 'Rejouer', other: 'Changer de héros', hall: 'Tous les jeux', paused: 'Pause', resume: 'Reprendre', soundOn: 'Activer le son', soundOff: 'Couper le son', turn: 'Tournez votre téléphone',
};

const de: Words = {
  title: NAME.other,
  intro: 'Kämpf dich mit zwei Mitstreitern über die Seite, schließ alle Pop-\u2060ups und schalte dann den Zwangsneustart ab.',
  heroes: {
    badger: { name: 'Honigdachs', about: 'kann alles gut, ein Schwung mit der Taste fegt die Menge weg.', forward: 'Tastenfeger', up: 'Hochschlag', down: 'Bodenschlag' },
    kangaroo: { name: 'Känguru', about: 'die schnellsten Fäuste und längsten Combos, aber leichte Treffer.', forward: 'Faustwirbel', up: 'Hochschlag', down: 'Bodenschlag' },
    gorilla: { name: 'Gorilla', about: 'langsam und schwer, mit dem weitesten Bodenschlag.', forward: 'Enter-Wurf', up: 'Hochschlag', down: 'Bodenschlag' },
    fox: { name: 'Fuchs', about: 'trifft weit und angelt ferne Gegner heran.', forward: 'Angelhaken', up: 'Hochschlag', down: 'Bodenschlag' },
  },
  items: { coffee: { name: 'Kaffee', about: 'heilt dich und ein wenig dein Team' }, lag: { name: 'Lag', about: 'bremst alle Gegner 7 Sekunden' }, cut: { name: 'Stromausfall', about: 'wirft alles auf dem Bildschirm um' } },
  special: 'Spezial', meters: ['Leben', 'Kraft', 'Tempo', 'Schlagtempo'],
  levels: ['Leicht', 'Normal', 'Schwer'], start: 'Los',
  keys: ['[W] [A] [S] [D] laufen, zweimal tippen zum Rennen', '[J] schlagen', '[Leertaste] springen', '[K] Spezial, auch mit [W] oder [S]', '[L] Item benutzen', '[Q] Item wechseln'],
  more: ['[J] viermal ist eine Combo', '[K] Spezial', '[W]+[K] Hochschlag', '[S]+[K] Bodenschlag', '[J]+[Leertaste] stößt alle weg, kostet etwas Leben', 'Eingaben kosten nur die halbe Energie: [S] [D] [J] Spezial, [S] [W] [J] Hochschlag, [S] [S] [J] Bodenschlag'],
  thumbs: ['Viermal auf Hau tippen ist eine Combo', 'Stick hoch und Spezial: Hochschlag, Stick runter: Bodenschlag', 'Hau und Sprung zusammen stoßen alle weg, das kostet etwas Leben', 'Eingaben kosten nur die halbe Energie: runter, vor, Hau für das Spezial; runter, hoch, Hau für den Hochschlag; runter, runter, Hau für den Bodenschlag'],
  hit: 'Hau', jump: 'Sprung', trick: 'Spezial', swap: 'Item wechseln',
  signs: ['Startseite', 'Blitzangebot', 'Autoplay', 'Kommentare', 'Systemupdate'],
  buttons: ['Mehr erfahren', 'In den Korb', 'Nächstes Video', 'Antworten zeigen', 'Später erinnern'],
  boss: 'Zwangsneustart', bossTitle: 'Update läuft',
  first: '[W] [A] [S] [D] zum Laufen, [J] zum Schlagen, [Leertaste] zum Springen. Geh nach rechts', firstTouch: 'Schieb mit dem linken Daumen und geh nach rechts',
  tips: ['Viermal [J], der letzte Schlag lässt sie fliegen. Umzingelt? [J] und [Leertaste] zusammen', '[K] ist dein Spezial. Mit [W] der Hochschlag, mit [S] der Bodenschlag', 'Erst [S], dann [D], sofort [J]: dasselbe Spezial für die halbe Energie', '[L] benutzt ein Item, [Q] nimmt das nächste. In Bilderrahmen stecken noch mehr', 'Weich den roten Kreisen aus, dann schlag zurück. Hau drauf, wenn er hängt'],
  tipsTouch: ['Viermal Hau, der letzte Schlag lässt sie fliegen. Umzingelt? Hau und Sprung zusammen', 'Spezial mit Stick nach oben: Hochschlag, nach unten: Bodenschlag', 'Roll den Stick von unten nach vorn und tipp Hau: dasselbe Spezial für die halbe Energie', 'Tipp auf das Item, um es zu benutzen, der kleine Knopf nimmt das nächste', 'Weich den roten Kreisen aus, dann schlag zurück'],
  speed: 'Tempo', units: ['KB/s', 'MB/s', 'GB/s', 'TB/s'],
  ahead: 'Weiter', combo: 'Treffer', fight: 'Pop-\u2060ups!', clear: 'Alles zu!', restarting: 'Neustart, weg da!', dazed: 'Er hängt, hau drauf!', full: 'Tasche voll, benutz erst etwas', empty: 'Zu wenig Energie',
  move: (name) => `${name}!`, took: (name, about) => `${name}: ${about}`, about: (name, about) => `${name}: ${about}`, tries: (n) => (n === 1 ? '1 Versuch' : `${n} Versuche`),
  won: 'Alles zu!', lost: 'Noch offen', stats: ['Zeit', 'Pop-\u2060ups zu', 'Beste Combo', 'Schaden', 'Eingaben', 'Versuche übrig'],
  again: 'Noch einmal', other: 'Held wechseln', hall: 'Alle Spiele', paused: 'Pause', resume: 'Weiter', soundOn: 'Ton an', soundOff: 'Ton aus', turn: 'Dreh dein Handy quer',
};

const pt: Words = {
  title: NAME.other,
  intro: 'Atravesse a página com dois parceiros, feche todos os pop-\u2060ups e, no fim, desligue o Reinício Forçado.',
  heroes: {
    badger: { name: 'Ratel', about: 'bom em tudo, uma varrida da tecla derruba a multidão.', forward: 'Varrida', up: 'Lançamento', down: 'Pancada no chão' },
    kangaroo: { name: 'Canguru', about: 'os socos mais rápidos e os maiores combos, mas golpes leves.', forward: 'Chuva de socos', up: 'Lançamento', down: 'Pancada no chão' },
    gorilla: { name: 'Gorila', about: 'lento e pesado, com a maior pancada no chão.', forward: 'Enter voador', up: 'Lançamento', down: 'Pancada no chão' },
    fox: { name: 'Raposa', about: 'alcança longe e puxa inimigos distantes com o anzol.', forward: 'Anzol', up: 'Lançamento', down: 'Pancada no chão' },
  },
  items: { coffee: { name: 'Café', about: 'cura você e um pouco a equipe' }, lag: { name: 'Lag', about: 'deixa todos os inimigos lentos por 7 segundos' }, cut: { name: 'Apagão', about: 'derruba tudo na tela' } },
  special: 'Especial', meters: ['Vida', 'Força', 'Velocidade', 'Ritmo'],
  levels: ['Fácil', 'Normal', 'Difícil'], start: 'Partir',
  keys: ['[W] [A] [S] [D] andar, dois toques para correr', '[J] bater', '[Espaço] pular', '[K] especial, também com [W] ou [S]', '[L] usar item', '[Q] trocar item'],
  more: ['[J] quatro vezes é um combo', '[K] especial', '[W]+[K] lançamento', '[S]+[K] pancada no chão', '[J]+[Espaço] afasta todos e custa um pouco de vida', 'Sequências gastam metade da energia: [S] [D] [J] especial, [S] [W] [J] lançamento, [S] [S] [J] pancada no chão'],
  thumbs: ['Toque em Bater quatro vezes para um combo', 'Especial com o direcional para cima lança, para baixo dá a pancada', 'Bater e Pular juntos afastam todos e custam um pouco de vida', 'Sequências gastam metade da energia: baixo, frente, Bater para o especial; baixo, cima, Bater para lançar; baixo, baixo, Bater para a pancada'],
  hit: 'Bater', jump: 'Pular', trick: 'Especial', swap: 'Trocar item',
  signs: ['Início', 'Oferta relâmpago', 'Reprodução', 'Comentários', 'Atualização'],
  buttons: ['Saiba mais', 'Pôr no carrinho', 'Ver o próximo', 'Ver respostas', 'Lembrar depois'],
  boss: 'Reinício Forçado', bossTitle: 'Atualizando',
  first: '[W] [A] [S] [D] para andar, [J] para bater, [Espaço] para pular. Vá para a direita', firstTouch: 'Empurre com o polegar esquerdo e vá para a direita',
  tips: ['[J] quatro vezes, o último golpe manda longe. Cercado? [J] e [Espaço] juntos', '[K] é o seu especial. Com [W], lançamento. Com [S], pancada no chão', '[S], depois [D], e logo [J]: o mesmo especial por metade da energia', '[L] usa um item, [Q] passa para o próximo. Quebre as molduras de imagem para achar mais', 'Fuja dos círculos vermelhos e revide. Bata forte quando ele travar'],
  tipsTouch: ['Toque em Bater quatro vezes, o último manda longe. Cercado? Bater e Pular juntos', 'Especial com o direcional para cima lança, para baixo dá a pancada', 'Gire o direcional de baixo para a frente e toque em Bater: o mesmo especial por metade da energia', 'Toque no item para usar, o botão pequeno passa para o próximo', 'Fuja dos círculos vermelhos e revide'],
  speed: 'Ritmo', units: ['KB/s', 'MB/s', 'GB/s', 'TB/s'],
  ahead: 'Avance', combo: 'golpes', fight: 'Pop-\u2060ups!', clear: 'Tudo fechado!', restarting: 'Reiniciando, saia de perto!', dazed: 'Travou, bata nele!', full: 'Bolsa cheia, use algo antes', empty: 'Falta energia',
  move: (name) => `${name}!`, took: (name, about) => `${name}: ${about}`, about: (name, about) => `${name}: ${about}`, tries: (n) => (n === 1 ? '1 chance' : `${n} chances`),
  won: 'Tudo fechado!', lost: 'Ainda aberto', stats: ['Tempo', 'Pop-\u2060ups fechados', 'Maior combo', 'Dano sofrido', 'Sequências', 'Chances restantes'],
  again: 'Jogar de novo', other: 'Trocar de herói', hall: 'Todos os jogos', paused: 'Pausa', resume: 'Continuar', soundOn: 'Ligar som', soundOff: 'Desligar som', turn: 'Vire o celular de lado',
};

export const ALL = { zh, en, fr, de, pt };
export const T: Words = ALL[document.documentElement.lang.slice(0, 2).toLowerCase() as 'zh'] || en;
/** The keys of the texts on a gamepad. They are where they are, so French has other letters for them. */
const BUTTONS: Record<string, string> = { W: 'up', A: 'left', S: 'down', D: 'right', J: 'west', K: 'east', L: 'north', Q: 'r1', ...(T === fr ? { Z: 'up', Q: 'left', A: 'r1' } : {}) };
/** The same line for a gamepad, with its buttons as `Pad.fill` wants them. Whatever else is a key is the space bar. */
export const forPad = (s: string): string => s.replace(/(\[\w\] ){3}\[\w\]/, '{lstick}').replace(/\[(.+?)\]/g, (_, k: string) => `{${BUTTONS[k] ?? 'south'}}`);
export const plain = (s: string): string => s.replace(/[[\]]/g, '');
