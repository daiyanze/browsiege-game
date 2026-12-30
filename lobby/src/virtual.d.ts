/** Made by lobby/build.mjs: every game, everybody there is a picture of, and who can be the hero of which game. */
type Five = Record<'zh' | 'en' | 'fr' | 'de' | 'pt', string>;
declare module 'virtual:cast' {
  export const GAMES: { id: string; kind: string; paint: string; ink: string; name: Five; line: Five }[];
  export const CAST: Record<string, { front: string; side: string; name: Five }>;
  export const WHO: Record<string, string[]>;
}
