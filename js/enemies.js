// Enemy system (3D): low-poly produce & condiment monsters with googly eyes,
// stubby limbs and a waddling walk. Every body part is a separate mesh so it
// can be sliced by a plane or knocked off on its own.
import * as THREE from 'three';
import { prepGeometry } from './slicer.js';
import { PLAYER_POS, ARENA_HALF_W } from './world.js';

const TAU = Math.PI * 2;

function deform(geom, fn) {
  const p = geom.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    fn(v, i);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geom.computeVertexNormals();
  return geom;
}

// deterministic jitter so shared vertices stay welded (keyed on position)
function jitter(amount) {
  return (v) => {
    const h = Math.sin(v.x * 12.9898 + v.y * 78.233 + v.z * 37.719) * 43758.5453;
    const r = (h - Math.floor(h)) - 0.5;
    v.multiplyScalar(1 + r * amount);
  };
}

const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.6, ...extra });

// ---------- type definitions ----------
// torso(): geometry centered at 0; h = torso height; legs/arms colors; stats.

export const ENEMY_TYPES = {
  tomato: {
    name: 'Tomatoad', hp: 2, speed: 1.7, points: 100, scale: 1,
    skin: '#e63946', flesh: '#ff8a7a', juice: '#d62828', limb: '#2d8a3e',
    torso: () => deform(new THREE.IcosahedronGeometry(0.62, 1), (v) => { v.y *= 0.85; jitter(0.08)(v); }),
    torsoH: 1.05, eyes: 2, eyeY: 0.12,
    accents: (A) => [A.cone(0.32, 0.18, 6, 'limb', [0, 0.55, 0])],
  },
  carrot: {
    name: 'Carrotaur', hp: 2, speed: 2.1, points: 120, scale: 1,
    skin: '#f77f00', flesh: '#ffb347', juice: '#f8961e', limb: '#3aa84a',
    // tapers toward the bottom but keeps a flat base for the legs
    torso: () => deform(new THREE.CylinderGeometry(0.42, 0.14, 1.7, 7, 3), jitter(0.06)),
    torsoH: 1.7, eyes: 1, eyeY: 0.45,
    accents: (A) => [
      A.cone(0.09, 0.7, 4, 'limb', [0, 1.1, 0], [0, 0, 0.3]),
      A.cone(0.09, 0.6, 4, 'limb', [0.12, 1.05, 0], [0, 0, -0.4]),
      A.cone(0.09, 0.55, 4, 'limb', [-0.12, 1.0, 0.05], [0.3, 0, 0.6]),
    ],
  },
  pickle: {
    name: 'Picklegeist', hp: 3, speed: 1.9, points: 130, scale: 1, motion: 'zigzag',
    skin: '#6a994e', flesh: '#c7e59a', juice: '#a7c957', limb: '#386641',
    torso: () => deform(new THREE.CapsuleGeometry(0.38, 0.95, 3, 8), jitter(0.1)),
    torsoH: 1.7, eyes: 1, eyeY: 0.3, faceZ: 0.36,
    accents: () => [],
  },
  eggplant: {
    name: 'Egg Brute', hp: 4, speed: 1.25, points: 250, scale: 1.25, armW: 0.6,
    skin: '#5a189a', flesh: '#f1e3b5', juice: '#e9d8a6', limb: '#2d6a4f',
    torso: () => deform(new THREE.IcosahedronGeometry(0.62, 1), (v) => {
      v.y *= 1.35;
      const k = 0.62 + 0.45 * (1 - (v.y + 0.84) / 1.68);
      v.x *= k; v.z *= k;
      jitter(0.06)(v);
    }),
    torsoH: 1.65, eyes: 3, eyeY: 0.05,
    accents: (A) => [A.cone(0.3, 0.3, 6, 'limb', [0, 0.85, 0]), A.cyl(0.06, 0.3, 'limb', [0, 1.05, 0])],
  },
  onion: {
    name: 'Onionoid', hp: 2, speed: 1.6, points: 150, scale: 1, motion: 'hop',
    skin: '#b5179e', flesh: '#f8edff', juice: '#e0c3fc', limb: '#7a2e6b',
    torso: () => deform(new THREE.IcosahedronGeometry(0.6, 1), (v) => {
      const t = (v.y + 0.6) / 1.2; // 0 bottom .. 1 top
      const k = t > 0.55 ? 1 - (t - 0.55) * 1.9 : 1;
      v.x *= Math.max(0.08, k); v.z *= Math.max(0.08, k);
      v.y *= 1.25;
    }),
    torsoH: 1.5, eyes: 2, eyeY: -0.05,
    accents: () => [],
  },
  mustard: {
    name: 'Mustard Menace', hp: 4, speed: 1.45, points: 220, scale: 1.1,
    skin: '#ffd60a', flesh: '#ffe66d', juice: '#ffc300', limb: '#c79a00', accent: '#d62828',
    torso: () => new THREE.CylinderGeometry(0.45, 0.48, 1.3, 8, 2),
    torsoH: 1.3, eyes: 2, eyeY: 0.18, faceZ: 0.46,
    accents: (A) => [A.cone(0.45, 0.4, 8, 'body', [0, 0.85, 0]), A.cyl(0.16, 0.4, 'accent', [0, 1.2, 0])],
  },
  ketchup: {
    name: 'Ketchupocalypse', hp: 4, speed: 1.45, points: 220, scale: 1.1,
    skin: '#d00000', flesh: '#ff595e', juice: '#c1121f', limb: '#6a040f', accent: '#f1f1f1',
    torso: () => new THREE.CylinderGeometry(0.45, 0.48, 1.3, 8, 2),
    torsoH: 1.3, eyes: 2, eyeY: 0.18, faceZ: 0.46,
    accents: (A) => [A.cone(0.45, 0.4, 8, 'body', [0, 0.85, 0]), A.cyl(0.16, 0.4, 'accent', [0, 1.2, 0])],
  },
  chili: {
    name: 'Chilifiend', hp: 2, speed: 3.3, points: 180, scale: 1, motion: 'run',
    skin: '#ef233c', flesh: '#ffd6a5', juice: '#ff4d00', limb: '#2b9348',
    // tapers toward the bottom but keeps a base for the legs; gentle bend at the top
    torso: () => deform(new THREE.CylinderGeometry(0.34, 0.15, 1.6, 7, 4), (v) => {
      v.x += Math.max(0, v.y - 0.2) ** 2 * 0.25;
    }),
    torsoH: 1.6, hipW: 0.11, eyes: 2, eyeY: 0.4, faceZ: 0.27,
    accents: (A) => [A.cyl(0.07, 0.35, 'limb', [0.12, 0.95, 0], [0, 0, 0.4])],
  },
  melon: {
    name: 'Melonarch', hp: 20, speed: 0.7, points: 5000, scale: 2.0, boss: true, armW: 0.85,
    skin: '#2d6a4f', flesh: '#ff4d6d', juice: '#ff0a54', limb: '#1b4332', accent: '#ffd60a',
    torso: () => deform(new THREE.IcosahedronGeometry(0.75, 1), (v) => { v.x *= 1.12; v.z *= 1.05; jitter(0.05)(v); }),
    torsoH: 1.4, eyes: 3, eyeY: 0.1,
    accents: (A) => {
      const out = [A.cyl(0.42, 0.22, 'accent', [0, 0.78, 0])];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU;
        out.push(A.cone(0.09, 0.28, 4, 'accent', [Math.cos(a) * 0.36, 1.0, Math.sin(a) * 0.36]));
      }
      return out;
    },
  },
  mushroom: {
    name: 'Shroomling', hp: 2, speed: 2.4, points: 140, scale: 0.85, motion: 'hop',
    skin: '#efe3cc', flesh: '#fff8ea', juice: '#d9c7a3', limb: '#cbb894', accent: '#d62828',
    torso: () => deform(new THREE.CylinderGeometry(0.3, 0.36, 0.8, 8), jitter(0.05)),
    torsoH: 0.8, eyes: 2, eyeY: 0.02, faceZ: 0.33, armW: 0.4,
    accents: (A) => [
      A.dome(0.62, 'accent', [0, 0.32, 0]),
      A.ball(0.08, 'eye', [0.25, 0.68, 0.32]), A.ball(0.07, 'eye', [-0.3, 0.6, 0.3]), A.ball(0.06, 'eye', [0.02, 0.86, 0.2]),
    ],
  },
  corn: {
    name: 'Cornhusker', hp: 3, speed: 1.7, points: 200, scale: 1,
    skin: '#f6c445', flesh: '#fff1b8', juice: '#ffe066', limb: '#4f9a3a',
    torso: () => deform(new THREE.CapsuleGeometry(0.36, 0.95, 3, 8), jitter(0.12)),
    torsoH: 1.7, eyes: 2, eyeY: 0.35, faceZ: 0.36,
    accents: (A) => [
      A.cone(0.2, 1.1, 4, 'limb', [0.32, -0.25, 0.05], [0, 0, -0.3]),
      A.cone(0.2, 1.1, 4, 'limb', [-0.32, -0.25, 0.05], [0, 0, 0.3]),
      A.cone(0.12, 0.5, 4, 'accent', [0, 0.95, 0]),
    ],
  },
  garlic: {
    name: 'Garlic Ghoul', hp: 3, speed: 1.5, points: 210, scale: 1.05, motion: 'zigzag',
    skin: '#f3efe0', flesh: '#fffbe6', juice: '#efe6b8', limb: '#b9a98a',
    torso: () => deform(new THREE.SphereGeometry(0.6, 12, 8), (v) => {
      const a = Math.atan2(v.z, v.x);
      const t = (v.y + 0.6) / 1.2;
      const k = (t > 0.6 ? 1 - (t - 0.6) * 2 : 1) * (1 + 0.08 * Math.cos(a * 6));
      v.x *= Math.max(0.1, k); v.z *= Math.max(0.1, k); v.y *= 1.15;
    }),
    torsoH: 1.4, eyes: 2, eyeY: -0.05, faceZ: 0.56,
    accents: (A) => [A.cyl(0.05, 0.3, 'limb', [0, 0.78, 0])],
  },
  lemon: {
    name: 'Lemonster', hp: 2, speed: 2.7, points: 170, scale: 1, motion: 'run',
    skin: '#ffe14d', flesh: '#fff7b0', juice: '#fff176', limb: '#9a8a1a',
    torso: () => deform(new THREE.IcosahedronGeometry(0.5, 1), (v) => {
      v.x *= 1.35 + Math.max(0, Math.abs(v.x) - 0.35) * 1.2; v.y *= 0.95; jitter(0.05)(v);
    }),
    torsoH: 1.0, eyes: 2, eyeY: 0.08, faceZ: 0.47, armW: 0.6,
    accents: () => [],
  },
  mayo: {
    name: 'Mayo Golem', hp: 6, speed: 1.0, points: 400, scale: 1.25, armW: 0.65,
    skin: '#f8f4e3', flesh: '#fffef5', juice: '#f3efd9', limb: '#c9c2a8', accent: '#2b6cb0',
    torso: () => new THREE.CylinderGeometry(0.55, 0.55, 1.25, 10, 2),
    torsoH: 1.25, eyes: 2, eyeY: 0.15, faceZ: 0.56,
    accents: (A) => [A.cyl(0.58, 0.28, 'accent', [0, 0.76, 0]), A.cyl(0.565, 0.3, 'accent', [0, -0.25, 0])],
  },
  pumpkin: {
    name: 'Gourdzilla', hp: 12, speed: 0.8, points: 2500, scale: 1.8, boss: true, armW: 0.9,
    skin: '#f28c28', flesh: '#ffc46b', juice: '#ff9f1c', limb: '#3b6b2a',
    torso: () => deform(new THREE.SphereGeometry(0.8, 16, 10), (v) => {
      const a = Math.atan2(v.z, v.x);
      const k = 1 + 0.09 * Math.cos(a * 8);
      v.x *= k; v.z *= k; v.y *= 0.75;
    }),
    torsoH: 1.2, eyes: 3, eyeY: 0.08, faceZ: 0.78,
    accents: (A) => [A.cyl(0.1, 0.35, 'limb', [0, 0.7, 0], [0.2, 0, 0.2])],
  },
  broccoli: {
    name: 'Broccolossus', hp: 10, speed: 0.9, points: 2000, scale: 1.7, boss: true, armW: 0.55,
    skin: '#9cc96b', flesh: '#e4f5c4', juice: '#a7d26c', limb: '#6a9a3e', accent: '#2f6b2a',
    torso: () => deform(new THREE.CylinderGeometry(0.32, 0.42, 1.1, 8, 2), jitter(0.06)),
    torsoH: 1.1, eyes: 2, eyeY: 0.05, faceZ: 0.37,
    accents: (A) => [
      A.ball(0.42, 'accent', [0, 0.85, 0]), A.ball(0.34, 'accent', [0.42, 0.7, 0.05]),
      A.ball(0.34, 'accent', [-0.42, 0.7, 0.05]), A.ball(0.3, 'accent', [0.2, 1.05, -0.25]),
      A.ball(0.3, 'accent', [-0.22, 1.02, 0.25]),
    ],
  },
  potato: {
    name: 'Spud Knight', hp: 4, speed: 1.25, points: 260, scale: 1.1, shield: 'wood',
    skin: '#b08850', flesh: '#f3e3b5', juice: '#e8d39a', limb: '#6b4a2b', accent: '#8a8f99',
    torso: () => deform(new THREE.IcosahedronGeometry(0.55, 1), (v) => { v.y *= 1.35; jitter(0.12)(v); }),
    torsoH: 1.5, eyes: 2, eyeY: 0.25, faceZ: 0.5,
    accents: (A) => [A.cone(0.34, 0.4, 6, 'accent', [0, 0.82, 0]), A.cone(0.05, 0.3, 4, 'accent', [0, 1.1, 0])],
  },
  radish: {
    name: 'Radish Ronin', hp: 3, speed: 1.9, points: 240, scale: 1, shield: 'steel',
    skin: '#e5446d', flesh: '#fff5f7', juice: '#ffd0dc', limb: '#3f8f3a',
    torso: () => deform(new THREE.SphereGeometry(0.55, 10, 8), (v) => {
      if (v.y < 0) { const k = 1 + v.y * 0.75; v.x *= k; v.z *= k; v.y *= 1.25; }
    }),
    torsoH: 1.25, eyes: 2, eyeY: 0.12, faceZ: 0.5,
    accents: (A) => [
      A.cone(0.12, 0.7, 4, 'limb', [0, 0.85, 0]), A.cone(0.11, 0.6, 4, 'limb', [0.15, 0.8, 0], [0, 0, -0.5]),
      A.cone(0.11, 0.6, 4, 'limb', [-0.15, 0.8, 0], [0, 0, 0.5]),
    ],
  },
  banana: {
    name: 'Bananarchist', hp: 3, speed: 2.5, points: 230, scale: 1, motion: 'zigzag',
    skin: '#ffd23f', flesh: '#fff6d5', juice: '#fff1a8', limb: '#6b5a1a',
    torso: () => deform(new THREE.CapsuleGeometry(0.3, 1.2, 3, 8), (v) => { v.x += v.y * v.y * 0.3; }),
    torsoH: 1.8, eyes: 2, eyeY: 0.3, faceZ: 0.3,
    accents: (A) => [A.cyl(0.06, 0.28, 'limb', [0.3, 1.0, 0], [0, 0, -0.5])],
  },
  grape: {
    name: 'Grapeling', hp: 1, speed: 2.6, points: 80, scale: 0.7, motion: 'hop',
    skin: '#7b2cbf', flesh: '#c8b6ff', juice: '#9d4edd', limb: '#3c6e2a',
    torso: () => deform(new THREE.IcosahedronGeometry(0.45, 1), jitter(0.06)),
    torsoH: 0.9, eyes: 2, eyeY: 0.05, faceZ: 0.42,
    accents: (A) => [A.cyl(0.04, 0.25, 'limb', [0, 0.55, 0]), A.cone(0.16, 0.08, 5, 'limb', [0.12, 0.6, 0], [0, 0, -1])],
  },
  soy: {
    name: 'Soy Sentry', hp: 5, speed: 1.05, points: 380, scale: 1.15, shield: 'steel', armW: 0.55,
    skin: '#3b1f14', flesh: '#7a4a2a', juice: '#4a2414', limb: '#c1121f', accent: '#c1121f',
    torso: () => new THREE.CylinderGeometry(0.42, 0.48, 1.2, 8, 2),
    torsoH: 1.2, eyes: 2, eyeY: 0.15, faceZ: 0.48,
    accents: (A) => [A.cyl(0.18, 0.35, 'body', [0, 0.77, 0]), A.cyl(0.21, 0.16, 'accent', [0, 1.0, 0])],
  },
  wasabi: {
    name: 'Wasabeast', hp: 2, speed: 3.5, points: 200, scale: 0.9, motion: 'run',
    skin: '#8bc34a', flesh: '#dcedc8', juice: '#9ccc65', limb: '#558b2f',
    torso: () => deform(new THREE.IcosahedronGeometry(0.5, 1), (v) => { v.y *= 0.9; jitter(0.2)(v); }),
    torsoH: 1.0, eyes: 2, eyeY: 0.1, faceZ: 0.46,
    accents: (A) => [A.cone(0.1, 0.3, 4, 'limb', [0.2, 0.48, 0], [0, 0, -0.5]), A.cone(0.1, 0.3, 4, 'limb', [-0.2, 0.48, 0], [0, 0, 0.5])],
  },
  cabbage: {
    name: 'Cabbage Khan', hp: 22, speed: 0.7, points: 4000, scale: 1.9, boss: true, shield: 'steel', armW: 0.8,
    skin: '#9bd36b', flesh: '#eaf7d8', juice: '#b9e28c', limb: '#4f7d2e', accent: '#5f9e3a',
    torso: () => deform(new THREE.SphereGeometry(0.75, 12, 9), (v) => { v.y *= 0.9; jitter(0.06)(v); }),
    torsoH: 1.35, eyes: 3, eyeY: 0.05, faceZ: 0.72,
    accents: (A) => {
      const out = [A.dome(0.45, 'accent', [0, 0.5, 0])];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU;
        out.push(A.cone(0.22, 0.5, 4, 'accent', [Math.cos(a) * 0.4, 0.62, Math.sin(a) * 0.4], [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6]));
      }
      return out;
    },
  },
  durian: {
    name: 'Durian Dread', hp: 28, speed: 0.65, points: 6000, scale: 2.1, boss: true, armW: 0.85,
    skin: '#9a9a3a', flesh: '#fff1a8', juice: '#f6e27a', limb: '#5a4a1a', accent: '#6f6a24',
    torso: () => deform(new THREE.IcosahedronGeometry(0.75, 1), (v) => { v.y *= 1.15; }),
    torsoH: 1.7, eyes: 3, eyeY: 0.12, faceZ: 0.7,
    accents: (A) => {
      // spikes all over (only the ones above the eyes count as head shots)
      const out = [];
      for (let i = 0; i < 16; i++) {
        const y = -0.7 + (i % 4) * 0.45, a = i * 2.4;
        const r = Math.sqrt(Math.max(0.05, 0.6 - y * y * 0.4)) * 0.95;
        const nx = Math.cos(a), nz = Math.sin(a);
        if (nz > 0.6 && y > -0.2 && y < 0.5) continue; // keep the face clear
        out.push(A.cone(0.1, 0.32, 4, 'accent', [nx * r, y, nz * r], [nz * 1.3, 0, -nx * 1.3]));
      }
      out.push(A.cone(0.12, 0.4, 4, 'accent', [0, 0.95, 0]));
      return out;
    },
  },
  // ----- bananas -----
  banana_bruiser: {
    name: 'Banana Bruiser', hp: 8, speed: 1.2, points: 450, scale: 1.4, armW: 0.5,
    throws: { what: 'peel', every: 3.2 },
    skin: '#f6c90e', flesh: '#fff6d5', juice: '#fff1a8', limb: '#5a4a1a', accent: '#6b4a1a',
    torso: () => deform(new THREE.CapsuleGeometry(0.38, 1.1, 3, 8), (v) => { v.x += v.y * v.y * 0.25; v.x *= 1.15; }),
    torsoH: 1.85, eyes: 2, eyeY: 0.35,
    accents: (A) => [
      A.cyl(0.08, 0.3, 'accent', [0.34, 1.02, 0], [0, 0, -0.5]),
      A.ball(0.07, 'accent', [0.3, -0.2, 0.32]), A.ball(0.06, 'accent', [-0.25, 0.1, 0.33]), A.ball(0.05, 'accent', [0.1, -0.5, 0.3]),
    ],
  },
  banana_mama: {
    name: 'Banana Matriarch', hp: 12, speed: 0.85, points: 700, scale: 1.6, armW: 0.6,
    summons: { type: 'banana_baby', every: 4.5, count: 2, max: 6 },
    skin: '#ffd23f', flesh: '#fff6d5', juice: '#fff1a8', limb: '#5a4a1a', accent: '#3f8f3a',
    torso: () => deform(new THREE.CapsuleGeometry(0.45, 1.0, 3, 10), (v) => { v.x += v.y * v.y * 0.2; v.z *= 1.1; }),
    torsoH: 1.9, eyes: 2, eyeY: 0.4,
    // a bunch of small bananas sprouting from her head like a crown
    accents: (A) => [0, 1, 2, 3, 4].map((i) => A.cone(0.07, 0.55, 5, 'body', [(i - 2) * 0.13, 1.05, 0], [0, 0, (i - 2) * 0.3])),
  },
  banana_baby: {
    name: 'Banana Baby', hp: 1, speed: 3.2, points: 60, scale: 0.55, motion: 'run',
    skin: '#ffe066', flesh: '#fff6d5', juice: '#fff1a8', limb: '#5a4a1a',
    torso: () => deform(new THREE.CapsuleGeometry(0.28, 0.8, 3, 8), (v) => { v.x += v.y * v.y * 0.35; }),
    torsoH: 1.35, eyes: 2, eyeY: 0.22,
    accents: (A) => [A.cyl(0.05, 0.2, 'limb', [0.22, 0.72, 0], [0, 0, -0.5])],
  },
  // ----- mutants -----
  mutomato: {
    name: 'Mutomato', hp: 7, speed: 1.3, points: 420, scale: 1.3, mutant: '#39ff6a',
    throws: { what: 'seed', every: 2.4 },
    skin: '#c1121f', flesh: '#ff8a7a', juice: '#8aff3a', limb: '#2d8a3e', accent: '#39ff6a',
    torso: () => deform(new THREE.IcosahedronGeometry(0.62, 1), (v) => { v.y *= 0.9; v.x *= 1 + 0.12 * Math.sin(v.y * 9); jitter(0.16)(v); }),
    torsoH: 1.1, eyes: 3, eyeY: 0.1,
    accents: (A) => [
      A.cone(0.32, 0.18, 6, 'limb', [0, 0.55, 0]),
      A.ball(0.12, 'accent', [0.42, 0.15, 0.3]), A.ball(0.09, 'accent', [-0.45, -0.15, 0.25]), A.ball(0.1, 'accent', [0.2, -0.4, 0.4]),
    ],
  },
  turnip: {
    name: 'Toxic Turnip', hp: 8, speed: 1.05, points: 520, scale: 1.3, shield: 'iron', mutant: '#b6ff3a',
    summons: { type: 'sprout', every: 5, count: 2, max: 5 },
    skin: '#e9d8f4', flesh: '#fffaf0', juice: '#b6ff3a', limb: '#4f7d2e', accent: '#7b2cbf',
    torso: () => deform(new THREE.SphereGeometry(0.58, 12, 9), (v) => {
      if (v.y > 0.1) { v.x *= 0.95; v.z *= 0.95; }
      if (v.y < 0) { const k = 1 + v.y * 0.7; v.x *= k; v.z *= k; v.y *= 1.2; }
    }),
    torsoH: 1.3, eyes: 2, eyeY: 0.18,
    accents: (A) => [
      A.dome(0.5, 'accent', [0, 0.18, 0]),
      A.cone(0.12, 0.6, 4, 'limb', [0.12, 0.8, 0], [0, 0, -0.4]), A.cone(0.12, 0.6, 4, 'limb', [-0.12, 0.8, 0], [0, 0, 0.4]),
    ],
  },
  sprout: {
    name: 'Sproutling', hp: 1, speed: 2.6, points: 50, scale: 0.5, motion: 'hop',
    skin: '#a7c957', flesh: '#e4f5c4', juice: '#b6ff3a', limb: '#386641',
    torso: () => deform(new THREE.IcosahedronGeometry(0.42, 1), jitter(0.1)),
    torsoH: 0.85, eyes: 2, eyeY: 0.05,
    accents: (A) => [A.cone(0.14, 0.4, 4, 'limb', [0.1, 0.5, 0], [0, 0, -0.5]), A.cone(0.14, 0.4, 4, 'limb', [-0.1, 0.5, 0], [0, 0, 0.5])],
  },
  // ----- armored (unbreakable armor, glowing weak spots) -----
  coconut: {
    name: 'Cocohulk', hp: 6, speed: 1.0, points: 500, scale: 1.3, armor: true,
    weak: [[0, -0.3, 0.13]],
    skin: '#6b4423', flesh: '#fffdf5', juice: '#f5f5f0', limb: '#3e2a16', accent: '#4a2e17',
    torso: () => deform(new THREE.IcosahedronGeometry(0.62, 1), (v) => { v.y *= 1.08; jitter(0.07)(v); }),
    torsoH: 1.35, eyes: 2, eyeY: 0.2,
    accents: (A) => [A.dome(0.44, 'accent', [0, 0.42, 0])],
  },
  artichoke: {
    name: 'Artichoke Paladin', hp: 6, speed: 1.35, points: 480, scale: 1.2, armor: true,
    weak: [[0, -0.25, 0.12]],
    skin: '#6f9a52', flesh: '#e9f5d0', juice: '#c7e59a', limb: '#3f5f2a', accent: '#c0c8d4',
    torso: () => deform(new THREE.IcosahedronGeometry(0.55, 1), (v) => {
      v.y *= 1.3;
      const k = 1 + 0.12 * Math.max(0, Math.cos(Math.atan2(v.z, v.x) * 5 + v.y * 6)); v.x *= k; v.z *= k;
    }),
    torsoH: 1.45, eyes: 2, eyeY: 0.22,
    // a steel helm with a plume
    accents: (A) => [A.dome(0.42, 'accent', [0, 0.45, 0]), A.cone(0.06, 0.45, 4, 'accent', [0, 0.95, -0.05])],
  },
  // ----- bosses -----
  pumpking: {
    name: 'Pumpking Lich', hp: 24, speed: 0.6, points: 7000, scale: 2.2, boss: true, armor: true, armW: 0.9, mutant: '#7dff6a',
    // on the upper face, where the elevated camera can see them
    weak: [[-0.42, 0.32, 0.17], [0.42, 0.32, 0.17], [0, 0.5, 0.15]],
    throws: { what: 'fireball', every: 3.5 },
    summons: { type: 'sprout', every: 7, count: 3, max: 6 },
    skin: '#e8701a', flesh: '#ffc46b', juice: '#7dff6a', limb: '#2a1a10', accent: '#1d1420',
    torso: () => deform(new THREE.SphereGeometry(0.8, 16, 10), (v) => {
      const a = Math.atan2(v.z, v.x);
      const k = 1 + 0.1 * Math.cos(a * 8); v.x *= k; v.z *= k; v.y *= 0.8;
    }),
    torsoH: 1.3, eyes: 3, eyeY: 0.22,
    // crooked witch-hat crown
    accents: (A) => [A.cyl(0.55, 0.08, 'accent', [0, 0.62, 0]), A.cone(0.4, 1.1, 7, 'accent', [0.05, 1.15, -0.05], [0.15, 0, -0.2])],
  },
  pineapple: {
    name: 'Pineapplord', hp: 16, speed: 0.75, points: 3000, scale: 1.75, boss: true, armW: 0.75,
    skin: '#d9952b', flesh: '#ffe680', juice: '#ffd23f', limb: '#5a3a10', accent: '#3f8f3a',
    torso: () => deform(new THREE.IcosahedronGeometry(0.66, 1), (v) => { v.y *= 1.3; jitter(0.1)(v); }),
    torsoH: 1.7, eyes: 2, eyeY: 0.15, faceZ: 0.62,
    accents: (A) => {
      const out = [];
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        out.push(A.cone(0.11, 0.7, 4, 'accent', [Math.cos(a) * 0.16, 1.15, Math.sin(a) * 0.16], [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45]));
      }
      out.push(A.cone(0.12, 0.8, 4, 'accent', [0, 1.25, 0]));
      return out;
    },
  },
};

