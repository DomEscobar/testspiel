// Animationssystem: Steuerwerte (Haende, Klinge, Huefte, Fuesse) -> Inverse Kinematik -> Skelett. Mocap liefert nur die Fortbewegung.
import * as THREE from 'three';
const V = THREE.Vector3, Q = THREE.Quaternion, D2R = Math.PI / 180;
// Drehanteil von q um die Achse a, in (-pi, pi]
export const verdreht = (q, a) => { const s = q.x * a.x + q.y * a.y + q.z * a.z, w = q.w; return s || w ? 2 * Math.atan2(w < 0 ? -s : s, Math.abs(w)) : 0; };
/* Neutrale Lage eines Glieds: von der Ruherichtung a ueber die Mittelrichtung m zur jetzigen Richtung. m liegt mitten im Bewegungsraum, damit die Gegenrichtung (dort kippt jede Messung) nie erreicht wird */
const RUMPF = { b: .23, v: .2, kb: .13, kv: .16 };
export const MITTE = { 7: new V(.8, .1, .6).normalize(), 11: new V(-.8, .1, .6).normalize(), 14: new V(.1, -.7, .7).normalize(), 18: new V(-.1, -.7, .7).normalize() }, _nd = new V(), _nq = new Q();
export const neutral = (rel, a, m, out) => { _nd.copy(a).applyQuaternion(rel); return m ? out.setFromUnitVectors(m, _nd).multiply(_nq.setFromUnitVectors(a, m)) : out.setFromUnitVectors(a, _nd); };
export const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];
const PAR = [-1, 0, 1, 2, 3, 4, 3, 6, 7, 8, 3, 10, 11, 12, 0, 14, 15, 16, 0, 18, 19, 20], N = 22;
export const HIP = 0, CHEST = 3, HEAD = 5, HANDL = 9, HANDR = 13, FOOTL = 16, FOOTR = 20;

/* ---------- Steuerwerte ----------
 h Huefte (m, Menschengroesse) · hr Hueftdrehung · s Wirbelsaeule · n Kopf (Grad: nicken, drehen, neigen)
 g Griffpunkt der Waffe · b Klingenrichtung · l/lb linke Hand (frei) · two linke Hand am Griff · lf/rf Fuesse [x, z, hoehe, drehung]
 loco Mocap-Anteil · ar/al Arm-IK-Anteil */
const F = { h: [0, 3], hr: [3, 3], s: [6, 3], n: [9, 3], g: [12, 3], b: [15, 3], l: [18, 3], lb: [21, 3], two: [24, 1], lf: [25, 4], rf: [29, 4], loco: [33, 1], ar: [34, 1], al: [35, 1] };
export const CN = 36;
const REST = new Float32Array(CN); { const s = (k, v) => REST.set([].concat(v), F[k][0]); s('g', [-.3, .95, .2]); s('b', [-.1, .5, .8]); s('l', [.32, .92, .12]); s('lb', [.1, -.4, .9]); s('lf', [.15, .06, 0, 8]); s('rf', [-.15, -.06, 0, -8]); s('ar', 1); s('al', 1); }
export const ctl = o => { const c = REST.slice(); for (const k in o) if (F[k]) c.set([].concat(o[k]), F[k][0]); return c; };

