// Figur = Skelett + Steuerwerte + Schrittautomatik + Mocap-Fortbewegung. Fuer Helden und Boss gleich.
import * as THREE from 'three'; import { Skel, Stepper, CN, sample, ctl } from './pose.js';
const V = THREE.Vector3, Q = THREE.Quaternion, _q = new Q(), _h = new V(), wrap = a => a - 360 * Math.round(a / 360), ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const RX = d => new Q().setFromAxisAngle(new V(1, 0, 0), d * Math.PI / 180), RE = (x, y, z) => new Q().setFromEuler(new THREE.Euler(x * Math.PI / 180, y * Math.PI / 180, z * Math.PI / 180));
const EX = new V(1, 0, 0), ID = new Q();
const synth = o => { const a = Array.from({ length: 22 }, () => new Q()); for (const k in o) a[k] = o[k]; return a; };
const TUCK = synth({ 1: RX(22), 2: RX(22), 3: RX(20), 4: RX(24), 5: RX(18), 14: RX(-132), 15: RX(146), 16: RX(26), 18: RX(-120), 19: RX(140), 20: RX(20), 7: RE(-70, 20, -28), 8: RE(-60, 40, 0), 11: RE(-70, -20, 28), 12: RE(-60, -40, 0) });
const AIR = synth({ 1: RX(6), 2: RX(4), 5: RX(6), 14: RX(-52), 15: RX(68), 16: RX(24), 18: RX(6), 19: RX(48), 20: RX(34), 7: RE(10, 0, 32), 8: RE(-20, 20, 0), 11: RE(10, 0, -32), 12: RE(-20, -20, 0) });
export class Actor {
  constructor(scene, H, moc, o) {
    this.o = o; this.sk = new Skel(scene, H); this.moc = moc; this.step = new Stepper(H / 1.8, o.step); this.c = ctl(o.stance); this.from = this.c.slice(); this.tmp = new Float32Array(CN); this.bw = 1; this.bd = .12; this.clip = null; this.ct = 0; this.idle = ctl(o.stance); this.carry = ctl({ ...o.stance, ...(o.carry || {}), loco: 1 });
    this.lo = 0; this.ph = 0; this.runW = 0; this.dir = 0; this.mode = null; this.mw = 0; this.mf = 0; this.t = Math.random() * 9; this.a = Array.from({ length: 22 }, () => new Q()); this.ah = new V(); this.pos = this.sk.root.position; this.yaw = 0; this.rec = [0, 0, 0]; this.onStep = null; this.step.on = (i, k, w) => this.onStep?.(i, k, w); this.lean = 0; this.air = 0; this.ts = 1;
  }
  play(c, { blend = .12, t = 0 } = {}) { this.from.set(this.c); if (c) for (const i of [3, 4, 5]) { this.from[i] = c.K[0].v[i] + wrap(this.from[i] - c.K[0].v[i]); } else for (const i of [3, 4, 5]) this.from[i] = wrap(this.from[i]); this.bw = blend > 0 ? 0 : 1; this.bd = blend; this.clip = c; this.ct = t; }
  setMode(m) { if (m === this.mode) return; this.mode = m || this.mode; this.mOn = !!m; if (m) this.mf = 0; }
  /* dt, Weltgeschwindigkeit (nur Fortbewegung), Uhr laeuft extern ueber ct */
  update(dt, vel) {
    const sk = this.sk, sp = Math.hypot(vel.x, vel.z), S = sk.sc; this.t += dt; if (this.clip) this.ct += dt * this.ts; const o = this.o;
    const moving = sp > .25 * S && !this.clip?.rooted, lw = moving ? Math.min(1, sp / ((o.walk ?? 1.5) * S) * 1.2) : 0; this.lo += (lw - this.lo) * Math.min(1, dt * (moving ? 11 : 9)); if (this.lo < .004) this.lo = 0;
    if (sp > .01) { let a = Math.atan2(vel.x, vel.z) - this.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); this.rev = Math.abs(a) > 1.8 ? 1 : Math.abs(a) < 1.6 ? 0 : this.rev; if (this.rev) a = Math.atan2(Math.sin(a + Math.PI), Math.cos(a + Math.PI)); this.dir += Math.atan2(Math.sin(a - this.dir), Math.cos(a - this.dir)) * Math.min(1, dt * 10); } else this.dir *= 1 - Math.min(1, dt * 8);
    const rw = ss((o.walk ?? 1.5) * 1.15, (o.run ?? 4) * .85, sp / S); this.runW += (rw - this.runW) * Math.min(1, dt * 8);
    const stride = (1.42 + this.runW * 1.55) * S * (o.stride ?? 1), p0 = this.ph; this.ph += dt * sp / stride * (this.rev ? -1 : 1); if (this.lo > .5) for (const [i, x] of [[0, .12], [1, .62]]) if (Math.floor(this.ph - x) !== Math.floor(p0 - x)) { this.onStep?.(i, .6 + this.runW * .5, sk.at(i ? 20 : 16)); }
    // Grundpose
    const w = this.moc.c.walk, r = this.moc.c.run, ph = this.ph - Math.floor(this.ph); if (this.lo > 0) { this.moc.get('walk', (w.o + ph) % 1 * w.cyc, sk.mq, sk.mh); if (this.runW > .01) { this.moc.get('run', (r.o + ph) % 1 * r.cyc, this.a, this.ah); for (let i = 0; i < 22; i++) sk.mq[i].slerp(this.a[i], this.runW); sk.mh.lerp(this.ah, this.runW); const u = this.runW; sk.mq[0].premultiply(_q.setFromAxisAngle(EX, -.3 * u)); for (let i = 1; i < 4; i++) sk.mq[i].slerp(ID, .5 * u); } }
    // Zielsteuerung
    const c = this.tmp; if (this.clip) sample(this.clip, this.ct, c); else { c.set(this.idle); const b = Math.sin(this.t * (o.br ?? 1.7)), b2 = Math.sin(this.t * (o.br ?? 1.7) * .5 + 1); c[1] += b * .008; c[13] += b * .014; c[6] += b * 1.1; c[7] += b2 * 1.6; c[9] -= b * .8; c[12] += b2 * .008; }
    if (this.lo > 0) { const L = this.lo * (this.clip ? (this.clip.upper ? .85 : 0) : 1), k = this.carry, bob = Math.sin(ph * Math.PI * 4) * .025 * (1 + this.runW); for (let i = 0; i < CN; i++) if (!(this.clip?.upper) || i < 6 || i === 33) c[i] += (k[i] - c[i]) * L; c[33] = Math.max(c[33], L); c[13] += bob * L; const d = this.dir * 57.3 * L; c[4] += d * .8; c[7] -= d * .65; c[10] -= d * .1; c[3] += (this.runW * 3 + 1) * (this.rev ? -.6 : 1) * L; c[5] += this.lean * L; }
    if (this.bw < 1) { this.bw = Math.min(1, this.bw + dt / this.bd); const u = this.bw * this.bw * (3 - 2 * this.bw); for (let i = 0; i < CN; i++) this.c[i] = this.from[i] + (c[i] - this.from[i]) * u; } else this.c.set(c);
    // Sonderposen (Rolle, Luft, Sturz)
    this.mw += ((this.mOn ? 1 : 0) - this.mw) * Math.min(1, dt * (this.mOn ? 22 : 11)); if (this.mw < .01 && !this.mOn) { this.mw = 0; } const cc = this.cc ??= new Float32Array(CN); cc.set(this.c);
    if (this.mw > 0) { const m = this.mode, lo = cc[33], src = m === 'tuck' ? TUCK : m === 'air' ? AIR : this.a; if (m === 'fall') this.moc.get('fall', this.mf, this.a, this.ah); else this.ah.set(0, m === 'tuck' ? -.36 : 0, 0); if (lo <= 0) { for (const q of sk.mq) q.identity(); sk.mh.set(0, 0, 0); } else if (lo < 1) { for (const q of sk.mq) q.slerp(_q.identity(), 1 - lo); sk.mh.multiplyScalar(lo); }
      for (let i = 0; i < 22; i++) sk.mq[i].slerp(src[i], this.mw); sk.mh.lerp(this.ah, this.mw); cc[33] = Math.max(lo, this.mw); if (m !== 'air') { cc[34] *= 1 - this.mw; cc[35] *= 1 - this.mw; if (m === 'fall') { for (let i = 0; i < 12; i++) cc[i] *= 1 - this.mw; } } else { cc[35] *= 1 - this.mw * (cc[24] > .5 ? 0 : .7); } if (m === 'tuck') cc[3] += this.roll || 0; }
    for (let i = 0; i < 3; i++) this.rec[i] *= Math.exp(-dt * 9); cc[6] += this.rec[0]; cc[7] += this.rec[1]; cc[9] += this.rec[2];
    sk.root.rotation.y = this.yaw; const f = this.step.update(dt, this.pos, this.yaw, this.c, this.clip ? null : vel); sk.solve(cc, this.step.out(), this.o.solve);
    if (cc[33] > .5 || this.air) for (let i = 0; i < 2; i++) { sk.at(i ? 20 : 16, f[i].w); f[i].w.y = 0; f[i].yaw = this.yaw; f[i].t = 1; }
  }
}
// Phasenlage der Mocap-Zyklen angleichen: Bild mit vorderstem linkem Fuss = 0
export function alignMocap(moc, sk) { for (const k of ['walk', 'run']) { const c = moc.c[k]; let best = -9, bi = 0; for (let i = 0; i < c.cyc; i++) { moc.get(k, i, sk.mq, sk.mh); sk.lq.forEach((q, j) => q.copy(sk.mq[j])); sk.P[0].copy(sk.rp[0]); sk.fk(); if (sk.P[16].z > best) { best = sk.P[16].z; bi = i; } } c.o = bi / c.cyc; } }