// ---------- shared materials & geometries per type ----------

const cache = new Map();
const EYE = mat('#ffffff', { roughness: 0.2 });
const PUPIL = mat('#111111', { roughness: 0.3 });
const MOUTH = mat('#2a0a0a');
const TOOTH = mat('#fffbea');
const SHIELD = {
  wood: { hp: 2, mat: [mat('#6a3418', { roughness: 0.9 }), mat('#c8955a')], trim: [mat('#e0b84a', { metalness: 0.4, roughness: 0.4 }), mat('#c8955a')] },
  steel: { hp: 3, mat: [mat('#c0c8d4', { metalness: 0.5, roughness: 0.35 }), mat('#8a94a2')], trim: [mat('#ffd166', { metalness: 0.6, roughness: 0.3 }), mat('#8a94a2')] },
  // unbreakable: blades always glance off (cut the arm holding it to get it out of the way)
  iron: { hp: Infinity, mat: [mat('#2b2d35', { metalness: 0.7, roughness: 0.35, emissive: '#3a1050', emissiveIntensity: 0.5 }), mat('#4a4d58')], trim: [mat('#b388ff', { emissive: '#7c4dff', emissiveIntensity: 1.2 }), mat('#4a4d58')] },
};
/** Glowing weak spots on armored monsters (all pulse together). */
const WEAK = mat('#ffb347', { emissive: '#ff6a00', emissiveIntensity: 1.5, roughness: 0.3 });
let weakPulse = 0;

