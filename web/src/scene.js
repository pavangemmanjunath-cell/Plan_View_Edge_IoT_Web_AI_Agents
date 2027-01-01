import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { G, inbound, outbound, recheck, at, polar, laneX, bayAngle, bayR, bayY, levelY, gateX, collectorZ, GATE_Z } from './paths.js';

export const TIER_COLORS = ['#1f8a8c', '#e07a1f', '#b3203a', '#6b3fa0'];
const V = 1, BOARD = 25, CLEAR = 1.1, START_AT = 7200, OPEN = 5.5 * 3600;
export const PHASES = { boarding: 'Boarding', inbound: 'On the way in', viewing: 'At the viewpoint', outbound: 'On the way out', recheck: 'Re-check yard', sos: 'Quick exit' };
export const clockText = s => { const m = Math.floor((s + OPEN) / 60); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const LIFTS = [-58, 0, 58].map(d => d * Math.PI / 180), R_WALK = 22.6;
const C = c => new THREE.Color(c).convertSRGBToLinear();

// Joins small geometries into one, with a colour per part.
function merge(parts) {
  const pos = [], nor = [], col = [];
  for (const [g0, color, x = 0, y = 0, z = 0, ry = 0, rx = 0] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0)).setPosition(x, y, z));
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    const c = C(color); for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); m.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return m;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const ball = (r, n = 8) => new THREE.SphereGeometry(r, n, Math.max(5, n - 2));

function person(cloth, hair, x, y, z, k = 1) {
  return [[cyl(0.15 * k, 0.22 * k, 0.55 * k, 7), cloth, x, y + 0.28 * k, z], [ball(0.14 * k), '#a9714b', x, y + 0.7 * k, z], [ball(0.145 * k), hair, x, y + 0.745 * k, z - 0.03]];
}
const CLOTH = ['#d8443c', '#f2c14e', '#3f7cac', '#f4efe6', '#7a9e4b', '#c65f8e'], HAIR = ['#1c1613', '#1c1613', '#d9d6d0', '#2b1c14', '#1c1613', '#b9b6b0'];

// Our own pod: a small open pavilion on a four-wheel rail bogie.
function podShell(len) {
  const p = [[box(1.3, 0.16, len), '#ffffff', 0, 0.42, 0], [box(0.08, 0.42, len), '#ffffff', 0.62, 0.68, 0], [box(0.08, 0.42, len), '#ffffff', -0.62, 0.68, 0], [box(1.3, 0.5, 0.1), '#ffffff', 0, 0.72, -len / 2 + 0.05], [box(1.16, 0.26, 0.1), '#ffffff', 0, 0.6, len / 2 - 0.05]];
  return merge(p);
}
function podTrim(len) {
  const p = [], h = 1.98;
  for (const x of [-0.58, 0.58]) for (const z of [-len / 2 + 0.12, len / 2 - 0.12]) p.push([cyl(0.035, 0.035, 1.2, 6), '#e2ab3b', x, 1.42, z]);
  const roof = cyl(0.8, 0.8, len + 0.1, 16); roof.rotateX(Math.PI / 2); roof.scale(1, 0.42, 1); roof.translate(0, h, 0); p.push([roof, '#efdcb8']);
  p.push([ball(0.12), '#e2ab3b', 0, h + 0.4, 0], [cyl(0.01, 0.06, 0.22, 6), '#e2ab3b', 0, h + 0.55, 0]);
  for (const x of [-0.5, 0.5]) for (const z of [-len / 3, len / 3]) { const w = cyl(0.17, 0.17, 0.1, 10); w.rotateZ(Math.PI / 2); p.push([w, '#2c2a2a', x, 0.19, z]); }
  p.push([cyl(0.09, 0.09, 0.06, 12), '#ff2222', 0.62, 0.98, 0.1], [cyl(0.13, 0.13, 0.04, 12), '#ffffff', 0.62, 0.94, 0.1]);
  for (const [x, z] of [[0.52, len / 2 + 0.02], [0.52, -len / 2 - 0.02], [0.62, 0], [-0.62, 0]]) p.push([box(0.12, 0.1, 0.12), '#1c1613', x, 1.7, z]);
  for (let z = -len / 2 + 0.55; z < len / 2; z += 0.85) p.push([box(1.1, 0.14, 0.42), '#7d2030', 0, 0.62, z - 0.1]);
  return merge(p);
}
function podPeople(n, len) {
  const p = []; for (let i = 0; i < n; i++) { const row = Math.floor(i / 2), child = i === 3; p.push(...person(CLOTH[i % 6], HAIR[i % 6], i % 2 ? 0.28 : -0.28, 0.66, -len / 2 + 0.5 + row * 0.85, child ? 0.72 : 1)); } return merge(p);
}

// Twin rails with sleepers along a path.
function rails(group, pts, mats, sleepers = true) {
  for (const o of [-0.5, 0.5]) {
    const v = [], idx = [];
    pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, sx = (b[2] - a[2]) / L, sz = -(b[0] - a[0]) / L;
      for (const w of [o - 0.06, o + 0.06]) v.push(p[0] + sx * w, p[1] + 0.02, p[2] + sz * w);
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals(); group.add(new THREE.Mesh(g, mats.rail));
  }
  if (!sleepers) return;
  const n = Math.floor(pts.length / 2), im = new THREE.InstancedMesh(box(1.45, 0.08, 0.26), mats.sleeper, n), d = new THREE.Object3D();
  for (let i = 0; i < n; i++) { const a = pts[i * 2], b = pts[Math.min(pts.length - 1, i * 2 + 1)]; d.position.set(a[0], a[1] - 0.05, a[2]); d.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }
  group.add(im);
}

