// Ablage: ein Ordner je Boss, eine Datei fuer den Stand. Schreiben immer ganz oder gar nicht.
import fs from 'node:fs/promises'; import { existsSync, mkdirSync, readdirSync } from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { IDRE } from '../glutfall/src/spec.js';
export const hash = s => crypto.createHash('sha256').update(String(s)).digest('hex'); export const gleich = (a, b) => { const x = Buffer.from(hash(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
export class Lager {
  constructor(dir) { this.dir = dir; this.C = new Map(); this.Q = new Map(); mkdirSync(dir, { recursive: true }); }
  ort(id, ...r) { if (!IDRE.test(id)) throw new Error('Kennung'); return path.join(this.dir, id, ...r); }
  ids() { return readdirSync(this.dir).filter(i => IDRE.test(i) && existsSync(path.join(this.dir, i, 'stand.json'))); }
  async lies(id) { if (typeof id !== 'string' || !IDRE.test(id)) return null; if (!this.C.has(id)) { try { this.C.set(id, JSON.parse(await fs.readFile(this.ort(id, 'stand.json'), 'utf8'))); } catch { return null; } } return this.C.get(id); }
  async neu(b) { await fs.mkdir(this.ort(b.id, 'v'), { recursive: true }); this.C.set(b.id, b); await this.sichere(b); }
  sichere(b) { const f = this.ort(b.id, 'stand.json'), t = JSON.stringify(b), q = (this.Q.get(b.id) || Promise.resolve()).then(async () => { if (!this.C.has(b.id)) return; await fs.writeFile(f + '.neu', t); await fs.rename(f + '.neu', f); }); this.Q.set(b.id, q.catch(() => { })); return q; }
  schreib(id, n, d) { return fs.writeFile(this.ort(id, n), d); } les(id, n) { return fs.readFile(this.ort(id, n)); }
  async weg(id, n) { await fs.rm(this.ort(id, n), { force: true }); } async loesche(id) { this.C.delete(id); await this.Q.get(id); await fs.rm(this.ort(id), { recursive: true, force: true }); }
  // Marken als eigene Dateien, damit das Pruefprogramm neben dem laufenden Server arbeiten kann
  marke(id, n) { return existsSync(this.ort(id, n)); } }