function kit(typeId) {
  if (cache.has(typeId)) return cache.get(typeId);
  const t = ENEMY_TYPES[typeId];
  const flesh = mat(t.flesh, { roughness: 0.8 });
  const k = {
    torso: prepGeometry(t.torso()),
    flesh,
    limbMat: [mat(t.limb), flesh],
    accentMat: [mat(t.accent || t.limb), flesh],
    eye: prepGeometry(new THREE.SphereGeometry(1, 8, 6)),
    leg: prepGeometry(new THREE.CylinderGeometry(0.1, 0.08, 0.62, 6).translate(0, -0.31, 0)),
    foot: prepGeometry(new THREE.BoxGeometry(0.22, 0.1, 0.3).translate(0, -0.62, 0.06)),
    arm: prepGeometry(new THREE.CylinderGeometry(0.075, 0.06, 0.55, 5).translate(0, -0.27, 0)),
    mouth: prepGeometry(new THREE.BoxGeometry(0.3, 0.09, 0.08)),
    tooth: prepGeometry(new THREE.ConeGeometry(0.035, 0.09, 4).rotateX(Math.PI)),
  };
  measureTorso(k, t);
  cache.set(typeId, k);
  return k;
}

const LEG_H = 0.62;

/**
 * Measure the torso so faces and legs fit any body shape:
 *   k.bottom / k.top : lowest / highest point of the torso geometry
 *   k.baseR          : how wide the body is just above its bottom (where the legs attach)
 *   k.surfaceZ(x, y) : how far forward the body's surface is at (x, y), for eyes and mouth
 */
