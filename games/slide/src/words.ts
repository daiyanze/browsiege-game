// Everything one can read, in five languages.
import { HERO_WORDS } from '../../../shared/content/words';
import type { Hero, Level } from './data';
import { ITEMS, type ItemWords } from './item-words';

/** The working title. It stands only here. */
export const NAME = { zh: '滑动验证', other: 'Slide to Verify' };

export interface Words {
  intro: string; start: string; hall: string; levels: Record<Level, string>; heroes: Record<Hero, string>;
  /** What a hero is asked for on a card, and the thick wall. */
  follow: string; raise: string; crate: string; wall: string; loading: string; drag: string; slot: string;
  /** Keys, fingers, gamepad. `[A]` is the key where a US keyboard has its A. */
  keys: string; thumbs: string; pad: string;
  choose: string; redraw: string; next: (left: string, right: string) => string; friends: string; last: string; pickKeys: string;
  paused: string; resume: string; again: string; swap: string; soundOn: string; soundOff: string;
  won: string; lost: string; boss: string; facts: { time: string; kills: string; team: string; opened: string; part: string }; took: (m: number, s: number) => string;
  hp: string; joined: (n: string) => string; fell: (n: string) => string; level: (n: number) => string; full: string; blocked: string; dodged: string; saved: string; weak: string; starts: (gun: string) => string; have: string;
}

