/** Put together by build.mjs. */
declare module 'virtual:parts' {
  /** The bundled game, as a script. */
  export const GAME: string;
  export const LEVELS: Record<'touch' | 'keys', Record<import('../i18n/lang').Lang, string>>;
  /** Pictures and font of the levels as data URLs, by the name the levels use. */
  export const FILES: Record<string, string>;
}

/** What the AI workshop needs. Put together by build.mjs. */
declare module 'virtual:guide' {
  /** The texts of games/city/src/mod/api.ts and check.ts. */
  export const API: string;
  export const CHECK: string;
  /** Sample mods, as text. */
  export const EXAMPLES: string[];
  /** The bundled trial.ts, as a script. */
  export const TRIAL: string;
  /** sample-mod.js, as text. */
  export const SAMPLE: string;
}
