// Only clean cuts help: three perfect ones in a row bring an ad blocker, and every mistake costs points too.
let clean = 0;
Slash.mod({
  api: 1,
  id: 'steady',
  version: '1.0.0',
  name: { zh: '刀刀要准', en: 'Steady hand', fr: 'Main sûre', de: 'Ruhige Hand', pt: 'Mão firme' },
  about: { zh: '连着三刀“正好”就得到一个广告拦截器，失误还要扣 200 分', en: 'Three perfect cuts in a row bring an ad blocker, a mistake costs 200 points', fr: 'Trois coupes parfaites de suite donnent un bloqueur, une erreur coûte 200 points', de: 'Drei perfekte Schnitte am Stück bringen einen Werbeblocker, ein Fehler kostet 200 Punkte', pt: 'Três cortes perfeitos seguidos dão um bloqueador, um erro custa 200 pontos' },
  on: {
    start() { clean = 0; },
    cut(game, kind, perfect) {
      clean = perfect ? clean + 1 : 0;
      if (clean < 3 || game.shield) return;
      clean = 0;
      game.guard();
      game.say({ zh: '三刀正好，拦截器到手', en: 'Three perfect: ad blocker on', fr: 'Trois parfaites : bloqueur actif', de: 'Dreimal perfekt: Werbeblocker an', pt: 'Três perfeitos: bloqueador ligado' });
    },
    hurt(game) { clean = 0; game.points(-200); },
  },
});
