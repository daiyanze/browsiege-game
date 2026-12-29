declare module 'virtual:fighters' {
  /** Data URLs by hero, in the order of POSES in data.ts. */
  const pictures: Record<import('./data').HeroId, string[]>;
  export default pictures;
  /** Their blows, in the order of PICS in looks.ts; for the badger the same again, facing left. */
  export const BLOWS: typeof pictures;
}
