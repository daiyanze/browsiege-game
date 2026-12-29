// Every word of the game, in the five languages of the website. The page's own `lang` picks one.
import type { HeroId, ItemId } from './data';

/** What the game is called: only here, so that it can still be changed. */
const NAME = { zh: '全部关闭', other: 'Close All' };
type Hero = { name: string; about: string; forward: string; up: string; down: string; /** Everything at once. */ load: string };
export interface Words {
  title: string; intro: string;
  heroes: Record<HeroId, Hero>;
  items: Record<ItemId, { name: string; about: string }>;
  /** Beside a hero: what the special is called, and what the four bars are. */
  special: string; meters: [string, string, string, string];
  levels: [string, string, string]; start: string;
  /** Under the start page and in the pause, with keys and with thumbs. What stands in [ ] is a key, here and in the tips; %f, %u and %d are the three specials of the hero, %l is everything at once. */
  keys: string[]; more: string[]; thumbs: string[];
  /** On the thumb buttons, as short as can be. */
  hit: string; jump: string; trick: string; swap: string; over: string;
  /** On the page behind the way: a heading and a button for each stretch. */
  signs: string[]; buttons: string[];
  boss: string; bossTitle: string;
  first: string; firstTouch: string;
  /** One for each stretch. */
  tips: string[]; tipsTouch: string[];
  /** How fast somebody hits, in the units of a download. */
  speed: string; units: [string, string, string, string];
  ahead: string; combo: string; fight: string; clear: string; restarting: string; dazed: string; full: string; empty: string;
  /** Overclocked, out of a narrow escape, and a special while overclocked. */
  boosted: string; near: string; ex(name: string): string;
  move(name: string): string; took(name: string, about: string): string; about(name: string, about: string): string; tries(n: number): string;
  won: string; lost: string; stats: string[];
  again: string; other: string; hall: string; paused: string; resume: string; soundOn: string; soundOff: string; turn: string;
}

