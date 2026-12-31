// Everything one can read, in five languages.
import { HERO_WORDS } from '../../../shared/content/words';
import type { GunId, Hero, Level, UpId } from './data';

/** The working title. It stands only here. */
export const NAME = { zh: '滑动验证', other: 'Slide to Verify' };

export interface Words {
  intro: string; start: string; hall: string; levels: Record<Level, string>; heroes: Record<Hero, string>; guns: Record<GunId, string>;
  /** What a hero is asked for on a card, and the thick wall. */
  follow: string; heal: string; wall: string; loading: string; drag: string; slot: string;
  /** Keys, fingers, gamepad. `[A]` is the key where a US keyboard has its A. */
  keys: string; thumbs: string; pad: string;
  ups: Record<UpId, [name: string, about: string]>; choose: string; redraw: string; next: (left: string, right: string) => string; friends: string; last: string; pickKeys: string;
  paused: string; resume: string; again: string; swap: string; soundOn: string; soundOff: string;
  won: string; lost: string; boss: string; facts: { time: string; kills: string; team: string; opened: string; part: string }; took: (m: number, s: number) => string;
  hp: string; joined: (n: string) => string; fell: (n: string) => string; level: (n: number) => string; full: string; blocked: string; weak: string; noSolid: string;
}

const zh: Words = {
  intro: '自动开火，你只管左右滑。救队友、打穿付费墙拿武器，还是先清怪？每段路都要选。', start: '开始', hall: '全部游戏', levels: { easy: '轻松', normal: '普通', hard: '困难' },
  heroes: { croc: '咬住贴身的怪，回一点血', fox: '不时钩住血最多的怪', duck: '往怪堆里扔会炸的小鸭', penguin: '怪多时冻住前方的怪', rabbit: '全队射速 +14%', lion: '全队伤害 +14%', panda: '全队少受 20% 伤害', owl: '全队射程 +15%' },
  guns: { pistol: 'Ping 手枪', spread: '粘贴霰弹', dart: '关闭飞镖', loadBeam: '加载光束', rocket: 'DDoS 火箭筒' },
  follow: '关注', heal: '补丁', wall: '付费墙', loading: '正在加载', drag: '拖动滑块，证明你是人', slot: '对准滑块打',
  keys: '[A] [D] 或 [←] [→] 移动，鼠标也行；[Esc] 暂停', thumbs: '手指在屏幕上左右拖，自动开火', pad: '{lstick} 或 {cross} 移动，{menu} 暂停',
  ups: {
    rate: ['连点器', '射速 +16%'], dmg: ['加粗', '伤害 +20%'], pierce: ['穿透模式', '子弹多穿一个怪'], twin: ['双开', '左右各多一发小子弹'],
    patch: ['打补丁', '立刻回 60 点生命'], mates: ['群组权限', '队友伤害 +35%'], cheap: ['优惠码', '前面的卡片和付费墙薄 20%'], gifts: ['快捷方式', '绝活快 25%'],
    fast: ['高刷新率', '左右移动快 18%'], shield: ['拦截器', '每 12 秒挡一次伤害，第二张 6 秒'], slow: ['限速', '怪慢 12%'], pads: ['防摔壳', '障碍和首领的招数伤害 -22%'],
  },
  choose: '选一个升级', redraw: '换一批', next: (l, r) => `下一段：左边${l}，右边${r}`, friends: '队友', last: '下一段：首领', pickKeys: '[1] [2] [3] 直接选，[R] 换一批',
  paused: '已暂停', resume: '继续', again: '再来一局', swap: '换角色', soundOn: '打开声音', soundOff: '关掉声音',
  won: '验证通过', lost: '验证失败', boss: '滑块验证码', facts: { time: '用时', kills: '清掉的怪', team: '到最后的队伍', opened: '打开的卡片和墙', part: '走到' }, took: (m, s) => `${m} 分 ${s} 秒`,
  hp: '生命', joined: (n) => `${n}加入`, fell: (n) => `${n}倒下了`, level: (n) => `${n} 级`, full: '生命 +25', blocked: '挡住了', weak: '弱点', noSolid: '这个浏览器打不开 3D 画面。换一个浏览器，或打开硬件加速再试。',
};
const en: Words = {
  intro: 'You slide, the guns fire by themselves. Rescue friends, break the paywall for a weapon, or clear the crowd first? Every stretch is a choice.', start: 'Start', hall: 'All games', levels: { easy: 'Easy', normal: 'Normal', hard: 'Hard' },
  heroes: { croc: 'Bites what gets close and heals a little', fox: 'Hooks the toughest foe now and then', duck: 'Lobs exploding ducks into crowds', penguin: 'Freezes the foes ahead when there are many', rabbit: 'Team fires 14% faster', lion: 'Team deals 14% more damage', panda: 'Team takes 20% less damage', owl: 'Team shoots 15% farther' },
  guns: { pistol: 'Ping pistol', spread: 'Paste shotgun', dart: 'Close darts', loadBeam: 'Loading beam', rocket: 'DDoS launcher' },
  follow: 'Follow', heal: 'Patch', wall: 'Paywall', loading: 'Loading', drag: 'Slide to prove you are human', slot: 'Line up with the slider',
  keys: '[A] [D] or [←] [→] or the mouse to move, [Esc] to pause', thumbs: 'Drag left and right anywhere, the guns fire by themselves', pad: '{lstick} or {cross} to move, {menu} to pause',
  ups: {
    rate: ['Auto-clicker', 'Fire 16% faster'], dmg: ['Bold', '20% more damage'], pierce: ['Pass-through', 'Shots go through one more foe'], twin: ['Second window', 'A small extra shot on each side'],
    patch: ['Hotfix', 'Restore 60 health now'], mates: ['Group rights', 'Friends deal 35% more damage'], cheap: ['Promo code', 'Cards and paywalls ahead are 20% thinner'], gifts: ['Shortcuts', 'Gifts come back 25% faster'],
    fast: ['High refresh', 'Slide 18% faster'], shield: ['Blocker', 'Blocks a hit every 12 s, with two every 6 s'], slow: ['Throttling', 'Foes are 12% slower'], pads: ['Phone case', 'Obstacles and boss tricks hurt 22% less'],
  },
  choose: 'Pick an upgrade', redraw: 'Show others', next: (l, r) => `Up next: ${l} on the left, ${r} on the right`, friends: 'friends', last: 'Up next: the boss', pickKeys: '[1] [2] [3] to pick, [R] for others',
  paused: 'Paused', resume: 'Resume', again: 'Play again', swap: 'Change hero', soundOn: 'Sound on', soundOff: 'Sound off',
  won: 'Verified', lost: 'Verification failed', boss: 'Slider CAPTCHA', facts: { time: 'Time', kills: 'Foes cleared', team: 'Team at the end', opened: 'Cards and walls opened', part: 'Reached' }, took: (m, s) => `${m} min ${s} s`,
  hp: 'Health', joined: (n) => `${n} joined`, fell: (n) => `${n} is down`, level: (n) => `Level ${n}`, full: 'Health +25', blocked: 'Blocked', weak: 'Weak spot', noSolid: 'This browser cannot show 3D graphics. Try another one, or turn on hardware acceleration.',
};
const fr: Words = {
  intro: 'Vous glissez, les armes tirent toutes seules. Sauver des amis, percer le mur payant pour une arme ou vider la foule ? Chaque tronçon est un choix.', start: 'Jouer', hall: 'Tous les jeux', levels: { easy: 'Facile', normal: 'Normal', hard: 'Difficile' },
  heroes: { croc: 'Mord ce qui approche et soigne un peu', fox: 'Accroche parfois l’ennemi le plus solide', duck: 'Lance des canards explosifs dans la foule', penguin: 'Gèle les ennemis devant s’ils sont nombreux', rabbit: 'L’équipe tire 14 % plus vite', lion: 'L’équipe fait 14 % de dégâts en plus', panda: 'L’équipe subit 20 % de dégâts en moins', owl: 'L’équipe tire 15 % plus loin' },
  guns: { pistol: 'Pistolet Ping', spread: 'Fusil Coller', dart: 'Fléchettes Fermer', loadBeam: 'Rayon de chargement', rocket: 'Lance-DDoS' },
  follow: 'Suivre', heal: 'Correctif', wall: 'Mur payant', loading: 'Chargement', drag: 'Glissez pour prouver que vous êtes humain', slot: 'Alignez-vous sur le curseur',
  keys: '[A] [D], [←] [→] ou la souris pour bouger, [Esc] pour la pause', thumbs: 'Glissez le doigt n’importe où, les armes tirent seules', pad: '{lstick} ou {cross} pour bouger, {menu} pour la pause',
  ups: {
    rate: ['Autoclic', 'Tir 16 % plus rapide'], dmg: ['Gras', '20 % de dégâts en plus'], pierce: ['Traversée', 'Les tirs traversent un ennemi de plus'], twin: ['Deuxième fenêtre', 'Un petit tir de plus de chaque côté'],
    patch: ['Correctif', 'Rend 60 points de vie'], mates: ['Droits de groupe', 'Les amis font 35 % de dégâts en plus'], cheap: ['Code promo', 'Cartes et murs à venir 20 % plus minces'], gifts: ['Raccourcis', 'Dons 25 % plus fréquents'],
    fast: ['Haute fréquence', 'Glisse 18 % plus rapide'], shield: ['Bloqueur', 'Bloque un coup toutes les 12 s, puis 6 s'], slow: ['Débit bridé', 'Ennemis 12 % plus lents'], pads: ['Coque', 'Obstacles et coups du boss : 22 % de moins'],
  },
  choose: 'Choisissez une amélioration', redraw: 'En voir d’autres', next: (l, r) => `Ensuite : ${l} à gauche, ${r} à droite`, friends: 'des amis', last: 'Ensuite : le boss', pickKeys: '[1] [2] [3] pour choisir, [R] pour changer',
  paused: 'Pause', resume: 'Reprendre', again: 'Rejouer', swap: 'Changer de héros', soundOn: 'Activer le son', soundOff: 'Couper le son',
  won: 'Vérifié', lost: 'Échec de la vérification', boss: 'CAPTCHA à curseur', facts: { time: 'Durée', kills: 'Ennemis éliminés', team: 'Équipe à la fin', opened: 'Cartes et murs ouverts', part: 'Atteint' }, took: (m, s) => `${m} min ${s} s`,
  hp: 'Vie', joined: (n) => `${n} : à bord`, fell: (n) => `${n} est à terre`, level: (n) => `Niveau ${n}`, full: 'Vie +25', blocked: 'Bloqué', weak: 'Point faible', noSolid: 'Ce navigateur n’affiche pas la 3D. Essayez-en un autre ou activez l’accélération matérielle.',
};
const de: Words = {
  intro: 'Du schiebst, die Waffen feuern von selbst. Freunde retten, die Paywall für eine Waffe knacken oder erst die Menge räumen? Jedes Stück ist eine Wahl.', start: 'Los', hall: 'Alle Spiele', levels: { easy: 'Leicht', normal: 'Normal', hard: 'Schwer' },
  heroes: { croc: 'Beißt, was nahe kommt, und heilt etwas', fox: 'Hakt ab und zu den zähesten Gegner', duck: 'Wirft explodierende Enten in die Menge', penguin: 'Friert viele Gegner vor dir ein', rabbit: 'Team feuert 14 % schneller', lion: 'Team macht 14 % mehr Schaden', panda: 'Team nimmt 20 % weniger Schaden', owl: 'Team schießt 15 % weiter' },
  guns: { pistol: 'Ping-Pistole', spread: 'Einfüge-Flinte', dart: 'Schließen-Pfeile', loadBeam: 'Ladestrahl', rocket: 'DDoS-Werfer' },
  follow: 'Folgen', heal: 'Patch', wall: 'Paywall', loading: 'Lädt', drag: 'Schieben und beweisen, dass du ein Mensch bist', slot: 'Auf den Regler zielen',
  keys: '[A] [D], [←] [→] oder Maus zum Bewegen, [Esc] für Pause', thumbs: 'Irgendwo nach links und rechts ziehen, gefeuert wird von selbst', pad: '{lstick} oder {cross} zum Bewegen, {menu} für Pause',
  ups: {
    rate: ['Autoklicker', '16 % schneller feuern'], dmg: ['Fett', '20 % mehr Schaden'], pierce: ['Durchlass', 'Schüsse gehen durch einen Gegner mehr'], twin: ['Zweites Fenster', 'Ein kleiner Schuss mehr auf jeder Seite'],
    patch: ['Hotfix', 'Sofort 60 Leben zurück'], mates: ['Gruppenrechte', 'Freunde machen 35 % mehr Schaden'], cheap: ['Gutscheincode', 'Karten und Paywalls voraus 20 % dünner'], gifts: ['Tastenkürzel', 'Gaben kommen 25 % schneller'],
    fast: ['Hohe Bildrate', '18 % schneller schieben'], shield: ['Blocker', 'Hält alle 12 s einen Treffer ab, dann alle 6 s'], slow: ['Drosselung', 'Gegner 12 % langsamer'], pads: ['Handyhülle', 'Hindernisse und Boss-Tricks tun 22 % weniger weh'],
  },
  choose: 'Wähle ein Upgrade', redraw: 'Andere zeigen', next: (l, r) => `Als Nächstes: links ${l}, rechts ${r}`, friends: 'Freunde', last: 'Als Nächstes: der Boss', pickKeys: '[1] [2] [3] wählen, [R] für andere',
  paused: 'Pause', resume: 'Weiter', again: 'Noch einmal', swap: 'Figur wechseln', soundOn: 'Ton an', soundOff: 'Ton aus',
  won: 'Bestätigt', lost: 'Prüfung fehlgeschlagen', boss: 'Schiebe-CAPTCHA', facts: { time: 'Zeit', kills: 'Gegner geräumt', team: 'Team am Ende', opened: 'Karten und Wände geöffnet', part: 'Gekommen bis' }, took: (m, s) => `${m} min ${s} s`,
  hp: 'Leben', joined: (n) => `${n} ist dabei`, fell: (n) => `${n} liegt am Boden`, level: (n) => `Stufe ${n}`, full: 'Leben +25', blocked: 'Abgewehrt', weak: 'Schwachstelle', noSolid: 'Dieser Browser zeigt kein 3D. Nimm einen anderen oder schalte die Hardwarebeschleunigung ein.',
};
const pt: Words = {
  intro: 'Você desliza, as armas atiram sozinhas. Salvar amigos, furar o paywall por uma arma ou limpar a multidão? Cada trecho é uma escolha.', start: 'Jogar', hall: 'Todos os jogos', levels: { easy: 'Fácil', normal: 'Normal', hard: 'Difícil' },
  heroes: { croc: 'Morde quem chega perto e cura um pouco', fox: 'Fisga o inimigo mais forte de vez em quando', duck: 'Joga patos explosivos na multidão', penguin: 'Congela os inimigos à frente se forem muitos', rabbit: 'Equipe atira 14% mais rápido', lion: 'Equipe causa 14% mais dano', panda: 'Equipe sofre 20% menos dano', owl: 'Equipe atira 15% mais longe' },
  guns: { pistol: 'Pistola Ping', spread: 'Escopeta Colar', dart: 'Dardos Fechar', loadBeam: 'Raio de carregamento', rocket: 'Lança-DDoS' },
  follow: 'Seguir', heal: 'Correção', wall: 'Paywall', loading: 'Carregando', drag: 'Deslize para provar que é humano', slot: 'Alinhe com o controle',
  keys: '[A] [D], [←] [→] ou o mouse para mover, [Esc] para pausar', thumbs: 'Arraste para os lados em qualquer lugar, as armas atiram sozinhas', pad: '{lstick} ou {cross} para mover, {menu} para pausar',
  ups: {
    rate: ['Autoclique', 'Atira 16% mais rápido'], dmg: ['Negrito', '20% mais dano'], pierce: ['Passagem', 'Tiros atravessam mais um inimigo'], twin: ['Segunda janela', 'Um tirinho a mais de cada lado'],
    patch: ['Correção', 'Recupera 60 de vida agora'], mates: ['Permissão de grupo', 'Amigos causam 35% mais dano'], cheap: ['Cupom', 'Cartões e paywalls à frente 20% mais finos'], gifts: ['Atalhos', 'Dons voltam 25% mais rápido'],
    fast: ['Alta taxa', 'Desliza 18% mais rápido'], shield: ['Bloqueador', 'Bloqueia um golpe a cada 12 s, depois 6 s'], slow: ['Limite de banda', 'Inimigos 12% mais lentos'], pads: ['Capinha', 'Obstáculos e golpes do chefe doem 22% menos'],
  },
  choose: 'Escolha uma melhoria', redraw: 'Ver outras', next: (l, r) => `A seguir: ${l} à esquerda, ${r} à direita`, friends: 'amigos', last: 'A seguir: o chefe', pickKeys: '[1] [2] [3] para escolher, [R] para trocar',
  paused: 'Pausado', resume: 'Continuar', again: 'Jogar de novo', swap: 'Trocar herói', soundOn: 'Ligar som', soundOff: 'Desligar som',
  won: 'Verificado', lost: 'Falha na verificação', boss: 'CAPTCHA deslizante', facts: { time: 'Tempo', kills: 'Inimigos eliminados', team: 'Equipe no fim', opened: 'Cartões e muros abertos', part: 'Chegou a' }, took: (m, s) => `${m} min ${s} s`,
  hp: 'Vida', joined: (n) => `${n} entrou`, fell: (n) => `${n} caiu`, level: (n) => `Nível ${n}`, full: 'Vida +25', blocked: 'Bloqueado', weak: 'Ponto fraco', noSolid: 'Este navegador não mostra 3D. Tente outro ou ligue a aceleração de hardware.',
};
export const ALL = { zh, en, fr, de, pt };
const lang = (document.documentElement.lang.slice(0, 2).toLowerCase() in ALL ? document.documentElement.lang.slice(0, 2).toLowerCase() : 'en') as keyof typeof ALL;
export const T: Words = ALL[lang];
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