function measureTorso(k, t) {
  const p = k.torso.attributes.position;
  let bottom = Infinity, top = -Infinity;
  for (let i = 0; i < p.count; i++) { bottom = Math.min(bottom, p.getY(i)); top = Math.max(top, p.getY(i)); }
  let baseR = 0;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < bottom + 0.15) baseR = Math.max(baseR, Math.hypot(p.getX(i), p.getZ(i)));
  k.bottom = bottom; k.top = top; k.baseR = baseR;
  const probe = new THREE.Mesh(k.torso, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  probe.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const fallback = t.faceZ ?? 0.5;
  k.surfaceZ = (x, y) => {
    ray.set(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1));
    const h = ray.intersectObject(probe, false)[0];
    return h ? h.point.z : fallback;
  };
}
let nextId = 1;

export class Enemy {
  constructor(typeId, x, z, opts = {}) {
    const t = ENEMY_TYPES[typeId];
    const K = kit(typeId);
    this.id = nextId++;
    this.typeId = typeId;
    this.type = t;
    this.hp = this.maxHp = opts.hp || t.hp;
    this.scale = opts.scale || t.scale;
    this.boss = opts.boss ?? !!t.boss;
    this.speed = (opts.speed || t.speed) * (0.9 + Math.random() * 0.2);
    this.motion = opts.motion || t.motion || 'walk';
    this.alive = true;
    this.phase = Math.random() * TAU;
    this.flash = 0;
    this.stagger = 0;
    this.hopping = false;
    this.vel = new THREE.Vector3();
    this.walkT = Math.random() * 10;
    this.zigDir = Math.random() < 0.5 ? -1 : 1;
    // per-monster personality for the walk cycle
    this.flail = (0.8 + Math.random() * 0.5) * (this.boss ? 0.7 : 1);
    this.wobble = 0.8 + Math.random() * 0.5;
    this.armPhase = Math.random() * TAU;
    this.steerMemo = new Map(); // obstacle -> which end to walk around; chasm -> which bridge
    this.knockV = new THREE.Vector3();
    this.falling = false;
    this.stuckT = 0;
    this.bestZ = z;

    // armored monsters are plated metal; mutants glow from within
    this.armored = !!t.armor;
    this.skinMat = mat(t.skin, this.armored ? { metalness: 0.55, roughness: 0.35 } : {});
    this.bodyMat = [this.skinMat, K.flesh];
    this.mutant = t.mutant ? new THREE.Color(t.mutant) : null;
    this.windup = 0;
    this.throwT = t.throws ? t.throws.every * (0.6 + Math.random() * 0.6) : Infinity;
    this.summonT = t.summons ? t.summons.every * (0.5 + Math.random() * 0.5) : Infinity;
    this.minions = 0;

    const root = new THREE.Group();
    root.position.set(x, 0, z);
    root.scale.setScalar(this.scale);
    this.group = root;
    const body = new THREE.Group(); // bobs while walking
    root.add(body);
    this.body = body;

    const juice = t.juice;
    const part = (geom, material, kind) => {
      const m = new THREE.Mesh(geom, material);
      m.castShadow = true;
      m.userData = { juice, kind, enemy: this };
      return m;
    };

    // torso
    // sit the torso's lowest point just inside the top of the legs
    const torsoY = LEG_H - 0.04 - K.bottom;
    this.topY = Math.max(LEG_H + t.torsoH, torsoY + K.top) + 0.35;
    const torso = part(K.torso, this.bodyMat, 'torso');
    torso.position.y = torsoY;
    body.add(torso);
    this.torso = torso;

    // accents (stems, caps, crowns)
    const A = {
      cone: (r, h, seg, which, p, rot = [0, 0, 0]) => ({ g: new THREE.ConeGeometry(r, h, seg), which, p, rot }),
      cyl: (r, h, which, p, rot = [0, 0, 0]) => ({ g: new THREE.CylinderGeometry(r, r, h, 7), which, p, rot }),
      ball: (r, which, p) => ({ g: new THREE.IcosahedronGeometry(r, 0), which, p, rot: [0, 0, 0] }),
      dome: (r, which, p) => ({ g: new THREE.SphereGeometry(r, 10, 5, 0, TAU, 0, Math.PI / 2), which, p, rot: [0, 0, 0] }),
    };
    for (const a of t.accents(A)) {
      const material = a.which === 'body' ? this.bodyMat : a.which === 'accent' ? K.accentMat : a.which === 'eye' ? [EYE, EYE] : K.limbMat;
      const m = part(prepGeometry(a.g), material, 'accent');
      m.position.set(a.p[0], torsoY + a.p[1], a.p[2]);
      m.rotation.set(...a.rot);
      body.add(m);
    }

    // glowing weak spots (the only way through unbreakable armor, besides the limbs)
    for (const [wx, wy, wr] of t.weak || []) {
      const w = part(prepGeometry(new THREE.IcosahedronGeometry(wr, 1)), [WEAK, WEAK], 'weak');
      w.position.set(wx, torsoY + wy, K.surfaceZ(wx, wy) + wr * 0.5);
      body.add(w);
    }

    // googly eyes + fanged mouth on the front (+z faces the player)
    // the face sits on the body's actual surface (so big round bodies can't swallow their eyes)
    t.faceZ = K.surfaceZ(0, t.eyeY);
    const eyeSpots = t.eyes === 1 ? [[0, 0, 0.17]] : t.eyes === 3
      ? [[-0.2, 0, 0.12], [0.2, 0, 0.12], [0, 0.22, 0.1]]
      : [[-0.17, 0, 0.13], [0.17, 0, 0.13]];
    for (const [ex, ey, es] of eyeSpots) {
      const eye = part(K.eye, [EYE, EYE], 'eye');
      eye.scale.setScalar(es);
      const ez = K.surfaceZ(ex, t.eyeY + ey) + es * 0.25;
      eye.position.set(ex, torsoY + t.eyeY + ey, ez);
      body.add(eye);
      const pupil = part(K.eye, [PUPIL, PUPIL], 'eye');
      pupil.scale.setScalar(es * 0.5);
      pupil.position.set(ex + (Math.random() - 0.5) * 0.05, torsoY + t.eyeY + ey - 0.02, ez + es * 0.7);
      body.add(pupil);
      this.pupils = (this.pupils || []).concat(pupil);
    }
    const mouth = part(K.mouth, [MOUTH, MOUTH], 'mouth');
    const mz = K.surfaceZ(0, t.eyeY - 0.24);
    mouth.position.set(0, torsoY + t.eyeY - 0.24, mz - 0.02);
    body.add(mouth);
    for (const tx of [-0.1, 0.1]) {
      const tooth = part(K.tooth, [TOOTH, TOOTH], 'mouth');
      tooth.position.set(tx, torsoY + t.eyeY - 0.3, mz + 0.02);
      body.add(tooth);
    }

    // limbs on pivots
    this.legs = [];
    this.arms = [];
    for (const side of [-1, 1]) {
      const hip = new THREE.Group();
      // legs tuck under the body, closer together under narrow bottoms
      const hipX = t.hipW ?? THREE.MathUtils.clamp(K.baseR * 0.65, 0.08, 0.2);
      hip.position.set(side * hipX, LEG_H, 0);
      const leg = part(K.leg, K.limbMat, 'leg');
      const foot = part(K.foot, K.limbMat, 'leg');
      hip.add(leg, foot);
      root.add(hip);
      this.legs.push({ pivot: hip, meshes: [leg, foot], side });

      const sh = new THREE.Group();
      const halfW = t.armW ?? 0.5;
      sh.position.set(side * halfW, torsoY + 0.1, 0);
      sh.rotation.z = side * 0.5;
      const arm = part(K.arm, K.limbMat, 'arm');
      sh.add(arm);
      body.add(sh);
      this.arms.push({ pivot: sh, meshes: [arm], side });
    }

    // shield held out front by the left arm; heads poke out over the top
    const shieldKind = opts.shield === undefined ? t.shield : opts.shield;
    this.shield = null;
    if (shieldKind) {
      const eyeY = torsoY + t.eyeY;
      // covers everything below the eyes: only a head shot (or a lob over the top) gets past
      const r = THREE.MathUtils.clamp((eyeY - 0.08 - LEG_H) / 2, 0.3, 0.55);
      const S = SHIELD[shieldKind];
      const disk = part(prepGeometry(new THREE.CylinderGeometry(r, r * 0.96, 0.1, shieldKind === 'steel' ? 8 : 10).rotateX(Math.PI / 2)), S.mat, 'shield');
      const boss = part(prepGeometry(new THREE.ConeGeometry(r * 0.28, 0.14, 6).rotateX(Math.PI / 2)), S.trim, 'shield');
      const sy = LEG_H + 0.04 + r, sz = t.faceZ + 0.2;
      disk.position.set(-0.05, sy, sz);
      disk.scale.x = 1.15;
      boss.position.set(-0.05, sy, sz + 0.1);
      body.add(disk, boss);
      this.shield = { kind: shieldKind, hp: S.hp, parts: [disk, boss], r };
      const arm = this.arms.find((a) => a.side === -1);
      if (arm) arm.holds = true;
    }
  }

