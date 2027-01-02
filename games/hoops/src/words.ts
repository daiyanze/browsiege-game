// Every word of the basketball game, in the five languages of the website. The page's own `lang` picks one.
import { HERO_WORDS } from '../../../shared/content/words';
import type { HeroId, MOVES, Role, Stats } from './data';
import { SKILL_WORDS } from './skill-words';
import type { Drill, ShotKind } from './sim';

/** What the four buttons do in every situation: shoot, pass, move, guard. Empty when they do nothing. */
export type Now = 'ball' | 'out' | 'mate' | 'foe' | 'air';
type Four = [string, string, string, string];
export const STATS: (keyof Stats)[] = ['run', 'jump', 'power', 'three', 'middle', 'close', 'pass', 'dribble', 'steal', 'block', 'board', 'dunk'];

export interface Words {
  title: string; intro: string;
  height(cm: number): string;
  /** Name, and what it is there for. */
  roles: Record<Role, [string, string]>;
  stats: Record<keyof Stats, string>;
  /** The five groups of skills, and how well the button was let go of. */
  groups: [string, string, string, string, string]; timing: { early: string; exact: string; late: string };
  kinds: Record<ShotKind, string>;
  moves: Record<(typeof MOVES)[number], string>;
  /** The parts of the title, what can be chosen for a game, and the skills. */
  tabs: { hero: string; skill: string; match: string; cup: string; drill: string };
  set: { ground: string; size: string; minutes: string; level: string; look: string };
  grounds: { half: string; full: string }; looks: { front: string; side: string };
  size(n: number): string; minutes(n: number): string; skills(n: number): string; wideOnly: string; best2(a: string, b: string): string;
  /** The four cups, what is said about how far one has come, and the teams. */
  cups: [string, string, string, string]; rounds: [string, string, string]; teams: [string, string, string, string, string, string, string, string]; own: string;
  cup: { teams(n: number): string; next(round: string, foe: string): string; begin: string; on: string; won(cup: string): string; lost(round: string): string; again: string; back: string; fresh: string };
  levels: [string, string, string];
  play: string; paused: string; resume: string; again: string; swap: string; hall: string;
  keyset: string; restart: string; arrows: string; steer: string; mute: string; wide: string;
  /** Around names and values. */
  you(name: string): string; best(name: string): string;
  win: string; lose: string; table: [string, string, string, string, string, string, string];
  /** Shouted over the court, so short. */
  extra: string; /** How somebody got the ball. */ boardDef: string; /** A block with which the ball is kept. */ kept: string; boardOff: string; got: string; late: string; out: string; blocked: string; stolen: string; cleared: string; uncleared: string; stuck: string; call: string; ready: string; three: string; dunk: string; assist: string;
  does: Record<Now, Four>;
  /** The same on the round buttons of a phone: one short word each. */
  short: Record<Now, Four>;
  /** The table in the pause: what a button is for with the ball, with a friend having it, and in defence. */
  when: [string, string, string]; how: [string, string, string][];
  /** Practice: its three parts, what some things to do are called, and how each is done; {s} {p} {m} {g} {r} stand for the buttons. */
  /** The button for running flat out: its name, the short one for a phone, what it is for, and the long key at the bottom. */
  run: { does: string; short: string; how: string; space: string };
  /** What the guard button is called when it holds a place under the hoop. */
  box: { does: string; short: string };
  /** Over somebody who has got past a foe, and who has made one fall. */
  past: string; fell: string; knocked: string;
  drills: Record<Drill, string>; feats: Record<'run' | 'fake' | 'bank' | 'score' | 'stance' | 'hands' | 'steal' | 'block' | 'box' | 'rebound', string>; drill: { made: string; all: string; other: string; about: string };
  ways: Record<Goal, string>;
  tips: { out: string; /** A teammate has it and the ball is not out yet. */ outside: string; stopped: string; open(key: string): string; near: string; mate: string; foe: string; tip: string; air: string };
}

/** What there is to do in practice. */
export const GOALS = ['jump', 'fake', 'side', 'fade', 'bank', 'layup', 'switch', 'float', 'hook', 'dunk', 'tip', 'run', 'dash', 'cross', 'behind', 'under', 'spin', 'hesi', 'step', 'score', 'stance', 'hands', 'steal', 'block', 'box', 'rebound'] as const;
export type Goal = (typeof GOALS)[number];

/** The name outside of Chinese. It stands here only. */
const NAME = 'Popup Hoops';

