// Chasms and bridges: a gap across the arena that monsters can only cross on
// bridges. Monsters never walk off on their own, but a hard enough hit can
// knock them over the edge (see Enemy.knock / Game.dropped).
//
// spec: { shape: 'chasm', z, d = 3, bridges: [{ x, w = 2.4 }] }
//   z       : centre of the gap along the arena
//   d       : how far across (in z) the gap is
//   bridges : where the crossings are and how wide
//
// Bridges break: each takes BRIDGE_HP hits (heavy blades count triple). Whatever is
// standing on one when it goes falls in. The last bridge over a chasm always holds,
// so monsters can still get across.
import * as THREE from 'three';

/** Half-width of the visible hole; past it the floor carries on under the scenery. */
export const PIT_HALF_W = 9.6;
export const PIT_DEPTH = 4.5;
export const BRIDGE_HP = 6;
const HITBOX_MAT = new THREE.MeshBasicMaterial({ visible: false });

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...extra });

/** Rock wall whose colour fades to near-black with depth. */
function pitWall(w, color, rot, pos) {
  const g = new THREE.PlaneGeometry(w, PIT_DEPTH, 1, 3);
  const top = new THREE.Color(color), bottom = new THREE.Color('#050307');
  const cols = [];
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = (p.getY(i) + PIT_DEPTH / 2) / PIT_DEPTH; // 1 at the rim, 0 at the bottom
    const c = bottom.clone().lerp(top, k * k);
    cols.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  // single-sided: the near wall faces away from the camera, so you can see down into the gap
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  m.rotation.set(...rot);
  m.position.set(...pos);
  return m;
}

/** How far below the floor the water / lava sits (a bottomless abyss is deeper). */
export const surfaceDepth = (theme) => theme.pit.depth ?? 0.45;

