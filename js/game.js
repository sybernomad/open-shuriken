// Game State / Level Manager.
// Maps 2D swipes into 3D throws, applies hit / cut / dismember rules,
// spawns waves, tracks hearts, score, combos and success / failure.
import * as THREE from 'three';
import { World, PLAYER_POS, HAND_POS, DANGER_Z, SPAWN_Z } from './world.js';
import { Enemy } from './enemies.js';
import { Blade, launchVelocity, stepBlade } from './blades.js';
import { Debris } from './debris.js';
import { FX } from './fx.js';
import { LEVELS } from './levels.js';

const UP = new THREE.Vector3(0, 1, 0);
const AIM_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.1); // y = 1.1 (torso height)
export const MAX_HEARTS = 3;

export class Game {
  constructor(canvas, overlay, audio) {
    this.world = new World(canvas);
    this.scene = this.world.scene;
    this.overlay = overlay;
    this.audio = audio;
    this.fx = new FX(this.scene, this.world, overlay);
    this.debris = new Debris(this.scene, this.fx);
    this.enemies = [];
    this.blades = [];
    this.obstacles = [];
    this.state = 'idle'; // idle | play | paused | won | lost
    this.aim = null;
    this.time = 0;
    this.slowmo = 0;
    this.listeners = {};
    this.ray = new THREE.Raycaster();
    this.player = this.buildNinja();
    this.scene.add(this.player.group);
    this.resize();
  }

  on(evt, fn) { this.listeners[evt] = fn; }
  emit(evt, ...a) { this.listeners[evt]?.(...a); }

  resize() {
    this.world.resize();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.overlay.width = Math.round(this.world.width * dpr);
    this.overlay.height = Math.round(this.world.height * dpr);
    this.overlay.style.width = this.world.width + 'px';
    this.overlay.style.height = this.world.height + 'px';
  }

