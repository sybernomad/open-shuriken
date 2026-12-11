// World themes: each world has its own floor, sky, light, fog, scenery props
// and ambient particles (fireflies, petals, snow, embers).
import * as THREE from 'three';

export const THEMES = [
  {
    id: 'dojo', name: 'Moonlit Dojo', accent: '#ff4d6d',
    bg: '#1a1528', fog: [26, 52], floor: '#463c57', grid: ['#6a5c82', '#54496a'],
    hemi: ['#c9b8ff', '#3a2a1c', 1.5], sun: ['#fff1d6', 2.2], rim: ['#ff6fa8', 0.7], glow: ['#ff9a3c', 18],
    sky: { color: '#ffe6b3', r: 4, pos: [9, 16, -55] }, gate: '#7a1f2b',
    ambient: { type: 'fireflies', color: '#ffd27a', size: 0.12, count: 60 },
    pit: { depth: 3.3, word: 'INTO THE VOID!', liquid: '#140c22', glow: '#2a1240', wall: '#3a3048', rim: '#6a5c82', bridge: '#8b5a2b' },
  },
  {
    id: 'bamboo', name: 'Bamboo Grove', accent: '#7bd389',
    bg: '#5f8f7a', fog: [18, 46], floor: '#4c6b3f', grid: ['#6c8f5a', '#5c7d4c'],
    hemi: ['#e8ffe0', '#2a3a20', 1.8], sun: ['#fff6d0', 2.6], rim: ['#b7ffcf', 0.5], glow: ['#d8ff9a', 8],
    sky: { color: '#fffbe0', r: 3, pos: [-10, 20, -55] }, gate: '#6f6f6a',
    ambient: { type: 'fireflies', color: '#e9ff8a', size: 0.1, count: 120 },
    pit: { liquid: '#2f7f86', wall: '#3d5a32', rim: '#8d8a80', bridge: '#9a6a36' },
  },
  {
    id: 'sakura', name: 'Sakura Sunset', accent: '#ff9ec7',
    bg: '#f0957a', fog: [22, 50], floor: '#7a4a5a', grid: ['#a0687a', '#8c5a6a'],
    hemi: ['#ffd6e6', '#4a2a30', 1.6], sun: ['#ffc890', 2.8], rim: ['#ff6f91', 0.9], glow: ['#ff9ec7', 10],
    sky: { color: '#ffb36b', r: 6, pos: [0, 9, -58] }, gate: '#d94f70',
    ambient: { type: 'petals', color: '#ffc4dc', size: 0.16, count: 220 },
    pit: { liquid: '#3d7fb0', wall: '#5a3440', rim: '#c9a0ae', bridge: '#c1272d', beam: '#5a1a1e' },
  },
  {
    id: 'frozen', name: 'Frozen Pantry', accent: '#8fd3ff',
    bg: '#9ec3e6', fog: [20, 48], floor: '#d9e6f2', grid: ['#a9c0d6', '#bfd2e4'],
    hemi: ['#ffffff', '#6f8fb0', 1.7], sun: ['#ffffff', 2.1], rim: ['#9fd8ff', 0.8], glow: ['#9fd8ff', 8],
    sky: { color: '#fff7d6', r: 3.5, pos: [-9, 19, -55] }, gate: '#7fc4ef',
    ambient: { type: 'snow', color: '#ffffff', size: 0.14, count: 320 },
    pit: { word: 'BRRR-SPLASH!', liquid: '#2f7fc0', glow: '#0a3a6a', wall: '#8fb4d6', rim: '#ffffff', bridge: '#a0b8cc', beam: '#5e7890' },
  },
  {
    id: 'volcano', name: 'Hot Sauce Volcano', accent: '#ff7a1a',
    bg: '#2a0b08', fog: [20, 46], floor: '#4a2a22', grid: ['#7a3020', '#5a2a1e'],
    hemi: ['#ffae7a', '#2a0c08', 1.8], sun: ['#ffc080', 2.3], rim: ['#ff3b1f', 1.2], glow: ['#ff5a1f', 26],
    sky: { color: '#ff5a1f', r: 2.5, pos: [-12, 14, -55] }, gate: '#1c1414',
    ambient: { type: 'embers', color: '#ff8a3c', size: 0.13, count: 200 },
    pit: { word: 'SIZZLE!', liquid: '#ff5a1f', glow: '#ff3b0a', wall: '#3a1a14', rim: '#1c1414', bridge: '#4a3a34', beam: '#1c1414' },
  },
  {
    id: 'canyon', name: 'Wasabi Canyon', accent: '#b5e655',
    bg: '#e0a96d', fog: [22, 54], floor: '#b9814f', grid: ['#cf9a62', '#a8733f'],
    hemi: ['#fff0d8', '#5a3a20', 1.7], sun: ['#ffe2b8', 2.7], rim: ['#b5e655', 0.5], glow: ['#ffcf7a', 6],
    sky: { color: '#fff4d6', r: 4, pos: [10, 18, -56] }, gate: '#3f8f5a',
    ambient: { type: 'dust', color: '#f6dcb4', size: 0.12, count: 140 },
    pit: { depth: 3.3, word: 'BYE-BYE!', liquid: '#2b3d22', glow: '#16240f', wall: '#7a4a2a', rim: '#d9a06a', bridge: '#9a6a36', beam: '#4a2e18' },
  },
  {
    id: 'market', name: 'Night Market', accent: '#ff7ac6',
    bg: '#111a3a', fog: [22, 50], floor: '#3c3752', grid: ['#5c5680', '#48435f'],
    hemi: ['#a9b8ff', '#2a1a30', 1.6], sun: ['#c9d6ff', 1.7], rim: ['#ff5fa2', 1.0], glow: ['#ff7ac6', 20],
    sky: { color: '#f6f1d1', r: 3, pos: [-10, 17, -55] }, gate: '#c1121f',
    ambient: { type: 'lanterns', color: '#ffb35c', size: 0.32, count: 45 },
    pit: { liquid: '#1f4f7a', glow: '#0c2a4a', wall: '#2c2840', rim: '#8a84a8', bridge: '#b5452a', beam: '#3a1a14' },
  },
  {
    // the scary one: a graveyard of mutant produce under a storm
    id: 'haunted', name: 'Haunted Patch', accent: '#9dff6a', weather: 'storm',
    bg: '#0b1310', fog: [22, 50], floor: '#2a2e26', grid: ['#3f4a36', '#323b2b'],
    hemi: ['#9fc3aa', '#2a1f24', 1.8], sun: ['#c8dce8', 1.9], rim: ['#7dff6a', 1.1], glow: ['#7dff6a', 16],
    sky: { color: '#d8f0c8', r: 5, pos: [-8, 15, -55] }, gate: '#2a2a24',
    ambient: { type: 'fireflies', color: '#9dff6a', size: 0.16, count: 70 },
    pit: { depth: 3.3, word: 'DEVOURED!', liquid: '#2a6a1a', glow: '#3aff2a', wall: '#2a2622', rim: '#5a5a50', bridge: '#4a3a2a', beam: '#1a1410' },
  },
  {
    id: 'swamp', name: 'Toxic Swamp', accent: '#c6ff3a', weather: 'rain',
    bg: '#18231b', fog: [22, 52], floor: '#2f3a28', grid: ['#4a5a36', '#3a4a2c'],
    hemi: ['#c8e6b0', '#2a2418', 1.9], sun: ['#f0ffd8', 2.0], rim: ['#c6ff3a', 0.9], glow: ['#9dff3a', 18],
    sky: { color: '#e8ffb0', r: 3.5, pos: [10, 16, -55] }, gate: '#3a3a20',
    ambient: { type: 'embers', color: '#b6ff3a', size: 0.14, count: 110 },
    pit: { liquid: '#5aff1a', glow: '#2a8a0a', wall: '#2a2a1a', rim: '#5a6040', bridge: '#6a5030', beam: '#2a2014' },
  },
];

