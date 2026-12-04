// Fragment physics: severed limbs and sliced halves tumble, bounce and fade.
import * as THREE from 'three';
import { sliceGeometry, recenter } from './slicer.js';

const GRAV = 16;
const MAX_DEBRIS = 110;
const _q = new THREE.Quaternion();
const _axis = new THREE.Vector3();
const _plane = new THREE.Plane();
const _m = new THREE.Matrix4();

export class Debris {
  constructor(scene, fx) {
    this.scene = scene;
    this.fx = fx;
    this.list = [];
  }

  /** Bake a mesh into world space and spawn it as a free piece. */
  fromMesh(mesh, vel, spin = 6) {
    mesh.updateWorldMatrix(true, false);
    const g = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    return this.spawn(g, mesh.material, mesh.userData.juice, vel, spin);
  }

  spawn(worldGeom, material, juice, vel, spin = 6) {
    const c = recenter(worldGeom);
    const m = new THREE.Mesh(worldGeom, material);
    m.position.copy(c);
    m.castShadow = true;
    m.userData.juice = juice;
    this.scene.add(m);
    const r = worldGeom.boundingSphere.radius;
    const d = {
      mesh: m, vel: vel.clone(), r,
      ang: new THREE.Vector3((Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin, (Math.random() - 0.5) * spin),
      age: 0, life: 3.5 + Math.random(), drip: 0.05, grounded: false,
    };
    this.list.push(d);
    while (this.list.length > MAX_DEBRIS) this.remove(this.list[0]);
    return d;
  }

  remove(d) {
    const i = this.list.indexOf(d);
    if (i >= 0) this.list.splice(i, 1);
    this.scene.remove(d.mesh);
    d.mesh.geometry.dispose();
  }

  /**
   * Slice a world-space mesh (already baked) by a world plane.
   * Returns the new debris pieces (0..2).
   */
  sliceMeshWorld(mesh, plane, baseVel, sep = 3) {
    mesh.updateWorldMatrix(true, false);
    const g = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    const { front, back } = sliceGeometry(g, plane);
    g.dispose();
    const out = [];
    for (const [geom, s] of [[front, 1], [back, -1]]) {
      if (!geom) continue;
      const v = baseVel.clone().addScaledVector(plane.normal, s * sep);
      v.y += 1.5 + Math.random() * 1.5;
      out.push(this.spawn(geom, mesh.material, mesh.userData.juice, v, 7));
    }
    return out;
  }

  /** Re-slice an existing debris piece (mid-air chains). */
  resliceDebris(d, plane) {
    _plane.copy(plane);
    const pieces = this.sliceMeshWorld(d.mesh, _plane, d.vel, 2.5);
    if (pieces.length === 2) { this.remove(d); return pieces; }
    pieces.forEach((p) => this.remove(p));
    return [];
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const d = this.list[i];
      d.age += dt;
      d.vel.y -= GRAV * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      const w = d.ang.length();
      if (w > 1e-4) {
        _axis.copy(d.ang).divideScalar(w);
        _q.setFromAxisAngle(_axis, w * dt);
        d.mesh.quaternion.premultiply(_q);
      }
      const pos = d.mesh.position;
      // pieces over a chasm fall in and are gone
      if (this.isPit?.(pos.x, pos.z) && pos.y < d.r) {
        if (pos.y < -5) { this.remove(d); continue; }
      }
      const floor = d.r * 0.55;
      if (d.mesh.position.y < floor && !(this.isPit?.(pos.x, pos.z))) {
        d.mesh.position.y = floor;
        if (d.vel.y < -3 && this.fx) this.fx.splat(d.mesh.position, d.mesh.userData.juice, 0.35 + d.r * 0.4);
        if (d.vel.y < 0) d.vel.y *= -0.3;
        d.vel.x *= 0.7; d.vel.z *= 0.7;
        d.ang.multiplyScalar(0.75);
        d.grounded = true;
      }
      if (!d.grounded && this.fx && d.mesh.userData.juice) {
        d.drip -= dt;
        if (d.drip <= 0 && d.age < 1.2) { d.drip = 0.07; this.fx.drop(d.mesh.position, d.mesh.userData.juice); }
      }
      // sink into the floor when old
      if (d.age > d.life - 0.8) d.mesh.position.y -= dt * 0.6;
      if (d.age > d.life) this.remove(d);
    }
  }

  clear() { while (this.list.length) this.remove(this.list[0]); }
}

export { _m };
