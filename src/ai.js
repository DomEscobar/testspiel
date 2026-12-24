// Host-Simulation: "Der Schnueffler" (blind, hoert & riecht) und Moderlinge. Reine Logik, keine Grafik.
import { CELL, WALL, rng } from './world.js';
export const S = { WANDER: 0, INVEST: 1, PEEK: 2, SEARCH: 3, HUNT: 4, ATTACK: 5, STUN: 6, SCREAM: 7, FLEE: 8, DEAD: 9 };
export const PEEK_T = 4.4; // Hand greift -> Kopf schiebt sich vor -> schnueffeln -> weiter
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

export class AI {
  constructor(world, players = 1, emit = () => { }) {
    this.w = world; this.emit = emit; this.R = rng(world.seed ^ 0x5bd1); this.t = 0; this.m = []; this.nid = 1; this.clouds = [];
    const lv = world.lv, far = world.farCells.filter(c => world.spawnDist[c] > 24);
    for (let i = 0; i < 1 + (lv >= 3 || (lv === 2 && players > 1) ? 1 : 0); i++) this.add(0, this.R.pick(far));
    const mid = world.farCells.filter(c => world.spawnDist[c] > 14);
    for (let i = 0; i < 2 + lv + players; i++) this.add(1, this.R.pick(mid));
    this.hspeed = 4.45 + Math.min(.45, lv * .1);
  }
  add(type, cell) { const m = { id: this.nid++, type, x: this.w.cx(cell), z: this.w.cz(cell), yaw: this.R() * 6, st: 0, t: 0, hp: type ? 55 + this.w.lv * 12 : 1e9, poise: 0, path: null, goal: null, seen: new Set(), cd: 0, know: null, pk: null, tgt: null, vx: 0, vz: 0 }; this.m.push(m); return m; }
  set(m, st) { if (m.st !== st) { m.st = st; m.t = 0; } }
  goto(m, x, z) { const b = this.w.cellAt(x, z); if (!m.goal || Math.hypot(m.goal.x - x, m.goal.z - z) > .6 || !m.path) { m.goal = { x, z }; m.path = this.w.path(this.w.cellAt(m.x, m.z), b); } }
  // Laeuft den Pfad ab, kuerzt per Sichtlinie ab. true = angekommen
  walk(m, sp, dt, turn = 7) {
    const w = this.w, P = m.path; if (!P || !m.goal) return true; const cur = w.cellAt(m.x, m.z); let k = P.indexOf(cur);
    if (k < 0) { m.path = w.path(cur, w.cellAt(m.goal.x, m.goal.z)); k = 0; }
    let tx = m.goal.x, tz = m.goal.z, r = m.type ? .38 : .45;
    if (!w.wide(m.x, m.z, tx, tz, r)) { let f = Math.min(k + 1, m.path.length - 1); for (let i = Math.min(m.path.length - 1, k + 5); i > k; i--) if (w.wide(m.x, m.z, w.cx(m.path[i]), w.cz(m.path[i]), r)) { f = i; break; } tx = w.cx(m.path[f]); tz = w.cz(m.path[f]); }
    const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz); if (d < .25 && Math.hypot(m.goal.x - m.x, m.goal.z - m.z) < .3) return true;
    const a = Math.atan2(dx, dz), da = wrap(a - m.yaw); m.yaw += da * Math.min(1, turn * dt); const v = sp * Math.max(.15, Math.cos(Math.min(1.5, Math.abs(da))));
    const ox = m.x, oz = m.z; m.x += (d > .01 ? dx / d : 0) * v * dt; m.z += (d > .01 ? dz / d : 0) * v * dt; w.collide(m, r);
    for (const o of this.m) if (o !== m && o.st !== S.DEAD) { const ax = m.x - o.x, az = m.z - o.z, l = Math.hypot(ax, az); if (l < .75 && l > .01) { m.x += ax / l * (.75 - l) * .5; m.z += az / l * (.75 - l) * .5; } }
    if (Math.hypot(m.x - ox, m.z - oz) < v * dt * .15) { m.stuck = (m.stuck || 0) + dt; if (m.stuck > 1.2) { m.stuck = 0; const c = w.path(w.cellAt(m.x, m.z), w.cellAt(m.goal.x, m.goal.z)); m.path = c; m.x += (w.cx(c[0]) - m.x) * .3; m.z += (w.cz(c[0]) - m.z) * .3; if (this.R() < .4) return true; } } else m.stuck = 0;
    return false;
  }
  // Geraeusch in der Welt. loud = Reichweite in Metern. Rueckgabe: staerkste Reaktion 0 nichts,1 lauscht,2 jagt
  noise(x, z, loud, src, sure = false) {
    let res = 0;
    for (const m of this.m) {
      if (m.st === S.DEAD || m.st === S.STUN) continue; const d = this.w.soundDist(x, z, m.x, m.z), R = loud * (m.type ? .55 : 1); if (d > R) continue; const s = 1 - d / R;
      if (m.type) { if (m.st < S.HUNT && !m.tgt) { this.goto(m, x, z); this.set(m, S.INVEST); } continue; }
      if (m.st === S.HUNT || m.st === S.SCREAM || m.st === S.ATTACK) { if (!m.know || src === m.tgt || s > .5) { m.know = { x, z }; m.tgt = src; m.lost = 0; } res = Math.max(res, 2); continue; }
      if (src !== 'lift' && (s > .52 || d < 6 || sure)) { m.know = { x, z }; m.tgt = src; m.lost = 0; m.yawTo = Math.atan2(x - m.x, z - m.z); this.set(m, S.SCREAM); res = 2; }
      else { const j = (1 - s) * 4; const p = { x: x + (this.R() - .5) * j, z: z + (this.R() - .5) * j }; this.w.collide(p, .5); m.goal = null; this.goto(m, p.x, p.z); m.seen.clear(); if (m.st !== S.PEEK) this.set(m, S.INVEST); m.src = { x, z }; res = Math.max(res, 1); }
    }
    return res;
  }
  cloud(x, z, k) { this.clouds.push({ x, z, k, t: 0 }); }
  hit(id, dmg, kx, kz, by) {
    const m = this.m.find(q => q.id === id); if (!m || m.st === S.DEAD) return;
    const p = { x: m.x + kx * (m.type ? .35 : .08), z: m.z + kz * (m.type ? .35 : .08) }; this.w.collide(p, .4); m.x = p.x; m.z = p.z;
    if (m.type) { m.hp -= dmg; if (m.hp <= 0) { this.set(m, S.DEAD); this.emit('kill', by, m); } else { if (dmg >= 25 || this.R() < .55) this.set(m, S.STUN); m.dur = dmg >= 25 ? 1.3 : .45; m.tgt = by; } return; }
    m.poise += dmg; if (m.poise >= 100 && m.st !== S.STUN) { m.poise = 0; this.set(m, S.STUN); m.dur = 4.6; this.emit('stun', by, m); }
    else if (m.st !== S.STUN && m.st !== S.ATTACK && m.st !== S.FLEE) { m.tgt = by; m.know = { x: m.x - kx * 1.5, z: m.z - kz * 1.5 }; if (m.st !== S.HUNT) this.set(m, S.HUNT); }
  }
  blast(x, z, r, by) { for (const m of this.m) { if (m.st === S.DEAD) continue; const dx = m.x - x, dz = m.z - z, d = Math.hypot(dx, dz); if (d < r && this.w.los(x, z, m.x, m.z)) { const l = d || 1; this.hit(m.id, m.type ? 30 : 55, dx / l * 3, dz / l * 3, by); } } }
  rand(m, min = 10) { const w = this.w, f = w.farCells; for (let k = 0; k < 20; k++) { const c = this.R.pick(f); if (Math.hypot(w.cx(c) - m.x, w.cz(c) - m.z) > min) return c; } return f[0]; }
  // Lohnt sich hier ein Blick um die Ecke? Prueft den naechsten Knick im Pfad
  tryPeek(m, need) {
    const w = this.w, P = m.path; if (!P) return false; const k = P.indexOf(w.cellAt(m.x, m.z)); if (k < 0) return false;
    for (let i = k; i < Math.min(k + 2, P.length - 2); i++) {
      const c = w.corner(P[i], P[i + 1], P[i + 2]); if (!c) continue; const key = c.x + ',' + c.z; if (m.seen.has(key)) continue;
      if (need && !need(c)) { continue; }
      const px = c.x - c.dx * .58 - c.sx * .62, pz = c.z - c.dz * .58 - c.sz * .62;
      if (!w.wide(m.x, m.z, px, pz, .3)) continue; m.pk = { ...c, px, pz, key }; return true;
    }
    return false;
  }
  update(dt, players) { // players: [{id,x,z,mv(0..2),cr,li,al}]
    this.t += dt; const w = this.w; for (const c of this.clouds) c.t += dt; this.clouds = this.clouds.filter(c => c.t < 14);
    const alive = players.filter(p => p.al);
    for (const m of this.m) {
      m.t += dt; m.cd = Math.max(0, m.cd - dt); if (m.st === S.DEAD) continue; const ox = m.x, oz = m.z;
      let near = null, nd = 1e9; for (const p of alive) { const d = Math.hypot(p.x - m.x, p.z - m.z); if (d < nd) { nd = d; near = p; } }
      m.type ? this.mould(m, dt, alive, near, nd) : this.sniffer(m, dt, alive, near, nd);
      m.sp = Math.hypot(m.x - ox, m.z - oz) / dt;
    }
  }
  sniffer(m, dt, alive, near, nd) {
    const w = this.w; m.poise = Math.max(0, m.poise - dt * 3.5);
    // Schritte hoeren & Koerperkontakt spueren
    if (m.st !== S.STUN && m.st !== S.FLEE && this.t > 6) for (const p of alive) {
      const d = Math.hypot(p.x - m.x, p.z - m.z), los = d < 12 && w.los(m.x, m.z, p.x, p.z), r = (p.mv === 2 ? 11 : p.mv === 1 && !p.cr ? 3.5 : p.mv ? 1.5 : 1.2) * w.theme.stepLoud;
      if (d < r && (los || d < r * .45)) { if (m.st === S.HUNT || m.st === S.ATTACK || m.st === S.SCREAM) { if (m.tgt === p.id || d < 4) { m.tgt = p.id; m.know = { x: p.x, z: p.z }; m.lost = 0; } } else if (d < r * .6) { m.tgt = p.id; m.know = { x: p.x, z: p.z }; m.lost = 0; m.yawTo = Math.atan2(p.x - m.x, p.z - m.z); this.set(m, S.SCREAM); } else if (m.st !== S.PEEK && m.st !== S.INVEST) { m.goal = null; this.goto(m, p.x, p.z); m.seen.clear(); this.set(m, S.INVEST); } }
    }
    const strike = () => { if (near && nd < 1.75 && m.cd <= 0 && w.los(m.x, m.z, near.x, near.z)) { m.tgt = near.id; m.done = false; this.set(m, S.ATTACK); return true; } };
    switch (m.st) {
      case S.WANDER: {
        const c = this.clouds.find(c => c.k > .3 && !c['s' + m.id] && w.soundDist(c.x, c.z, m.x, m.z) < 9 + c.k * 8); if (c) { c['s' + m.id] = 1; m.goal = null; this.goto(m, c.x, c.z); m.seen.clear(); this.set(m, S.INVEST); break; }
        if (!m.goal || this.walk(m, 1.45, dt, 3)) { m.seen.clear(); let c = this.rand(m); if (near && this.R() < .45) { const q = w.farCells.filter(i => { const d = Math.hypot(w.cx(i) - near.x, w.cz(i) - near.z); return d > 5 && d < 15; }); if (q.length) c = this.R.pick(q); } m.goal = null; this.goto(m, w.cx(c), w.cz(c)); if (this.R() < .5) this.set(m, S.SEARCH); }
        // Spieler in Sichtweite der Ecke -> gruselig hervorlugen statt einfach abbiegen
        if (this.tryPeek(m, c => alive.some(p => { const d = Math.hypot(p.x - c.x, p.z - c.z); return d > 2.5 && d < 20 && w.los(c.x + c.dx * .3 + c.sx * .1, c.z + c.dz * .3 + c.sz * .1, p.x, p.z); }))) this.set(m, S.PEEK); break;
      }
      case S.INVEST:
        if (this.tryPeek(m)) { this.set(m, S.PEEK); break; }
        if (strike()) break;
        if (this.walk(m, 2.35, dt, 5)) { m.loc = 0; this.set(m, S.SEARCH); } break;
      case S.PEEK: {
        const p = m.pk; if (!p) { this.set(m, S.SEARCH); break; } const d = Math.hypot(p.px - m.x, p.pz - m.z);
        if (!p.on) { if (d > .06 && m.t < 6) { const v = Math.min(1.7 * dt, d); m.x += (p.px - m.x) / d * v; m.z += (p.pz - m.z) / d * v; const a = Math.atan2(d > .5 ? p.px - m.x : p.dx, d > .5 ? p.pz - m.z : p.dz); m.yaw += wrap(a - m.yaw) * Math.min(1, dt * 6); break; } p.on = 1; m.t = 0; }
        m.yaw += wrap(Math.atan2(p.dx, p.dz) - m.yaw) * Math.min(1, dt * 7);
        // In der Lauschphase verraet jede Bewegung
        if (m.t > 1.9 && m.t < PEEK_T - .2) for (const q of alive) { const qd = Math.hypot(q.x - p.x, q.z - p.z); if (q.mv && qd < (q.cr ? 3 : 10) && w.los(p.x + p.dx * .3 + p.sx * .1, p.z + p.dz * .3 + p.sz * .1, q.x, q.z)) { m.tgt = q.id; m.know = { x: q.x, z: q.z }; m.lost = 0; m.seen.add(p.key); m.yawTo = Math.atan2(q.x - m.x, q.z - m.z); this.set(m, S.SCREAM); return; } }
        if (m.t > PEEK_T) { m.seen.add(p.key); m.pk = null; const had = m.goal; if (this.R() < .18) { m.goal = null; this.set(m, S.WANDER); } else if (had) this.set(m, S.INVEST); else this.set(m, S.WANDER); } break;
      }
      case S.SEARCH: if (strike()) break; if (m.t > 2.6) { m.loc = (m.loc || 0) + 1; if (m.loc > 3) { m.loc = 0; m.goal = null; this.set(m, S.WANDER); } else { const c = w.cellAt(m.x, m.z), N = w.N, o = [c + 1, c - 1, c + N, c - N].filter(i => w.farCells.includes(i) && w.path(c, i).length < 4); if (o.length) { const t = this.R.pick(o); m.goal = null; this.goto(m, w.cx(t) + (this.R() - .5) * 2, w.cz(t) + (this.R() - .5) * 2); } this.set(m, S.INVEST); } } break;
      case S.SCREAM: m.yaw += wrap((m.yawTo ?? m.yaw) - m.yaw) * Math.min(1, dt * 8); if (m.t > 1.25) { m.goal = null; this.set(m, S.HUNT); } break;
      case S.HUNT: {
        m.lost = (m.lost || 0) + dt; if (strike()) break; if (!m.know) { this.set(m, S.SEARCH); break; } this.goto(m, m.know.x, m.know.z); const there = this.walk(m, this.hspeed, dt, 9);
        if ((there && m.lost > .7) || m.lost > 9) { m.know = null; m.goal = null; m.loc = 0; this.set(m, S.SEARCH); this.emit('lost', m.tgt, m); } break;
      }
      case S.ATTACK: { const p = alive.find(p => p.id === m.tgt); if (p) m.yaw += wrap(Math.atan2(p.x - m.x, p.z - m.z) - m.yaw) * Math.min(1, dt * 10);
        if (m.t < .42 && p && nd > 1) { const d = Math.hypot(p.x - m.x, p.z - m.z) || 1; m.x += (p.x - m.x) / d * 2.2 * dt; m.z += (p.z - m.z) / d * 2.2 * dt; w.collide(m, .45); }
        if (m.t > .42 && !m.done) { m.done = true; if (p && Math.hypot(p.x - m.x, p.z - m.z) < 1.95) this.emit('dmg', p.id, m, 40); } if (m.t > 1.5) { m.cd = .9; if (p) m.know = { x: p.x, z: p.z }; m.lost = 0; this.set(m, S.HUNT); } break; }
      case S.STUN: if (m.t > m.dur) { const c = this.rand(m, 16); m.goal = null; this.goto(m, w.cx(c), w.cz(c)); this.set(m, S.FLEE); } break;
      case S.FLEE: if (this.walk(m, 4.2, dt, 8) || m.t > 8) { m.goal = null; m.know = null; this.set(m, S.WANDER); } break;
    }
  }
  mould(m, dt, alive, near, nd) {
    const w = this.w, see = p => { const dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz), R = p.li ? 12 : 8.5; return d < 2.4 || (d < R && Math.abs(wrap(Math.atan2(dx, dz) - m.yaw)) < 1.25 && w.los(m.x, m.z, p.x, p.z)); };
    if (m.st === S.STUN) { if (m.t > (m.dur || .6)) this.set(m, S.HUNT); return; }
    if (m.st === S.ATTACK) { const p = alive.find(p => p.id === m.tgt); if (p) m.yaw += wrap(Math.atan2(p.x - m.x, p.z - m.z) - m.yaw) * Math.min(1, dt * 5); if (m.t > .55 && !m.done) { m.done = true; if (p && Math.hypot(p.x - m.x, p.z - m.z) < 1.55) this.emit('dmg', p.id, m, 14); } if (m.t > 1.35) { m.cd = .4; this.set(m, S.HUNT); } return; }
    let t = alive.find(p => p.id === m.tgt); if (!t || !see(t)) { m.lost = (m.lost || 0) + dt; const n = alive.filter(see).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0]; if (n) { t = n; m.tgt = n.id; m.lost = 0; } else if (m.lost > 4) { t = null; m.tgt = null; } } else m.lost = 0;
    if (t) { if (m.st !== S.HUNT) { m.goal = null; this.set(m, S.HUNT); } const d = Math.hypot(t.x - m.x, t.z - m.z); if (d < 1.25 && m.cd <= 0) { m.done = false; this.set(m, S.ATTACK); return; } if (!m.lost) this.goto(m, t.x, t.z); this.walk(m, 2.15 + w.lv * .12, dt, 5); return; }
    if (m.st === S.HUNT) { m.goal = null; this.set(m, S.WANDER); }
    if (!m.goal || this.walk(m, m.st === S.INVEST ? 1.5 : .8, dt, 3)) { m.wait = (m.wait || 0) + dt; if (m.wait > 2.5) { m.wait = 0; const c = w.cellAt(m.x, m.z), o = w.farCells.filter(i => Math.hypot(w.cx(i) - m.x, w.cz(i) - m.z) < 12); m.goal = null; const q = o.length ? this.R.pick(o) : c; this.goto(m, w.cx(q), w.cz(q)); this.set(m, S.WANDER); } }
  }
  // kompakter Netz-Snapshot
  snap() { const r = v => Math.round(v * 100) / 100; return this.m.filter(m => !(m.st === S.DEAD && m.t > 3)).map(m => { const a = [m.id, m.type, r(m.x), r(m.z), r(m.yaw), m.st, r(m.t), r(m.sp || 0)]; if (m.st === S.PEEK && m.pk) { const p = m.pk; a.push([p.x, p.z, p.dx, p.dz, p.sx, p.sz, p.on ? 1 : 0]); } return a; }); }
  restore(s) { // Host-Uebernahme
    this.m = s.map(a => ({ id: a[0], type: a[1], x: a[2], z: a[3], yaw: a[4], st: a[5] === S.PEEK || a[5] === S.INVEST ? S.WANDER : a[5], t: a[6], hp: a[1] ? 50 : 1e9, poise: 0, path: null, goal: null, seen: new Set(), cd: 0, know: null, pk: null, tgt: null })); this.nid = Math.max(0, ...this.m.map(m => m.id)) + 1;
  }
}
