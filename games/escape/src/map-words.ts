// What is said about the maps, in the five languages: their names, and for every place to hold what to do there.
import type { MapId, Plan, Say } from './map';

/** On the way there; the hold and a line below it; when it is over; what stands on the gate. */
type Lines = [string, string, string, string, string];
export interface MapWords {
  /** The heading of the choice, its button, and how long a map takes. */
  choose: string; map: string; short: (m: string) => string; long: (m: string) => string; done: string;
  /** Name, and what it is like. */
  maps: Record<MapId, [string, string]>;
  say: Record<Say, Lines>;
  exits: Record<Plan['exit'], string>;
  /** Big words on the floor. */
  floor: string[];
  /** Where several turn at first. */
  firsts(n: number): string; fuses(n: number, s: number): string; goSubs(n: number, s: number): string;
}

const zh: MapWords = {
  choose: '选一张地图', map: '地图', short: (m) => `短图，约 ${m} 分钟`, long: (m) => `长图，约 ${m} 分钟`, done: '就选这张',
  maps: {
    page: ['感染网页', '从页脚跑到顶部，守四个点，最后挤上新标签页'],
    tabs: ['挑个标签页', '三个房间任选一个守，门口会架木栏，丧尸要先拆掉它'],
    power: ['电量 1%', '几乎不用跑，全程防守。开局有 3 个人变异，守完一处就断电，退到下一处'],
    lift: ['滚动条电梯', '坐三部电梯一路往上，车厢窄，丧尸从两边竖井跳进来'],
    jump: ['随机跳转', '后半段有四条路，走哪条每局都不一样'],
  },
  say: {
    download: ['往上跑，去下载门', '守住下载门', '下载完门才会开', '门开了，快走', '正在下载 出口.zip'],
    captcha: ['去验证圈', '站进圈里完成验证', '圈里人越多越快', '验证通过，门开了', '安全验证'],
    bridge: ['去断开的图片', '守到图片加载完', '加载出来的部分就是桥', '桥通了，快过去', ''],
    lift: ['最后一段，冲向新标签页', '守住，鼠标正在赶来', '等它来点开新标签页', '', ''],
    roof: ['冲上楼顶', '守住楼顶，鼠标正在赶来', '等它来点开新标签页', '', ''],
    zip: ['最后一段，去解压好的出口', '守住，鼠标正在赶来', '等它来打开出口', '', ''],
    bin: ['最后一段，爬出回收站', '守住，鼠标正在赶来', '等它来点“还原”', '', ''],
    call: ['去电梯口', '守到电梯下来', '进度条满了，电梯才到', '电梯到了，全员上去', '电梯正在下来'],
    ride: ['进电梯，等人齐', '守在电梯里', '丧尸会从两边竖井跳进来', '到了，快出去', '电梯门'],
    hall: ['去换乘的圈', '站进圈里叫下一部电梯', '圈里人越多越快', '电梯到了，全员上去', '正在叫电梯'],
    shaft: ['去断掉的走道', '守到走道加载完', '加载出来的部分就是桥', '桥通了，快过去', ''],
    redirect: ['去跳转门', '守到跳转完成', '跳到哪里，每局都不一样', '跳转好了，快走', '正在跳转'],
    platform: ['去站台', '守到列车进站', '进度条满了，车才到', '列车到了，全员上车', '列车正在进站'],
    train: ['进车厢，等人齐', '守住车厢', '开到终点，还活着的人就安全了', '', '车门'],
    filea: ['去第一个文件', '站进圈里解压第一个文件', '圈里人越多越快', '还有一个文件', '正在解压 1/2'],
    fileb: ['去第二个文件', '站进圈里解压第二个文件', '圈里人越多越快', '解压完了，往上跑', '正在解压 2/2'],
    pipes: ['穿过管道，小心缺口', '守到阀门打开', '阀门转完门才会开', '阀门开了，快走', '阀门'],
    rooms: ['挑一个房间，进去守', '守住房间', '木栏能挡一阵，后门正在打开', '后门开了，快走', '后门'],
    stairs: ['去楼梯口', '守住楼梯口', '门正在慢慢打开', '门开了，上楼顶', '楼梯门'],
    lamp: ['退到下一盏灯', '守住这盏灯', '后面的门一开，这里就断电', '断电了，退到下一处', '备用电源'],
    charge: ['退到充电座', '守到充满电', '木栏能挡一阵，充满就赢', '', ''],
  },
  exits: { tab: '新标签页', zip: '打开', bin: '还原', train: '', full: '' },
  floor: ['页脚', '下载', '评论区', '图片', '首页', '标签页', '电梯', '跳转', '电量', '充电', '站台', '解压', '回收站'],
  firsts: (n) => `${n} 个人变异了`, fuses: (n, s) => `${s} 秒后有 ${n} 个人变异，守好位置`, goSubs: (n, s) => `${s} 秒后，队伍里会有 ${n} 个人变成丧尸`,
};
const en: MapWords = {
  choose: 'Choose a map', map: 'Map', short: (m) => `Short, about ${m} min`, long: (m) => `Long, about ${m} min`, done: 'Play this one',
  maps: {
    page: ['Infected Page', 'From the footer to the top, four holds, then everybody onto the new tab'],
    tabs: ['Pick a Tab', 'Hold one of three rooms. Bars go up in the doorways and zombies have to claw them down'],
    power: ['1% Battery', 'Hardly any running, all defence. Three turn at the start, and each place goes dark once you have held it'],
    lift: ['Scrollbar Lift', 'Three lifts to the top. They are cramped, and zombies jump in from the shafts'],
    jump: ['Redirect', 'The second half has four ways, and each round takes a different one'],
  },
  say: {
    download: ['Run up to the download gate', 'Hold the download gate', 'It opens when the download is done', 'Gate open, go', 'Downloading exit.zip'],
    captcha: ['Get to the circle', 'Stand in the circle to verify', 'More people make it faster', 'Verified, gate open', 'Security check'],
    bridge: ['Get to the broken picture', 'Hold until the picture loads', 'What has loaded is your bridge', 'The bridge is up, cross', ''],
    lift: ['Last stretch, to the new tab', 'Hold on, the cursor is coming', 'It will click the new tab for you', '', ''],
    roof: ['Up to the roof', 'Hold the roof, the cursor is coming', 'It will click the new tab for you', '', ''],
    zip: ['Last stretch, to the unpacked exit', 'Hold on, the cursor is coming', 'It will open the exit for you', '', ''],
    bin: ['Last stretch, out of the trash', 'Hold on, the cursor is coming', 'It will click Restore for you', '', ''],
    call: ['Get to the lift', 'Hold until the lift comes down', 'It is here when the bar is full', 'The lift is here, all in', 'Lift coming down'],
    ride: ['Into the lift, wait for everyone', 'Hold the lift', 'Zombies jump in from the shafts', 'This is your floor, get out', 'Lift door'],
    hall: ['Get to the circle', 'Stand in the circle to call the lift', 'More people make it faster', 'The lift is here, all in', 'Calling the lift'],
    shaft: ['Get to the broken walkway', 'Hold until the walkway loads', 'What has loaded is your bridge', 'The bridge is up, cross', ''],
    redirect: ['Get to the redirect gate', 'Hold until the redirect is done', 'Where it leads is different every time', 'Redirected, go', 'Redirecting'],
    platform: ['Get to the platform', 'Hold until the train comes', 'It is here when the bar is full', 'The train is here, all aboard', 'Train arriving'],
    train: ['Into the carriage, wait for everyone', 'Hold the carriage', 'Whoever is still human at the last stop is safe', '', 'Train door'],
    filea: ['Get to the first file', 'Stand in the circle to unpack file one', 'More people make it faster', 'One more file', 'Unpacking 1/2'],
    fileb: ['Get to the second file', 'Stand in the circle to unpack file two', 'More people make it faster', 'Unpacked, run up', 'Unpacking 2/2'],
    pipes: ['Through the pipes, mind the gaps', 'Hold until the valve is open', 'The gate waits for the valve', 'Valve open, go', 'Valve'],
    rooms: ['Pick a room and hold it', 'Hold your room', 'The bars buy time, the back door is opening', 'Back door open, go', 'Back door'],
    stairs: ['Get to the stairs', 'Hold the stairs', 'The door is opening slowly', 'Door open, up to the roof', 'Stair door'],
    lamp: ['Fall back to the next light', 'Hold this light', 'It goes dark here once the door opens', 'Lights out, fall back', 'Backup power'],
    charge: ['Fall back to the charger', 'Hold until it is fully charged', 'The bars buy time. Full means you win', '', ''],
  },
  exits: { tab: 'New tab', zip: 'Open', bin: 'Restore', train: '', full: '' },
  floor: ['FOOTER', 'DOWNLOAD', 'COMMENTS', 'IMAGE', 'HOME', 'TABS', 'LIFT', 'REDIRECT', 'BATTERY', 'CHARGER', 'PLATFORM', 'UNZIP', 'TRASH'],
  firsts: (n) => `${n} of you have turned`, fuses: (n, s) => `${n} of you turn in ${s} s, get in position`, goSubs: (n, s) => `In ${s} seconds ${n} of you turn into zombies`,
};
const fr: MapWords = {
  choose: 'Choisissez une carte', map: 'Carte', short: (m) => `Courte, environ ${m} min`, long: (m) => `Longue, environ ${m} min`, done: 'Jouer celle-ci',
  maps: {
    page: ['Page infectée', 'Du pied de page jusqu’en haut, quatre positions à tenir, puis tous sur le nouvel onglet'],
    tabs: ['Choisis un onglet', 'Tenez l’une des trois pièces. Des barreaux ferment les portes, les zombies doivent les arracher'],
    power: ['Batterie à 1\u00a0%', 'Presque pas de course, que de la défense. Trois d’entre vous mutent au début, et chaque lieu tenu s’éteint'],
    lift: ['L’ascenseur', 'Trois ascenseurs jusqu’en haut. On y est serré, et les zombies sautent depuis les gaines'],
    jump: ['Redirection', 'La seconde moitié a quatre chemins, un autre à chaque partie'],
  },
  say: {
    download: ['Montez jusqu’à la porte', 'Tenez la porte', 'Elle s’ouvre à la fin du téléchargement', 'Porte ouverte, filez', 'Téléchargement de sortie.zip'],
    captcha: ['Rejoignez le cercle', 'Restez dans le cercle', 'Plus vous êtes nombreux, plus ça va vite', 'Vérifié, porte ouverte', 'Vérification'],
    bridge: ['Rejoignez l’image cassée', 'Tenez jusqu’au bout du chargement', 'L’image chargée sert de pont', 'Le pont est prêt, traversez', ''],
    lift: ['Dernière ligne droite', 'Tenez bon, le curseur arrive', 'Il va cliquer sur le nouvel onglet', '', ''],
    roof: ['Montez sur le toit', 'Tenez le toit, le curseur arrive', 'Il va cliquer sur le nouvel onglet', '', ''],
    zip: ['Dernière ligne droite', 'Tenez bon, le curseur arrive', 'Il va ouvrir la sortie', '', ''],
    bin: ['Sortez de la corbeille', 'Tenez bon, le curseur arrive', 'Il va cliquer sur Restaurer', '', ''],
    call: ['Allez à l’ascenseur', 'Tenez jusqu’à l’ascenseur', 'Il arrive quand la barre est pleine', 'L’ascenseur est là, montez tous', 'Ascenseur en route'],
    ride: ['Dans l’ascenseur, attendez tout le monde', 'Tenez l’ascenseur', 'Les zombies sautent depuis les gaines', 'Vous y êtes, sortez', 'Porte'],
    hall: ['Rejoignez le cercle', 'Dans le cercle pour appeler l’ascenseur', 'Plus vous êtes nombreux, plus ça va vite', 'L’ascenseur est là, montez tous', 'Appel en cours'],
    shaft: ['Allez à la passerelle cassée', 'Tenez jusqu’au bout du chargement', 'Ce qui est chargé sert de pont', 'Le pont est prêt, traversez', ''],
    redirect: ['Allez à la porte de redirection', 'Tenez jusqu’à la redirection', 'La suite change à chaque partie', 'Redirigé, filez', 'Redirection'],
    platform: ['Allez sur le quai', 'Tenez jusqu’au train', 'Il arrive quand la barre est pleine', 'Le train est là, montez tous', 'Train à l’approche'],
    train: ['Dans la voiture, attendez tout le monde', 'Tenez la voiture', 'Au terminus, les humains sont sauvés', '', 'Porte'],
    filea: ['Allez au premier fichier', 'Dans le cercle pour extraire le fichier 1', 'Plus vous êtes nombreux, plus ça va vite', 'Encore un fichier', 'Extraction 1/2'],
    fileb: ['Allez au second fichier', 'Dans le cercle pour extraire le fichier 2', 'Plus vous êtes nombreux, plus ça va vite', 'Extrait, montez', 'Extraction 2/2'],
    pipes: ['Par les tuyaux, attention aux trous', 'Tenez jusqu’à l’ouverture de la vanne', 'La porte attend la vanne', 'Vanne ouverte, filez', 'Vanne'],
    rooms: ['Choisissez une pièce et tenez-la', 'Tenez votre pièce', 'Les barreaux retardent, la porte du fond s’ouvre', 'Porte du fond ouverte, filez', 'Porte du fond'],
    stairs: ['Allez à l’escalier', 'Tenez l’escalier', 'La porte s’ouvre lentement', 'Porte ouverte, sur le toit', 'Escalier'],
    lamp: ['Repliez-vous vers la lumière', 'Tenez cette lumière', 'Tout s’éteint ici quand la porte s’ouvre', 'Plus de lumière, repliez-vous', 'Courant de secours'],
    charge: ['Repliez-vous vers le chargeur', 'Tenez jusqu’à la charge complète', 'Les barreaux retardent. À 100\u00a0%, c’est gagné', '', ''],
  },
  exits: { tab: 'Nouvel onglet', zip: 'Ouvrir', bin: 'Restaurer', train: '', full: '' },
  floor: ['PIED', 'FICHIER', 'AVIS', 'IMAGE', 'ACCUEIL', 'ONGLETS', 'ASCENSEUR', 'LIEN', 'BATTERIE', 'CHARGEUR', 'QUAI', 'ARCHIVE', 'CORBEILLE'],
  firsts: (n) => `Mutations\u00a0: ${n}`, fuses: (n, s) => `${n} mutations dans ${s} s, en position`, goSubs: (n, s) => `Dans ${s} secondes, ${n} d’entre vous deviennent zombies`,
};
const de: MapWords = {
  choose: 'Wähle eine Karte', map: 'Karte', short: (m) => `Kurz, etwa ${m} min`, long: (m) => `Lang, etwa ${m} min`, done: 'Diese spielen',
  maps: {
    page: ['Infizierte Seite', 'Von der Fußzeile nach ganz oben, vier Stellungen, dann alle auf den neuen Tab'],
    tabs: ['Such dir einen Tab', 'Haltet einen von drei Räumen. Gitter sperren die Türen, Zombies müssen sie erst einreißen'],
    power: ['1 % Akku', 'Kaum Laufen, nur Verteidigung. Drei mutieren am Anfang, und jeder gehaltene Ort wird dunkel'],
    lift: ['Der Scrollaufzug', 'Drei Aufzüge bis ganz oben. Drinnen ist es eng, und Zombies springen aus den Schächten herein'],
    jump: ['Weiterleitung', 'Die zweite Hälfte hat vier Wege, jede Runde ist es ein anderer'],
  },
  say: {
    download: ['Hoch zum Download-Tor', 'Haltet das Download-Tor', 'Es öffnet, wenn der Download fertig ist', 'Tor offen, los', 'Download: ausgang.zip'],
    captcha: ['Zum Kreis', 'Bleibt im Kreis', 'Je mehr drin stehen, desto schneller', 'Geprüft, Tor offen', 'Sicherheitsprüfung'],
    bridge: ['Zum kaputten Bild', 'Haltet, bis das Bild geladen ist', 'Der geladene Teil ist eure Brücke', 'Die Brücke steht, rüber', ''],
    lift: ['Endspurt zum neuen Tab', 'Haltet durch, der Zeiger kommt', 'Er klickt den neuen Tab für euch an', '', ''],
    roof: ['Hoch aufs Dach', 'Haltet das Dach, der Zeiger kommt', 'Er klickt den neuen Tab für euch an', '', ''],
    zip: ['Endspurt zum entpackten Ausgang', 'Haltet durch, der Zeiger kommt', 'Er öffnet den Ausgang für euch', '', ''],
    bin: ['Endspurt, raus aus dem Papierkorb', 'Haltet durch, der Zeiger kommt', 'Er klickt für euch auf Wiederherstellen', '', ''],
    call: ['Zum Aufzug', 'Haltet, bis der Aufzug da ist', 'Er kommt, wenn der Balken voll ist', 'Der Aufzug ist da, alle rein', 'Aufzug kommt'],
    ride: ['In den Aufzug, wartet auf alle', 'Haltet den Aufzug', 'Zombies springen aus den Schächten herein', 'Angekommen, raus', 'Aufzugtür'],
    hall: ['Zum Kreis', 'Bleibt im Kreis und ruft den Aufzug', 'Je mehr drin stehen, desto schneller', 'Der Aufzug ist da, alle rein', 'Aufzug gerufen'],
    shaft: ['Zum kaputten Steg', 'Haltet, bis der Steg geladen ist', 'Der geladene Teil ist eure Brücke', 'Die Brücke steht, rüber', ''],
    redirect: ['Zum Weiterleitungstor', 'Haltet, bis ihr weitergeleitet seid', 'Wohin, ist jede Runde anders', 'Weitergeleitet, los', 'Weiterleitung'],
    platform: ['Zum Bahnsteig', 'Haltet, bis der Zug kommt', 'Er kommt, wenn der Balken voll ist', 'Der Zug ist da, alle rein', 'Zug fährt ein'],
    train: ['In den Wagen, wartet auf alle', 'Haltet den Wagen', 'Wer an der Endstation noch Mensch ist, ist gerettet', '', 'Zugtür'],
    filea: ['Zur ersten Datei', 'Bleibt im Kreis und entpackt Datei 1', 'Je mehr drin stehen, desto schneller', 'Noch eine Datei', 'Entpacke 1/2'],
    fileb: ['Zur zweiten Datei', 'Bleibt im Kreis und entpackt Datei 2', 'Je mehr drin stehen, desto schneller', 'Entpackt, lauft hoch', 'Entpacke 2/2'],
    pipes: ['Durch die Rohre, Vorsicht, Lücken', 'Haltet, bis das Ventil offen ist', 'Das Tor wartet auf das Ventil', 'Ventil offen, los', 'Ventil'],
    rooms: ['Sucht euch einen Raum und haltet ihn', 'Haltet euren Raum', 'Die Gitter geben euch Zeit, hinten geht die Tür auf', 'Hintertür offen, los', 'Hintertür'],
    stairs: ['Zur Treppe', 'Haltet die Treppe', 'Die Tür geht langsam auf', 'Tür offen, aufs Dach', 'Treppentür'],
    lamp: ['Zurück zum nächsten Licht', 'Haltet dieses Licht', 'Geht die Tür auf, wird es hier dunkel', 'Licht aus, zieht euch zurück', 'Notstrom'],
    charge: ['Zurück zum Ladegerät', 'Haltet, bis der Akku voll ist', 'Die Gitter geben euch Zeit. Voll heißt gewonnen', '', ''],
  },
  exits: { tab: 'Neuer Tab', zip: 'Öffnen', bin: 'Wiederherstellen', train: '', full: '' },
  floor: ['FUSS', 'DOWNLOAD', 'FORUM', 'BILD', 'START', 'TABS', 'AUFZUG', 'LINK', 'AKKU', 'LADEN', 'BAHNSTEIG', 'ARCHIV', 'PAPIERKORB'],
  firsts: (n) => `${n} von euch sind mutiert`, fuses: (n, s) => `${n} Mutationen in ${s} s, in Stellung`, goSubs: (n, s) => `In ${s} Sekunden werden ${n} von euch zu Zombies`,
};
const pt: MapWords = {
  choose: 'Escolha um mapa', map: 'Mapa', short: (m) => `Curto, cerca de ${m} min`, long: (m) => `Longo, cerca de ${m} min`, done: 'Jogar este',
  maps: {
    page: ['Página infectada', 'Do rodapé até o topo, quatro defesas, e depois todos na nova guia'],
    tabs: ['Escolha uma guia', 'Defenda uma de três salas. Grades fecham as portas e os zumbis precisam arrancá-las'],
    power: ['Bateria em 1%', 'Quase sem corrida, só defesa. Três viram zumbis no início, e cada lugar defendido se apaga'],
    lift: ['Elevador de rolagem', 'Três elevadores até o topo. São apertados, e os zumbis pulam dos poços'],
    jump: ['Redirecionamento', 'A segunda metade tem quatro caminhos, um diferente a cada partida'],
  },
  say: {
    download: ['Subam até o portão', 'Segurem o portão', 'Ele abre quando o download terminar', 'Portão aberto, vão', 'Baixando saida.zip'],
    captcha: ['Vão até o círculo', 'Fiquem no círculo', 'Quanto mais gente, mais rápido', 'Verificado, portão aberto', 'Verificação'],
    bridge: ['Vão até a imagem quebrada', 'Segurem até a imagem carregar', 'A parte carregada é a ponte', 'A ponte está pronta, passem', ''],
    lift: ['Reta final até a nova guia', 'Aguentem, o cursor está vindo', 'Ele vai clicar na nova guia', '', ''],
    roof: ['Subam ao terraço', 'Segurem o terraço, o cursor está vindo', 'Ele vai clicar na nova guia', '', ''],
    zip: ['Reta final até a saída', 'Aguentem, o cursor está vindo', 'Ele vai abrir a saída', '', ''],
    bin: ['Reta final, saiam da lixeira', 'Aguentem, o cursor está vindo', 'Ele vai clicar em Restaurar', '', ''],
    call: ['Vão até o elevador', 'Segurem até o elevador chegar', 'Ele chega quando a barra encher', 'O elevador chegou, entrem todos', 'Elevador descendo'],
    ride: ['Entrem no elevador e esperem todos', 'Defendam o elevador', 'Os zumbis pulam dos poços', 'Chegaram, saiam', 'Porta'],
    hall: ['Vão até o círculo', 'Fiquem no círculo para chamar o elevador', 'Quanto mais gente, mais rápido', 'O elevador chegou, entrem todos', 'Chamando'],
    shaft: ['Vão até a passarela quebrada', 'Segurem até a passarela carregar', 'A parte carregada é a ponte', 'A ponte está pronta, passem', ''],
    redirect: ['Vão até o portão', 'Segurem até o redirecionamento', 'O destino muda a cada partida', 'Redirecionado, vão', 'Redirecionando'],
    platform: ['Vão até a plataforma', 'Segurem até o trem chegar', 'Ele chega quando a barra encher', 'O trem chegou, entrem todos', 'Trem chegando'],
    train: ['Entrem no vagão e esperem todos', 'Defendam o vagão', 'No fim da linha, quem ainda é humano se salva', '', 'Porta'],
    filea: ['Vão até o primeiro arquivo', 'Fiquem no círculo para extrair o arquivo 1', 'Quanto mais gente, mais rápido', 'Falta um arquivo', 'Extraindo 1/2'],
    fileb: ['Vão até o segundo arquivo', 'Fiquem no círculo para extrair o arquivo 2', 'Quanto mais gente, mais rápido', 'Extraído, subam', 'Extraindo 2/2'],
    pipes: ['Pelos canos, cuidado com os buracos', 'Segurem até a válvula abrir', 'O portão espera a válvula', 'Válvula aberta, vão', 'Válvula'],
    rooms: ['Escolham uma sala e defendam', 'Defendam a sala', 'As grades dão tempo, a porta dos fundos está abrindo', 'Porta dos fundos aberta, vão', 'Porta dos fundos'],
    stairs: ['Vão até a escada', 'Defendam a escada', 'A porta abre devagar', 'Porta aberta, ao terraço', 'Porta da escada'],
    lamp: ['Recuem até a próxima luz', 'Defendam esta luz', 'Aqui tudo se apaga quando a porta abrir', 'Sem luz, recuem', 'Energia reserva'],
    charge: ['Recuem até o carregador', 'Segurem até carregar tudo', 'As grades dão tempo. Com 100%, vocês vencem', '', ''],
  },
  exits: { tab: 'Nova guia', zip: 'Abrir', bin: 'Restaurar', train: '', full: '' },
  floor: ['RODAPÉ', 'BAIXAR', 'FÓRUM', 'IMAGEM', 'INÍCIO', 'GUIAS', 'ELEVADOR', 'LINK', 'BATERIA', 'CARGA', 'ESTAÇÃO', 'ARQUIVO', 'LIXEIRA'],
  firsts: (n) => `${n} de vocês viraram zumbis`, fuses: (n, s) => `${n} mutações em ${s} s, em posição`, goSubs: (n, s) => `Em ${s} segundos, ${n} de vocês viram zumbis`,
};
export const MAP_WORDS = { zh, en, fr, de, pt };
