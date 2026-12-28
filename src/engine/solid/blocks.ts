import * as THREE from 'three';
import type { Stage } from './stage';

/**
 * A crowd of plain boxes that move, drawn at once: bits, tracers, smoke, poles. For every picture
 * call `begin`, then `put` for each, then `end`.
 */
export class Blocks {
  private mesh: THREE.InstancedMesh;
  private n = 0;
  private m = new THREE.Matrix4();
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private s = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private known = new Map<string, THREE.Color>();
  private up = new THREE.Vector3(0, 0, 1);

  /** `lit` ones take light and shade, the others glow. `opacity` is for all of them. */
  constructor(private stage: Stage, private most: number, lit = true, opacity = 1) {
    const o = { transparent: opacity < 1, opacity, depthWrite: opacity === 1 };
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), lit ? new THREE.MeshLambertMaterial(o) : new THREE.MeshBasicMaterial(o), most);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color());
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    stage.scene.add(this.mesh);
  }
  begin(): void { this.n = 0; }
  /** A box by its middle and size, turned around the upright axis. More than there is room for are left out. */
  put(x: number, y: number, z: number, w: number, h: number, d: number, color: string, turn = 0): void {
    if (this.n >= this.most) return;
    this.m.compose(this.a.set(x, y, z), this.q.setFromEuler(this.e.set(0, turn, 0)), this.s.set(w, h, d));
    this.keep(color);
  }
  /** A beam from one place to another. */
  beam(x: number, y: number, z: number, x2: number, y2: number, z2: number, thick: number, color: string): void {
    if (this.n >= this.most) return;
    this.b.set(x2 - x, y2 - y, z2 - z);
    const d = this.b.length() || 1e-6;
    this.q.setFromUnitVectors(this.up, this.b.divideScalar(d));
    this.m.compose(this.a.set((x + x2) / 2, (y + y2) / 2, (z + z2) / 2), this.q, this.s.set(thick, thick, d));
    this.keep(color);
  }
  private keep(color: string): void {
    this.mesh.setMatrixAt(this.n, this.m);
    let c = this.known.get(color);
    if (!c) this.known.set(color, (c = new THREE.Color(color)));
    this.mesh.setColorAt(this.n++, c);
  }
  end(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
  set opacity(v: number) { const m = this.mesh.material as THREE.Material; m.opacity = v; m.transparent = v < 1; m.depthWrite = v === 1; }
  dispose(): void { this.stage.scene.remove(this.mesh); this.mesh.dispose(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
