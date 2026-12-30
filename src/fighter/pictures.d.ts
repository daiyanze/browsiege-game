declare module 'virtual:ring' {
  /** Everybody who only watches: standing and shouting. */
  export const CROWD: [string, string][];
  /** The heroes for buttons and tabs. */
  export const FACES: Record<import('./data').HeroId, string>;
}