const zh: Words = {
  title: NAME.zh,
  intro: '带两个队友一路打过去，把弹窗全关掉，最后关掉“强制重启”。',
  heroes: {
    badger: { name: '蜜獾', about: '各项均衡：键锤横扫一片，会扑上去咬，还能打地洞。', forward: '横扫', up: '钻天', down: '打洞', load: '一键全删' },
    kangaroo: { name: '袋鼠', about: '拳脚最快，连击最长，能踩着怪的头一个个跳过去。', forward: '连环拳', up: '升空连踢', down: '旋风尾', load: '满屏连拳' },
    gorilla: { name: '大猩猩', about: '出手慢、打得重，能把怪抱起来砸，肚皮一顶飞一排。', forward: '回车飞键', up: '抱摔', down: '连环捶地', load: '巨型回车' },
    fox: { name: '狐狸', about: '打得最远：鱼竿抽、尾巴扫，还会留下假邮件。', forward: '钓鱼钩', up: '后空翻踢', down: '钓鱼邮件', load: '一网打尽' },
  },
  items: { coffee: { name: '咖啡', about: '回血，队友也回一点' }, lag: { name: '卡顿', about: '所有怪物变慢 7 秒' }, cut: { name: '断电', about: '全屏打倒' } },
  special: '绝活', meters: ['血量', '力量', '速度', '出手'],
  levels: ['轻松', '普通', '难'], start: '出发',
  keys: ['[W] [A] [S] [D] 走，连按两下跑', '[J] 打', '[空格] 跳', '[K] 绝活，可加 [W] [S]', '[I] 超频', '[L] 用道具', '[Q] 换道具'],
  more: ['[J] 连点是一套，第三下起加 [W] 挑到空中，再点 [J] 追上去打', '跳起来按 [S]+[J] 砸下去；打中之后随时能接 [K]', '按住 [J] 攒气。攒满两格按 [I] 超频：出手变快，绝活变强。再按 [I] 放%l', '按住 [W] 或 [S] 再按[空格]是侧闪，刚好躲开后点 [J] 能穿过一整排', '[K] %f', '[W]+[K] %u', '[S]+[K] %d', '[J]+[空格] 震开，花一点血', '搓招省一半能量：[S] [D] [J] %f，[S] [W] [J] %u，[S] [S] [J] %d'],
  thumbs: ['“打”连点是一套，第三下起推着上点，把怪挑到空中，再点就追上去打', '跳起来推下点“打”是砸下去；打中之后随时能接“绝活”', '按住“打”攒气。攒满两格点“超频”：出手变快，绝活变强。再点一次放%l', '推上或推下点“跳”是侧闪，刚好躲开后点“打”能穿过一整排', '“绝活”是%f，推上是%u，推下是%d', '“打”和“跳”一起按能震开，花一点血', '搓招省一半能量：下、前、打是%f，下、上、打是%u，下、下、打是%d'],
  hit: '打', jump: '跳', trick: '绝活', swap: '换道具', over: '超频',
  signs: ['首页', '限时特价', '自动播放', '最新评论', '系统更新'],
  buttons: ['了解更多', '加入购物车', '播放下一个', '展开回复', '稍后提醒'],
  boss: '强制重启', bossTitle: '正在更新',
  first: '[W] [A] [S] [D] 走，[J] 打，[空格]跳，往右前进', firstTouch: '左手推着走，往右前进',
  tips: ['[J] 连点是一套，第三下起加 [W] 挑到空中再追打。被围住时 [J] 和[空格]一起按', '[K] 放绝活，加 [W] 或 [S] 是另外两招。打中之后马上能接', '按住 [J] 攒气，攒满两格按 [I] 超频：出手变快，绝活变强。再按 [I] 一次全放完', '[L] 用道具，[Q] 换下一个。打碎图片框能找到道具', '看地上的红圈，按住 [W] 或 [S] 加[空格]侧闪。它卡住时打得最痛快'],
  tipsTouch: ['连点“打”是一套，第三下起推着上点能挑空追打。被围住时“打”和“跳”一起按', '“绝活”加推上或推下是另外两招。打中之后马上能接', '按住“打”攒气，攒满两格点“超频”：出手变快，绝活变强。再点一次全放完', '点道具就用掉，旁边的小圆换下一个', '看地上的红圈，推上或推下点“跳”侧闪。它卡住时打得最痛快'],
  speed: '手速', units: ['KB/s', 'MB/s', 'GB/s', 'TB/s'],
  ahead: '前进', combo: '连击', fight: '弹窗来了！', clear: '清空！', restarting: '正在重启，快躲远！', dazed: '卡住了，快打！', full: '背包满了，先用一个', empty: '能量不够',
  boosted: '超频！', near: '闪过！', ex: (name) => `${name} EX`,
  move: (name) => `${name}！`, took: (name, about) => `${name}：${about}`, about: (name, about) => `${name}：${about}`, tries: (n) => `再来 ${n} 次`,
  won: '全部关闭！', lost: '页面没关完', stats: ['用时', '关掉弹窗', '最高连击', '受到伤害', '搓招次数', '剩余次数'],
  again: '再来一次', other: '换角色', hall: '全部游戏', paused: '暂停', resume: '继续', soundOn: '打开声音', soundOff: '关掉声音', turn: '把手机横过来玩',
};

