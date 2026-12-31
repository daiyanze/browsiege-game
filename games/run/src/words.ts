// Every word the shooter shows, in the five languages of the website. The page's own `lang` picks one.
import type { GunId, HeroId } from './data';

/** What the game is called. It stands here and nowhere else, so that another name is one change. */
export const NAME = { zh: '滚到底', other: 'Scroll to End' };

type Friend = 'panda' | 'frog' | 'rabbit' | 'owl';
/** In all of these, [A] is the key where a US keyboard has its A. `caps` puts in what is printed on it. */
export interface Words {
  intro: string; heroes: Record<HeroId, [name: string, about: string]>; guns: Record<GunId, string>; friends: Record<Friend, string>;
  easy: string; normal: string; start: string; colon: string; comma: string;
  /** Keys and what they do. The first list is for the title, the other for the pause. */
  keys: [string, string][]; more: [string, string][]; thumbs: string; moreThumbs: string[]; turn: string;
  /** On the round buttons of a phone, so as short as can be. */
  fire: string; jump: string; bomb: string; enter: string; leave: string;
  place: string; boss: string; go: string; jam: string; jammed: string; ready: string; saved(n: number): string;
  freed: Record<Friend, string>; lost: string; /** With friends: out of lives for now. */ friendsGo: string; empty: string; enterKey: string; leaveKey: string;
  high: string; low: string; bombs: string; heart: string; lives(n: number): string; gap: string;
  won: string; over: string; score(n: number): string;
  time: string; took(min: number, sec: number): string; beaten: string; foes(n: number): string; fell: string; times(n: number): string; rescued: string; nobody: string;
  paused: string; resume: string; swap: string; again: string; anew: string; hall: string; soundOn: string; soundOff: string;
  /** From where on a tip shows, with keys and with thumbs. */
  tips: [string, string][];
}
export const TIPS_AT = [0, 900, 1380, 2300, 3400];

const zh: Words = {
  intro: '在巨大的键盘上边跑边开火，救出锁在文件夹里的动物，打到最后那台卡纸的打印机。',
  heroes: { badger: ['蜜獾', '锤子能一下砸到身边所有怪。'], kangaroo: ['袋鼠', '跳得最高，近身出拳最快。'], gorilla: ['大猩猩', '刷新弹炸得更宽，近身最疼。'], fox: ['狐狸', '绳子够得最远，近身不用贴脸。'] },
  guns: { pistol: 'Ping 手枪', rapid: '连点机枪', spread: '粘贴霰弹', beam: '加载条光束', rocket: 'DDoS 火箭筒' },
  friends: { panda: '熊猫', frog: '青蛙', rabbit: '兔子', owl: '猫头鹰' },
  easy: '轻松 5 颗心', normal: '普通 3 颗心', start: '出发', colon: '：', comma: '、',
  keys: [['[A] [D]', '走'], ['[W] [S]', '朝上瞄、蹲下'], ['[J]', '开火，按住连发'], ['[空格]', '跳'], ['[K]', '刷新弹'], ['[E]', '上下车'], ['[Shift]', '站着瞄准']],
  more: [['[S]+[空格]', '跳下平台'], ['[M]', '静音']],
  thumbs: '横过来玩。左手推着走和瞄准，右手按住“开火”。', moreThumbs: ['推到底是走，轻推只瞄准', '往下推蹲下', '往下推再按“跳”，跳下平台', '走到鼠标车旁边会出现“上车”'], turn: '把手机横过来玩',
  fire: '开火', jump: '跳', bomb: '弹', enter: '上车', leave: '下车',
  place: '第 1 关　键盘平原', boss: '卡纸打印机', go: '往前走 →', jam: '卡纸了！快打它的嘴', jammed: '卡纸了！', ready: '打印中', saved: (n) => `救出 ${n} / 4`,
  freed: { panda: '熊猫得救了', frog: '青蛙得救了', rabbit: '兔子得救了', owl: '猫头鹰得救了' }, friendsGo: '没命了，朋友打赢下一场你就回来', lost: '跑丢了一只', empty: '子弹打完，换回 Ping 手枪', enterKey: '按 [E] 上车', leaveKey: '按 [E] 下车',
  high: '↗ 上路：有动物等着救', low: '下路：怪多，补给多 →', bombs: '刷新弹 +5', heart: '+1 心', lives: (n) => `还能再来 ${n} 次`, gap: '车过不去，下车跳过去',
  won: '过关！', over: '没站起来', score: (n) => `${n} 分`,
  time: '用时', took: (m, s) => `${m} 分 ${s} 秒`, beaten: '打掉', foes: (n) => `${n} 只怪`, fell: '倒下', times: (n) => `${n} 次`, rescued: '救出', nobody: '还没有',
  paused: '暂停', resume: '继续', swap: '换角色', again: '从这里继续', anew: '再玩一次', hall: '全部游戏', soundOn: '打开声音', soundOff: '关掉声音',
  tips: [
    ['[A] [D] 走，[空格] 跳，[J] 开火', '左手推着走，右手“开火”按住不放'],
    ['[W] 朝上瞄，[S] 蹲下躲子弹', '往上推朝上瞄，往下推蹲下躲子弹'],
    ['[K] 扔刷新弹，锁住的文件夹打开就能救人', '“弹”是刷新弹，打开文件夹能救动物'],
    ['按住 [Shift] 站着瞄准，[S] 加 [空格] 跳下平台', '轻推只瞄准不走，往下推再按“跳”跳下平台'],
    ['带锁的付费墙挡子弹，用刷新弹炸', '付费墙挡子弹，用“弹”炸'],
  ],
};