const zh: Words = {
  title: '弹窗篮球', intro: '选一只动物，带上最多五个技能，和电脑队友一起打 2 对 2、3 对 3 或 4 对 4。',
  height: (n) => `身高 ${n} cm`,
  roles: {
    PG: ['控卫', '组织进攻。传出的球，队友跑着就能接。'], SG: ['分卫', '外线得分。背对篮筐方向投篮是后仰。'], SF: ['小前锋', '中距离得分。会后仰，也会扣篮。'],
    PF: ['大前锋', '篮下得分。会勾手、扣篮和卡位。'], C: ['中锋', '守篮下，抢篮板，替队友挡人。'],
  },
  stats: { run: '速度', three: '三分', middle: '中投', close: '近投', pass: '传球', steal: '抢断', board: '篮板', block: '盖帽', jump: '弹跳', power: '力量', dribble: '运球', dunk: '扣篮' },
  groups: ['控球', '投篮', '冲框', '内线', '护框'], timing: { early: '早了', exact: '正好', late: '晚了' },
  kinds: { jump: '跳投', side: '侧跳投', fade: '后仰', step: '后撤步', hook: '勾手', float: '抛投', layup: '上篮', switch: '换手', dunk: '扣篮', tip: '补篮', putback: '补扣', alley: '空接' },
  moves: { dash: '突破', cross: '变向', behind: '背后', under: '胯下', spin: '转身', back: '后撤', hesi: '停顿' },
  tabs: { hero: '角色', skill: '技能', match: '单场', cup: '杯赛', drill: '练习' },
  set: { ground: '球场', size: '人数', minutes: '时长', level: '难度', look: '视角' },
  grounds: { half: '半场', full: '全场' }, looks: { front: '面向篮筐', side: '横向球场' },
  size: (n) => `${n} 对 ${n}`, minutes: (n) => `${n} 分钟`, skills: (n) => `已带 ${n}/5`, wideOnly: '全场只有横向视角', best2: (a, b) => `最擅长${a}和${b}`,
  cups: ['书签杯', '标签页联赛杯', '全屏大师赛', '世界之窗总决赛'], rounds: ['四分之一决赛', '半决赛', '决赛'], teams: ['书签队', '缓存队', '光标队', '弹窗队', '插件队', '地址栏队', '回收站队', '断网队'], own: '我的球队',
  cup: { teams: (n) => `${n} 支球队`, next: (r, foe) => `${r}，对${foe}`, begin: '开始杯赛', on: '打下一场', won: (c) => `拿下${c}！`, lost: (r) => `止步${r}`, again: '重新参赛', back: '返回', fresh: '重新开始' },
  levels: ['轻松', '普通', '难'],
  play: '上场', paused: '暂停', resume: '继续', again: '再来一局', swap: '换角色', hall: '返回列表',
  keyset: '键位', restart: '重新开始', arrows: '方向键', steer: '移动', mute: '静音', wide: '横过来能看到整个半场',
  you: (name) => `${name}（你）`, best: (name) => `本场最佳：${name}`,
  win: '蓝队赢了', lose: '红队赢了', table: ['球员', '得分', '篮板', '助攻', '抢断', '盖帽', '命中'],
  extra: '加时一分钟', boardDef: '防守篮板', boardOff: '进攻篮板', got: '抢到球', late: '进攻超时', out: '出界', blocked: '盖帽！', kept: '抓帽！', stolen: '抢断！', cleared: '可以进攻了', uncleared: '先把球带出三分线', stuck: '已经收球，只能投或传', call: '传我！', ready: '接球就投', three: '三分！', dunk: '扣篮！', assist: '助攻',
  does: { ball: ['投篮', '传球', '过人', '背身顶'], out: ['', '传球', '过人', '背身顶'], mate: ['接球就投', '要球', '', '挡人'], foe: ['盖帽', '抢断', '举手', '贴防'], air: ['抢板', '扑球', '', ''] },
  short: { ball: ['投', '传', '过人', '顶'], out: ['投', '传', '过人', '顶'], mate: ['投', '要球', '过人', '挡'], foe: ['盖', '断', '举手', '防'], air: ['抢板', '扑球', '过人', '防'] },
  when: ['自己拿球', '队友拿球', '防守'],
  how: [['按住起跳，到最高点松开；轻点假动作；推左右是侧跳投；上篮升空后左右推，或扣篮途中再按一次，换手', '提前按好，球一到手就投', '盖帽，球弹出来时抢板，连点补篮'], ['传球，加方向选队友', '要球', '抢断，球落地时飞身扑球'], ['朝前突破，朝旁变向，朝后撤步；左右推出组合再按，动作不同；按住连着推，一个接一个', '', '举手干扰投篮'], ['背身顶人', '给队友挡人', '对方有球：贴身防守；没球或球在空中：卡位']],
  run: { does: '加速', short: '加速', how: '加速跑，按住时消耗体力，体力条在脚下', space: '空格' },
  box: { does: '卡位', short: '卡位' },
  past: '晃开！', fell: '晃倒！', knocked: '撞倒！',
  drills: { shoot: '随便投', attack: '过人得分', defend: '防守' }, feats: { run: '加速', fake: '假动作', bank: '打板', score: '得分', stance: '贴防', hands: '举手', steal: '抢断', block: '盖帽', box: '卡位', rebound: '篮板' }, drill: { made: '投中', all: '全部做到！', other: '换一项', about: '没有计时，也不算战绩，投完马上重来。' },
  ways: { run: '按住 {r} 跑起来', jump: '按住 {s}，跳到最高时松开', fake: '轻点 {s}', side: '推向篮筐的左边或右边，按住 {s}', bank: '站在篮筐斜前方 2 到 5 米处投，或从斜侧上篮', fade: '推向篮筐反方向，按住 {s}', layup: '跑向篮筐，快到时按住 {s}，到最高点松开', switch: '上篮升空后往旁边推，或扣篮途中再按一次 {s}', float: '跑向篮筐，离 4 米时按住 {s}', hook: '按住 {g} 背身，再按住 {s}', dunk: '跑到篮下按住 {s}', tip: '投丢后，在篮下连点 {s}', dash: '推向篮筐，按 {m}', cross: '推向一侧，按 {m}', behind: '左右各推一下，再按 {m}', under: '左、右、左连着推，再按 {m}', spin: '同一侧推两下，再按 {m}', hesi: '不推方向，按 {m}', step: '推向身后按 {m}，接着按 {s}', score: '甩开对手投进一球', stance: '按住 {g} 贴住对手', hands: '按住 {m} 举手', steal: '靠近拿球的人，按 {p}', block: '对手起跳后按 {s}', box: '对手投篮时，按住 {g} 挡住身边的人', rebound: '球弹出来时按 {s} 抢板' },
  tips: { out: '先把球带出三分线', outside: '到三分线外接球，球要先带出去', stopped: '已经收球，投或者传', open: (k) => `按住 ${k}，到最高点松开最准；轻点是假动作`, near: '朝篮筐跑，按住投起跳，到最高点松开', mate: '跑到空位要球；先按投篮，接球就投', foe: '站在他和篮筐之间，等他起跳再盖；贴住可能撞倒他', tip: '跳球', air: '按住卡位挡人，到橙色圈里起跳抢板，再点一下补篮' },
};

