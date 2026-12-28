// Turns any web page into a map that can be walked on, broken and put back.
// Nothing in this folder may import from outside of it. See README.md.
export type { PageBlock, PageRules, Role } from './block';
export { footDist } from './block';
export { PageMap } from './map';
export type { WordHit } from './fx';
export { PageFx } from './fx';
export type { Rgb, WallArt, WallStyle } from './walls';
export { Walls } from './walls';
export type { Stick } from './input';
export { Input, STICK_R } from './input';
export { Rng, hashStr } from './rng';
export { angDiff, clamp, dist, rectDist } from './math';
export type { Lens, Spot } from './ground';
export { GroundView } from './ground';
export type { Ball, BallRules, Knock, Solid } from './ball';
export { foresee, newBall, rollFor, rollTime, speedOf, stepBall, toss } from './ball';