const en: Words = {
  intro: 'Run and shoot across a giant keyboard, free the animals locked in folders, and take on the jammed printer at the end.',
  heroes: { badger: ['Honey badger', 'One swing of the hammer hits everyone close by.'], kangaroo: ['Kangaroo', 'Jumps highest and punches fastest.'], gorilla: ['Gorilla', 'Wider F5 bombs, and the hardest punch.'], fox: ['Fox', 'A long rope, so no need to get close.'] },
  guns: { pistol: 'Ping Pistol', rapid: 'Autoclicker', spread: 'Paste Shotgun', beam: 'Loading Beam', rocket: 'DDoS Rockets' },
  friends: { panda: 'panda', frog: 'frog', rabbit: 'rabbit', owl: 'owl' },
  easy: 'Easy, 5 hearts', normal: 'Normal, 3 hearts', start: 'Go', colon: ': ', comma: ', ',
  keys: [['[A] [D]', 'walk'], ['[W] [S]', 'aim up, crouch'], ['[J]', 'shoot, hold to keep firing'], ['[Space]', 'jump'], ['[K]', 'F5 bomb'], ['[E]', 'get in or out'], ['[Shift]', 'stand and aim']],
  more: [['[S]+[Space]', 'drop off a ledge'], ['[M]', 'mute']],
  thumbs: 'Turn your phone sideways. Walk and aim on the left, hold “Fire” on the right.', moreThumbs: ['Push all the way to walk, lightly to aim', 'Push down to crouch', 'Push down and tap “Jump” to drop off a ledge', '“Ride” shows up beside the mouse car'], turn: 'Turn your phone sideways',
  fire: 'Fire', jump: 'Jump', bomb: 'Bomb', enter: 'Ride', leave: 'Exit',
  place: 'Level 1: Keyboard Plains', boss: 'Paper-Jam Printer', go: 'Move on →', jam: 'Paper jam! Shoot its mouth', jammed: 'JAMMED!', ready: 'PRINTING', saved: (n) => `Rescued ${n} / 4`,
  freed: { panda: 'The panda is free', frog: 'The frog is free', rabbit: 'The rabbit is free', owl: 'The owl is free' }, friendsGo: 'Out of lives. You are back when your friends win the next fight', lost: 'One of them ran off', empty: 'Out of ammo, back to the Ping Pistol', enterKey: '[E] to get in', leaveKey: '[E] to get out',
  high: '↗ High road: someone needs help', low: 'Low road: more foes, more supplies →', bombs: 'F5 bombs +5', heart: '+1 heart', lives: (n) => `Lives left: ${n}`, gap: 'Too wide to drive. Get out and jump',
  won: 'Level clear!', over: 'Down and out', score: (n) => `${n} points`,
  time: 'Time', took: (m, s) => `${m} min ${s} s`, beaten: 'Foes beaten', foes: (n) => `${n}`, fell: 'Knocked out', times: (n) => (n === 1 ? 'once' : `${n} times`), rescued: 'Rescued', nobody: 'nobody yet',
  paused: 'Paused', resume: 'Resume', swap: 'Change hero', again: 'Go on from here', anew: 'Play again', hall: 'All games', soundOn: 'Sound on', soundOff: 'Sound off',
  tips: [
    ['[A] [D] to walk, [Space] to jump, [J] to shoot', 'Push with your left thumb to walk, hold “Fire” with your right'],
    ['[W] aims up, [S] crouches under shots', 'Push up to aim up, push down to crouch under shots'],
    ['[K] throws an F5 bomb. Break locked folders to free animals', '“Bomb” throws an F5 bomb. Break folders to free animals'],
    ['Hold [Shift] to stand and aim. [S] and [Space] drop off a ledge', 'Push lightly to aim only. Push down and tap “Jump” to drop down'],
    ['The locked paywall stops shots. Blow it up with an F5 bomb', 'The paywall stops shots. Blow it up with “Bomb”'],
  ],
};

