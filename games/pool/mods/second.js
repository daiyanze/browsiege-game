// Whoever misses without a foul gets a second try, once.
let tried = false;
Pool.mod({
  api: 1,
  id: 'second',
  version: '1.0.0',
  name: { zh: '再来一杆', en: 'Second try', fr: 'Second essai', de: 'Zweiter Versuch', pt: 'Segunda chance' },
  about: { zh: '没进球也没犯规时可以再打一杆，两边都一样', en: 'Whoever pots nothing and makes no foul may try once more, on both sides', fr: 'Sans bille rentrée ni faute, on rejoue une fois, des deux côtés', de: 'Wer nichts locht und nicht foult, darf noch einmal, auf beiden Seiten', pt: 'Quem não encaçapa e não comete falta tenta de novo, dos dois lados' },
  on: {
    start() { tried = false; },
    foul() { tried = true; },
    shot(game, who, pots) {
      if (pots || tried) { tried = false; return; }
      tried = true;
      game.next(who);
      if (game.turn === who) game.say({ zh: '再来一杆', en: 'Once more', fr: 'Encore une fois', de: 'Noch einmal', pt: 'Mais uma vez' });
    },
  },
});
