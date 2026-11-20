// 3D world: renderer, fixed elevated perspective camera, lights, arena.
import * as THREE from 'three';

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
    this.scene.background = new THREE.Color('#1a1528');
    this.scene.fog = new THREE.Fog('#1a1528', 26, 52);

    // Fixed camera: elevated, behind the ninja, looking down the arena.
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120);
    this.camera.position.set(0, 8.2, 11.5);
    this.camTarget = new THREE.Vector3(0, 0.2, -7);
    this.camera.lookAt(this.camTarget);
    this.camBase = this.camera.position.clone();
    this.shake = 0;

    this.buildLights();
    this.buildArena();
    this.resize();
  }

  buildLights() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight('#c9b8ff', '#3a2a1c', 1.5));
    const sun = new THREE.DirectionalLight('#fff1d6', 2.2);
    sun.position.set(-6, 14, 6);
    sun.target.position.set(0, 0, -8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const c = sun.shadow.camera;
    c.left = -12; c.right = 12; c.top = 22; c.bottom = -14; c.near = 1; c.far = 50;
    sun.shadow.bias = -0.0008;
    s.add(sun, sun.target);
    const rim = new THREE.DirectionalLight('#ff6fa8', 0.7);
    rim.position.set(6, 5, -20);
    s.add(rim);
  }

  buildArena() {
    const s = this.scene;
    // floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 80),
      new THREE.MeshStandardMaterial({ color: '#463c57', roughness: 0.95 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = -12;
    floor.receiveShadow = true;
    s.add(floor);
    const grid = new THREE.GridHelper(60, 40, '#6a5c82', '#54496a');
    grid.position.set(0, 0.01, -12);
    s.add(grid);

    // danger line
    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(ARENA_HALF_W * 2.4, 0.25),
      new THREE.MeshBasicMaterial({ color: '#ff3355', transparent: true, opacity: 0.8 }),
    );
    line.rotation.x = -Math.PI / 2;
    line.position.set(0, 0.02, DANGER_Z);
    s.add(line);
    this.dangerLine = line;

    const wood = new THREE.MeshStandardMaterial({ color: '#7a1f2b', flatShading: true });
    const dark = new THREE.MeshStandardMaterial({ color: '#2b2230', flatShading: true });
    // torii gate at the spawn end
    const torii = new THREE.Group();
    const post = new THREE.CylinderGeometry(0.35, 0.42, 7, 8);
    for (const x of [-4.5, 4.5]) {
      const p = new THREE.Mesh(post, wood); p.position.set(x, 3.5, 0); p.castShadow = true; torii.add(p);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(12, 0.6, 0.8), wood); beam.position.y = 7.1; torii.add(beam);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.4, 1.1), dark); cap.position.y = 7.6; torii.add(cap);
    const beam2 = new THREE.Mesh(new THREE.BoxGeometry(10, 0.4, 0.6), wood); beam2.position.y = 5.8; torii.add(beam2);
    torii.position.z = SPAWN_Z - 1;
    s.add(torii);

    // side lanterns + bamboo posts
    const lanternMat = new THREE.MeshStandardMaterial({ color: '#ffb35c', emissive: '#ff8a1f', emissiveIntensity: 1.6 });
    const poleMat = new THREE.MeshStandardMaterial({ color: '#2f4a2a', flatShading: true });
    for (let z = 2; z > -26; z -= 5.5) {
      for (const x of [-ARENA_HALF_W - 1.5, ARENA_HALF_W + 1.5]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3, 6), poleMat);
        pole.position.set(x, 1.5, z); pole.castShadow = true; s.add(pole);
        const lan = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.55), lanternMat);
        lan.position.set(x, 3.2, z); s.add(lan);
      }
    }
    const glowL = new THREE.PointLight('#ff9a3c', 18, 16, 1.6); glowL.position.set(-ARENA_HALF_W, 3, -4); s.add(glowL);
    const glowR = new THREE.PointLight('#ff9a3c', 18, 16, 1.6); glowR.position.set(ARENA_HALF_W, 3, -14); s.add(glowR);

    // moon
    const moon = new THREE.Mesh(new THREE.CircleGeometry(4, 32), new THREE.MeshBasicMaterial({ color: '#ffe6b3', fog: false }));
    moon.position.set(9, 16, -55);
    s.add(moon);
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
