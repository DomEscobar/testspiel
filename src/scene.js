// Baut aus einer World die sichtbare Ebene
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { patch, lampMat, U } from './render.js';
import { corpse } from './rig.js';
import { CELL, WT, WALLH as H, DOORWAY, LIFT, DOOR } from './world.js';

export const A = { tex: {}, glb: {} };
const TEX = ['wallpaper', 'carpet', 'concrete', 'metal', 'tile', 'ceiling'].flatMap(n => n === 'ceiling' ? [n, n + '_n'] : [n, n + '_n', n + '_r']).concat('blood', 'posters', 'noise');
export const N_ASSETS = TEX.length + 7;
export async function loadAssets(base, tick) {
  const tl = new THREE.TextureLoader(), gl = new GLTFLoader(); gl.register(p => { p.textureLoader = new THREE.TextureLoader(p.options.manager); return { name: 'DL_img' }; }); // <img> statt fetch(blob:), das strenge CSPs sperren
  const b64 = n => fetch(base + 'mdl/' + n + '.json').then(r => r.json()).then(d => gl.parseAsync(Uint8Array.from(atob(d.glb), c => c.charCodeAt(0)).buffer, '')); // Ausweich, wo .glb nicht ausgeliefert wird
  await Promise.all([...TEX.map(n => tl.loadAsync(base + 'tex/' + n + '.webp').then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (!/_/.test(n) && n !== 'noise') t.colorSpace = THREE.SRGBColorSpace; A.tex[n] = t; tick(); })),
    ...['monster', 'hazmat', 'mould', 'arm', 'vending', 'cabinet', 'props'].map(n => gl.loadAsync(base + 'mdl/' + n + '.glb').catch(() => b64(n)).then(g => { A.glb[n] = g; tick(); }))]);
  for (const n of ['monster', 'mould', 'vending', 'cabinet', 'props']) A.glb[n].scene.traverse(o => { if (o.isMesh) prep(o.material, n === 'monster' ? { char: 1, spec: '1.1' } : n === 'mould' ? { char: 1, spec: '.5' } : { char: 1 }); });
  A.glb.props.scene.updateMatrixWorld(true);
}
const prep = (m, o) => { if (m.userData.p) return m; m.userData.p = 1; m.envMapIntensity = 0; return patch(m, o); };
const T = A.tex, std = (t, rep, { ns, ...o } = {}, p = {}) => { const c = k => { const x = T[t + k]?.clone(); if (x) { x.repeat.set(rep, rep); x.needsUpdate = true; } return x; }; const m = new THREE.MeshStandardMaterial({ map: c(''), normalMap: c('_n'), roughnessMap: c('_r') || null, roughness: 1, ...o }); if (ns) m.normalScale.set(ns, ns); return patch(m, p); };

class Geo { // sammelt Quader
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  quad(a, b, c, d, n, uv) { const k = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) this.n.push(...n); this.u.push(...uv); this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  box(x0, y0, z0, x1, y1, z1, bottom, top) {
    const q = (a, b, c, d, n, h) => this.quad(a, b, c, d, n, [a[h], a[1], b[h], b[1], c[h], c[1], d[h], d[1]]);
    q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], 0); q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], 0); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], 2); q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], 2);
    if (bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], [x0, z0, x1, z0, x1, z1, x0, z1]); if (top) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [x0, z1, x1, z1, x1, z0, x0, z0]);
  }
  mesh(m) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); const o = new THREE.Mesh(g, m); o.receiveShadow = o.castShadow = true; o.matrixAutoUpdate = false; return o; }
}
export const propMeshes = (src, name) => { const s = name ? src.scene.getObjectByName(name) : src.scene, o = []; s.updateMatrixWorld(true); s.traverse(m => { if (m.isMesh) o.push(m); }); return o; };
export function propClone(name) { const g = new THREE.Group(); for (const m of propMeshes(A.glb.props, name)) { const c = new THREE.Mesh(m.geometry, m.material); c.applyMatrix4(m.matrixWorld); c.castShadow = true; g.add(c); } return g; }
function inst(meshes, mats, parent) { const M = new THREE.Matrix4(); for (const m of meshes) { const I = new THREE.InstancedMesh(m.geometry, m.material, mats.length); mats.forEach((t, i) => I.setMatrixAt(i, M.multiplyMatrices(t, m.matrixWorld))); I.castShadow = I.receiveShadow = true; I.computeBoundingSphere(); parent.add(I); } }
const mat = (x, y, z, a = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), new THREE.Vector3(s, s, s));

