// Cutting engine (3D): splits a triangle mesh by a plane.
// Geometries are non-indexed with two material groups:
//   group 0 = skin, group 1 = exposed flesh (cut caps).
// Each half gets a capped cross-section so the cut looks solid.
import * as THREE from 'three';

const EPS = 1e-5;

/** Prepare a geometry for slicing: non-indexed, single "skin" group, normals. */
export function prepGeometry(geom) {
  const g = geom.index ? geom.toNonIndexed() : geom;
  g.clearGroups();
  g.addGroup(0, g.attributes.position.count, 0);
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}

function triMaterials(geom) {
  const n = geom.attributes.position.count / 3;
  const mats = new Uint8Array(n);
  for (const gr of geom.groups) {
    for (let i = gr.start / 3; i < (gr.start + gr.count) / 3; i++) mats[i] = gr.materialIndex;
  }
  return mats;
}

function build(tris) {
  // tris: array of {a,b,c (Vector3), m}
  tris.sort((x, y) => x.m - y.m);
  const pos = new Float32Array(tris.length * 9);
  let i = 0;
  for (const t of tris) {
    pos[i++] = t.a.x; pos[i++] = t.a.y; pos[i++] = t.a.z;
    pos[i++] = t.b.x; pos[i++] = t.b.y; pos[i++] = t.b.z;
    pos[i++] = t.c.x; pos[i++] = t.c.y; pos[i++] = t.c.z;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  let start = 0;
  for (let k = 0; k < tris.length; k++) {
    if (k === tris.length - 1 || tris[k + 1].m !== tris[k].m) {
      g.addGroup(start * 3, (k - start + 1) * 3, tris[k].m);
      start = k + 1;
    }
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Cap polygon from intersection points: sort around centroid in-plane, fan triangulate. */
function capTris(points, normal, out) {
  if (points.length < 3) return;
  const c = new THREE.Vector3();
  for (const p of points) c.add(p);
  c.divideScalar(points.length);
  const u = new THREE.Vector3();
  if (Math.abs(normal.x) < 0.9) u.set(1, 0, 0); else u.set(0, 1, 0);
  u.cross(normal).normalize();
  const v = new THREE.Vector3().crossVectors(normal, u);
  const tmp = new THREE.Vector3();
  const sorted = points
    .map((p) => { tmp.subVectors(p, c); return { p, a: Math.atan2(tmp.dot(v), tmp.dot(u)) }; })
    .sort((x, y) => x.a - y.a);
  // drop near-duplicates
  const pts = [];
  for (const s of sorted) if (!pts.length || pts[pts.length - 1].distanceToSquared(s.p) > 1e-8) pts.push(s.p);
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < pts.length; i++) {
    const a = c, b = pts[i], d = pts[(i + 1) % pts.length];
    e1.subVectors(b, a); e2.subVectors(d, a); n.crossVectors(e1, e2);
    if (n.dot(normal) >= 0) out.push({ a: a.clone(), b: b.clone(), c: d.clone(), m: 1 });
    else out.push({ a: a.clone(), b: d.clone(), c: b.clone(), m: 1 });
  }
}

/**
 * Slice `geom` by `plane` (same coordinate space).
 * Returns { front, back } BufferGeometries (either may be null if empty).
 * front = side the plane normal points to.
 */
export function sliceGeometry(geom, plane) {
  const pos = geom.attributes.position;
  const mats = triMaterials(geom);
  const front = [], back = [], capPts = [];
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();

  const lerpPt = (p, q, dp, dq) => p.clone().lerp(q, dp / (dp - dq));

  for (let t = 0; t < pos.count / 3; t++) {
    A.fromBufferAttribute(pos, t * 3);
    B.fromBufferAttribute(pos, t * 3 + 1);
    C.fromBufferAttribute(pos, t * 3 + 2);
    const m = mats[t];
    const v = [A.clone(), B.clone(), C.clone()];
    const d = v.map((p) => { const x = plane.distanceToPoint(p); return Math.abs(x) < EPS ? 0 : x; });
    const pos_ = d.filter((x) => x > 0).length, neg_ = d.filter((x) => x < 0).length;

    if (neg_ === 0) { front.push({ a: v[0], b: v[1], c: v[2], m }); d.forEach((x, i) => { if (x === 0) capPts.push(v[i]); }); continue; }
    if (pos_ === 0) { back.push({ a: v[0], b: v[1], c: v[2], m }); continue; }

    // rotate so that v[0] is the lone vertex on its side (or the zero vertex)
    let lone = -1;
    for (let i = 0; i < 3; i++) {
      const s = Math.sign(d[i]);
      const others = [d[(i + 1) % 3], d[(i + 2) % 3]].map(Math.sign);
      if (s !== 0 && others[0] !== s && others[1] !== s) { lone = i; break; }
    }
    if (lone === -1) lone = d.findIndex((x) => x === 0);
    const i0 = lone, i1 = (lone + 1) % 3, i2 = (lone + 2) % 3;
    const p0 = v[i0], p1 = v[i1], p2 = v[i2];
    const d0 = d[i0], d1 = d[i1], d2 = d[i2];
    const side0 = d0 > 0 ? front : back;
    const sideOther = d0 > 0 ? back : front;

    if (d0 === 0) {
      // plane passes through p0, splits edge p1-p2
      const q = lerpPt(p1, p2, d1, d2);
      const s1 = d1 > 0 ? front : back, s2 = d2 > 0 ? front : back;
      s1.push({ a: p0, b: p1, c: q, m });
      s2.push({ a: p0, b: q, c: p2, m });
      capPts.push(p0.clone(), q.clone());
      continue;
    }
    const q1 = lerpPt(p0, p1, d0, d1);
    const q2 = lerpPt(p0, p2, d0, d2);
    side0.push({ a: p0, b: q1, c: q2, m });
    sideOther.push({ a: q1, b: p1, c: p2, m });
    sideOther.push({ a: q1, b: p2, c: q2, m });
    capPts.push(q1.clone(), q2.clone());
  }

  if (front.length && back.length && capPts.length >= 3) {
    const nFront = plane.normal.clone().negate(); // front piece's cap faces back toward the plane
    capTris(capPts, nFront, front);
    capTris(capPts, plane.normal.clone(), back);
  }
  return {
    front: front.length ? build(front) : null,
    back: back.length ? build(back) : null,
  };
}

/** Center a geometry on its bounding-box center; returns the offset that was removed. */
export function recenter(geom) {
  geom.computeBoundingBox();
  const c = new THREE.Vector3();
  geom.boundingBox.getCenter(c);
  geom.translate(-c.x, -c.y, -c.z);
  geom.computeBoundingSphere();
  return c;
}
