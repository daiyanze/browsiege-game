// Every word of the island, in the five languages of the website. The page's own `lang` picks one.
import type { BuildKind, GearKind } from './data';

type Thing = BuildKind | GearKind;
export interface Words {
  title: string; intro: string; hall: string; mode: string; rescue: string; endless: string; rescueAbout: string; endlessAbout: string;
  level: string; easy: string; normal: string; hard: string; start: string;
  health: string; food: string; day(n: number, t: string): string; night(n: number, t: string): string; parts(n: number): string; bring: string; call(t: string): string; mast: string;
  walk: string; hit: string; /** What a tip calls the big red button of a phone. */ chop: string; shoot: string; eat: string; build: string; put: string; stop: string; mute: string; pause: string; space: string; phone: string;
  shop: string; shopAbout: string; left: string; right: string; tap: string; gear: string; owned: string; raise: string; level2(name: string, n: number): string; topLevel: string; close: string; wood: string; stone: string;
  things: Record<Thing, [name: string, about: string]>;
  resume: string; anew: string; settings: string; again: string;
  won: string; bitten: string; starved: string; fell: string; story(day: number, kills: number, time: string): string; best(n: number): string; record: string; fastest(t: string): string;
  boss: string;
  say: { night: string; day: string; part(n: number): string; fix(n: number): string; call: string; boss: string; hungry: string; noFood: string; full: string; noWood: string; poor: string; noRoom: string; howl: string };
  /** {hit}, {eat} and {build} are what the player has in hand for these just now. */
  tips: string[];
}
const NAME = 'Clear History';

