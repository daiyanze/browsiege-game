declare module 'virtual:players' {
  /** Everybody from the cast, from the side and from the front. */
  const pictures: Record<string, [side: string, front: string]>;
  export default pictures;
}
