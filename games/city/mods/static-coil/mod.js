// A new weapon. Lightning strikes the nearest foe and jumps on to others close by, a little
// weaker each time. Every level adds a jump.
const JUMP = 120;

Browsiege.mod({
  api: 1,
  id: 'static-coil',
  version: '1.0.0',
  author: 'Browsiege',
  name: { zh: '静电线圈', en: 'Static Coil', fr: 'Bobine statique', de: 'Funkenspule', pt: 'Bobina estática' },
  about: {
    zh: '一把新武器：闪电打中最近的弹窗，再往旁边跳，一串一起电。',
    en: 'A new weapon: lightning hits the nearest popup and jumps on to its neighbours.',
    fr: 'Une nouvelle arme : la foudre frappe le popup le plus proche puis saute à ses voisins.',
    de: 'Eine neue Waffe: Ein Blitz trifft das nächste Popup und springt auf die Nachbarn über.',
    pt: 'Uma arma nova: o raio acerta o popup mais próximo e salta para os vizinhos.',
  },
  weapons: {
    coil: {
      name: { zh: '静电线圈', en: 'Static Coil', fr: 'Bobine', de: 'Funkenspule', pt: 'Bobina' },
      short: { zh: '电', en: 'Coil', fr: 'Bobine', de: 'Spule', pt: 'Bobina' },
      about: {
        zh: '闪电在敌人之间跳，每升一级多跳一个',
        en: 'Lightning jumps from foe to foe, once more with every level',
        fr: "La foudre saute d'un ennemi à l'autre, une fois de plus par niveau",
        de: 'Ein Blitz springt von Gegner zu Gegner, pro Stufe einmal mehr',
        pt: 'O raio salta de inimigo em inimigo, um a mais por nível',
      },
      dmg: 10,
      cd: 0.8,
      range: 230,
      starter: true,
      picture: {
        colors: { K: '#0b0f1a', B: '#c9793a', W: '#ffc48a', D: '#3b4358', G: '#8a93a6', Y: '#9fd8ff' },
        frames: [[
          '..KKKKKKKKKKKK....',
          '..KBBKBBKBBKBK....',
          'KKKBWKBWKBWKBKKKK.',
          'KDDBBKBBKBBKBGGYYK',
          'KDDBWKBWKBWKBGGYYK',
          'KKKBBKBBKBBKBKKKK.',
          '..KKKKKKKKKKKK....',
          '....KDDK..........',
          '....KDDK..........',
          '....KKKK..........',
        ]],
      },
      fire(game, shot) {
        const struck = new Set();
        let from = game.player;
        let foe = shot.target;
        let dmg = shot.dmg;
        for (let jumps = shot.level + 2; foe && jumps > 0; jumps--) {
          const at = { x: foe.x, y: foe.y };
          game.bolt(from, at);
          struck.add(foe.id);
          game.damage(foe, dmg, 30);
          dmg *= 0.85;
          from = at;
          foe = game.foes(JUMP, at).find((f) => !struck.has(f.id));
        }
        game.sound('shot');
      },
    },
  },
});
