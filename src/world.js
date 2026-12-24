// Level: Generierung (deterministisch per Seed), Kollision, Sicht, Wegsuche, Lightmap-Bake. Kein three.js -> in Node testbar.
export const CELL = 4, WT = 0.15, DOOR = 0.8, WALLH = 2.85;
export const OPEN = 0, WALL = 1, DOORWAY = 2, LIFT = 3;
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];

export function rng(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.int = n => Math.floor(f() * n); f.pick = a => a[f.int(a.length)]; f.range = (a, b) => a + f() * (b - a);
  f.shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = f.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return f;
}

export const THEMES = [
  { key: 'lobby', name: 'Die Lobby', sub: 'Ebene 0', lit: .5, fl: .2, steps: 'carpet', loud: 1, stepLoud: .75, hint: 'Der Teppich schluckt Schritte. Fürze nicht.' },
  { key: 'keller', name: 'Der Keller', sub: 'Ebene 1', lit: .22, fl: .22, steps: 'concrete', loud: 1.15, stepLoud: 1.15, hint: 'Beton trägt jeden Schritt.' },
  { key: 'bad', name: 'Die Bäder', sub: 'Ebene 2', lit: .34, fl: .2, steps: 'water', loud: 1.3, stepLoud: 1.12, hint: 'Fliesen hallen. Alles ist hier lauter.' },
];