/* Clip: { d Dauer, k: [{t, ...Steuerwerte, z:1 (Halt, Tangente 0), m:[vor, seit]}], loop } -> fertige Kurven */
export function clip(d, keys, o = {}) {
  let cur = o.from ? ctl(o.from) : REST.slice(), m = [0, 0]; const K = keys.map(k => { cur = cur.slice(); for (const f in k) if (F[f]) cur.set([].concat(k[f]), F[f][0]); if (k.m) m = k.m; return { t: k.t, v: cur, z: k.z, m }; });
  const T = K.map((k, i) => { const v = new Float32Array(CN + 2); if (k.z || i === 0 || i === K.length - 1) return v; const a = K[i - 1], b = K[i + 1], dt = b.t - a.t; for (let j = 0; j < CN + 2; j++) { const g = j < CN ? x => x.v[j] : x => x.m[j - CN], p0 = g(a), p = g(k), p1 = g(b); v[j] = (p - p0) * (p1 - p) <= 0 && j > 32 ? 0 : (p1 - p0) / dt; } return v; });
  if (o.riese) nachfedern(K, T, o.hits); return { d, K, T, ...o };
}
// Riesen halten nie wie eingefroren an: Der Koerper laeuft ein Stueck ueber die Halteposition hinaus und kommt zurueck. Was im Boden steckt, bleibt stecken
function nachfedern(K, T, hits) { for (let i = 1; i < K.length - 1; i++) { if (!K[i].z) continue; const a = K[i - 1], k = K[i], b = K[i + 1], da = k.t - a.t, db = b.t - k.t, boden = (hits || []).some(h => h.k === 'circle' && k.t > h.t[0] - .05 && k.t < h.t[0] + .3); for (let j = 0; j < 24; j++) { if (boden && j > 11) break; const d = k.v[j] - a.v[j], e = b.v[j] - k.v[j]; if (Math.abs(e) > Math.abs(d) * .3 || Math.abs(d) < 1e-4) continue; const w = .075 * d / (.148 * Math.max(.3, db)), m = 1.6 * Math.abs(d) / da; T[i][j] = Math.max(-m, Math.min(m, w)); } } }
const herm = (a, b, ta, tb, dt, u) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * dt * ta + (3 * u2 - 2 * u3) * b + (u3 - u2) * dt * tb; };
const seg = (c, t) => { const K = c.K; let i = 0; while (i < K.length - 2 && K[i + 1].t <= t) i++; return i; };
const _c = [0, 1.42, 0]; // Drehzentrum der Haende
export function sample(c, t, out) {
  const K = c.K; if (c.loop) t %= c.d; if (t <= K[0].t) { out.set(K[0].v); return out; } if (t >= K.at(-1).t) { out.set(K.at(-1).v); return out; }
  const i = seg(c, t), a = K[i], b = K[i + 1], dt = b.t - a.t, u = (t - a.t) / dt, A = c.T[i], B = c.T[i + 1]; for (let j = 0; j < CN; j++) out[j] = a.v[j] === b.v[j] && !A[j] && !B[j] ? a.v[j] : herm(a.v[j], b.v[j], A[j], B[j], dt, u);
  const e = u * u * (3 - 2 * u); // Griffpunkt auf Bogen statt Sehne
  for (const o of [12, 18]) { let ra = 0, rb = 0, r = 0; for (let j = 0; j < 3; j++) { ra += (a.v[o + j] - _c[j]) ** 2; rb += (b.v[o + j] - _c[j]) ** 2; r += (out[o + j] - _c[j]) ** 2; } ra = Math.sqrt(ra); rb = Math.sqrt(rb); r = Math.sqrt(r) || 1; const w = Math.max(r, (ra + (rb - ra) * e) * .96) / r; for (let j = 0; j < 3; j++) out[o + j] = _c[j] + (out[o + j] - _c[j]) * w; }
  // Klinge schwenkt bei grossen Winkeln gleichmaessig statt durch die Mitte zu schnappen
  for (const o of [15, 21]) { const A3 = a.v, B3 = b.v, la = Math.hypot(A3[o], A3[o + 1], A3[o + 2]) || 1, lb = Math.hypot(B3[o], B3[o + 1], B3[o + 2]) || 1, d = (A3[o] * B3[o] + A3[o + 1] * B3[o + 1] + A3[o + 2] * B3[o + 2]) / la / lb; if (d > -.1 || d < -.9995) continue; const th = Math.acos(d), sn = Math.sin(th), ka = Math.sin((1 - e) * th) / sn / la, kb = Math.sin(e * th) / sn / lb; for (let j = 0; j < 3; j++) out[o + j] = A3[o + j] * ka + B3[o + j] * kb; }
  return out;
}
// Bewegungskette der Helden: Kopf und Huefte gehen voran, Brust folgt, Haende danach, die Klinge peitscht nach
const KETTE = [[0, 6, .045], [6, 9, .022], [9, 12, .05], [15, 18, -.02], [21, 24, -.02]], _k = new Float32Array(CN);
export function kette(c, t, out) { sample(c, t, out); const e = Math.min(1, t / .12); for (const [a, b, d] of KETTE) { sample(c, Math.max(0, t + d * e), _k); for (let j = a; j < b; j++) out[j] = _k[j]; } return out; }
// Echte Koerperdrehung in Grad, weich durch die Stuetzpunkte
export function drehAt(D, t) { if (!D || t <= D[0][0]) return D ? D[0][1] : 0; const n = D.length - 1; if (t >= D[n][0]) return D[n][1]; let i = 0; while (D[i + 1][0] <= t) i++; const T = j => j <= 0 || j >= n ? 0 : (D[j + 1][1] - D[j - 1][1]) / (D[j + 1][0] - D[j - 1][0]), dt = D[i + 1][0] - D[i][0]; return herm(D[i][1], D[i + 1][1], T(i), T(i + 1), dt, (t - D[i][0]) / dt); }
// Weg des Koerpers. Riesen schieben ihre Masse an und bremsen sie ab, statt sofort volles Tempo zu haben
export function rootAt(c, t, o = [0, 0]) { if (!c.riese) return weg(c, t, o); let x = 0, y = 0; for (let i = -3; i < 4; i++) { const w = (4 - Math.abs(i)) / 16; weg(c, Math.min(c.d, Math.max(0, t + i * .055)), o); x += o[0] * w; y += o[1] * w; } const e = Math.min(1, t / .16), f = Math.min(1, Math.max(0, (c.d - t) / .16)); if (e < 1 || f < 1) { weg(c, t, o); const k = Math.min(e, f); x = o[0] + (x - o[0]) * k; y = o[1] + (y - o[1]) * k; } o[0] = x; o[1] = y; return o; }
function weg(c, t, o) { const K = c.K; if (t <= K[0].t) { o[0] = K[0].m[0]; o[1] = K[0].m[1]; return o; } if (t >= K.at(-1).t) { o[0] = K.at(-1).m[0]; o[1] = K.at(-1).m[1]; return o; } const i = seg(c, t), a = K[i], b = K[i + 1], dt = b.t - a.t, u = (t - a.t) / dt; for (let j = 0; j < 2; j++) o[j] = a.m[j] === b.m[j] ? a.m[j] : herm(a.m[j], b.m[j], c.T[i][CN + j], c.T[i + 1][CN + j], dt, u); return o; }

/* ---------- Mocap ---------- */
export class Mocap {
  constructor(json) { this.c = {}; for (const k in json) { const { n, q, h } = json[k]; let mx = 0, mz = 0; for (let i = 0; i < n; i++) { mx += h[i * 3]; mz += h[i * 3 + 2]; } mx /= n; mz /= n; if (k === 'fall') { mx = h[0]; mz = h[2]; } this.c[k] = { n, q: Float32Array.from(q, x => x / 1e4), h: Float32Array.from(h, (x, i) => (x - (i % 3 === 0 ? mx : i % 3 === 2 ? mz : 0)) / 1e4) }; }
    this.sq = Array.from({ length: N }, () => new Q()); this.sh = new V(); this.c.run.cyc = 19; this.c.walk.cyc = 35.5; }
  // f in Bildern
  get(k, f, q, h) { const c = this.c[k]; f = Math.max(0, Math.min(c.n - 1.001, f)); if (c.cyc && f + c.cyc <= c.n - 1) { const w = f / c.cyc; if (w < 1) { this.roh(k, f + c.cyc, this.sq, this.sh); this.roh(k, f, q, h); for (let b = 0; b < N; b++) q[b].slerp(this.sq[b], 1 - w); h.lerp(this.sh, 1 - w); return; } } this.roh(k, f, q, h); }
  roh(k, f, q, h) { const c = this.c[k], i = f | 0, u = f - i; for (let b = 0; b < N; b++) { q[b].fromArray(c.q, (i * N + b) * 4).slerp(_q.fromArray(c.q, ((i + 1) * N + b) * 4), u); } h.fromArray(c.h, i * 3).lerp(_v.fromArray(c.h, i * 3 + 3), u); }
}
const _q = new Q(), _q2 = new Q(), _v = new V(), _v2 = new V(), _v3 = new V(), _e = new THREE.Euler(), _m = new THREE.Matrix4();
const eul = (q, p, y, r) => q.setFromEuler(_e.set(p * D2R, y * D2R, r * D2R, 'YXZ'));
const frame = (q, dir, pole) => { const n = new V().crossVectors(dir, pole); if (n.lengthSq() < 1e-8) n.crossVectors(dir, _v3.set(.13, .3, .9)); n.normalize(); const y = new V().crossVectors(n, dir); return q.setFromRotationMatrix(_m.makeBasis(dir, y, n)); };