  /**
   * Did a blade that hit `point` (moving along `vel`) have to pass through the shield first?
   * Thin shields wobble with the body, so the ray test alone can miss them.
   * Returns the world point on the shield's face, or null.
   */
  shieldBlocks(point, vel) {
    if (!this.shield) return null;
    const disk = this.shield.parts[0];
    disk.updateWorldMatrix(true, false);
    const inv = disk.matrixWorld.clone().invert();
    const p = point.clone().applyMatrix4(inv);           // disk space: face at z = +0.05
    const d = vel.clone().transformDirection(inv);
    if (p.z > 0.05 || d.z >= -1e-3) return null;        // hit in front of the shield, or not coming from the front
    const t = (0.05 - p.z) / -d.z;
    if (t > 2.5) return null;
    const q = p.clone().addScaledVector(d, -t);
    if (Math.hypot(q.x, q.y) > this.shield.r) return null;
    return q.applyMatrix4(disk.matrixWorld);
  }

  /** Take the shield off the monster; returns its meshes. */
  dropShield() {
    const s = this.shield;
    if (!s) return [];
    this.shield = null;
    for (const a of this.arms) a.holds = false;
    return s.parts;
  }

  /** Every mesh that can be hit. */
  get meshes() {
    const out = [];
    this.group.traverse((o) => { if (o.isMesh && o.userData.enemy === this) out.push(o); });
    return out;
  }