const zh: Words = {
  intro: '自动开火，你只管左右滑。救队友、打穿付费墙拿武器，还是先清怪？每段路都要选。', start: '开始', hall: '全部游戏', levels: { easy: '轻松', normal: '普通', hard: '困难' },
  heroes: { croc: '咬住贴身的怪，回一点血', fox: '不时钩住血最多的怪', duck: '往怪堆里扔会炸的小鸭', penguin: '怪多时冻住前方的怪', rabbit: '全队射速 +12%', lion: '全队伤害 +12%', panda: '全队少受 16% 伤害', owl: '全队射程 +12%' },
  follow: '关注', raise: '升级', crate: '下载包', wall: '付费墙', loading: '正在加载', drag: '拖动滑块，证明你是人', slot: '对准滑块打',
  keys: '[A] [D] 或 [←] [→] 移动，鼠标也行；[Esc] 暂停', thumbs: '手指在屏幕上左右拖，自动开火', pad: '{lstick} 或 {cross} 移动，{menu} 暂停',
  choose: '选一件物品', redraw: '换一批', next: (l, r) => `下一段：左边${l}，右边${r}`, friends: '队友', last: '下一段：首领', pickKeys: '[1] [2] [3] 直接选，[R] 换一批',
  paused: '已暂停', resume: '继续', again: '再来一局', swap: '换角色', soundOn: '打开声音', soundOff: '关掉声音',
  won: '验证通过', lost: '验证失败', boss: '滑块验证码', facts: { time: '用时', kills: '清掉的怪', team: '到最后的队伍', opened: '打开的卡片和墙', part: '走到' }, took: (m, s) => `${m} 分 ${s} 秒`,
  hp: '生命', joined: (n) => `${n}加入`, fell: (n) => `${n}倒下了`, level: (n) => `${n} 级`, full: '生命 +20', blocked: '挡住了', dodged: '躲开了', saved: '从备份恢复', starts: (gun) => `自带武器：${gun}`, have: '武器和物品', weak: '弱点',
};
const en: Words = {
  intro: 'You slide, the guns fire by themselves. Rescue friends, break the paywall for a weapon, or clear the crowd first? Every stretch is a choice.', start: 'Start', hall: 'All games', levels: { easy: 'Easy', normal: 'Normal', hard: 'Hard' },
  heroes: { croc: 'Bites what gets close and heals a little', fox: 'Hooks the toughest foe now and then', duck: 'Lobs exploding ducks into crowds', penguin: 'Freezes the foes ahead when there are many', rabbit: 'Team fires 12% faster', lion: 'Team deals 12% more damage', panda: 'Team takes 16% less damage', owl: 'Team shoots 12% farther' },
  follow: 'Follow', raise: 'Level up', crate: 'Download', wall: 'Paywall', loading: 'Loading', drag: 'Slide to prove you are human', slot: 'Line up with the slider',
  keys: '[A] [D] or [←] [→] or the mouse to move, [Esc] to pause', thumbs: 'Drag left and right anywhere, the guns fire by themselves', pad: '{lstick} or {cross} to move, {menu} to pause',
  choose: 'Pick an item', redraw: 'Show others', next: (l, r) => `Up next: ${l} on the left, ${r} on the right`, friends: 'friends', last: 'Up next: the boss', pickKeys: '[1] [2] [3] to pick, [R] for others',
  paused: 'Paused', resume: 'Resume', again: 'Play again', swap: 'Change hero', soundOn: 'Sound on', soundOff: 'Sound off',
  won: 'Verified', lost: 'Verification failed', boss: 'Slider CAPTCHA', facts: { time: 'Time', kills: 'Foes cleared', team: 'Team at the end', opened: 'Cards and walls opened', part: 'Reached' }, took: (m, s) => `${m} min ${s} s`,
  hp: 'Health', joined: (n) => `${n} joined`, fell: (n) => `${n} is down`, level: (n) => `Level ${n}`, full: 'Health +20', blocked: 'Blocked', dodged: 'Dodged', saved: 'Restored', starts: (gun) => `Starts with: ${gun}`, have: 'Weapons and items', weak: 'Weak spot',
};
const fr: Words = {
  intro: 'Vous glissez, les armes tirent toutes seules. Sauver des amis, percer le mur payant pour une arme ou vider la foule ? Chaque tronçon est un choix.', start: 'Jouer', hall: 'Tous les jeux', levels: { easy: 'Facile', normal: 'Normal', hard: 'Difficile' },
  heroes: { croc: 'Mord ce qui approche et soigne un peu', fox: 'Accroche parfois l’ennemi le plus solide', duck: 'Lance des canards explosifs dans la foule', penguin: 'Gèle les ennemis devant s’ils sont nombreux', rabbit: 'L’équipe tire 12 % plus vite', lion: 'L’équipe fait 12 % de dégâts en plus', panda: 'L’équipe subit 16 % de dégâts en moins', owl: 'L’équipe tire 12 % plus loin' },
  follow: 'Suivre', raise: 'Niveau +1', crate: 'Téléchargement', wall: 'Mur payant', loading: 'Chargement', drag: 'Glissez pour prouver que vous êtes humain', slot: 'Alignez-vous sur le curseur',
  keys: '[A] [D], [←] [→] ou la souris pour bouger, [Esc] pour la pause', thumbs: 'Glissez le doigt n’importe où, les armes tirent seules', pad: '{lstick} ou {cross} pour bouger, {menu} pour la pause',
  choose: 'Choisissez un objet', redraw: 'En voir d’autres', next: (l, r) => `Ensuite : ${l} à gauche, ${r} à droite`, friends: 'des amis', last: 'Ensuite : le boss', pickKeys: '[1] [2] [3] pour choisir, [R] pour changer',
  paused: 'Pause', resume: 'Reprendre', again: 'Rejouer', swap: 'Changer de héros', soundOn: 'Activer le son', soundOff: 'Couper le son',
  won: 'Vérifié', lost: 'Échec de la vérification', boss: 'CAPTCHA à curseur', facts: { time: 'Durée', kills: 'Ennemis éliminés', team: 'Équipe à la fin', opened: 'Cartes et murs ouverts', part: 'Atteint' }, took: (m, s) => `${m} min ${s} s`,
  hp: 'Vie', joined: (n) => `${n} : à bord`, fell: (n) => `${n} est à terre`, level: (n) => `Niveau ${n}`, full: 'Vie +20', blocked: 'Bloqué', dodged: 'Évité', saved: 'Restauré', starts: (gun) => `Arme de départ : ${gun}`, have: 'Armes et objets', weak: 'Point faible',
};
const de: Words = {
  intro: 'Du schiebst, die Waffen feuern von selbst. Freunde retten, die Paywall für eine Waffe knacken oder erst die Menge räumen? Jedes Stück ist eine Wahl.', start: 'Los', hall: 'Alle Spiele', levels: { easy: 'Leicht', normal: 'Normal', hard: 'Schwer' },
  heroes: { croc: 'Beißt, was nahe kommt, und heilt etwas', fox: 'Hakt ab und zu den zähesten Gegner', duck: 'Wirft explodierende Enten in die Menge', penguin: 'Friert viele Gegner vor dir ein', rabbit: 'Team feuert 12 % schneller', lion: 'Team macht 12 % mehr Schaden', panda: 'Team nimmt 16 % weniger Schaden', owl: 'Team schießt 12 % weiter' },
  follow: 'Folgen', raise: 'Stufe +1', crate: 'Download', wall: 'Paywall', loading: 'Lädt', drag: 'Schieben und beweisen, dass du ein Mensch bist', slot: 'Auf den Regler zielen',
  keys: '[A] [D], [←] [→] oder Maus zum Bewegen, [Esc] für Pause', thumbs: 'Irgendwo nach links und rechts ziehen, gefeuert wird von selbst', pad: '{lstick} oder {cross} zum Bewegen, {menu} für Pause',
  choose: 'Wähle ein Item', redraw: 'Andere zeigen', next: (l, r) => `Als Nächstes: links ${l}, rechts ${r}`, friends: 'Freunde', last: 'Als Nächstes: der Boss', pickKeys: '[1] [2] [3] wählen, [R] für andere',
  paused: 'Pause', resume: 'Weiter', again: 'Noch einmal', swap: 'Figur wechseln', soundOn: 'Ton an', soundOff: 'Ton aus',
  won: 'Bestätigt', lost: 'Prüfung fehlgeschlagen', boss: 'Schiebe-CAPTCHA', facts: { time: 'Zeit', kills: 'Gegner geräumt', team: 'Team am Ende', opened: 'Karten und Wände geöffnet', part: 'Gekommen bis' }, took: (m, s) => `${m} min ${s} s`,
  hp: 'Leben', joined: (n) => `${n} ist dabei`, fell: (n) => `${n} liegt am Boden`, level: (n) => `Stufe ${n}`, full: 'Leben +20', blocked: 'Abgewehrt', dodged: 'Ausgewichen', saved: 'Wiederhergestellt', starts: (gun) => `Startet mit: ${gun}`, have: 'Waffen und Items', weak: 'Schwachstelle',
};
const pt: Words = {
  intro: 'Você desliza, as armas atiram sozinhas. Salvar amigos, furar o paywall por uma arma ou limpar a multidão? Cada trecho é uma escolha.', start: 'Jogar', hall: 'Todos os jogos', levels: { easy: 'Fácil', normal: 'Normal', hard: 'Difícil' },
  heroes: { croc: 'Morde quem chega perto e cura um pouco', fox: 'Fisga o inimigo mais forte de vez em quando', duck: 'Joga patos explosivos na multidão', penguin: 'Congela os inimigos à frente se forem muitos', rabbit: 'Equipe atira 12% mais rápido', lion: 'Equipe causa 12% mais dano', panda: 'Equipe sofre 16% menos dano', owl: 'Equipe atira 12% mais longe' },
  follow: 'Seguir', raise: 'Nível +1', crate: 'Download', wall: 'Paywall', loading: 'Carregando', drag: 'Deslize para provar que é humano', slot: 'Alinhe com o controle',
  keys: '[A] [D], [←] [→] ou o mouse para mover, [Esc] para pausar', thumbs: 'Arraste para os lados em qualquer lugar, as armas atiram sozinhas', pad: '{lstick} ou {cross} para mover, {menu} para pausar',
  choose: 'Escolha um item', redraw: 'Ver outras', next: (l, r) => `A seguir: ${l} à esquerda, ${r} à direita`, friends: 'amigos', last: 'A seguir: o chefe', pickKeys: '[1] [2] [3] para escolher, [R] para trocar',
  paused: 'Pausado', resume: 'Continuar', again: 'Jogar de novo', swap: 'Trocar herói', soundOn: 'Ligar som', soundOff: 'Desligar som',
  won: 'Verificado', lost: 'Falha na verificação', boss: 'CAPTCHA deslizante', facts: { time: 'Tempo', kills: 'Inimigos eliminados', team: 'Equipe no fim', opened: 'Cartões e muros abertos', part: 'Chegou a' }, took: (m, s) => `${m} min ${s} s`,
  hp: 'Vida', joined: (n) => `${n} entrou`, fell: (n) => `${n} caiu`, level: (n) => `Nível ${n}`, full: 'Vida +20', blocked: 'Bloqueado', dodged: 'Escapou', saved: 'Restaurado', starts: (gun) => `Começa com: ${gun}`, have: 'Armas e itens', weak: 'Ponto fraco',
};
export const ALL = { zh, en, fr, de, pt };
export const lang = (document.documentElement.lang.slice(0, 2).toLowerCase() in ALL ? document.documentElement.lang.slice(0, 2).toLowerCase() : 'en') as keyof typeof ALL;
export const T: Words & ItemWords = { ...ALL[lang], ...ITEMS[lang] };
export const name = lang === 'zh' ? NAME.zh : NAME.other;
export const heroName = (h: Hero): string => HERO_WORDS[lang][h][0];

// Keys go by where they are and not by what is printed on them: a French keyboard has a Q where others have the A.
const printed = new Map<string, string>(lang === 'fr' ? [['A', 'Q']] : []);
/** Asks the browser what is really printed on the keys. Only Chromium knows. */
export async function readCaps(): Promise<void> {
  const board = (navigator as { keyboard?: { getLayoutMap?(): Promise<ReadonlyMap<string, string>> } }).keyboard;
  try { const map = await board?.getLayoutMap?.(); if (map?.size) for (const k of 'ADR') { const c = map.get(`Key${k}`); if (c && /^[a-z]$/i.test(c)) printed.set(k, c.toUpperCase()); } } catch { /* A frame may not ask. */ }
}
export const cap = (k: string): string => printed.get(k) ?? k;