export const LOOK = [
  { lamp: [.56, .47, .27], amb: [.006, .005, .003], fog: [.17, .135, .055], fd: .05, exp: 1.1 },
  { lamp: [.42, .54, .62], amb: [.004, .005, .007], fog: [.085, .125, .15], fd: .062, exp: 1.2 },
  { lamp: [.36, .52, .47], amb: [.004, .007, .0065], fog: [.07, .15, .13], fd: .055, exp: 1.12 },
];
export class Level {
  constructor(w) {
    this.w = w; const g = this.g = new THREE.Group(), L = w.lv % 3, S = w.size, lk = LOOK[L];
    const b = w.bake(16), lm = new THREE.DataTexture(b.data, b.W, b.W); lm.magFilter = lm.minFilter = THREE.LinearFilter; lm.needsUpdate = true;
    const cd = new Uint8Array(w.N * w.N * 4); w.lampsArr.forEach((l, i) => { if (l >= 0) cd[i * 4 + l] = 255; cd[i * 4 + 3] = 255; }); const cs = new THREE.DataTexture(cd, w.N, w.N); cs.needsUpdate = true; this.tx = [lm, cs];
    U.uLM.value = lm; U.uCells.value = cs; U.uSize.value = S; U.uLamp.value.setRGB(...lk.lamp); U.uAmb.value.setRGB(...lk.amb); U.uFog.value.setRGB(...lk.fog); U.uFogD.value = lk.fd; this.exp = lk.exp;
    const wm = L === 0 ? std('wallpaper', 1 / 2.4, { ns: .9 }) : L === 1 ? std('concrete', 1 / 2.85, { ns: 1.1 }) : std('tile', 1 / 1.6, { ns: .9 }, { refl: '.8', spec: '.6' });
    const fm = L === 0 ? std('carpet', 1 / 2.6, { ns: 1.3 }) : L === 1 ? std('concrete', 1 / 3.4, { ns: .8, color: 0x9a9a98 }, { wet: 1, refl: '1.6', spec: '.5' }) : std('tile', 1 / 1.6, { ns: .8, color: 0x9fc9c4 }, { refl: '.4' });
    const cm = L === 1 ? std('concrete', 1 / 4, { ns: .7, color: 0x8a8a88 }) : std('ceiling', 1 / 1.2, { ns: 1, roughness: .95 }); this.tm = L === 0 ? patch(new THREE.MeshStandardMaterial({ color: 0x8c7a4c, roughness: .6 })) : L === 1 ? std('metal', 1, { ns: .7 }) : std('metal', 1, { ns: .4, color: 0xb9d0cb });
    this.mm = std('metal', 1 / 1.2, { ns: .8, metalness: .3 }, { spec: '.8' }); this.mats = [wm, fm, cm, this.tm, this.mm];
    const W = new Geo(), F = new Geo(), C = new Geo(), R = new Geo(); for (const q of w.walls) { W.box(q[0], 0, q[1], q[2], H, q[3]); if (L !== 2) R.box(q[0] - .014, 0, q[1] - .014, q[2] + .014, L ? .06 : .11, q[3] + .014, 0, 1); }
    for (const h of w.headers) { const lift = h[4] === LIFT; if (lift) { W.box(h[0], 2.55, h[1], h[2], H, h[3], 1); continue; } W.box(h[0], 2.17, h[1], h[2], H, h[3], 1); const vert = h[2] - h[0] < h[3] - h[1], e = .03, t = .06; // Zarge
      if (vert) { R.box(h[0] - e, 0, h[1] - .001, h[2] + e, 2.17, h[1] + t); R.box(h[0] - e, 0, h[3] - t, h[2] + e, 2.17, h[3] + .001); R.box(h[0] - e, 2.11, h[1], h[2] + e, 2.21, h[3], 1, 1); } else { R.box(h[0] - .001, 0, h[1] - e, h[0] + t, 2.17, h[3] + e); R.box(h[2] - t, 0, h[1] - e, h[2] + .001, 2.17, h[3] + e); R.box(h[0], 2.11, h[1] - e, h[2], 2.21, h[3] + e, 1, 1); } }
    F.quad([0, 0, S], [S, 0, S], [S, 0, 0], [0, 0, 0], [0, 1, 0], [0, S, S, S, S, 0, 0, 0]); C.quad([0, H, 0], [S, H, 0], [S, H, S], [0, H, S], [0, -1, 0], [0, 0, S, 0, S, S, 0, S]);
    g.add(W.mesh(wm), F.mesh(fm), C.mesh(cm), R.mesh(this.tm)); g.children[2].castShadow = false;
    if (L === 2) { const wt = new THREE.Mesh(new THREE.PlaneGeometry(S, S), patch(new THREE.MeshStandardMaterial({ color: 0x0d3b38, roughness: .06, transparent: true, opacity: .62, depthWrite: false }), { water: 1, refl: '2.4', spec: '1.6' })); wt.rotation.x = -Math.PI / 2; wt.position.set(S / 2, .16, S / 2); wt.renderOrder = 2; g.add(wt); this.mats.push(wt.material); }
    // Lampen: auf das Deckenraster ausgerichtet
    const ln = w.N * w.N, lg = new THREE.PlaneGeometry(1.2, .6); lg.rotateX(Math.PI / 2); const li = new THREE.InstancedMesh(lg, lampMat(), ln), ag = new Float32Array(ln * 4), fr = []; w.lampsArr.forEach((l, i) => { if (l >= 0) ag[i * 4 + l] = 1; li.setMatrixAt(i, mat(w.cx(i), H - .012, w.cz(i))); fr.push(mat(w.cx(i), H - .015, w.cz(i))); }); lg.setAttribute('aG', new THREE.InstancedBufferAttribute(ag, 4)); li.frustumCulled = false; g.add(li); inst(propMeshes(A.glb.props, 'lampframe'), fr, g);
    // Moebel
    const by = {}; for (const p of w.propsArr) (by[p.t] ??= []).push(p); for (const t in by) { if (t === 'corpse') { by[t].forEach((p, i) => { const c = corpse(A.glb.hazmat, i + w.seed); c.position.set(p.x, 0, p.z); c.rotation.y = p.a; c.userData.mesh.material = this.cor ??= tinted(0x9a8a2c, 1); c.traverse(o => { o.frustumCulled = true; if (o.isSkinnedMesh) { o.computeBoundingSphere(); } }); g.add(c); }); continue; } inst(t === 'vending' || t === 'cabinet' ? propMeshes(A.glb[t]) : propMeshes(A.glb.props, t), by[t].map(p => mat(p.x, 0, p.z, p.a)), g); }
    if (w.pipes.length) inst(propMeshes(A.glb.props, 'pipes'), w.pipes.map(p => mat(p[0], H - .16, p[1])), g);
    // Plakate & Blut
    const qd = (list, tex, o) => { if (!list.length) return; const G = new Geo(); for (const d of list) { const c = Math.cos(d.r) * d.s / 2, s = Math.sin(d.r) * d.s / 2, tx = d.nz, tz = -d.nx, as = d.k >= 4 ? 1.33 : 1; const P = (a, b) => [d.x + tx * (a * c - b * s * as), d.y + a * s + b * c * as, d.z + tz * (a * c - b * s * as)]; const k = d.k % 4, u = (k % 2) * .5 + .004, v = (k < 2 ? .5 : 0) + .004, e = .492; G.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), [d.nx, 0, d.nz], [u, v, u + e, v, u + e, v + e, u, v + e]); } const m = G.mesh(patch(new THREE.MeshStandardMaterial({ map: T[tex], roughness: tex === 'blood' ? .25 : .7, transparent: tex === 'blood', depthWrite: tex !== 'blood', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), o)); m.castShadow = false; m.renderOrder = 1; this.mats.push(m.material); g.add(m); };
    qd(w.decals.filter(d => d.k >= 4), 'posters', {}); qd(w.decals.filter(d => d.k < 4), 'blood', { spec: '1' });
    { const G = new Geo(); for (const p of w.pools) { const c = Math.cos(p.r) * 1.1, s = Math.sin(p.r) * 1.1, y = L === 2 ? .165 : .012; G.quad([p.x - c + s, y, p.z + s + c], [p.x + c + s, y, p.z - s + c], [p.x + c - s, y, p.z - s - c], [p.x - c - s, y, p.z + s - c], [0, 1, 0], [.51, .51, .99, .51, .99, .99, .51, .99]); } const m = G.mesh(patch(new THREE.MeshStandardMaterial({ map: T.blood, roughness: .1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { spec: '1.4', refl: '1.2' })); m.castShadow = false; m.renderOrder = 3; g.add(m); this.mats.push(m.material); }
    this.lift(); this.items = new Map(); for (const i of w.itemsArr) this.addItem(i);
  }
  lift() {
    const w = this.w, l = w.lift, G = this.liftG = new THREE.Group(); G.position.set(l.px, 0, l.pz); G.rotation.y = Math.atan2(-l.dx, -l.dz); this.g.add(G); // +Z zeigt in den Raum
    G.add(propClone('liftframe'), propClone('cage')); this.doors = [-1, 1].map(s => { const d = propClone('liftdoor'); if (s > 0) d.rotation.y = 0; d.position.x = s * .45; G.add(d); return d; }); G.traverse(o => { if (o.isMesh && o.material.name === 'steel') o.material = this.steel ??= this.mm; });
    const lp = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), this.cabM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.45, 1.1) })); lp.rotation.x = Math.PI / 2; lp.position.set(0, 2.41, -1); G.add(lp);
    const p = propClone('panel'); p.position.set(w.panel.x, 1.35, w.panel.z); p.rotation.y = G.rotation.y; this.g.add(p); this.plamps = []; for (let i = 0; i < w.need; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.026, 10, 8), new THREE.MeshBasicMaterial()); m.position.set((i - (w.need - 1) / 2) * .1, .25, .1); p.add(m); this.plamps.push(m); const f = propClone('fuse'); f.scale.setScalar(.95); f.position.set((i - (w.need - 1) / 2) * .1, .03, .11); f.visible = false; p.add(f); m.userData.f = f; } this.setFuses(0);
  }
  setFuses(n) { this.plamps.forEach((m, i) => { m.material.color.setRGB(...(i < n ? [.15, 2.2, .4] : [2.4, .12, .06])); m.userData.f.visible = i < n; }); }
  setDoor(k) { this.w.doorOpen = k; this.doors.forEach((d, i) => d.position.x = (i ? 1 : -1) * (.45 + k * .86)); }
  addItem(i) { if (this.items.has(i.id)) return; const g = propClone(i.t), y = this.w.lv % 3 === 2 ? .17 : 0; g.position.set(i.x, y + (i.t === 'fuse' ? .21 : i.t === 'syringe' ? .05 : 0), i.z); if (i.t === 'syringe') g.rotation.z = 1.35; g.rotation.y = i.id * 2.4; const s = i.t === 'fuse' ? 1 : i.t === 'syringe' ? 1.5 : 1.45; g.scale.setScalar(s); const sp = new THREE.Sprite(glow(i.t)); sp.scale.setScalar(i.t === 'fuse' ? 1.7 : .95); sp.position.set(0, i.t === 'fuse' ? 0 : .08, 0); const h = new THREE.Group(); h.add(g); sp.position.copy(g.position); h.add(sp); h.userData = { i, sp }; this.g.add(h); this.items.set(i.id, h); }
  removeItem(id) { const h = this.items.get(id); if (h) { this.g.remove(h); this.items.delete(id); return true; } }
  update(t) { for (const h of this.items.values()) { const i = h.userData.i; h.userData.sp.material.opacity = 1; const p = i.t === 'fuse' ? .75 + .25 * Math.sin(t * 5 + i.id) : .8 + .2 * Math.sin(t * 2 + i.id); h.userData.sp.scale.setScalar((i.t === 'fuse' ? 1.7 : .9) * p); } }
  dispose() { this.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); this.g.children.forEach(o => { if (o.isMesh && !o.isInstancedMesh) o.geometry.dispose(); }); this.tx.forEach(t => t.dispose()); for (const m of this.mats) { for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k] && m[k] !== T.blood && m[k] !== T.posters) m[k].dispose(); m.dispose(); } this.g.removeFromParent(); }
}
const GC = { fuse: [1, .42, .08], can: [1, .16, .1], pills: [.5, .6, .7], cushion: [1, .4, .5], syringe: [.45, 1, .2] }, gm = {}; let gt;
export function glowTex() { if (gt) return gt; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(.25, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return gt = new THREE.CanvasTexture(c); }
const glow = t => gm[t] ??= new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color(...GC[t]).multiplyScalar(t === 'fuse' ? .9 : .42), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
export const COLORS = [['Gelb', '#e0b01f'], ['Rot', '#d4472b'], ['Türkis', '#2ea79a'], ['Lila', '#8f63c9']];
export function tinted(c, gore = 0) { const m = A.glb.hazmat.scene.getObjectByProperty('isSkinnedMesh', true).material.clone(); m.userData = { u: { uTint: { value: new THREE.Color(c) }, uGore: { value: gore } } }; return patch(m, { char: 1, hue: 1, u: 1, ...(gore ? { gore: 1 } : {}) }); }
export function armMat(c) { let s; A.glb.arm.scene.traverse(o => { if (o.isMesh) s = o; }); const m = s.material.clone(); m.userData = { u: { uTint: { value: new THREE.Color(c) }, uGore: { value: 0 } } }; return { geo: s.geometry, mw: (s.updateWorldMatrix(true, false), s.matrixWorld.clone()), mat: patch(m, { char: 1, hue: 1, gore: 1, u: 1, off: '0.' }) }; }