const zh: Words = {
  title: '清除历史记录', intro: '你的标签页沉了，漂到一座岛上。岛上的恐龙，都是没清掉的旧网页。', hall: '返回列表', mode: '玩法', rescue: '等救援', endless: '无尽', rescueAbout: '找齐三个零件修好信号塔，再守 90 秒', endlessAbout: '没有救援，看你能撑过几夜',
  level: '难度', easy: '简单', normal: '普通', hard: '困难', start: '上岛',
  health: '生命', food: '饱腹', day: (n, t) => `第 ${n} 天，${t} 后天黑`, night: (n, t) => `第 ${n} 夜，${t} 后天亮`, parts: (n) => `信号塔零件 ${n} / 3`, bring: '把零件送回信号塔', call: (t) => `守住信号塔，救援还有 ${t}`, mast: '信号塔',
  walk: '走', hit: '砍、采、修', chop: '斧头', shoot: '射箭', eat: '吃', build: '建造', put: '放下', stop: '收起', mute: '静音', pause: '暂停', space: '空格', phone: '左手拇指走路，右手按钮砍、吃和建造。横着、竖着都能玩。',
  shop: '建造和装备', shopAbout: '选好建筑，点哪里就放在哪里，按住拖动画一排，松开一起建。自己能穿过建筑，恐龙不能。走近或指着建筑可以升级，最高 3 级。', left: '左键', right: '右键', tap: '点地面，放在那里', gear: '装备', owned: '已有', raise: '升级', level2: (name, n) => `${name} ${n} 级`, topLevel: '已经满级', close: '关闭', wood: '木头', stone: '石头',
  things: { wall: ['木墙', '挡住恐龙'], spikes: ['尖刺', '踩上去会受伤，用多了会坏'], fire: ['篝火', '旁边能回血，小恐龙会变慢'], turret: ['弩塔', '自动射附近的恐龙'], garden: ['菜园', '自己长出食物'], mill: ['锯木架', '自己产出木头'], quarry: ['凿石架', '自己产出石头'], catapult: ['投石机', '一砸一片，打不到飞的'], fan: ['大风扇', '吹得附近的恐龙走不快'], mender: ['修理屋', '自动修附近的建筑'], tool: ['好斧头', '采得更多，打得更疼'], bow: ['弓', '远处射箭，一箭一根木头'], coat: ['护甲', '少受三分之一的伤'] },
  resume: '继续', anew: '重新开始', settings: '改设置', again: '再来一局',
  won: '救援到了！', bitten: '你被删除了', starved: '你饿倒了', fell: '信号塔倒了', story: (d, k, t) => `第 ${d} 天，打倒 ${k} 只恐龙，用时 ${t}`, best: (n) => `最好成绩：撑过 ${n} 夜`, record: '新纪录！', fastest: (t) => `最快获救：${t}`,
  boss: '超大缓存',
  say: { night: '天黑了，它们来了', day: '天亮了', part: (n) => `拿到零件，${n} / 3`, fix: (n) => `信号塔修好 ${n} / 3`, call: '信号发出去了，守住信号塔！', boss: '超大缓存来了！', hungry: '饿了，快吃东西', noFood: '没有食物了', full: '已经饱了', noWood: '没有木头了', poor: '材料不够', noRoom: '这里放不下', howl: '它发现你了' },
  tips: ['走近树、石头和果丛，按 {hit} 采集', '只有吃肉的恐龙会追你，头上出现 ! 就快离开', '跟着绿色箭头找零件', '天黑前按 {build} 盖篝火和弩塔', '饿了按 {eat} 吃东西', '走近坏掉的建筑按 {hit}，用一根木头修', '走近建筑按 {raise} 升级，最高 3 级'],
};
const en: Words = {
  title: NAME, intro: 'Your tab went down and washed ashore. The dinosaurs here are old pages nobody ever cleared.', hall: 'All games', mode: 'Game', rescue: 'Rescue', endless: 'Endless', rescueAbout: 'Find three parts, mend the mast, then hold out for 90 seconds', endlessAbout: 'Nobody is coming. How many nights can you last?',
  level: 'Difficulty', easy: 'Easy', normal: 'Normal', hard: 'Hard', start: 'Go ashore',
  health: 'Health', food: 'Food', day: (n, t) => `Day ${n}, dark in ${t}`, night: (n, t) => `Night ${n}, light in ${t}`, parts: (n) => `Mast parts ${n} / 3`, bring: 'Bring the part to the mast', call: (t) => `Hold the mast, help in ${t}`, mast: 'Mast',
  walk: 'walk', hit: 'hit, gather, mend', chop: 'axe', shoot: 'shoot', eat: 'Eat', build: 'Build', put: 'put down', stop: 'put away', mute: 'mute', pause: 'Pause', space: 'Space', phone: 'Left thumb walks, right thumb hits, eats and builds. Upright or sideways.',
  shop: 'Build and gear', shopAbout: 'Pick a building, then point to where it goes. Hold and drag to draw a row, let go to build it. You can walk through your buildings, dinosaurs cannot. Go up to a building or point at it to upgrade it, up to level 3.', left: 'Left click', right: 'Right click', tap: 'Tap the ground to put it there', gear: 'Gear', owned: 'Yours', raise: 'Upgrade', level2: (name, n) => `${name} level ${n}`, topLevel: 'Highest level', close: 'Close', wood: 'Wood', stone: 'Stone',
  things: { wall: ['Wall', 'Keeps dinosaurs out'], spikes: ['Spikes', 'Hurt whoever steps on them, and wear out'], fire: ['Fire', 'Heals you and slows small dinosaurs'], turret: ['Crossbow', 'Shoots dinosaurs nearby by itself'], garden: ['Garden', 'Grows food by itself'], mill: ['Sawmill', 'Makes wood by itself'], quarry: ['Stone drill', 'Makes stone by itself'], catapult: ['Catapult', 'Hits a whole group, but nobody in the air'], fan: ['Big fan', 'Slows dinosaurs nearby'], mender: ['Repair hut', 'Mends buildings nearby'], tool: ['Good axe', 'Gathers more and hits harder'], bow: ['Bow', 'Shoots far, one wood each'], coat: ['Armour', 'A third less damage'] },
  resume: 'Go on', anew: 'Start over', settings: 'Settings', again: 'Play again',
  won: 'Help is here!', bitten: 'You were deleted', starved: 'You starved', fell: 'The mast fell', story: (d, k, t) => `Day ${d}, ${k} dinosaurs beaten, ${t}`, best: (n) => `Best: ${n} nights`, record: 'New record!', fastest: (t) => `Fastest rescue: ${t}`,
  boss: 'Big Cache',
  say: { night: 'It is dark. Here they come', day: 'Morning', part: (n) => `Part found, ${n} / 3`, fix: (n) => `Mast mended ${n} / 3`, call: 'The signal is out. Hold the mast!', boss: 'Big Cache is coming!', hungry: 'You are starving, eat', noFood: 'No food left', full: 'You are full', noWood: 'No wood left', poor: 'Not enough material', noRoom: 'No room here', howl: 'It has seen you' },
  tips: ['Go up to trees, rocks and bushes and press {hit}', 'Only meat eaters chase you. When one shows a !, get away', 'The green arrow leads to a part', 'Before dark, press {build} for a fire and a crossbow', 'Press {eat} when you are hungry', 'Press {hit} at a damaged building to mend it with one wood', 'Press {raise} at a building to upgrade it, up to level 3'],
};
const fr: Words = {
  title: NAME, intro: 'Votre onglet a coulé et s’est échoué sur une île. Ses dinosaures sont de vieilles pages jamais effacées.', hall: 'Tous les jeux', mode: 'Jeu', rescue: 'Sauvetage', endless: 'Sans fin', rescueAbout: 'Trouvez trois pièces, réparez l’antenne, puis tenez 90 secondes', endlessAbout: 'Personne ne viendra. Combien de nuits tiendrez-vous ?',
  level: 'Difficulté', easy: 'Facile', normal: 'Normal', hard: 'Difficile', start: 'Débarquer',
  health: 'Santé', food: 'Faim', day: (n, t) => `Jour ${n}, nuit dans ${t}`, night: (n, t) => `Nuit ${n}, jour dans ${t}`, parts: (n) => `Pièces d’antenne ${n} / 3`, bring: 'Portez la pièce à l’antenne', call: (t) => `Tenez l’antenne, secours dans ${t}`, mast: 'Antenne',
  walk: 'marcher', hit: 'frapper, récolter, réparer', chop: 'hache', shoot: 'tirer', eat: 'Manger', build: 'Bâtir', put: 'poser', stop: 'ranger', mute: 'muet', pause: 'Pause', space: 'Espace', phone: 'Le pouce gauche marche, le droit frappe, mange et bâtit. Debout ou couché.',
  shop: 'Bâtir et s’équiper', shopAbout: 'Choisissez, puis montrez où poser. Glissez pour tracer une rangée, relâchez pour la bâtir. Vous traversez vos bâtiments, pas les dinosaures. Approchez-vous d’un bâtiment ou visez-le pour l’améliorer, jusqu’au niveau 3.', left: 'Clic gauche', right: 'Clic droit', tap: 'Touchez le sol pour poser là', gear: 'Équipement', owned: 'Acquis', raise: 'Améliorer', level2: (name, n) => `${name} niveau ${n}`, topLevel: 'Niveau maximum', close: 'Fermer', wood: 'Bois', stone: 'Pierre',
  things: { wall: ['Mur', 'Arrête les dinosaures'], spikes: ['Pieux', 'Blessent qui marche dessus, puis s’usent'], fire: ['Feu', 'Soigne et ralentit les petits dinosaures'], turret: ['Arbalète', 'Tire seule sur les dinosaures proches'], garden: ['Potager', 'Fait pousser de la nourriture'], mill: ['Scierie', 'Produit du bois'], quarry: ['Foreuse', 'Produit de la pierre'], catapult: ['Catapulte', 'Frappe tout un groupe, sauf en l’air'], fan: ['Ventilateur', 'Ralentit les dinosaures proches'], mender: ['Atelier', 'Répare les bâtiments proches'], tool: ['Bonne hache', 'Récolte plus et frappe plus fort'], bow: ['Arc', 'Tire loin, un bois par flèche'], coat: ['Armure', 'Un tiers de dégâts en moins'] },
  resume: 'Continuer', anew: 'Recommencer', settings: 'Réglages', again: 'Rejouer',
  won: 'Les secours sont là !', bitten: 'Vous avez été supprimé', starved: 'Mort de faim', fell: 'L’antenne est tombée', story: (d, k, t) => `Jour ${d}, ${k} dinosaures battus, ${t}`, best: (n) => `Record : ${n} nuits`, record: 'Nouveau record !', fastest: (t) => `Sauvetage le plus rapide : ${t}`,
  boss: 'Gros Cache',
  say: { night: 'Il fait nuit, les voilà', day: 'Le jour se lève', part: (n) => `Pièce trouvée, ${n} / 3`, fix: (n) => `Antenne réparée ${n} / 3`, call: 'Signal envoyé. Tenez l’antenne !', boss: 'Gros Cache arrive !', hungry: 'Vous mourez de faim, mangez', noFood: 'Plus rien à manger', full: 'Vous n’avez pas faim', noWood: 'Plus de bois', poor: 'Pas assez de matériaux', noRoom: 'Pas de place ici', howl: 'Il vous a vu' },
  tips: ['Près d’un arbre, d’un rocher ou d’un buisson, {hit} pour récolter', 'Seuls les carnivores vous poursuivent. Un ! apparaît ? Fuyez', 'La flèche verte mène à une pièce', 'Avant la nuit, {build} pour un feu et une arbalète', '{eat} quand vous avez faim', 'Près d’un bâtiment abîmé, {hit} le répare avec un bois', 'Près d’un bâtiment, {raise} l’améliore, jusqu’au niveau 3'],
};
const de: Words = {
  title: NAME, intro: 'Dein Tab ist gesunken und an eine Insel gespült worden. Die Dinos hier sind alte Seiten, die nie gelöscht wurden.', hall: 'Alle Spiele', mode: 'Spiel', rescue: 'Rettung', endless: 'Endlos', rescueAbout: 'Finde drei Teile, repariere den Mast und halte 90 Sekunden durch', endlessAbout: 'Niemand kommt. Wie viele Nächte schaffst du?',
  level: 'Schwierigkeit', easy: 'Leicht', normal: 'Normal', hard: 'Schwer', start: 'An Land',
  health: 'Leben', food: 'Hunger', day: (n, t) => `Tag ${n}, dunkel in ${t}`, night: (n, t) => `Nacht ${n}, hell in ${t}`, parts: (n) => `Mastteile ${n} / 3`, bring: 'Bring das Teil zum Mast', call: (t) => `Halte den Mast, Hilfe in ${t}`, mast: 'Mast',
  walk: 'gehen', hit: 'schlagen, sammeln, flicken', chop: 'Axt', shoot: 'schießen', eat: 'Essen', build: 'Bauen', put: 'hinstellen', stop: 'weglegen', mute: 'stumm', pause: 'Pause', space: 'Leertaste', phone: 'Links gehen, rechts schlagen, essen und bauen. Hoch oder quer.',
  shop: 'Bauen und Ausrüstung', shopAbout: 'Auswählen und zeigen, wohin es soll. Ziehen zeichnet eine Reihe, loslassen baut sie. Du kommst durch deine Bauten, Dinos nicht. Geh zu einem Bau oder zeig auf ihn, um ihn auszubauen, bis Stufe 3.', left: 'Linksklick', right: 'Rechtsklick', tap: 'Tipp auf den Boden, dort steht es dann', gear: 'Ausrüstung', owned: 'Vorhanden', raise: 'Ausbauen', level2: (name, n) => `${name} Stufe ${n}`, topLevel: 'Höchste Stufe', close: 'Schließen', wood: 'Holz', stone: 'Stein',
  things: { wall: ['Wand', 'Hält Dinos auf'], spikes: ['Stacheln', 'Verletzen, wer darauf tritt, und nutzen sich ab'], fire: ['Feuer', 'Heilt dich und bremst kleine Dinos'], turret: ['Armbrust', 'Schießt von selbst auf nahe Dinos'], garden: ['Garten', 'Lässt Essen wachsen'], mill: ['Sägewerk', 'Macht von selbst Holz'], quarry: ['Steinbohrer', 'Macht von selbst Stein'], catapult: ['Katapult', 'Trifft ganze Gruppen, nur keine Flieger'], fan: ['Ventilator', 'Bremst Dinos in der Nähe'], mender: ['Werkstatt', 'Flickt Bauten in der Nähe'], tool: ['Gute Axt', 'Sammelt mehr und schlägt härter'], bow: ['Bogen', 'Schießt weit, je ein Holz'], coat: ['Rüstung', 'Ein Drittel weniger Schaden'] },
  resume: 'Weiter', anew: 'Neu starten', settings: 'Einstellungen', again: 'Noch einmal',
  won: 'Die Hilfe ist da!', bitten: 'Du wurdest gelöscht', starved: 'Du bist verhungert', fell: 'Der Mast ist gefallen', story: (d, k, t) => `Tag ${d}, ${k} Dinos besiegt, ${t}`, best: (n) => `Rekord: ${n} Nächte`, record: 'Neuer Rekord!', fastest: (t) => `Schnellste Rettung: ${t}`,
  boss: 'Riesen-Cache',
  say: { night: 'Es ist dunkel. Sie kommen', day: 'Es wird hell', part: (n) => `Teil gefunden, ${n} / 3`, fix: (n) => `Mast repariert ${n} / 3`, call: 'Das Signal ist raus. Halte den Mast!', boss: 'Riesen-Cache kommt!', hungry: 'Du verhungerst, iss etwas', noFood: 'Kein Essen mehr', full: 'Du bist satt', noWood: 'Kein Holz mehr', poor: 'Zu wenig Material', noRoom: 'Hier ist kein Platz', howl: 'Er hat dich gesehen' },
  tips: ['Geh zu Bäumen, Steinen und Büschen und drück {hit}', 'Nur Fleischfresser jagen dich. Zeigt einer ein !, lauf weg', 'Der grüne Pfeil führt zu einem Teil', 'Vor der Nacht mit {build} Feuer und Armbrust bauen', 'Bei Hunger {eat} drücken', 'Am beschädigten Bau {hit} drücken, das flickt ihn für ein Holz', 'An einem Bau {raise} drücken, um ihn auszubauen, bis Stufe 3'],
};
const pt: Words = {
  title: NAME, intro: 'Sua aba afundou e foi parar numa ilha. Os dinossauros daqui são páginas antigas que ninguém apagou.', hall: 'Todos os jogos', mode: 'Jogo', rescue: 'Resgate', endless: 'Sem fim', rescueAbout: 'Ache três peças, conserte a antena e resista 90 segundos', endlessAbout: 'Ninguém virá. Quantas noites você aguenta?',
  level: 'Dificuldade', easy: 'Fácil', normal: 'Normal', hard: 'Difícil', start: 'Desembarcar',
  health: 'Vida', food: 'Fome', day: (n, t) => `Dia ${n}, escurece em ${t}`, night: (n, t) => `Noite ${n}, clareia em ${t}`, parts: (n) => `Peças da antena ${n} / 3`, bring: 'Leve a peça até a antena', call: (t) => `Defenda a antena, resgate em ${t}`, mast: 'Antena',
  walk: 'andar', hit: 'bater, coletar, consertar', chop: 'machado', shoot: 'atirar', eat: 'Comer', build: 'Construir', put: 'colocar', stop: 'guardar', mute: 'mudo', pause: 'Pausa', space: 'Espaço', phone: 'O polegar esquerdo anda, o direito bate, come e constrói. Em pé ou deitado.',
  shop: 'Construir e equipar', shopAbout: 'Escolha e aponte onde colocar. Arraste para traçar uma fileira e solte para construir. Você atravessa suas construções, os dinossauros não. Chegue perto de uma construção ou aponte para ela para melhorá-la, até o nível 3.', left: 'Clique esquerdo', right: 'Clique direito', tap: 'Toque no chão para colocar ali', gear: 'Equipamento', owned: 'Seu', raise: 'Melhorar', level2: (name, n) => `${name} nível ${n}`, topLevel: 'Nível máximo', close: 'Fechar', wood: 'Madeira', stone: 'Pedra',
  things: { wall: ['Muro', 'Barra os dinossauros'], spikes: ['Estacas', 'Ferem quem pisa e se desgastam'], fire: ['Fogueira', 'Cura você e atrasa os dinossauros pequenos'], turret: ['Besta', 'Atira sozinha nos dinossauros próximos'], garden: ['Horta', 'Produz comida sozinha'], mill: ['Serraria', 'Produz madeira sozinha'], quarry: ['Broca', 'Produz pedra sozinha'], catapult: ['Catapulta', 'Acerta um grupo todo, menos quem voa'], fan: ['Ventilador', 'Atrasa os dinossauros próximos'], mender: ['Oficina', 'Conserta construções próximas'], tool: ['Machado bom', 'Coleta mais e bate mais forte'], bow: ['Arco', 'Atira longe, uma madeira cada'], coat: ['Armadura', 'Um terço a menos de dano'] },
  resume: 'Continuar', anew: 'Recomeçar', settings: 'Ajustes', again: 'Jogar de novo',
  won: 'O resgate chegou!', bitten: 'Você foi excluído', starved: 'Você morreu de fome', fell: 'A antena caiu', story: (d, k, t) => `Dia ${d}, ${k} dinossauros vencidos, ${t}`, best: (n) => `Recorde: ${n} noites`, record: 'Novo recorde!', fastest: (t) => `Resgate mais rápido: ${t}`,
  boss: 'Cache Gigante',
  say: { night: 'Escureceu. Lá vêm eles', day: 'Amanheceu', part: (n) => `Peça encontrada, ${n} / 3`, fix: (n) => `Antena consertada ${n} / 3`, call: 'Sinal enviado. Defenda a antena!', boss: 'O Cache Gigante vem aí!', hungry: 'Você está faminto, coma', noFood: 'Acabou a comida', full: 'Você está satisfeito', noWood: 'Acabou a madeira', poor: 'Falta material', noRoom: 'Não cabe aqui', howl: 'Ele viu você' },
  tips: ['Perto de árvores, pedras e arbustos, use {hit} para coletar', 'Só os carnívoros perseguem você. Se aparecer um !, fuja', 'A seta verde leva a uma peça', 'Antes de escurecer, {build} para fazer fogueira e besta', 'Com fome, use {eat}', 'Perto de uma construção danificada, {hit} conserta com uma madeira', 'Perto de uma construção, {raise} melhora, até o nível 3'],
};
const ALL: Record<string, Words> = { zh, en, fr, de, pt };
export const T: Words = ALL[document.documentElement.lang.slice(0, 2)] ?? en;
export const clock = (s: number): string => { const n = Math.max(0, Math.ceil(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
