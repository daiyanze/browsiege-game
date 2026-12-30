declare module 'virtual:runners' {
  /** For each hero its poses in the order of `POSES`, and one picture of each animal to be freed. */
  const pictures: { heroes: Record<string, string[]>; captives: Record<string, string> };
  export default pictures;
}