const en: Words = {
  title: NAME, intro: 'Pick an animal and up to five skills, and play 2 on 2, 3 on 3 or 4 on 4 with teammates of the computer.',
  height: (n) => `${n} cm tall`,
  roles: {
    PG: ['Point guard', 'Runs the attack. Teammates catch these passes at full speed.'], SG: ['Shooting guard', 'Scores from outside. Steer away from the hoop for a fadeaway.'], SF: ['Small forward', 'Scores from mid-range, with fadeaways and dunks.'],
    PF: ['Power forward', 'Scores inside with hooks and dunks, and boxes out.'], C: ['Center', 'Guards the hoop, rebounds and sets screens.'],
  },
  stats: { run: 'Speed', three: 'Threes', middle: 'Mid', close: 'Inside', pass: 'Pass', steal: 'Steal', board: 'Rebound', block: 'Block', jump: 'Jump', power: 'Power', dribble: 'Handle', dunk: 'Dunk' },
  groups: ['Handling', 'Shooting', 'Drives', 'Inside', 'Defence'], timing: { early: 'early', exact: 'perfect', late: 'late' },
  kinds: { jump: 'Jumper', side: 'Side jumper', fade: 'Fadeaway', step: 'Step back', hook: 'Hook', float: 'Floater', layup: 'Layup', switch: 'Switch', dunk: 'Dunk', tip: 'Tip-in', putback: 'Putback', alley: 'Alley-oop' },
  moves: { dash: 'Drive', cross: 'Crossover', behind: 'Behind the back', under: 'Between the legs', spin: 'Spin', back: 'Step back', hesi: 'Hesitation' },
  tabs: { hero: 'Animal', skill: 'Skills', match: 'Match', cup: 'Cup', drill: 'Practice' },
  set: { ground: 'Court', size: 'Players', minutes: 'Length', level: 'Level', look: 'View' },
  grounds: { half: 'Half', full: 'Full' }, looks: { front: 'At the hoop', side: 'Sideline' },
  size: (n) => `${n} on ${n}`, minutes: (n) => `${n} min`, skills: (n) => `${n} of 5 picked`, wideOnly: 'A full court is always seen from the sideline', best2: (a, b) => `Best at: ${a}, ${b}`,
  cups: ['Bookmark Cup', 'Tab League Cup', 'Full Screen Masters', 'Window World Finals'], rounds: ['Quarter-final', 'Semi-final', 'Final'], teams: ['Bookmarks', 'Cache', 'Cursors', 'Pop-ups', 'Plug-ins', 'Address Bar', 'Recycle Bin', 'Offline'], own: 'My team',
  cup: { teams: (n) => `${n} teams`, next: (r, foe) => `${r} against ${foe}`, begin: 'Start cup', on: 'Next game', won: (c) => `You win the ${c}!`, lost: (r) => `Out in the ${r.toLowerCase()}`, again: 'Enter again', back: 'Back', fresh: 'Start over' },
  levels: ['Easy', 'Normal', 'Hard'],
  play: 'Play', paused: 'Paused', resume: 'Resume', again: 'Play again', swap: 'Change player', hall: 'All games',
  keyset: 'Keys', restart: 'Start over', arrows: 'Arrow keys', steer: 'move', mute: 'mute', wide: 'Turn your phone to see the whole court',
  you: (name) => `${name} (you)`, best: (name) => `Best player: ${name}`,
  win: 'Blue wins', lose: 'Red wins', table: ['Player', 'PTS', 'REB', 'AST', 'STL', 'BLK', 'FG'],
  extra: 'One more minute', boardDef: 'Defensive rebound', boardOff: 'Offensive rebound', got: 'Got it', late: 'Shot clock!', out: 'Out', blocked: 'Blocked!', kept: 'Caught it!', stolen: 'Stolen!', cleared: 'Go!', uncleared: 'Take it behind the arc first', stuck: 'No more dribbling: shoot or pass', call: 'Over here!', ready: 'Ready to shoot', three: 'Three!', dunk: 'Dunk!', assist: 'Assist',
  does: { ball: ['Shoot', 'Pass', 'Move', 'Post up'], out: ['', 'Pass', 'Move', 'Post up'], mate: ['Catch, shoot', 'Call for it', '', 'Screen'], foe: ['Block', 'Steal', 'Hands up', 'Stay close'], air: ['Rebound', 'Dive', '', ''] },
  short: { ball: ['Shoot', 'Pass', 'Move', 'Post'], out: ['Shoot', 'Pass', 'Move', 'Post'], mate: ['Shoot', 'Call', 'Move', 'Screen'], foe: ['Block', 'Steal', 'Hands', 'Guard'], air: ['Jump', 'Dive', 'Move', 'Guard'] },
  when: ['You have the ball', 'A teammate has it', 'Defence'],
  how: [['Hold to jump, let go at the top; tap to fake; sideways: side jumper; push sideways in a layup, or press again in a dunk, to switch hands', 'Press early to shoot as soon as you catch it', 'Block, or jump for a rebound; tap twice to tip it in'], ['Pass; steer to pick who', 'Call for the ball', 'Steal, or dive for a ball on the floor'], ['Ahead: drive, sideways: crossover, back: step back; push left and right first for other moves, or hold and keep pushing', '', 'Hands up against a shot'], ['Back your guard down', 'Screen for a teammate', 'Stay close to the ball; away from it or under a shot: box out']],
  run: { does: 'Sprint', short: 'Run', how: 'Hold to sprint; it takes stamina, shown at your feet', space: 'Space' },
  box: { does: 'Box out', short: 'Box out' },
  past: 'Beaten!', fell: 'Ankle breaker!', knocked: 'Knocked down!',
  drills: { shoot: 'Shooting', attack: 'Getting past', defend: 'Defence' }, feats: { run: 'Sprint', fake: 'Fake', bank: 'Bank shot', score: 'Score', stance: 'Close defence', hands: 'Hands up', steal: 'Steal', block: 'Block', box: 'Box out', rebound: 'Rebound' }, drill: { made: 'Made', all: 'All done!', other: 'Another drill', about: 'No clock and no record. It starts over right after every shot.' },
  ways: { run: 'Hold {r} while you run', jump: 'Hold {s}, let go at the top', fake: 'Tap {s}', side: 'Steer left or right of the hoop, hold {s}', bank: 'Shoot 2 to 5 metres out at an angle, or lay it up from the side', fade: 'Steer away from the hoop, hold {s}', layup: 'Run at the hoop, hold {s}, let go at the top', switch: 'Push sideways in a layup, or press {s} again in a dunk', float: 'Run at the hoop, hold {s} from 4 metres', hook: 'Hold {g}, then hold {s}', dunk: 'Hold {s} right under the hoop', tip: 'After a miss, tap {s} twice under the hoop', dash: 'Steer at the hoop, {m}', cross: 'Push sideways, {m}', behind: 'Push left, right, then {m}', under: 'Push left, right, left, then {m}', spin: 'Push twice to one side, then {m}', hesi: '{m} without steering', step: 'Steer back, {m}, then {s}', score: 'Get past them and score', stance: 'Hold {g} close to them', hands: 'Hold {m}', steal: '{p} close to the ball', block: '{s} once they are up', box: 'Hold {g} near somebody as they shoot', rebound: '{s} when the ball comes off' },
  tips: { out: 'Take the ball behind the arc first', outside: 'Get behind the arc: the ball has to go out first', stopped: 'No more dribbling: shoot or pass', open: (k) => `Hold ${k} and let go at the top, tap it to fake`, near: 'Run at the hoop, hold shoot, let go at the top', mate: 'Get open and call; press shoot early to shoot on the catch', foe: 'Stay close, you may knock them over; block once they jump', tip: 'Jump ball', air: 'Box out, jump inside the orange ring, tap again to tip it in' },
};

