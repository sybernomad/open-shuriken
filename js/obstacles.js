// Obstacles: crates, barrels, long walls and pillars in wood / steel / stone.
//   wood  : blades stick (the Oni Wheel smashes it)
//   steel : blades ricochet
//   stone : blades clink off and drop
// Every obstacle also knows how to push walking monsters around itself.
// Obstacles take damage from blades and break apart: wood 4 hits, stone 8, steel 12
// (heavy blades count triple). spec.unbreakable keeps one standing.
import * as THREE from 'three';
import { ARENA_HALF_W } from './world.js';

const MATS = {
  wood: () => new THREE.MeshStandardMaterial({ color: '#8b5a2b', roughness: 0.9, flatShading: true }),
  woodDark: () => new THREE.MeshStandardMaterial({ color: '#5e3a1a', roughness: 0.9, flatShading: true }),
  steel: () => new THREE.MeshStandardMaterial({ color: '#b8c4d2', metalness: 0.45, roughness: 0.35, flatShading: true }),
  steelDark: () => new THREE.MeshStandardMaterial({ color: '#6e7a8a', metalness: 0.45, roughness: 0.4, flatShading: true }),
  stone: () => new THREE.MeshStandardMaterial({ color: '#8d8a94', roughness: 1, flatShading: true }),
  stoneDark: () => new THREE.MeshStandardMaterial({ color: '#6b6873', roughness: 1, flatShading: true }),
};

const DEFAULT_KIND = { crate: 'wood', barrel: 'steel', wall: 'wood', pillar: 'stone' };
export const OBSTACLE_HP = { wood: 4, stone: 8, steel: 12 };
const CHIP_COLOR = { wood: '#a0703c', stone: '#8d8a94', steel: '#c0c8d4' };

