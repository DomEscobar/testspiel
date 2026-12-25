// Jens the bigD, der Glutkoenig: Gehirn und Regeln. Ohne Browser lauffaehig, nur der Host rechnet.
import { BOSS } from './clips.js'; import { rootAt } from './pose.js';
export const FAKE = .12, ARENA = 35, SC = 11 / 1.8, wrapPi = a => Math.atan2(Math.sin(a), Math.cos(a));
// r Reichweite, a Winkel (halb), w Gewicht, p ab Phase, cd Abklingzeit, tr [drehen bis, Tempo], nx Folgeangriffe
export const ATK = {
  sweepR: { r: [2.5, 13.5], a: 1.3, w: 4, p: 1, cd: 3, tr: [.98, 1.5], nx: ['sweepL', 'slam', 'spin'] },
  sweepL: { r: [2.5, 13.5], a: 1.3, w: 3, p: 1, cd: 3, tr: [.75, 1.6], nx: ['sweepR', 'thrust', 'slam'] },
  slam: { r: [5, 14], a: .6, w: 3, p: 1, cd: 5, tr: [1.24, 1.4] },
  slamLate: { r: [5, 14], a: .6, w: 2.4, p: 1, cd: 9, tr: [1.9, 1.2] },
  thrust: { r: [9, 20], a: .5, w: 4, p: 1, cd: 5, tr: [1.04, 1.7], nx: ['sweepR', 'spin'] },
  stomp: { r: [0, 5.5], a: 3.2, w: 3, p: 1, cd: 5, tr: [.6, .8] },
  kick: { r: [2, 7.5], a: .7, w: 2.6, p: 1, cd: 6, tr: [.5, 2], nx: ['slam', 'sweepL', 'stomp'] },
  fist: { r: [2, 8], a: 1.2, w: 2.2, p: 1, cd: 6, tr: [.84, 1.4], nx: ['sweepR', 'kick'] },
  spin: { r: [0, 11], a: 3.2, w: 1.7, p: 1, cd: 9, tr: [.6, .8], behind: 3 },
  leap: { r: [13, 40], a: .9, w: 5, p: 1, cd: 11, tr: [.85, 2] },
  wave: { r: [8, 30], a: .8, w: 4, p: 2, cd: 7, tr: [1.16, 1.5], nx: ['sweepL', 'leap'] },
  breath: { r: [6, 18], a: .8, w: 3, p: 2, cd: 14, tr: [1.35, 1.1] },
  rain: { r: [0, 40], a: 3.2, w: 2.6, p: 2, cd: 16, tr: [.5, 1] },
  rupture: { r: [0, 24], a: 3.2, w: 3.2, p: 3, cd: 13, tr: [.7, 1] },
  // Finten; w 0 = nur auf Anlass
  psych: { r: [3, 9], a: .8, w: 3, p: 1, cd: 13, tr: [2.6, 1.7], nx: ['sweepL'] },
  clutch: { r: [2.5, 13], a: 1.2, w: 3, p: 1, cd: 9, tr: [1.9, 1.4], nx: ['sweepL', 'psych'] },
  moon: { r: [2.5, 12], a: .9, w: 2.4, p: 1, cd: 18, tr: [3.3, 1.8] },
  afk: { r: [0, 20], a: 1.6, w: 1.5, p: 1, cd: 34, tr: [.6, 1] },
  drop: { r: [0, 22], a: 3.2, w: 3, p: 2, cd: 20, tr: [1, 1] },
  counter: { r: [0, 0], a: 0, w: 0, p: 1, cd: 0, tr: [.4, 2.4] },
  prost: { r: [0, 0], a: 0, w: 0, p: 1, cd: 15, tr: [.8, 2.5] },
  tpose: { r: [0, 0], a: 0, w: 0, p: 1, cd: 22, tr: [.4, 1.5] },
};
export class Boss {
  constructor(n = 1, rnd = Math.random) { this.n = n; this.rnd = rnd; this.max = Math.round(5200 * (1 + .9 * (n - 1))); this.pmax = Math.round(150 * (1 + .55 * (n - 1))); this.reset(); }
  reset() { this.pmax = Math.round(150 * (1 + .55 * (this.n - 1))); Object.assign(this, { x: 0, z: -9, yaw: 0, hp: this.max, ph: 1, st: 'sleep', atk: 'intro', t: 0, seq: 0, poise: 0, pt: 0, tgt: null, vx: 0, vz: 0, wait: 0, cds: {}, last: '', chain: 0, crys: [], ult: 0, ev: [], threat: {}, crit: {}, time: 0, side: 1, sideT: 0, faked: false, downs: 0 }); }
  emit(...e) { this.ev.push(e); }
  start(name, st = 'atk') { this.st = st; this.atk = name; this.t = 0; this.seq++; this.leapV = null; this.raind = false; const c = BOSS[name]; this.clip = c; this.vx = this.vz = 0; if (ATK[name]) { this.cds[name] = ATK[name].cd * (this.ph === 3 ? .8 : 1); this.last = name; } }
  wake(kurz) { if (this.st === 'sleep') { this.start('intro', 'intro'); if (kurz) this.t = 15.6; } }
  // Schaden durch Helden; liefert tatsaechlich angerechneten Schaden
  damage(id, d, ps, crit) {
    if (this.st === 'dead' || this.st === 'intro' || this.st === 'sleep' || this.st === 'trans' || this.st === 'fake') return 0; const bt = this.st === 'atk' && this.clip.bait; if (bt && this.t > bt[0] && this.t < bt[1]) { this.start('counter'); this.emit('troll', 'counter'); return 0; } const down = this.isDown(); if (crit) { if (!down || this.crit[id] === this.seq) return 0; this.crit[id] = this.seq; } else if (down) d *= 1.35; if (this.st === 'channel') d *= .35;
    d = Math.round(Math.max(0, Math.min(d, 900))); const floor = this.ph === 1 ? .66 : this.ph === 2 ? .33 : 0; if (this.ph === 3 && !this.faked && this.hp - d <= this.max * FAKE) { this.hp = Math.min(this.hp, Math.round(this.max * FAKE)); this.threat[id] = (this.threat[id] || 0) + d; if (this.st !== 'channel') { this.faked = true; this.poise = 0; this.crys = []; this.start('fakeDie', 'fake'); this.emit('fake'); } return d; } this.hp = Math.max(0, this.hp - d); this.threat[id] = (this.threat[id] || 0) + d;
    if (this.hp <= this.max * floor && this.ph < 3) { this.hp = Math.max(1, Math.round(this.max * floor)); this.ph++; this.poise = 0; this.start('roar', 'trans'); this.emit('phase', this.ph); return d; }
    if (this.hp <= 0) { this.start('die', 'dead'); this.emit('dead'); return d; }
    if (!down && this.st !== 'channel') { this.poise += ps; this.pt = 5; if (this.poise >= this.pmax) { this.poise = 0; this.pmax = Math.round(this.pmax * 1.18); this.start('stagger', 'stagger'); this.emit('stagger'); } } return d;
  }
  isDown() { const w = BOSS.stagger.down; return this.st === 'stagger' && this.t > w[0] && this.t < w[1]; }
  hitCrystal(i, d) { const c = this.crys[i]; if (!c || c.hp <= 0) return; c.hp = Math.max(0, c.hp - d); if (c.hp <= 0) this.emit('crys', i); if (this.st === 'channel' && this.crys.every(c => c.hp <= 0)) { this.crys = []; this.start('stagger', 'stagger'); this.emit('stagger', 1); } }
  pick(P) { // Ziel: naehe, Schaden, Zufall; Heilende werden bestraft
    let best = null, bs = -1e9; for (const p of P) { const d = Math.hypot(p.x - this.x, p.z - this.z), s = -d * .5 + (this.threat[p.id] || 0) / this.max * 14 + this.rnd() * 9 + (p.heal ? 8 : 0) - (p.id === this.tgt ? 2 : 0); if (s > bs) { bs = s; best = p; } } for (const k in this.threat) this.threat[k] *= .85; return best; }
  choose(p) {
    const d = Math.hypot(p.x - this.x, p.z - this.z), a = Math.abs(wrapPi(Math.atan2(p.x - this.x, p.z - this.z) - this.yaw)), L = []; let sum = 0;
    for (const k in ATK) { const A = ATK[k]; if (!A.w || A.p > this.ph || (this.cds[k] || 0) > 0 || d < A.r[0] || d > A.r[1] || a > A.a) continue; let w = A.w; if (k === this.last) w *= .25; if (A.behind && a > 1.5) w *= A.behind; if (A.p === this.ph && this.ph > 1) w *= 1.5; L.push([k, w]); sum += w; }
    if (!L.length) return null; let r = this.rnd() * sum; for (const [k, w] of L) if ((r -= w) <= 0) return k; return L[0][0]; }
  turn(dt, p, rate) { if (!p) return; const w = wrapPi(Math.atan2(p.x - this.x, p.z - this.z) - this.yaw), s = rate * dt; this.yaw = wrapPi(this.yaw + Math.max(-s, Math.min(s, w))); }
  update(dt, players) {
    this.t += dt; this.time += dt; const P = players.filter(p => p.alive); for (const k in this.cds) this.cds[k] -= dt; if ((this.pt -= dt) < 0) this.poise = Math.max(0, this.poise - dt * 14); let p = P.find(q => q.id === this.tgt); const c = this.clip;
    const mv = (vx, vz) => { this.x += vx; this.z += vz; const r = Math.hypot(this.x, this.z), R = ARENA - 6; if (r > R) { this.x *= R / r; this.z *= R / r; } };
    if (this.st === 'sleep' || this.st === 'dead') return;
    if (this.st === 'intro') { if (this.t >= c.d) { this.st = 'idle'; this.wait = .5; } return; }
    if (this.st === 'trans') { this.crys = []; if (this.t >= c.d) { this.st = 'idle'; this.wait = .2; if (this.ph === 3) this.wantUlt = true; } return; }
    if (this.st === 'fake') { this.crys = []; if (this.t >= c.d) { this.start('counter'); } return; }
    if (this.st === 'stagger') { if (this.t >= c.d) { this.st = 'idle'; this.wait = .3; } return; }
    if (this.st === 'channel') { if (this.t > 1.2 && !this.crys.length && !this.spawned) { this.spawned = true; const solo = this.n < 2, n = solo ? 2 : 1 + Math.max(2, P.length), a0 = this.rnd() * 6.28, H = solo ? 50 : 80; this.cn = n; for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283, r = solo ? 8 + this.rnd() * 4 : 11 + this.rnd() * 6; let x = this.x + Math.sin(a) * r, z = this.z + Math.cos(a) * r; const q = Math.hypot(x, z); if (q > ARENA - 4) { x *= (ARENA - 4) / q; z *= (ARENA - 4) / q; } this.crys.push({ x: +x.toFixed(1), z: +z.toFixed(1), hp: H, max: H }); } this.emit('ult'); } if (this.t > 13.5 && this.crys.length) { const k = this.crys.filter(c => c.hp > 0).length / (this.cn || this.crys.length); this.crys = []; this.emit('nova', +k.toFixed(2)); } if (this.t >= c.d) { this.st = 'idle'; this.wait = .8; this.crys = []; } return; }
    if (this.st === 'atk') {
      const A = ATK[this.atk], t = this.t, a = rootAt(c, t - dt), ax = a[0], az = a[1], b = rootAt(c, t), f = (b[0] - ax) * SC, s = (b[1] - az) * SC; if (t < A.tr[0]) this.turn(dt, p, A.tr[1] * (this.ph === 3 ? 1.15 : 1)); mv(Math.sin(this.yaw) * f + Math.cos(this.yaw) * s, Math.cos(this.yaw) * f - Math.sin(this.yaw) * s);
      if (c.air && t > c.air[0] && t < c.air[1]) { if (!this.leapV) { const d = p ? Math.hypot(p.x - this.x, p.z - this.z) : 12, L = Math.max(2, Math.min(24, d - 5.6)) / (c.air[1] - c.air[0]); this.leapV = [Math.sin(this.yaw) * L, Math.cos(this.yaw) * L]; } mv(this.leapV[0] * dt, this.leapV[1] * dt); }
      if (c.rain && t > c.rain[0] && !this.raind) { this.raind = true; const L = []; for (let w = 0; w < c.rain[1]; w++) { for (const q of P) L.push([q.x + (this.rnd() - .5) * 3 + (q.vx || 0) * .5, q.z + (this.rnd() - .5) * 3 + (q.vz || 0) * .5, 1.0 + w * .55]); if (w % 2 === 0) { const a = this.rnd() * 6.28, r = this.rnd() * ARENA * .9; L.push([Math.sin(a) * r, Math.cos(a) * r, 1.0 + w * .55]); } } this.emit('rain', L.slice(0, 26).map(m => m.map(v => +v.toFixed(1)))); }
      if (c.pkg && t > c.pkg && !this.raind) { this.raind = true; if (p) this.emit('rain', [[p.x + (p.vx || 0) * .4, p.z + (p.vz || 0) * .4, 1.15], [p.x + (p.vx || 0) * 1.1, p.z + (p.vz || 0) * 1.1, 1.95]].map(m => m.map(v => +v.toFixed(1)))); }
      if (c.bait && t > c.bait[1] && t - dt <= c.bait[1]) { this.poise += this.pmax * .4; this.pt = 5; this.emit('troll', 'wach'); if (this.poise >= this.pmax) { this.poise = 0; this.start('stagger', 'stagger'); this.emit('stagger'); return; } }
      if (c.link && t >= c.link && this.chain > 0) { const nx = (A.nx || []).filter(k => { const d = p ? Math.hypot(p.x - this.x, p.z - this.z) : 99; return ATK[k].p <= this.ph && d >= ATK[k].r[0] - 1 && d <= ATK[k].r[1] + 2; }); this.chain--; if (nx.length) { this.start(nx[this.rnd() * nx.length | 0]); return; } this.chain = 0; }
      if (t >= c.d - .12) { this.st = 'idle'; this.wait = (this.ph === 1 ? .9 : this.ph === 2 ? .6 : .35) * (.5 + this.rnd()); this.tgt = null; } return;
    }
    // idle: Ziel suchen, heranwalzen, umkreisen, angreifen
    if (!p) { p = P.length ? this.pick(P) : null; this.tgt = p?.id ?? null; } if (!p) { this.vx = this.vz = 0; return; }
    const dn = players.length - P.length; if (dn > this.downs && (this.cds.tpose || 0) <= 0) { this.downs = dn; this.start('tpose'); return; } this.downs = dn;
    const d = Math.hypot(p.x - this.x, p.z - this.z), rate = 1.25 + this.ph * .15; this.turn(dt, p, rate); this.wait -= dt; if ((this.sideT -= dt) < 0) { this.sideT = 1.5 + this.rnd() * 2; this.side = this.rnd() < .5 ? -1 : 1; }
    let f = d > 11 ? 1 : d < 5 ? -.35 : .25, s = d < 14 ? this.side * .45 : 0; const v = (5.4 + this.ph * .8) * (d > 16 ? 1.5 : 1), tx = (Math.sin(this.yaw) * f + Math.cos(this.yaw) * s) * v, tz = (Math.cos(this.yaw) * f - Math.sin(this.yaw) * s) * v, k = Math.min(1, dt * 2.5); this.vx += (tx - this.vx) * k; this.vz += (tz - this.vz) * k; mv(this.vx * dt, this.vz * dt);
    if (this.wantUlt || this.ph === 3 && this.ult === 1 && this.hp < this.max * .15) { this.wantUlt = false; this.ult++; this.spawned = false; this.start('channel', 'channel'); return; }
    if (this.wait <= 0) { const a = this.choose(p); if (a) { this.chain = this.rnd() < [.45, .7, .85][this.ph - 1] ? 1 + (this.ph > 1 && this.rnd() < .5 ? 1 : 0) + (this.ph === 3 ? 1 : 0) : 0; this.start(a); } else this.wait = .15; }
    if (p.heal && d > 7 && (this.cds.prost || 0) <= 0 && this.rnd() < dt * 4) { this.chain = 0; this.start('prost'); return; }
    if (p.heal && this.wait > .1 && this.rnd() < dt * 3) this.wait = 0;
  }
  pack() { const r = v => Math.round(v * 100) / 100; return { x: r(this.x), z: r(this.z), w: r(this.yaw), hp: this.hp, mx: this.max, ph: this.ph, st: this.st, a: this.atk, t: r(this.t), q: this.seq, po: Math.round(this.poise / this.pmax * 100), pm: this.pmax, vx: r(this.vx), vz: r(this.vz), tg: this.tgt, cr: this.crys.map(c => [c.x, c.z, Math.round(c.hp)]), n: this.n, fk: this.faked ? 1 : 0, ul: this.ult, tm: Math.round(this.time) }; }
  // neuer Host uebernimmt mit letztem Stand
  static from(s, n, rnd) { const b = new Boss(n, rnd); Object.assign(b, { x: s.x, z: s.z, yaw: s.w, hp: s.hp, max: s.mx, ph: s.ph, st: s.st, atk: s.a, t: s.t, seq: s.q, tgt: s.tg, faked: !!s.fk, ult: s.ul, time: s.tm, crys: s.cr.map(c => ({ x: c[0], z: c[1], hp: c[2], max: 80 })) }); b.pmax = s.pm || Math.round(150 * (1 + .55 * (s.n - 1))); b.poise = s.po / 100 * b.pmax; b.clip = BOSS[s.a]; b.spawned = true; return b; }
}