const fr: Words = {
  title: NAME, intro: 'Choisissez un animal et jusqu’à cinq compétences, puis jouez à 2, 3 ou 4 contre autant avec des équipiers de l’ordinateur.',
  height: (n) => `${n} cm`,
  roles: {
    PG: ['Meneur', 'Dirige l’attaque. Ses passes s’attrapent en pleine course.'], SG: ['Arrière', 'Marque de loin. Tirez en vous éloignant du panier pour un tir en recul.'], SF: ['Ailier', 'Marque à mi-distance, avec tirs en recul et dunks.'],
    PF: ['Ailier fort', 'Marque à l’intérieur, bras roulé ou dunk, et fait barrage au rebond.'], C: ['Pivot', 'Garde le panier, prend les rebonds et pose des écrans.'],
  },
  stats: { run: 'Vitesse', three: '3 points', middle: 'Mi-dist.', close: 'Près', pass: 'Passe', steal: 'Intercep.', board: 'Rebond', block: 'Contre', jump: 'Détente', power: 'Force', dribble: 'Dribble', dunk: 'Dunk' },
  groups: ['Ballon', 'Tir', 'Percée', 'Intérieur', 'Défense'], timing: { early: 'trop tôt', exact: 'parfait', late: 'trop tard' },
  kinds: { jump: 'Tir', side: 'Tir de côté', fade: 'Tir en recul', step: 'Pas arrière', hook: 'Bras roulé', float: 'Tir lobé', layup: 'Double-pas', switch: 'Changement', dunk: 'Dunk', tip: 'Claquette', putback: 'Claquette-dunk', alley: 'Alley-oop' },
  moves: { dash: 'Percée', cross: 'Croisé', behind: 'Dans le dos', under: 'Entre les jambes', spin: 'Pivot', back: 'Pas arrière', hesi: 'Hésitation' },
  tabs: { hero: 'Animal', skill: 'Atouts', match: 'Match', cup: 'Coupe', drill: 'Exercice' },
  set: { ground: 'Terrain', size: 'Joueurs', minutes: 'Durée', level: 'Niveau', look: 'Vue' },
  grounds: { half: 'Demi', full: 'Entier' }, looks: { front: 'Face panier', side: 'De côté' },
  size: (n) => `${n} contre ${n}`, minutes: (n) => `${n} min`, skills: (n) => `${n} sur 5 choisis`, wideOnly: 'Le terrain entier se voit toujours de côté', best2: (a, b) => `Points forts : ${a}, ${b}`,
  cups: ['Coupe Favoris', 'Coupe des Onglets', 'Masters Plein écran', 'Finales des Fenêtres'], rounds: ['Quart de finale', 'Demi-finale', 'Finale'], teams: ['Favoris', 'Cache', 'Curseurs', 'Pop-ups', 'Extensions', 'Barre d’adresse', 'Corbeille', 'Hors ligne'], own: 'Mon équipe',
  cup: { teams: (n) => `${n} équipes`, next: (r, foe) => `${r} contre ${foe}`, begin: 'Lancer la coupe', on: 'Match suivant', won: (c) => `Victoire : ${c} !`, lost: (r) => `Éliminé : ${r.toLowerCase()}`, again: 'Rejouer la coupe', back: 'Retour', fresh: 'Recommencer' },
  levels: ['Facile', 'Normal', 'Difficile'],
  play: 'Jouer', paused: 'Pause', resume: 'Reprendre', again: 'Rejouer', swap: 'Changer de joueur', hall: 'Tous les jeux',
  keyset: 'Touches', restart: 'Recommencer', arrows: 'Flèches', steer: 'bouger', mute: 'couper le son', wide: 'Tournez le téléphone pour voir tout le terrain',
  you: (name) => `${name} (vous)`, best: (name) => `Meilleur joueur : ${name}`,
  win: 'Les bleus gagnent', lose: 'Les rouges gagnent', table: ['Joueur', 'PTS', 'REB', 'PD', 'INT', 'CTR', 'TIRS'],
  extra: 'Encore une minute', boardDef: 'Rebond défensif', boardOff: 'Rebond offensif', got: 'Récupéré', late: 'Temps écoulé !', out: 'Sortie', blocked: 'Contré !', kept: 'Capté !', stolen: 'Intercepté !', cleared: 'À l’attaque !', uncleared: 'D’abord derrière la ligne à 3 points', stuck: 'Dribble fini : tir ou passe', call: 'Par ici !', ready: 'Prêt à tirer', three: 'Trois points !', dunk: 'Dunk !', assist: 'Passe décisive',
  does: { ball: ['Tirer', 'Passer', 'Dribbler', 'Dos au panier'], out: ['', 'Passer', 'Dribbler', 'Dos au panier'], mate: ['Tir direct', 'Demander', '', 'Écran'], foe: ['Contrer', 'Intercepter', 'Mains en l’air', 'Coller'], air: ['Rebond', 'Plonger', '', ''] },
  short: { ball: ['Tir', 'Passe', 'Dribble', 'Dos'], out: ['Tir', 'Passe', 'Dribble', 'Dos'], mate: ['Tir', 'Appel', 'Dribble', 'Écran'], foe: ['Contre', 'Voler', 'Mains', 'Coller'], air: ['Sauter', 'Plonger', 'Dribble', 'Coller'] },
  when: ['Vous avez le ballon', 'Un équipier l’a', 'Défense'],
  how: [['Maintenir pour sauter, lâcher au sommet ; toucher : feinte ; de côté : tir latéral ; en double-pas, pousser de côté, ou en dunk, rappuyer : changer de main', 'Appuyez avant : tir dès la réception', 'Contre, ou rebond ; deux fois : claquette'], ['Passe, dirigez pour choisir', 'Demander le ballon', 'Interception, ou plongeon sur un ballon au sol'], ['Devant : percer, côté : croiser, arrière : reculer ; gauche et droite d’abord pour d’autres gestes, ou maintenir et pousser', '', 'Mains en l’air contre un tir'], ['Reculer sur le défenseur', 'Écran pour un équipier', 'Coller au porteur ; sinon, ou sur un tir : barrage']],
  run: { does: 'Sprint', short: 'Vite', how: 'Tenir pour sprinter ; l’endurance se voit à vos pieds', space: 'Espace' },
  box: { does: 'Barrage', short: 'Barrer' },
  past: 'Passé !', fell: 'Par terre !', knocked: 'Renversé !',
  drills: { shoot: 'Tir', attack: 'Passer', defend: 'Défense' }, feats: { run: 'Sprint', fake: 'Feinte', bank: 'Planche', score: 'Panier', stance: 'Défense serrée', hands: 'Mains hautes', steal: 'Interception', block: 'Contre', box: 'Barrage', rebound: 'Rebond' }, drill: { made: 'Réussis', all: 'Tout est fait !', other: 'Autre exercice', about: 'Ni chrono ni score. On recommence après chaque tir.' },
  ways: { run: 'Tenez {r} en courant', jump: 'Tenez {s}, lâchez au sommet', fake: 'Touchez {s}', side: 'À gauche ou à droite du panier, tenez {s}', bank: 'Tirez en biais, de 2 à 5 mètres, ou double-pas de côté', fade: 'Dos au panier, tenez {s}', layup: 'Foncez au panier, tenez {s}, lâchez au sommet', switch: 'En double-pas, poussez de côté ; en dunk, encore {s}', float: 'Foncez au panier, tenez {s} à 4 mètres', hook: 'Tenez {g}, puis tenez {s}', dunk: 'Tenez {s} juste sous le panier', tip: 'Après un raté, {s} deux fois sous le panier', dash: 'Vers le panier, {m}', cross: 'Sur un côté, {m}', behind: 'Gauche, droite, puis {m}', under: 'Gauche, droite, gauche, puis {m}', spin: 'Deux fois du même côté, puis {m}', hesi: '{m} sans direction', step: 'En arrière, {m}, puis {s}', score: 'Passez et marquez', stance: 'Tenez {g} tout près', hands: 'Tenez {m}', steal: '{p} près du ballon', block: '{s} dès qu’il saute', box: 'Tenez {g} près d’un adversaire', rebound: '{s} quand le ballon rebondit' },
  tips: { out: 'Sortez d’abord derrière la ligne à 3 points', outside: 'Passez derrière la ligne : le ballon doit d’abord sortir', stopped: 'Dribble fini : tirez ou passez', open: (k) => `Maintenez ${k}, lâchez au sommet ; touchez pour feinter`, near: 'Courez vers le panier, tenez le tir, lâchez au sommet', mate: 'Démarquez-vous, appelez ; tir pressé avant : tir direct', foe: 'Collez-le, il peut tomber ; contrez quand il saute', tip: 'Entre-deux', air: 'Barrez, sautez dans le cercle orange, retouchez : claquette' },
};