// An invented monument: an open ring of columns around a stone needle. It copies no real building and belongs to no faith.
function monument() {
  const g = new THREE.Group(), parts = [], stone = '#e8c98a', light = '#f6e3b4', red = '#a63a2e', teal = '#2c7f7a', gold = '#e2ab3b', z0 = -6, N = 14, R = 7.4;
  for (let i = 0; i < 4; i++) parts.push([cyl(10.6 - i * 0.8, 10.9 - i * 0.8, 0.5, 48), i % 2 ? red : light, 0, 0.25 + i * 0.5, z0]);
  for (let i = 0; i < N; i++) {
    const a = (i + 0.5) / N * Math.PI * 2, x = Math.sin(a) * R, z = z0 + Math.cos(a) * R;
    parts.push([cyl(0.36, 0.46, 8.6, 12), stone, x, 6.3, z], [cyl(0.72, 0.72, 0.4, 12), gold, x, 2.2, z], [cyl(0.78, 0.5, 0.6, 12), light, x, 10.7, z], [ball(0.34), gold, x, 12.75, z]);
  }
  // Ring beam, in short straight pieces
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, w = 2 * Math.PI * R / 28 + 0.3; for (const [h, y, c, d] of [[0.7, 11.3, light, 1.5], [0.35, 11.85, teal, 1.75], [0.35, 12.2, red, 1.5]]) { const b = box(w, h, d); b.rotateY(a); parts.push([b, c, Math.sin(a) * R, y, z0 + Math.cos(a) * R]); } }
  // The needle in the middle
  let y = 2; for (const [w, h, c] of [[5, 1, light], [4.2, 0.8, red], [3.4, 0.8, light]]) { parts.push([box(w, h, w), c, 0, y + h / 2, z0]); y += h; }
  const needle = new THREE.CylinderGeometry(0.85, 1.75, 17, 4, 1).toNonIndexed(); needle.rotateY(Math.PI / 4); needle.computeVertexNormals(); parts.push([needle, stone, 0, y + 8.5, z0]);
  const tip = new THREE.CylinderGeometry(0.02, 0.85, 1.6, 4, 1).toNonIndexed(); tip.rotateY(Math.PI / 4); tip.computeVertexNormals(); parts.push([tip, gold, 0, y + 17.8, z0]);
  for (const x of [-2.9, 2.9]) parts.push([cyl(0.06, 0.09, 2.6, 8), gold, x, 3.3, 0.2], [cyl(0.42, 0.12, 0.2, 12), gold, x, 4.6, 0.2]);
  const m = new THREE.Mesh(merge(parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 })); m.castShadow = m.receiveShadow = true; g.add(m);
  const flames = [[-2.9, 4.95, 0.2], [2.9, 4.95, 0.2]].map(p => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.55, 8), new THREE.MeshBasicMaterial({ color: '#ffb52e' })); f.position.set(...p); g.add(f); return f; });
  const glow = new THREE.PointLight('#ffb765', 0.9, 22, 1.6); glow.position.set(0, 5.4, 1.8); g.add(glow);
  return { g, flames };
}