export const themeFor = (worldIndex) => THEMES[worldIndex % THEMES.length];

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.8, ...extra });

function torii(color, capColor, emissive = null) {
  const g = new THREE.Group();
  const m = std(color, emissive ? { emissive, emissiveIntensity: 0.6 } : {});
  const cap = std(capColor);
  const post = new THREE.CylinderGeometry(0.35, 0.42, 7, 8);
  for (const x of [-4.5, 4.5]) { const p = new THREE.Mesh(post, m); p.position.set(x, 3.5, 0); p.castShadow = true; g.add(p); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(12, 0.6, 0.8), m); beam.position.y = 7.1; g.add(beam);
  const top = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.4, 1.1), cap); top.position.y = 7.6; g.add(top);
  const beam2 = new THREE.Mesh(new THREE.BoxGeometry(10, 0.4, 0.6), m); beam2.position.y = 5.8; g.add(beam2);
  return g;
}

/** Positions along both sides of the arena. */
function* sides(step = 5.5, zFrom = 2, zTo = -27, offset = 9.5) {
  for (let z = zFrom; z > zTo; z -= step) for (const x of [-offset, offset]) yield [x, z];
}

const rnd = (a, b) => a + Math.random() * (b - a);

const PROPS = {
  swamp(g, t) {
    { const gate = torii(t.gate, '#1a1a10', '#4a6a10'); gate.position.z = -25; g.add(gate); }
    const reed = std('#5a6a2a'), cap = std('#9dff3a', { emissive: '#6aff1a', emissiveIntensity: 1.3 });
    const stalk = std('#d8d0b0'), drum = std('#3a4a5a', { metalness: 0.5, roughness: 0.5 });
    const goo = std('#9dff3a', { emissive: '#5aff1a', emissiveIntensity: 1.2 });
    for (const [x, z] of sides(3.6, 3, -26, 9.5)) {
      // clumps of reeds
      for (let k = 0; k < 5; k++) {
        const r = new THREE.Mesh(new THREE.ConeGeometry(0.06, rnd(1.4, 2.6), 3), reed);
        r.position.set(x + rnd(-0.6, 0.6), 0.8, z + rnd(-0.6, 0.6)); r.rotation.set(rnd(-0.2, 0.2), 0, rnd(-0.3, 0.3)); g.add(r);
      }
    }
    for (const [x, z] of sides(6.5, 0, -26, 11.2)) {
      // giant glowing mushrooms
      const h = rnd(1.8, 3.2);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, h, 7), stalk); st.position.set(x, h / 2, z); g.add(st);
      const c = new THREE.Mesh(new THREE.SphereGeometry(rnd(0.8, 1.2), 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), cap); c.position.set(x, h, z); g.add(c);
      // leaking toxic drums
      const d = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.1, 10), drum);
      d.position.set(x - Math.sign(x) * 1.6, 0.55, z + 2); d.rotation.z = rnd(-0.2, 0.2); d.castShadow = true; g.add(d);
      const p = new THREE.Mesh(new THREE.CircleGeometry(0.8, 12), goo); p.rotation.x = -Math.PI / 2; p.position.set(d.position.x + 0.4, 0.03, d.position.z + 0.6); g.add(p);
    }
  },
  haunted(g, t) {
    // a crooked graveyard gate
    { const gate = torii(t.gate, '#141410'); gate.position.z = -25; gate.rotation.z = 0.04; g.add(gate); }
    const stone = std('#6b6e66'), moss = std('#3f5a2e'), bark = std('#1e1814');
    const glow = std('#ff8a1f', { emissive: '#ff6a00', emissiveIntensity: 1.8 });
    const pump = std('#d9661a');
    for (const [x, z] of sides(3.2, 3, -26, 9.4)) {
      // tilted gravestones
      const h = rnd(0.9, 1.5);
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.8, h, 0.22), stone);
      s.position.set(x + rnd(-0.5, 0.5), h / 2 - 0.1, z + rnd(-0.6, 0.6));
      s.rotation.set(rnd(-0.15, 0.15), rnd(-0.4, 0.4), rnd(-0.2, 0.2));
      s.castShadow = true; g.add(s);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.22, 10, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), stone);
      top.position.y = h / 2; s.add(top);
      if (Math.random() < 0.5) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.12, 0.24), moss); m.position.y = -h / 2 + 0.15; s.add(m); }
    }
    for (const [x, z] of sides(7, 0, -26, 11.5)) {
      // dead trees with twisted branches
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.4, 5, 6), bark); trunk.position.y = 2.5; trunk.rotation.z = rnd(-0.1, 0.1); tree.add(trunk);
      for (let k = 0; k < 5; k++) {
        const len = rnd(1.2, 2.4);
        const br = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.12, len, 5), bark);
        const a = rnd(0, Math.PI * 2), y = rnd(2.6, 4.8);
        br.position.set(Math.cos(a) * len * 0.4, y, Math.sin(a) * len * 0.4);
        br.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
        tree.add(br);
      }
      tree.position.set(x, 0, z);
      tree.traverse((o) => { o.castShadow = true; });
      g.add(tree);
      // glowing jack-o'-lanterns at the roots
      const j = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 7), pump); j.scale.y = 0.8;
      j.position.set(x - Math.sign(x) * 1.3, 0.34, z + 1.2); g.add(j);
      for (const ex of [-0.14, 0.14]) {
        const eye = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.14, 3), glow);
        eye.position.set(ex, 0.08, 0.38); eye.rotation.x = Math.PI / 2; j.add(eye);
      }
      const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.1), glow); mouth.position.set(0, -0.12, 0.37); j.add(mouth);
    }
    // a rusty iron fence far back
    const iron = std('#2a2824', { metalness: 0.5, roughness: 0.6 });
    for (let x = -14; x <= 14; x += 0.7) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 4), iron);
      bar.position.set(x, 1.2, -29); bar.rotation.z = rnd(-0.06, 0.06); g.add(bar);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 4), iron); tip.position.set(x, 2.5, -29); g.add(tip);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(28.5, 0.1, 0.1), iron); rail.position.set(0, 2.0, -29); g.add(rail);
  },
  dojo(g, t) {
    { const gate = torii(t.gate, '#2b2230'); gate.position.z = -25; g.add(gate); }
    const lan = std('#ffb35c', { emissive: '#ff8a1f', emissiveIntensity: 1.6 });
    const pole = std('#2f4a2a');
    for (const [x, z] of sides()) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3, 6), pole); p.position.set(x, 1.5, z); p.castShadow = true; g.add(p);
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.55), lan); l.position.set(x, 3.2, z); g.add(l);
    }
  },
  bamboo(g, t) {
    { const gate = torii(t.gate, '#4a4a45'); gate.position.z = -25; g.add(gate); }
    const mats = [std('#4f8a3c'), std('#3f7a30'), std('#6aa04f')];
    const node = std('#2f5a24');
    for (let i = 0; i < 70; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * rnd(9, 16), z = rnd(-34, 6), h = rnd(5, 11);
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, h, 6), mats[i % 3]);
      stalk.position.set(x, h / 2, z); stalk.rotation.z = rnd(-0.06, 0.06); stalk.castShadow = true; g.add(stalk);
      for (let y = 1; y < h; y += 1.4) {
        const n = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.08, 6), node); n.position.set(x, y, z); g.add(n);
      }
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.4, 4), mats[(i + 1) % 3]);
      leaf.position.set(x, h, z); leaf.rotation.z = side * 1.1; g.add(leaf);
    }
    const stone = std('#8d8a80');
    for (const [x, z] of sides(7, 1, -24, 8.6)) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 1.2, 6), stone); base.position.set(x, 0.6, z); g.add(base);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.45, 6), stone); roof.position.set(x, 1.6, z); g.add(roof);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.3, 0.35), std('#fff2a8', { emissive: '#ffe066', emissiveIntensity: 1.4 }));
      glow.position.set(x, 1.3, z); g.add(glow);
    }
  },
  sakura(g, t) {
    { const gate = torii(t.gate, '#3a1f28'); gate.position.z = -25; g.add(gate); }
    const trunk = std('#4a2a24');
    const blossoms = [std('#ffb7d0'), std('#ff9ec7'), std('#ffd1e3')];
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * rnd(9.5, 14), z = -28 + i * 2.2 + rnd(-1, 1);
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.35, 3.2, 6), trunk);
      tr.position.set(x, 1.6, z); tr.rotation.z = side * 0.15; tr.castShadow = true; g.add(tr);
      for (let k = 0; k < 5; k++) {
        const b = new THREE.Mesh(new THREE.IcosahedronGeometry(rnd(0.9, 1.6), 0), blossoms[k % 3]);
        b.position.set(x + rnd(-1.4, 1.4), 3.4 + rnd(0, 1.4), z + rnd(-1.2, 1.2)); b.castShadow = true; g.add(b);
      }
    }
    // distant hills
    const hill = std('#8a4a5f');
    for (let i = 0; i < 5; i++) {
      const h = new THREE.Mesh(new THREE.ConeGeometry(rnd(8, 14), rnd(6, 10), 6), hill);
      h.position.set(-24 + i * 12, 2, -48); g.add(h);
    }
  },
  frozen(g, t) {
    const ice = std(t.gate, { transparent: true, opacity: 0.8, emissive: '#3a8fd0', emissiveIntensity: 0.3, roughness: 0.2 });
    const gate = torii(t.gate, '#ffffff');
    gate.traverse((o) => { if (o.isMesh && o.material.color.getHexString() !== 'ffffff') o.material = ice; });
    gate.position.z = -25; g.add(gate);
    const snow = std('#ffffff', { roughness: 1 });
    const crystal = std('#bfe6ff', { transparent: true, opacity: 0.85, emissive: '#5ab4ff', emissiveIntensity: 0.35, roughness: 0.1 });
    for (let i = 0; i < 40; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * rnd(9, 16), z = rnd(-34, 6);
      if (i % 3 === 0) {
        const c = new THREE.Mesh(new THREE.OctahedronGeometry(rnd(0.6, 1.4), 0), crystal);
        c.scale.y = rnd(1.8, 3); c.position.set(x, c.scale.y * 0.6, z); c.rotation.y = rnd(0, 3); c.castShadow = true; g.add(c);
      } else {
        const m = new THREE.Mesh(new THREE.SphereGeometry(rnd(0.8, 2), 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), snow);
        m.position.set(x, 0, z); g.add(m);
      }
    }
    // frosty shelf walls in the distance (it's a giant pantry freezer)
    const shelf = std('#c7d8ea');
    for (let i = 0; i < 2; i++) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(40, 0.4, 3), shelf); sh.position.set(0, 2.5 + i * 3.5, -44); g.add(sh);
    }
  },
  volcano(g, t) {
    const obsidian = std('#1c1414', { emissive: '#ff3b1f', emissiveIntensity: 0.15 });
    const gate = torii('#1c1414', '#0d0a0a', '#ff3b1f');
    gate.position.z = -25; g.add(gate);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(18, 16, 9, 1, true), std('#2a1512'));
    cone.position.set(6, 6, -52); g.add(cone);
    const crater = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.5, 9), std('#ff5a1f', { emissive: '#ff5a1f', emissiveIntensity: 2 }));
    crater.position.set(6, 13.8, -52); g.add(crater);
    const lava = std('#ff5a1f', { emissive: '#ff4010', emissiveIntensity: 1.6 });
    for (const x of [-11, 11]) {
      const river = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 60), lava);
      river.rotation.x = -Math.PI / 2; river.position.set(x, 0.03, -12); g.add(river);
    }
    for (let i = 0; i < 30; i++) {
      const side = i % 2 ? 1 : -1;
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(rnd(0.5, 1.5), 0), obsidian);
      r.position.set(side * rnd(8.5, 15), rnd(0.2, 0.8), rnd(-34, 6)); r.rotation.set(rnd(0, 3), rnd(0, 3), 0); r.castShadow = true; g.add(r);
    }
  },
  canyon(g, t) {
    { const gate = torii(t.gate, '#24402f'); gate.position.z = -25; g.add(gate); }
    // layered sandstone mesas
    const bands = [std('#c27a45'), std('#a85f34'), std('#d99a5f')];
    for (let i = 0; i < 18; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * rnd(11, 19), z = -36 + i * 2.6 + rnd(-1, 1);
      let y = 0;
      const r = rnd(1.6, 3);
      for (let k = 0; k < 3; k++) {
        const h = rnd(1.2, 2.6);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r * (1 - k * 0.12), r * (1.05 - k * 0.1), h, 7), bands[(i + k) % 3]);
        m.position.set(x, y + h / 2, z); m.castShadow = true; g.add(m);
        y += h;
      }
    }
    // wasabi plants and boulders along the edge
    const leaf = std('#7cc242'), stone = std('#9a6a48');
    for (const [x, z] of sides(4.5, 3, -26, 9.2)) {
      for (let k = 0; k < 4; k++) {
        const l = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.2, 4), leaf);
        l.position.set(x + rnd(-0.3, 0.3), 0.55, z + rnd(-0.3, 0.3)); l.rotation.set(rnd(-0.5, 0.5), 0, rnd(-0.5, 0.5)); g.add(l);
      }
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(rnd(0.4, 0.8), 0), stone);
      b.position.set(x + Math.sign(x) * 1.2, 0.3, z + 1.5); b.castShadow = true; g.add(b);
    }
  },
  market(g, t) {
    { const gate = torii(t.gate, '#2b1a20'); gate.position.z = -25; g.add(gate); }
    // food stalls with striped awnings
    const wood = std('#5a3a24');
    const awn = [std('#e63946'), std('#f1faee'), std('#ffb703'), std('#3a86ff')];
    for (const [x, z] of sides(5, 1, -26, 11)) {
      const stall = new THREE.Group();
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 1.4), wood); counter.position.y = 0.55; stall.add(counter);
      for (const px of [-1.1, 1.1]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.12), wood); p.position.set(px, 1.3, 0.6); stall.add(p);
      }
      for (let k = 0; k < 4; k++) {
        const a = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 1.8), awn[(k + (z | 0)) & 1 ? 0 : 1 + (k % 3)]);
        a.position.set(-0.9 + k * 0.6, 2.6, 0.2); a.rotation.x = 0.25; stall.add(a);
      }
      const hang = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), std('#ff4d6d', { emissive: '#ff2a50', emissiveIntensity: 1.4 }));
      hang.scale.y = 1.3; hang.position.set(1.1, 2.2, 0.75); stall.add(hang);
      stall.position.set(x, 0, z); stall.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
      stall.traverse((o) => { o.castShadow = true; });
      g.add(stall);
    }
    // strings of glowing paper lanterns over the street
    const lan = [std('#ff4d6d', { emissive: '#ff2a50', emissiveIntensity: 1.4 }), std('#ffd166', { emissive: '#ffb703', emissiveIntensity: 1.4 })];
    // (kept high and far back so they never hide the monsters)
    for (const z of [-30, -22]) {
      for (let i = 0; i <= 14; i++) {
        const u = i / 14, x = -12 + u * 24, y = 9 - Math.sin(u * Math.PI) * 1.2;
        const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), lan[i % 2]);
        l.scale.y = 1.3; l.position.set(x, y, z); g.add(l);
      }
    }
  },
};

