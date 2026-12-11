// Game State / Level Manager.
// Maps 2D swipes into 3D throws, applies hit / cut / dismember rules,
// spawns waves, tracks hearts, score, combos and success / failure.
import * as THREE from 'three';
import { World, PLAYER_POS, HAND_POS, DANGER_Z, SPAWN_Z } from './world.js';
import { Enemy } from './enemies.js';
import { Blade, launchVelocity, stepBlade } from './blades.js';
import { Debris } from './debris.js';
import { prepGeometry } from './slicer.js';
import { Projectile } from './projectiles.js';
import { FX } from './fx.js';
import { LEVELS } from './levels.js';
import { makeObstacle } from './obstacles.js';
import { makeChasm, PIT_HALF_W, surfaceDepth } from './chasms.js';
import { themeFor } from './themes.js';
import { challengeMet } from './challenges.js';

const UP = new THREE.Vector3(0, 1, 0);
const AIM_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.1); // y = 1.1 (torso height)
export const MAX_HEARTS = 3;

/** Distance from screen point p to segment ab. */
function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const L = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / L));
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

/** Is this object still attached (through its parents) to a scene? */
function inScene(o) {
  while (o) { if (o.isScene) return true; o = o.parent; }
  return false;
}

export class Game {
  constructor(canvas, overlay, audio) {
    this.world = new World(canvas);
    this.scene = this.world.scene;
    this.overlay = overlay;
    this.audio = audio;
    this.fx = new FX(this.scene, this.world, overlay);
    this.debris = new Debris(this.scene, this.fx);
    this.debris.isPit = (x, z) => this.isPit(x, z);
    this.fx.isPit = (x, z) => this.isPit(x, z);
    this.enemies = [];
    this.blades = [];
    this.obstacles = [];
    this.chasms = [];
    this.projectiles = [];
    this.state = 'idle'; // idle | play | paused | won | lost
    this.aim = null;
    this.time = 0;
    this.slowmo = 0;
    this.listeners = {};
    this.ray = new THREE.Raycaster();
    this.settings = { invincible: false };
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
    this.theme = themeFor(L.world || 0);
    this.world.applyTheme(this.theme);
    // weather: the level's own, or its world's (level.weather: null forces clear skies)
    this.world.setWeather(L.weather === undefined ? this.theme.weather ?? null : L.weather, () => this.audio.thunder());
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
    this.stats = { headshots: 0, drops: 0, limbs: 0, shields: 0, broken: 0, weak: 0, deflects: 0, maxCombo: 0, hitThrows: new Set(), weapons: new Set() };
    for (const o of L.obstacles || []) this.addObstacle(o);
    this.world.setPits(this.chasms.map((c) => ({ x0: -PIT_HALF_W, x1: PIT_HALF_W, z0: c.z0, z1: c.z1 })));
    this.state = 'play';
    this.emit('hud');
  }

  clearWorld() {
    for (const e of this.enemies) this.scene.remove(e.group);
    for (const b of this.blades) b.mesh.removeFromParent();
    for (const o of this.obstacles) this.scene.remove(o.mesh);
    for (const c of this.chasms) this.scene.remove(c.mesh);
    for (const p of this.projectiles) this.scene.remove(p.mesh);
    this.enemies = []; this.blades = []; this.obstacles = []; this.chasms = []; this.projectiles = [];
    this.debris.clear();
    this.fx.clear();
    this.aim = null;
    this.fx.setTrail([]);
  }

  addObstacle(spec) {
    if (spec.shape === 'chasm') {
      const c = makeChasm(spec, this.theme);
      this.scene.add(c.mesh);
      this.chasms.push(c);
      return;
    }
    const ob = makeObstacle(spec);
    this.scene.add(ob.mesh);
    this.obstacles.push(ob);
  }

  setWeapon(w) { this.weapon = w; this.emit('hud'); }

  /** Everything solid a blade can hit besides monsters: obstacles and bridge decks. */
  structureMeshes() {
    const out = this.obstacles.map((o) => o.mesh);
    for (const c of this.chasms) out.push(...c.hitMeshes);
    return out;
  }