const en: Words = {
  title: NAME.other,
  intro: 'Fight your way across the page with two teammates, shut every popup, then shut down Forced Restart.',
  heroes: {
    badger: { name: 'Honey badger', about: 'good at everything: sweeps crowds with the key, bites, and tunnels under them.', forward: 'Key sweep', up: 'Sky drill', down: 'Tunnel', load: 'Delete all' },
    kangaroo: { name: 'Kangaroo', about: 'the fastest fists and feet and the longest combos, hopping from head to head.', forward: 'Punch flurry', up: 'Rising kicks', down: 'Tail spin', load: 'Fists everywhere' },
    gorilla: { name: 'Gorilla', about: 'slow and heavy: grabs and slams, and one belly bump clears a row.', forward: 'Flying Enter', up: 'Grab and slam', down: 'Ground pound', load: 'Giant Enter' },
    fox: { name: 'Fox', about: 'the longest reach: whips with the rod, slaps with the tail, leaves fake mail.', forward: 'Fishing hook', up: 'Backflip kick', down: 'Phishing mail', load: 'Chain letter' },
  },
  items: { coffee: { name: 'Coffee', about: 'heals you, and your team a little' }, lag: { name: 'Lag', about: 'slows every foe for 7 seconds' }, cut: { name: 'Power cut', about: 'knocks down everything on screen' } },
  special: 'Special', meters: ['Health', 'Power', 'Speed', 'Attack rate'],
  levels: ['Easy', 'Normal', 'Hard'], start: 'Go',
  keys: ['[W] [A] [S] [D] walk, tap twice to run', '[J] hit', '[Space] jump', '[K] special, also with [W] or [S]', '[I] overclock', '[L] use item', '[Q] swap item'],
  more: ['Keep tapping [J] for a combo. From the third hit, hold [W] to launch, then [J] again to follow', 'In the air, [S]+[J] dives. After any hit you can go straight into [K]', 'Hold [J] to charge. With two bars, [I] overclocks you: faster hits, stronger specials. [I] again for %l', '[W] or [S] with [Space] sidesteps. Dodge at the last moment, then [J] cuts through a whole row', '[K] %f', '[W]+[K] %u', '[S]+[K] %d', '[J]+[Space] shove everyone away for a little health', 'Moves cost half the energy: [S] [D] [J] %f, [S] [W] [J] %u, [S] [S] [J] %d'],
  thumbs: ['Keep tapping Hit for a combo. From the third hit, push up to launch, then tap on to follow', 'In the air, push down and tap Hit to dive. After any hit you can go straight into Special', 'Hold Hit to charge. With two bars, Boost overclocks you: faster hits, stronger specials. Tap it again for %l', 'Stick up or down with Jump sidesteps. Dodge at the last moment, then Hit cuts through a whole row', 'Special is %f, with the stick up %u, down %d', 'Hit and Jump together shove everyone away for a little health', 'Moves cost half the energy: down, forward, Hit for %f; down, up, Hit for %u; down, down, Hit for %d'],
  hit: 'Hit', jump: 'Jump', trick: 'Special', swap: 'Swap item', over: 'Boost',
  signs: ['Home', 'Flash sale', 'Autoplay', 'New comments', 'System update'],
  buttons: ['Learn more', 'Add to cart', 'Play next', 'Show replies', 'Remind me later'],
  boss: 'Forced Restart', bossTitle: 'Updating',
  first: '[W] [A] [S] [D] to walk, [J] to hit, [Space] to jump. Head right', firstTouch: 'Push with your left thumb and head right',
  tips: ['Keep tapping [J]. From the third hit, hold [W] to launch and follow. Surrounded? [J] and [Space] together', '[K] is your special, [W] or [S] with it makes two more. Go straight into them after a hit', 'Hold [J] to charge. With two bars, [I] overclocks you: faster hits, stronger specials. [I] again unleashes it all', '[L] uses an item, [Q] picks the next. Broken picture boxes hide more', 'Watch for red circles and sidestep with [W] or [S] and [Space]. Strike hardest when it freezes'],
  tipsTouch: ['Keep tapping Hit. From the third hit, push up to launch and follow. Surrounded? Hit and Jump together', 'Special with the stick up or down makes two more. Go straight into them after a hit', 'Hold Hit to charge. With two bars, Boost makes you faster and stronger. Tap it again to unleash it all', 'Tap the item to use it, the small button picks the next', 'Watch for red circles and sidestep with the stick up or down and Jump'],
  speed: 'Speed', units: ['KB/s', 'MB/s', 'GB/s', 'TB/s'],
  ahead: 'Go', combo: 'hits', fight: 'Popups!', clear: 'All clear!', restarting: 'Restarting, get away!', dazed: 'It froze, hit it!', full: 'Bag full, use something first', empty: 'Not enough energy',
  boosted: 'Overclocked!', near: 'Dodged!', ex: (name) => `${name} EX`,
  move: (name) => `${name}!`, took: (name, about) => `${name}: ${about}`, about: (name, about) => `${name}: ${about}`, tries: (n) => (n === 1 ? '1 retry' : `${n} retries`),
  won: 'All closed!', lost: 'Still open', stats: ['Time', 'Popups closed', 'Best combo', 'Damage taken', 'Moves done', 'Retries left'],
  again: 'Play again', other: 'Change hero', hall: 'All games', paused: 'Paused', resume: 'Resume', soundOn: 'Sound on', soundOff: 'Sound off', turn: 'Turn your phone sideways',
};

