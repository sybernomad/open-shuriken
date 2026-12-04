// Projectile system (3D): blade meshes, launch/aim maths, flight, sub-stepped
// sweep collisions against enemies, debris, crates and the floor.
//
// Each blade carries a CUT PLANE (normal `n`). It contains the flight
// direction and the player's swipe direction, so a sideways swipe makes a
// horizontal cut and an upward flick makes a vertical one.
import * as THREE from 'three';
import { HAND_POS } from './world.js';

export const GRAVITY = 14;
const MAX_STEP = 0.18;
const UP = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

// ---------- meshes ----------
const metal = (color) => new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.25, flatShading: true });
/** Every blade glows electric blue: a bright emissive body plus a soft additive halo. */
export const GLOW = '#3da5ff';
const glowMetal = () => new THREE.MeshStandardMaterial({
  color: '#bfe6ff', emissive: GLOW, emissiveIntensity: 1.6, metalness: 0.3, roughness: 0.3, flatShading: true,
});
let haloTex = null;
function haloTexture() {
  if (haloTex) return haloTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(160,215,255,0.95)');
  grad.addColorStop(0.25, 'rgba(61,165,255,0.6)');
  grad.addColorStop(0.6, 'rgba(30,110,255,0.18)');
  grad.addColorStop(1, 'rgba(20,80,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  haloTex = new THREE.CanvasTexture(c);
  return haloTex;
}
const haloMat = () => new THREE.SpriteMaterial({
  map: haloTexture(), color: '#ffffff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});
const geoCache = new Map();

function starShape(points, rOut, rIn) {
  const s = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? rOut : rIn;
    const a = (i / (points * 2)) * Math.PI * 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
  }
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, rIn * 0.35, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return s;
}

function bladeGeometry(w) {
  if (geoCache.has(w.id)) return geoCache.get(w.id);
  let g;
  const ex = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: depth * 0.6, bevelSegments: 1 }).translate(0, 0, -depth / 2);
  if (w.id === 'kunai') {
    const blade = new THREE.ConeGeometry(0.09, 0.42, 4).rotateX(Math.PI / 2).translate(0, 0, 0.3);
    const grip = new THREE.CylinderGeometry(0.03, 0.03, 0.32, 6).rotateX(Math.PI / 2).translate(0, 0, -0.05);
    const ring = new THREE.TorusGeometry(0.06, 0.015, 4, 8).translate(0, 0, -0.26);
    g = [blade, grip, ring];
  } else if (w.id === 'boomerang') {
    const s = new THREE.Shape();
    s.absarc(0, 0, w.size, -Math.PI * 0.8, Math.PI * 0.8, false);
    s.absarc(w.size * 0.45, 0, w.size * 0.72, Math.PI * 0.72, -Math.PI * 0.72, true);
    g = [ex(s, 0.03)];
  } else if (w.id === 'oni') {
    g = [ex(starShape(8, w.size, w.size * 0.68), 0.09)];
  } else {
    g = [ex(starShape(4, w.size, w.size * 0.3), 0.025)];
  }
  geoCache.set(w.id, g);
  return g;
}

export function makeBladeMesh(w) {
  const grp = new THREE.Group();
  const geoms = bladeGeometry(w);
  geoms.forEach((geom, i) => {
    const m = new THREE.Mesh(geom, w.id === 'kunai' && i > 0 ? metal('#2b3445') : glowMetal());
    m.castShadow = true;
    grp.add(m);
  });
  const halo = new THREE.Sprite(haloMat());
  const r = w.id === 'kunai' ? 0.5 : w.size * 3.4;
  halo.scale.set(r, r, 1);
  if (w.id === 'kunai') halo.position.z = 0.25;
  grp.add(halo);
  grp.userData.halo = halo;
  return grp;
}

// ---------- blade ----------
let bladeId = 1;

