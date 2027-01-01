// Everything one can read, in five languages.
import { HERO_WORDS } from '../../../shared/content/words';
import type { HeroId } from '../../../shared/content/cast';
import type { SpecialFoe } from '../../../shared/content/bigfoes';
import type { Mode, Skill } from './data';

/** The working title. It stands only here. */
export const NAME = { zh: '清理缓存', other: 'Clear the Cache' };
type Foe = Extract<SpecialFoe, 'fakeClose' | 'tabHoard' | 'stuckBar' | 'hungWindow' | 'memLeak'>;
const called = (l: keyof typeof HERO_WORDS) => Object.fromEntries(Object.entries(HERO_WORDS[l]).map(([h, w]) => [h, w[0]])) as Record<HeroId, string>;
export interface Words {
  intro: string; start: string; hall: string; modes: Record<Mode, [name: string, about: string]>;
  zones: [string, string]; level: (n: number) => string; levels: string; skip: string;
  rivals: (n: number) => string; many: string; effort: string; efforts: [string, string, string];
  hero: string; skills: Record<Skill, [name: string, about: string]>; need: (n: number) => string;
  /** `{pick}` is the key or button of an action. */
  keys: string; thumbs: string; rules: string[];
  pick: string; skill: string; hint: string; mute: string; aim: string; aim2: string; stop: string; ready: string;
  goals: string; steps: string; secs: string; score: string; points: (n: string) => string; you: string;
  foes: Record<Foe, string>; lock: (k: number, n: number) => string; dust: (k: number, n: number) => string;
  chain: (n: number) => string; mix: string; go: string; sent: (n: number) => string; got: (n: number) => string; frozen: string; clear: string; last: string; time: string;
  paused: string; resume: string; anew: string; leave: string; end: string;
  won: string; lost: string; over: string; drawn: string; took: (n: string) => string; next: string; again: string; other: string; best: string; record: string; longest: string; made: string; cleared: string; left: string; allDone: string;
  apps: string[]; names: Record<HeroId, string>;
}