export function buildProps(theme) {
  const g = new THREE.Group();
  PROPS[theme.id](g, theme);
  // sky disc (moon / sun)
  const s = theme.sky;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(s.r, 32), new THREE.MeshBasicMaterial({ color: s.color, fog: false }));
  disc.position.set(...s.pos);
  g.add(disc);
  return g;
}

let dotTex = null;
/** Soft round sprite so particles aren't hard squares. */
function softDot() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.8)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}

/** Drifting ambient particles; returns { points, update(dt) }. */
export function buildAmbient(theme) {
  const a = theme.ambient;
  const n = a.count;
  const pos = new Float32Array(n * 3);
  const vel = [];
  const B = { x: 16, y0: 0, y1: 14, z0: -40, z1: 8 };
  const reset = (i, anywhere) => {
    pos[i * 3] = rnd(-B.x, B.x);
    pos[i * 3 + 1] = anywhere ? rnd(B.y0, B.y1) : a.type === 'embers' || a.type === 'lanterns' ? 0 : a.type === 'dust' ? rnd(0, 5) : B.y1;
    if (!anywhere && a.type === 'dust') pos[i * 3] = -B.x;
    pos[i * 3 + 2] = rnd(B.z0, B.z1);
  };
  for (let i = 0; i < n; i++) {
    reset(i, true);
    const v = a.type === 'snow' ? [rnd(-0.3, 0.3), rnd(-1.6, -0.8), rnd(-0.2, 0.2)]
      : a.type === 'dust' ? [rnd(0.8, 1.8), rnd(-0.15, 0.15), rnd(-0.2, 0.2)]
      : a.type === 'lanterns' ? [rnd(-0.15, 0.15), rnd(0.25, 0.6), rnd(-0.1, 0.1)]
      : a.type === 'petals' ? [rnd(0.3, 1), rnd(-1, -0.5), rnd(-0.3, 0.3)]
        : a.type === 'embers' ? [rnd(-0.3, 0.3), rnd(1, 2.4), rnd(-0.2, 0.2)]
          : [rnd(-0.4, 0.4), rnd(-0.2, 0.2), rnd(-0.4, 0.4)];
    vel.push(v);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: a.color, size: a.size * 1.3, transparent: true, opacity: 0.9, depthWrite: false, map: softDot(),
    blending: a.type === 'snow' || a.type === 'petals' || a.type === 'dust' ? THREE.NormalBlending : THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geom, mat);
  points.frustumCulled = false;
  let t = 0;
  return {
    points,
    update(dt) {
      t += dt;
      for (let i = 0; i < n; i++) {
        const v = vel[i];
        const sway = a.type === 'petals' || a.type === 'fireflies' ? Math.sin(t * 1.5 + i) * 0.6 : 0;
        pos[i * 3] += (v[0] + sway) * dt;
        pos[i * 3 + 1] += v[1] * dt;
        pos[i * 3 + 2] += v[2] * dt;
        const y = pos[i * 3 + 1];
        if (y < 0 || y > B.y1 || Math.abs(pos[i * 3]) > B.x + 2) reset(i, a.type === 'fireflies');
        if (a.type === 'lanterns' && y > B.y1 - 0.5) reset(i, false);
      }
      if (a.type === 'fireflies') mat.opacity = 0.6 + 0.35 * Math.sin(t * 3);
      geom.attributes.position.needsUpdate = true;
    },
  };
}
