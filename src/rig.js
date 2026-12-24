// Prozedurales Skelett: FK in Figurachsen (X=links, Y=oben, Z=vorn) + Zwei-Knochen-IK. Keine vorgebackenen Clips.
import * as THREE from 'three';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { S, PEEK_T } from './ai.js';
import { WT } from './world.js';
const V = THREE.Vector3, Q = THREE.Quaternion, v1 = new V(), v2 = new V(), v3 = new V(), v4 = new V(), v5 = new V(), q1 = new Q(), q2 = new Q(), eu = new THREE.Euler(), m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4();
const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, lerp = (a, b, t) => a + (b - a) * t;
const noise = (t, s = 0) => Math.sin(t * 1.7 + s) * .5 + Math.sin(t * 2.9 + s * 2.3) * .3 + Math.sin(t * 5.3 + s * 1.1) * .2;

class Skel {
  constructor(gltf) {
    this.root = skClone(gltf.scene); this.root.updateMatrixWorld(true); this.B = {}; this.list = [];
    const inv = this.root.matrixWorld.clone().invert();
    this.root.traverse(o => {
      if (o.isMesh) { o.frustumCulled = false; this.mesh = o; }
      if (!o.isBone) return; m4.multiplyMatrices(inv, o.matrixWorld); const b = { b: o, name: o.name, p: this.B[o.parent.name] || null, rp: new V(), rq: new Q(), d: new Q(), a: new Q(), mq: new Q(), pos: new V(), ov: null };
      m4.decompose(b.rp, b.rq, v1); if (!b.p) { m4.multiplyMatrices(inv, o.parent.matrixWorld); b.pi = m4.clone().invert(); b.pq = new Q().setFromRotationMatrix(b.pi); } this.B[o.name] = b; this.list.push(b);
    });
    this.off = new V();
  }
  reset() { for (const b of this.list) { b.d.identity(); b.ov = null; } this.off.set(0, 0, 0); }
  rot(n, x = 0, y = 0, z = 0) { const b = this.B[n]; if (b) { eu.set(x, y, z, 'YXZ'); q1.setFromEuler(eu); b.d.premultiply(q1); } }
  eval() {
    for (const b of this.list) {
      const p = b.p; if (p) { b.a.copy(b.ov || q1.multiplyQuaternions(p.a, b.d)); b.pos.subVectors(b.rp, p.rp).applyQuaternion(p.a).add(p.pos); } else { b.a.copy(b.ov || b.d); b.pos.copy(b.rp).add(this.off); }
      b.mq.multiplyQuaternions(b.a, b.rq);
    }
  }
  write() { for (const b of this.list) { if (b.p) b.b.quaternion.copy(q1.copy(b.p.mq).invert()).multiply(b.mq); else { b.b.quaternion.multiplyQuaternions(b.pq, b.mq); b.b.position.copy(b.pos).applyMatrix4(b.pi); } } }
  // Gliedmasse: Wurzel u, Gelenk l, Ende e; tgt/pole in Figurkoordinaten
  ik(u, l, e, tgt, pole, w = 1) {
    const U = this.B[u], L = this.B[l], E = this.B[e], a = U.pos, l1 = L.rp.distanceTo(U.rp), l2 = E.rp.distanceTo(L.rp);
    const to = v1.copy(tgt); if (w < 1) to.lerpVectors(E.pos, tgt, w); to.sub(a); const d = cl(to.length(), Math.abs(l1 - l2) + .01, l1 + l2 - .002), dir = to.normalize(), c = cl((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), s = Math.sqrt(1 - c * c);
    const pn = v2.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize(), k = v3.copy(dir).multiplyScalar(c * l1).addScaledVector(pn, s * l1), end = v4.copy(dir).multiplyScalar(d).sub(k).normalize();
    U.ov = this.aim(U.a, v5.subVectors(L.rp, U.rp), k.normalize()); q2.multiplyQuaternions(U.ov, L.d); L.ov = this.aim(q2, v5.subVectors(E.rp, L.rp), end);
  }
  aim(a0, rest, dir) { rest.normalize().applyQuaternion(a0); return new Q().setFromUnitVectors(rest, dir).multiply(a0); }
  basis(n, ra, rn, a, nn) { // Ausrichtung aus Achse+Normale (Ruhe -> Ziel)
    const f = (m, x, y) => { const X = v1.copy(x).normalize(), Z = v2.crossVectors(X, y).normalize(), Y = v3.crossVectors(Z, X); return m.makeBasis(X, Y, Z); };
    f(m4, a, nn); f(m5, ra, rn); return q1.setFromRotationMatrix(m4.multiply(m5.transpose()));
  }
  leg(s, z, y, pitch, spread = 0) { const f = this.B['foot' + s]; this.ik('leg' + s, 'shin' + s, 'foot' + s, v5.copy(f.rp).add(v4.set((s === 'L' ? 1 : -1) * spread, y, z)).clone(), v4.set(s === 'L' ? .12 : -.12, 0, 1).clone()); eu.set(pitch, 0, 0); f.ov = new Q().setFromEuler(eu); }
}

// Gleitende Parameter: jede Figur interpoliert weich zwischen Posen
class Params { constructor(o) { Object.assign(this, o); } to(t, k, dt) { const f = 1 - Math.exp(-k * dt); for (const n in t) this[n] = lerp(this[n], t[n], f); } }

class Figure {
  constructor(gltf) { this.s = new Skel(gltf); this.root = new THREE.Group(); this.root.add(this.s.root); this.ph = Math.random() * 6; this.t = Math.random() * 50; this.x = this.z = this.yaw = 0; this.sp = 0; this.hL = new V(); this.hR = new V(); this.step = 0; }
  gait(stride, lift, lean, crouch, limp = 0, spread = 0) {
    const s = this.s, sp = this.sp, amp = cl(sp / .6), ph = this.ph, st = .58, S = stride * amp; s.off.y -= crouch + Math.abs(Math.sin(ph * Math.PI * 2)) * .025 * amp; let hit = 0;
    for (const [n, o] of [['L', 0], ['R', .5]]) { const f = (ph + o) % 1; let z, y = 0, p = 0; if (f < st) { const k = f / st; z = lerp(S / 2, -S / 2, k); p = k > .8 ? (k - .8) * 2.2 * amp : k < .12 ? -(.12 - k) * 3 * amp : 0; if (k > .8) y = (k - .8) * .35 * amp; } else { const k = (f - st) / (1 - st), e = k * k * (3 - 2 * k); z = lerp(-S / 2, S / 2, e); y = Math.sin(k * Math.PI) * lift * amp * (n === 'L' ? 1 : 1 - limp * .7) + .07 * (1 - k) * amp; p = lerp(.44, -.36, k) * amp; } this.legs = this.legs || {}; this.legs[n] = [z + lean, y, p, spread]; }
    const h = Math.floor(ph * 2 + .15); if (h !== this.lh) { if (this.lh !== undefined && amp > .3) hit = 1; this.lh = h; } this.step = hit;
  }
  applyLegs() { for (const n of ['L', 'R']) this.s.leg(n, ...this.legs[n]); }
  finish() { this.s.eval(); this.s.write(); this.root.position.set(this.x, 0, this.z); this.root.rotation.y = this.yaw; }
  hand(n, tgt, pole, w = 1) { this.s.ik('arm' + n, 'fore' + n, 'hand' + n, tgt, pole, w); }
}

export class Sniffer extends Figure {
  constructor(g) { super(g); this.p = new Params({ hunch: .2, chest: .25, neck: -.2, head: -.25, crouch: .05, jaw: .1, hy: .95, hz: .1, hx: .55, swing: 1, roll: 0, twitch: .3, duck: 0, trail: 0, hyaw: 0, lean: 0, grab: 0 }); this.trailSide = 1; }
  // st/t/pk aus dem Netz-Snapshot
  update(dt, m, world, look) {
    this.t += dt; const p = this.p, s = this.s, t = m.t, st = m.st; this.sp = lerp(this.sp, m.sp, 1 - Math.exp(-8 * dt));
    const run = st === S.HUNT || st === S.FLEE, stride = run ? 1.9 : 1.15; this.ph += this.sp / (stride / .58) * dt;
    const T = { hunch: .22, chest: .28, neck: -.22, head: -.28, crouch: .06, jaw: .08, hy: 1.0, hz: .12, hx: .5, swing: 1, roll: 0, twitch: .25, hyaw: Math.sin(this.t * .6) * .35, lean: 0, grab: 0 }; let k = 6;
    if (st === S.INVEST) Object.assign(T, { hunch: .42, chest: .34, neck: -.3, head: -.35, crouch: .2, hy: 1.25, hz: .5, hx: .42, twitch: .7, hyaw: Math.sin(this.t * 1.3) * .6, swing: .5 });
    if (st === S.SEARCH) Object.assign(T, { hunch: .5, chest: .4, neck: -.25, head: -.4, crouch: .22, hy: .75, hz: .5, twitch: 1.6, hyaw: Math.sin(this.t * 1.9) * .95, swing: 0, jaw: .14 });
    if (st === S.HUNT) Object.assign(T, { hunch: .62, chest: .3, neck: -.42, head: -.42, crouch: .16, jaw: .42, hy: 1.35, hz: .95, hx: .4, swing: 2.4, twitch: .8, hyaw: 0 }), k = 9;
    if (st === S.FLEE) Object.assign(T, { hunch: .7, crouch: .2, hy: 1.6, hz: .5, hx: .25, jaw: .3 });
    if (st === S.SCREAM) { const a = ss(0, .3, t); Object.assign(T, { hunch: -.12 * a, chest: -.2 * a, neck: -.15, head: -.35, jaw: .85 * a, hy: 1.35, hz: .1, hx: .95, crouch: .02, twitch: 3.2, hyaw: 0, swing: 0 }); k = 13; }
    if (st === S.STUN) Object.assign(T, { hunch: .75, chest: .4, neck: .25, head: .3, crouch: .34, hy: 1.55, hz: .42, hx: .14, jaw: .3, roll: Math.sin(this.t * 3) * .16, twitch: 1, swing: 0 });
    if (st === S.ATTACK) { const a = ss(0, .32, t) - ss(.32, .48, t); Object.assign(T, { hunch: a > .5 ? .05 : .7, chest: .3, neck: -.35, head: -.35, jaw: .75, hy: a > .5 ? 2.35 : .95, hz: a > .5 ? .25 : 1.1, hx: a > .5 ? .5 : .22, swing: 0, crouch: .12, hyaw: 0 }); k = 17; }
    if (m.jump) { Object.assign(T, { hunch: .62, chest: .34, neck: -.3, head: -.22, jaw: .3 + .75 * ss(.05, .3, t), hy: 1.45, hz: .85, hx: .42, crouch: .12, twitch: 5, hyaw: 0, swing: 0, roll: Math.sin(t * 9) * .12 }); k = 26; }
    // --- Umgebung: an der Ecke greifen und hervorlugen
    let G = null; const side = this.pk ? this.pk.side : 1;
    if (st === S.PEEK && m.pk) {
      const [cx, cz, dx, dz, sx, sz, on] = m.pk, left = sx * dz - sz * dx > 0 ? 1 : -1; this.pk = { cx, cz, dx, dz, sx, sz, side: left }; const e = on ? t : 0;
      const lean = ss(1.05, 2.5, e) * (1 - ss(PEEK_T - .35, PEEK_T, e) * .3), creep = lean + Math.sin(this.t * 1.1) * .02;
      Object.assign(T, { hunch: .2 + .52 * creep, chest: .24 + .2 * creep, neck: -.1 - .2 * lean, head: -.1 - .3 * lean, lean: lean, hyaw: left * (.1 + 1.0 * lean) + (e > 2.6 ? Math.sin(this.t * 1.7) * .28 * lean : 0), roll: -left * .36 * lean, jaw: .06 + .22 * ss(2.4, 3, e), crouch: .1, twitch: e > 2.5 ? 2.2 : .15, grab: on ? ss(0, .55, e) : 0, swing: 0, hy: 1.0, hz: .02 + .5 * lean, hx: .34 }); k = e > 1 && e < 2.6 ? 5 : 8;
    }
    // Tuersturz: ducken
    let duck = 0; for (const h of world.headers) { const hx = (h[0] + h[2]) / 2, hz = (h[1] + h[3]) / 2, d = Math.hypot(hx - m.x, hz - m.z); if (d < 1.5) duck = Math.max(duck, 1 - ss(.55, 1.5, d)); } T.duck = duck;
    // Klaue schleift an der Wand entlang
    let tr = 0; if ((st === S.WANDER || st === S.INVEST) && m.sp > .4) { const lx = Math.cos(m.yaw), lz = -Math.sin(m.yaw); for (const sd of [this.trailSide, -this.trailSide]) { const f = world.ray(m.x, m.z, m.x + lx * sd * 1.5, m.z + lz * sd * 1.5) * 1.5 - WT; if (f > .3 && f < 1.2) { tr = 1; this.trailSide = sd; this.trailD = f; break; } } } T.trail = tr;
    p.to(T, k, dt); this.scrape = p.trail > .6 ? this.sp : 0;
    s.reset(); const tw = p.twitch * .035, jit = (a) => noise(this.t * 9, a) * tw, sw = Math.sin(this.ph * Math.PI * 2), sd = side;
    s.off.set(sd * p.lean * .1 + sw * .035, 0, p.lean * .46); this.gait(stride, run ? .34 : .2, 0, p.crouch + p.duck * .2 + p.lean * .06, 0, run ? .05 : 0);
    s.rot('hips', p.hunch * .35 + p.duck * .15, sw * .1, p.roll * .4); s.rot('spine', p.hunch * .4 + p.duck * .25 + noise(this.t * 1.3) * .03, -sw * .1, p.roll * .5); s.rot('chest', p.chest * .7 + p.duck * .2 + Math.sin(this.t * 2.2) * .025, -sw * .08 + p.lean * sd * .25, p.roll * .5);
    s.rot('neck', p.neck - p.duck * .1 + jit(1), p.hyaw * .35, jit(2)); s.rot('head', p.head - p.duck * .2 + jit(3) * 1.4, p.hyaw * .65 + jit(4) * 1.5, -p.roll * 1.1 + jit(5) + (st === S.PEEK ? -sd * .25 * p.lean : 0)); s.rot('jaw', p.jaw + Math.abs(jit(6)));
    s.eval(); this.applyLegs();
    for (const [n, sg] of [['L', 1], ['R', -1]]) {
      const h = v1.set(sg * p.hx, p.hy, p.hz).clone(); if (p.swing) { h.z += -sg * sw * .2 * p.swing; h.y += Math.max(0, -sg * sw) * .1 * p.swing; } h.x += jit(7 + sg); h.y += jit(9 + sg) - p.duck * .2; const pole = v2.set(sg * .7, -.2, -.8).clone(); let w = 1, dirH = null, dirF = null, nr = null;
      if (n === (sd > 0 ? 'L' : 'R') && p.grab > .01 && this.pk) { // Wandkante in Figurkoordinaten
        const c = this.pk, gx = c.cx + c.dx * -.03 - c.sx * (WT + .045), gz = c.cz + c.dz * -.03 - c.sz * (WT + .045), a = this.yaw, rx = gx - this.x, rz = gz - this.z; const g = v3.set(rx * Math.cos(a) - rz * Math.sin(a), 1.66 + (1 - p.grab) * -.25, rx * Math.sin(a) + rz * Math.cos(a)).clone(); h.lerp(g, p.grab); pole.set(sg * .2, -1, -.35); dirH = [0, .28, 1]; dirF = [sg, -.1, -.12]; nr = [sg, 0, 0]; w = p.grab;
      } else if (p.trail > .02 && sg === this.trailSide) { h.lerp(v3.set(sg * (this.trailD || .8) - sg * .05, 1.45 + noise(this.t * .8) * .12, .42), p.trail); pole.set(sg * .3, -1, -.3); dirH = [0, .8, .6]; dirF = [sg * .25, .75, .6]; nr = [sg, 0, 0]; w = p.trail; }
      this.hand(n, h, pole); s.eval();
      const H = s.B['hand' + n], F = s.B['fing' + n], C = s.B['fore' + n];
      if (dirH) { const ra = v4.subVectors(F.rp, H.rp).clone(), rn = new V(-sg, 0, .25); H.ov = C.a.clone().multiply(H.d).slerp(s.basis(0, ra, rn, new V(...dirH), new V(...nr)).clone(), w); const tap = st === S.PEEK && t < 1 ? Math.max(0, Math.sin(t * 26)) * .5 * (1 - t) : 0, fd = new V(...dirF); fd.z += tap; F.ov = H.ov.clone().slerp(s.basis(0, ra, rn, fd, v5.set(...nr).applyAxisAngle(new V(0, 1, 0), sg * 1.3).clone()).clone(), w * .92); }
      else s.rot('fing' + n, noise(this.t * 3, sg) * .25 * p.twitch, 0, sg * (st === S.ATTACK ? -.4 : .1));
    }
    this.finish();
  }
  headPos(o) { return this.s.B.head.b.getWorldPosition(o); }
}

export class Mould extends Figure {
  constructor(g) { super(g); this.p = new Params({ lean: .1, hy: .9, hz: .2, hx: .4, roll: 0, head: 0, crouch: 0, tw: 0 }); this.seed = Math.random() * 9; }
  update(dt, m) {
    this.t += dt; const p = this.p, s = this.s, t = m.t, st = m.st; this.sp = lerp(this.sp, m.sp, 1 - Math.exp(-8 * dt)); this.ph += this.sp / (.85 / .58) * dt;
    const T = { lean: .1, hy: .82, hz: .18, hx: .42, roll: Math.sin(this.t * .8) * .07, head: Math.sin(this.t * .7 + this.seed) * .25, crouch: .03, tw: 0 }; let k = 6;
    if (st === S.HUNT) Object.assign(T, { lean: .28, hy: 1.3, hz: .62, hx: .24, head: -.25 }); if (st === S.ATTACK) { const a = ss(0, .4, t) - ss(.4, .58, t); Object.assign(T, { lean: a > .5 ? -.2 : .6, hy: a > .5 ? 1.75 : .95, hz: a > .5 ? .2 : .78, hx: .3, head: a > .5 ? -.5 : .1 }); k = 15; }
    if (st === S.STUN) Object.assign(T, { lean: -.42, head: -.6, hy: 1.1, hz: .05, hx: .62, roll: .25 * Math.sin(this.seed * 7), tw: .5 }), k = 20;
    p.to(T, k, dt); s.reset(); const sw = Math.sin(this.ph * Math.PI * 2), sq = 1 + Math.sin(this.t * 1.9 + this.seed) * .015; this.s.root.scale.set(sq, 1, sq);
    this.gait(.85, .1, 0, p.crouch + .02, .6, .03); s.off.x = sw * .07; s.rot('hips', p.lean * .3, sw * .14, sw * .09); s.rot('spine', p.lean * .5 + noise(this.t) * .04, -sw * .1, p.roll - sw * .08); s.rot('chest', p.lean * .4, p.tw * .5, p.roll); s.rot('neck', p.head * .4, 0, noise(this.t, 3) * .12); s.rot('head', p.head * .6, Math.sin(this.t * .5 + this.seed) * .3, noise(this.t * 1.4, 1) * .22);
    s.eval(); this.applyLegs(); for (const [n, sg] of [['L', 1], ['R', -1]]) this.hand(n, new V(sg * p.hx, p.hy + noise(this.t * 1.5, sg) * .06, p.hz - sg * sw * .12), new V(sg * .9, -.4, -.5)); this.finish();
  }
}

export class Hazmat extends Figure {
  constructor(g) { super(g); this.p = new Params({ lean: .04, crouch: 0, hy: .92, hz: .16, hx: .36, clench: 0, down: 0, guard: 0, pitch: 0 }); this.pt = 9; this.pk = 0; this.ft = 9; }
  punch(k) { this.pt = 0; this.pk = k; } fart() { this.ft = 0; }
  update(dt, m) { // m:{x,z,yaw,pitch,sp,crouch,clench,down}
    this.t += dt; this.pt += dt; this.ft += dt; const p = this.p, s = this.s; this.sp = lerp(this.sp, m.sp, 1 - Math.exp(-10 * dt)); const run = this.sp > 3.8, stride = m.crouch ? .75 : run ? 1.6 : 1.05; this.ph += this.sp / (stride / .58) * dt;
    this.x = m.x; this.z = m.z; let d = m.yaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * (1 - Math.exp(-14 * dt));
    p.to({ lean: m.crouch ? .55 : run ? .32 : .05, crouch: m.crouch ? .3 : m.clench ? .1 : 0, clench: m.clench ? 1 : 0, down: m.down ? 1 : 0, guard: this.pt < 1.6 ? 1 : 0, pitch: m.pitch }, 9, dt); s.reset(); const sw = Math.sin(this.ph * Math.PI * 2), amp = cl(this.sp), ft = this.ft < .6 ? Math.sin(this.ft / .6 * Math.PI) : 0;
    this.gait(stride, run ? .26 : .13, -p.down * .1, p.crouch + p.down * .52 + .012, 0, -p.clench * .06); s.off.z -= p.crouch * .22; const cw = p.clench * Math.sin(this.t * 24) * .02;
    s.rot('hips', p.lean * .35 - ft * .3 + p.down * .7 + p.clench * .2, sw * .12 * amp + cw, 0); s.rot('spine', p.lean * .4 + p.down * .5 + p.clench * .15 + noise(this.t * .8) * .02, -sw * .1 * amp, 0); s.rot('chest', p.lean * .2 + p.down * .1, -sw * .1 * amp + this.tw(), 0); s.rot('neck', -p.lean * .4 + p.pitch * .3 - p.down * .5, 0, 0); s.rot('head', -p.lean * .35 + p.pitch * .4 - p.down * .4, noise(this.t * .7) * .1, cw * 3);
    s.eval(); this.applyLegs();
    for (const [n, sg] of [['L', 1], ['R', -1]]) {
      const h = new V(sg * .36, .9 - p.crouch * .5, .14 - sg * sw * .24 * amp); h.y += Math.max(0, -sg * sw) * .14 * amp; h.lerp(v1.set(sg * .17, 1.34 - p.crouch, .36), p.guard); h.lerp(v1.set(sg * .13, .83 - p.crouch * .6, -.26), p.clench); h.lerp(v1.set(sg * .3, .1, .55), p.down);
      const me = this.pk === 2 ? n === 'R' : this.pk === (n === 'L' ? 0 : 1), a = me ? (this.pk === 2 ? ss(.08, .2, this.pt) - ss(.26, .6, this.pt) : ss(0, .08, this.pt) - ss(.12, .34, this.pt)) : 0; if (a > 0) h.lerp(this.pk === 2 ? v1.set(sg * .02, 1.72, .5) : v1.set(sg * .04, 1.42, .74), a);
      this.hand(n, h, new V(sg * .8, -.5, -.6)); }
    this.finish();
  }
  tw() { const a = Math.max(0, 1 - Math.abs(this.pt - .1) / .25); return this.pt < .4 ? (this.pk === 0 ? -1 : 1) * a * .45 : 0; }
}

// Zusammengesunkene Leiche aus dem Hazmat-Rig
export function corpse(gltf, seed = 0) {
  const s = new Skel(gltf), r = Math.sin(seed * 12.9) * .5; s.reset(); s.off.set(0, -.78, -.1); s.rot('hips', -.28); s.rot('spine', .25, 0, r * .15); s.rot('chest', .3, r * .2, r * .2); s.rot('neck', .3, 0, r * .4); s.rot('head', .35, r * .6, r * .8);
  s.rot('legL', -1.32, .2 + r * .2); s.rot('legR', -1.2, -.35); s.rot('shinL', .1); s.rot('shinR', .22 + r * .4); s.rot('armL', .25, 0, -.62); s.rot('armR', .1, 0, .55); s.rot('foreL', -.5, 0, -.1); s.rot('foreR', -.35, 0, .1); s.eval(); s.write(); s.root.updateMatrixWorld(true); const g = new THREE.Group(); g.add(s.root); g.userData.mesh = s.mesh; return g;
}
