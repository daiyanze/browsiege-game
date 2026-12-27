/** Put together by build.mjs. */
declare module 'virtual:parts' {
  /** The bundled game, as a script. */
  export const GAME: string;
  export const LEVELS: Record<'touch' | 'keys', Record<import('../i18n/lang').Lang, string>>;
  /** Pictures and font of the levels as data URLs, by the name the levels use. */
  export const FILES: Record<string, string>;
}
