/** A picture once it can be drawn. Not with `decode`: that waits for a frame each time, and on some Androids it refuses good pictures. */
export const image = (src: string): Promise<HTMLImageElement> => new Promise((done, fail) => {
  const i = new Image();
  i.onload = () => done(i);
  i.onerror = () => fail(new Error(`no picture: ${src.slice(0, 60)}`));
  i.src = src;
});