const fr: Words = {
  title: NAME.other,
  intro: 'Traversez la page avec deux coéquipiers, fermez tous les pop-\u2060ups, puis éteignez Redémarrage Forcé.',
  heroes: {
    badger: { name: 'Ratel', about: 'bon partout\u202f: il balaie, il mord et creuse sous les ennemis.', forward: 'Balayage', up: 'Vrille', down: 'Tunnel', load: 'Tout supprimer' },
    kangaroo: { name: 'Kangourou', about: 'les poings et les pieds les plus rapides, et il saute de tête en tête.', forward: 'Rafale de poings', up: 'Envolée de coups', down: 'Queue tournante', load: 'Pluie de poings' },
    gorilla: { name: 'Gorille', about: 'lent et lourd\u202f: il saisit, il écrase, et son ventre renverse une rangée.', forward: 'Entrée volante', up: 'Prise au sol', down: 'Martèlement', load: 'Entrée géante' },
    fox: { name: 'Renard', about: 'la plus longue portée\u202f: canne, queue et faux courrier piégé.', forward: 'Hameçon', up: 'Salto', down: 'Courrier piégé', load: 'Lettre en chaîne' },
  },
  items: { coffee: { name: 'Café', about: 'vous soigne, et un peu l’équipe' }, lag: { name: 'Lag', about: 'ralentit tous les ennemis 7 secondes' }, cut: { name: 'Coupure', about: 'renverse tout à l’écran' } },
  special: 'Spécial', meters: ['Vie', 'Force', 'Vitesse', 'Cadence'],
  levels: ['Facile', 'Normal', 'Difficile'], start: 'C’est parti',
  // The keys are read by where they are, so on a French keyboard they have other letters.
  keys: ['[Z] [Q] [S] [D] marcher, deux fois pour courir', '[J] frapper', '[Espace] sauter', '[K] spécial, aussi avec [Z] ou [S]', '[I] surcadencer', '[L] utiliser l’objet', '[A] changer d’objet'],
  more: ['[J] à la suite fait un combo. Dès le troisième coup, [Z] envoie en l’air, puis [J] pour suivre', 'En l’air, [S]+[J] plonge. Après un coup réussi, enchaînez avec [K]', 'Gardez [J] enfoncé pour charger. Avec deux barres, [I] surcadence\u202f: coups plus rapides, spéciaux plus forts. Encore [I]\u202f: %l', '[Z] ou [S] avec [Espace] fait un pas de côté. Esquivez au dernier moment, puis [J] traverse toute une rangée', '[K] %f', '[Z]+[K] %u', '[S]+[K] %d', '[J]+[Espace] repousse tout le monde contre un peu de vie', 'Les enchaînements coûtent moitié moins d’énergie\u202f: [S] [D] [J] %f, [S] [Z] [J] %u, [S] [S] [J] %d'],
  thumbs: ['Coup à la suite fait un combo. Dès le troisième, stick en haut pour envoyer en l’air, puis Coup pour suivre', 'En l’air, stick en bas et Coup pour plonger. Après un coup réussi, enchaînez avec Spécial', 'Gardez Coup enfoncé pour charger. Avec deux barres, Turbo accélère les coups et renforce les spéciaux. Encore Turbo\u202f: %l', 'Stick en haut ou en bas et Saut\u202f: pas de côté. Esquivez au dernier moment, puis Coup traverse toute une rangée', 'Spécial\u202f: %f, stick en haut\u202f: %u, en bas\u202f: %d', 'Coup et Saut ensemble repoussent tout le monde contre un peu de vie', 'Les enchaînements coûtent moitié moins d’énergie\u202f: bas, avant, Coup\u202f: %f\u202f; bas, haut, Coup\u202f: %u\u202f; bas, bas, Coup\u202f: %d'],
  hit: 'Coup', jump: 'Saut', trick: 'Spécial', swap: 'Changer d’objet', over: 'Turbo',
  signs: ['Accueil', 'Vente flash', 'Lecture auto', 'Commentaires', 'Mise à jour'],
  buttons: ['En savoir plus', 'Au panier', 'Vidéo suivante', 'Voir les réponses', 'Plus tard'],
  boss: 'Redémarrage Forcé', bossTitle: 'Mise à jour',
  first: '[Z] [Q] [S] [D] pour marcher, [J] pour frapper, [Espace] pour sauter. Allez à droite', firstTouch: 'Poussez du pouce gauche et allez à droite',
  tips: ['Enchaînez [J]. Dès le troisième coup, [Z] envoie en l’air. Encerclé\u202f? [J] et [Espace] ensemble', '[K] lance votre spécial, [Z] ou [S] en donne deux autres. Enchaînez-les après un coup', 'Gardez [J] enfoncé pour charger. Avec deux barres, [I] vous surcadence\u202f: plus vite, plus fort. Encore [I] pour tout lâcher', '[L] utilise un objet, [A] passe au suivant. Cassez les cadres d’image pour en trouver', 'Évitez les cercles rouges\u202f: [Z] ou [S] avec [Espace] fait un pas de côté. Frappez fort quand il se fige'],
  tipsTouch: ['Enchaînez Coup. Dès le troisième, stick en haut pour envoyer en l’air. Encerclé\u202f? Coup et Saut ensemble', 'Spécial avec le stick en haut ou en bas en donne deux autres. Enchaînez-les après un coup', 'Gardez Coup enfoncé pour charger. Avec deux barres, Turbo\u202f: plus vite, plus fort. Encore une fois pour tout lâcher', 'Touchez l’objet pour l’utiliser, le petit bouton passe au suivant', 'Évitez les cercles rouges\u202f: stick en haut ou en bas et Saut'],
  speed: 'Vitesse', units: ['Ko/s', 'Mo/s', 'Go/s', 'To/s'],
  ahead: 'Avancez', combo: 'coups', fight: 'Des pop-\u2060ups\u202f!', clear: 'Tout est fermé\u202f!', restarting: 'Il redémarre, éloignez-vous\u202f!', dazed: 'Il est figé, frappez\u202f!', full: 'Sac plein, utilisez un objet', empty: 'Pas assez d’énergie',
  boosted: 'Surcadencé\u202f!', near: 'Esquivé\u202f!', ex: (name) => `${name} EX`,
  move: (name) => `${name}\u202f!`, took: (name, about) => `${name}\u202f: ${about}`, about: (name, about) => `${name}\u202f: ${about}`, tries: (n) => `${n} essai${n > 1 ? 's' : ''}`,
  won: 'Tout est fermé\u202f!', lost: 'Encore ouvert', stats: ['Temps', 'Pop-\u2060ups fermés', 'Meilleur combo', 'Dégâts subis', 'Enchaînements', 'Essais restants'],
  again: 'Rejouer', other: 'Changer de héros', hall: 'Tous les jeux', paused: 'Pause', resume: 'Reprendre', soundOn: 'Activer le son', soundOff: 'Couper le son', turn: 'Tournez votre téléphone',
};

