declare module 'virtual:fighters' {
  /** Data URLs by hero, in the order of POSES in data.ts. */
  const pictures: Record<import('./data').HeroId, string[]>;
  export default pictures;
}