const de: Words = {
  title: NAME, intro: 'Wähl ein Tier und bis zu fünf Talente und spiel 2, 3 oder 4 gegen ebenso viele, mit Mitspielern vom Computer.',
  height: (n) => `${n} cm groß`,
  roles: {
    PG: ['Aufbau', 'Lenkt den Angriff. Diese Pässe fängt man im vollen Lauf.'], SG: ['Werfer', 'Punktet von außen. Lenk vom Korb weg für einen Wurf im Rückfallen.'], SF: ['Flügel', 'Punktet aus der Halbdistanz, im Rückfallen und mit Dunks.'],
    PF: ['Großer Flügel', 'Punktet innen mit Hakenwurf und Dunk und boxt aus.'], C: ['Center', 'Bewacht den Korb, holt Rebounds und stellt Blöcke.'],
  },
  stats: { run: 'Tempo', three: 'Dreier', middle: 'Mitte', close: 'Nah', pass: 'Pass', steal: 'Klauen', board: 'Rebound', block: 'Block', jump: 'Sprung', power: 'Kraft', dribble: 'Dribbling', dunk: 'Dunk' },
  groups: ['Ball', 'Wurf', 'Zug', 'Innen', 'Abwehr'], timing: { early: 'zu früh', exact: 'perfekt', late: 'zu spät' },
  kinds: { jump: 'Wurf', side: 'Seitwurf', fade: 'Rückfaller', step: 'Schritt zurück', hook: 'Hakenwurf', float: 'Heber', layup: 'Korbleger', switch: 'Handwechsel', dunk: 'Dunk', tip: 'Tip-in', putback: 'Putback', alley: 'Alley-oop' },
  moves: { dash: 'Antritt', cross: 'Crossover', behind: 'Hinterm Rücken', under: 'Durch die Beine', spin: 'Drehung', back: 'Schritt zurück', hesi: 'Zögern' },
  tabs: { hero: 'Tier', skill: 'Talente', match: 'Spiel', cup: 'Pokal', drill: 'Training' },
  set: { ground: 'Feld', size: 'Spieler', minutes: 'Dauer', level: 'Stufe', look: 'Blick' },
  grounds: { half: 'Halb', full: 'Ganz' }, looks: { front: 'Zum Korb', side: 'Seitlich' },
  size: (n) => `${n} gegen ${n}`, minutes: (n) => `${n} min`, skills: (n) => `${n} von 5 gewählt`, wideOnly: 'Das ganze Feld sieht man immer von der Seite', best2: (a, b) => `Stärken: ${a}, ${b}`,
  cups: ['Lesezeichen-Pokal', 'Tab-Liga-Pokal', 'Vollbild-Masters', 'Fenster-Weltfinale'], rounds: ['Viertelfinale', 'Halbfinale', 'Finale'], teams: ['Lesezeichen', 'Cache', 'Cursor', 'Pop-ups', 'Plug-ins', 'Adressleiste', 'Papierkorb', 'Offline'], own: 'Mein Team',
  cup: { teams: (n) => `${n} Teams`, next: (r, foe) => `${r} gegen ${foe}`, begin: 'Pokal starten', on: 'Nächstes Spiel', won: (c) => `Gewonnen: ${c}!`, lost: (r) => `Aus im ${r}`, again: 'Neu antreten', back: 'Zurück', fresh: 'Von vorn' },
  levels: ['Leicht', 'Normal', 'Schwer'],
  play: 'Spielen', paused: 'Pause', resume: 'Weiter', again: 'Noch einmal', swap: 'Tier wechseln', hall: 'Alle Spiele',
  keyset: 'Tasten', restart: 'Neu beginnen', arrows: 'Pfeiltasten', steer: 'laufen', mute: 'Ton aus', wide: 'Dreh das Handy, um das ganze Feld zu sehen',
  you: (name) => `${name} (du)`, best: (name) => `Bester Spieler: ${name}`,
  win: 'Blau gewinnt', lose: 'Rot gewinnt', table: ['Spieler', 'PKT', 'REB', 'AST', 'STL', 'BLK', 'FG'],
  extra: 'Noch eine Minute', boardDef: 'Defensivrebound', boardOff: 'Offensivrebound', got: 'Geholt', late: 'Zeit abgelaufen!', out: 'Aus', blocked: 'Geblockt!', kept: 'Gefangen!', stolen: 'Geklaut!', cleared: 'Los!', uncleared: 'Erst hinter die Dreierlinie', stuck: 'Dribbling vorbei: Wurf oder Pass', call: 'Hierher!', ready: 'Wurfbereit', three: 'Dreier!', dunk: 'Dunk!', assist: 'Vorlage',
  does: { ball: ['Werfen', 'Passen', 'Trick', 'Rücken zum Korb'], out: ['', 'Passen', 'Trick', 'Rücken zum Korb'], mate: ['Direkt werfen', 'Ball fordern', '', 'Block stellen'], foe: ['Blocken', 'Klauen', 'Hände hoch', 'Eng decken'], air: ['Rebound', 'Hechten', '', ''] },
  short: { ball: ['Wurf', 'Pass', 'Trick', 'Rücken'], out: ['Wurf', 'Pass', 'Trick', 'Rücken'], mate: ['Wurf', 'Rufen', 'Trick', 'Stellen'], foe: ['Block', 'Klauen', 'Hände', 'Decken'], air: ['Sprung', 'Hechten', 'Trick', 'Decken'] },
  when: ['Du hast den Ball', 'Ein Mitspieler hat ihn', 'Abwehr'],
  how: [['Halten: Sprung, ganz oben loslassen; tippen: Finte; seitlich: Seitwurf; im Korbleger zur Seite oder im Dunk noch mal drücken: Hand wechseln', 'Vorher drücken: Wurf gleich beim Fangen', 'Blocken oder Rebound; doppelt: Tip-in'], ['Pass, lenk zum Mitspieler', 'Ball fordern', 'Klauen, oder nach einem Ball am Boden hechten'], ['Nach vorn: Antritt, seitlich: Crossover, zurück: Schritt zurück; erst links und rechts für andere Tricks, oder halten und weiter lenken', '', 'Hände hoch gegen den Wurf'], ['Mit dem Rücken schieben', 'Block für Mitspieler', 'Am Ball eng decken; sonst oder beim Wurf: ausboxen']],
  run: { does: 'Sprint', short: 'Tempo', how: 'Halten: Sprint; die Ausdauer siehst du an den Füßen', space: 'Leer' },
  box: { does: 'Ausboxen', short: 'Boxen' },
  past: 'Vorbei!', fell: 'Umgelegt!', knocked: 'Umgerannt!',
  drills: { shoot: 'Werfen', attack: 'Vorbei', defend: 'Abwehr' }, feats: { run: 'Sprint', fake: 'Täuschung', bank: 'Brettwurf', score: 'Treffer', stance: 'Enge Deckung', hands: 'Hände hoch', steal: 'Steal', block: 'Block', box: 'Ausboxen', rebound: 'Rebound' }, drill: { made: 'Getroffen', all: 'Alles geschafft!', other: 'Andere Übung', about: 'Keine Uhr, keine Wertung. Nach jedem Wurf geht es neu los.' },
  ways: { run: '{r} beim Laufen halten', jump: '{s} halten, ganz oben loslassen', fake: '{s} antippen', side: 'Links oder rechts am Korb vorbei lenken, {s} halten', bank: 'Schräg aus 2–5 m werfen, oder Korbleger seitlich', fade: 'Vom Korb weg lenken, {s} halten', layup: 'Zum Korb laufen, {s} halten, oben loslassen', switch: 'Im Korbleger zur Seite, im Dunk noch mal {s}', float: 'Zum Korb laufen, {s} aus 4 Metern halten', hook: '{g} halten, dann {s} halten', dunk: '{s} direkt unter dem Korb halten', tip: 'Fehlwurf: {s} zweimal unter dem Korb', dash: 'Zum Korb lenken, {m}', cross: 'Zur Seite lenken, {m}', behind: 'Links, rechts, dann {m}', under: 'Links, rechts, links, dann {m}', spin: 'Zweimal zur selben Seite, dann {m}', hesi: '{m} ohne zu lenken', step: 'Nach hinten, {m}, dann {s}', score: 'Vorbeikommen und treffen', stance: '{g} halten, ganz nah', hands: '{m} halten', steal: '{p} nah am Ball', block: '{s}, sobald er springt', box: '{g} nah am Gegner halten', rebound: '{s}, wenn der Ball abprallt' },
  tips: { out: 'Bring den Ball erst hinter die Dreierlinie', outside: 'Raus hinter die Dreierlinie: Der Ball muss erst hinaus', stopped: 'Dribbling vorbei: wirf oder pass', open: (k) => `${k} halten, ganz oben loslassen; antippen zum Täuschen`, near: 'Lauf zum Korb, halte den Wurf, lass oben los', mate: 'Lauf dich frei, ruf; vorher Wurf drücken: Direktwurf', foe: 'Deck eng, das kann ihn umwerfen; blocke beim Absprung', tip: 'Sprungball', air: 'Box aus, spring im orangen Ring, noch ein Tipp: Tip-in' },
};