const de: Words = {
  title: NAME.other,
  intro: 'Kämpf dich mit zwei Mitstreitern über die Seite, schließ alle Pop-\u2060ups und schalte dann den Zwangsneustart ab.',
  heroes: {
    badger: { name: 'Honigdachs', about: 'kann alles gut: fegt mit der Taste, beißt zu und gräbt sich durch.', forward: 'Tastenfeger', up: 'Himmelsbohrer', down: 'Tunnel', load: 'Alles löschen' },
    kangaroo: { name: 'Känguru', about: 'die schnellsten Fäuste und Füße, hüpft von Kopf zu Kopf.', forward: 'Faustwirbel', up: 'Steigkicks', down: 'Schwanzkreisel', load: 'Fäuste überall' },
    gorilla: { name: 'Gorilla', about: 'langsam und schwer: packt zu, wirft, und sein Bauch räumt eine Reihe ab.', forward: 'Enter-Wurf', up: 'Packen und Werfen', down: 'Trommelschlag', load: 'Riesen-Enter' },
    fox: { name: 'Fuchs', about: 'die größte Reichweite: Angel, Schwanz und falsche Post.', forward: 'Angelhaken', up: 'Saltokick', down: 'Phishing-Mail', load: 'Kettenbrief' },
  },
  items: { coffee: { name: 'Kaffee', about: 'heilt dich und ein wenig dein Team' }, lag: { name: 'Lag', about: 'bremst alle Gegner 7 Sekunden' }, cut: { name: 'Stromausfall', about: 'wirft alles auf dem Bildschirm um' } },
  special: 'Spezial', meters: ['Leben', 'Kraft', 'Tempo', 'Schlagtempo'],
  levels: ['Leicht', 'Normal', 'Schwer'], start: 'Los',
  keys: ['[W] [A] [S] [D] laufen, zweimal tippen zum Rennen', '[J] schlagen', '[Leertaste] springen', '[K] Spezial, auch mit [W] oder [S]', '[I] übertakten', '[L] Item benutzen', '[Q] Item wechseln'],
  more: ['[J] immer weiter ist eine Combo. Ab dem dritten Schlag wirft [W] hoch, dann [J] hinterher', 'In der Luft stürzt [S]+[J] herab. Nach jedem Treffer geht es direkt mit [K] weiter', 'Halt [J] zum Aufladen. Mit zwei Balken übertaktet dich [I]: schnellere Schläge, stärkere Spezials. Noch einmal [I]: %l', '[W] oder [S] mit [Leertaste] weicht zur Seite aus. Im letzten Moment, dann schlägt [J] durch eine ganze Reihe', '[K] %f', '[W]+[K] %u', '[S]+[K] %d', '[J]+[Leertaste] stößt alle weg, kostet etwas Leben', 'Eingaben kosten nur die halbe Energie: [S] [D] [J] %f, [S] [W] [J] %u, [S] [S] [J] %d'],
  thumbs: ['Immer weiter Hau ist eine Combo. Ab dem dritten Schlag Stick hoch zum Hochwerfen, dann weiter tippen', 'In der Luft Stick runter und Hau: Sturzflug. Nach jedem Treffer geht es direkt mit Spezial weiter', 'Halt Hau zum Aufladen. Mit zwei Balken macht Turbo dich schneller und die Spezials stärker. Noch einmal Turbo: %l', 'Stick hoch oder runter mit Sprung weicht zur Seite aus. Im letzten Moment, dann schlägt Hau durch eine ganze Reihe', 'Spezial: %f, Stick hoch: %u, runter: %d', 'Hau und Sprung zusammen stoßen alle weg, das kostet etwas Leben', 'Eingaben kosten nur die halbe Energie: runter, vor, Hau: %f; runter, hoch, Hau: %u; runter, runter, Hau: %d'],
  hit: 'Hau', jump: 'Sprung', trick: 'Spezial', swap: 'Item wechseln', over: 'Turbo',
  signs: ['Startseite', 'Blitzangebot', 'Autoplay', 'Kommentare', 'Systemupdate'],
  buttons: ['Mehr erfahren', 'In den Korb', 'Nächstes Video', 'Antworten zeigen', 'Später erinnern'],
  boss: 'Zwangsneustart', bossTitle: 'Update läuft',
  first: '[W] [A] [S] [D] zum Laufen, [J] zum Schlagen, [Leertaste] zum Springen. Geh nach rechts', firstTouch: 'Schieb mit dem linken Daumen und geh nach rechts',
  tips: ['Immer weiter [J]. Ab dem dritten Schlag wirft [W] sie hoch. Umzingelt? [J] und [Leertaste] zusammen', '[K] ist dein Spezial, mit [W] oder [S] gibt es zwei weitere. Direkt nach einem Treffer einsetzen', 'Halt [J] zum Aufladen. Mit zwei Balken übertaktet dich [I]: schneller und stärker. Noch einmal [I] lässt alles auf einmal los', '[L] benutzt ein Item, [Q] nimmt das nächste. In Bilderrahmen stecken noch mehr', 'Weich den roten Kreisen aus: [W] oder [S] mit [Leertaste]. Hau drauf, wenn er hängt'],
  tipsTouch: ['Immer weiter Hau. Ab dem dritten Schlag wirft Stick hoch sie in die Luft. Umzingelt? Hau und Sprung zusammen', 'Spezial mit Stick hoch oder runter: zwei weitere. Direkt nach einem Treffer einsetzen', 'Halt Hau zum Aufladen. Mit zwei Balken macht Turbo dich schneller und stärker. Noch einmal lässt alles los', 'Tipp auf das Item, um es zu benutzen, der kleine Knopf nimmt das nächste', 'Weich den roten Kreisen aus: Stick hoch oder runter mit Sprung'],
  speed: 'Tempo', units: ['KB/s', 'MB/s', 'GB/s', 'TB/s'],
  ahead: 'Weiter', combo: 'Treffer', fight: 'Pop-\u2060ups!', clear: 'Alles zu!', restarting: 'Neustart, weg da!', dazed: 'Er hängt, hau drauf!', full: 'Tasche voll, benutz erst etwas', empty: 'Zu wenig Energie',
  boosted: 'Übertaktet!', near: 'Ausgewichen!', ex: (name) => `${name} EX`,
  move: (name) => `${name}!`, took: (name, about) => `${name}: ${about}`, about: (name, about) => `${name}: ${about}`, tries: (n) => (n === 1 ? '1 Versuch' : `${n} Versuche`),
  won: 'Alles zu!', lost: 'Noch offen', stats: ['Zeit', 'Pop-\u2060ups zu', 'Beste Combo', 'Schaden', 'Eingaben', 'Versuche übrig'],
  again: 'Noch einmal', other: 'Held wechseln', hall: 'Alle Spiele', paused: 'Pause', resume: 'Weiter', soundOn: 'Ton an', soundOff: 'Ton aus', turn: 'Dreh dein Handy quer',
};