export function makeChasm(spec, theme) {
  const z = spec.z, d = spec.d ?? 3;
  const z0 = z - d / 2, z1 = z + d / 2; // monsters arrive at z0 and leave at z1
  const bridges = (spec.bridges || [{ x: 0 }]).map((b) => ({ x: b.x, w: b.w ?? 2.4, hp: BRIDGE_HP, broken: false, parts: [], planks: [] }));
  const live = () => bridges.filter((b) => !b.broken);
  const P = theme.pit;
  const group = new THREE.Group();

  // walls of the hole
  const W = PIT_HALF_W * 2;
  const y = -PIT_DEPTH / 2;
  group.add(pitWall(W, P.wall, [0, 0, 0], [0, y, z0]));            // far wall, faces the camera
  group.add(pitWall(W, P.wall, [0, Math.PI, 0], [0, y, z1]));
  group.add(pitWall(d, P.wall, [0, Math.PI / 2, 0], [-PIT_HALF_W, y, z]));
  group.add(pitWall(d, P.wall, [0, -Math.PI / 2, 0], [PIT_HALF_W, y, z]));

  // what's at the bottom: water, lava or a misty abyss
  const liquid = new THREE.Mesh(
    new THREE.PlaneGeometry(W, d),
    std(P.liquid, { roughness: 0.25, emissive: P.glow || '#000000', emissiveIntensity: P.glow ? 1.2 : 0 }),
  );
  liquid.rotation.x = -Math.PI / 2;
  liquid.position.set(0, -surfaceDepth(theme), z);
  group.add(liquid);

  // rim stones along both edges
  const rim = std(P.rim);
  for (const ez of [z0, z1]) {
    for (let x = -PIT_HALF_W + 0.6; x < PIT_HALF_W; x += 1.2) {
      if (bridges.some((b) => Math.abs(x - b.x) < b.w / 2 + 0.3)) continue;
      const s = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.34), rim);
      s.position.set(x, 0.05, ez + (ez === z0 ? -0.12 : 0.12));
      s.rotation.y = (Math.sin(x * 7.1 + ez) * 0.08);
      s.receiveShadow = true;
      group.add(s);
    }
  }

  // bridges: plank decks with posts at the ends only, so nothing stops a fall
  const plankMat = std(P.bridge), beamMat = std(P.beam || '#3b2a1a');
  const hitMeshes = [];
  for (const b of bridges) {
    const len = d + 0.9;
    const add = (m) => { m.castShadow = true; group.add(m); b.parts.push(m); return m; };
    for (const sx of [-1, 1]) {
      add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, len), beamMat)).position.set(b.x + sx * (b.w / 2 - 0.08), -0.12, z);
    }
    for (let pz = z0 - 0.4; pz <= z1 + 0.4; pz += 0.36) {
      const plank = add(new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.08, 0.3), plankMat.clone()));
      plank.position.set(b.x, -0.03, pz);
      plank.rotation.y = Math.sin(pz * 13.7 + b.x) * 0.03;
      plank.receiveShadow = true;
      b.planks.push(plank);
    }
    for (const sx of [-1, 1]) for (const pz of [z0 - 0.35, z1 + 0.35]) {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.75, 6), beamMat)).position.set(b.x + sx * (b.w / 2 + 0.05), 0.37, pz);
    }
    // invisible box over the deck that blades can hit
    const hit = new THREE.Mesh(new THREE.BoxGeometry(b.w, 0.3, d), HITBOX_MAT);
    hit.position.set(b.x, -0.1, z);
    group.add(hit);
    b.hit = hit;
    b.ob = { kind: 'bridge', chasm: null, bridge: b, mesh: hit, chip: P.bridge };
    hit.userData.obstacle = b.ob;
    hitMeshes.push(hit);
  }

  const ch = {
    shape: 'chasm', mesh: group, z0, z1, bridges,
    /** Bridge decks that blades can hit (not counting broken ones). */
    get hitMeshes() { return live().map((b) => b.hit); },

    /**
     * A blade hit bridge `b` for `n` damage. Returns 'broke', 'held' (last bridge standing) or 'hit'.
     * Damage shows as loose, tilted planks.
     */
    damage(b, n) {
      if (b.broken) return 'hit';
      const last = live().length === 1;
      b.hp = last ? Math.max(1, b.hp - n) : b.hp - n;
      for (let i = 0; i < n * 2; i++) {
        const pl = b.planks[Math.floor(Math.random() * b.planks.length)];
        pl.rotation.x = (Math.random() - 0.5) * 0.35;
        pl.rotation.z = (Math.random() - 0.5) * 0.2;
        pl.position.y = -0.03 - Math.random() * 0.06;
        pl.material.color.multiplyScalar(0.85);
      }
      if (b.hp > 0) return last && b.hp === 1 ? 'held' : 'hit';
      b.broken = true;
      return 'broke';
    },

    /** Is (x, z) over the open gap? */
    isPit(x, zz) {
      if (zz < z0 || zz > z1 || Math.abs(x) > PIT_HALF_W) return false;
      return !live().some((b) => Math.abs(x - b.x) <= b.w / 2);
    },

    /** Has a monster at `pos` (radius `rad`) lost its footing? Its centre must be past the edge. */
    falls(pos) {
      if (pos.z < z0 + 0.1 || pos.z > z1 - 0.1) return false;
      return !live().some((b) => Math.abs(pos.x - b.x) <= b.w / 2 + 0.05);
    },

    /** Which bridge a monster should use: the shortest trip to the goal (remembered once chosen). */
    pick(pos, goal, memo) {
      let b = memo?.get(ch);
      if (b && !b.broken) return b;
      let best = Infinity;
      for (const c of live()) {
        const ex = c.x, cost = Math.hypot(ex - pos.x, z0 - pos.z) + Math.hypot(goal.x - ex, goal.z - z1);
        if (cost < best) { best = cost; b = c; }
      }
      memo?.set(ch, b);
      return b;
    },

    /** Steering: line up with a bridge before reaching the edge, and stay centred while crossing. */
    steer(pos, rad, heading, memo, goal) {
      if (pos.z > z1 || pos.z < z0 - 9) return null;
      const b = ch.pick(pos, goal, memo);
      const half = Math.max(0.15, b.w / 2 - rad - 0.1);
      const off = pos.x - b.x;
      if (pos.z >= z0 - 0.2) {
        // on the bridge (or stepping onto it): walk straight across
        return new THREE.Vector3(-off * 1.2 - heading.x, 0, 0);
      }
      if (Math.abs(off) <= half) return new THREE.Vector3(-off * 0.8, 0, 0);
      // head for the near end of the bridge; the closer to the edge, the more sideways
      const ex = b.x + Math.sign(off) * half * 0.6;
      const to = new THREE.Vector3(ex - pos.x, 0, z0 - 0.4 - pos.z);
      if (to.z < 0.6) to.z = 0.15;
      to.normalize();
      return to.multiplyScalar(4).sub(heading);
    },

    /** Walking monsters never step off by themselves: keep them on the rim or the deck. */
    confine(pos, prevZ, rad) {
      if (pos.z < z0 - 0.3 || pos.z > z1 + 0.3) return;
      const b = live().find((c) => Math.abs(pos.x - c.x) <= c.w / 2 + 0.6) || null;
      if (b && (prevZ >= z0 - 0.3 || Math.abs(pos.x - b.x) <= b.w / 2)) {
        const lim = Math.max(0.05, b.w / 2 - Math.min(rad, b.w / 2) * 0.6);
        pos.x = THREE.MathUtils.clamp(pos.x, b.x - lim, b.x + lim);
      } else if (prevZ < z0 && pos.z > z0 - 0.05 && ch.isPit(pos.x, z0 + 0.01)) {
        pos.z = z0 - 0.05;
      }
    },
  };
  for (const b of bridges) b.ob.chasm = ch;
  return ch;
}