export class Skel {
  constructor(scene, H) {
    this.H = H; this.sc = H / 1.8; this.root = new THREE.Group(); const inner = new THREE.Group(); inner.rotation.y = -Math.PI / 2; inner.scale.setScalar(H); inner.add(scene); this.root.add(inner); this.root.updateMatrixWorld(true);
    const all = {}; scene.traverse(o => { all[o.name.replace(/^mixamorig:?/, '')] = o; if (o.isMesh) { this.mesh = o; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; } });
    this.b = BONES.map(n => all[n]); const wq = o => o.getWorldQuaternion(new Q()), wp = o => o.getWorldPosition(new V()); this.rq = this.b.map(wq); this.rp = this.b.map(wp); this.riq = this.rq.map(q => q.clone().invert()); this.arm = this.b[0].parent; this.armIQ = wq(this.arm).invert(); this.armIM = this.arm.matrixWorld.clone().invert();
    this.off = this.rp.map((p, i) => i ? p.clone().sub(this.rp[PAR[i]]) : p.clone()); this.D = this.b.map(() => new Q()); this.P = this.rp.map(p => p.clone()); this.lq = this.b.map(() => new Q()); this.hipY = this.rp[0].y;
    const F0 = (q, d, p) => frame(q, d.clone().normalize(), p).invert(), back = new V(0, 0, -1), fwd = new V(0, 0, 1);
    this.limb = { L: [7, 8, 9, back], R: [11, 12, 13, back], l: [14, 15, 16, fwd], r: [18, 19, 20, fwd] }; for (const k in this.limb) { const [a, b, c, p] = this.limb[k]; this.limb[k] = { a, b, c, l1: this.off[b].length(), l2: this.off[c].length(), fa: F0(new Q(), this.off[b], p), fb: F0(new Q(), this.off[c], p), da: this.off[b].clone().normalize(), db: this.off[c].clone().normalize() }; }
    this.hand = {}; for (const [k, s, i, f] of [['L', 'Left', 9, -1], ['R', 'Right', 13, 1]]) {
      const h = this.rp[i], mid = wp(all[s + 'HandMiddle1']), th = wp(all[s + 'HandThumb2']), fd = mid.clone().sub(h), len = fd.length(); fd.normalize(); const u = th.sub(h); u.addScaledVector(fd, -u.dot(fd)).normalize(); const p = new V().crossVectors(u, fd).multiplyScalar(f); const inv = new Q().setFromRotationMatrix(_m.makeBasis(fd, u, new V().crossVectors(fd, u))).invert();
      const ax = new V().crossVectors(fd, p).normalize(), curl = (n, ang, axis = ax) => { const b = all[n]; if (b) b.quaternion.copy(wq(b.parent).invert()).multiply(_q.setFromAxisAngle(axis, ang)).multiply(this._r[n]); };
      this._r ??= Object.fromEntries(Object.entries(all).map(([n, o]) => [n, wq(o)])); this.hand[k] = { inv, grip: fd.clone().multiplyScalar(len * .86).addScaledVector(p, len * .28), curl: a => { for (const x of ['Index', 'Middle', 'Ring', 'Pinky']) { curl(s + 'Hand' + x + '1', a * 1.15); curl(s + 'Hand' + x + '2', a * 1.5); curl(s + 'Hand' + x + '3', a * .8); } curl(s + 'HandThumb1', a * .5); curl(s + 'HandThumb2', a * .5); } }; }
    this.hand.L.curl(.55); this.hand.R.curl(.55); this.wp = new V(); this.wq = new Q(); this.wpL = new V(); this.wqL = new Q(); this.feet = [{}, {}]; this.fall = 0;
    this.mq = this.b.map(() => new Q()); this.mh = new V(); this.tq = this.b.map(() => new Q()); this.th = new V(); this.look = 0; this.lookQ = new Q(); this.kick = new V(); this.breath = 0;
  }
  fk(from = 0) { for (let i = from; i < N; i++) { const p = PAR[i]; if (p < 0) { this.D[0].copy(this.lq[0]); continue; } this.D[i].copy(this.D[p]).multiply(this.lq[i]); this.P[i].copy(this.off[i]).applyQuaternion(this.D[p]).add(this.P[p]); } }
  ik(k, T, pole, w = 1) {
    const L = this.limb[k], A = this.P[L.a], d = _v.copy(T).sub(A); let r = d.length(); const mx = (L.l1 + L.l2) * .998, mn = Math.abs(L.l1 - L.l2) * 1.05 + .02 * this.sc; const rr = Math.max(mn, Math.min(mx, r)); d.normalize(); const ca = Math.max(-1, Math.min(1, (L.l1 * L.l1 + rr * rr - L.l2 * L.l2) / (2 * L.l1 * rr))), sa = Math.sqrt(1 - ca * ca);
    const pp = _v2.copy(pole).addScaledVector(d, -pole.dot(d)); if (pp.lengthSq() < 1e-6) pp.set(0, -1, .1); pp.normalize(); const el = new V().copy(d).multiplyScalar(ca).addScaledVector(pp, sa), E = new V().copy(A).addScaledVector(el, L.l1), C = new V().copy(A).addScaledVector(d, rr), fd = C.clone().sub(E).normalize();
    const qa = frame(new Q(), el, pp).multiply(L.fa), qb = frame(new Q(), fd, pp).multiply(L.fb); if (w < 1) { this.D[L.a].slerp(qa, w); this.D[L.b].slerp(qb, w); } else { this.D[L.a].copy(qa); this.D[L.b].copy(qb); }
    this.P[L.b].copy(this.off[L.b]).applyQuaternion(this.D[L.a]).add(A); this.P[L.c].copy(this.off[L.c]).applyQuaternion(this.D[L.b]).add(this.P[L.b]); return fd;
  }
  // Linke Hand bleibt im Bereich, den ein Arm um die Schulter herum erreicht: seitlich nach hinten oder vor Brust und Gesicht vorbei, nie durch den Rumpf. Rumpfmasse kommen aus dem Modell
  vorbei(T, s) {
    const iq = new Q().copy(this.D[3]).invert(), q = T.clone().sub(this.P[3]).applyQuaternion(iq).divideScalar(this.sc), h = _v3.copy(this.P[s > 0 ? 7 : 11]).sub(this.P[3]).applyQuaternion(iq).divideScalar(this.sc), Z = this.vb ??= { a: null, o: new V() }, st = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, n = q.clone();
    const x = (q.x - h.x) * s, z = q.z - h.z, r = Math.hypot(x, z), M = .55, G = 1.5, P = Math.PI; let a = Math.atan2(x, z); if (Z.a !== null) a += 2 * P * Math.round((Z.a - a) / (2 * P)); while (a > M + P + .7) a -= 2 * P; while (a < M - P - .7) a += 2 * P; Z.a = a; const b = Math.max(M - G, Math.min(M + G, a)), w = st(.62, .34, q.y); n.x += (h.x + Math.sin(b) * r * s - q.x) * w; n.z += (h.z + Math.cos(b) * r - q.z) * w;
    const m = this.haut?.plan.rumpf ?? RUMPF, k = st(.36, .14, n.y), H = m.kb + .02 + (m.b - m.kb) * k, F = m.kv + .07 + (m.v + .04 - m.kv) * k; n.z += st(H + .08, H - .05, n.x * s) * st(.74, .56, n.y) * Math.max(0, F - n.z); n.sub(q); if (this.dt) Z.o.lerp(n, 1 - Math.exp(-this.dt * 13)); else Z.o.copy(n); T.add(n.copy(Z.o).multiplyScalar(this.sc).applyQuaternion(this.D[3]));
  }
  // Ellbogen um die Achse Schulter-Hand schwenken, bis Oberarm und Handgelenk im menschlichen Drehbereich liegen. Hand und Waffe bleiben, wo sie sind
  stelle(k, si, s, T, b, pole, dir, w) {
    const L = this.limb[k], Z = (this.sw ??= {})[k] ??= { f: 0, neu: true }, A = this.D[L.a].clone(), B = this.D[L.b].clone(), PB = this.P[L.b].clone(), PC = this.P[L.c].clone(), p = new V(), r = new Q(), n0 = new Q(), kost = f => {
      const fd = this.ik(k, T, p.copy(pole).applyAxisAngle(dir, f * s)), rel = r.copy(this.D[si]).invert().multiply(this.D[L.a]), o = Math.abs(verdreht(neutral(rel, L.da, MITTE[L.a], n0).invert().multiply(rel), L.da)), h = Math.abs(verdreht(r.copy(this.D[L.b]).invert().multiply(this.griff(fd, b, p, this.hand[k])), L.db)), E = _v3.copy(this.P[L.b]).sub(this.P[L.a]).applyQuaternion(r.copy(this.D[3]).invert()), x = (E.x * s / this.sc - .02) / .08, y = (E.y / this.sc + .1) / .12, z = (-E.z / this.sc - .09) / .08;
      return Math.max(0, o - 1) ** 2 * 1.6 + Math.max(0, h - 1) ** 2 * 1.4 + f * f * .3 + (f - Z.f) ** 2 * (Z.neu ? 0 : .35) + (x < 0 ? x * x * .7 : 0) + (y > 0 ? y * y * .9 : 0) + (z > 0 ? z * z * .7 : 0); };
    let best = 0, m = 1e9; for (let i = -9; i <= 9; i++) { const c = kost(i * .26); if (c < m) { m = c; best = i * .26; } } const l = kost(best - .13), h = kost(best + .13), n = l + h - 2 * m; if (n > 1e-6) best += Math.max(-.13, Math.min(.13, .065 * (l - h) / n));
    if (Z.neu || !this.dt) { Z.f = best; Z.v = 0; Z.neu = false; } else { const d = Math.min(this.dt, .03); Z.v += ((best - Z.f) * 64 - Z.v * 16) * d; Z.v = Math.max(-3.2, Math.min(3.2, Z.v)); Z.f += Z.v * d; } pole.applyAxisAngle(dir, Z.f * s * w); this.D[L.a].copy(A); this.D[L.b].copy(B); this.P[L.b].copy(PB); this.P[L.c].copy(PC);
  }
  griff(fd, b, pole, H) { let bb = b.clone(), c = bb.dot(fd); const lim = .62; if (Math.abs(c) > lim) { const o = bb.clone().addScaledVector(fd, -c); if (o.lengthSq() < 1e-5) o.copy(pole).negate().addScaledVector(fd, pole.dot(fd)); o.normalize(); bb = o.multiplyScalar(Math.sqrt(1 - lim * lim)).addScaledVector(fd, Math.sign(c) * lim); }
    const e = fd.clone().addScaledVector(bb, -fd.dot(bb)).normalize(); return new Q().setFromRotationMatrix(_m.makeBasis(e, bb, new V().crossVectors(e, bb))).multiply(H.inv); }
  // Hand umfasst einen Griff: Griffpunkt G, Klingenrichtung b
  grip(k, G, b, pole, w) {
    const L = this.limb[k], H = this.hand[k], sa = w < 1 ? this.D[L.a].clone() : null, sb = w < 1 ? this.D[L.b].clone() : null; const fd = this.ik(k, G, pole).clone(); if (sa) { this.D[L.a].copy(sa); this.D[L.b].copy(sb); } const q = this.griff(fd, b, pole, H); if (this.ruhig) { const m = (this.hq ??= {})[k]; if (m && this.dt) q.copy(m.rotateTowards(q, this.dt * (9 + 22 * (this.flink || 0)))); else (this.hq[k] = new Q()).copy(q); } const hp = G.clone().sub(_v3.copy(H.grip).applyQuaternion(q));
    if (w >= 1) this.ik(k, hp, pole); else { this.lerpIK(k, hp, pole, w); } // Verdrehung halb auf den Unterarm verteilen
    const ax = this.P[L.c].clone().sub(this.P[L.b]).normalize(), rel = q.clone().multiply(_q.copy(this.D[L.b]).invert()), pr = _v.set(rel.x, rel.y, rel.z).dot(ax), tw = new Q(ax.x * pr, ax.y * pr, ax.z * pr, rel.w).normalize(); this.D[L.b].premultiply(new Q().slerp(tw, .5 * w)); if (w >= 1) this.D[L.c].copy(q); else this.D[L.c].slerp(q, w);
  }
  lerpIK(k, hp, pole, w) { const L = this.limb[k], a = this.oa.copy(this.D[L.a]), b = this.ob.copy(this.D[L.b]); this.ik(k, hp, pole); this.D[L.a].copy(a.slerp(this.D[L.a], w)); this.D[L.b].copy(b.slerp(this.D[L.b], w)); this.P[L.b].copy(this.off[L.b]).applyQuaternion(this.D[L.a]).add(this.P[L.a]); this.P[L.c].copy(this.off[L.c]).applyQuaternion(this.D[L.b]).add(this.P[L.b]); }
  oa = new Q(); ob = new Q();
  /* c Steuerwerte · mo {q,h}|null Mocap-Pose · feet [{p:V,yaw,pitch}] Modellraum · o {sep Griffabstand, dual, armPose} */
  solve(c, feet, o = {}) {
    const S = this.sc, lo = c[33], lq = this.lq, mq = this.mq; eul(_q, c[3], c[4], c[5]); lq[0].copy(_q).slerp(mq[0], lo); if (lo > 0) lq[0].multiply(eul(_q2, c[3] * lo, c[4] * lo, c[5] * lo)); if (this.spin) lq[0].premultiply(eul(_q2, this.spin, 0, 0));
    for (let i = 1; i <= 3; i++) { eul(_q, c[6] / 3, c[7] / 3, c[8] / 3); if (lo > 0) lq[i].copy(mq[i]).slerp(_q2.identity(), 1 - lo).multiply(_q); else lq[i].copy(_q); }
    for (let i = 4; i <= 5; i++) { eul(_q, c[9] / 2, c[10] / 2, c[11] / 2); if (lo > 0) lq[i].copy(mq[i]).slerp(_q2.identity(), 1 - lo * .7).multiply(_q); else lq[i].copy(_q); }
    for (let i = 6; i < N; i++) lq[i].copy(mq[i]).slerp(_q2.identity(), 1 - Math.max(lo, i < 14 ? 1 - (i < 10 ? c[35] : c[34]) : 0));
    if (this.look) lq[5].multiply(_q.identity().slerp(this.lookQ, this.look)); lq[3].multiply(eul(_q, this.breath, 0, 0));
    this.P[0].set(c[0] * S, c[1] * S, c[2] * S).add(this.rp[0]).addScaledVector(this.mh, this.hipY * lo); if (this.spin) this.P[0].y += .15 * S * (1 - Math.cos(this.spin * D2R)) / 2; this.fk();
    // Beine
    for (const [i, k, s] of [[0, 'l', 1], [1, 'r', -1]]) { const f = feet[i], L = this.limb[k], tq = eul(new Q(), f.pitch || 0, f.yaw, 0), T = new V().copy(f.p); T.y += this.rp[L.c].y; if (f.pitch) T.y += Math.sin(Math.abs(f.pitch) * D2R) * .13 * S; if (lo < 1) { T.lerp(this.P[L.c], lo); const fq = this.D[L.c].clone(); this.ik(k, T, _v3.set(Math.sin(f.yaw * D2R) + s * .12, 0, Math.cos(f.yaw * D2R)).applyQuaternion(_q2.identity().slerp(this.D[0], this.spin ? 0 : .35)).normalize().clone(), lo < .5 ? 1 : (1 - lo) * 2); this.D[L.c].copy(tq).slerp(fq, lo); this.D[L.c + 1].copy(this.D[L.c]); if (f.pitch > 0) this.D[L.c + 1].copy(eul(_q, 0, f.yaw, 0)); }
      if (lo > .5 && this.footLock) { const p = this.P[L.c], w = this.footLock(i, p, p.y - this.rp[L.c].y); if (w && (w.x || w.z)) { const fq = this.D[L.c].clone(), tq2 = this.D[L.c + 1].clone(), pl = this.P[L.b].clone().multiplyScalar(2).sub(this.P[L.a]).sub(p); if (pl.lengthSq() < 1e-4) pl.set(0, 0, 1); this.ik(k, w.clone().add(p), pl.normalize()); this.D[L.c].copy(fq); this.D[L.c + 1].copy(tq2); } }
      this.P[L.c + 1].copy(this.off[L.c + 1]).applyQuaternion(this.D[L.c]).add(this.P[L.c]); }
    // Arme
    const G = this.wp.set(c[12], c[13], c[14]).multiplyScalar(S), b = _v.set(c[15], c[16], c[17]).normalize().clone(), hipSh = _v3.set(c[0], c[1], c[2]).multiplyScalar(S * (o.follow ?? 1)).addScaledVector(this.mh, this.hipY * lo); G.add(hipSh); const chest = this.D[3]; if (lo > 0) { _v2.copy(G).sub(this.rp[3]).applyQuaternion(_q.identity().slerp(chest, lo * .8)).add(this.P[3]); G.lerp(_v2, lo); }
    const GL = this.wpL.set(c[18], c[19], c[20]).multiplyScalar(S).add(hipSh); if (lo > 0) { _v2.copy(GL).sub(this.rp[3]).applyQuaternion(_q.identity().slerp(chest, lo * .8)).add(this.P[3]); GL.lerp(_v2, lo); } const bL = new V(c[21], c[22], c[23]).normalize(), two = c[24];
    if (this.tipL) for (const [p, d] of [[G, b], [GL, bL]]) { const y = p.y + this.root.position.y + d.y * this.tipL - .05; if (y < 0 && d.y > -.9) { d.y -= y / this.tipL; const h = Math.hypot(d.x, d.z) || 1, k = Math.sqrt(Math.max(.05, 1 - d.y * d.y)) / h; d.x *= k; d.z *= k; } } // Klinge bleibt ueber dem Boden
    if (two > 0) { let sp = -(o.sep ?? .22) * S; if (o.slide) { const q = _v2.copy(this.P[7]).sub(G), al = q.dot(b), R = (this.limb.L.l1 + this.limb.L.l2) * .97, h = R * R - Math.max(0, q.lengthSq() - al * al); sp = Math.max(.1 * S, Math.min(sp, al + Math.sqrt(Math.max(0, h)))); } const g2 = G.clone().addScaledVector(b, sp); GL.lerp(g2, two); bL.lerp(b, two).normalize(); }
    for (const [k, si, T, s] of [['L', 6, GL, 1], ['R', 10, G, -1]]) { const w = s > 0 ? c[35] : c[34]; if (w <= 0) continue; if (this.schwenk && s > 0) this.vorbei(T, s); // Schluesselbein geht mit
      const d0 = _v2.copy(this.off[si + 1]).applyQuaternion(this.D[si]).normalize().clone(), dt = T.clone().sub(this.P[si]).normalize(); this.D[si].premultiply(_q.identity().slerp(_q2.setFromUnitVectors(d0, dt), .22 * w)); for (let j = si + 1; j < si + 4; j++) { this.D[j].copy(this.D[PAR[j]]).multiply(lq[j]); this.P[j].copy(this.off[j]).applyQuaternion(this.D[PAR[j]]).add(this.P[PAR[j]]); }
      const pole = new V(s * .75, -.8, -.45).applyQuaternion(_q.identity().slerp(chest, .6)).normalize(), dir = T.clone().sub(this.P[si + 1]).normalize(); pole.addScaledVector(dir, -pole.dot(dir)); const ps = this.ps ??= {}, pv = ps[k]; if (pole.lengthSq() > 1e-4) pole.normalize(); if (pv && this.dt) { pole.multiplyScalar(1 - Math.exp(-this.dt * 26)).addScaledVector(pv, Math.exp(-this.dt * 26)); pole.addScaledVector(dir, -pole.dot(dir)); if (pole.lengthSq() < 1e-4) pole.copy(pv); pole.normalize(); } (ps[k] ??= new V()).copy(pole); // Ellbogen wandert statt zu springen
      if (this.schwenk) this.stelle(k, si, s, T, s > 0 ? bL : b, pole, dir, w); this.grip(k, T, s > 0 ? bL : b, pole, w); }
    // Waffe folgt der echten Handposition
    this.setW('R', b, this.wp, this.wq, c[34]); this.setW('L', bL, this.wpL, this.wqL, c[35]); this.write();
  }
  setW(k, b, p, q, w) { const L = this.limb[k], H = this.hand[k], D = this.D[L.c]; p.copy(H.grip).applyQuaternion(D).add(this.P[L.c]); const u = _v2.set(0, 1, 0).applyQuaternion(_q.copy(H.inv).invert()).applyQuaternion(D), bb = b.clone().lerp(u, 1 - w).normalize(), fd = _v3.copy(this.P[L.c]).sub(this.P[L.b]); let e = fd.addScaledVector(bb, -fd.dot(bb)); if (e.lengthSq() < 1e-4 * this.sc * this.sc) e.set(0, 1, 0).addScaledVector(bb, -bb.y); e.normalize(); if (this.schneide) this.kante(k, bb, e, p); q.setFromRotationMatrix(_m.makeBasis(new V().crossVectors(bb, e), bb, e)); }
  // Schneide (oder Hammerbahn) geht in Schlagrichtung voran, statt flach zu klatschen
  kante(k, b, e, p) { const K = (this.kt ??= {})[k] ??= { t: new V(), r: 0, on: false }, tip = b.clone().multiplyScalar(1.1 * this.sc).add(p).applyQuaternion(this.root.quaternion).add(this.root.position), v = tip.clone().sub(K.t); K.t.copy(tip); const dt = this.dt || 0; if (!K.on || dt < 1e-5) { K.on = true; if (K.r) e.applyAxisAngle(b, K.r); return; } const sp = v.length() / dt; v.applyQuaternion(_q.copy(this.root.quaternion).invert()); v.addScaledVector(b, -v.dot(b)); let w = Math.max(0, Math.min(1, (sp - 7) / 14)), goal = 0; if (w > 0 && sp < 160 && v.lengthSq() > 1e-8) { v.normalize(); goal = Math.atan2(_v2.crossVectors(e, v).dot(b), e.dot(v)); const T = this.schneide === 2 ? Math.PI * 2 : Math.PI; goal = K.r + (goal - K.r) - T * Math.round((goal - K.r) / T); } else { w = 0; goal = this.schneide === 2 ? 0 : Math.PI * Math.round(K.r / Math.PI); } K.r += (goal - K.r) * (1 - Math.exp(-dt * (w ? 45 * w : 7))); e.applyAxisAngle(b, K.r); }
  write() { const D = this.D; this.b[0].position.copy(this.P[0]).applyMatrix4(this.armIM); for (let i = 0; i < N; i++) { const p = PAR[i], w = _q.copy(D[i]).multiply(this.rq[i]); if (p < 0) this.b[i].quaternion.copy(this.armIQ).multiply(w); else this.b[i].quaternion.copy(this.riq[p]).multiply(_q2.copy(D[p]).invert()).multiply(w); } this.haut?.folge(); }
  // Weltposition eines Knochens (nach root)
  at(i, out = new V()) { return out.copy(this.P[i]).applyQuaternion(this.root.quaternion).add(this.root.position); }
}

