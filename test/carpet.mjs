/** Whether the carpet of the hall lies under a card game, and its table and all its pages let it through. For while a game is on. */
export const carpetSeen = (page) => page.evaluate(() => {
  const look = (e) => getComputedStyle(e), sheer = (color) => +(/rgba\(.*,\s*([\d.]+)\)/.exec(color)?.[1] ?? 1) < 1;
  const under = document.getElementById('under');
  return look(document.documentElement).backgroundImage.includes('url(') && sheer(look(document.body).backgroundColor) && sheer(look(document.getElementById('game')).backgroundColor)
    && [...document.querySelectorAll('.page')].every((p) => /gradient\(rgba.*url\(/.test(look(p).backgroundImage))
    // Where the table and the animals are drawn, the corner of the room is not painted over.
    && (!under || under.getContext('2d').getImageData(1, 1, 1, 1).data[3] < 255);
});
