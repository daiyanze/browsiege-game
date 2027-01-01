// Whoever loses a knight or a bishop gets a pawn back on their second row, if there is room.
Chess.mod({
  api: 1,
  id: 'undo',
  version: '1.0.0',
  name: { zh: '撤销删除', en: 'Undo delete', fr: 'Annuler la suppression', de: 'Löschen rückgängig', pt: 'Desfazer exclusão' },
  about: { zh: '马或象被吃掉，就在自己的第二排补回一个兵', en: 'Lose a knight or a bishop and a pawn comes back on your second row', fr: 'Perdez un cavalier ou un fou, et un pion revient sur votre deuxième rangée', de: 'Wer einen Springer oder Läufer verliert, bekommt einen Bauern auf die zweite Reihe zurück', pt: 'Perca um cavalo ou um bispo e um peão volta à sua segunda fileira' },
  on: {
    take(game, side, cell, piece) {
      // 2 is a knight, 3 a bishop and 1 a pawn, white's above nought and black's below. Cells count from the corner at the top left, eight in a row.
      if (Math.abs(piece) !== 2 && Math.abs(piece) !== 3) return;
      const row = piece > 0 ? 6 : 1, pawn = piece > 0 ? 1 : -1;
      for (const file of [3, 4, 2, 5, 1, 6, 0, 7]) if (!game.at(row * 8 + file) && game.put(row * 8 + file, pawn)) {
        game.say({ zh: '撤销！补回一个兵', en: 'Undone! A pawn is back', fr: 'Annulé ! Un pion revient', de: 'Rückgängig! Ein Bauer ist zurück', pt: 'Desfeito! Um peão voltou' });
        return;
      }
    },
  },
});
