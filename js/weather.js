// Weather: rain, thunderstorms (rain + lightning), blizzards, sandstorms and thick fog.
// A level can ask for weather (level.weather); otherwise its world's theme may have one.
// makeWeather(kind, world) returns { object, update(dt), dispose() } or null.
import * as THREE from 'three';

const rnd = (a, b) => a + Math.random() * (b - a);
const B = { x: 18, y1: 16, z0: -42, z1: 8 };

/** Falling streaks (rain) or flakes/grains blown sideways (blizzard, sandstorm). */
function streaks({ count, color, len, fall, wind, opacity, width = 1 }) {
  const pos = new Float32Array(count * 6);
  const head = new Float32Array(count * 3);
  const speed = new Float32Array(count);
  const set = (i, anywhere) => {
    head[i * 3] = rnd(-B.x, B.x);
    head[i * 3 + 1] = anywhere ? rnd(0, B.y1) : B.y1 + rnd(0, 3);
    head[i * 3 + 2] = rnd(B.z0, B.z1);
    speed[i] = rnd(0.8, 1.2);
  };
  for (let i = 0; i < count; i++) set(i, true);
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false, linewidth: width });
  const lines = new THREE.LineSegments(geom, mat);
  lines.frustumCulled = false;
  const dir = new THREE.Vector3(wind, -fall, 0).normalize();
  return {
    object: lines,
    update(dt, gust = 0) {
      for (let i = 0; i < count; i++) {
        const k = speed[i];
        head[i * 3] += (wind + gust) * k * dt;
        head[i * 3 + 1] -= fall * k * dt;
        if (head[i * 3 + 1] < 0 || Math.abs(head[i * 3]) > B.x + 4) {
          set(i, false);
          if (wind + gust > 2) head[i * 3] = rnd(-B.x - 4, B.x);
        }
        const x = head[i * 3], y = head[i * 3 + 1], z = head[i * 3 + 2];
        pos.set([x, y, z, x - dir.x * len, y - dir.y * len, z], i * 6);
      }
      geom.attributes.position.needsUpdate = true;
    },
    dispose() { geom.dispose(); mat.dispose(); },
  };
}

/** Splash rings where raindrops hit the ground. */
function splashes(count) {
  const g = new THREE.RingGeometry(0.05, 0.1, 10).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ color: '#cfe3ff', transparent: true, opacity: 0.5, depthWrite: false });
  const mesh = new THREE.InstancedMesh(g, mat, count);
  mesh.frustumCulled = false;
  const age = new Float32Array(count).map(() => Math.random());
  const at = [];
  for (let i = 0; i < count; i++) at.push(new THREE.Vector3(rnd(-10, 10), 0.03, rnd(-28, 6)));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  return {
    object: mesh,
    update(dt) {
      for (let i = 0; i < count; i++) {
        age[i] += dt * 2.5;
        if (age[i] > 1) { age[i] = 0; at[i].set(rnd(-10, 10), 0.03, rnd(-28, 6)); }
        const s = 0.3 + age[i] * 2.2;
        m.compose(at[i], q, sc.set(s, 1, s));
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mat.opacity = 0.45;
    },
    dispose() { g.dispose(); mat.dispose(); },
  };
}

export const WEATHER_NAMES = { rain: 'Rain', storm: 'Thunderstorm', blizzard: 'Blizzard', sandstorm: 'Sandstorm', fog: 'Thick fog', ashfall: 'Ashfall' };

/**
 * @param kind  'rain' | 'storm' | 'blizzard' | 'sandstorm' | 'fog' | 'ashfall'
 * @param world the World (for lights, fog and background during lightning / fog)
 * @param onThunder called when lightning strikes (for sound)
 */
export function makeWeather(kind, world, onThunder = () => {}) {
  if (!kind) return null;
  const group = new THREE.Group();
  const parts = [];
  const add = (p) => { parts.push(p); group.add(p.object); return p; };
  const scene = world.scene;
  const baseFog = scene.fog ? [scene.fog.near, scene.fog.far] : null;
  const baseBg = scene.background?.clone();
  const baseHemi = world.hemi.intensity;
  const fogTo = (near, far) => { if (scene.fog) { scene.fog.near = near; scene.fog.far = far; } };

  if (kind === 'rain' || kind === 'storm') {
    add(streaks({ count: kind === 'storm' ? 900 : 550, color: '#a9c4ff', len: 0.9, fall: 22, wind: kind === 'storm' ? 4 : 1.5, opacity: 0.45 }));
    add(splashes(kind === 'storm' ? 70 : 45));
    if (baseFog) fogTo(baseFog[0] * 0.9, baseFog[1] * 0.95);
  } else if (kind === 'blizzard') {
    add(streaks({ count: 1100, color: '#ffffff', len: 0.25, fall: 5, wind: 9, opacity: 0.85 }));
    if (baseFog) fogTo(baseFog[0] * 0.7, baseFog[1] * 0.82);
  } else if (kind === 'sandstorm') {
    add(streaks({ count: 1000, color: '#e8c48a', len: 0.35, fall: 1.2, wind: 13, opacity: 0.7 }));
    if (baseFog) fogTo(baseFog[0] * 0.65, baseFog[1] * 0.8);
  } else if (kind === 'ashfall') {
    add(streaks({ count: 600, color: '#5a5048', len: 0.12, fall: 1.6, wind: 0.8, opacity: 0.8 }));
    if (baseFog) fogTo(baseFog[0] * 0.75, baseFog[1] * 0.85);
  } else if (kind === 'fog') {
    if (baseFog) fogTo(12, 40);
  }

  // lightning: a bright double flash, then thunder
  let next = rnd(3, 7), flash = 0, t = 0, gust = 0, gustT = 0;
  return {
    kind,
    object: group,
    update(dt) {
      t += dt;
      // gusts make the wind ebb and swell
      gustT -= dt;
      if (gustT <= 0) { gustT = rnd(1.5, 4); gust = kind === 'blizzard' || kind === 'sandstorm' ? rnd(-3, 5) : rnd(-1, 2); }
      for (const p of parts) p.update(dt, gust);
      if (kind !== 'storm') return;
      next -= dt;
      if (next <= 0) {
        next = rnd(4, 9);
        flash = 1;
        setTimeout(() => onThunder(), rnd(150, 700));
      }
      if (flash > 0) {
        flash = Math.max(0, flash - dt * 3);
        // two quick pulses
        const k = flash > 0.66 ? 1 : flash > 0.45 ? 0.2 : flash > 0.3 ? 0.8 : flash * 1.5;
        world.hemi.intensity = baseHemi + k * 4;
        if (baseBg) scene.background.copy(baseBg).lerp(new THREE.Color('#dfe6ff'), k * 0.6);
        if (scene.fog && baseBg) scene.fog.color.copy(scene.background);
      } else {
        world.hemi.intensity = baseHemi;
        if (baseBg) { scene.background.copy(baseBg); if (scene.fog) scene.fog.color.copy(baseBg); }
      }
    },
    dispose() {
      for (const p of parts) p.dispose();
      group.removeFromParent();
      world.hemi.intensity = baseHemi;
      if (baseBg) { scene.background.copy(baseBg); if (scene.fog) scene.fog.color.copy(baseBg); }
      if (baseFog) fogTo(...baseFog);
    },
  };
}
