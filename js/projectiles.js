// Things monsters throw at the dojo: banana peels, toxic seeds and boss fireballs.
// Each flies in an arc toward the player. Swipe across one (or hit it with a blade)
// to destroy it; if it lands, you lose a heart.
import * as THREE from 'three';

const KINDS = {
  peel: { time: 2.2, arc: 4.5, r: 0.35, color: '#f6c90e', glow: null, points: 30 },
  seed: { time: 1.6, arc: 2.5, r: 0.22, color: '#39ff6a', glow: '#39ff6a', points: 20 },
  fireball: { time: 2.6, arc: 5, r: 0.5, color: '#ff7a1a', glow: '#ff3d00', points: 60 },
};

function makeMesh(kind) {
  const k = KINDS[kind];
  const group = new THREE.Group();
  if (kind === 'peel') {
    // a curled peel: three floppy petals
    const m = new THREE.MeshStandardMaterial({ color: k.color, roughness: 0.6, side: THREE.DoubleSide });
    for (let i = 0; i < 3; i++) {
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6, 0, Math.PI * 0.6, 0, Math.PI * 0.55), m);
      petal.rotation.y = (i / 3) * Math.PI * 2;
      petal.rotation.x = 0.6;
      group.add(petal);
    }
  } else {
    const m = new THREE.MeshStandardMaterial({ color: k.color, emissive: k.glow, emissiveIntensity: 1.4, roughness: 0.4 });
    group.add(new THREE.Mesh(new THREE.IcosahedronGeometry(k.r, kind === 'fireball' ? 1 : 0), m));
    const halo = new THREE.Mesh(
      new THREE.IcosahedronGeometry(k.r * 1.6, 1),
      new THREE.MeshBasicMaterial({ color: k.glow, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    group.add(halo);
  }
  group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return group;
}

export class Projectile {
  /** Fly from `from` to `to` (world points) in an arc. */
  constructor(kind, from, to) {
    const k = KINDS[kind];
    this.kind = kind;
    this.spec = k;
    this.from = from.clone();
    this.to = to.clone();
    this.t = 0;
    this.alive = true;
    this.mesh = makeMesh(kind);
    this.mesh.position.copy(from);
    this.r = k.r;
  }

  get pos() { return this.mesh.position; }
  get landed() { return this.t >= this.spec.time; }

  update(dt) {
    this.t += dt;
    const u = Math.min(1, this.t / this.spec.time);
    this.mesh.position.lerpVectors(this.from, this.to, u);
    this.mesh.position.y += Math.sin(u * Math.PI) * this.spec.arc;
    this.mesh.rotation.x += dt * 7;
    this.mesh.rotation.z += dt * 4;
    if (this.kind === 'fireball') this.mesh.scale.setScalar(1 + 0.15 * Math.sin(this.t * 30));
  }
}
