declare module 'virtual:players' {
  /** Nine frames for each animal: down-0, down-1, down-2, right-0 and so on, up-0 and so on. */
  const pictures: Record<import('./data').HeroId, string[]>;
  export default pictures;
}
