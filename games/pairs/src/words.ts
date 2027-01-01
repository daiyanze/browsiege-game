// Everything one can read, in five languages.
import type { Hard } from './data';
export type Look = 'auto' | 'light' | 'dark';
import type { Seen } from './view';

/** The working title. It stands only here. */
export const NAME = { zh: '关闭重复标签页', other: 'Close Duplicates' };

export interface Words {
  intro: string; start: string; hall: string; hards: Record<Hard, string>; level: (n: number) => string; locked: string; stars: (n: number) => string;
  /** `[x]` is an action or a key, `{x}` a button of a gamepad. */
  keys: string; thumbs: string; pad: string;
  /** Where the rest goes. `now` is for the level that changes its mind. */
  moves: Record<Seen, string>; turns: string; cover: string; pin: string; wall: string;
  /** Light or dark, and by itself as the system has it. */
  look: string; looks: Record<Look, string>; before: string; after: string;
  hint: string; shuffle: string; take: string; up: string; down: string; left: string; right: string;
  free: string; far: string; row: (n: number) => string; late: string; plus: (n: number) => string;
  paused: string; resume: string; again: string; next: string; swap: string; won: string; lost: string; all: string;
  facts: { time: string; rest: string; score: string; row: string; pairs: string; best: string }; secs: (n: number) => string;
}