function jitterBox(w, h, d, amount) {
  const g = new THREE.BoxGeometry(w, h, d, 3, 2, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = Math.sin(x * 9.1 + y * 5.3 + z * 7.7) * amount;
    p.setXYZ(i, x + n, y + n * 0.5, z + n);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * spec: { shape: 'crate'|'barrel'|'wall'|'pillar', kind?, x, z, s?, w?, h?, d?, rot? }
 */
export function makeObstacle(spec) {
  const shape = spec.shape || (spec.kind === 'steel' ? 'barrel' : 'crate');
  const kind = spec.kind || DEFAULT_KIND[shape];
  const rot = spec.rot ?? (shape === 'crate' ? 0.3 : 0);
  let mesh, circle = false, R = 0, hw = 0, hd = 0, h = 0;
  const main = MATS[kind](), trim = MATS[kind + 'Dark']();

  if (shape === 'barrel' || shape === 'pillar') {
    circle = true;
    R = shape === 'pillar' ? (spec.r ?? 0.55) : (spec.s ?? 1.1) / 2;
    h = spec.h ?? (shape === 'pillar' ? 3.4 : (spec.s ?? 1.1) * 1.3);
    mesh = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 1.05, h, shape === 'pillar' ? 7 : 10), main);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.06, R * 1.06, h * 0.08, 10), trim);
    band.position.y = h * 0.3; mesh.add(band);
    const band2 = band.clone(); band2.position.y = -h * 0.3; mesh.add(band2);
    if (shape === 'pillar') {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(R * 2.6, 0.3, R * 2.6), trim);
      cap.position.y = h / 2 + 0.15; mesh.add(cap);
    }
  } else if (shape === 'wall') {
    const w = spec.w ?? 4, d = spec.d ?? 0.45;
    h = spec.h ?? 1.7;
    hw = w / 2; hd = d / 2;
    mesh = new THREE.Mesh(kind === 'stone' ? jitterBox(w, h, d, 0.04) : new THREE.BoxGeometry(w, h, d), main);
    // trim: top beam + end posts so walls read clearly from above
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.18, d + 0.15), trim);
    beam.position.y = h / 2 + 0.09; mesh.add(beam);
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, h + 0.35, d + 0.2), trim);
      post.position.set(sx * (hw - 0.05), 0.08, 0); mesh.add(post);
    }
    if (kind === 'wood') {
      for (let x = -hw + 0.6; x < hw - 0.3; x += 0.8) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(0.05, h * 0.95, d + 0.04), trim);
        plank.position.x = x; mesh.add(plank);
      }
    }
  } else {
    const s = spec.s ?? 1.3;
    hw = hd = s / 2; h = s;
    mesh = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), main);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(s * 1.02, s * 0.12, s * 1.02), trim);
    mesh.add(edge);
  }
  mesh.position.set(spec.x, h / 2, spec.z);
  mesh.rotation.y = rot;
  mesh.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  const cos = Math.cos(rot), sin = Math.sin(rot);
  /** +1 / -1: the end of the long side to walk around, by detour length (ends past the arena edge are ruled out). */
  const pickEnd = (pos, rad, goal, longX) => {
    const cx = mesh.position.x, cz = mesh.position.z;
    const reach = (longX ? hw : hd) + rad + 0.5;
    let best = 1, bestCost = Infinity;
    for (const sg of [1, -1]) {
      const lx = longX ? sg * reach : 0, lz = longX ? 0 : sg * reach;
      const ex = cx + lx * cos + lz * sin, ez = cz - lx * sin + lz * cos;
      let cost = Math.hypot(ex - pos.x, ez - pos.z) + (goal ? Math.hypot(goal.x - ex, goal.z - ez) : 0);
      if (Math.abs(ex) > ARENA_HALF_W - rad) cost += 100; // no squeezing past the edge of the arena
      if (cost < bestCost) { bestCost = cost; best = sg; }
    }
    return best;
  };
  const hp = spec.unbreakable ? Infinity : spec.hp ?? OBSTACLE_HP[kind];
  const baseColors = [main.color.clone(), trim.color.clone()];
  const ob = {
    kind, shape, mesh, broken: false, height: h, hp, maxHp: hp, chip: CHIP_COLOR[kind], wobble: 0,
    /** Bounds for breaking into chunks: half extents (or radius) and height. */
    size: { hw: circle ? R : hw, hd: circle ? R : hd, h },

    /** Take `n` damage. Returns true when it breaks. Damaged obstacles darken and shudder. */
    damage(n) {
      if (ob.broken || ob.hp === Infinity) { ob.wobble = 0.15; return false; }
      ob.hp -= n;
      ob.wobble = 0.35;
      const k = Math.max(0, ob.hp / ob.maxHp);
      main.color.copy(baseColors[0]).multiplyScalar(0.45 + 0.55 * k);
      trim.color.copy(baseColors[1]).multiplyScalar(0.45 + 0.55 * k);
      return ob.hp <= 0;
    },

    update(dt) {
      if (ob.wobble <= 0) return;
      ob.wobble = Math.max(0, ob.wobble - dt);
      const a = ob.wobble * 0.12 * Math.sin(ob.wobble * 60);
      mesh.rotation.set(a, rot, a * 0.6);
    },

    /** Steering push for a monster at `pos` with radius `rad` heading `dir`. May nudge pos out. */
    steer(pos, rad, dir, memo, goal) {
      const cx = mesh.position.x, cz = mesh.position.z;
      if (circle) {
        const dx = pos.x - cx, dz = pos.z - cz;
        const d = Math.hypot(dx, dz) || 1e-4;
        const margin = R + rad + 0.7;
        if (d >= margin) return null;
        const nx = dx / d, nz = dz / d;
        if (d < R + rad) { pos.x = cx + nx * (R + rad); pos.z = cz + nz * (R + rad); }
        const k = (margin - d) / margin;
        let tx = -nz, tz = nx;
        if (tx * dir.x + tz * dir.z < 0) { tx = -tx; tz = -tz; }
        return new THREE.Vector3(nx * k * 2.5 + tx * k * 1.8, 0, nz * k * 2.5 + tz * k * 1.8);
      }
      // oriented box in local space
      // inverse of three.js Y rotation: local = R(-rot) * (p - c)
      const toLocal = (x, z) => ({ x: (x - cx) * cos - (z - cz) * sin, z: (x - cx) * sin + (z - cz) * cos });
      const toWorldDir = (x, z) => ({ x: x * cos + z * sin, z: -x * sin + z * cos });
      const l = toLocal(pos.x, pos.z);
      const px = Math.max(-hw, Math.min(hw, l.x)), pz = Math.max(-hd, Math.min(hd, l.z));
      let ddx = l.x - px, ddz = l.z - pz;
      let d = Math.hypot(ddx, ddz);
      // look ahead: is the wall in our way?
      const probe = toLocal(pos.x + dir.x * 1.8, pos.z + dir.z * 1.8);
      const blocking = Math.abs(probe.x) < hw + rad && Math.abs(probe.z) < hd + rad;
      const margin = rad + 0.6;
      if (d >= margin && !blocking) return null;
      const out = new THREE.Vector3();
      // inside (or touching): push out along the shallowest axis
      if (d < 1e-4) {
        const penX = hw - Math.abs(l.x), penZ = hd - Math.abs(l.z);
        if (penX < penZ) { ddx = Math.sign(l.x) || 1; ddz = 0; } else { ddx = 0; ddz = Math.sign(l.z) || 1; }
        d = 0;
      }
      const nl = Math.hypot(ddx, ddz) || 1;
      const n = toWorldDir(ddx / nl, ddz / nl);
      if (d < rad) {
        pos.x += n.x * (rad - d);
        pos.z += n.z * (rad - d);
      }
      const k = Math.max(0, (margin - d) / margin);
      out.x += n.x * k * 2.5; out.z += n.z * k * 2.5;
      // slide around whichever end of the long side gives the shorter trip to the goal
      const longX = hw >= hd;
      let sign = spec.slide; // forces the way around (+1 / -1 along the long side), e.g. for maze walls
      if (sign == null) {
        sign = memo?.get(ob);
        if (sign == null) {
          sign = pickEnd(pos, rad, goal, longX);
          memo?.set(ob, sign); // remember, so a monster never dithers at the middle of a wall
        }
      }
      const t = longX ? toWorldDir(sign, 0) : toWorldDir(0, sign);
      const slide = blocking ? 2.4 : k * 1.5;
      out.x += t.x * slide; out.z += t.z * slide;
      return out;
    },
  };
  mesh.userData.obstacle = ob;
  return ob;
}
