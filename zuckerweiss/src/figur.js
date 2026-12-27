// Figuren: Haltung aus Blender, darueber Blick, Lidschlag, Atem und Lippen
import * as THREE from 'three'; import { glb } from './welt.js';
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), kl = (x, a, b) => Math.min(b, Math.max(a, x));
export class Figur {
  static async lade(n, welt) { const g = await glb(n); return new Figur(n, g, welt); }
  constructor(n, g, welt) {
    this.n = n; this.w = welt; this.o = new THREE.Group(); this.o.add(g.scene); this.b = {}; this.netze = []; g.scene.traverse(o => { if (o.isBone || /^auge/.test(o.name)) this.b[o.name] = o; if (o.isMesh) { o.frustumCulled = false; o.castShadow = !/wimper|braue|zahn|auge/.test(o.name); o.receiveShadow = true; const m = o.material; if (/wimper|braue|haar|spitze/.test(m.name)) { m.alphaTest = m.alphaTest || .35; m.transparent = false; m.depthWrite = true; m.side = THREE.DoubleSide; if (/wimper/.test(m.name)) o.castShadow = false; } if (m.name === 'haut') { m.roughness = 1.35; m.envMapIntensity = 1.4; } if (m.name === 'auge') { m.roughness = .08; m.envMapIntensity = 1.6; } if (o.morphTargetInfluences) this.netze.push(o); if (!/auge|haut/.test(m.name)) m.envMapIntensity = 1.7; if (welt.Q.stufe < 1) welt.schmal(m); } });
    this.mix = new THREE.AnimationMixer(g.scene); this.cl = Object.fromEntries(g.animations.map(a => [a.name, this.mix.clipAction(a)])); this.akt = null; this.m = {}; this.z = {}; this.blick = null; this.gy = 0; this.gp = 0; this.ey = 0; this.ep = 0; this.t = Math.random() * 9; this.lid = 2; this.weg = null; this.o.visible = false; welt.sz.add(this.o); this.r = .3; this.redet = null;
  }
  haltung(n, d = .5) { const a = this.cl[n]; if (!a || a === this.akt) return; a.reset().setEffectiveWeight(1).play(); if (this.akt) d ? this.akt.crossFadeTo(a, d, false) : this.akt.stop(); this.akt = a; }
  zeig(p, ry = 0) { this.o.visible = true; this.o.position.copy(p).setY(p.y || 0); this.o.rotation.set(0, ry, 0); this.w.extra.add(this.kol = { x: p.x, z: p.z, r: .26 }); return this; }
  weg_() { this.o.visible = false; this.w.extra.delete(this.kol); this.licht && (this.licht.visible = false); }
  zu(p) { this.o.rotation.y = Math.atan2(p.x - this.o.position.x, p.z - this.o.position.z); }
  miene(z) { this.z = { ...z }; }
  // gleitet einen Weg entlang; Schritte melden sich ueber den Rueckruf
  geh(punkte, v = .85, schritt) { return new Promise(ok => { this.weg = { p: punkte.map(p => p.clone().setY(0)), v, schritt, s: 0, ok }; }); }
  morph(n, v) { for (const o of this.netze) { const i = o.morphTargetDictionary[n]; if (i !== undefined) o.morphTargetInfluences[i] = v; } }
  kopf(o) { return this.b.head.getWorldPosition(o || new THREE.Vector3()).add(v2.set(0, .06, 0)); }
  schritt(dt, cam, mund) {
    if (!this.o.visible) return; this.t += dt; const w = this.weg; let tempo = 0;
    if (w) { const p = w.p[0]; v1.copy(p).sub(this.o.position).setY(0); const d = v1.length(); const s = w.v * dt; if (d <= s) { this.o.position.x = p.x; this.o.position.z = p.z; w.p.shift(); if (!w.p.length) { this.weg = null; w.ok(); } } else { v1.divideScalar(d); this.o.position.addScaledVector(v1, s); const zi = Math.atan2(v1.x, v1.z); let dr = zi - this.o.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); this.o.rotation.y += dr * Math.min(1, dt * 5); tempo = w.v; w.s += s; if (w.s > .55) { w.s = 0; w.schritt?.(this.o.position); } } this.kol.x = this.o.position.x; this.kol.z = this.o.position.z; }
    else if (this.dreh !== undefined && this.dreh !== null) { let dr = this.dreh - this.o.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); this.o.rotation.y += dr * Math.min(1, dt * 2.5); }
    for (const [b, q] of this.grund ??= ['spine_02', 'spine_03', 'neck_01', 'head', 'auge_l', 'auge_r'].filter(n => this.b[n]).map(n => [this.b[n], this.b[n].quaternion.clone()])) b.quaternion.copy(q);   // Blickdrehung des letzten Bilds zuruecknehmen
    this.mix.update(dt); for (const g of this.grund) g[1].copy(g[0].quaternion); if (this.n === 'gesche' && tempo) this.o.children[0].position.y = Math.abs(Math.sin(w.s / .55 * Math.PI)) * .012; else this.o.children[0].position.y *= .9;
    const a = Math.sin(this.t * 1.5), B = this.b; B.spine_02 && B.spine_02.rotateX(a * .008); B.spine_03 && B.spine_03.rotateX(-a * .012 + .01 * Math.sin(this.t * .37)); this.o.updateMatrixWorld(true);
    // Blick: Hals und Kopf folgen, die Augen gehen voraus
    let zy = 0, zp = 0; if (this.blick) { const z = this.blick === 'ich' ? cam.position : this.blick; this.kopf(v1); v2.copy(z).sub(v1); q1.copy(this.o.quaternion).invert(); v2.applyQuaternion(q1); if (this.liegt) { zy = kl(Math.atan2(v2.x, v2.y * -1), -1, 1) * 0 + 0; } zy = Math.atan2(v2.x, v2.z); zp = Math.atan2(-v2.y, Math.hypot(v2.x, v2.z)); if (Math.abs(zy) > 1.9) { zy = 0; zp = 0; } }
    const ky = kl(zy, -1.05, 1.05), kp = kl(zp, -.4, .45), f = Math.min(1, dt * 3.2); this.gy += (ky * .86 - this.gy) * f; this.gp += (kp * .8 - this.gp) * f; const g = Math.min(1, dt * 14); this.ey += (kl(zy - this.gy, -.5, .5) + Math.sin(this.t * .9) * Math.sin(this.t * 2.3) * .018 - this.ey) * g; this.ep += (kl(zp - this.gp, -.3, .3) - this.ep) * g;
    const dreh = (b, y, p, r = 0) => { if (!b) return; b.parent.getWorldQuaternion(q1); this.o.getWorldQuaternion(q2); q3.setFromEuler(e1.set(p, y, r, 'YXZ')); q3.premultiply(q2).multiply(q2.clone().invert()); b.quaternion.premultiply(q1.clone().invert().multiply(q3).multiply(q1)); b.updateMatrixWorld(true); };
    const wi = Math.sin(this.t * .53) * .02; dreh(B.neck_01, this.gy * .4, this.gp * .4); dreh(B.head, this.gy * .6 + wi, this.gp * .6 + (this.redet ? Math.sin(this.t * 3.1) * .012 : 0), (this.neig || 0) + Math.sin(this.t * .41) * .012); dreh(B.auge_l, this.ey, this.ep); dreh(B.auge_r, this.ey, this.ep);
    this.lid -= dt; let bl = 0; if (this.lid < .16) { bl = Math.sin(Math.max(0, this.lid) / .16 * Math.PI); if (this.lid <= 0) this.lid = 2.2 + Math.random() * 3.6; } if (this.zuAugen) bl = 1; const M = this.m, z = { smile: 0, sorge: 0, ernst: 0, open: 0, rund: 0, breit: 0, ...this.z }; z.sorge = Math.max(z.sorge, (this.n === 'gesche' ? .55 : .42) - z.ernst * .3); if (this.redet) { z.open += kl(mund[0] * .55, 0, .34); z.breit += kl(mund[1] * .5, 0, .2); z.rund += kl(mund[2], 0, .5); z.smile *= .7; } for (const k in z) { M[k] = (M[k] || 0) + (z[k] - (M[k] || 0)) * Math.min(1, dt * (/open|rund|breit/.test(k) ? 18 : 4)); this.morph(k, M[k]); } this.morph('blink', Math.max(bl, this.halb || 0));
    if (this.licht) { const h = B.hand_r.getWorldPosition(v1), k = B.middle_01_r?.getWorldPosition(v2) || h; this.licht.position.copy(h).lerp(k, .9); if (this.lichtAb) this.licht.position.add(this.lichtAb); this.licht.visible = true; }
  }
}
