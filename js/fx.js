// VFX: instanced juice/spark particles, floor splats, slash flashes,
// plus a 2D overlay for floating text and the swipe trail.
import * as THREE from 'three';

const MAX_P = 600;
const MAX_SPLATS = 220;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

export class FX {
  constructor(scene, world, overlay) {
    this.scene = scene;
    this.world = world;
    this.overlay = overlay;
    this.octx = overlay.getContext('2d');

    // particles
    this.pMesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
      MAX_P,
    );
    this.pMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.pMesh.frustumCulled = false;
    this.particles = [];
    for (let i = 0; i < MAX_P; i++) {
      this.particles.push({ alive: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, t: 0, size: 0.1, grav: 16, splat: false, color: '#fff' });
      _m.makeScale(0, 0, 0);
      this.pMesh.setMatrixAt(i, _m);
      this.pMesh.setColorAt(i, _c.set('#fff'));
    }
    this.pNext = 0;
    scene.add(this.pMesh);

    // floor splats
    this.sMesh = new THREE.InstancedMesh(
      new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false }),
      MAX_SPLATS,
    );
    this.sMesh.frustumCulled = false;
    for (let i = 0; i < MAX_SPLATS; i++) {
      _m.makeScale(0, 0, 0);
      this.sMesh.setMatrixAt(i, _m);
      this.sMesh.setColorAt(i, _c.set('#fff'));
    }
    this.sNext = 0;
    scene.add(this.sMesh);

    // slash flashes
    this.flashes = [];
    this.flashGeom = new THREE.PlaneGeometry(1, 1);

    this.texts = [];
    this.trail = [];
  }

  clear() {
    for (const p of this.particles) p.alive = false;
    for (let i = 0; i < MAX_SPLATS; i++) { _m.makeScale(0, 0, 0); this.sMesh.setMatrixAt(i, _m); }
    this.sMesh.instanceMatrix.needsUpdate = true;
    for (const f of this.flashes) this.scene.remove(f.mesh);
    this.flashes.length = 0;
    this.texts.length = 0;
  }

  emit(pos, vel, color, size, life, grav = 16, splat = true) {
    const idx = this.pNext;
    const p = this.particles[idx];
    this.pNext = (idx + 1) % MAX_P;
    p.alive = true; p.pos.copy(pos); p.vel.copy(vel); p.color = color;
    p.size = size; p.life = life; p.t = 0; p.grav = grav; p.splat = splat;
    this.pMesh.setColorAt(idx, _c.set(color));
    this.pMesh.instanceColor.needsUpdate = true;
  }

  /** Juice burst roughly along `dir` (world vector) */
  juice(pos, color, count, dir = null, speed = 6) {
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).normalize();
      if (dir) v.addScaledVector(dir, 1.2).normalize();
      v.multiplyScalar(speed * (0.3 + Math.random() * 0.8));
      v.y += 2;
      this.emit(pos, v, color, 0.05 + Math.random() * 0.09, 0.6 + Math.random() * 0.6);
    }
  }

  drop(pos, color) {
    this.emit(pos, new THREE.Vector3((Math.random() - 0.5) * 0.6, -0.5, (Math.random() - 0.5) * 0.6), color, 0.05, 0.8);
  }

  sparks(pos, normal, count = 12) {
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().add(normal).normalize();
      v.multiplyScalar(5 + Math.random() * 7);
      this.emit(pos, v, '#ffe8a3', 0.03 + Math.random() * 0.03, 0.2 + Math.random() * 0.2, 6, false);
    }
  }

  chips(pos, color = '#a0703c', count = 10) {
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3((Math.random() - 0.5) * 5, 2 + Math.random() * 4, (Math.random() - 0.5) * 5);
      this.emit(pos, v, color, 0.06 + Math.random() * 0.06, 0.6 + Math.random() * 0.4, 16, false);
    }
  }

  splat(pos, color, size = 0.5) {
    if (this.isPit?.(pos.x, pos.z)) return;
    const i = this.sNext;
    this.sNext = (this.sNext + 1) % MAX_SPLATS;
    _p.set(pos.x, 0.015 + (i % 7) * 0.001, pos.z);
    _q.setFromAxisAngle(UP, Math.random() * Math.PI);
    _s.set(size * (0.8 + Math.random() * 0.5), 1, size * (0.6 + Math.random() * 0.5));
    _m.compose(_p, _q, _s);
    this.sMesh.setMatrixAt(i, _m);
    this.sMesh.setColorAt(i, _c.set(color));
    this.sMesh.instanceMatrix.needsUpdate = true;
    this.sMesh.instanceColor.needsUpdate = true;
  }

  /** Bright blade-shaped flash lying in the cut plane. */
  slash(pos, dir, planeNormal, len = 3) {
    const mat = new THREE.MeshBasicMaterial({
      color: '#ffffff', transparent: true, opacity: 1, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.flashGeom, mat);
    // basis: x = dir, z = plane normal, y = in-plane perpendicular
    const x = dir.clone().normalize();
    const z = planeNormal.clone().normalize();
    const y = new THREE.Vector3().crossVectors(z, x).normalize();
    mesh.matrix.makeBasis(x, y, z);
    mesh.quaternion.setFromRotationMatrix(mesh.matrix);
    mesh.position.copy(pos);
    mesh.scale.set(len, 0.12, 1);
    this.scene.add(mesh);
    this.flashes.push({ mesh, t: 0, life: 0.25, len });
  }

  text(pos, str, color = '#fff', size = 30) {
    this.texts.push({ pos: pos.clone(), str, color, size, t: 0, life: 1.1, screen: false });
  }

  screenText(x, y, str, color = '#ffd166', size = 44) {
    this.texts.push({ x, y, str, color, size, t: 0, life: 1.2, screen: true });
  }

  setTrail(points) { this.trail = points; }

  update(dt) {
    let dirty = false;
    for (let i = 0; i < MAX_P; i++) {
      const p = this.particles[i];
      if (!p.alive) continue;
      dirty = true;
      p.t += dt;
      p.vel.y -= p.grav * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y <= 0.02) {
        // over a chasm the drops keep falling to the bottom
        const pit = this.isPit?.(p.pos.x, p.pos.z);
        if (!pit || p.pos.y < -3.2) {
          if (!pit && p.splat && Math.random() < 0.5) this.splat(p.pos, p.color, 0.08 + p.size * 1.5);
          p.alive = false;
        }
      }
      if (p.t >= p.life) p.alive = false;
      const k = p.alive ? p.size * (1 - 0.5 * (p.t / p.life)) : 0;
      _m.makeScale(k, k, k).setPosition(p.pos);
      this.pMesh.setMatrixAt(i, _m);
    }
    if (dirty) this.pMesh.instanceMatrix.needsUpdate = true;

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.t += dt;
      const k = 1 - f.t / f.life;
      f.mesh.material.opacity = Math.max(0, k);
      f.mesh.scale.set(f.len * (1 + (1 - k) * 0.6), 0.14 * k + 0.01, 1);
      if (f.t >= f.life) { this.scene.remove(f.mesh); f.mesh.material.dispose(); this.flashes.splice(i, 1); }
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.t += dt;
      if (t.t >= t.life) this.texts.splice(i, 1);
    }
  }

  /** Draw the 2D overlay (call after 3D render). */
  drawOverlay(aim, blades = []) {
    const ctx = this.octx;
    const dpr = this.overlay.width / this.world.width;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.world.width, this.world.height);

    // blade motion trails
    ctx.lineCap = 'round';
    for (const b of blades) {
      if (b.trail.length < 2 || b.state === 'stuck') continue;
      const pts = b.trail.map((p) => this.world.toScreen(p));
      for (let i = 1; i < pts.length; i++) {
        const k = i / pts.length;
        // glowing blue streak: wide soft outer glow, bright core
        ctx.beginPath(); ctx.moveTo(pts[i - 1].x, pts[i - 1].y); ctx.lineTo(pts[i].x, pts[i].y);
        if (b.cutting) {
          ctx.strokeStyle = `rgba(40,140,255,${0.28 * k})`; ctx.lineWidth = 6 + 14 * k; ctx.stroke();
          ctx.strokeStyle = `rgba(190,230,255,${0.75 * k})`; ctx.lineWidth = 1.5 + 4 * k; ctx.stroke();
        } else {
          ctx.strokeStyle = `rgba(110,170,230,${0.3 * k})`; ctx.lineWidth = 2 + 6 * k; ctx.stroke();
        }
      }
    }

    // swipe trail
    if (this.trail.length > 1) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const [w, a] of [[14, 0.15], [6, 0.6], [2, 1]]) {
        ctx.strokeStyle = `rgba(255,255,255,${a})`;
        ctx.lineWidth = w;
        ctx.beginPath();
        this.trail.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
      }
    }

    // target reticle
    if (aim && aim.screen) {
      const { x, y } = aim.screen;
      ctx.strokeStyle = aim.lock ? '#ff4d6d' : 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, 16, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      // cut-angle indicator
      const a = aim.angle;
      ctx.moveTo(x - Math.cos(a) * 30, y - Math.sin(a) * 30);
      ctx.lineTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30);
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of this.texts) {
      let x, y;
      if (t.screen) { x = t.x; y = t.y - t.t * 30; } else {
        const s = this.world.toScreen(t.pos);
        if (s.behind) continue;
        x = s.x; y = s.y - t.t * 50;
      }
      const k = 1 - t.t / t.life;
      const pop = t.t < 0.12 ? 0.6 + (t.t / 0.12) * 0.5 : 1.1 - Math.min(0.1, t.t - 0.12);
      ctx.globalAlpha = Math.min(1, k * 2);
      ctx.font = `900 ${Math.round(t.size * pop)}px "Trebuchet MS", system-ui, sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.8)';
      ctx.strokeText(t.str, x, y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, x, y);
    }
    ctx.globalAlpha = 1;
  }
}