const fr: Words = {
  intro: 'Courez et tirez sur un clavier géant, libérez les animaux enfermés dans des dossiers et affrontez l’imprimante en plein bourrage.',
  heroes: { badger: ['Ratel', 'Un coup de marteau touche tous ceux qui l’entourent.'], kangaroo: ['Kangourou', 'Saute le plus haut et frappe le plus vite.'], gorilla: ['Gorille', 'Des bombes F5 plus larges et les poings les plus durs.'], fox: ['Renard', 'Sa corde porte loin\u00a0: inutile de s’approcher.'] },
  guns: { pistol: 'Pistolet Ping', rapid: 'Autoclic', spread: 'Fusil Coller', beam: 'Rayon de charge', rocket: 'Roquettes DDoS' },
  friends: { panda: 'panda', frog: 'grenouille', rabbit: 'lapin', owl: 'hibou' },
  easy: 'Facile, 5 cœurs', normal: 'Normal, 3 cœurs', start: 'Partir', colon: '\u00a0: ', comma: ', ',
  keys: [['[A] [D]', 'marcher'], ['[W] [S]', 'viser en haut, s’accroupir'], ['[J]', 'tirer, maintenir pour continuer'], ['[Espace]', 'sauter'], ['[K]', 'bombe F5'], ['[E]', 'monter, descendre'], ['[Maj]', 'viser sans bouger']],
  more: [['[S]+[Espace]', 'descendre d’une plateforme'], ['[M]', 'couper le son']],
  thumbs: 'Tournez le téléphone à l’horizontale. À gauche, marchez et visez\u00a0; à droite, maintenez «\u00a0Tir\u00a0».', moreThumbs: ['Poussez à fond pour marcher, un peu pour viser', 'Vers le bas pour s’accroupir', 'Vers le bas puis «\u00a0Saut\u00a0» pour descendre', '«\u00a0Monter\u00a0» apparaît près de la voiture-souris'], turn: 'Tournez le téléphone à l’horizontale',
  fire: 'Tir', jump: 'Saut', bomb: 'Bombe', enter: 'Monter', leave: 'Sortir',
  place: 'Niveau 1\u00a0: la plaine du clavier', boss: 'Imprimante en bourrage', go: 'En avant →', jam: 'Bourrage\u00a0! Tirez dans sa bouche', jammed: 'BOURRAGE\u00a0!', ready: 'IMPRESSION', saved: (n) => `Sauvés ${n} / 4`,
  freed: { panda: 'Le panda est libre', frog: 'La grenouille est libre', rabbit: 'Le lapin est libre', owl: 'Le hibou est libre' }, friendsGo: 'Plus de vies. Vous revenez quand vos amis gagnent le prochain combat', lost: 'L’un d’eux s’est enfui', empty: 'Plus de munitions, retour au pistolet Ping', enterKey: '[E] pour monter', leaveKey: '[E] pour descendre',
  high: '↗ En haut\u00a0: quelqu’un attend de l’aide', low: 'En bas\u00a0: plus d’ennemis, plus de bonus →', bombs: 'Bombes F5 +5', heart: '+1 cœur', lives: (n) => `Vies restantes\u00a0: ${n}`, gap: 'La voiture ne passe pas. Descendez et sautez',
  won: 'Niveau réussi\u00a0!', over: 'À terre', score: (n) => `${n} points`,
  time: 'Temps', took: (m, s) => `${m} min ${s} s`, beaten: 'Ennemis vaincus', foes: (n) => `${n}`, fell: 'Mis à terre', times: (n) => `${n} fois`, rescued: 'Sauvés', nobody: 'personne pour l’instant',
  paused: 'Pause', resume: 'Reprendre', swap: 'Changer de héros', again: 'Continuer d’ici', anew: 'Rejouer', hall: 'Tous les jeux', soundOn: 'Activer le son', soundOff: 'Couper le son',
  tips: [
    ['[A] [D] pour marcher, [Espace] pour sauter, [J] pour tirer', 'Poussez du pouce gauche pour marcher, maintenez «\u00a0Tir\u00a0» à droite'],
    ['[W] vise en haut, [S] s’accroupit sous les tirs', 'Vers le haut pour viser en haut, vers le bas pour s’accroupir'],
    ['[K] lance une bombe F5. Cassez les dossiers verrouillés pour libérer les animaux', '«\u00a0Bombe\u00a0» lance une bombe F5. Cassez les dossiers pour libérer les animaux'],
    ['Maintenez [Maj] pour viser sans bouger. [S] et [Espace] pour descendre', 'Poussez un peu pour viser. Vers le bas puis «\u00a0Saut\u00a0» pour descendre'],
    ['Le mur payant arrête les tirs. Faites-le sauter avec une bombe F5', 'Le mur payant arrête les tirs. Faites-le sauter avec «\u00a0Bombe\u00a0»'],
  ],
};

