// Turns vector drawings into pixel frames, for the heroes and for the basketball players.
export const W = 58;
export const H = 68;
/** What one frame shows: a hundred square units of the drawing for every pixel. */
export const svgOf = (s) => `<svg xmlns="http://www.w3.org/2000/svg" width="580" height="680" viewBox="-40 -80 580 680">${s}</svg>`;
export const colorsOf = (svg) => [...new Set(svg.match(/#[0-9a-f]{6}\b/g))];
/** `jobs` are { svg, colors, marks }. Gives a data URL for each. */
export const pixelate = (page, jobs, w = W, h = H) => page.evaluate(async ([jobs, W, H]) => {
  const out = [];
  for (const { svg, colors, marks } of jobs) {
    const img = new Image();
    img.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
    await img.decode();
    const big = new OffscreenCanvas(W * 10, H * 10).getContext('2d');
    big.drawImage(img, 0, 0);
    const d = big.getImageData(0, 0, W * 10, H * 10).data;
    const pal = colors.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
    // Every pixel takes the colour that covers most of it, so there are no mixed colours.
    const grid = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const votes = new Array(pal.length).fill(0);
        let solid = 0;
        for (let v = 0; v < 10; v++) {
          for (let u = 0; u < 10; u++) {
            const i = ((y * 10 + v) * W * 10 + x * 10 + u) * 4;
            if (d[i + 3] < 128) continue;
            solid++;
            let best = 0;
            let bd = 1e9;
            pal.forEach((p, k) => {
              const e = (p[0] - d[i]) ** 2 + (p[1] - d[i + 1]) ** 2 + (p[2] - d[i + 2]) ** 2;
              if (e < bd) [bd, best] = [e, k];
            });
            votes[best]++;
          }
        }
        grid.push(solid >= 45 ? colors[votes.indexOf(Math.max(...votes))] : null);
      }
    }
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const c = cv.getContext('2d');
    const at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && grid[y * W + x];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        c.fillStyle = at(x, y) || (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) ? '#0b0f1a' : 'transparent');
        c.fillRect(x, y, 1, 1);
      }
    }
    c.fillStyle = '#fffaf2';
    for (const [rows, x, y] of marks) rows.forEach((row, v) => [...row].forEach((dot, u) => dot === '#' && c.fillRect(x + u, y + v, 1, 1)));
    out.push(cv.toDataURL());
  }
  return out;
}, [jobs, w, h]);