export class Blade {
  constructor(w, pos, vel, n, throwId, target) {
    this.id = bladeId++;
    this.weapon = w;
    this.pos = pos.clone();
    this.vel = vel.clone();
    this.n = n.clone();
    this.throwId = throwId;
    this.state = 'fly'; // fly | spent | returning | rolling | stuck | fall | dead
    this.pierce = w.pierce;
    this.hits = new Set();
    this.age = 0;
    this.spin = 0;
    this.turnAt = target ? target.distanceTo(pos) / vel.length() : 1;
    this.gravity = w.arc;
    this.mesh = makeBladeMesh(w);
    this.mesh.userData.blade = this;
    this.trail = [];
    this.stuckTo = null;
    this.ttl = Infinity;
  }

  get cutting() { return this.state === 'fly' || this.state === 'returning' || this.state === 'rolling'; }

  /** Cut-plane normal re-orthogonalised against the current flight direction. */
  cutNormal() {
    const d = this.vel.clone().normalize();
    const n = this.n.clone().addScaledVector(d, -this.n.dot(d));
    if (n.lengthSq() < 1e-6) n.crossVectors(d, UP);
    return n.normalize();
  }

  orient() {
    const d = this.vel.lengthSq() > 1e-6 ? this.vel.clone().normalize() : new THREE.Vector3(0, 0, -1);
    if (this.weapon.id === 'kunai') {
      this.mesh.quaternion.setFromUnitVectors(Z, d);
      return;
    }
    const n = this.cutNormal();
    const x = d.clone().addScaledVector(n, -d.dot(n)).normalize();
    const y = new THREE.Vector3().crossVectors(n, x);
    const m = new THREE.Matrix4().makeBasis(x, y, n);
    this.mesh.quaternion.setFromRotationMatrix(m);
    this.mesh.rotateZ(this.spin);
  }
}

/**
 * Launch velocity from the hand to `target`.
 * Arcing weapons lob so they pass through the target; straight ones fly direct.
 */
export function launchVelocity(w, target, yaw = 0) {
  const from = HAND_POS;
  const to = target.clone();
  if (yaw) {
    const rel = to.clone().sub(from);
    rel.applyAxisAngle(UP, yaw);
    to.copy(from).add(rel);
  }
  if (!w.arc) return to.sub(from).normalize().multiplyScalar(w.speed);
  const dx = to.x - from.x, dz = to.z - from.z;
  const horiz = Math.hypot(dx, dz);
  const t = Math.max(0.12, horiz / w.speed);
  const vy = (to.y - from.y + 0.5 * GRAVITY * t * t) / t;
  return new THREE.Vector3((dx / horiz) * w.speed, vy, (dz / horiz) * w.speed);
}

const ray = new THREE.Raycaster();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _dir = new THREE.Vector3();

/**
 * Raycast a swept segment as a small "tube": centre ray plus rays offset
 * along the blade's in-plane lateral axis and across the cut plane.
 */
const _n = new THREE.Vector3();
function sweep(a, b, lateral, width, objects, normal = null, thick = 0, back = 0) {
  _dir.subVectors(b, a);
  let len = _dir.length();
  if (len < 1e-6 || !objects.length) return null;
  _dir.divideScalar(len);
  // Start a little behind the blade: wobbling monsters can swing a thin part (a shield)
  // onto the blade between steps, and a ray that starts inside a mesh would miss it.
  if (back) { _back.copy(a).addScaledVector(_dir, -back); a = _back; len += back; }
  const offsets = [[0, 0], [width, 0], [-width, 0]];
  if (normal && thick) offsets.push([0, thick], [0, -thick]);
  let best = null;
  for (const [l, n] of offsets) {
    _a.copy(a).addScaledVector(lateral, l);
    if (n) _a.addScaledVector(normal, n);
    ray.set(_a, _dir);
    ray.far = len;
    const hits = ray.intersectObjects(objects, false);
    // the centre ray decides what was hit whenever it connects; edge rays only
    // count when the centre would have missed (they make throws forgiving)
    if (hits.length && l === 0 && n === 0) {
      best = hits[0];
      best.center = hits[0].point.clone();
      return best;
    }
    if (hits.length && (!best || hits[0].distance < best.distance)) {
      best = hits[0];
      // where the blade's CENTRE was at that moment (the offset ray only grazed)
      best.center = hits[0].point.clone().addScaledVector(lateral, -l);
      if (n) best.center.addScaledVector(normal, -n);
    }
  }
  // Edge graze on a monster: if the blade's centre line is about to hit that same
  // monster anyway, wait for it — so aiming at a leg hits the leg, not the belly above.
  const enemy = best?.object.userData.enemy;
  if (enemy) {
    ray.set(a, _dir);
    ray.far = len + LOOKAHEAD;
    const ahead = ray.intersectObjects(objects, false)[0];
    if (ahead && ahead.object.userData.enemy === enemy) return null;
  }
  return best;
}
const LOOKAHEAD = 1.0;
const _back = new THREE.Vector3();

