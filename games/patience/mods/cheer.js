// Somebody looks over your shoulder and is glad for you.
let said = 0;
Patience.mod({
  api: 1,
  id: 'cheer',
  version: '1.0.0',
  name: { zh: '啦啦队', en: 'Cheering', fr: 'Encouragements', de: 'Anfeuern', pt: 'Torcida' },
  about: { zh: '每送走十张牌，还有赢的时候，都有人给你打气', en: 'Kind words for every ten cards that are home, and when you are done', fr: 'Un mot gentil toutes les dix cartes rangées, et à la fin', de: 'Nette Worte für je zehn abgelegte Karten und am Schluss', pt: 'Uma palavra gentil a cada dez cartas guardadas, e no fim' },
  on: {
    start() { said = 0; },
    home(game) {
      const tens = Math.floor(game.home / 10);
      if (tens <= said) return;
      said = tens;
      game.say({ zh: `${game.home} 张到家，漂亮！`, en: `${game.home} are home. Nice!`, fr: `${game.home} rangées. Joli !`, de: `${game.home} sind abgelegt. Schön!`, pt: `${game.home} guardadas. Boa!` });
    },
    won(game) { game.say({ zh: `${game.steps} 步，赢了！`, en: `Won in ${game.steps} steps!`, fr: `Gagné en ${game.steps} coups !`, de: `In ${game.steps} Zügen gewonnen!`, pt: `Vitória em ${game.steps} passos!` }); },
  },
});