export class World {
  constructor(seed, lv = 0, players = 1) {
    this.seed = seed; this.lv = lv; this.theme = THEMES[lv % 3];
    const R = this.R = rng(seed * 31 + lv * 977 + 5), N = this.N = 11 + Math.min(4, lv) + (players > 2 ? 1 : 0);
    this.size = N * CELL;
    // E[i]: Kante oestlich von Zelle i, S[i]: Kante suedlich
    this.E = new Uint8Array(N * N).fill(WALL); this.S = new Uint8Array(N * N).fill(WALL);
    this.gen(R); this.placeExit(R); this.lamps(R); this.boxes(); this.props(R); this.items(R, players);
  }
  id(x, z) { return z * this.N + x; }
  inb(x, z) { return x >= 0 && z >= 0 && x < this.N && z < this.N; }
  cellAt(x, z) { const N = this.N, a = Math.floor(x / CELL), b = Math.floor(z / CELL); return Math.max(0, Math.min(N - 1, b)) * N + Math.max(0, Math.min(N - 1, a)); }
  cx(i) { return (i % this.N + .5) * CELL; }
  cz(i) { return (Math.floor(i / this.N) + .5) * CELL; }
  edge(x, z, d) { // Kantentyp von Zelle (x,z) in Richtung d
    if (d === 0) return this.E[this.id(x, z)];
    if (d === 1) return this.S[this.id(x, z)];
    if (d === 2) return x > 0 ? this.E[this.id(x - 1, z)] : (this.lift && this.lift.d === 2 && this.lift.x === x && this.lift.z === z ? LIFT : WALL);
    return z > 0 ? this.S[this.id(x, z - 1)] : (this.lift && this.lift.d === 3 && this.lift.x === x && this.lift.z === z ? LIFT : WALL);
  }
  setEdge(x, z, d, v) {
    if (d === 2) { x--; d = 0; } else if (d === 3) { z--; d = 1; }
    if (x < 0 || z < 0) return; (d ? this.S : this.E)[this.id(x, z)] = v;
  }
  gen(R) {
    const N = this.N, seen = new Uint8Array(N * N), st = [[N >> 1, N >> 1]]; seen[this.id(N >> 1, N >> 1)] = 1;
    while (st.length) {
      const [x, z] = st[st.length - 1], o = R.shuffle([0, 1, 2, 3]).find(d => { const a = x + DIRS[d][0], b = z + DIRS[d][1]; return this.inb(a, b) && !seen[this.id(a, b)]; });
      if (o === undefined) { st.pop(); continue; }
      this.setEdge(x, z, o, R() < .2 ? DOORWAY : OPEN); const a = x + DIRS[o][0], b = z + DIRS[o][1]; seen[this.id(a, b)] = 1; st.push([a, b]);
    }
    const inner = (x, z, d) => this.inb(x + DIRS[d][0], z + DIRS[d][1]);
    // Schleifen: ein Drittel der restlichen Waende oeffnen
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) for (const d of [0, 1]) if (inner(x, z, d) && this.edge(x, z, d) === WALL && R() < .34) this.setEdge(x, z, d, R() < .35 ? DOORWAY : OPEN);
    // Saele mit Saeulen
    this.pillars = [];
    for (let k = 0; k < 5; k++) {
      const w = 2 + R.int(2), h = 2 + R.int(3), x0 = R.int(N - w), z0 = R.int(N - h);
      for (let z = z0; z < z0 + h; z++) for (let x = x0; x < x0 + w; x++) { if (x < x0 + w - 1) this.setEdge(x, z, 0, OPEN); if (z < z0 + h - 1) this.setEdge(x, z, 1, OPEN); }
      for (let z = z0 + 1; z < z0 + h; z++) for (let x = x0 + 1; x < x0 + w; x++) if (R() < .7) this.pillars.push([x * CELL, z * CELL]);
    }
    this.pillars = this.pillars.filter(([px, pz], i, a) => {
      const x = px / CELL, z = pz / CELL, free = this.edge(x - 1, z - 1, 0) === OPEN && this.edge(x - 1, z, 0) === OPEN && this.edge(x - 1, z - 1, 1) === OPEN && this.edge(x, z - 1, 1) === OPEN;
      return free && a.findIndex(q => q[0] === px && q[1] === pz) === i;
    });
  }
  placeExit(R) {
    const N = this.N;
    this.spawnCell = this.id(1 + R.int(2), 1 + R.int(2));
    const D = this.dist(this.spawnCell); let best = null;
    for (let i = 0; i < N; i++) for (const [x, z, d] of [[N - 1, i, 0], [i, N - 1, 1], [0, i, 2], [i, 0, 3]]) { const s = D[this.id(x, z)] + R() * 10; if (!best || s > best.s) best = { x, z, d, s }; }
    const { x, z, d } = best; this.lift = { x, z, d }; if (d < 2) this.setEdge(x, z, d, LIFT);
    const [dx, dz] = DIRS[d], cx = (x + .5) * CELL, cz = (z + .5) * CELL;
    // Tueroeffnung auf der Aussenwand; Kabine liegt dahinter
    Object.assign(this.lift, { cell: this.id(x, z), dx, dz, px: cx + dx * CELL / 2, pz: cz + dz * CELL / 2 });
    // rechts neben der Tuer (aus Sicht des Spielers)
    const rx = -dz, rz = dx; this.panel = { x: this.lift.px + rx * 1.5 - dx * (WT + .07), z: this.lift.pz + rz * 1.5 - dz * (WT + .07) };
    this.spawn = { x: this.cx(this.spawnCell), z: this.cz(this.spawnCell) };
  }
  inLift(x, z, m = 0) { const l = this.lift, u = (x - l.px) * l.dx + (z - l.pz) * l.dz, v = (x - l.px) * -l.dz + (z - l.pz) * l.dx; return u > .1 - m && u < 2.05 + m && Math.abs(v) < .95 + m; }
  lamps(R) {
    const { lit, fl } = this.theme; this.lampsArr = [];
    const blk = Array.from({ length: 4 }, () => [R() * this.N, R() * this.N, 1.5 + R() * 1.4]); // tote Zonen: ganze Stromkreise ausgefallen
    for (let i = 0; i < this.N * this.N; i++) { let r = R(); if (blk.some(b => Math.hypot(i % this.N + .5 - b[0], Math.floor(i / this.N) + .5 - b[1]) < b[2])) r = r < .1 ? .9 * (lit + fl) : 1; let g = r < lit ? 0 : r < lit + fl ? (R() < .55 ? 1 : 2) : -1; if (i === this.spawnCell || i === this.lift.cell) g = 0; this.lampsArr.push(g); }
  }
  boxes() { // Kollisionsboxen je Zelle [x0,z0,x1,z1]
    const N = this.N; this.walls = []; this.headers = []; this.grid = Array.from({ length: N * N }, () => []);
    const add = (x0, z0, x1, z1) => this.walls.push([x0, z0, x1, z1]);
    // horizontale/vertikale Wandlaeufe zusammenfassen
    const run = (get, vert) => {
      for (let l = 0; l <= N; l++) {
        let s = -1;
        const flush = e => { if (s >= 0) { const a = s - WT, b = e + WT, c = l * CELL; vert ? add(c - WT, a, c + WT, b) : add(a, c - WT, b, c + WT); s = -1; } };
        for (let k = 0; k < N; k++) {
          const t = get(l, k), a = k * CELL, m = a + CELL / 2;
          if (t === WALL) { if (s < 0) s = a; } else if (t === OPEN) flush(a);
          else { const h = t === LIFT ? .94 : DOOR; if (s < 0) s = a; flush(m - h - WT); s = m + h + WT; const c = l * CELL; this.headers.push(vert ? [c - WT, m - h, c + WT, m + h, t] : [m - h, c - WT, m + h, c + WT, t]); }
        }
        flush(N * CELL);
      }
    };
    run((l, k) => l === 0 ? this.edge(0, k, 2) : this.edge(l - 1, k, 0), true);
    run((l, k) => l === 0 ? this.edge(k, 0, 3) : this.edge(k, l - 1, 1), false);
    for (const [x, z] of this.pillars) this.walls.push([x - .28, z - .28, x + .28, z + .28]);
    // Kabinenwaende
    const l = this.lift, P = (u, v) => [l.px + l.dx * u - l.dz * v, l.pz + l.dz * u + l.dx * v], B = (u0, v0, u1, v1) => { const a = P(u0, v0), b = P(u1, v1); this.solid.push([Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]); };
    this.solid = []; B(0, -1.1, 2.1, -.9); B(0, .9, 2.1, 1.1); B(1.95, -1.1, 2.2, 1.1);
    const door = P(-.12, -.95), dorr = P(.12, .95); this.doorBox = [Math.min(door[0], dorr[0]), Math.min(door[1], dorr[1]), Math.max(door[0], dorr[0]), Math.max(door[1], dorr[1])]; this.doorOpen = 0;
    for (const b of this.walls) this.addBox(b);
  }
  addBox(b) { const N = this.N; for (let z = Math.max(0, Math.floor((b[1] - .8) / CELL)); z <= Math.min(N - 1, Math.floor((b[3] + .8) / CELL)); z++) for (let x = Math.max(0, Math.floor((b[0] - .8) / CELL)); x <= Math.min(N - 1, Math.floor((b[2] + .8) / CELL)); x++) this.grid[z * N + x].push(b); }
  collide(p, r) { // schiebt Kreis p{x,z} aus allen Boxen
    let hit = false;
    const one = b => {
      const qx = Math.max(b[0], Math.min(p.x, b[2])), qz = Math.max(b[1], Math.min(p.z, b[3])), dx = p.x - qx, dz = p.z - qz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) return; hit = true;
      if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
      else { const a = [p.x - b[0], b[2] - p.x, p.z - b[1], b[3] - p.z], m = a.indexOf(Math.min(...a)); if (m === 0) p.x = b[0] - r; else if (m === 1) p.x = b[2] + r; else if (m === 2) p.z = b[1] - r; else p.z = b[3] + r; }
    };
    for (let k = 0; k < 2; k++) { for (const b of this.grid[this.cellAt(p.x, p.z)]) one(b); for (const b of this.solid) one(b); if (this.doorOpen < .8) one(this.doorBox); }
    return hit;
  }
  // Sichtlinie auf Wandebene; liefert freie Distanz (0..1)
  ray(x0, z0, x1, z1) {
    const dx = x1 - x0, dz = z1 - z0, N = this.N; let best = 1;
    const step = (a, da, b, db, vert) => {
      if (!(Math.abs(da) > 1e-9) || !Number.isFinite(a)) return; const s = Math.sign(da); let k = s > 0 ? Math.floor(a / CELL) + 1 : Math.ceil(a / CELL) - 1;
      for (; ; k += s) {
        const t = (k * CELL - a) / da; if (t >= best || t > 1) return; if (t < 0) continue; if (k < 0 || k > N) return;
        const o = b + db * t, c = Math.floor(o / CELL); if (c < 0 || c >= N) continue;
        const e = vert ? (k === 0 ? this.edge(0, c, 2) : this.edge(k - 1, c, 0)) : (k === 0 ? this.edge(c, 0, 3) : this.edge(c, k - 1, 1));
        const off = Math.abs(o - (c + .5) * CELL);
        if (e === WALL || (e === DOORWAY && off > DOOR) || (e === LIFT && (off > .94 || this.doorOpen < .5))) { best = t; return; }
      }
    };
    step(x0, dx, z0, dz, true); step(z0, dz, x0, dx, false); return best;
  }
  los(x0, z0, x1, z1) { return this.ray(x0, z0, x1, z1) >= 1; }
  wide(x0, z0, x1, z1, r = .5) { const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz) || 1, a = -dz / l * r, b = dx / l * r; return this.los(x0 + a, z0 + b, x1 + a, z1 + b) && this.los(x0 - a, z0 - b, x1 - a, z1 - b); }
  // Schallweg in Metern von Zelle c zu allen Zellen
  dist(c) {
    const N = this.N, D = new Float32Array(N * N).fill(1e9), q = [c]; D[c] = 0;
    for (let h = 0; h < q.length; h++) { const i = q[h], x = i % N, z = (i / N) | 0; for (let d = 0; d < 4; d++) { const e = this.edge(x, z, d), a = x + DIRS[d][0], b = z + DIRS[d][1]; if (e === WALL || e === LIFT || !this.inb(a, b)) continue; const j = b * N + a; if (D[j] > 1e8) { D[j] = D[i] + CELL; q.push(j); } } }
    return D;
  }
  soundDist(x0, z0, x1, z1) {
    const air = Math.hypot(x1 - x0, z1 - z0); if (this.los(x0, z0, x1, z1)) return air;
    const a = this.cellAt(x0, z0); if (this._dc !== a) { this._dc = a; this._dd = this.dist(a); }
    return Math.max(air, Math.min(this._dd[this.cellAt(x1, z1)] * .85, air * 1.5 + 5)); // Waende daempfen, aber nicht total
  }
  path(a, b) { // Zellpfad
    if (a === b) return [a]; const N = this.N, prev = new Int32Array(N * N).fill(-1), q = [a]; prev[a] = a;
    for (let h = 0; h < q.length; h++) { const i = q[h], x = i % N, z = (i / N) | 0; if (i === b) break; for (let d = 0; d < 4; d++) { const e = this.edge(x, z, d), u = x + DIRS[d][0], v = z + DIRS[d][1]; if (e === WALL || e === LIFT || !this.inb(u, v)) continue; const j = v * N + u; if (prev[j] < 0) { prev[j] = i; q.push(j); } } }
    if (prev[b] < 0) return [a]; const o = [b]; while (o[0] !== a) o.unshift(prev[o[0]]); return o;
  }
  // Innenecke, wenn der Weg A->B->C abbiegt und die Wand dort endet. d=Laufrichtung, s=Seite, zu der abgebogen wird
  corner(A, B, C) {
    const N = this.N, dx = B % N - A % N, dz = ((B / N) | 0) - ((A / N) | 0), sx = C % N - B % N, sz = ((C / N) | 0) - ((B / N) | 0);
    if (dx * sx + dz * sz !== 0 || (dx === sx && dz === sz)) return null;
    const di = DIRS.findIndex(q => q[0] === sx && q[1] === sz), dd = DIRS.findIndex(q => q[0] === dx && q[1] === dz), ax = A % N, az = (A / N) | 0;
    if (this.edge(ax, az, di) !== WALL || this.edge(ax, az, dd) !== OPEN) return null;
    const k = this.edge(B % N, (B / N) | 0, di) === DOORWAY ? DOOR : 2; // Tuer: gegriffen wird der Rahmen
    return { x: this.cx(B) - dx * k + sx * 2, z: this.cz(B) - dz * k + sz * 2, dx, dz, sx, sz };
  }
  wallSlots(R) { // freie Wandstellen fuer Moebel, Plakate, Blut: {x,z,nx,nz,cell}
    const o = [], N = this.N; for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) for (let d = 0; d < 4; d++) if (this.edge(x, z, d) === WALL) { const [a, b] = DIRS[d], t = R.range(-1.05, 1.05); o.push({ x: (x + .5) * CELL + a * (CELL / 2 - WT) - b * t, z: (z + .5) * CELL + b * (CELL / 2 - WT) + a * t, nx: -a, nz: -b, cell: this.id(x, z) }); }
    return R.shuffle(o);
  }
  props(R) {
    const L = this.lv % 3, sl = this.wallSlots(R), used = new Set([this.spawnCell, this.lift.cell]); this.propsArr = []; this.decals = [];
    const put = (t, n, half, dep) => { for (let i = 0; i < n;) { const s = sl.pop(); if (!s) return; if (used.has(s.cell)) continue; used.add(s.cell); i++; const p = { t, x: s.x + s.nx * (dep + .02), z: s.z + s.nz * (dep + .02), a: Math.atan2(s.nx, s.nz) + (t === 'carton' ? R.range(-.5, .5) : 0) }; this.propsArr.push(p); const w = Math.abs(s.nx) > .5; if (t !== 'corpse') this.addBox([p.x - (w ? dep : half), p.z - (w ? half : dep), p.x + (w ? dep : half), p.z + (w ? half : dep)]); } };
    put('vending', L === 2 ? 1 : 3, .52, .41); put('corpse', 3 + this.lv, .4, .32);
    if (L === 0) { put('cabinet', 9, .34, .46); put('carton', 7, .32, .24); }
    if (L === 1) { put('barrel', 12, .32, .32); put('carton', 5, .32, .24); put('cabinet', 3, .34, .46); }
    if (L === 2) put('barrel', 3, .32, .32);
    this.propCells = new Set([...used]);
    let n = 0; for (const s of sl) { if (n > this.N * 3.2) break; if (used.has(s.cell) && R() < .7) continue; const r = R(), k = r < .34 ? 4 + R.int(4) : R() < .13 ? 3 : R.int(3); this.decals.push({ k, x: s.x + s.nx * .006, z: s.z + s.nz * .006, nx: s.nx, nz: s.nz, y: k >= 4 ? 1.55 + R.range(-.1, .1) : k === 3 ? 1.6 : R.range(.7, 1.6), s: k >= 4 ? .62 : k === 0 ? .55 : R.range(.9, 1.5), r: k >= 4 ? R.range(-.05, .05) : k === 3 ? 0 : k === 0 ? R.range(-.3, .3) : R.range(-.4, .4) }); n++; }
    // Rohre an der Decke im Keller, Blutlachen am Boden
    this.pipes = []; if (L === 1) for (let i = 0; i < this.N * this.N; i++) { const v = (i % this.N) % 3 === 1; if (v && this.S[i] !== WALL) this.pipes.push([this.cx(i) + 1.3, this.cz(i)]); }
    this.pools = this.propsArr.filter(p => p.t === 'corpse').map(p => ({ x: p.x + Math.sin(p.a) * .4, z: p.z + Math.cos(p.a) * .4, r: R() * 6 }));
  }
  items(R, players) {
    this.need = Math.min(5, 3 + (players > 2 ? 1 : 0) + (this.lv > 2 ? 1 : 0)); this.itemsArr = [];
    const D = this.dist(this.spawnCell), far = [...Array(this.N * this.N).keys()].filter(i => D[i] < 1e8 && i !== this.lift.cell && i !== this.spawnCell);
    const taken = []; const spot = (min, sep) => { for (let k = 0; k < 400; k++) { const c = R.pick(far); if (D[c] < min || taken.some(t => Math.hypot(this.cx(t) - this.cx(c), this.cz(t) - this.cz(c)) < sep)) continue; taken.push(c); return c; } return R.pick(far); };
    const put = (t, n, min, sep) => { for (let i = 0; i < n; i++) { const c = spot(min, sep), p = { x: this.cx(c) + R.range(-1.1, 1.1), z: this.cz(c) + R.range(-1.1, 1.1) }; this.collide(p, .35); this.itemsArr.push({ id: this.itemsArr.length, t, x: p.x, z: p.z }); } };
    put('fuse', this.need, 12, 11); put('can', 3 + players, 6, 6); put('pills', 2 + players, 8, 6); put('cushion', 2 + Math.ceil(players / 2), 6, 6); put('syringe', 1 + Math.ceil(players / 2), 10, 6);
    this.farCells = far; this.spawnDist = D;
  }
  // 2D-Lightmap: R/G/B = Lampengruppen (sqrt-kodiert), A = Wandnaehe-AO. Weiche Schatten durch Flaechenlicht-Samples + Diffusion als Bounce.
  bake(T = 16) {
    const N = this.N, W = N * T, u = CELL / T, L = [0, 1, 2].map(() => new Float32Array(W * W)), out = new Uint8Array(W * W * 4), RAD = 9.5;
    const off = [[-.45, -.18], [.45, .18], [.4, -.2], [-.4, .2]];
    for (let i = 0; i < N * N; i++) {
      const g = this.lampsArr[i]; if (g < 0) continue; const lx = this.cx(i), lz = this.cz(i), A = L[g];
      const a0 = Math.max(0, Math.floor((lx - RAD) / u)), a1 = Math.min(W - 1, Math.floor((lx + RAD) / u)), b0 = Math.max(0, Math.floor((lz - RAD) / u)), b1 = Math.min(W - 1, Math.floor((lz + RAD) / u));
      for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1; a++) {
        const x = (a + .5) * u, z = (b + .5) * u, d2 = (x - lx) ** 2 + (z - lz) ** 2; if (d2 > RAD * RAD) continue;
        let v; if (d2 < 2.9) v = 1; else { v = 0; for (const o of off) if (this.los(x, z, lx + o[0], lz + o[1])) v += .25; if (!v) continue; }
        const h2 = 5.2, f = h2 / (h2 + d2), w = 1 - d2 / (RAD * RAD); A[b * W + a] += v * f * Math.sqrt(f) * 1.05 * w;
      }
    }
    // Bounce: maskierte Diffusion (Licht kriecht um Ecken, nicht durch Waende)
    const pass = new Uint8Array(W * W * 2); // Durchlass ost/sued
    for (let b = 0; b < W; b++) for (let a = 0; a < W; a++) {
      const i = b * W + a, x = Math.floor(a / T), z = Math.floor(b / T), ox = Math.abs((b + .5) * u - (z + .5) * CELL), oz = Math.abs((a + .5) * u - (x + .5) * CELL);
      const ok = (e, o) => e === OPEN || (e === DOORWAY && o < DOOR);
      pass[i * 2] = a === W - 1 ? 0 : (a + 1) % T ? 1 : ok(this.E[z * N + x], ox) ? 1 : 0; pass[i * 2 + 1] = b === W - 1 ? 0 : (b + 1) % T ? 1 : ok(this.S[z * N + x], oz) ? 1 : 0;
    }
    for (let g = 0; g < 3; g++) {
      let A = Float32Array.from(L[g]), B = new Float32Array(W * W);
      for (let k = 0; k < 26; k++) { for (let b = 0; b < W; b++) for (let a = 0; a < W; a++) { const i = b * W + a; let s = A[i], n = 1; if (pass[i * 2]) { s += A[i + 1]; n++; } if (a && pass[(i - 1) * 2]) { s += A[i - 1]; n++; } if (pass[i * 2 + 1]) { s += A[i + W]; n++; } if (b && pass[(i - W) * 2 + 1]) { s += A[i - W]; n++; } B[i] = s / n; } [A, B] = [B, A]; }
      for (let i = 0; i < W * W; i++) out[i * 4 + g] = Math.min(255, Math.sqrt((L[g][i] * .8 + A[i] * .42) / 2.2) * 255);
    }
    for (let b = 0; b < W; b++) for (let a = 0; a < W; a++) { const x = (a + .5) * u, z = (b + .5) * u; let d = 1; for (const q of this.grid[this.cellAt(x, z)]) { const dx = Math.max(q[0] - x, 0, x - q[2]), dz = Math.max(q[1] - z, 0, z - q[3]), h = Math.hypot(dx, dz); d = Math.min(d, h); } out[(b * W + a) * 4 + 3] = 255 * Math.min(1, .42 + .58 * Math.sqrt(d / .7)); }
    return { data: out, W };
  }
}
