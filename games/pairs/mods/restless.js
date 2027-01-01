// The page is never quite still: every twenty seconds everything is dealt anew, and whoever gets five in a row is given help.
Pairs.mod({
  api: 1,
  id: 'restless',
  version: '1.0.0',
  name: { zh: '自动刷新', en: 'Auto refresh', fr: 'Actualisation auto', de: 'Automatisch neu laden', pt: 'Atualização automática' },
  about: { zh: '每 20 秒整页重排一次；连着消 5 对，多得一次提示', en: 'Everything is shuffled every 20 seconds; five pairs in a row earn a hint', fr: 'Tout est mélangé toutes les 20 secondes ; cinq paires de suite donnent un indice', de: 'Alle 20 Sekunden wird neu gemischt; fünf Paare in Folge bringen einen Tipp', pt: 'Tudo é embaralhado a cada 20 segundos; cinco pares seguidos valem uma dica' },
  on: {
    second(game, n) {
      if (n % 20 === 17) game.say({ zh: '3 秒后刷新', en: 'Refresh in 3 seconds', fr: 'Actualisation dans 3 secondes', de: 'Neu laden in 3 Sekunden', pt: 'Atualiza em 3 segundos' });
      if (n % 20 === 0) game.shuffle();
    },
    pair(game, row) {
      if (row % 5) return;
      game.tools(1);
      game.say({ zh: `连消 ${row} 对，提示 +1`, en: `${row} in a row: one more hint`, fr: `${row} de suite : un indice de plus`, de: `${row} in Folge: ein Tipp mehr`, pt: `${row} seguidos: mais uma dica` });
    },
  },
});