/* ---------- Treffer am Helden ---------- */
export const segDist = (p, a, b) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = x * x + y * y + z * z, t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / l)) : 0; return Math.hypot(p.x - a.x - x * t, p.y - a.y - y * t, p.z - a.z - z * t); };
export const spot = (B, h) => { const s = Math.sin(B.yaw), c = Math.cos(B.yaw), f = h.at || 0, l = h.side || 0; return [B.x + s * f + c * l, B.z + c * f - s * l]; };
export const lineAngles = (seq, n, w) => Array.from({ length: n }, (_, i) => seq * 1.7 + (i + (w ? .5 : 0)) / n * Math.PI * 2);
/* B {x,z,yaw,atk,t,seq,ph}, geo {sword:[a,b,pa,pb], foot, head, aim}, h {x,y,z} -> Trefferliste [index, schaden, art, richtung] */
export function hitsOn(B, geo, h, mem) {
  const c = BOSS[B.atk]; if (!c?.hits) return null; for (let i = 0; i < c.hits.length; i++) {
    const H = c.hits[i], t = B.t; if (t < H.t[0] || t > H.t[1] || (H.p || 0) > B.ph) continue; const key = B.seq + ':' + i; if (mem.has(key)) continue; const mid = { x: h.x, y: h.y + .9, z: h.z }; let hit = false, sx = B.x, sz = B.z;
    if (H.k === 'sword') { const [a, b, pa, pb] = geo.sword; for (let u = 0; u <= 3 && !hit; u++) { const k = u / 3, l = (p, q) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, z: p.z + (q.z - p.z) * k }); hit = segDist(mid, l(pa, a), l(pb, b)) < 1.45; } }
    else if (H.k === 'foot') hit = Math.hypot(mid.x - geo.foot.x, (mid.y - geo.foot.y) * .7, mid.z - geo.foot.z) < H.r;
    else if (H.k === 'circle') { const [x, z] = spot(B, H); sx = x; sz = z; hit = Math.hypot(h.x - x, h.z - z) < H.r && h.y < 1.3; }
    else if (H.k === 'ring') { const [x, z] = spot(B, H); sx = x; sz = z; const d = Math.hypot(h.x - x, h.z - z), r = H.v * (t - H.t[0]); hit = Math.abs(d - r) < .75 && h.y < .5; }
    else if (H.k === 'wave') { const r = 3 + H.v * (t - H.t[0]), d = Math.hypot(h.x - B.x, h.z - B.z); hit = Math.abs(d - r) < 1 && h.y < 1.5 && Math.abs(wrapPi(Math.atan2(h.x - B.x, h.z - B.z) - B.yaw)) < H.w / 2; }
    else if (H.k === 'breath') { const d = Math.hypot(h.x - geo.head.x, h.z - geo.head.z); hit = d < H.r && d > 1 && Math.abs(wrapPi(Math.atan2(h.x - geo.head.x, h.z - geo.head.z) - geo.aim)) < H.half; if (hit) { const k = key + ':' + (t / .22 | 0); if (mem.has(k)) continue; mem.add(k); return [i, H.dmg, 'fire', Math.atan2(h.x - sx, h.z - sz)]; } continue; }
    else if (H.k === 'lines') { const [x, z] = spot(B, { at: 3.2 }); sx = x; sz = z; const d = Math.hypot(h.x - x, h.z - z), a = Math.atan2(h.x - x, h.z - z); H.waves.forEach((w, j) => { if (t >= w && t < w + .3 && d < 30 && d > 1.5 && h.y < 3) for (const l of lineAngles(B.seq, H.n, j)) { const q = wrapPi(a - l); if (Math.abs(q) < 1.2 && Math.abs(Math.sin(q)) * d < 1.15) hit = true; } }); }
    if (hit) { mem.add(key); return [i, H.dmg, H.k, Math.atan2(h.x - sx, h.z - sz)]; } } return null;
}
