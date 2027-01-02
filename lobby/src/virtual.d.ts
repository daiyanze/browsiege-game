/** Made by lobby/build.mjs: every game, everybody there is a picture of, and who can be the hero of which game. */
type Five = Record<'zh' | 'en' | 'fr' | 'de' | 'pt', string>;
declare module 'virtual:cast' {
  export const GAMES: { id: string; kind: string; boosts?: string[]; shared?: boolean; /** How many can play it together. */ most: number; paint: string; ink: string; name: Five; line: Five }[];
  /** The address of the pairing service, or ''. */
  export const MODS: { id: string; name: Five; about: Five }[];
  export const CAST: Record<string, { row: number; name: Five }>;
  export const WHO: Record<string, string[]>;
}
/** Made by lobby/build.mjs for server.ts: how every game is played together, by its id. */
declare module 'virtual:online' {
  export const GAMES: Record<string, import('../../shared/online').Together<any, any>>;
}