/**
 * Advance a blade.
 * world: { enemyMeshes(), debrisMeshes(), obstacleMeshes, onEnemy, onDebris, onObstacle, onGround, catchAt }
 */
export function stepBlade(b, dt, world) {
  b.age += dt;
  if (b.state === 'stuck') {
    if (b.age > b.ttl) b.state = 'dead';
    return;
  }
  if (b.state === 'fall') {
    b.vel.y -= GRAVITY * dt;
    b.pos.addScaledVector(b.vel, dt);
    b.spin += dt * 10;
    if (b.pos.y < (world.isPit?.(b.pos.x, b.pos.z) ? -5 : 0)) b.state = 'dead';
    b.mesh.position.copy(b.pos);
    return;
  }

  const w = b.weapon;
  const steps = Math.max(1, Math.ceil((b.vel.length() * dt) / MAX_STEP));
  const h = dt / steps;

  for (let i = 0; i < steps; i++) {
    if (b.state === 'stuck' || b.state === 'dead') break;
    // forces
    if (b.state === 'returning') {
      const to = world.catchAt.clone().sub(b.pos);
      if (to.length() < 0.8 || b.age > b.turnAt + 3) { b.state = 'dead'; break; }
      const desired = to.normalize().multiplyScalar(w.speed * 1.15);
      b.vel.lerp(desired, Math.min(1, h * 5));
    } else if (b.state === 'rolling') {
      b.vel.y = 0;
      b.pos.y = w.size;
    } else if (b.gravity || b.state === 'spent') {
      b.vel.y -= GRAVITY * h;
    }
    if (w.returns && b.state === 'fly' && b.age >= b.turnAt) {
      b.state = 'returning';
      b.hits.clear();
    }
    // straight blades level out after the aim point so they skewer a whole line
    if (!w.arc && !w.returns && b.state === 'fly' && b.age >= b.turnAt && b.vel.y !== 0) {
      const sp = b.vel.length();
      b.vel.y = 0;
      b.vel.setLength(sp);
    }

    _b.copy(b.pos).addScaledVector(b.vel, h);
    const lateral = new THREE.Vector3().crossVectors(b.cutNormal(), b.vel).normalize();

    // obstacles
    const oh = sweep(b.pos, _b, lateral, 0, world.obstacleMeshes);
    if (oh) {
      const res = world.onObstacle(b, oh);
      if (res === 'bounce') {
        const n = oh.face.normal.clone().transformDirection(oh.object.matrixWorld);
        b.vel.reflect(n).multiplyScalar(0.8);
        b.pos.copy(oh.point).addScaledVector(n, 0.05);
        continue;
      }
      if (res === 'stick') {
        b.pos.copy(oh.point);
        b.stuckObstacle = oh.object.userData.obstacle;
        b.state = 'stuck'; b.ttl = b.age + 2.5;
        break;
      }
      if (res === 'drop') {
        const n = oh.face.normal.clone().transformDirection(oh.object.matrixWorld);
        b.vel.reflect(n).multiplyScalar(0.2);
        b.pos.copy(oh.point).addScaledVector(n, 0.05);
        b.state = 'fall';
        break;
      }
    }

    // enemies
    if (b.cutting) {
      const eh = sweep(b.pos, _b, lateral, w.size * 0.8, world.enemyMeshes(b), b.cutNormal(), 0.28, 0.2);
      if (eh) {
        const enemy = eh.object.userData.enemy;
        b.hits.add(enemy.id);
        const res = world.onEnemy(b, enemy, eh.center.clone(), eh.object);
        if (res === 'bounce' || res === 'drop') {
          // glanced off a shield
          const n = eh.face ? eh.face.normal.clone().transformDirection(eh.object.matrixWorld) : b.vel.clone().normalize().negate();
          if (n.dot(b.vel) > 0) n.negate();
          b.vel.reflect(n).multiplyScalar(res === 'bounce' ? 0.6 : 0.2);
          b.pos.copy(b.stickAt || eh.point).addScaledVector(n, 0.08);
          b.stickAt = null;
          if (res === 'drop') { b.state = 'fall'; break; }
          continue; // ricochet and keep flying
        }
        if (res === 'stick') {
          // embed in the exact part that was hit (or the limb it just severed)
          const at = b.stickAt || eh.point;
          b.stickAt = null;
          b.pos.copy(at);
          b.mesh.position.copy(at);
          b.orient();
          b.state = 'stuck';
          b.stuckTo = b.attachDebris ? null : enemy;
          b.ttl = Infinity;
          (b.attachTo || eh.object).attach(b.mesh);
          break;
        }
      }
    }

    // a rolling wheel mows down anything whose feet it passes over
    if (b.state === 'rolling' && world.enemies) {
      for (const e of world.enemies) {
        if (!e.alive || b.hits.has(e.id)) continue;
        const ep = e.group.position;
        const sx = _b.x - b.pos.x, sz = _b.z - b.pos.z;
        const L2 = sx * sx + sz * sz || 1;
        const t = Math.max(0, Math.min(1, ((ep.x - b.pos.x) * sx + (ep.z - b.pos.z) * sz) / L2));
        const dx = b.pos.x + sx * t - ep.x, dz = b.pos.z + sz * t - ep.z;
        if (Math.hypot(dx, dz) < w.size + 0.45 * e.type.scale) {
          b.hits.add(e.id);
          world.onEnemy(b, e, new THREE.Vector3(ep.x, 0.75 * e.type.scale, ep.z), e.torso);
          if (!b.cutting) break;
        }
      }
    }

    // mid-air chunks
    if (b.cutting) {
      const dh = sweep(b.pos, _b, lateral, w.size * 0.6, world.debrisMeshes(b));
      if (dh) world.onDebris(b, dh.object, dh.point.clone());
    }

    b.pos.copy(_b);

    const overPit = world.isPit?.(b.pos.x, b.pos.z);
    if (overPit && b.state === 'rolling') { b.state = 'fall'; break; }
    if (overPit && b.pos.y < -5) { b.state = 'dead'; break; }
    if (!overPit && b.pos.y <= 0.04 && b.state !== 'rolling' && b.state !== 'returning') {
      if (w.rolls && b.state === 'fly') {
        b.state = 'rolling';
        const speed = Math.hypot(b.vel.x, b.vel.z);
        b.vel.set(b.vel.x, 0, b.vel.z).normalize().multiplyScalar(Math.max(speed, w.speed * 0.9));
        b.n.crossVectors(b.vel, UP).normalize();
        b.pos.y = w.size;
        world.onGround(b, true);
      } else {
        b.pos.y = 0.04;
        b.state = 'stuck'; b.ttl = b.age + 1.3;
        world.onGround(b, false);
        break;
      }
    }
  }

  if (b.state !== 'stuck' || !b.stuckTo) {
    b.spin += dt * (w.id === 'oni' ? 14 : 28);
    if (b.state === 'rolling') b.spin -= dt * 14 * 2;
    b.mesh.position.copy(b.pos);
    if (b.state !== 'stuck') b.orient();
  }

  if (b.cutting || b.state === 'spent') {
    b.trail.push(b.pos.clone());
    if (b.trail.length > 10) b.trail.shift();
  }

  if (Math.abs(b.pos.x) > 25 || b.pos.z < -48 || b.pos.z > 16 || b.pos.y > 40) b.state = 'dead';
}