  get center() {
    const v = new THREE.Vector3();
    this.torso.getWorldPosition(v);
    return v;
  }

  /** Shove the monster (world units / s, horizontal). Heavier monsters move less. */
  knock(v) {
    this.knockV.addScaledVector(v, 1 / (this.scale * this.scale));
  }

  /** Over the edge: tumble down into the chasm (Game removes it at the bottom). */
  fall() {
    if (this.falling) return;
    this.falling = true;
    this.fallV = 1.5;
    this.spinV = new THREE.Vector3((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 6);
  }

  update(dt, obstacles, chasms = []) {
    this.walkT += dt;
    this.flash = Math.max(0, this.flash - dt * 5);
    if (this.flash > 0 || !this.mutant) this.skinMat.emissive.setScalar(this.flash * 0.8);
    else this.skinMat.emissive.copy(this.mutant).multiplyScalar(0.18 + 0.12 * Math.sin(this.walkT * 4 + this.phase));
    this.windup = Math.max(0, this.windup - dt);
    weakPulse += dt;
    WEAK.emissiveIntensity = 1.2 + 0.6 * Math.sin(weakPulse * 0.5);
    this.stagger = Math.max(0, this.stagger - dt);

    const pos = this.group.position;
    if (this.falling) {
      this.fallV -= 16 * dt;
      pos.y += this.fallV * dt;
      pos.addScaledVector(this.knockV, dt * 0.6);
      this.group.rotation.x += this.spinV.x * dt;
      this.group.rotation.y += this.spinV.y * dt;
      this.group.rotation.z += this.spinV.z * dt;
      for (const a of this.arms) { a.pivot.rotation.x = -2.6 + Math.sin(this.walkT * 30 + a.side) * 0.5; a.pivot.rotation.z = a.side * 1.4; }
      for (const l of this.legs) l.pivot.rotation.x = Math.sin(this.walkT * 25 + l.side * 2) * 0.9;
      return;
    }

    // desired direction: toward the player, with motion flavor
    const dir = new THREE.Vector3(PLAYER_POS.x - pos.x, 0, PLAYER_POS.z - pos.z).normalize();
    let speed = this.speed;
    if (this.motion === 'zigzag') {
      const side = new THREE.Vector3(-dir.z, 0, dir.x);
      dir.addScaledVector(side, Math.sin(this.walkT * 1.6 + this.phase) * 1.1).normalize();
    }
    // steer around obstacles (oriented boxes / circles on the floor)
    const rad = 0.45 * this.scale;
    const heading = dir.clone(); // every obstacle judges against the same heading, so pushes don't fight
    let blocked = false;
    for (const o of obstacles) {
      if (o.broken) continue;
      const push = o.steer(pos, rad, heading, this.steerMemo, PLAYER_POS);
      if (push) { dir.add(push); blocked = true; }
    }
    for (const c of chasms) {
      // getting around an obstacle comes first; line up for a bridge once clear (or right at the edge)
      if (blocked && pos.z < c.z0 - 1.5) continue;
      const push = c.steer(pos, rad, heading, this.steerMemo, PLAYER_POS);
      if (push) dir.add(push);
    }
    if (dir.lengthSq() < 1e-6) dir.copy(heading);
    dir.normalize();

    let hopY = 0;
    if (this.motion === 'hop' || this.hopping) {
      const k = Math.abs(Math.sin(this.walkT * 4 + this.phase));
      hopY = k * 0.45;
      speed *= 0.6 + k * 0.8;
    }
    if (this.stagger > 0 || this.knockV.lengthSq() > 0.5) speed *= 0.12; // reeling from a hit / being shoved
    if (this.windup > 0) speed = 0; // planted, winding up a throw
    this.vel.copy(dir).multiplyScalar(speed);
    const prevZ = pos.z;
    pos.addScaledVector(this.vel, dt);
    // knockback from hits slides the monster, and can carry it off a bridge
    const knocked = this.knockV.lengthSq() > 0.5;
    pos.addScaledVector(this.knockV, dt);
    this.knockV.multiplyScalar(Math.exp(-3 * dt));
    pos.x = Math.max(-ARENA_HALF_W + rad, Math.min(ARENA_HALF_W - rad, pos.x));
    for (const c of chasms) {
      if (c.falls(pos)) { this.fall(); break; }
      if (!knocked) c.confine(pos, prevZ, rad);
    }

    // stuck detection: no forward progress for a while -> try the other way around
    if (pos.z > this.bestZ + 0.25) { this.bestZ = pos.z; this.stuckT = 0; }
    else if (this.stagger <= 0 && (this.stuckT += dt) > 2) {
      this.stuckT = 0;
      for (const [k, v] of this.steerMemo) if (typeof v === 'number') this.steerMemo.set(k, -v);
    }

    // face movement direction (smoothly)
    const yaw = Math.atan2(dir.x, dir.z);
    let dy = yaw - this.group.rotation.y;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.group.rotation.y += dy * Math.min(1, dt * 6);

    // walk cycle: waddling body, flailing arms
    const f = (this.motion === 'run' ? 11 : 7) * Math.min(1.4, this.speed / 1.7);
    const ph = this.walkT * f + this.phase;
    const s = Math.sin(ph);
    const w = this.wobble, fl = this.flail;
    for (const l of this.legs) {
      l.pivot.rotation.x = s * 0.8 * l.side;
      l.pivot.rotation.z = -Math.max(0, s * l.side) * 0.18 * l.side; // knees splay out on the step
    }
    const t = this.walkT, ap = this.armPhase;
    const panic = this.stagger > 0 ? 1 : 0;
    for (const a of this.arms) {
      if (a.holds) {
        a.pivot.rotation.set(-1.25 + s * 0.08, 0, a.side * 0.15);
        continue;
      }
      if (this.windup > 0 && a.side === 1) {
        // throwing arm cocked back over the head
        a.pivot.rotation.set(-2.9 + this.windup * 0.8, 0, 0.3);
        continue;
      }
      const o = a.side * 1.7 + ap;
      // big swings plus a faster, out-of-sync jitter so the arms never move in lockstep
      const swing = -s * 1.1 * a.side + Math.sin(t * f * 1.7 + o) * 0.45;
      const flap = 0.5 + Math.sin(t * f * 0.9 + o) * 0.35 + Math.sin(t * f * 2.3 + o * 2) * 0.2 + 0.25;
      a.pivot.rotation.x = (swing - panic * 1.6) * fl;
      a.pivot.rotation.z = a.side * (0.5 + flap * fl + panic * 0.9);
      a.pivot.rotation.y = Math.sin(t * f * 1.3 + o) * 0.35 * fl;
    }
    this.body.position.y = Math.abs(s) * 0.12 * w + hopY;
    // side-to-side waddle, a little forward/back rocking and a twist with each step
    this.body.rotation.z = s * 0.2 * w + Math.sin(t * 2.1 + this.phase) * 0.05;
    this.body.rotation.y = Math.sin(ph + 0.6) * 0.18 * w;
    // rock around the hips rather than the floor so the torso stays on the legs
    this.body.position.x = LEG_H * Math.sin(this.body.rotation.z);
    for (const l of this.legs) l.pivot.position.y = LEG_H + hopY;
    this.body.rotation.x = (this.stagger > 0 ? -0.35 : this.motion === 'run' ? 0.15 : 0)
      + Math.sin(ph * 2) * 0.05 * w;
  }

  /** Remove the limb that owns `mesh`. Returns its meshes or null. */
  detachLimbByMesh(mesh) {
    for (const list of [this.arms, this.legs]) {
      const l = list.find((x) => x.meshes.includes(mesh));
      if (l) {
        list.splice(list.indexOf(l), 1);
        if (list === this.legs) { this.hopping = true; this.speed *= 0.7; }
        return l.meshes;
      }
    }
    return null;
  }

  /** Hit zone for a mesh + world point: 'head' | 'body' | 'limb'. */
  zoneOf(mesh, point) {
    const k = mesh.userData.kind;
    if (k === 'leg' || k === 'arm') return 'limb';
    if (k === 'shield') return 'shield';
    if (k === 'weak') return 'weak';
    if (this.armored) return 'armor';
    const eye = this.pupils?.[0];
    if (!eye) return 'body';
    const ey = new THREE.Vector3();
    eye.getWorldPosition(ey);
    // the head is the eye line and everything above it; the mouth counts too
    // stems, caps and crowns above the eyes count as the head (a husk at the waist doesn't)
    const below = (k === 'eye' || k === 'mouth') ? 0.3 : k === 'accent' ? 0.2 : 0.12;
    return point.y >= ey.y - below * this.scale ? 'head' : 'body';
  }

  /** Remove the limb nearest to `point` (world). Returns its meshes or null. */
  detachNearestLimb(point) {
    let best = null, bestD = Infinity;
    const v = new THREE.Vector3();
    for (const list of [this.arms, this.legs]) {
      for (const l of list) {
        l.meshes[0].getWorldPosition(v);
        const d = v.distanceTo(point);
        if (d < bestD) { bestD = d; best = { l, list }; }
      }
    }
    if (!best) return null;
    best.list.splice(best.list.indexOf(best.l), 1);
    if (best.list === this.legs) { this.hopping = true; this.speed *= 0.7; }
    return best.l.meshes;
  }
}

export function typeName(id) { return ENEMY_TYPES[id].name; }