export function createScene(canvas, labelBox, hooks = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: false });
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(); scene.background = C('#f8d9a6'); scene.fog = new THREE.Fog(C('#f8d9a6'), 170, 420);
  const cam = new THREE.PerspectiveCamera(42, 2, 0.1, 700), ctl = new OrbitControls(cam, canvas);
  ctl.enableDamping = true; ctl.maxPolarAngle = 1.53; ctl.minDistance = 6; ctl.maxDistance = 210; ctl.enableZoom = false;
  scene.add(new THREE.HemisphereLight('#fff3d9', '#8a6a48', 0.5));
  const sun = new THREE.DirectionalLight('#fff0cf', 0.82); sun.position.set(55, 90, 95); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 10, far: 260 }); sun.shadow.bias = -0.0008; scene.add(sun);
  const flat = (geo, color, y) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: C(color), roughness: 1 })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; scene.add(m); return m; };
  flat(new THREE.CircleGeometry(400, 48), '#8fa85a', -0.3); const plaza = flat(new THREE.PlaneGeometry(148, 124), '#dcc59a', -0.02); plaza.position.z = 26; const court = flat(new THREE.RingGeometry(9.6, 10.1, 64), '#a63a2e', 0.03); court.position.z = 0.5;
  // Trees and hills
  const tree = merge([[cyl(0.3, 0.45, 3, 6), '#6b4a2f', 0, 1.5, 0], [ball(2.1, 9), '#5f8a3f', 0, 4.2, 0], [ball(1.5, 8), '#739e4a', 1.1, 5.2, 0.4], [ball(1.4, 8), '#517a38', -1.1, 4.9, -0.5]]);
  const trees = new THREE.InstancedMesh(tree, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 110), dummy = new THREE.Object3D();
  for (let i = 0; i < 110; i++) { const a = i * 2.399, r = 96 + (i * 37 % 90); dummy.position.set(Math.cos(a) * r, -0.3, 22 + Math.sin(a) * r); if (Math.sin(a) * r > 60) dummy.position.y = -50; dummy.scale.setScalar(0.8 + (i * 13 % 10) / 12); dummy.updateMatrix(); trees.setMatrixAt(i, dummy.matrix); } scene.add(trees);
  for (const [x, z, r, c] of [[-150, -190, 90, '#a9ba78'], [20, -240, 120, '#b9c48b'], [180, -200, 100, '#a1b471']]) { const h = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 12), new THREE.MeshStandardMaterial({ color: C(c), roughness: 1 })); h.scale.y = 0.34; h.position.set(x, -6, z); scene.add(h); }
  // Solar rows, a power house and three wind turbines, south-west and behind the monument
  const green = [], turn = []; for (let row = 0; row < 4; row++) for (let i = 0; i < 9; i++) { const x = -88 + i * 6.2, z = -46 - row * 6.5; green.push([box(5.6, 0.16, 3.4).rotateX(0.5), '#1f3d66', x, 1.7, z], [box(5.8, 0.08, 3.6).rotateX(0.5), '#d8dee2', x, 1.6, z], [cyl(0.09, 0.09, 1.5, 6), '#8a8f92', x, 0.75, z]); }
  green.push([box(7, 4, 5), '#e9ecdf', -66, 2, -34], [box(7.4, 0.5, 5.4), '#2f7a3c', -66, 4.2, -34]); const GRID = new THREE.Mesh(merge(green), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 })); GRID.castShadow = true; scene.add(GRID);
  for (const [x, z, k] of [[-62, -92, 1.15], [-26, -104, 1.35], [44, -96, 1.2]]) { const t = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: '#f7f7f2', roughness: 0.6 }), mast = new THREE.Mesh(cyl(0.35, 0.85, 27, 14), white), hub = new THREE.Group(); mast.position.y = 13.5; hub.position.set(0, 27, 1.5); hub.add(new THREE.Mesh(ball(0.9, 12), white)); for (let b = 0; b < 3; b++) { const arm = new THREE.Group(), blade = new THREE.Mesh(box(1.1, 12, 0.18), white); blade.position.y = 6.4; arm.rotation.z = b * Math.PI * 2 / 3; arm.add(blade); hub.add(arm); } t.add(mast, hub); t.position.set(x, 0, z); t.scale.setScalar(k); scene.add(t); turn.push(hub); }
  const T = monument(); scene.add(T.g);

  const mats = { rail: new THREE.MeshStandardMaterial({ color: C('#5d5a5a'), metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }), sleeper: new THREE.MeshStandardMaterial({ color: C('#9c7a55'), roughness: 1 }), slab: new THREE.MeshStandardMaterial({ color: C('#f3e6cb'), roughness: 0.9 }), slabEdge: new THREE.MeshStandardMaterial({ color: C('#a63a2e'), roughness: 0.8 }), vc: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), lift: new THREE.MeshStandardMaterial({ color: C('#1c9c5b'), roughness: 0.6, transparent: true, opacity: 0.55 }) };
  let built = null, standing = null, cfg = null, clock = 0, L = [], pods = [], speed = 10, paused = false, held = false, ridePod = null, served = 0, seq = 0, credit = [0, 0, 0, 0], raf = 0, last = 0, goal = null, moved = false;
  const MAX = 1500; let shell, trim, folk, carts = [];
  const figure = new THREE.Mesh(merge([...person('#ff5a1f', '#1c1613', 0, 0, 0, 1.05), [cyl(0.05, 0.05, 0.5, 6), '#ff5a1f', 0.2, 0.62, 0, 0, 0.5], [cyl(0.05, 0.05, 0.5, 6), '#ff5a1f', -0.2, 0.62, 0, 0, 0.5]]), mats.vc); figure.visible = false; scene.add(figure);
  const beacon = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.8, 4), new THREE.MeshBasicMaterial({ color: '#ff2222' })); beacon.rotation.x = Math.PI; beacon.visible = false; scene.add(beacon);
  // Moving crowd: visitors walk up to the entrances and families walk away at the way out.
  const DWELL = [60, 120, 300, 600]; let flow = 0, units = new Map(), byTicket = new Map(), feeds = [], feedAt = 0, picked = null;
  let folks = [], walkers = []; const stepper = new THREE.Object3D(); let walk = 0;
  function crowd(dt) {
    walk += dt * (held ? 0 : 1); const cnt = folks.map(() => 0);
    for (const w of walkers) { const m = w.v, j = cnt[m]++; let x, z, ry; if (w.out) { const s = (walk * 0.55 + w.o) % 26; x = -66 - s * 0.35; z = 56 + s; ry = 0; x += w.dx; } else { const s = (walk * 0.16 + w.o) % 9; x = w.x + w.dx * (0.4 + (9 - s) * 0.12); z = GATE_Z + 12.2 - s; ry = Math.PI; }
      stepper.position.set(x, 0.05 + Math.abs(Math.sin(walk * 2.4 + w.o * 9)) * 0.05, z); stepper.rotation.y = ry; stepper.scale.setScalar(w.k); stepper.updateMatrix(); folks[m].setMatrixAt(j, stepper.matrix); }
    folks.forEach((f, i) => { f.count = cnt[i]; f.instanceMatrix.needsUpdate = true; });
  }
  const labels = [];
  const label = (text, x, y, z, cls = '') => { const e = document.createElement('span'); e.textContent = text; e.className = cls; labelBox.appendChild(e); labels.push({ e, v: new THREE.Vector3(x, y, z) }); };

  function build(c) {
    cfg = c; if (built) { scene.remove(built); built.traverse(o => o.geometry && o.geometry.dispose()); } built = new THREE.Group(); scene.add(built);
    labels.splice(0).forEach(l => l.e.remove());
    const len = c.seats > 4 ? 2.75 : 2.1, n = c.levels; cfg.len = len;
    const im = (g, m, k = MAX) => { const o = new THREE.InstancedMesh(g, m, k); o.frustumCulled = false; o.count = 0; built.add(o); return o; };
    shell = im(podShell(len), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 })); trim = im(podTrim(len), mats.vc); folk = im(podPeople(c.seats, len), mats.vc);
    shell.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    const base = c => [box(0.62, 0.36, 0.8), c, 0, 0.38, 0];
    carts = [null,
      im(merge([base('#e2ab3b'), [box(0.62, 0.1, 0.4), '#7d2030', 0, 0.62, 0], [box(0.4, 0.5, 0.06), '#ffffff', 0, 0.9, 0], [box(0.24, 0.24, 0.08), '#1c1613', 0, 0.94, 0]]), mats.vc, 200),
      im(merge([base('#8a5a34'), [ball(0.16), '#f0a52e', -0.12, 0.7, 0.15], [ball(0.16), '#f0a52e', 0.12, 0.7, 0.12], [ball(0.16), '#f0a52e', 0, 0.7, -0.15], [ball(0.14), '#f0a52e', 0, 0.86, 0.05]]), mats.vc, 200),
      im(merge([base('#4aa3b5'), [cyl(0.2, 0.2, 0.6, 12), '#bfe6ee', 0, 0.85, -0.12], [cyl(0.07, 0.05, 0.16, 8), '#ffffff', -0.15, 0.64, 0.25], [cyl(0.07, 0.05, 0.16, 8), '#ffffff', 0.12, 0.64, 0.25]]), mats.vc, 200),
      im(merge([base('#4f7d45'), [ball(0.15), '#d8443c', -0.14, 0.62, 0.14], [ball(0.15), '#f2c14e', 0.13, 0.62, 0.1], [ball(0.15), '#c65f8e', 0, 0.62, -0.18], [ball(0.12), '#f4efe6', 0, 0.74, 0]]), mats.vc, 200)];
    L = [];
    for (let l = 0; l < n; l++) {
      const inn = inbound(l), out = outbound(l), re = recheck(l), y = levelY(l);
      rails(built, inn.pts, mats); rails(built, out.pts, mats);
      const s = new THREE.Shape(); const A0 = -Math.PI / 2 - G.arc - 0.08, A1 = -Math.PI / 2 + G.arc + 0.08; s.absarc(0, 0, 23.8, A0, A1, false); s.absarc(0, 0, 12.4, A1, A0, true);
      const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.26, bevelEnabled: false, curveSegments: 40 }), [mats.slab, mats.slabEdge]); slab.rotation.x = -Math.PI / 2; slab.position.y = y - 0.34; slab.castShadow = slab.receiveShadow = true; built.add(slab);
      const step = new THREE.Shape(); step.absarc(0, 0, 19.5, A0 + 0.06, A1 - 0.06, false); step.absarc(0, 0, 16.8, A1 - 0.06, A0 + 0.06, true);
      const st = new THREE.Mesh(new THREE.ExtrudeGeometry(step, { depth: 0.6, bevelEnabled: false, curveSegments: 40 }), mats.slab); st.rotation.x = -Math.PI / 2; st.position.y = y - 0.08; built.add(st);
      const col = []; for (let i = 0; i <= 6; i++) { const a = -G.arc + i / 6 * 2 * G.arc, [x, z] = polar(23.4, a), h = l ? G.lift : y; col.push([cyl(0.16, 0.16, h, 8), '#e2ab3b', x, y - h / 2 - 0.2, z]); }
      for (let i = 0; i <= 44; i++) { const a = -G.arc + i / 44 * 2 * G.arc, [x, z] = polar(23.7, a); col.push([box(1.12, 0.06, 0.06), '#a63a2e', x, y + 0.9, z, a * -1], [box(0.05, 0.95, 0.05), '#a63a2e', x, y + 0.42, z]); }
      built.add(new THREE.Mesh(merge(col), mats.vc));
      L.push({ inn, out, re, y, next: 0, free: new Array(G.slots).fill(0), exits: [], gates: [], closed: false, lag: 0, rate: 1, stop: false });
    }
    // Ramp posts
    const posts = []; for (let l = 1; l < n; l++) for (const P of [L[l].inn, L[l].out]) for (let i = 0; i < P.pts.length; i += 14) { const p = P.pts[i]; if (p[1] > 1.6 && Math.abs(p[0]) > 26) posts.push([cyl(0.09, 0.09, 1.1, 5), '#b08d57', p[0], p[1] - 0.65, p[2]]); }
    if (posts.length) built.add(new THREE.Mesh(merge(posts), mats.vc));
    folks = CLOTH.map((c, i) => im(merge(person(c, HAIR[i], 0, 0, 0)), mats.vc, 160));
    // Entrances with two boarding berths each
    walkers = Array.from({ length: 60 }, (_, i) => ({ out: true, v: i % 6, dx: (i * 5 % 7 - 3) * 0.7, o: i * 0.433, k: i % 4 === 2 ? 0.95 : 1.45 }));
    const g = [], pitch = Math.min(5, 87 / (c.gates - 1)), w = Math.min(4, pitch - 0.2);
    for (let i = 0; i < c.gates; i++) {
      const x = -gateX(i, c.gates), lv = Math.min(n - 1, Math.floor((c.gates - 1 - i) * n / c.gates)); L[lv].gates.push({ x, berths: [{ x: x - 0.74, ready: 0 }, { x: x + 0.74, ready: 0 }] });
      for (const s of [-1, 1]) g.push([cyl(0.13, 0.16, 3.3, 8), '#e8c98a', x + s * w / 2, 1.65, GATE_Z + 2.2]);
      g.push([box(w + 0.3, 0.4, 1.2), '#a63a2e', x, 3.4, GATE_Z + 2.2], [box(w - 0.3, 0.3, 0.9), '#f6e3b4', x, 3.75, GATE_Z + 2.2], [ball(0.2), '#e2ab3b', x, 4.05, GATE_Z + 2.2]);
      for (let k = 0; k < 8; k++) walkers.push({ v: (i + k) % 6, x, dx: ((k * 7 + i) % 5 - 2) * 0.5, o: k * 1.125 + (i % 3) * 0.3, k: k % 4 === 2 ? 0.95 : 1.45 });
      if (i % 2 === 0) g.push(...person('#18c4b0', '#ffffff', x + w / 2 + 0.05, 0.05, GATE_Z + 0.9, 1.5));
    }
    const gm = new THREE.Mesh(merge(g), mats.vc); gm.castShadow = true; built.add(gm);
    for (let l = 0; l < n; l++) { const xs = L[l].gates.map(q => q.x), z = collectorZ(l), lane = -laneX(l) * -1; const far = xs.length ? xs.reduce((a, b) => Math.abs(b - lane) > Math.abs(a - lane) ? b : a) : lane; const pts = []; for (let x = far; Math.abs(x - lane) > 3; x += Math.sign(lane - x) * 1) pts.push([x, 0.3, z]); if (pts.length > 2) rails(built, pts, mats); }
    // First check: one sensor arch per rail, and the re-check yard outside the building line
    const k = []; for (let l = 0; l < n; l++) { const x = laneX(l); for (const q of [-0.98, 0.98]) k.push([box(0.16, 2.9, 3.4), '#23404a', x + q, 1.45, 51.6], [box(0.05, 2.2, 3.0), '#5fd0d8', x + q * 0.9, 1.5, 51.6]); k.push([box(2.1, 0.2, 3.4), '#23404a', x, 2.95, 51.6], [box(1.4, 0.03, 4), '#4a4038', x, 0.02, 48]); }
    k.push([box(17, 0.05, 11), '#c9b48c', 65, 0.02, 46], [box(17, 1.6, 0.25), '#23404a', 65, 0.8, 40.5], [box(0.25, 1.6, 11), '#23404a', 73.4, 0.8, 46]); for (let i = 0; i < 3; i++) k.push([box(3.4, 2.6, 2.6), '#f6e3b4', 60.5 + i * 4.6, 1.3, 42.4], [box(3.8, 0.25, 3), '#23404a', 60.5 + i * 4.6, 2.7, 42.4]);
    built.add(new THREE.Mesh(merge(k), mats.vc));
    // Quick-exit lift towers
    const top = levelY(n - 1) + 2.6; for (const a of LIFTS) { const [x, z] = polar(25.3, a), m = new THREE.Mesh(box(2.6, top, 2.6), mats.lift); m.position.set(x, top / 2, z); m.rotation.y = -a; built.add(m); }
    // Support buildings, placed by direction
    const b = [], hut = (x, z, w, d, h, roof) => b.push([box(w, h, d), '#f6e3b4', x, h / 2, z], [box(w + 0.8, 0.35, d + 0.8), roof, x, h + 0.15, z], [box(w * 0.7, 0.3, d * 0.7), '#f6e3b4', x, h + 0.45, z]);
    hut(-48, -22, 16, 9, 4, '#7d2030'); hut(-66, 47, 6, 14, 3.4, '#e07a1f'); hut(48, -22, 12, 8, 3.4, '#2c7f7a'); b.push([cyl(4, 4, 0.5, 28), '#f6e3b4', 64, 0.2, 60], [cyl(3.5, 3.5, 0.54, 28), '#4aa3b5', 64, 0.22, 60]);
    built.add(new THREE.Mesh(merge(b), mats.vc));
    label('Viewpoint', 0, 24.6, -6); label(`${c.gates} entrances`, 4, 6, GATE_Z + 2); label('Viewing gallery', 0, levelY(n - 1) + 3.6, 21); label('Climb ramp', 46, levelY(n - 1) + 4, 28); label('First check', laneX(n - 1) - 3, 5, 52, 'chk'); label('Re-check yard', 66, 4.6, 45, 'chk'); label('Water', laneX(0) - 4, 2.6, 42); label('Recycling cart', laneX(0) - 7, 2.4, 33); label('Donation cart (north)', laneX(0) + 5, levelY(n - 1) + 2.6, 14); label('Food cart (south-east)', -laneX(0) - 4, 3.6, 48); label('Way out and shop pick-up', -64, 4, 53); label('Quick-exit lifts', ...(([x, z]) => [x, top + 1, z])(polar(25.3, LIFTS[2])), 'go'); label('Rail depot (south-west)', -48, 7, -22); label('Solar', -72, 5.5, -44); label('Wind', -26, 24, -100); label('Medical and help (north-west)', 48, 6.4, -22); label('Water fountain (north-east)', 64, 2.6, 60);
    pods = []; clock = 0; served = 0; credit = [0, 0, 0, 0]; ridePod = null; seq = 0; clock = START_AT; units = new Map(); byTicket = new Map(); picked = null; L.forEach((q, l) => { q.pool = []; q.made = 0; }); standing = null; for (const q of L) q.next = 0; plan(); pods = pods.filter(p => p.end > clock); pods.forEach(p => { if (p.leave < clock) p.counted = true; });
    renderer.shadowMap.needsUpdate = true;
  }

  // Books every pod a clear slot on the rail, a bay, and a merge gap on the way out.
  function plan() {
    L.forEach((q, l) => {
      const t = clock - q.lag; if (held) { q.next = Math.max(q.next, t + 60); return; }
      if (q.closed || !q.gates.length) return;
      const lane = laneX(l);
      while (q.next < t + 150) {
        let best = null; for (const g of q.gates) for (const b of g.berths) { const s1 = 9 + Math.abs(b.x - lane), e = Math.max(q.next, b.ready + BOARD + s1 / V); if (!best || e < best.e || (e === best.e && b.ready < best.b.ready)) best = { e, b, s1 }; }
        let bay = 0, tm = Infinity; for (let i = 0; i < G.slots; i++) { const d = q.inn.m.arc + G.rIn * (bayAngle(i) + G.arc) + G.rIn - bayR(i), e = Math.max(best.e, q.free[i] - d / V); if (e < tm - 0.01) { tm = e; bay = i; } }
        let c = 0; for (let i = 0; i < 4; i++) { credit[i] += cfg.mix[i]; if (credit[i] > credit[c] + 1e-9) c = i; } credit[c] -= 1;
        const peelIn = q.inn.m.arc + G.rIn * (bayAngle(bay) + G.arc), arrive = tm + (peelIn + G.rIn - bayR(bay)) / V, run = (bayR(bay) - G.rOut) / V, rest = (G.arc - bayAngle(bay)) * G.rOut / V; let leave = arrive + DWELL[c];
        q.exits = q.exits.filter(x => x > tm - 60); while (q.exits.some(x => Math.abs(x - (leave + run + rest)) < (cfg.len + CLEAR) / V - 0.05)) leave += 0.5; q.exits.push(leave + run + rest);
        q.free[bay] = leave + 6; q.next = tm + Math.max((cfg.len + CLEAR) / V, flow ? L.filter(x => !x.closed).length * 3600 / flow : 0); best.b.ready = tm - best.s1 / V + 3;
        const s0 = G.rOut * (bayAngle(bay) + G.arc);
        const id = ++seq, people = cfg.seats - (id * 7 % 25 < 8 ? 1 : 0), online = id * 13 % 10 < 8, ticket = `${online ? 'W' : 'S'}-${10000 + id}`, startsAt = tm - best.s1 / V - BOARD, endsAt = leave + run + (q.out.len - G.rOut * (bayAngle(bay) + G.arc)) / V;
        let u = q.pool.length && q.pool[0].free <= startsAt ? q.pool.shift().u : null; if (!u) { u = { id: `L${l + 1}-${String(++q.made).padStart(3, '0')}`, level: l + 1, trips: [] }; units.set(u.id, u); }
        const trip = { n: u.trips.length + 1, ticket, online, people, tier: c, start: startsAt, view: leave - arrive, end: endsAt, km: (best.s1 + arrive - tm + endsAt - leave) / 1000, late: leave - arrive - DWELL[c], note: '' }; u.trips.push(trip); byTicket.set(ticket, u.id); q.pool.push({ u, free: endsAt + 90 }); q.pool.sort((a, b) => a.free - b.free);
        pods.push({ unit: u.id, trip, id, l, gx: best.b.x, s1: best.s1, tm, bay, c, peelIn, arrive, leave, s0, food: c > 0, flag: seq % 100 === 40, start: tm - best.s1 / V - BOARD, end: leave + run + (q.out.len - s0) / V, yaw: Math.PI });
      }
    });
  }
  const o = [0, 0, 0, 0];
  function place(p) {
    const q = L[p.l], t = clock - q.lag; p.zone = 0;
    if (p.sos) { // walk out along the rear aisle to the nearest lift, then down
      const s = (t - p.sos.t) * 1.4, a0 = bayAngle(p.bay), r0 = bayR(p.bay), da = p.sos.a - a0, d1 = R_WALK - r0, d2 = Math.abs(da) * R_WALK, y0 = bayY(p.l, p.bay); let r = r0, a = a0, y = y0;
      if (s < d1) r = r0 + s; else if (s < d1 + d2) { r = R_WALK; a = a0 + da * (s - d1) / d2; } else { r = 25.3; a = p.sos.a; y = Math.max(0.3, y0 - (s - d1 - d2)); }
      const [x, z] = polar(r, a); o[0] = x; o[1] = y; o[2] = z; o[3] = p.yaw; p.phase = 'sos'; return true;
    }
    if (t < p.start) return false;
    const dep = p.tm - p.s1 / V;
    if (t < dep) { o[0] = p.gx; o[1] = 0.35; o[2] = GATE_Z; o[3] = Math.PI; p.phase = 'boarding'; return true; }
    if (t < p.tm) { const zc = collectorZ(p.l), lane = laneX(p.l), drop = GATE_Z - zc, sx = Math.abs(p.gx - lane) - 3, f = Math.max(0, drop + sx - (p.tm - t) * V); if (f < drop) { o[0] = p.gx; o[2] = GATE_Z - f; o[3] = Math.PI; } else { o[0] = p.gx + Math.sign(lane - p.gx) * (f - drop); o[2] = zc; o[3] = Math.sign(lane - p.gx) * Math.PI / 2; } o[1] = 0.35; p.phase = 'boarding'; return true; }
    if (t < p.arrive || (p.flag && t < p.end)) { const s = (t - p.tm) * V; if (p.flag && s > q.inn.m.scan) { const e = s - q.inn.m.scan; p.end = p.tm + (q.inn.m.scan + q.re.len) / V + 150; p.phase = 'recheck'; at(q.re, Math.min(e, q.re.len - 0.3), o); if (e > q.re.len - 9) o[2] += (p.id % 3 - 1) * 2.4 * Math.min(1, (e - q.re.len + 9) / 9); return true; }
      if (s < p.peelIn) { const m = q.inn.m; at(q.inn, s, o); p.zone = s > m.offer0 && s < m.offer1 ? 1 : s > m.water0 && s < m.goods0 ? 3 : s > m.goods0 && s < m.goods1 ? 4 : 0; p.phase = 'inbound'; return true; } const a = bayAngle(p.bay), r = G.rIn - (s - p.peelIn), k = (G.rIn - r) / (G.rIn - bayR(p.bay)), [x, z] = polar(r, a); o[0] = x; o[1] = levelY(p.l) + (bayY(p.l, p.bay) - levelY(p.l)) * k; o[2] = z; o[3] = Math.atan2(-x, -z); p.phase = 'inbound'; return true; }
    const a = bayAngle(p.bay), rb = bayR(p.bay);
    if (p.goLift !== undefined && t < p.leave) { startSos(p, p.goLift); return place(p); }
    if (t < p.leave) { const [x, z] = polar(rb, a); o[0] = x; o[1] = bayY(p.l, p.bay); o[2] = z; o[3] = Math.atan2(-x, -z); p.phase = 'viewing'; return true; }
    if (!p.counted) { p.counted = true; served++; }
    const s = (t - p.leave) * V, run = rb - G.rOut; p.phase = 'outbound';
    if (s < run) { const [x, z] = polar(rb - s, a), k = s / run, y0 = bayY(p.l, p.bay); o[0] = x; o[1] = y0 + (levelY(p.l) - 0.8 - y0) * k; o[2] = z; o[3] = Math.atan2(-x, -z); return true; }
    const e = p.s0 + s - run; if (e > q.out.len) return false; at(q.out, e, o); if (p.food && e > q.out.m.food0 && e < q.out.m.food1) p.zone = 2; return true;
  }
  function lifts(p) { const a0 = bayAngle(p.bay), t = clock - L[p.l].lag, wait = p.phase === 'viewing' ? 0 : Math.max(0, p.arrive - t); return LIFTS.map(a => wait + (R_WALK - bayR(p.bay) + Math.abs(a - a0) * R_WALK + bayY(p.l, p.bay)) / 1.4); }
  function startSos(p, i) { const t = clock - L[p.l].lag, a = LIFTS[i], walk = (R_WALK - bayR(p.bay) + Math.abs(a - bayAngle(p.bay)) * R_WALK) / 1.4, drop = bayY(p.l, p.bay) / 1.4; p.sos = { t, a, end: t + walk + drop + 30 }; p.trip.note = 'Left by quick exit'; return Math.round(walk + drop); }
  const info = p => ({ pod: p.unit, trip: p.trip, level: p.l + 1, phase: p.phase, alarm: p.alarm || '', eta: lifts(p) });
  const alive = () => pods.filter(p => p.x !== undefined && p.phase !== 'boarding' && !p.sos);
  // Live cameras: each feed renders the scene from a real position on the pod into a small picture.
  const FW = 224, FH = 140, rt = new THREE.WebGLRenderTarget(FW, FH), px = new Uint8Array(FW * FH * 4), eye = new THREE.PerspectiveCamera(78, FW / FH, 0.05, 300); rt.texture.encoding = THREE.sRGBEncoding;
  const SIDES = { cabin: [0, 1.62, 0.5, 0, 0.95, -0.7], front: [0, 1.7, 0.12, 0, 0.9, 6], back: [0, 1.7, -0.12, 0, 0.9, -6], left: [0.8, 1.5, 0, 6, 0.7, 0], right: [-0.8, 1.5, 0, -6, 0.7, 0] };
  function feed() {
    if (!feeds.length || clock === feeds.stamp) return; feedAt = (feedAt + 1) % feeds.length; if (feedAt === 0) feeds.stamp = paused ? clock : -1; const f = feeds[feedAt]; if (!f.canvas.isConnected) return;
    const p = f.pod(); f.last = p; const g = f.canvas.getContext('2d'); if (f.canvas.width !== FW) { f.canvas.width = FW; f.canvas.height = FH; }
    if (!p || p.x === undefined) { g.fillStyle = '#241315'; g.fillRect(0, 0, FW, FH); g.fillStyle = '#fff5e2'; g.font = '600 15px sans-serif'; g.textAlign = 'center'; g.fillText('In the depot', FW / 2, FH / 2); return; }
    const s = SIDES[f.side], half = cfg.len / 2, ez = f.side === 'cabin' || f.side === 'front' ? half + s[2] : f.side === 'back' ? s[2] - half : 0, c = Math.cos(p.yaw), n = Math.sin(p.yaw), W = (x, y, z) => [p.x + x * c + z * n, p.y + y, p.z - x * n + z * c];
    eye.position.set(...W(s[0], s[1], ez)); eye.lookAt(...W(s[3], s[4], s[5])); const ghost = beacon.visible; beacon.visible = false; renderer.setRenderTarget(rt); renderer.render(scene, eye); renderer.readRenderTargetPixels(rt, 0, 0, FW, FH, px); renderer.setRenderTarget(null); beacon.visible = ghost;
    const img = g.createImageData(FW, FH); for (let y = 0; y < FH; y++) img.data.set(px.subarray((FH - 1 - y) * FW * 4, (FH - y) * FW * 4), y * FW * 4); g.putImageData(img, 0, 0);
  }
  function summary(u) {
    const t = clock - L[u.level - 1].lag, done = u.trips.filter(x => x.end <= t), now = u.trips.find(x => x.start <= t && x.end > t), km = done.reduce((s, x) => s + x.km, 0), people = done.reduce((s, x) => s + x.people, 0), stops = u.trips.filter(x => x.note && x.start <= t).length;
    return { id: u.id, level: u.level, trips: done.length, people, km, fill: done.length ? people / done.length / cfg.seats : 0, onTime: done.length ? done.filter(x => x.late < 15).length / done.length : 1, events: stops, motor: Math.round(100 - (km * 9 % 62)), brake: Math.max(5, Math.round(98 - km * 0.6 - (u.id.charCodeAt(4) * 7 + u.id.charCodeAt(5)) % 18)), busy: !!now };
  }
  const tint = TIER_COLORS.map(C), alarm = C('#ff2222'), amber = C('#ffd21f'), pickC = C('#ffffff'), stat = { viewing: 0, moving: 0, boarding: 0 };
  function draw(dt) {
    let n = 0; const cn = [0, 0, 0, 0, 0]; stat.recheck = 0; stat.viewing = stat.moving = stat.boarding = 0; const kept = [];
    for (const p of pods) {
      const q = L[p.l], t = clock - q.lag; if (t > p.end || (p.sos && t > p.sos.end)) { if (p === ridePod) ridePod = null; if (p.alarm && hooks.onDone) hooks.onDone(p.unit); continue; } kept.push(p); if (!place(p) || n >= MAX) continue;
      if (p.phase === 'viewing') stat.viewing++; else if (p.phase === 'boarding') stat.boarding++; else if (p.phase === 'recheck') stat.recheck++; else stat.moving++;
      let d = o[3] - p.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); p.yaw += d * Math.min(1, dt * 1.6); p.x = o[0]; p.y = o[1]; p.z = o[2];
      if (p === ridePod) { dummy.scale.setScalar(0.001); } else dummy.scale.setScalar(1);
      dummy.position.set(o[0], o[1], o[2]); dummy.rotation.set(0, p.yaw, 0); dummy.updateMatrix(); shell.setMatrixAt(n, dummy.matrix); trim.setMatrixAt(n, dummy.matrix); folk.setMatrixAt(n, dummy.matrix); shell.setColorAt(n, p.sos || p.alarm || p === (standing && standing.p) ? alarm : p.unit === picked ? pickC : p.phase === 'recheck' ? amber : tint[p.c]); n++;
      dummy.scale.setScalar(1);
      if (p.zone) { dummy.translateX(1.08); dummy.updateMatrix(); if (cn[p.zone] < 200) carts[p.zone].setMatrixAt(cn[p.zone]++, dummy.matrix); }
    }
    pods = kept; const st = standing && standing.p; figure.visible = beacon.visible = !!st && ridePod !== st;
    if (st) { const up = standing.seated ? 0 : 1; const c = Math.cos(st.yaw), n = Math.sin(st.yaw), side = c * (cam.position.x - st.x) - n * (cam.position.z - st.z) > 0 ? 1 : -1, out = up ? 0.72 * side : 0.28 * side; figure.position.set(st.x + c * out, st.y + 0.62 + (up ? 0.16 : -0.1), st.z - n * out); figure.rotation.set(0, st.yaw, 0); figure.scale.set(1, up ? 1.5 : 1, 1); beacon.position.set(st.x, st.y + 3.5 + Math.sin(performance.now() / 160) * 0.15, st.z); }
    for (const m of [shell, trim, folk]) { m.count = n; m.instanceMatrix.needsUpdate = true; } shell.instanceColor.needsUpdate = true; for (let i = 1; i < 5; i++) { carts[i].count = cn[i]; carts[i].instanceMatrix.needsUpdate = true; }
  }
  const views = { overview: [[0, 62, 128], [0, 3, 16]], gates: [[14, 17, 100], [2, 1, 60]], gallery: [[26, 17, 41], [0, 6, 6]], viewpoint: [[1.6, 7, 17], [0, 8.4, -6]], food: [[-60, 15, 72], [-36, 2, 40]], check: [[56, 17, 74], [44, 0, 43]], water: [[17, 7, 50], [32, 1, 37]], top: [[0, 168, 27], [0, 0, 26]] };
  function view(name, now) {
    ridePod = null; if (name === 'ride') { ridePod = pods.filter(p => p.phase === 'inbound' && p.arrive - (clock - L[p.l].lag) > 25 && !p.flag).sort((a, b) => a.arrive - b.arrive)[0] || null; ctl.enabled = !ridePod; goal = null; return; }
    ctl.enabled = true; const [p, q] = views[name], k = name === 'viewpoint' ? 1 : Math.max(1, 1.32 / cam.aspect), v = new THREE.Vector3(...p), w = new THREE.Vector3(...q); v.sub(w).multiplyScalar(k).add(w); goal = { v, w }; if (now) { cam.position.copy(v); ctl.target.copy(w); goal = null; }
  }
  function size() { const r = canvas.parentElement.getBoundingClientRect(); if (!r.width) return; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); if (!moved) view('overview', true); }
  ctl.addEventListener('start', () => { moved = true; goal = null; });
  let down = null; const ray = new THREE.Raycaster();
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', e => { if (!down || !hooks.onPick || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; const b = canvas.getBoundingClientRect(); ray.setFromCamera({ x: (e.clientX - b.left) / b.width * 2 - 1, y: 1 - (e.clientY - b.top) / b.height * 2 }, cam); let best = null, d0 = 1.5; const v = new THREE.Vector3(); for (const p of pods) if (p.x !== undefined) { v.set(p.x, p.y + 1.1, p.z); const d = ray.ray.distanceToPoint(v), far = v.distanceTo(cam.position); if (d < 1.5 && (!best || far < best.far - 1 || (d < d0 && far < best.far + 1))) { best = { p, far }; d0 = d; } } if (best) { picked = best.p.unit; hooks.onPick(best.p.unit); } });
  const ro = new ResizeObserver(size); ro.observe(canvas.parentElement);
  const tmp = new THREE.Vector3(); let tick = 0;
  let seen = true;
  function frame(now) {
    raf = requestAnimationFrame(frame); const real = Math.min(0.1, (now - last) / 1000 || 0); last = now; const dt = paused ? 0 : real * (ridePod ? Math.min(speed, 4) : speed); clock += dt; turn.forEach((h, i) => { h.rotation.z -= (paused ? 0 : real) * (0.9 + i * 0.12); });
    if (!built || !canvas.offsetParent) return; for (const q of L) { q.rate += ((q.stop ? 0 : q.speed || 1) - q.rate) * Math.min(1, real * 3); if (q.stop && q.rate < 0.02) q.rate = 0; q.lag += dt * (1 - q.rate); } crowd(dt); plan(); draw(dt);
    T.flames.forEach((f, i) => { f.scale.y = 1 + 0.16 * Math.sin(now / 130 + i * 2); });
    if (ridePod) { const p = ridePod, fx = Math.sin(p.yaw), fz = Math.cos(p.yaw); tmp.set(p.x + fx * 0.6, p.y + 1.75, p.z + fz * 0.6); cam.position.lerp(tmp, 0.35); const look = p.phase === 'viewing' ? [0, 4.6, -2] : [p.x + fx * 12, p.y + 0.9, p.z + fz * 12]; ctl.target.lerp(new THREE.Vector3(...look), 0.09); cam.lookAt(ctl.target); if (p.phase === 'outbound' && clock - L[p.l].lag - p.leave > 60) { ridePod = null; view('overview'); hooks.onRideEnd && hooks.onRideEnd(); } }
    else { if (goal) { const e = 1 - Math.exp(-real * 4); cam.position.lerp(goal.v, e); ctl.target.lerp(goal.w, e); if (cam.position.distanceTo(goal.v) < 0.2) goal = null; } ctl.update(); }
    if (seen) renderer.render(scene, cam); feed();
    // Labels: earlier ones win, later ones hide when they would overlap.
    const W = labelBox.clientWidth, H = labelBox.clientHeight, used = [];
    for (const l of labels) {
      tmp.copy(l.v).project(cam); l.w = l.w || l.e.offsetWidth || 120; const X = (tmp.x + 1) / 2 * W, Y = (1 - tmp.y) / 2 * H, w = l.w / 2 + 3;
      const vis = !ridePod && tmp.z < 1 && X > w && X < W - w && Y > 14 && Y < H - 14 && !(X - w < 490 && Y < 82) && !(X + w > W - 62 && Y < 116) && !used.some(u => Math.abs(u[0] - X) < u[2] + w && Math.abs(u[1] - Y) < 24);
      l.e.style.visibility = vis ? '' : 'hidden'; if (vis) { used.push([X, Y, w]); l.e.style.transform = `translate(-50%,-50%) translate(${X}px,${Y}px)`; }
    }
    if (++tick % 12 === 0 && hooks.onStats) hooks.onStats({ time: clockText(clock), levels: L.map(q => ({ closed: q.closed, stop: q.stop, speed: q.speed || 1, pods: pods.filter(p => L[p.l] === q && p.phase !== 'boarding').length })), feeds: feeds.map(f => f.last && f.last.x !== undefined ? { pod: f.last.unit, level: f.last.l + 1, phase: f.last.phase, alarm: f.last.alarm || '' } : null), ...stat, served: Math.round(served * cfg.seats * 0.92), ride: ridePod ? { phase: ridePod.phase, left: Math.max(0, Math.round(ridePod.leave - (clock - L[ridePod.l].lag))), tier: ridePod.c } : null });
  }
  const eyeOn = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; }); eyeOn && eyeOn.observe(canvas); // the rails keep running, but nothing is drawn while the view is off screen
  raf = requestAnimationFrame(frame);
  return {
    build, view, setSpeed: v => { speed = v; }, setPaused: v => { paused = v; }, hold: v => { held = v; },
    closeLevel: (l, v) => { if (L[l]) { L[l].closed = v; L[l].next = Math.max(L[l].next, clock - L[l].lag); } },
    zoom: k => { goal = null; moved = true; cam.position.sub(ctl.target).multiplyScalar(k).add(ctl.target); },
    screen() { // flag the next pod to reach the first check
      const w = p => p.tm + L[p.l].inn.m.scan / V - (clock - L[p.l].lag), p = pods.filter(q => !q.flag && !q.sos && w(q) > 1).sort((a, b) => w(a) - w(b))[0]; if (!p) return null; p.flag = true; p.trip.note = 'Sent to re-check'; return { pod: p.unit, level: p.l + 1, seconds: Math.round(w(p) + L[p.l].re.len) };
    },
    standUp() { // someone stands: that level brakes together and waits for a steward
      if (standing) return null; const c = pods.filter(q => q.phase === 'inbound' && !q.flag && q.y > (cfg.levels > 1 ? 2.5 : 0.5) && q.z < 26 && q.z > 8 && !L[q.l].stop), p = c[Math.floor(c.length / 2)] || pods.find(q => q.phase === 'inbound' && !q.flag); if (!p) return null;
      standing = { p, seated: false }; L[p.l].stop = true; ridePod = null; ctl.enabled = true; moved = true; goal = { v: new THREE.Vector3(p.x + 4.6, p.y + 3.4, p.z + 5.2), w: new THREE.Vector3(p.x, p.y + 1.2, p.z) }; setTimeout(() => { if (standing && standing.p === p) standing.seated = true; }, 9000);
      p.trip.note = 'Someone stood up'; return { pod: p.unit, level: p.l + 1 };
    },
    resume() { if (!standing) return; L[standing.p.l].stop = false; standing = null; },
    emergency() { const p = alive().filter(q => q.phase === 'viewing').sort((a, b) => b.l - a.l)[0]; if (!p) return null; const e = lifts(p), i = e.indexOf(Math.min(...e)); return { pod: p.unit, level: p.l + 1, lift: ['north', 'east', 'south'][i], seconds: startSos(p, i) }; },
    // Control room
    setFree: v => { DWELL[0] = v; }, setFlow: v => { flow = v; },
    setLevel(l, v) { const q = L[l]; if (!q) return; if (v.stop !== undefined) q.stop = v.stop; if (v.speed) q.speed = v.speed; if (v.closed !== undefined) { q.closed = v.closed; q.next = Math.max(q.next, clock - q.lag); } },
    press(type, unit) { const p = unit ? pods.find(q => q.unit === unit && q.phase && q.phase !== 'boarding' && !q.sos) : (a => a[Math.floor(Math.random() * a.length)])(alive().filter(q => q.phase === 'viewing' && !q.alarm)); if (!p || p.alarm) return null; p.alarm = type; p.trip.note = 'Safety button'; return info(p); },
    alarms: () => pods.filter(p => p.alarm).map(p => p.unit),
    send(unit, lift) { const p = pods.find(q => q.unit === unit && q.alarm); if (!p) return; if (p.phase === 'outbound') p.alarm = ''; else p.goLift = lift; },
    setFeeds(list) { feeds = list.map((f, i) => ({ ...f, pod: f.unit ? () => pods.find(p => p.unit === f.unit && p.x !== undefined && clock - L[p.l].lag >= p.start) || null : () => { const bad = pods.filter(p => p.alarm && !p.sos).concat(pods.filter(p => p.sos)); if (standing) bad.unshift(standing.p); if (bad[i]) return bad[i]; const s = feeds[i]; if (!s.keep || !pods.includes(s.keep) || s.keep.sos || bad.includes(s.keep)) { const a = alive().filter(p => (p.phase === 'viewing' || p.phase === 'inbound') && !feeds.some(x => x.keep === p) && !bad.includes(p)); s.keep = a[(i * 37 + tick) % Math.max(1, a.length)]; } return s.keep; } })); feeds.stamp = -1; feedAt = 0; },
    fleet: () => Array.from(units.values()).filter(u => u.trips[0].start <= clock).map(summary),
    find(text) { const k = text.trim().toUpperCase(); return units.has(k) ? k : byTicket.get(k) || null; },
    pod(id) { const u = units.get(id); if (!u) return null; const t = clock - L[u.level - 1].lag, p = pods.find(q => q.unit === id && q.start <= t); return { ...summary(u), now: p && p.phase ? { phase: p.phase, ticket: p.trip.ticket, people: p.trip.people, tier: p.c, alarm: p.alarm || '', standing: !!standing && standing.p === p && !standing.seated } : null, history: u.trips.filter(x => x.start <= t).slice(-40).reverse().map(x => ({ ...x, done: x.end <= t })) }; },
    follow(id) { const p = pods.find(q => q.unit === id && q.x !== undefined); picked = id; if (!p) return false; ridePod = null; ctl.enabled = true; moved = true; goal = { v: new THREE.Vector3(p.x + 9, p.y + 8, p.z + 13), w: new THREE.Vector3(p.x, p.y + 1, p.z) }; return true; },
    debug: () => ({ clock, lag: L.map(q => q.lag), pods: pods.filter(p => p.x !== undefined && !p.sos).map(p => [p.x, p.y, p.z, p.phase, p.l, p.id]), calls: renderer.info.render }),
    destroy() { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); },
  };
}
