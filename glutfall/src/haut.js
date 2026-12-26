// Feinere Haut fuer grosse Figuren: Hilfsknochen verteilen Verdrehung ueber das ganze Glied und runden Gelenke, statt alles in einen Ring zu wringen.
// Aendert weder Modell noch Pose, nur wie die Haut den 22 Knochen folgt. In der Ruhepose ist jeder Punkt genau dort, wo er vorher war.
import * as THREE from 'three'; import { verdreht, neutral, MITTE } from './pose.js';
const V = THREE.Vector3, Q = THREE.Quaternion, _q = new Q(), _r = new Q(), _v = new V();
/* e Elternknochen, k Knochen, z naechster Knochen, n Stufen der Verdrehung, g Zwischenstufen im Gelenk, folge: Verdrehung kommt vom naechsten Knochen (Hand, Fuss) */
const GLIED = [6, 10].flatMap(i => [{ e: i, k: i + 1, z: i + 2, n: 4, g: 3 }, { e: i + 1, k: i + 2, z: i + 3, n: 5, g: 3, folge: true }, { e: i + 2, k: i + 3, g: 2 }]).concat([14, 18].flatMap(i => [{ e: 0, k: i, z: i + 1, n: 4, g: 3 }, { e: i, k: i + 1, z: i + 2, n: 4, g: 3, folge: true }, { e: i + 1, k: i + 2, g: 2 }]));
const PLAN = new WeakMap();
// Gewichte einmal je Modell umrechnen: bone -> 4 staerkste Einfluesse aus Knochen und Hilfsknochen
function plane(geo, sk, bones, zuWelt) {
  const N = bones.length, ix = sk.b.map(b => bones.indexOf(b)), G = GLIED.map(g => ({ ...g })); let id = N; for (const g of G) { g.J = id; id += g.g; if (g.n) { g.T = id; id += g.n; g.a = sk.off[g.z].clone().normalize(); g.l = sk.off[g.z].length(); } }
  const an = Object.fromEntries(G.map(g => [g.k, g])), P = geo.attributes.position, SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight, n = P.count, I = new Uint16Array(n * 4), W = new Float32Array(n * 4), w = new Float64Array(N), m = new Map(), add = (i, x) => x > 1e-6 && m.set(i, (m.get(i) || 0) + x), p = new V(); let weg = 0;
  // Punkt gehoert zu Knochen b an der Stelle s laengs des Glieds
  const auf = (b, x) => { const g = an[b]; if (!g?.n) return add(ix[b], x); const f = Math.max(0, Math.min(1, _v.copy(p).sub(sk.rp[b]).dot(g.a) / g.l)) * (g.n - 1), i = Math.min(g.n - 2, f | 0); add(g.T + i, x * (1 - f + i)); add(g.T + i + 1, x * (f - i)); };
  for (let v = 0; v < n; v++) { w.fill(0); m.clear(); let sum = 0; for (let c = 0; c < 4; c++) { const x = SW.getComponent(v, c); w[SI.getComponent(v, c)] += x; sum += x; } p.fromBufferAttribute(P, v).applyMatrix4(zuWelt); const h = b => w[ix[b]] / sum;
    const nb = {}; for (const g of G) { const x = h(g.k), y = h(g.e); if (x > 0 && y > 0) { nb[g.k] = (nb[g.k] || 0) + y; nb[g.e] = (nb[g.e] || 0) + x; } } const teil = (b, o) => nb[b] ? h(b) * h(o) / nb[b] : 0;
    for (let b = 0; b < N; b++) { const i = ix.indexOf(b); if (w[b] > 0 && (i < 0 || !nb[i])) i < 0 ? add(b, w[b] / sum) : auf(i, w[b] / sum); }
    for (const g of G) { const x = teil(g.k, g.e), y = teil(g.e, g.k), M = x + y; if (M <= 0) continue; const f = x / M * (g.g + 1), i = Math.min(g.g, f | 0), an = (j, q) => j === 0 ? auf(g.e, q) : j > g.g ? auf(g.k, q) : add(g.J + j - 1, q); an(i, M * (1 - f + i)); an(i + 1, M * (f - i)); }
    const L = [...m].sort((a, b) => b[1] - a[1]); let s = 0; for (const [, x] of L.slice(0, 4)) s += x; weg = Math.max(weg, 1 - s); L.slice(0, 4).forEach(([i, x], c) => { I[v * 4 + c] = i; W[v * 4 + c] = x / s; }); }
  // Rumpf und Kopf vermessen (halbe Breite, Tiefe nach vorn), Einheit Koerpergroesse 1,8
  const mass = (kn, u, o) => { const X = [], Z = []; for (let v = 0; v < n; v += 3) { let x = 0; for (let c = 0; c < 4; c++) if (kn.includes(SI.getComponent(v, c))) x += SW.getComponent(v, c); if (x < .55) continue; p.fromBufferAttribute(P, v).applyMatrix4(zuWelt).sub(sk.rp[3]).divideScalar(sk.sc); if (p.y > u && p.y < o) { X.push(Math.abs(p.x)); Z.push(p.z); } } const q = L => L.sort((a, b) => a - b)[L.length * .97 | 0]; return X.length > 20 ? [q(X), q(Z)] : null; }, kl = (x, a, b) => Math.max(a, Math.min(b, x)), R = mass([0, 1, 2, 3].map(i => ix[i]), -.35, .12) ?? [.23, .2], K = mass([4, 5].map(i => ix[i]), .25, .6) ?? [.14, .16], rumpf = { b: kl(R[0], .14, .36), v: kl(R[1], .1, .4), kb: kl(K[0], .08, .24), kv: kl(K[1], .08, .3) };
  return { G, rumpf, I: new THREE.BufferAttribute(I, 4), W: new THREE.BufferAttribute(W, 4), zahl: id - N, weg };
}
export class Haut {
  constructor(sk) {
    const me = sk.mesh, S = me.skeleton, welt = new THREE.Matrix4().multiplyMatrices(S.bones[0].matrixWorld, S.boneInverses[0]); this.sk = sk; let p = PLAN.get(me.geometry); if (!p) PLAN.set(me.geometry, p = plane(me.geometry, sk, S.bones, welt)); this.G = p.G.map(g => ({ ...g, t: 0, U: new Q(), E: new Q(), R: new Q() })); this.plan = p; const geo = me.geometry.clone(); geo.setAttribute('skinIndex', p.I); geo.setAttribute('skinWeight', p.W);
    this.H = Array.from({ length: p.zahl }, () => new THREE.Bone()); const inv = []; for (const g of this.G) for (const [a, n] of [[g.J, g.g], [g.T, g.n || 0]]) for (let i = 0; i < n; i++) { const b = this.H[a - S.bones.length + i]; b.name = 'hilf' + (a - S.bones.length + i); b.position.copy(sk.rp[g.k]); inv[a - S.bones.length + i] = new THREE.Matrix4().makeTranslation(-sk.rp[g.k].x, -sk.rp[g.k].y, -sk.rp[g.k].z).multiply(welt); }
    sk.root.add(...this.H); this.o = S.bones.length; me.geometry = geo; me.bind(new THREE.Skeleton([...S.bones, ...this.H], [...S.boneInverses, ...inv]), me.bindMatrix); this.folge();
  }
  // Nach jeder Pose: Hilfsknochen aus den Drehungen der echten Knochen ableiten
  folge() {
    const { sk, H, o } = this, D = sk.D, P = sk.P, ende = {}; for (const g of this.G) {
      const E = g.E.copy(ende[g.e] ?? D[g.e]), U = g.U.copy(D[g.k]); if (g.n) { _q.copy(E).invert().multiply(D[g.k]); neutral(_q, g.a, MITTE[g.k], _r); const eigen = verdreht(U.copy(_r).invert().multiply(_q), g.a); U.copy(E).multiply(_r); let t = eigen; if (g.folge) t = verdreht(_q.copy(U).invert().multiply(D[g.z]), g.a); t += 2 * Math.PI * Math.round((g.t - t) / (2 * Math.PI)); if (Math.abs(t) > 4.4) t -= 2 * Math.PI * Math.sign(t); g.t = t; for (let i = 0; i < g.n; i++) { const b = H[g.T - o + i]; b.position.copy(P[g.k]); b.quaternion.copy(U).multiply(_r.setFromAxisAngle(g.a, t * i / (g.n - 1))); } ende[g.k] = (g.X ??= new Q()).copy(U).multiply(_r.setFromAxisAngle(g.a, t)); }
      // Zwischenstufen im Gelenk; das Vorzeichen bleibt stetig, damit bei weiten Schwuengen nichts umspringt
      const R = _q.copy(E).invert().multiply(U); if (R.dot(g.R) < 0) R.set(-R.x, -R.y, -R.z, -R.w); if (R.w < -.5) R.set(-R.x, -R.y, -R.z, -R.w); g.R.copy(R); const h = Math.hypot(R.x, R.y, R.z), w = Math.atan2(h, R.w); for (let i = 0; i < g.g; i++) { const u = w * (i + 1) / (g.g + 1), f = h > 1e-7 ? Math.sin(u) / h : 0, b = H[g.J - o + i]; b.position.copy(P[g.k]); b.quaternion.copy(E).multiply(_r.set(R.x * f, R.y * f, R.z * f, Math.cos(u))); } }
  }
}