const pt: Words = {
  title: NAME, intro: 'Escolha um bicho e até cinco talentos e jogue 2, 3 ou 4 contra o mesmo número, com colegas do computador.',
  height: (n) => `${n} cm`,
  roles: {
    PG: ['Armador', 'Comanda o ataque. Os colegas recebem seus passes em plena corrida.'], SG: ['Ala-armador', 'Pontua de fora. Arremesse se afastando da cesta para cair para trás.'], SF: ['Ala', 'Pontua da média distância, caindo para trás ou enterrando.'],
    PF: ['Ala-pivô', 'Pontua por dentro com gancho e enterrada, e protege o rebote.'], C: ['Pivô', 'Protege a cesta, pega rebotes e faz corta-luz.'],
  },
  stats: { run: 'Rapidez', three: 'De três', middle: 'Média', close: 'Perto', pass: 'Passe', steal: 'Roubo', board: 'Rebote', block: 'Toco', jump: 'Salto', power: 'Força', dribble: 'Drible', dunk: 'Enterr.' },
  groups: ['Bola', 'Tiro', 'Ataque', 'Garrafão', 'Defesa'], timing: { early: 'cedo', exact: 'perfeito', late: 'tarde' },
  kinds: { jump: 'Arremesso', side: 'Chute lateral', fade: 'Para trás', step: 'Passo atrás', hook: 'Gancho', float: 'Bandeja alta', layup: 'Bandeja', switch: 'Troca de mão', dunk: 'Enterrada', tip: 'Tapinha', putback: 'Rebote e cravada', alley: 'Ponte aérea' },
  moves: { dash: 'Arrancada', cross: 'Corte', behind: 'Pelas costas', under: 'Entre as pernas', spin: 'Giro', back: 'Passo atrás', hesi: 'Hesitação' },
  tabs: { hero: 'Bicho', skill: 'Talentos', match: 'Partida', cup: 'Copa', drill: 'Treino' },
  set: { ground: 'Quadra', size: 'Jogadores', minutes: 'Duração', level: 'Nível', look: 'Visão' },
  grounds: { half: 'Meia', full: 'Inteira' }, looks: { front: 'De frente', side: 'De lado' },
  size: (n) => `${n} contra ${n}`, minutes: (n) => `${n} min`, skills: (n) => `${n} de 5 escolhidos`, wideOnly: 'A quadra inteira é sempre vista de lado', best2: (a, b) => `Pontos fortes: ${a}, ${b}`,
  cups: ['Copa Favoritos', 'Copa das Abas', 'Masters Tela Cheia', 'Finais das Janelas'], rounds: ['Quartas de final', 'Semifinal', 'Final'], teams: ['Favoritos', 'Cache', 'Cursores', 'Pop-ups', 'Extensões', 'Barra de URL', 'Lixeira', 'Offline'], own: 'Meu time',
  cup: { teams: (n) => `${n} times`, next: (r, foe) => `${r} contra ${foe}`, begin: 'Começar copa', on: 'Próximo jogo', won: (c) => `Campeão: ${c}!`, lost: (r) => `Eliminado: ${r.toLowerCase()}`, again: 'Jogar de novo', back: 'Voltar', fresh: 'Recomeçar' },
  levels: ['Fácil', 'Normal', 'Difícil'],
  play: 'Jogar', paused: 'Pausa', resume: 'Continuar', again: 'Jogar de novo', swap: 'Trocar de bicho', hall: 'Todos os jogos',
  keyset: 'Teclas', restart: 'Recomeçar', arrows: 'Setas', steer: 'mover', mute: 'sem som', wide: 'Vire o celular para ver a quadra toda',
  you: (name) => `${name} (você)`, best: (name) => `Melhor em quadra: ${name}`,
  win: 'O azul venceu', lose: 'O vermelho venceu', table: ['Jogador', 'PTS', 'REB', 'AST', 'ROB', 'TOC', 'ARR'],
  extra: 'Mais um minuto', boardDef: 'Rebote defensivo', boardOff: 'Rebote ofensivo', got: 'Pegou', late: 'Tempo esgotado!', out: 'Fora', blocked: 'Toco!', kept: 'Agarrou!', stolen: 'Roubou!', cleared: 'Pode atacar!', uncleared: 'Antes, saia da linha de três', stuck: 'Acabou o drible: arremesse ou passe', call: 'Aqui!', ready: 'Pronto para chutar', three: 'De três!', dunk: 'Enterrada!', assist: 'Assistência',
  does: { ball: ['Arremessar', 'Passar', 'Driblar', 'De costas'], out: ['', 'Passar', 'Driblar', 'De costas'], mate: ['Chute direto', 'Pedir a bola', '', 'Corta-luz'], foe: ['Dar toco', 'Roubar', 'Mãos ao alto', 'Colar'], air: ['Rebote', 'Mergulhar', '', ''] },
  short: { ball: ['Chute', 'Passe', 'Drible', 'Costas'], out: ['Chute', 'Passe', 'Drible', 'Costas'], mate: ['Chute', 'Pedir', 'Drible', 'Luz'], foe: ['Toco', 'Roubar', 'Mãos', 'Colar'], air: ['Saltar', 'Mergulho', 'Drible', 'Colar'] },
  when: ['Você tem a bola', 'Um colega tem', 'Defesa'],
  how: [['Segure para saltar, solte no alto; toque: finta; de lado: chute lateral; na bandeja, empurre de lado, ou na enterrada, aperte de novo: troca de mão', 'Aperte antes: chute ao receber', 'Toco, ou rebote; duas vezes: tapinha'], ['Passe, direcione para escolher', 'Pedir a bola', 'Roubar, ou mergulhar na bola no chão'], ['Frente: arrancada, lado: corte, trás: passo atrás; antes, esquerda e direita para outros dribles, ou segure e continue', '', 'Mãos ao alto contra o arremesso'], ['Empurrar de costas', 'Corta-luz para um colega', 'Colar em quem tem a bola; sem ela ou no arremesso: proteger']],
  run: { does: 'Correr', short: 'Correr', how: 'Segure para correr; o fôlego aparece nos pés', space: 'Espaço' },
  box: { does: 'Proteger', short: 'Travar' },
  past: 'Passou!', fell: 'No chão!', knocked: 'Derrubou!',
  drills: { shoot: 'Arremesso', attack: 'Passar', defend: 'Defesa' }, feats: { run: 'Correr', fake: 'Finta', bank: 'Tabela', score: 'Cesta', stance: 'Marcação colada', hands: 'Mãos ao alto', steal: 'Roubo', block: 'Toco', box: 'Proteger', rebound: 'Rebote' }, drill: { made: 'Acertos', all: 'Tudo feito!', other: 'Outro treino', about: 'Sem relógio e sem placar. Recomeça logo após cada arremesso.' },
  ways: { run: 'Segure {r} ao correr', jump: 'Segure {s} e solte no alto', fake: 'Toque em {s}', side: 'Para o lado da cesta, segure {s}', bank: 'Arremesse em diagonal, de 2 a 5 metros, ou bandeja pelo lado', fade: 'Para longe da cesta, segure {s}', layup: 'Corra à cesta, segure {s}, solte no alto', switch: 'Na bandeja, empurre de lado; na enterrada, {s} de novo', float: 'Corra à cesta, segure {s} a 4 metros', hook: 'Segure {g}, depois segure {s}', dunk: 'Segure {s} bem embaixo da cesta', tip: 'Após um erro, {s} duas vezes sob a cesta', dash: 'Para a cesta, {m}', cross: 'Para um lado, {m}', behind: 'Esquerda, direita, depois {m}', under: 'Esquerda, direita, esquerda, depois {m}', spin: 'Duas vezes para o mesmo lado, depois {m}', hesi: '{m} sem direção', step: 'Para trás, {m}, depois {s}', score: 'Passe e marque', stance: 'Segure {g} bem perto', hands: 'Segure {m}', steal: '{p} perto da bola', block: '{s} quando ele saltar', box: 'Segure {g} perto de um rival', rebound: '{s} quando a bola espirrar' },
  tips: { out: 'Antes, leve a bola para fora da linha de três', outside: 'Vá para trás da linha: a bola precisa sair antes', stopped: 'Acabou o drible: arremesse ou passe', open: (k) => `Segure ${k} e solte no alto; toque para fintar`, near: 'Corra para a cesta, segure o arremesso, solte no alto', mate: 'Fique livre e peça; chute antes para chutar ao receber', foe: 'Cole nele, ele pode cair; dê o toco quando ele saltar', tip: 'Bola ao alto', air: 'Trave o rival e salte no círculo laranja, toque de novo: tapinha' },
};