  // ---------- player model ----------
  buildNinja() {
    const m = (c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.7 });
    const black = m('#15131c'), red = m('#c1121f'), skin = m('#f1d3b3');
    const g = new THREE.Group();
    g.position.copy(PLAYER_POS);
    const add = (geom, mat, x, y, z, parent = g) => { const o = new THREE.Mesh(geom, mat); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
    add(new THREE.CylinderGeometry(0.12, 0.1, 0.8, 6), black, -0.18, 0.4, 0);
    add(new THREE.CylinderGeometry(0.12, 0.1, 0.8, 6), black, 0.18, 0.4, 0);
    add(new THREE.CylinderGeometry(0.32, 0.38, 0.85, 7), black, 0, 1.2, 0);
    add(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 7), red, 0, 0.92, 0);
    add(new THREE.IcosahedronGeometry(0.28, 1), black, 0, 1.85, 0);
    add(new THREE.BoxGeometry(0.42, 0.09, 0.2), skin, 0, 1.88, -0.2);
    add(new THREE.TorusGeometry(0.28, 0.05, 4, 10).rotateX(Math.PI / 2), red, 0, 1.98, 0);
    const tail = add(new THREE.BoxGeometry(0.06, 0.06, 0.5), red, 0.05, 1.98, 0.42);
    const shoulder = new THREE.Group();
    shoulder.position.set(0.42, 1.5, 0);
    g.add(shoulder);
    add(new THREE.CylinderGeometry(0.08, 0.07, 0.65, 6).translate(0, -0.32, 0), black, 0, 0, 0, shoulder);
    const lshoulder = new THREE.Group();
    lshoulder.position.set(-0.42, 1.5, 0);
    lshoulder.rotation.z = -0.3;
    g.add(lshoulder);
    add(new THREE.CylinderGeometry(0.08, 0.07, 0.65, 6).translate(0, -0.32, 0), black, 0, 0, 0, lshoulder);
    // model faces -z (down the arena) at rotation 0
    return { group: g, shoulder, tail, throwT: 0 };
  }

  // ---------- level lifecycle ----------
  load(levelIndex, weapon) {
    this.clearWorld();
    const L = LEVELS[levelIndex];
    this.levelIndex = levelIndex;
    this.level = L;
    this.weapon = weapon;
    this.hearts = MAX_HEARTS;
    this.score = 0;
    this.kills = 0;
    this.thrown = 0;
    this.levelTime = 0;
    this.queue = [...L.spawns].sort((a, b) => a.t - b.t);
    this.total = this.queue.length;
    this.throwKills = new Map();
    this.endTimer = 0;
    this.lastThrow = -10;
    for (const o of L.obstacles || []) this.addObstacle(o);
    this.state = 'play';
    this.emit('hud');
  }

  clearWorld() {
    for (const e of this.enemies) this.scene.remove(e.group);
    for (const b of this.blades) b.mesh.removeFromParent();
    for (const o of this.obstacles) this.scene.remove(o.mesh);
    this.enemies = []; this.blades = []; this.obstacles = [];
    this.debris.clear();
    this.fx.clear();
    this.aim = null;
    this.fx.setTrail([]);
  }

  addObstacle(o) {
    const s = o.s || 1.2;
    let mesh;
    if (o.kind === 'steel') {
      mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(s / 2, s / 2, s * 1.3, 10),
        new THREE.MeshStandardMaterial({ color: '#9aa5b4', metalness: 0.9, roughness: 0.3, flatShading: true }),
      );
      mesh.position.set(o.x, s * 0.65, o.z);
    } else {
      mesh = new THREE.Mesh(
        new THREE.BoxGeometry(s, s, s),
        new THREE.MeshStandardMaterial({ color: '#8b5a2b', roughness: 0.9, flatShading: true }),
      );
      mesh.position.set(o.x, s / 2, o.z);
      mesh.rotation.y = 0.3;
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const ob = { ...o, mesh, radius: s * 0.75, broken: false };
    mesh.userData.obstacle = ob;
    this.scene.add(mesh);
    this.obstacles.push(ob);
  }

  setWeapon(w) { this.weapon = w; this.emit('hud'); }

  // ---------- 2D swipe -> 3D aim ----------
  computeAim(g) {
    const cam = this.world.camera;
    const meshes = [];
    for (const e of this.enemies) if (e.alive) meshes.push(...e.meshes);
    let lock = null;
    // the first monster the swipe passes over becomes the target
    const pts = g.path.length > 1 ? g.path : [g.start, g.end];
    for (let i = 0; i < pts.length && !lock; i++) {
      this.ray.setFromCamera(this.world.ndc(pts[i].x, pts[i].y), cam);
      const hit = this.ray.intersectObjects(meshes, false)[0];
      if (hit) lock = { enemy: hit.object.userData.enemy, point: hit.point.clone() };
    }
    let target;
    if (lock) {
      // lead the target: where will this point be when the blade arrives?
      // aim at the body's centre line, but keep the height the swipe chose
      const c = lock.enemy.center;
      lock.point.x = c.x; lock.point.z = c.z;
      const local = lock.point.clone().sub(lock.enemy.group.position);
      target = lock.point.clone();
      for (let k = 0; k < 2; k++) {
        const t = target.distanceTo(HAND_POS) / this.weapon.speed;
        target.copy(lock.enemy.group.position).addScaledVector(lock.enemy.vel, t).add(local);
      }
    } else {
      this.ray.setFromCamera(this.world.ndc(g.end.x, g.end.y), cam);
      target = new THREE.Vector3();
      if (!this.ray.ray.intersectPlane(AIM_PLANE, target) || target.z > HAND_POS.z - 1) {
        target = this.ray.ray.at(40, new THREE.Vector3());
      }
    }
    return {
      target,
      enemy: lock?.enemy || null,
      screen: this.world.toScreen(target),
      angle: Math.atan2(g.dir.y, g.dir.x),
      lock: !!lock,
      dir: g.dir,
    };
  }

  /** World-space cut-plane normal from the swipe direction and flight direction. */
  cutNormal(swipeDir, vel) {
    const camRight = new THREE.Vector3().setFromMatrixColumn(this.world.camera.matrixWorld, 0);
    const s = camRight.multiplyScalar(swipeDir.x).addScaledVector(UP, -swipeDir.y).normalize();
    const d = vel.clone().normalize();
    const n = new THREE.Vector3().crossVectors(d, s);
    if (n.lengthSq() < 0.04) n.crossVectors(d, UP);
    return n.normalize();
  }

  setAim(g) {
    if (this.state !== 'play' || !g) { this.aim = null; this.fx.setTrail([]); return; }
    this.fx.setTrail(g.path);
    this.aim = g.valid ? this.computeAim(g) : null;
  }

  throw(g) {
    this.fx.setTrail([]);
    this.aim = null;
    if (this.state !== 'play') return;
    const w = this.weapon;
    if (this.time - this.lastThrow < w.cooldown) return;
    this.lastThrow = this.time;
    const aim = this.computeAim(g);
    this.thrown++;
    const throwId = this.thrown;
    this.throwKills.set(throwId, 0);
    for (const yaw of w.spread || [0]) {
      const vel = launchVelocity(w, aim.target, yaw);
      const n = this.cutNormal(g.dir, vel);
      const b = new Blade(w, HAND_POS, vel, n, throwId, aim.target);
      b.mesh.position.copy(HAND_POS);
      b.orient();
      this.scene.add(b.mesh);
      this.blades.push(b);
    }
    // turn the ninja toward the throw
    const yaw = Math.atan2(-(aim.target.x - PLAYER_POS.x), -(aim.target.z - PLAYER_POS.z));
    this.player.group.rotation.y = yaw;
    this.player.throwT = 1;
    this.audio.throw(0.8);
  }

  // ---------- collision rules ----------
  onObstacle(b, hit) {
    const o = hit.object.userData.obstacle;
    if (o.kind === 'steel') {
      const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      this.audio.clang();
      this.fx.sparks(hit.point, n, 14);
      return 'bounce';
    }
    if (b.weapon.heavy && b.cutting) {
      o.broken = true;
      this.scene.remove(o.mesh);
      this.obstacles.splice(this.obstacles.indexOf(o), 1);
      this.audio.smash();
      this.fx.chips(o.mesh.position, '#a0703c', 30);
      this.world.addShake(0.8);
      return 'pass';
    }
    this.audio.thunk();
    this.fx.chips(hit.point, '#a0703c', 8);
    return 'stick';
  }

  onEnemy(b, enemy, point) {
    const w = b.weapon;
    enemy.hp -= w.damage;
    enemy.flash = 1;
    const dir = b.vel.clone().normalize();
    const juice = enemy.type.juice;
    if (enemy.hp > 0) {
      // non-lethal: lop off the nearest limb
      const limb = enemy.detachNearestLimb(point);
      if (limb) {
        const v = enemy.vel.clone().multiplyScalar(0.5).addScaledVector(dir, 4);
        v.y += 3;
        for (const mesh of limb) { this.debris.fromMesh(mesh, v, 12); mesh.removeFromParent(); }
      }
      enemy.stagger = 0.35;
      this.fx.juice(point, juice, 18, dir, 5);
      this.fx.slash(point, dir, b.cutNormal(), 1.2);
      this.fx.text(point.clone().setY(point.y + 1), `${enemy.hp} left`, '#ffd6a5', 24);
      this.audio.hit();
      this.score += 25;
      this.emit('hud');
      if (b.pierce > 1 || w.heavy) {
        b.pierce--;
        b.vel.multiplyScalar(0.85);
        return 'pass';
      }
      return 'stick';
    }
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(b.cutNormal(), point);
    this.kill(enemy, plane, dir, point, b.throwId);
    b.pierce--;
    b.vel.multiplyScalar(0.92);
    if (b.pierce <= 0) b.state = 'spent';
    return 'pass';
  }

  /** Slice an enemy apart along `plane`. */
  kill(enemy, plane, dir, point, throwId = null) {
    enemy.alive = false;
    // blades stuck in the body drop out
    for (const b of this.blades) {
      if (b.stuckTo === enemy) {
        this.scene.attach(b.mesh);
        b.pos.copy(b.mesh.position);
        b.vel.set((Math.random() - 0.5) * 3, 3, (Math.random() - 0.5) * 3);
        b.state = 'fall';
        b.stuckTo = null;
      }
    }
    enemy.group.updateMatrixWorld(true);
    const base = enemy.vel.clone().multiplyScalar(0.4).addScaledVector(dir, 2.5);
    const center = new THREE.Vector3(), scale = new THREE.Vector3();
    for (const mesh of enemy.meshes) {
      const geom = mesh.geometry;
      if (!geom.boundingSphere) geom.computeBoundingSphere();
      center.copy(geom.boundingSphere.center).applyMatrix4(mesh.matrixWorld);
      mesh.getWorldScale(scale);
      const r = geom.boundingSphere.radius * Math.max(scale.x, scale.y, scale.z);
      const dist = plane.distanceToPoint(center);
      const small = mesh.userData.kind === 'eye' || mesh.userData.kind === 'mouth';
      if (!small && Math.abs(dist) < r * 0.95) {
        this.debris.sliceMeshWorld(mesh, plane, base, 3.2);
      } else {
        const v = base.clone().addScaledVector(plane.normal, Math.sign(dist || 1) * 2.2);
        v.x += (Math.random() - 0.5) * 3; v.z += (Math.random() - 0.5) * 3; v.y += 2 + Math.random() * 3;
        this.debris.fromMesh(mesh, v, small ? 14 : 8);
      }
    }
    this.scene.remove(enemy.group);

    const juice = enemy.type.juice;
    this.fx.juice(point, juice, 40, dir, 7);
    this.fx.juice(point, enemy.type.flesh, 14, plane.normal, 4);
    this.fx.slash(point, dir, plane.normal, enemy.typeId === 'melon' ? 5 : 3);
    for (let i = 0; i < 4; i++) {
      const p = enemy.group.position.clone();
      p.x += (Math.random() - 0.5) * 1.6; p.z += (Math.random() - 0.5) * 1.6;
      this.fx.splat(p, juice, 0.3 + Math.random() * 0.35);
    }
    this.audio.slice();
    setTimeout(() => this.audio.splat(), 40);
    const boss = enemy.type.boss;
    this.slowmo = boss ? 0.6 : 0.08;
    this.world.addShake(boss ? 1.6 : 0.6);

    if (throwId !== null) {
      this.kills++;
      const n = (this.throwKills.get(throwId) || 0) + 1;
      this.throwKills.set(throwId, n);
      const pts = enemy.type.points * n;
      this.score += pts;
      this.fx.text(point.clone().setY(point.y + 0.8), `+${pts}`, '#fff', 30);
      if (n >= 2) {
        const label = n === 2 ? 'DOUBLE SLICE!' : n === 3 ? 'TRIPLE SLICE!' : 'MEGA SLICE!';
        this.fx.screenText(this.world.width / 2, this.world.height * 0.33, label, '#ffd166', 46);
        this.audio.combo(n);
      }
    }
    this.emit('hud');
  }

  onDebris(b, mesh, point) {
    const d = this.debris.list.find((x) => x.mesh === mesh);
    b.hits.add(mesh.id);
    if (!d) return;
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(b.cutNormal(), point);
    const parts = this.debris.resliceDebris(d, plane);
    for (const p of parts) b.hits.add(p.mesh.id);
    if (parts.length) {
      this.fx.juice(point, mesh.userData.juice || '#fff', 10, b.vel.clone().normalize(), 4);
      this.fx.slash(point, b.vel, plane.normal, 1);
      this.audio.slice();
      this.score += 10;
    }
  }

  onGround(b, rolling) {
    this.audio.thunk();
    this.fx.chips(b.pos, '#4a3f5e', rolling ? 12 : 5);
    if (rolling) this.world.addShake(0.4);
  }

  // ---------- update ----------
  update(realDt) {
    this.time += realDt;
    this.world.update(realDt, this.time);
    this.updateNinja(realDt);
    if (this.state === 'paused' || this.state === 'idle') return;
    let dt = realDt;
    if (this.slowmo > 0) { this.slowmo -= realDt; dt *= 0.2; }

    if (this.state === 'play') {
      this.levelTime += dt;
      while (this.queue.length && this.queue[0].t <= this.levelTime) this.spawn(this.queue.shift());
    }

    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.update(dt, this.obstacles);
      if (e.group.position.z > DANGER_Z && this.state === 'play') this.breach(e);
    }
    this.enemies = this.enemies.filter((e) => e.alive);

    const world = {
      obstacleMeshes: this.obstacles.map((o) => o.mesh),
      enemyMeshes: (b) => {
        const out = [];
        for (const e of this.enemies) if (e.alive && !b.hits.has(e.id)) out.push(...e.meshes);
        return out;
      },
      debrisMeshes: (b) => this.debris.list.filter((d) => d.age < 1.4 && d.r > 0.18 && !b.hits.has(d.mesh.id)).map((d) => d.mesh),
      onEnemy: (b, e, p, m) => this.onEnemy(b, e, p, m),
      onDebris: (b, m, p) => this.onDebris(b, m, p),
      onObstacle: (b, h) => this.onObstacle(b, h),
      onGround: (b, r) => this.onGround(b, r),
      catchAt: HAND_POS,
      enemies: this.enemies,
    };
    for (const b of this.blades) {
      stepBlade(b, dt, world);
      if (b.state === 'stuck' && !b.stuckTo && b.age > b.ttl - 0.3) b.mesh.scale.multiplyScalar(0.85);
    }
    for (const b of this.blades) if (b.state === 'dead') b.mesh.removeFromParent();
    this.blades = this.blades.filter((b) => b.state !== 'dead');

    this.debris.update(dt);
    this.fx.update(dt);
    if (this.state === 'play') this.checkEnd(realDt);
  }

  spawn(s) {
    const e = new Enemy(s.type, s.x, SPAWN_Z - Math.random() * 1.5, { motion: s.motion, hp: s.hp, speed: s.speed });
    this.scene.add(e.group);
    this.enemies.push(e);
  }

  breach(e) {
    // the monster reaches the dojo: lose a heart, it bursts
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(1, 0.3, 0).normalize(), e.center);
    this.kill(e, plane, new THREE.Vector3(0, 0, 1), e.center, null);
    this.hearts--;
    this.world.addShake(1.2);
    this.audio.lose();
    this.emit('hurt');
    this.emit('hud');
    if (this.hearts <= 0) this.finish(false, 'The produce overran your dojo!');
  }

  checkEnd(dt) {
    if (this.queue.length === 0 && this.enemies.length === 0) {
      this.endTimer += dt;
      if (this.endTimer > 1.4) this.finish(true);
    }
  }

  finish(won, reason = '') {
    this.state = won ? 'won' : 'lost';
    this.aim = null;
    this.fx.setTrail([]);
    let stars = 0, bonus = 0;
    if (won) {
      stars = this.hearts;
      bonus = this.hearts * 500;
      this.score += bonus;
      this.audio.win();
    }
    this.emit('end', { won, stars, score: this.score, bonus, reason, thrown: this.thrown, kills: this.kills, total: this.total, hearts: this.hearts });
  }

  updateNinja(dt) {
    const p = this.player;
    p.throwT = Math.max(0, p.throwT - dt * 4);
    p.shoulder.rotation.x = (this.aim ? -2.6 : 1.4 * p.throwT) + Math.sin(this.time * 2) * 0.05;
    p.tail.rotation.y = Math.sin(this.time * 8) * 0.4;
    if (this.aim && this.state === 'play') {
      const t = this.aim.target;
      const yaw = Math.atan2(-(t.x - PLAYER_POS.x), -(t.z - PLAYER_POS.z));
      p.group.rotation.y += (yaw - p.group.rotation.y) * Math.min(1, dt * 12);
    }
  }

  // ---------- rendering ----------
  render() {
    this.world.render();
    this.fx.drawOverlay(this.state === 'play' ? this.aim : null, this.blades);
  }
}
