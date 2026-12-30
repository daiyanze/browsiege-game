declare module 'virtual:ring' {
  /** Data URLs by hero, in the order of PICS in kits.ts; for the badger the same again, facing left. */
  const pictures: Record<import('./data').HeroId, string[]>;
  export default pictures;
  /** Everybody who only watches: standing and shouting. */
  export const CROWD: [string, string][];
  /** The heroes for buttons and tabs. */
  export const FACES: Record<import('./data').HeroId, string>;
}