const zh: Words = {
  intro: '找出两个一样的，用最多拐两个弯的线连起来，它们就关掉了。时间走完之前全部关完。', start: '开始', hall: '全部游戏', hards: { easy: '轻松', normal: '普通', hard: '困难' }, level: (n) => `第 ${n} 关`, locked: '还没解锁', stars: (n) => `${n} 颗星`,
  keys: '[move] 或方向键移动，[take] 选中，鼠标也行；[hint] 提示，[shuffle] 重排，[Esc] 暂停', thumbs: '点一个，再点另一个一样的', pad: '{lstick} 或 {cross} 移动，{south} 选中，{west} 提示，{north} 重排，{menu} 暂停',
  moves: { none: '', down: '消掉后往下落', up: '消掉后往上升', left: '消掉后往左靠', right: '消掉后往右靠', apartX: '消掉后往左右散开', apartY: '消掉后往上下散开', inX: '消掉后往左右中间挤', inY: '消掉后往上下中间挤' }, turns: '每消一对换个方向', wall: '关不掉的广告：线穿不过去，要绕开', look: '外观', looks: { auto: '随系统', light: '浅色', dark: '深色' }, before: '更前面的关', after: '更后面的关', cover: '转圈的还在加载，消掉旁边的就会出来', pin: '图钉钉住的不会动',
  hint: '提示', shuffle: '重排', take: '选中', up: '上', down: '下', left: '左', right: '右',
  free: '没有能连的了，免费重排', far: '拐弯超过两次，连不上', row: (n) => `连消 ${n} 对`, late: '还剩 10 秒', plus: (n) => `+${n} 秒`,
  paused: '已暂停', resume: '继续', again: '再来一次', next: '下一关', swap: '选关', won: '全部关闭', lost: '时间到', all: '60 关全部通过！',
  facts: { time: '用时', rest: '剩余时间', score: '得分', row: '最长连消', pairs: '关掉的', best: '本关最快' }, secs: (n) => `${n} 秒`,
};
const en: Words = {
  intro: 'Find two that match and join them by a line with no more than two corners, and both are closed. Close them all before the time is up.', start: 'Start', hall: 'All games', hards: { easy: 'Easy', normal: 'Normal', hard: 'Hard' }, level: (n) => `Level ${n}`, locked: 'Locked', stars: (n) => `${n} ${n === 1 ? 'star' : 'stars'}`,
  keys: '[move] or arrows to move, [take] to pick, or the mouse; [hint] hint, [shuffle] shuffle, [Esc] pause', thumbs: 'Tap one, then another just like it', pad: '{lstick} or {cross} to move, {south} to pick, {west} hint, {north} shuffle, {menu} pause',
  moves: { none: '', down: 'The rest falls down', up: 'The rest floats up', left: 'The rest moves left', right: 'The rest moves right', apartX: 'The rest parts left and right', apartY: 'The rest parts up and down', inX: 'The rest closes in from the sides', inY: 'The rest closes in from above and below' }, turns: 'A new direction after every pair', wall: 'These ads cannot be closed: go around them', look: 'Look', looks: { auto: 'System', light: 'Light', dark: 'Dark' }, before: 'Earlier levels', after: 'Later levels', cover: 'Some are still loading: clear one beside them', pin: 'Pinned ones never move',
  hint: 'Hint', shuffle: 'Shuffle', take: 'Pick', up: 'Up', down: 'Down', left: 'Left', right: 'Right',
  free: 'No pair left to join: shuffled for free', far: 'That takes more than two corners', row: (n) => `${n} in a row`, late: '10 seconds left', plus: (n) => `+${n} s`,
  paused: 'Paused', resume: 'Resume', again: 'Try again', next: 'Next level', swap: 'Levels', won: 'All closed', lost: 'Time is up', all: 'All 60 levels done!',
  facts: { time: 'Time', rest: 'Time left', score: 'Score', row: 'Longest row', pairs: 'Closed', best: 'Your fastest' }, secs: (n) => `${n} s`,
};
const fr: Words = {
  intro: 'Trouvez deux images identiques et reliez-les par une ligne de deux angles au plus : elles se ferment. Fermez tout avant la fin du temps.', start: 'Jouer', hall: 'Tous les jeux', hards: { easy: 'Facile', normal: 'Normal', hard: 'Difficile' }, level: (n) => `Niveau ${n}`, locked: 'Verrouillé', stars: (n) => `${n} ${n < 2 ? 'étoile' : 'étoiles'}`,
  keys: '[move] ou flèches pour bouger, [take] pour choisir, ou la souris ; [hint] indice, [shuffle] mélanger, [Esc] pause', thumbs: 'Touchez-en un, puis un autre identique', pad: '{lstick} ou {cross} pour bouger, {south} choisir, {west} indice, {north} mélanger, {menu} pause',
  moves: { none: '', down: 'Le reste tombe', up: 'Le reste monte', left: 'Le reste va à gauche', right: 'Le reste va à droite', apartX: 'Le reste s’écarte à gauche et à droite', apartY: 'Le reste s’écarte en haut et en bas', inX: 'Le reste se resserre depuis les côtés', inY: 'Le reste se resserre de haut en bas' }, turns: 'Nouvelle direction après chaque paire', wall: 'Ces pubs ne se ferment pas : contournez-les', look: 'Apparence', looks: { auto: 'Système', light: 'Clair', dark: 'Sombre' }, before: 'Niveaux précédents', after: 'Niveaux suivants', cover: 'Certains chargent encore : fermez leur voisin', pin: 'Les épinglés ne bougent pas',
  hint: 'Indice', shuffle: 'Mélanger', take: 'Choisir', up: 'Haut', down: 'Bas', left: 'Gauche', right: 'Droite',
  free: 'Plus de paire possible : mélange gratuit', far: 'Il faudrait plus de deux angles', row: (n) => `${n} de suite`, late: 'Plus que 10 secondes', plus: (n) => `+${n} s`,
  paused: 'Pause', resume: 'Reprendre', again: 'Réessayer', next: 'Niveau suivant', swap: 'Niveaux', won: 'Tout est fermé', lost: 'Temps écoulé', all: 'Les 60 niveaux sont finis !',
  facts: { time: 'Temps', rest: 'Temps restant', score: 'Score', row: 'Plus longue série', pairs: 'Fermés', best: 'Votre record' }, secs: (n) => `${n} s`,
};
const de: Words = {
  intro: 'Finde zwei gleiche und verbinde sie mit einer Linie mit höchstens zwei Ecken, dann schließen sich beide. Schließ alle, bevor die Zeit um ist.', start: 'Los', hall: 'Alle Spiele', hards: { easy: 'Leicht', normal: 'Normal', hard: 'Schwer' }, level: (n) => `Level ${n}`, locked: 'Gesperrt', stars: (n) => `${n} ${n === 1 ? 'Stern' : 'Sterne'}`,
  keys: '[move] oder Pfeile bewegen, [take] wählt, oder die Maus; [hint] Tipp, [shuffle] mischen, [Esc] Pause', thumbs: 'Tippe eins an, dann ein gleiches', pad: '{lstick} oder {cross} bewegen, {south} wählen, {west} Tipp, {north} mischen, {menu} Pause',
  moves: { none: '', down: 'Der Rest fällt nach unten', up: 'Der Rest steigt nach oben', left: 'Der Rest rückt nach links', right: 'Der Rest rückt nach rechts', apartX: 'Der Rest weicht nach links und rechts', apartY: 'Der Rest weicht nach oben und unten', inX: 'Der Rest rückt von den Seiten zur Mitte', inY: 'Der Rest rückt von oben und unten zur Mitte' }, turns: 'Nach jedem Paar eine neue Richtung', wall: 'Diese Werbung geht nicht zu: Nimm einen Umweg', look: 'Aussehen', looks: { auto: 'System', light: 'Hell', dark: 'Dunkel' }, before: 'Frühere Level', after: 'Spätere Level', cover: 'Manche laden noch: Schließ eins daneben', pin: 'Angepinnte bleiben, wo sie sind',
  hint: 'Tipp', shuffle: 'Mischen', take: 'Wählen', up: 'Hoch', down: 'Runter', left: 'Links', right: 'Rechts',
  free: 'Kein Paar mehr möglich: gratis gemischt', far: 'Das braucht mehr als zwei Ecken', row: (n) => `${n} in Folge`, late: 'Noch 10 Sekunden', plus: (n) => `+${n} s`,
  paused: 'Pause', resume: 'Weiter', again: 'Noch einmal', next: 'Nächstes Level', swap: 'Level', won: 'Alle geschlossen', lost: 'Zeit ist um', all: 'Alle 60 Level geschafft!',
  facts: { time: 'Zeit', rest: 'Restzeit', score: 'Punkte', row: 'Längste Folge', pairs: 'Geschlossen', best: 'Deine Bestzeit' }, secs: (n) => `${n} s`,
};
const pt: Words = {
  intro: 'Ache duas iguais e ligue-as com uma linha de no máximo duas curvas, e as duas se fecham. Feche todas antes de o tempo acabar.', start: 'Jogar', hall: 'Todos os jogos', hards: { easy: 'Fácil', normal: 'Normal', hard: 'Difícil' }, level: (n) => `Fase ${n}`, locked: 'Bloqueada', stars: (n) => `${n} ${n === 1 ? 'estrela' : 'estrelas'}`,
  keys: '[move] ou setas para mover, [take] para escolher, ou o mouse; [hint] dica, [shuffle] embaralhar, [Esc] pausa', thumbs: 'Toque em uma e depois em outra igual', pad: '{lstick} ou {cross} para mover, {south} escolher, {west} dica, {north} embaralhar, {menu} pausa',
  moves: { none: '', down: 'O resto cai', up: 'O resto sobe', left: 'O resto vai para a esquerda', right: 'O resto vai para a direita', apartX: 'O resto se afasta para os lados', apartY: 'O resto se afasta para cima e para baixo', inX: 'O resto se junta vindo dos lados', inY: 'O resto se junta vindo de cima e de baixo' }, turns: 'Nova direção a cada par', wall: 'Estes anúncios não fecham: contorne-os', look: 'Visual', looks: { auto: 'Sistema', light: 'Claro', dark: 'Escuro' }, before: 'Fases anteriores', after: 'Próximas fases', cover: 'Algumas ainda carregam: feche uma vizinha', pin: 'As fixadas não se movem',
  hint: 'Dica', shuffle: 'Embaralhar', take: 'Escolher', up: 'Cima', down: 'Baixo', left: 'Esquerda', right: 'Direita',
  free: 'Nenhum par possível: embaralhado de graça', far: 'Precisa de mais de duas curvas', row: (n) => `${n} seguidos`, late: 'Faltam 10 segundos', plus: (n) => `+${n} s`,
  paused: 'Pausado', resume: 'Continuar', again: 'Tentar de novo', next: 'Próxima fase', swap: 'Fases', won: 'Tudo fechado', lost: 'Tempo esgotado', all: 'As 60 fases concluídas!',
  facts: { time: 'Tempo', rest: 'Tempo restante', score: 'Pontos', row: 'Maior sequência', pairs: 'Fechadas', best: 'Seu recorde' }, secs: (n) => `${n} s`,
};
export const ALL = { zh, en, fr, de, pt };
export const lang = (document.documentElement.lang.slice(0, 2).toLowerCase() in ALL ? document.documentElement.lang.slice(0, 2).toLowerCase() : 'en') as keyof typeof ALL;
export const T: Words = ALL[lang];
export const name = lang === 'zh' ? NAME.zh : NAME.other;
