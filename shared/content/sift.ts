/** Takes out of a list whatever is over, in place. `filter` makes another list each time, which for what is looked at in every picture is rubbish. */
export function sift<T>(list: T[], stays: (one: T) => boolean): void {
  let n = 0;
  for (let i = 0; i < list.length; i++) { const one = list[i]; if (stays(one)) list[n++] = one; }
  list.length = n;
}