export const ALL = { zh, en, fr, de, pt };
const lang = (['zh', 'en', 'fr', 'de', 'pt'] as const).find((l) => document.documentElement.lang.toLowerCase().startsWith(l)) ?? 'en';
export const T: Words = ALL[lang];
/** Those who are not in every game. */
const MORE = {
  cat: { zh: '猫', en: 'Cat', fr: 'Chat', de: 'Katze', pt: 'Gato' },
  tiger: { zh: '老虎', en: 'Tiger', fr: 'Tigre', de: 'Tiger', pt: 'Tigre' },
  rhino: { zh: '犀牛', en: 'Rhino', fr: 'Rhino', de: 'Nashorn', pt: 'Rinoceronte' },
  giraffe: { zh: '长颈鹿', en: 'Giraffe', fr: 'Girafe', de: 'Giraffe', pt: 'Girafa' },
  dog: { zh: '小狗', en: 'Dog', fr: 'Chien', de: 'Hund', pt: 'Cachorro' },
  monkey: { zh: '猴子', en: 'Monkey', fr: 'Singe', de: 'Affe', pt: 'Macaco' },
  wolf: { zh: '狼', en: 'Wolf', fr: 'Loup', de: 'Wolf', pt: 'Lobo' },
  hippo: { zh: '河马', en: 'Hippo', fr: 'Hippopotame', de: 'Nilpferd', pt: 'Hipopótamo' },
};
export const nameOf = (h: HeroId): string => (h in MORE ? MORE[h as keyof typeof MORE][lang] : HERO_WORDS[lang][h as Exclude<HeroId, keyof typeof MORE>][0]);
export const SKILL = SKILL_WORDS[lang];