const de: Words = {
  intro: 'Lauf und schieß dich über eine riesige Tastatur, befrei die Tiere aus verschlossenen Ordnern und leg dich am Ende mit dem Drucker im Papierstau an.',
  heroes: { badger: ['Honigdachs', 'Ein Hammerschlag trifft alle ringsum.'], kangaroo: ['Känguru', 'Springt am höchsten und boxt am schnellsten.'], gorilla: ['Gorilla', 'Breitere F5-Bomben und die härteste Faust.'], fox: ['Fuchs', 'Sein Seil reicht weit, er muss nicht nah ran.'] },
  guns: { pistol: 'Ping-Pistole', rapid: 'Autoklicker', spread: 'Paste-Flinte', beam: 'Ladebalkenstrahl', rocket: 'DDoS-Raketen' },
  friends: { panda: 'Panda', frog: 'Frosch', rabbit: 'Hase', owl: 'Eule' },
  easy: 'Leicht, 5 Herzen', normal: 'Normal, 3 Herzen', start: 'Los', colon: ': ', comma: ', ',
  keys: [['[A] [D]', 'laufen'], ['[W] [S]', 'nach oben zielen, ducken'], ['[J]', 'schießen, halten für Dauerfeuer'], ['[Leertaste]', 'springen'], ['[K]', 'F5-Bombe'], ['[E]', 'ein- und aussteigen'], ['[Umschalt]', 'im Stehen zielen']],
  more: [['[S]+[Leertaste]', 'von der Plattform fallen'], ['[M]', 'Ton aus']],
  thumbs: 'Dreh das Handy quer. Links laufen und zielen, rechts „Feuer“ halten.', moreThumbs: ['Ganz drücken zum Laufen, leicht zum Zielen', 'Nach unten zum Ducken', 'Nach unten und „Sprung“, um herunterzufallen', '„Rein“ erscheint neben dem Mausauto'], turn: 'Dreh das Handy quer',
  fire: 'Feuer', jump: 'Sprung', bomb: 'Bombe', enter: 'Rein', leave: 'Raus',
  place: 'Level 1: Tastaturebene', boss: 'Papierstau-Drucker', go: 'Weiter →', jam: 'Papierstau! Schieß ihm ins Maul', jammed: 'PAPIERSTAU!', ready: 'DRUCKT …', saved: (n) => `Gerettet ${n} / 4`,
  freed: { panda: 'Der Panda ist frei', frog: 'Der Frosch ist frei', rabbit: 'Der Hase ist frei', owl: 'Die Eule ist frei' }, friendsGo: 'Keine Leben mehr. Du bist zurück, wenn deine Freunde den nächsten Kampf gewinnen', lost: 'Ein Tier ist weggelaufen', empty: 'Munition leer, zurück zur Ping-Pistole', enterKey: '[E] zum Einsteigen', leaveKey: '[E] zum Aussteigen',
  high: '↗ Oben: Da braucht jemand Hilfe', low: 'Unten: mehr Gegner, mehr Vorräte →', bombs: 'F5-Bomben +5', heart: '+1 Herz', lives: (n) => `Leben übrig: ${n}`, gap: 'Zu breit fürs Auto. Aussteigen und springen',
  won: 'Geschafft!', over: 'K. o.', score: (n) => `${n} Punkte`,
  time: 'Zeit', took: (m, s) => `${m} min ${s} s`, beaten: 'Gegner besiegt', foes: (n) => `${n}`, fell: 'Umgefallen', times: (n) => `${n}-mal`, rescued: 'Gerettet', nobody: 'noch niemand',
  paused: 'Pause', resume: 'Weiter', swap: 'Held wechseln', again: 'Von hier weiter', anew: 'Noch mal', hall: 'Alle Spiele', soundOn: 'Ton an', soundOff: 'Ton aus',
  tips: [
    ['[A] [D] zum Laufen, [Leertaste] zum Springen, [J] zum Schießen', 'Links drücken zum Laufen, rechts „Feuer“ halten'],
    ['[W] zielt nach oben, [S] duckt sich unter Schüssen weg', 'Nach oben drücken zielt hoch, nach unten duckt sich'],
    ['[K] wirft eine F5-Bombe. Knack verschlossene Ordner und befrei die Tiere', '„Bombe“ wirft eine F5-Bombe. Knack Ordner und befrei die Tiere'],
    ['[Umschalt] halten: im Stehen zielen. [S] und [Leertaste]: herunterfallen', 'Leicht drücken zielt nur. Nach unten und „Sprung“: herunterfallen'],
    ['Die Bezahlschranke hält Schüsse auf. Spreng sie mit einer F5-Bombe', 'Die Bezahlschranke hält Schüsse auf. Spreng sie mit „Bombe“'],
  ],
};

