declare module 'virtual:players' {
  /** Everybody from the cast, from the side and from the front. */
  const pictures: Record<string, [side: string, front: string]>;
  export default pictures;
}
declare module 'virtual:clips' {
  /** Recordings of a real table, see games/pool/assets/README.md. */
  const clips: Record<'ball' | 'break' | 'tick' | 'cue' | 'rail' | 'rail2' | 'pot', string>;
  export default clips;
}