/* Schritt-Automatik: Fuesse bleiben in der Welt stehen, bis der Koerper sich zu weit entfernt */
const NULL = [0, 0];
export class Stepper {
  constructor(sc, o = {}) { this.sc = sc; this.thr = (o.thr ?? .2) * sc; this.dur = o.dur ?? .17; this.hgt = (o.hgt ?? .1) * sc; this.riese = !!o.riese; this.g = 0; this.gw = 0; this.f = [0, 1].map(() => ({ w: new V(), yaw: 0, a: new V(), ya: 0, t: 1, p: new V(), y: 0, pitch: 0, lift: 0 })); this.init = false; this.on = null; }
  update(dt, pos, yaw, c, vel, lead, plan) {
    if (this.riese && this.init) { const sp = vel && !plan ? Math.hypot(vel.x, vel.z) : 0, an = sp > (this.geht ? .07 : .14) * this.sc; this.gw += ((an ? Math.min(1, .35 + sp / this.sc * 1.1) : 0) - this.gw) * Math.min(1, dt * (an ? 5 : 7)); if (an) return this.gang(dt, pos, yaw, c, vel, sp); this.geht = false; }
    const cy = Math.cos(yaw), sy = Math.sin(yaw), S = this.sc; for (let i = 0; i < 2; i++) {
      const o = i ? 29 : 25, f = this.f[i], fr = lead ? c[o + 1] >= c[(i ? 25 : 29) + 1] ? 1 : .3 : 0, x = c[o] * S + (lead ? lead[1] * fr : 0), z = c[o + 1] * S + (lead ? lead[0] * fr : 0), up = Math.max(0, c[o + 2]) * S, wx = pos.x + x * cy + z * sy + (vel ? vel.x * this.dur * .6 : 0), wz = pos.z - x * sy + z * cy + (vel ? vel.z * this.dur * .6 : 0), wy = yaw + c[o + 3] * D2R;
      if (!this.init) { f.w.set(wx, 0, wz); f.yaw = wy; f.t = 1; } f.hp ??= 0; f.hl ??= 0; if (plan) { this.geplant(f, i, dt, pos, yaw, c, plan); continue; } f.ps = null; f.hp *= Math.exp(-dt * 16); f.hl *= Math.exp(-dt * 16);
      const dx = wx - f.w.x, dz = wz - f.w.z, dist = Math.hypot(dx, dz); let da = Math.atan2(Math.sin(wy - f.yaw), Math.cos(wy - f.yaw)); const other = this.f[1 - i];
      if (up > .02 * S || this.glide) { const k = Math.min(1, dt * 16); f.w.x += dx * k; f.w.z += dz * k; f.yaw += da * k; f.lift = up; f.air = true; f.t = 1; }
      else { if (f.air) { f.air = false; f.lift = 0; this.on?.(i, 1.6, f.w); }
        if (f.t >= 1 && (dist > this.thr || Math.abs(da) > .5) && (other.t >= 1 || other.t > .75 || dist > this.thr * 6)) { f.t = 0; f.a.copy(f.w); f.ya = f.yaw; f.big = Math.min(1.5, .5 + dist / this.thr * .4); }
        if (f.t < 1) { const p = f.t; f.t = Math.min(1, f.t + dt / this.dur * (dist > this.thr * 4 ? 1.7 : 1)); const u = f.t * f.t * (3 - 2 * f.t); f.w.x = f.a.x + (wx - f.a.x) * u; f.w.z = f.a.z + (wz - f.a.z) * u; f.yaw = f.ya + Math.atan2(Math.sin(wy - f.ya), Math.cos(wy - f.ya)) * u; f.lift = Math.sin(Math.PI * f.t) * this.hgt * f.big; if (f.t >= 1 && p < 1) { f.lift = 0; this.on?.(i, f.big, f.w); } } else f.lift = 0; }
      const rx = f.w.x - pos.x, rz = f.w.z - pos.z; f.p.set(rx * cy - rz * sy, Math.max(f.lift, f.hl), rx * sy + rz * cy); f.y = Math.atan2(Math.sin(f.yaw - yaw), Math.cos(f.yaw - yaw)) / D2R; f.pitch = f.t < 1 ? Math.sin(Math.PI * f.t) * 22 * (f.t < .5 ? 1 : -.4) : f.hp; } this.init = true; return this.f;
  }
  // Gang der Riesen: Der Standfuss klebt am Boden, der andere schwingt genau dorthin, wo der Koerper ihn gleich braucht
  gang(dt, pos, yaw, c, vel, sp) {
    const S = this.sc, SW = .42, T = 1.75 - .7 * Math.min(1, sp / S / 1.5); if (!this.geht) { this.geht = true; this.yp = yaw; this.wy = 0; const b = this.f.map(f => (f.w.x - pos.x) * vel.x + (f.w.z - pos.z) * vel.z); this.g = b[0] < b[1] ? 0 : .5; for (const f of this.f) { f.sw = false; f.t = 1; f.air = false; f.lift = 0; } }
    this.wy += (Math.atan2(Math.sin(yaw - this.yp), Math.cos(yaw - this.yp)) / Math.max(dt, 1e-4) - this.wy) * Math.min(1, dt * 8); this.yp = yaw; this.g = (this.g + dt / T) % 1; const cy = Math.cos(yaw), sy = Math.sin(yaw);
    this.f.forEach((f, i) => { const o = i ? 29 : 25, ph = (this.g + (i ? .5 : 0)) % 1; f.ps = null; if (ph < SW) { if (!f.sw) { f.sw = true; f.a.copy(f.w); f.ya = f.yaw; f.s0 = Math.min(ph, SW * .8); } const p = Math.max(0, (ph - f.s0) / (SW - f.s0)), e = p * p * (3 - 2 * p), rest = (SW - ph) * T, vor = rest + (1 - SW) * T * .46, y = yaw + this.wy * rest, cY = Math.cos(y), sY = Math.sin(y), x = c[o] * S, z = c[o + 1] * S * .35, tx = pos.x + x * cY + z * sY + vel.x * vor, tz = pos.z - x * sY + z * cY + vel.z * vor, ty = y + c[o + 3] * D2R * .7; f.w.x = f.a.x + (tx - f.a.x) * e; f.w.z = f.a.z + (tz - f.a.z) * e; f.yaw = f.ya + Math.atan2(Math.sin(ty - f.ya), Math.cos(ty - f.ya)) * e; f.hl = Math.sin(Math.PI * p ** .8) * (.07 + .07 * Math.min(1, sp / S)) * S; f.hp += ((p < .45 ? 34 * (1 - p / .45) : -16 * Math.sin((p - .45) / .55 * Math.PI)) - f.hp) * Math.min(1, dt * 14); }
      else { if (f.sw) { f.sw = false; this.on?.(i, .75 + .5 * Math.min(1, sp / S), f.w); } f.hl *= Math.exp(-dt * 40); const wy = yaw + c[o + 3] * D2R, da = Math.atan2(Math.sin(wy - f.yaw), Math.cos(wy - f.yaw)); if (Math.abs(da) > .8) f.yaw += da - Math.sign(da) * .8; const ab = Math.max(0, (ph - .8) / .2); f.hp += (30 * ab * ab - f.hp) * Math.min(1, dt * 16); }
      const rx = f.w.x - pos.x, rz = f.w.z - pos.z; f.lift = 0; f.p.set(rx * cy - rz * sy, f.hl, rx * sy + rz * cy); f.y = Math.atan2(Math.sin(f.yaw - yaw), Math.cos(f.yaw - yaw)) / D2R; f.pitch = f.hp; }); return this.f;
  }
  // Gesetzte Schritte eines Angriffs: [Fuss, von, bis, x, z, Drehung, Hoehe]. Dazwischen steht der Fuss, dreht auf dem Ballen und hebt hinten die Ferse
  geplant(f, i, dt, pos, yaw, c, P) {
    const S = this.sc, s = P.s.find(q => q[0] === i && P.ct >= q[1] && P.ct < q[2]), W = this.w || NULL, o = this.f[1 - i], weit = Math.hypot(f.wx || 0, f.wz || 0), frei = weit > .4 * S || !P.s.some(q => q[0] === 1 - i && P.ct >= q[1] && P.ct < q[2]); f.t = 1; f.air = false; f.wx = (f.wx || 0) + W[0] * dt; f.wz = (f.wz || 0) + W[1] * dt;
    // Nachstellschritt: Schiebt das Schrittmass den Boss ueber seinen Standfuss hinaus, setzt er um
    if (!s && !f.ex && (!o.ex || o.ex.t > .8) && frei && weit > .11 * S && (weit >= Math.hypot(o.wx || 0, o.wz || 0) * .98 || o.ex)) { f.ex = { t: 0, x: f.w.x, z: f.w.z }; f.ps = null; } if (s && f.ex) f.ex = null;
    if (f.ex) { const e = f.ex, D = .26 - .008 * Math.min(10, Math.hypot(W[0], W[1])); e.t = Math.min(1, e.t + dt / D); const u = e.t * e.t * (3 - 2 * e.t), v = (1 - e.t) * D + .1, x = e.x + f.wx + W[0] * v, z = e.z + f.wz + W[1] * v; f.w.x = e.x + (x - e.x) * u; f.w.z = e.z + (z - e.z) * u; f.hl = Math.sin(Math.PI * e.t) * .1 * S; f.hp += (24 * Math.sin(e.t * 6.283) - f.hp) * Math.min(1, dt * 30); if (e.t >= 1) { f.ex = null; f.wx = -W[0] * .1; f.wz = -W[1] * .1; f.hl = 0; this.on?.(i, 1, f.w); } const X = f.w.x - pos.x, Z = f.w.z - pos.z, sy = Math.sin(yaw), cy = Math.cos(yaw); f.lift = 0; f.p.set(X * cy - Z * sy, f.hl, X * sy + Z * cy); f.y = Math.atan2(Math.sin(f.yaw - yaw), Math.cos(f.yaw - yaw)) / D2R; f.pitch = f.hp; return; }
    if (s) { const w = (P.ct - s[1]) / (s[2] - s[1]); if (f.ps !== s) { f.ps = s; f.a.copy(f.w); f.ya = f.yaw; f.u0 = Math.min(.9, w); } const p = Math.max(0, (w - f.u0) / (1 - f.u0)), e = p * p * (3 - 2 * p), r = P.root(s[2]), sb = Math.sin(P.base), cb = Math.cos(P.base), y1 = P.yawAt(s[2]), s1 = Math.sin(y1), c1 = Math.cos(y1), l = Math.max(0, s[2] - P.ct) + .06, tx = pos.x + W[0] * l + sb * r[0] + cb * r[1] + (s[3] * c1 + s[4] * s1) * S, tz = pos.z + W[1] * l + cb * r[0] - sb * r[1] + (s[4] * c1 - s[3] * s1) * S, ty = y1 + s[5] * D2R; f.w.x = f.a.x + (tx - f.a.x) * e; f.w.z = f.a.z + (tz - f.a.z) * e; f.yaw = f.ya + Math.atan2(Math.sin(ty - f.ya), Math.cos(ty - f.ya)) * e; f.hl = Math.sin(Math.PI * p) * (s[6] ?? .09) * S; f.hp += ((p < .5 ? 30 * Math.sin(p * 6.283) : 12 * Math.sin(p * 6.283)) - f.hp) * Math.min(1, dt * 30); f.land = true; f.wx = f.wz = 0; }
    else { if (f.land) { f.land = false; this.on?.(i, 1.15, f.w); } f.hl *= Math.exp(-dt * 40); const o = i ? 29 : 25, wy = yaw + c[o + 3] * D2R, da = Math.atan2(Math.sin(wy - f.yaw), Math.cos(wy - f.yaw)), lim = .75; if (Math.abs(da) > lim) f.yaw += da - Math.sign(da) * lim; const dx = f.w.x - pos.x, dz = f.w.z - pos.z, d = Math.hypot(dx, dz), R = .8 * S; if (d > R) { f.w.x = pos.x + dx * R / d; f.w.z = pos.z + dz * R / d; } const beh = c[2] - (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / S; f.hp += (Math.max(0, Math.min(44, (beh - .2) * 115)) - f.hp) * Math.min(1, dt * 18); }
    const cy = Math.cos(yaw), sy = Math.sin(yaw), rx = f.w.x - pos.x, rz = f.w.z - pos.z; f.lift = 0; f.p.set(rx * cy - rz * sy, f.hl, rx * sy + rz * cy); f.y = Math.atan2(Math.sin(f.yaw - yaw), Math.cos(f.yaw - yaw)) / D2R; f.pitch = f.hp;
  }
  out() { return this.f.map(f => ({ p: f.p, yaw: f.y, pitch: f.pitch })); }
}

// Ganze Drehungen: Die Haende stehen im Koerperraum, darum dreht sich der ganze Riese und nicht nur die Huefte
export const spinKeys = (d, keys) => { const S = []; let p = 0; for (const k of keys) { if (k.hr && k.hr[1] >= 40) { if (!S.length) S.push([p, 0]); S.push([k.t, k.hr[1]]); k.hr = [k.hr[0], 0, k.hr[2]]; } p = k.t; } S.push([d, 360]); return S; };