const pt: Words = {
  intro: 'Corra e atire por um teclado gigante, solte os bichos presos em pastas e enfrente no final a impressora com papel atolado.',
  heroes: { badger: ['Ratel', 'Uma martelada acerta todos em volta.'], kangaroo: ['Canguru', 'Pula mais alto e soca mais rápido.'], gorilla: ['Gorila', 'Bombas F5 mais largas e o soco mais forte.'], fox: ['Raposa', 'A corda alcança longe, sem precisar chegar perto.'] },
  guns: { pistol: 'Pistola Ping', rapid: 'Autoclique', spread: 'Escopeta Colar', beam: 'Raio de carga', rocket: 'Foguetes DDoS' },
  friends: { panda: 'panda', frog: 'sapo', rabbit: 'coelho', owl: 'coruja' },
  easy: 'Fácil, 5 corações', normal: 'Normal, 3 corações', start: 'Partir', colon: ': ', comma: ', ',
  keys: [['[A] [D]', 'andar'], ['[W] [S]', 'mirar para cima, agachar'], ['[J]', 'atirar, segure para continuar'], ['[Espaço]', 'pular'], ['[K]', 'bomba F5'], ['[E]', 'entrar e sair do carro'], ['[Shift]', 'mirar parado']],
  more: [['[S]+[Espaço]', 'descer da plataforma'], ['[M]', 'tirar o som']],
  thumbs: 'Vire o celular de lado. Ande e mire à esquerda, segure “Fogo” à direita.', moreThumbs: ['Empurre até o fim para andar, de leve para mirar', 'Para baixo, agacha', 'Para baixo e “Pulo” para descer da plataforma', '“Entrar” aparece ao lado do carro-mouse'], turn: 'Vire o celular de lado',
  fire: 'Fogo', jump: 'Pulo', bomb: 'Bomba', enter: 'Entrar', leave: 'Sair',
  place: 'Fase 1: Planície do Teclado', boss: 'Impressora Atolada', go: 'Em frente →', jam: 'Papel atolado! Atire na boca', jammed: 'ATOLOU!', ready: 'IMPRIMINDO', saved: (n) => `Salvos ${n} / 4`,
  freed: { panda: 'O panda está livre', frog: 'O sapo está livre', rabbit: 'O coelho está livre', owl: 'A coruja está livre' }, friendsGo: 'Sem vidas. Você volta quando seus amigos vencerem a próxima luta', lost: 'Um deles fugiu', empty: 'Acabou a munição, de volta à Pistola Ping', enterKey: '[E] para entrar', leaveKey: '[E] para sair',
  high: '↗ Por cima: alguém precisa de ajuda', low: 'Por baixo: mais inimigos, mais suprimentos →', bombs: 'Bombas F5 +5', heart: '+1 coração', lives: (n) => `Vidas restantes: ${n}`, gap: 'O carro não passa. Saia e pule',
  won: 'Fase concluída!', over: 'Nocaute', score: (n) => `${n} pontos`,
  time: 'Tempo', took: (m, s) => `${m} min ${s} s`, beaten: 'Inimigos derrotados', foes: (n) => `${n}`, fell: 'Quedas', times: (n) => `${n}`, rescued: 'Salvos', nobody: 'ninguém ainda',
  paused: 'Pausa', resume: 'Continuar', swap: 'Trocar de herói', again: 'Continuar daqui', anew: 'Jogar de novo', hall: 'Todos os jogos', soundOn: 'Ligar som', soundOff: 'Desligar som',
  tips: [
    ['[A] [D] para andar, [Espaço] para pular, [J] para atirar', 'Empurre com o polegar esquerdo para andar, segure “Fogo” com o direito'],
    ['[W] mira para cima, [S] agacha e escapa dos tiros', 'Para cima, mira no alto; para baixo, agacha e escapa dos tiros'],
    ['[K] joga uma bomba F5. Quebre as pastas trancadas e solte os bichos', '“Bomba” joga uma bomba F5. Quebre as pastas e solte os bichos'],
    ['Segure [Shift] para mirar parado. [S] e [Espaço] descem da plataforma', 'De leve, só mira. Para baixo e “Pulo” para descer da plataforma'],
    ['O paywall trancado barra os tiros. Exploda com uma bomba F5', 'O paywall barra os tiros. Exploda com “Bomba”'],
  ],
};