const zh: Words = {
  intro: '换两颗挨着的宝石，三颗一样的连成一排就清掉。', start: '开始', hall: '全部游戏',
  modes: { level: ['闯关', '在步数用完之前做完目标，每十关有一个大弹窗怪'], duel: ['对战', '两分钟比谁分高，连锁和特殊宝石会把灰砖压给领先的人'], rush: ['限时', '90 秒，能拿多少分'], calm: ['慢慢玩', '没有时间，没有步数，想停就停'] },
  zones: ['浏览器缓存', '图片缓存'], level: (n) => `第 ${n} 关`, levels: '选一关', skip: '输三次也能去下一关',
  rivals: (n) => `${n} 个对手`, many: '对手', effort: '电脑水平', efforts: ['轻松', '普通', '困难'],
  hero: '角色', need: (n) => `清 ${n} 颗充满`,
  skills: { trade: ['偷换', '任意两颗对调，不用挨着'], smash: ['砸开', '砸掉一颗和它上下左右'], eat: ['塞满腮帮', '吞掉六颗同色的'], lift: ['吸尘器', '吸走一整列'], paint: ['变色', '把九格染成同一种颜色'], lines: ['多开', '随机三颗变成滚动条'], rest: ['慢一点', '闯关多两步，限时多五秒，对战让领先的对手停四秒，慢慢玩清掉八颗'], hop: ['跳一圈', '打开所有锁，踩掉五格灰尘'] },
  keys: '{move} 移动，按 {pick} 选中再推一个方向交换，{skill} 绝活，{hint} 提示，{pause} 暂停', thumbs: '按住一颗往旁边划，或者点两颗挨着的',
  rules: ['四颗一排变成滚动条，清掉整行或整列', 'L 形、T 形变成弹窗，炸掉周围九格', '五颗一排变成全选，和谁换就清掉谁的颜色', '两颗特殊宝石对调，效果叠加', '锁住的换不动，在旁边消就打开', '灰尘要在它上面消，文件要让它落到最底'],
  pick: '选中', skill: '绝活', hint: '提示', mute: '静音', aim: '选一格', aim2: '再选一格', stop: '取消', ready: '绝活好了',
  goals: '还要清掉', steps: '步', secs: '秒', score: '得分', points: (n) => `${n} 分`, you: '你',
  foes: { fakeClose: '假关闭按钮', tabHoard: '囤标签页', stuckBar: '卡住的进度条', hungWindow: '未响应窗口', memLeak: '内存泄漏' }, lock: (k, n) => `再走 ${k} 步，锁住 ${n} 颗`, dust: (k, n) => `再走 ${k} 步，撒 ${n} 格灰`,
  chain: (n) => `${n} 连锁`, mix: '没得换了，重新洗牌', go: '开始！', sent: (n) => `压过去 ${n} 行`, got: (n) => `被压了 ${n} 行`, frozen: '停住了', clear: '清理完成！', last: '最后三步', time: '时间到',
  paused: '已暂停', resume: '继续', anew: '重来', leave: '回到首页', end: '结束这局',
  won: '清理完成！', lost: '步数用完了', over: '时间到', drawn: '平手', took: (n) => `${n}赢了`, next: '下一关', again: '再来一局', other: '换一种玩法', best: '最好', record: '新纪录！', longest: '最长连锁', made: '做出的特殊宝石', cleared: '清掉的宝石', left: '剩下的步数', allDone: '二十关全部清完，缓存空了',
  apps: ['邮件', '新闻', '购物', '视频', '地图', '文档', '图片', '日历'], names: called('zh'),
};
const en: Words = {
  intro: 'Swap two stones side by side. Three alike in a line are cleared.', start: 'Start', hall: 'All games',
  modes: { level: ['Levels', 'Meet the goals before you run out of moves. A big popup waits at every tenth'], duel: ['Versus', 'Most points in two minutes. Chains and special stones drop grey rows on the leader'], rush: ['Timed', '90 seconds. How many points can you get?'], calm: ['No rush', 'No clock, no moves. Stop when you like'] },
  zones: ['Browser cache', 'Picture cache'], level: (n) => `Level ${n}`, levels: 'Pick a level', skip: 'Three losses open the next one too',
  rivals: (n) => `${n} ${n > 1 ? 'rivals' : 'rival'}`, many: 'Rivals', effort: 'Computer', efforts: ['Easy', 'Normal', 'Hard'],
  hero: 'Animal', need: (n) => `Ready after ${n} stones`,
  skills: { trade: ['Switch', 'Swap any two stones, near or far'], smash: ['Smash', 'Breaks one stone and the four around it'], eat: ['Full cheeks', 'Swallows six of one colour'], lift: ['Vacuum', 'Sucks up a whole column'], paint: ['Recolour', 'Paints nine cells in one colour'], lines: ['Multitask', 'Turns three random stones into scroll bars'], rest: ['Slow down', 'Two more moves in levels, five seconds when timed, stops the leading rival for four in versus, clears eight stones in no rush'], hop: ['Hop around', 'Opens all locks and wipes five dusty cells'] },
  keys: '{move} to move, {pick} to take a stone, then a direction to swap. {skill} skill, {hint} hint, {pause} pause', thumbs: 'Swipe a stone to one side, or tap two neighbours',
  rules: ['Four in a line make a scroll bar: clears its row or column', 'An L or T makes a popup: blasts nine cells', 'Five in a line make Select All: clears the colour you swap it with', 'Swap two special stones to combine them', 'Locked stones cannot move. Match beside them to open', 'Wipe dust by matching on it. Bring files down to the bottom'],
  pick: 'Take', skill: 'Skill', hint: 'Hint', mute: 'Mute', aim: 'Pick a cell', aim2: 'Pick another', stop: 'Cancel', ready: 'Skill ready',
  goals: 'Still to clear', steps: 'moves', secs: 's', score: 'Score', points: (n) => `${n} pts`, you: 'You',
  foes: { fakeClose: 'Fake close button', tabHoard: 'Tab hoard', stuckBar: 'Stuck progress bar', hungWindow: 'Hung window', memLeak: 'Memory leak' }, lock: (k, n) => `Locks ${n} in ${k} ${k > 1 ? 'moves' : 'move'}`, dust: (k, n) => `Dusts ${n} in ${k} ${k > 1 ? 'moves' : 'move'}`,
  chain: (n) => `Chain ×${n}`, mix: 'No moves left. Shuffling', go: 'Go!', sent: (n) => `${n} grey ${n > 1 ? 'rows' : 'row'} sent`, got: (n) => `${n} grey ${n > 1 ? 'rows' : 'row'}`, frozen: 'Stopped', clear: 'All clear!', last: 'Three moves left', time: 'Time is up',
  paused: 'Paused', resume: 'Resume', anew: 'Restart', leave: 'To the title', end: 'End this game',
  won: 'All clear!', lost: 'Out of moves', over: 'Time is up', drawn: 'A draw', took: (n) => `${n} wins`, next: 'Next level', again: 'Play again', other: 'Other modes', best: 'Best', record: 'New record!', longest: 'Longest chain', made: 'Special stones made', cleared: 'Stones cleared', left: 'Moves left', allDone: 'All twenty done. The cache is empty',
  apps: ['Mail', 'News', 'Shop', 'Video', 'Maps', 'Docs', 'Pics', 'Dates'], names: called('en'),
};
const fr: Words = {
  intro: 'Échangez deux pierres voisines. Trois pareilles alignées disparaissent.', start: 'Jouer', hall: 'Tous les jeux',
  modes: { level: ['Niveaux', 'Atteignez les objectifs avant la fin des coups. Un gros pop-up attend tous les dix niveaux'], duel: ['Duel', 'Le plus de points en deux minutes. Les chaînes envoient des lignes grises au premier'], rush: ['Chrono', '90 secondes. Combien de points ?'], calm: ['Sans hâte', 'Ni temps, ni coups. Arrêtez quand vous voulez'] },
  zones: ['Cache du navigateur', 'Cache d’images'], level: (n) => `Niveau ${n}`, levels: 'Choisir un niveau', skip: 'Trois défaites ouvrent aussi le suivant',
  rivals: (n) => `${n} ${n > 1 ? 'rivaux' : 'rival'}`, many: 'Rivaux', effort: 'Ordinateur', efforts: ['Facile', 'Normal', 'Difficile'],
  hero: 'Animal', need: (n) => `Prêt après ${n} pierres`,
  skills: { trade: ['Troc', 'Échange deux pierres, même éloignées'], smash: ['Choc', 'Brise une pierre et ses quatre voisines'], eat: ['Bajoues', 'Avale six pierres d’une couleur'], lift: ['Aspirateur', 'Aspire toute une colonne'], paint: ['Teinture', 'Peint neuf cases d’une seule couleur'], lines: ['Multitâche', 'Change trois pierres au hasard en barres'], rest: ['Doucement', 'Deux coups de plus en niveaux, cinq secondes au chrono, bloque le premier rival quatre secondes en duel, retire huit pierres sans hâte'], hop: ['Bonds', 'Ouvre tous les verrous et essuie cinq cases'] },
  keys: '{move} pour bouger, {pick} pour prendre, puis une direction pour échanger. {skill} atout, {hint} aide, {pause} pause', thumbs: 'Glissez une pierre sur le côté, ou touchez deux voisines',
  rules: ['Quatre alignées font une barre : vide sa ligne ou sa colonne', 'Un L ou un T fait un pop-up : souffle neuf cases', 'Cinq alignées font Tout sélectionner : retire la couleur échangée', 'Échangez deux pierres spéciales pour les combiner', 'Une pierre verrouillée ne bouge pas. Alignez à côté pour l’ouvrir', 'Alignez sur la poussière pour l’essuyer. Faites descendre les fichiers'],
  pick: 'Prendre', skill: 'Atout', hint: 'Aide', mute: 'Muet', aim: 'Choisir une case', aim2: 'Encore une', stop: 'Annuler', ready: 'Atout prêt',
  goals: 'Reste à vider', steps: 'coups', secs: 's', score: 'Score', points: (n) => `${n} pts`, you: 'Vous',
  foes: { fakeClose: 'Fausse croix', tabHoard: 'Tas d’onglets', stuckBar: 'Barre bloquée', hungWindow: 'Fenêtre figée', memLeak: 'Fuite de mémoire' }, lock: (k, n) => `En verrouille ${n} dans ${k} ${k > 1 ? 'coups' : 'coup'}`, dust: (k, n) => `En salit ${n} dans ${k} ${k > 1 ? 'coups' : 'coup'}`,
  chain: (n) => `Chaîne ×${n}`, mix: 'Aucun coup. On mélange', go: 'Partez !', sent: (n) => `${n} ${n > 1 ? 'lignes envoyées' : 'ligne envoyée'}`, got: (n) => `${n} ${n > 1 ? 'lignes grises' : 'ligne grise'}`, frozen: 'Bloqué', clear: 'Tout est vide !', last: 'Plus que trois coups', time: 'Temps écoulé',
  paused: 'Pause', resume: 'Reprendre', anew: 'Recommencer', leave: 'Accueil', end: 'Terminer la partie',
  won: 'Tout est vide !', lost: 'Plus de coups', over: 'Temps écoulé', drawn: 'Égalité', took: (n) => `Victoire : ${n}`, next: 'Niveau suivant', again: 'Rejouer', other: 'Autres modes', best: 'Record', record: 'Nouveau record !', longest: 'Plus longue chaîne', made: 'Pierres spéciales', cleared: 'Pierres retirées', left: 'Coups restants', allDone: 'Les vingt sont finis. Le cache est vide',
  apps: ['Mail', 'Infos', 'Achat', 'Vidéo', 'Plan', 'Docs', 'Photo', 'Dates'], names: called('fr'),
};
const de: Words = {
  intro: 'Tausch zwei Steine nebeneinander. Drei gleiche in einer Reihe verschwinden.', start: 'Los', hall: 'Alle Spiele',
  modes: { level: ['Level', 'Schaff die Ziele, bevor die Züge ausgehen. Jedes zehnte Level hat ein großes Pop-up'], duel: ['Duell', 'Die meisten Punkte in zwei Minuten. Ketten schicken dem Ersten graue Reihen'], rush: ['Auf Zeit', '90 Sekunden. Wie viele Punkte schaffst du?'], calm: ['In Ruhe', 'Keine Uhr, keine Züge. Hör auf, wann du willst'] },
  zones: ['Browser-Cache', 'Bilder-Cache'], level: (n) => `Level ${n}`, levels: 'Level wählen', skip: 'Drei Niederlagen öffnen auch das nächste',
  rivals: (n) => `${n} Gegner`, many: 'Gegner', effort: 'Computer', efforts: ['Leicht', 'Normal', 'Schwer'],
  hero: 'Tier', need: (n) => `Bereit nach ${n} Steinen`,
  skills: { trade: ['Austausch', 'Tauscht zwei beliebige Steine'], smash: ['Zerschlagen', 'Zerbricht einen Stein und die vier daneben'], eat: ['Hamsterbacken', 'Schluckt sechs einer Farbe'], lift: ['Staubsauger', 'Saugt eine ganze Spalte weg'], paint: ['Umfärben', 'Malt neun Felder in einer Farbe an'], lines: ['Multitasking', 'Macht drei zufällige Steine zu Scrollbalken'], rest: ['Langsam', 'Zwei Züge mehr im Level, fünf Sekunden auf Zeit, hält im Duell den besten Gegner vier Sekunden an, räumt in Ruhe acht Steine weg'], hop: ['Hüpfen', 'Öffnet alle Schlösser und wischt fünf Felder'] },
  keys: '{move} bewegen, {pick} nehmen, dann eine Richtung zum Tauschen. {skill} Fähigkeit, {hint} Tipp, {pause} Pause', thumbs: 'Wisch einen Stein zur Seite oder tipp zwei Nachbarn an',
  rules: ['Vier in einer Reihe werden ein Scrollbalken: räumt Zeile oder Spalte', 'Ein L oder T wird ein Pop-up: sprengt neun Felder', 'Fünf in einer Reihe werden Alles markieren: räumt die getauschte Farbe', 'Tausch zwei besondere Steine, um sie zu verbinden', 'Gesperrte Steine bewegen sich nicht. Räum daneben, um sie zu öffnen', 'Staub geht weg, wenn du darauf räumst. Dateien müssen nach ganz unten'],
  pick: 'Nehmen', skill: 'Fähigkeit', hint: 'Tipp', mute: 'Stumm', aim: 'Feld wählen', aim2: 'Noch eins', stop: 'Abbrechen', ready: 'Fähigkeit bereit',
  goals: 'Noch zu räumen', steps: 'Züge', secs: 's', score: 'Punkte', points: (n) => `${n} P.`, you: 'Du',
  foes: { fakeClose: 'Falsches X', tabHoard: 'Tab-Haufen', stuckBar: 'Hängender Balken', hungWindow: 'Hängendes Fenster', memLeak: 'Speicherleck' }, lock: (k, n) => `Sperrt ${n} in ${k} ${k > 1 ? 'Zügen' : 'Zug'}`, dust: (k, n) => `Staubt ${n} ein in ${k} ${k > 1 ? 'Zügen' : 'Zug'}`,
  chain: (n) => `Kette ×${n}`, mix: 'Kein Zug mehr. Wird gemischt', go: 'Los!', sent: (n) => `${n} ${n > 1 ? 'Reihen' : 'Reihe'} geschickt`, got: (n) => `${n} graue ${n > 1 ? 'Reihen' : 'Reihe'}`, frozen: 'Angehalten', clear: 'Alles leer!', last: 'Noch drei Züge', time: 'Zeit um',
  paused: 'Pause', resume: 'Weiter', anew: 'Neu starten', leave: 'Zur Startseite', end: 'Spiel beenden',
  won: 'Alles leer!', lost: 'Keine Züge mehr', over: 'Zeit um', drawn: 'Unentschieden', took: (n) => `Sieg: ${n}`, next: 'Nächstes Level', again: 'Noch mal', other: 'Andere Modi', best: 'Bestwert', record: 'Neuer Rekord!', longest: 'Längste Kette', made: 'Besondere Steine', cleared: 'Steine geräumt', left: 'Züge übrig', allDone: 'Alle zwanzig geschafft. Der Cache ist leer',
  apps: ['Mail', 'News', 'Shop', 'Video', 'Karte', 'Docs', 'Bilder', 'Datum'], names: called('de'),
};
const pt: Words = {
  intro: 'Troque duas pedras vizinhas. Três iguais em linha somem.', start: 'Jogar', hall: 'Todos os jogos',
  modes: { level: ['Fases', 'Cumpra os objetivos antes de acabar as jogadas. A cada dez fases há um pop-up gigante'], duel: ['Duelo', 'Mais pontos em dois minutos. Correntes mandam linhas cinza para quem lidera'], rush: ['Contra o tempo', '90 segundos. Quantos pontos você faz?'], calm: ['Sem pressa', 'Sem relógio, sem limite. Pare quando quiser'] },
  zones: ['Cache do navegador', 'Cache de imagens'], level: (n) => `Fase ${n}`, levels: 'Escolha a fase', skip: 'Três derrotas também abrem a próxima',
  rivals: (n) => `${n} ${n > 1 ? 'rivais' : 'rival'}`, many: 'Rivais', effort: 'Computador', efforts: ['Fácil', 'Normal', 'Difícil'],
  hero: 'Animal', need: (n) => `Pronta após ${n} pedras`,
  skills: { trade: ['Troca livre', 'Troca duas pedras, perto ou longe'], smash: ['Pancada', 'Quebra uma pedra e as quatro ao lado'], eat: ['Bochechas', 'Engole seis da mesma cor'], lift: ['Aspirador', 'Suga uma coluna inteira'], paint: ['Recolorir', 'Pinta nove casas da mesma cor'], lines: ['Multitarefa', 'Transforma três pedras em barras'], rest: ['Devagar', 'Mais duas jogadas nas fases, cinco segundos contra o tempo, para o rival que lidera por quatro no duelo, tira oito pedras sem pressa'], hop: ['Pulinhos', 'Abre todos os cadeados e limpa cinco casas'] },
  keys: '{move} para mover, {pick} para pegar, depois uma direção para trocar. {skill} habilidade, {hint} dica, {pause} pausa', thumbs: 'Deslize uma pedra para o lado ou toque em duas vizinhas',
  rules: ['Quatro em linha viram barra de rolagem: limpa a linha ou coluna', 'Um L ou T vira pop-up: explode nove casas', 'Cinco em linha viram Selecionar tudo: tira a cor trocada', 'Troque duas pedras especiais para combiná-las', 'Pedra com cadeado não se move. Combine ao lado para abrir', 'Combine sobre a poeira para limpá-la. Leve os arquivos até o fundo'],
  pick: 'Pegar', skill: 'Habilidade', hint: 'Dica', mute: 'Mudo', aim: 'Escolha uma casa', aim2: 'Mais uma', stop: 'Cancelar', ready: 'Habilidade pronta',
  goals: 'Falta limpar', steps: 'jogadas', secs: 's', score: 'Pontos', points: (n) => `${n} pts`, you: 'Você',
  foes: { fakeClose: 'X falso', tabHoard: 'Monte de abas', stuckBar: 'Barra travada', hungWindow: 'Janela travada', memLeak: 'Vazamento de memória' }, lock: (k, n) => `Tranca ${n} em ${k} ${k > 1 ? 'jogadas' : 'jogada'}`, dust: (k, n) => `Suja ${n} em ${k} ${k > 1 ? 'jogadas' : 'jogada'}`,
  chain: (n) => `Corrente ×${n}`, mix: 'Sem jogadas. Embaralhando', go: 'Já!', sent: (n) => `${n} ${n > 1 ? 'linhas enviadas' : 'linha enviada'}`, got: (n) => `${n} ${n > 1 ? 'linhas' : 'linha'} cinza`, frozen: 'Parado', clear: 'Tudo limpo!', last: 'Só mais três jogadas', time: 'Acabou o tempo',
  paused: 'Pausado', resume: 'Continuar', anew: 'Recomeçar', leave: 'Ir ao início', end: 'Encerrar partida',
  won: 'Tudo limpo!', lost: 'Acabaram as jogadas', over: 'Acabou o tempo', drawn: 'Empate', took: (n) => `Vitória: ${n}`, next: 'Próxima fase', again: 'De novo', other: 'Outros modos', best: 'Recorde', record: 'Novo recorde!', longest: 'Maior corrente', made: 'Pedras especiais', cleared: 'Pedras limpas', left: 'Jogadas restantes', allDone: 'As vinte fases acabaram. O cache está vazio',
  apps: ['Email', 'News', 'Loja', 'Vídeo', 'Mapa', 'Docs', 'Fotos', 'Datas'], names: called('pt'),
};
export const ALL = { zh, en, fr, de, pt };
const at = (typeof document === 'undefined' ? 'en' : document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
export const lang = (at in ALL ? at : 'en') as keyof typeof ALL;
export const T: Words = ALL[lang];
export const name = lang === 'zh' ? NAME.zh : NAME.other;
export const count = (n: number): string => Math.round(n).toLocaleString(lang === 'zh' ? 'en' : lang);
export const clock = (secs: number): string => { const s = Math.max(0, Math.ceil(secs)); return `${Math.floor(s / 60)}:${`${s % 60}`.padStart(2, '0')}`; };