const pt: Words = {
  title: NAME.other,
  intro: 'Atravesse a página com dois parceiros, feche todos os pop-\u2060ups e, no fim, desligue o Reinício Forçado.',
  heroes: {
    badger: { name: 'Ratel', about: 'bom em tudo: varre com a tecla, morde e cava por baixo.', forward: 'Varrida', up: 'Broca', down: 'Túnel', load: 'Excluir tudo' },
    kangaroo: { name: 'Canguru', about: 'os socos e chutes mais rápidos, pulando de cabeça em cabeça.', forward: 'Chuva de socos', up: 'Chutes no ar', down: 'Giro de cauda', load: 'Punhos por toda parte' },
    gorilla: { name: 'Gorila', about: 'lento e pesado: agarra, esmaga, e a barriga derruba uma fila.', forward: 'Enter voador', up: 'Agarrão', down: 'Pancadas no chão', load: 'Enter gigante' },
    fox: { name: 'Raposa', about: 'o maior alcance: vara, cauda e correio falso.', forward: 'Anzol', up: 'Mortal com chute', down: 'Correio falso', load: 'Corrente' },
  },
  items: { coffee: { name: 'Café', about: 'cura você e um pouco a equipe' }, lag: { name: 'Lag', about: 'deixa todos os inimigos lentos por 7 segundos' }, cut: { name: 'Apagão', about: 'derruba tudo na tela' } },
  special: 'Especial', meters: ['Vida', 'Força', 'Velocidade', 'Ritmo'],
  levels: ['Fácil', 'Normal', 'Difícil'], start: 'Partir',
  keys: ['[W] [A] [S] [D] andar, dois toques para correr', '[J] bater', '[Espaço] pular', '[K] especial, também com [W] ou [S]', '[I] acelerar', '[L] usar item', '[Q] trocar item'],
  more: ['[J] sem parar faz um combo. Do terceiro golpe em diante, [W] lança para o alto e [J] vai atrás', 'No ar, [S]+[J] mergulha. Depois de acertar, emende com [K]', 'Segure [J] para carregar. Com duas barras, [I] acelera você: golpes mais rápidos, especiais mais fortes. [I] de novo: %l', '[W] ou [S] com [Espaço] desvia para o lado. Desvie no último instante e [J] atravessa uma fila inteira', '[K] %f', '[W]+[K] %u', '[S]+[K] %d', '[J]+[Espaço] afasta todos e custa um pouco de vida', 'Sequências gastam metade da energia: [S] [D] [J] %f, [S] [W] [J] %u, [S] [S] [J] %d'],
  thumbs: ['Bater sem parar faz um combo. Do terceiro golpe em diante, direcional para cima lança, e tocar de novo vai atrás', 'No ar, direcional para baixo e Bater mergulha. Depois de acertar, emende com Especial', 'Segure Bater para carregar. Com duas barras, Turbo deixa você mais rápido e os especiais mais fortes. Turbo de novo: %l', 'Direcional para cima ou para baixo com Pular desvia para o lado. Desvie no último instante e Bater atravessa uma fila inteira', 'Especial: %f, para cima: %u, para baixo: %d', 'Bater e Pular juntos afastam todos e custam um pouco de vida', 'Sequências gastam metade da energia: baixo, frente, Bater: %f; baixo, cima, Bater: %u; baixo, baixo, Bater: %d'],
  hit: 'Bater', jump: 'Pular', trick: 'Especial', swap: 'Trocar item', over: 'Turbo',
  signs: ['Início', 'Oferta relâmpago', 'Reprodução', 'Comentários', 'Atualização'],
  buttons: ['Saiba mais', 'Pôr no carrinho', 'Ver o próximo', 'Ver respostas', 'Lembrar depois'],
  boss: 'Reinício Forçado', bossTitle: 'Atualizando',
  first: '[W] [A] [S] [D] para andar, [J] para bater, [Espaço] para pular. Vá para a direita', firstTouch: 'Empurre com o polegar esquerdo e vá para a direita',
  tips: ['Continue com [J]. Do terceiro golpe em diante, [W] lança para o alto. Cercado? [J] e [Espaço] juntos', '[K] é o seu especial, com [W] ou [S] há mais dois. Emende depois de acertar', 'Segure [J] para carregar. Com duas barras, [I] acelera você: mais rápido e mais forte. [I] de novo solta tudo de uma vez', '[L] usa um item, [Q] passa para o próximo. Quebre as molduras de imagem para achar mais', 'Fuja dos círculos vermelhos: [W] ou [S] com [Espaço] desvia. Bata forte quando ele travar'],
  tipsTouch: ['Continue tocando em Bater. Do terceiro em diante, para cima lança. Cercado? Bater e Pular juntos', 'Especial para cima ou para baixo: mais dois golpes. Emende depois de acertar', 'Segure Bater para carregar. Com duas barras, Turbo: mais rápido e mais forte. De novo solta tudo de uma vez', 'Toque no item para usar, o botão pequeno passa para o próximo', 'Fuja dos círculos vermelhos: direcional para cima ou para baixo com Pular'],
  speed: 'Ritmo', units: ['KB/s', 'MB/s', 'GB/s', 'TB/s'],
  ahead: 'Avance', combo: 'golpes', fight: 'Pop-\u2060ups!', clear: 'Tudo fechado!', restarting: 'Reiniciando, saia de perto!', dazed: 'Travou, bata nele!', full: 'Bolsa cheia, use algo antes', empty: 'Falta energia',
  boosted: 'Acelerado!', near: 'Esquivou!', ex: (name) => `${name} EX`,
  move: (name) => `${name}!`, took: (name, about) => `${name}: ${about}`, about: (name, about) => `${name}: ${about}`, tries: (n) => (n === 1 ? '1 chance' : `${n} chances`),
  won: 'Tudo fechado!', lost: 'Ainda aberto', stats: ['Tempo', 'Pop-\u2060ups fechados', 'Maior combo', 'Dano sofrido', 'Sequências', 'Chances restantes'],
  again: 'Jogar de novo', other: 'Trocar de herói', hall: 'Todos os jogos', paused: 'Pausa', resume: 'Continuar', soundOn: 'Ligar som', soundOff: 'Desligar som', turn: 'Vire o celular de lado',
};

export const ALL = { zh, en, fr, de, pt };
export const T: Words = ALL[document.documentElement.lang.slice(0, 2).toLowerCase() as 'zh'] || en;
/** The keys of the texts on a gamepad. They are where they are, so French has other letters for them. */
const BUTTONS: Record<string, string> = { W: 'up', A: 'left', S: 'down', D: 'right', J: 'west', K: 'east', L: 'north', I: 'r2', Q: 'r1', ...(T === fr ? { Z: 'up', Q: 'left', A: 'r1' } : {}) };
/** The same line for a gamepad, with its buttons as `Pad.fill` wants them. Whatever else is a key is the space bar. */
export const forPad = (s: string): string => s.replace(/(\[\w\] ){3}\[\w\]/, '{lstick}').replace(/\[(.+?)\]/g, (_, k: string) => `{${BUTTONS[k] ?? 'south'}}`);
export const plain = (s: string): string => s.replace(/[[\]]/g, '');