export const ALL = { zh, en, fr, de, pt };
const lang = document.documentElement.lang.slice(0, 2).toLowerCase();
export const T: Words = ALL[lang as 'zh'] || en;
export const name = lang === 'zh' ? NAME.zh : NAME.other;

// The keys go by where they are, not by what is printed on them. A French keyboard has other letters there.
const printed = new Map<string, string>(lang === 'fr' ? [['A', 'Q'], ['W', 'Z'], ['M', ',']] : []);
/** Asks the browser what is really printed on the keys. Only Chromium knows. */
export async function readCaps(): Promise<void> {
  const board = (navigator as { keyboard?: { getLayoutMap?(): Promise<ReadonlyMap<string, string>> } }).keyboard;
  try { const map = await board?.getLayoutMap?.(); if (map?.size) for (const k of 'ADWSJKEM') { const c = map.get(`Key${k}`); if (c && /^[a-z,;.]$/i.test(c)) printed.set(k, c.toUpperCase()); } } catch { /* A frame may not ask. */ }
}
/** What is printed on a key. */
export const cap = (k: string): string => printed.get(k) ?? k;
/** A line with the keys put in. */
export const caps = (s: string): string => s.replace(/\[(.+?)\]/g, (_, k: string) => cap(k));
const BUTTONS: Record<string, string> = { W: 'up', S: 'down', J: 'r2', K: 'east', E: 'north', M: 'view', 空格: 'south', Space: 'south', Espace: 'south', Leertaste: 'south', Espaço: 'south', Shift: 'l2', Maj: 'l2', Umschalt: 'l2' };
/** The same line for a gamepad, with its buttons as `Pad.fill` wants them. */
export const forPad = (s: string): string => s.replace('[A] [D]', '{lstick}').replace(/\[(.+?)\]/g, (_, k: string) => `{${BUTTONS[k]}}`);
