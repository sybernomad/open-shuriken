// 3D world: renderer, fixed elevated perspective camera, lights, arena.
import * as THREE from 'three';
import { makeWeather } from './weather.js';
import { THEMES, buildProps, buildAmbient } from './themes.js';

export const PLAYER_POS = new THREE.Vector3(0, 0, 5.5);
export const HAND_POS = new THREE.Vector3(0.25, 1.75, 5.1);
export const DANGER_Z = 3.2;   // enemies reaching this line hurt you
export const SPAWN_Z = -24;
export const ARENA_HALF_W = 8;

export class World {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();

    // Fixed camera: elevated, behind the ninja, looking down the arena.
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120);
    this.camera.position.set(0, 8.2, 11.5);
    this.camTarget = new THREE.Vector3(0, 0.2, -7);
    this.camera.lookAt(this.camTarget);
    this.camBase = this.camera.position.clone();
    this.shake = 0;

    this.buildLights();
    this.buildArena();
    this.props = null;
    this.ambient = null;
    this.applyTheme(THEMES[0]);
    this.resize();
  }

  buildLights() {
    const s = this.scene;
    this.hemi = new THREE.HemisphereLight('#c9b8ff', '#3a2a1c', 1.5);
    s.add(this.hemi);
    const sun = new THREE.DirectionalLight('#fff1d6', 2.2);
    sun.position.set(-6, 14, 6);
    sun.target.position.set(0, 0, -8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const c = sun.shadow.camera;
    c.left = -12; c.right = 12; c.top = 22; c.bottom = -14; c.near = 1; c.far = 50;
    sun.shadow.bias = -0.0008;
    s.add(sun, sun.target);
    this.sun = sun;
    this.rim = new THREE.DirectionalLight('#ff6fa8', 0.7);
    this.rim.position.set(6, 5, -20);
    s.add(this.rim);
    this.glows = [new THREE.PointLight('#ff9a3c', 18, 16, 1.6), new THREE.PointLight('#ff9a3c', 18, 16, 1.6)];
    this.glows[0].position.set(-ARENA_HALF_W, 3, -4);
    this.glows[1].position.set(ARENA_HALF_W, 3, -14);
    s.add(...this.glows);
  }

  buildArena() {
    const s = this.scene;
    // the floor is built from tiles so chasms can leave real holes in it
    this.floorMat = new THREE.MeshStandardMaterial({ color: '#463c57', roughness: 0.95 });
    this.floor = new THREE.Group();
    s.add(this.floor);
    this.pits = [];
    this.buildFloor();

    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA_HALF_W * 2.4, 0.25),
      new THREE.MeshBasicMaterial({ color: '#ff3355', transparent: true, opacity: 0.8 }),
    );
    line.rotation.x = -Math.PI / 2;
    line.position.set(0, 0.025, DANGER_Z);
    s.add(line);
    this.dangerLine = line;
  }

  /** Start (or stop, with null) a weather effect; see weather.js. */
  setWeather(kind, onThunder) {
    if (this.weather?.kind === kind) return;
    this.weather?.dispose();
    this.weather = makeWeather(kind, this, onThunder);
    if (this.weather) this.scene.add(this.weather.object);
  }

  /** Re-skin the arena: sky, fog, floor, grid, lights, scenery and ambient particles. */
  applyTheme(t) {
    if (this.theme === t) return;
    // weather remembers the old theme's sky; put it back before swapping themes
    this.weather?.dispose();
    this.weather = null;
    this.theme = t;
    const s = this.scene;
    s.background = new THREE.Color(t.bg);
    s.fog = new THREE.Fog(t.bg, t.fog[0], t.fog[1]);
    this.floorMat.color.set(t.floor);
    this.buildGrid();
    this.hemi.color.set(t.hemi[0]); this.hemi.groundColor.set(t.hemi[1]); this.hemi.intensity = t.hemi[2];
    this.sun.color.set(t.sun[0]); this.sun.intensity = t.sun[1];
    this.rim.color.set(t.rim[0]); this.rim.intensity = t.rim[1];
    for (const g of this.glows) { g.color.set(t.glow[0]); g.intensity = t.glow[1]; }
    if (this.props) {
      s.remove(this.props);
      this.props.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    }
    this.props = buildProps(t);
    s.add(this.props);
    if (this.ambient) { s.remove(this.ambient.points); this.ambient.points.geometry.dispose(); }
    this.ambient = buildAmbient(t);
    s.add(this.ambient.points);
    this.hidePropsOverPits();
    this.setShadows(this.shadows ?? true);
  }

  /** Cut holes for chasms: pits = [{ x0, x1, z0, z1 }]. */
  setPits(pits) {
    const key = JSON.stringify(pits);
    if (key === this.pitKey) return;
    this.pitKey = key;
    this.pits = pits;
    this.buildFloor();
    this.buildGrid();
    this.hidePropsOverPits();
  }

  /** Floor = full-width strips between pits, plus side pieces beside each pit. */
  buildFloor() {
    for (const m of [...this.floor.children]) { m.geometry.dispose(); this.floor.remove(m); }
    const X0 = -40, X1 = 40, Z0 = -59, Z1 = 31;
    const tile = (x0, x1, z0, z1) => {
      if (x1 - x0 < 1e-3 || z1 - z0 < 1e-3) return;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), this.floorMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
      m.receiveShadow = true;
      this.floor.add(m);
    };
    const pits = [...this.pits].sort((a, b) => a.z0 - b.z0);
    let z = Z0;
    for (const p of pits) {
      tile(X0, X1, z, p.z0);
      tile(X0, p.x0, p.z0, p.z1);
      tile(p.x1, X1, p.z0, p.z1);
      z = p.z1;
    }
    tile(X0, X1, z, Z1);
  }

  /** Floor grid lines, skipping over any pits. */
  buildGrid() {
    const t = this.theme;
    if (!t) return;
    if (this.grid) { this.scene.remove(this.grid); this.grid.geometry.dispose(); this.grid.material.dispose(); }
    const pts = [], cols = [];
    const c0 = new THREE.Color(t.grid[0]), c1 = new THREE.Color(t.grid[1]);
    const seg = (x0, z0, x1, z1, c) => { pts.push(x0, 0.012, z0, x1, 0.012, z1); cols.push(c.r, c.g, c.b, c.r, c.g, c.b); };
    // split a line along one axis around the pits it crosses
    const cut = (from, to, holes) => {
      let parts = [[from, to]];
      for (const [h0, h1] of holes) {
        parts = parts.flatMap(([a, b]) => (h1 <= a || h0 >= b ? [[a, b]] : [[a, h0], [h1, b]].filter(([u, v]) => v - u > 1e-3)));
      }
      return parts;
    };
    const step = 80 / 54;
    for (let i = 0; i <= 54; i++) {
      const v = -40 + i * step;
      const c = Math.abs(v) < 1e-6 ? c0 : c1;
      // line of constant x, running along z
      const zHoles = this.pits.filter((p) => v > p.x0 && v < p.x1).map((p) => [p.z0, p.z1]);
      for (const [a, b] of cut(-54, 26, zHoles)) seg(v, a, v, b, c);
      // line of constant z, running along x
      const z = -14 + v;
      const xHoles = this.pits.filter((p) => z > p.z0 && z < p.z1).map((p) => [p.x0, p.x1]);
      for (const [a, b] of cut(-40, 40, xHoles)) seg(a, z, b, z, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    this.grid = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true }));
    this.scene.add(this.grid);
  }

  /** Scenery that would stand over a hole is hidden for this level. */
  hidePropsOverPits() {
    if (!this.props) return;
    const v = new THREE.Vector3();
    for (const o of this.props.children) {
      o.getWorldPosition(v);
      o.visible = !this.pits.some((p) => v.x > p.x0 - 0.8 && v.x < p.x1 + 0.8 && v.z > p.z0 - 0.8 && v.z < p.z1 + 0.8 && v.y < 3);
    }
  }

  setShadows(on) {
    this.shadows = on;
    this.renderer.shadowMap.enabled = on;
    this.sun.castShadow = on;
    this.scene.traverse((o) => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.needsUpdate = true;
    });
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = w + 'px';
    this.renderer.domElement.style.height = h + 'px';
    const aspect = w / h;
    this.camera.aspect = aspect;
    // keep a minimum horizontal field of view so portrait phones see the whole arena
    const minHFov = THREE.MathUtils.degToRad(46);
    const vFov = 2 * Math.atan(Math.tan(minHFov / 2) / aspect);
    this.camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(vFov), 50, 84);
    // portrait: pull the camera a bit higher so more of the approach is visible
    const portrait = aspect < 0.8;
    this.camBase.set(0, portrait ? 8.6 : 8.2, portrait ? 10.8 : 11.5);
    this.camTarget.set(0, 0.2, portrait ? -8 : -7);
    this.camera.position.copy(this.camBase);
    this.camera.lookAt(this.camTarget);
    this.camera.updateProjectionMatrix();
    this.width = w; this.height = h;
  }

  addShake(n) { this.shake = Math.max(this.shake, n); }

  update(dt, time) {
    this.shake = Math.max(0, this.shake - dt * 2.5);
    const s = this.shake * this.shake * 0.35;
    this.camera.position.set(
      this.camBase.x + (Math.random() - 0.5) * s,
      this.camBase.y + (Math.random() - 0.5) * s,
      this.camBase.z,
    );
    this.camera.lookAt(this.camTarget);
    this.dangerLine.material.opacity = 0.55 + 0.3 * Math.sin(time * 5);
    this.ambient?.update(dt);
    this.weather?.update(dt);
  }

  render() { this.renderer.render(this.scene, this.camera); }

  /** Screen pixel -> normalized device coords. */
  ndc(x, y) { return new THREE.Vector2((x / this.width) * 2 - 1, -(y / this.height) * 2 + 1); }

  /** World point -> screen pixels (for 2D overlay). */
  toScreen(v) {
    const p = v.clone().project(this.camera);
    return { x: (p.x + 1) / 2 * this.width, y: (1 - p.y) / 2 * this.height, behind: p.z > 1 };
  }
}
