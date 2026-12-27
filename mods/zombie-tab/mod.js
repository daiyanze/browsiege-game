// A new foe. A browser tab that loads itself again after it was closed: it leaves a ghost for
// a moment, then comes back once with less health and more speed. From wave 2 on.
const COLORS = { k: '#0b0f1a', g: '#6fbf73', d: '#3f7d47', w: '#f2f5ff', r: '#ff4d4d' };
const TOP = [
  '..kkkkkkkkkk........',
  '.kggggggggggk.......',
  '.kgwggggggggk.......',
  '.kggggggggggkkkkkkk.',
  'kddddddddddddddddddk',
  'kdwwwwwwwwwwwwwwwwdk',
  'kdwwwkkwwwwwwkkwwwdk',
  'kdwwkrrkwwwwkrrkwwdk',
  'kdwwkrrkwwwwkrrkwwdk',
  'kdwwwkkwwwwwwkkwwwdk',
  'kdwwwwwwwwwwwwwwwwdk',
  'kdwwwwkkkkkkkkwwwwdk',
  'kdwwwwkwkwkwkkwwwwdk',
  'kdwwwwwwwwwwwwwwwwdk',
  'kkkkkkkkkkkkkkkkkkkk',
];
const WALK_1 = ['....kkk......kkk....', '....kkk.............'];
const WALK_2 = ['....kkk......kkk....', '.............kkk....'];

Browsiege.mod({
  api: 1,
  id: 'zombie-tab',
  version: '1.0.0',
  author: 'Browsiege',
  name: { zh: '僵尸标签页', en: 'Zombie Tabs', fr: 'Onglets zombies', de: 'Zombie-Tabs', pt: 'Abas zumbis' },
  about: {
    zh: '一种新敌人：关掉以后会自己重新加载，要再关一次。从第 2 波开始出现。',
    en: 'A new foe: close it and it loads itself again, so you have to close it twice. From wave 2 on.',
    fr: 'Un nouvel ennemi : fermé, il se recharge tout seul, il faut le fermer deux fois. Dès la vague 2.',
    de: 'Ein neuer Gegner: Geschlossen lädt er sich neu und muss noch einmal weg. Ab Welle 2.',
    pt: 'Um inimigo novo: depois de fechado ele recarrega sozinho e precisa ser fechado de novo. A partir da onda 2.',
  },
  foes: {
    zombie: {
      name: { zh: '僵尸标签页', en: 'Zombie tab', fr: 'Onglet zombie', de: 'Zombie-Tab', pt: 'Aba zumbi' },
      hp: 16,
      speed: 70,
      touch: 9,
      bytes: 1,
      color: '#6fbf73',
      look: { colors: COLORS, frames: [[...TOP, ...WALK_1], [...TOP, ...WALK_2]] },
      waves: { 2: 5, 3: 6, 4: 7, 5: 8, 6: 8, 7: 9, 8: 9, 9: 10, endless: 9 },
      dies(game, foe) {
        const { x, y } = foe;
        game.text(x, y, { zh: '重新加载…', en: 'Reloading…', fr: 'Rechargement…', de: 'Lädt neu…', pt: 'Recarregando…' }, '#6fbf73');
        game.after(1.1, () => {
          if (game.spawn('ghost', { x, y }, true)) game.burst(x, y, '#6fbf73', 10);
        });
      },
    },
    // What comes back. It has no dies(), so the second time is the last.
    ghost: {
      name: { zh: '重新加载的标签页', en: 'Reloaded tab', fr: 'Onglet rechargé', de: 'Neu geladener Tab', pt: 'Aba recarregada' },
      hp: 8,
      speed: 115,
      touch: 6,
      bytes: 1,
      color: '#b9e3bb',
      look: { colors: { ...COLORS, g: '#b9e3bb', d: '#8fb893' }, scale: 1.6, frames: [[...TOP, ...WALK_1], [...TOP, ...WALK_2]] },
    },
  },
});