  /** Is (x, z) over an open chasm? */
  isPit(x, z) {
    for (const c of this.chasms) if (c.isPit(x, z)) return true;
    return false;
  }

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
      if (hit) {
        const enemy = hit.object.userData.enemy;
        const kind = hit.object.userData.kind;
        const limb = kind === 'leg' || kind === 'arm';
        // Limb shots aim at the limb itself; everything else at the body's centre line.
        const anchor = limb ? hit.object.getWorldPosition(new THREE.Vector3()) : enemy.center;
        lock = { enemy, point: hit.point.clone(), anchor };
        // The camera looks down steeply, so its ray touches the top-front of a body.
        // Instead, find the height the player SEES: intersect the same ray with an
        // upright plane through the monster's face (or through the limb), facing the camera.
        const c = enemy.center;
        const n = new THREE.Vector3(cam.position.x - c.x, 0, cam.position.z - c.z).normalize();
        const front = limb ? anchor.clone() : c.clone().addScaledVector(n, (enemy.type.faceZ ?? 0.5) * enemy.scale);
        const seen = new THREE.Vector3();
        if (this.ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, front), seen)) {
          lock.point.y = THREE.MathUtils.clamp(seen.y, 0.12, enemy.topY * enemy.scale);
        }
      }
    }
    let target;
    if (lock) {
      // lead the target: where will this point be when the blade arrives?
      const c = lock.anchor;
      lock.point.x = c.x; lock.point.z = c.z;
      const local = lock.point.clone().sub(lock.enemy.group.position);
      target = lock.point.clone();
      for (let k = 0; k < 2; k++) {
        const t = target.distanceTo(HAND_POS) / this.weapon.speed;
        target.copy(lock.enemy.group.position).addScaledVector(lock.enemy.vel, t).add(local);
      }
    } else {
      this.ray.setFromCamera(this.world.ndc(g.end.x, g.end.y), cam);
      // no monster under the swipe: aim at a crate, wall or bridge if there is one
      const solid = this.ray.intersectObjects(this.structureMeshes(), false)[0];
      if (solid) {
        target = solid.point.clone();
        if (solid.object.userData.obstacle.kind === 'bridge') target.y = 0.05;
        return { target, enemy: null, screen: this.world.toScreen(target), angle: Math.atan2(g.dir.y, g.dir.x), lock: false, dir: g.dir };
      }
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
    this.swipeProjectiles(g.path);
    const aim = this.computeAim(g);
    this.thrown++;
    const throwId = this.thrown;
    this.throwKills.set(throwId, 0);
    this.stats.weapons.add(w.id);
    // the swipe on the ground plane: sideways swipes shove monsters sideways
    const camRight = new THREE.Vector3().setFromMatrixColumn(this.world.camera.matrixWorld, 0).setY(0).normalize();
    const swipe = camRight.multiplyScalar(g.dir.x).add(new THREE.Vector3(0, 0, g.dir.y)).normalize();
    for (const yaw of w.spread || [0]) {
      const vel = launchVelocity(w, aim.target, yaw);
      const n = this.cutNormal(g.dir, vel);
      const b = new Blade(w, HAND_POS, vel, n, throwId, aim.target);
      b.swipe = swipe;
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
  /** Damage a blade does to obstacles and bridges. */
  structureDamage(w) { return w.heavy ? 3 : w.damage ?? 1; }

  onObstacle(b, hit) {
    const o = hit.object.userData.obstacle;
    const n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    if (o.kind === 'bridge') return this.onBridge(b, o, hit);
    const dmg = this.structureDamage(b.weapon);
    // heavy blades smash straight through wood
    if (o.damage(o.kind === 'wood' && b.weapon.heavy ? Infinity : dmg)) {
      this.breakObstacle(o);
      return b.cutting ? 'pass' : 'drop';
    }
    if (o.kind === 'steel') {
      this.audio.clang();
      this.fx.sparks(hit.point, n, 14);
      return 'bounce';
    }
    if (o.kind === 'stone') {
      this.audio.thunk();
      this.fx.sparks(hit.point, n, 6);
      this.fx.chips(hit.point, o.chip, 7);
      return 'drop';
    }
    this.audio.thunk();
    this.fx.chips(hit.point, o.chip, 8);
    return 'stick';
  }

  /** Break a box-ish shape at world `center` into tumbling chunks of `material`. */
  shatter(center, size, material, n = 9, upward = 3) {
    const mats = [material, material];
    for (let i = 0; i < n; i++) {
      const s = 0.18 + Math.random() * 0.3;
      const g = prepGeometry(new THREE.BoxGeometry(s, s * (0.5 + Math.random()), s * (0.6 + Math.random() * 0.6)));
      g.rotateY(Math.random() * 3);
      g.translate(
        center.x + (Math.random() - 0.5) * size.x,
        center.y + (Math.random() - 0.5) * size.y,
        center.z + (Math.random() - 0.5) * size.z,
      );
      const v = new THREE.Vector3((Math.random() - 0.5) * 5, upward + Math.random() * 3, (Math.random() - 0.5) * 5);
      const d = this.debris.spawn(g, mats, null, v, 8);
      d.life = 2 + Math.random();
    }
  }

  /** An obstacle has taken its last hit. */
  breakObstacle(o) {
    o.broken = true;
    this.scene.remove(o.mesh);
    this.obstacles.splice(this.obstacles.indexOf(o), 1);
    for (const x of this.blades) {
      if (x.stuckObstacle === o && x.state === 'stuck') { x.state = 'fall'; x.vel.set(0, 1, 0); }
    }
    const { hw, hd, h } = o.size;
    const c = o.mesh.position;
    this.shatter(c, new THREE.Vector3(hw * 2, h, hd * 2), o.mesh.material, Math.min(16, 6 + Math.round(hw * 3)));
    this.fx.chips(c, o.chip, 40);
    this.fx.text(c.clone().setY(o.height + 0.6), o.kind === 'stone' ? 'CRUMBLED!' : o.kind === 'steel' ? 'WRECKED!' : 'SMASHED!', '#ffd166', 24);
    this.audio.smash();
    this.world.addShake(0.8);
    this.score += 50;
    this.stats.broken++;
    this.emit('hud');
  }

  /** A blade lands on a bridge. Enough hits bring it down, with anything on it. */
  onBridge(b, o, hit) {
    const res = o.chasm.damage(o.bridge, this.structureDamage(b.weapon));
    this.fx.chips(hit.point, o.chip, 10);
    this.audio.thunk();
    if (res === 'held') this.fx.text(hit.point.clone().setY(1), 'IT HOLDS!', '#c0c8d4', 20);
    if (res === 'broke') this.breakBridge(o);
    return res === 'broke' ? 'drop' : 'stick';
  }

  breakBridge(o) {
    const br = o.bridge;
    for (const x of this.blades) {
      if (x.stuckObstacle === o && x.state === 'stuck') { x.state = 'fall'; x.vel.set(0, 0, 0); }
    }
    const v = new THREE.Vector3();
    for (const m of br.parts) {
      m.visible = false;
      m.getWorldPosition(v);
      if (br.planks.includes(m) && Math.random() < 0.7) {
        const g = prepGeometry(m.geometry.clone().rotateY(m.rotation.y)).translate(v.x, v.y, v.z);
        const d = this.debris.spawn(g, [m.material, m.material], null, new THREE.Vector3((Math.random() - 0.5) * 2, 1 + Math.random() * 2, (Math.random() - 0.5) * 2), 5);
        d.life = 2.5;
      }
    }
    br.hit.removeFromParent();
    const c = br.hit.getWorldPosition(v.clone());
    this.fx.chips(c, o.chip, 50);
    this.fx.text(c.clone().setY(1.4), 'BRIDGE DOWN!', '#ffd166', 30);
    this.audio.smash();
    this.world.addShake(1);
    this.score += 100;
    this.stats.broken++;
    this.emit('hud');
  }

  /** Shove direction for a hit: mostly along the swipe, a little along the flight. */
  knockFrom(b, zone) {
    const d = new THREE.Vector3(b.vel.x, 0, b.vel.z).normalize().multiplyScalar(0.45);
    if (b.swipe) d.add(b.swipe);
    d.y = 0;
    d.normalize();
    d.multiplyScalar(5.6 * (b.weapon.knock ?? 1) * (zone === 'head' ? 1.2 : 1));
    d.z *= 0.35; // shoves are mostly sideways; straight-on hits only rock them back a little
    return d;
  }

  /** The shield clatters off as debris, along with any blades stuck in it. */
  breakShield(enemy, dir) {
    for (const m of enemy.dropShield()) {
      const v = dir.clone().multiplyScalar(2.5);
      v.x += (Math.random() - 0.5) * 3; v.y += 3.5;
      const d = this.debris.fromMesh(m, v, 9);
      d.life += 1.5;
      for (const child of [...m.children]) {
        const blade = child.userData.blade;
        if (blade) { d.mesh.attach(child); blade.stuckTo = null; }
      }
      m.removeFromParent();
    }
    this.stats.shields++;
  }

  onEnemy(b, enemy, point, mesh) {
    const w = b.weapon;
    const zone = mesh ? enemy.zoneOf(mesh, point) : 'body';
    this.stats.hitThrows.add(b.throwId);
    if (zone === 'shield' && enemy.shield) return this.onShield(b, enemy, point, mesh);
    const blocked = zone !== 'head' && enemy.shieldBlocks(point, b.vel);
    if (blocked) return this.onShield(b, enemy, blocked, enemy.shield.parts[0]);
    if (zone === 'armor') return this.onArmor(b, enemy, point);
    if (zone === 'weak') { this.stats.weak++; this.fx.text(point.clone().setY(point.y + 1.5), 'WEAK SPOT!', '#ffb347', 28); }
    const mult = zone === 'head' ? 2 : zone === 'weak' ? 3 : 1;
    const dmg = w.damage * mult;
    enemy.hp -= dmg;
    enemy.flash = 1;
    b.attachTo = null;
    b.attachDebris = false;
    const dir = b.vel.clone().normalize();
    const juice = enemy.type.juice;
    const above = (k) => point.clone().setY(point.y + k);
    if (zone === 'head') { this.fx.text(above(1.5), 'HEADSHOT!', '#ffd166', 26); this.stats.headshots++; }

    if (enemy.hp > 0) {
      if (zone === 'limb') {
        // a limb shot severs that limb; the blade rides along with it
        const isLeg = enemy.legs.some((l) => l.meshes.includes(mesh));
        const holder = enemy.arms.some((a) => a.holds && a.meshes.includes(mesh));
        const limb = enemy.detachLimbByMesh(mesh);
        if (limb) {
          this.stats.limbs++;
          if (holder) { this.breakShield(enemy, dir); this.fx.text(above(1.4), 'SHIELD DROPPED!', '#c0c8d4', 20); }
          const v = enemy.vel.clone().multiplyScalar(0.5).addScaledVector(dir, 4);
          v.y += 3;
          for (const m of limb) {
            const d = this.debris.fromMesh(m, v, 12);
            d.life += 2;
            // blades already embedded in this limb move with it
            for (const child of [...m.children]) {
              const blade = child.userData.blade;
              if (blade) { d.mesh.attach(child); blade.stuckTo = null; }
            }
            if (m === mesh) { b.attachTo = d.mesh; b.attachDebris = true; }
            m.removeFromParent();
          }
          this.fx.text(above(1.1), isLeg ? 'LEG OFF!' : 'DISARMED!', '#9be7ff', 22);
        }
      }
      enemy.stagger = zone === 'head' || zone === 'weak' ? 0.55 : 0.3;
      enemy.windup = 0; // a solid hit interrupts a throw
      enemy.knock(this.knockFrom(b, zone));
      this.fx.juice(point, juice, zone === 'head' ? 26 : 16, dir, 5);
      this.fx.slash(point, dir, b.cutNormal(), 1.2);
      this.fx.text(above(0.8), `-${dmg}`, zone === 'head' ? '#ffd166' : '#ffd6a5', 22);
      this.audio.hit();
      this.score += 25 * mult;
      this.emit('hud');
      if (w.passes) {
        b.pierce--;
        b.vel.multiplyScalar(0.85);
        if (b.pierce <= 0) b.state = 'spent';
        return 'pass';
      }
      return 'stick';
    }
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(b.cutNormal(), point);
    this.kill(enemy, plane, dir, point, b.throwId, zone === 'head');
    b.pierce--;
    b.vel.multiplyScalar(0.92);
    if (b.pierce <= 0) b.state = 'spent';
    return 'pass';
  }

  /** A blade hits a shield: blocked, chipped or broken. */
  onShield(b, enemy, point, mesh) {
    const w = b.weapon;
    const sh = enemy.shield;
    const dir = b.vel.clone().normalize();
    const above = (k) => point.clone().setY(point.y + k);
    if (sh.kind === 'iron') return this.onIron(b, enemy, point);
    const crush = w.id === 'kunai' || w.heavy; // armor-piercing and heavy blades go straight through
    b.attachTo = mesh; b.attachDebris = false; b.stickAt = point.clone();
    sh.hp -= crush ? sh.hp : 1;
    enemy.flash = 0.4;
    enemy.stagger = 0.2;
    enemy.knock(this.knockFrom(b, 'body').multiplyScalar(0.7));
    if (sh.kind === 'steel') { this.audio.clang(); this.fx.sparks(point, dir.clone().negate(), 14); }
    else { this.audio.thunk(); this.fx.chips(point, '#a0703c', 10); }
    if (sh.hp <= 0) {
      this.breakShield(enemy, dir);
      this.fx.text(above(1.2), 'SHIELD BROKEN!', '#ffd166', 24);
      this.world.addShake(0.4);
      this.score += 50;
      this.emit('hud');
      if (crush || w.passes) { b.pierce--; if (b.pierce <= 0) b.state = 'spent'; return 'pass'; }
      return 'drop';
    }
    this.fx.text(above(1.2), 'BLOCKED!', '#c0c8d4', 20);
    if (w.passes) return 'bounce';
    return sh.kind === 'steel' ? 'bounce' : 'stick';
  }

  /** Unbreakable armor: every blade glances off. Aim for the glowing weak spots or the limbs. */
  onArmor(b, enemy, point) {
    const dir = b.vel.clone().normalize();
    enemy.flash = 0.25;
    enemy.knock(this.knockFrom(b, 'body').multiplyScalar(0.5));
    this.audio.clang();
    this.fx.sparks(point, dir.clone().negate(), 16);
    this.fx.text(point.clone().setY(point.y + 1.2), 'ARMORED!', '#c0c8d4', 20);
    return 'bounce';
  }

  /** Iron shields never break; the only way past is over the top, around it, or cutting the arm. */
  onIron(b, enemy, point) {
    const dir = b.vel.clone().normalize();
    enemy.flash = 0.2;
    enemy.stagger = 0.15;
    enemy.knock(this.knockFrom(b, 'body').multiplyScalar(0.8));
    this.audio.clang();
    this.fx.sparks(point, dir.clone().negate(), 20);
    this.fx.text(point.clone().setY(point.y + 1.2), 'UNBREAKABLE!', '#b388ff', 20);
    return 'bounce';
  }

  // ---------- monster attacks ----------
  /** Throwers wind up and lob things at the dojo; summoners call minions. */
  enemyActs(e, dt) {
    const t = e.type, z = e.group.position.z;
    const inRange = z > SPAWN_Z + 3 && z < DANGER_Z - 4;
    if (t.throws && !e.falling) {
      const arm = e.arms.find((a) => a.side === 1 && !a.holds);
      if (e.throwArmed && e.windup <= 0) {
        // released (unless a hit cancelled it: windup reset without the timer elapsing)
        e.throwArmed = false;
        if (arm && e.stagger <= 0) this.launchProjectile(e, arm, t.throws.what);
      } else if (!e.throwArmed && arm && inRange) {
        e.throwT -= dt;
        if (e.throwT <= 0) {
          e.throwT = t.throws.every * (0.8 + Math.random() * 0.4);
          e.windup = 0.7;
          e.throwArmed = true;
        }
      }
    }
    if (t.summons && inRange && !e.falling) {
      e.summonT -= dt;
      if (e.summonT <= 0) {
        e.summonT = t.summons.every * (0.8 + Math.random() * 0.4);
        const mine = this.enemies.filter((x) => x.alive && x.owner === e).length;
        const n = Math.min(t.summons.count, t.summons.max - mine);
        for (let i = 0; i < n; i++) this.summon(e, t.summons.type, i, n);
      }
    }
  }

  launchProjectile(e, arm, kind) {
    const from = arm.pivot.getWorldPosition(new THREE.Vector3());
    from.y += 0.5 * e.scale;
    const to = new THREE.Vector3(PLAYER_POS.x + (Math.random() - 0.5) * 2, 1.2, DANGER_Z + 1.5);
    const p = new Projectile(kind, from, to);
    this.scene.add(p.mesh);
    this.projectiles.push(p);
    this.audio.throw(0.4);
  }

  summon(e, type, i, n) {
    const ang = (i - (n - 1) / 2) * 1.1;
    const x = THREE.MathUtils.clamp(e.group.position.x + Math.sin(ang) * 1.6, -7, 7);
    const z = e.group.position.z - 0.6 - Math.cos(ang) * 0.6;
    const m = new Enemy(type, x, z, {});
    m.owner = e;
    this.scene.add(m.group);
    this.enemies.push(m);
    this.fx.juice(new THREE.Vector3(x, 0.6, z), e.type.juice, 18, new THREE.Vector3(0, 1, 0), 4);
    if (i === 0) this.fx.text(e.center.clone().setY(e.topY * e.scale + 0.8), 'MINIONS!', '#b6ff3a', 22);
  }

  /** Destroy a projectile in mid-air. */
  popProjectile(p, by = 'blade') {
    p.alive = false;
    this.scene.remove(p.mesh);
    this.fx.juice(p.pos, p.spec.color, 20, null, 5);
    if (p.spec.glow) this.fx.sparks(p.pos, new THREE.Vector3(0, 1, 0), 10);
    this.fx.text(p.pos.clone().setY(p.pos.y + 0.6), by === 'swipe' ? 'SLICED!' : 'DEFLECTED!', '#9be7ff', 20);
    this.audio.slice();
    this.score += p.spec.points;
    this.stats.deflects++;
    this.emit('hud');
  }

  /** A swipe that passes over a projectile on screen cuts it. */
  swipeProjectiles(path) {
    if (!path || path.length < 2 || !this.projectiles.length) return;
    for (const p of this.projectiles) {
      if (!p.alive) continue;
      const sp = this.world.toScreen(p.pos);
      const rad = 34 + p.r * 30;
      for (let i = 1; i < path.length; i++) {
        if (segDist(sp, path[i - 1], path[i]) < rad) { this.popProjectile(p, 'swipe'); break; }
      }
    }
  }

  updateProjectiles(dt) {
    for (const p of this.projectiles) {
      if (!p.alive) continue;
      p.update(dt);
      for (const b of this.blades) {
        if (b.state !== 'fly') continue;
        if (b.mesh.position.distanceTo(p.pos) < p.r + 0.45) { this.popProjectile(p); break; }
      }
      if (p.alive && p.landed) {
        p.alive = false;
        this.scene.remove(p.mesh);
        this.fx.juice(p.pos, p.spec.color, 30, new THREE.Vector3(0, 1, 0), 5);
        this.fx.screenText(this.world.width / 2, this.world.height * 0.45, p.kind === 'peel' ? 'SLIPPED ON A PEEL!' : p.kind === 'fireball' ? 'SCORCHED!' : 'SPLAT!', '#ff4d6d', 30);
        this.audio.splat();
        if (this.state === 'play') this.hurt(1);
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.alive);
  }

  hurt(shake = 1.2) {
    if (!this.settings.invincible) this.hearts--;
    this.world.addShake(shake);
    this.audio.lose();
    this.emit('hurt');
    this.emit('hud');
    if (this.hearts <= 0) this.finish(false, 'The produce overran your dojo!');
  }

  /** Knocked off a bridge: the monster falls into the chasm. */
  dropped(e) {
    e.alive = false;
    for (const b of this.blades) if (b.stuckTo === e) { b.state = 'dead'; b.stuckTo = null; }
    this.scene.remove(e.group);
    const P = this.theme.pit;
    const surf = new THREE.Vector3(e.group.position.x, -surfaceDepth(this.theme) + 0.1, e.group.position.z);
    this.fx.juice(surf, P.liquid, 30, new THREE.Vector3(0, 1, 0), 6);
    const pts = Math.round(e.type.points * 1.5);
    this.score += pts;
    this.kills++;
    this.stats.drops++;
    const rim = surf.clone().setY(1.2);
    this.fx.text(rim, P.word || 'SPLASH!', '#9be7ff', 30);
    this.fx.text(rim.clone().setY(0.4), `+${pts}`, '#fff', 26);
    this.audio.splat();
    this.audio.combo(2);
    this.world.addShake(e.boss ? 1.2 : 0.3);
    this.emit('hud');
  }

  /** Slice an enemy apart along `plane`. */
  kill(enemy, plane, dir, point, throwId = null, headshot = false) {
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
    this.fx.slash(point, dir, plane.normal, enemy.boss ? 5 : 3);
    for (let i = 0; i < 4; i++) {
      const p = enemy.group.position.clone();
      p.x += (Math.random() - 0.5) * 1.6; p.z += (Math.random() - 0.5) * 1.6;
      this.fx.splat(p, juice, 0.3 + Math.random() * 0.35);
    }
    this.audio.slice();
    setTimeout(() => this.audio.splat(), 40);
    const boss = enemy.boss;
    this.slowmo = boss ? 0.6 : 0.08;
    this.world.addShake(boss ? 1.6 : 0.6);

    if (throwId !== null) {
      this.kills++;
      const n = (this.throwKills.get(throwId) || 0) + 1;
      this.throwKills.set(throwId, n);
      this.stats.maxCombo = Math.max(this.stats.maxCombo, n);
      const pts = Math.round(enemy.type.points * n * (headshot ? 1.5 : 1));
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

    for (const o of this.obstacles) o.update(dt);
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.update(dt, this.obstacles, this.chasms);
      if (e.falling) { if (e.group.position.y < -surfaceDepth(this.theme) - 0.8) this.dropped(e); continue; }
      if (this.state === 'play') this.enemyActs(e, dt);
      if (e.group.position.z > DANGER_Z && this.state === 'play') this.breach(e);
    }
    this.enemies = this.enemies.filter((e) => e.alive);
    this.updateProjectiles(dt);

    const world = {
      obstacleMeshes: this.structureMeshes(),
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
      isPit: (x, z) => this.isPit(x, z),
    };
    for (const b of this.blades) {
      stepBlade(b, dt, world);
      if (b.state === 'stuck' && !b.stuckTo && b.age > b.ttl - 0.3) b.mesh.scale.multiplyScalar(0.85);
    }
    for (const b of this.blades) {
      if (b.state === 'stuck' && !b.stuckTo && b.ttl === Infinity && !inScene(b.mesh)) b.state = 'dead';
      if (b.state === 'dead') b.mesh.removeFromParent();
    }
    this.blades = this.blades.filter((b) => b.state !== 'dead');

    this.debris.update(dt);
    this.fx.update(dt);
    if (this.state === 'play') this.checkEnd(realDt);
  }

  spawn(s) {
    const e = new Enemy(s.type, s.x, SPAWN_Z - Math.random() * 1.5, {
      motion: s.motion, hp: s.hp, speed: s.speed, scale: s.scale, boss: s.boss, shield: s.shield,
    });
    this.scene.add(e.group);
    this.enemies.push(e);
    if (e.boss) {
      this.fx.screenText(this.world.width / 2, this.world.height * 0.28, `${e.type.name.toUpperCase()} APPROACHES!`, '#ff4d6d', 30);
      this.audio.lose();
    }
  }

  breach(e) {
    // the monster reaches the dojo: lose a heart, it bursts
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(1, 0.3, 0).normalize(), e.center);
    this.kill(e, plane, new THREE.Vector3(0, 0, 1), e.center, null);
    this.hurt();
  }

  checkEnd(dt) {
    if (this.queue.length === 0 && this.enemies.length === 0 && this.projectiles.length === 0) {
      this.endTimer += dt;
      if (this.endTimer > 1.4) this.finish(true);
    }
  }

  finish(won, reason = '') {
    this.state = won ? 'won' : 'lost';
    this.aim = null;
    this.fx.setTrail([]);
    let stars = 0, bonus = 0;
    const challenge = this.level.challenge ? { text: this.level.challenge.text, met: won && challengeMet(this.level.challenge, this) } : null;
    if (won) {
      stars = this.hearts;
      bonus = this.hearts * 500;
      this.score += bonus;
      this.audio.win();
    }
    this.emit('end', { won, stars, score: this.score, bonus, reason, challenge, thrown: this.thrown, kills: this.kills, total: this.total, hearts: this.hearts });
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
  drawHealthBars() {
    if (this.state === 'idle') return;
    const ctx = this.fx.octx;
    const v = new THREE.Vector3();
    for (const e of this.enemies) {
      if (!e.alive || (e.hp === e.maxHp && !e.boss)) continue;
      v.copy(e.group.position);
      v.y += e.topY * e.scale + 0.2;
      const p = this.world.toScreen(v);
      if (p.behind) continue;
      const w = e.boss ? 120 : 38, h = e.boss ? 9 : 6;
      const k = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(p.x - w / 2 - 2, p.y - 2, w + 4, h + 4);
      ctx.fillStyle = k > 0.5 ? '#7bd389' : k > 0.25 ? '#ffd166' : '#ff4d6d';
      ctx.fillRect(p.x - w / 2, p.y, w * k, h);
      if (e.boss) {
        ctx.font = '800 13px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff';
        ctx.fillText(e.type.name, p.x, p.y - 8);
      }
    }
  }

  render() {
    this.world.render();
    this.fx.drawOverlay(this.state === 'play' ? this.aim : null, this.blades);
    this.drawHealthBars();
  }
}
