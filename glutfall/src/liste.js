// Punkte und Bestenliste im Browser. Eigene Kaempfe stehen immer hier, das Duell aller nur mit Server.
import { API } from './eigen.js'; import { rechne, werte } from './punkte.js';
const lies = (k, d) => { try { return JSON.parse(localStorage.getItem('gf_' + k)) ?? d; } catch { return d; } }, schreib = (k, v) => { try { localStorage.setItem('gf_' + k, JSON.stringify(v)); } catch { } }, z = v => Number.isFinite(v) ? v : 0;
const ruf = async (m, p, j) => { if (!API) return null; let r; try { r = await fetch(API + p, { method: m, headers: j ? { 'content-type': 'application/json' } : {}, body: j ? JSON.stringify(j) : undefined, signal: AbortSignal.timeout(9000) }); } catch { return null; } const o = await r.json().catch(() => null); return o && typeof o === 'object' ? { ...o, c: r.status, ok: r.ok } : null; };
export const Liste = {
  welt: new Map(), // Boss → Stand des Servers
  da: false,
  mein(id) { const d = lies('punkte', {})[id] || {}; return { er: z(d.er), ihr: z(d.ihr), top: Array.isArray(d.top) ? d.top.filter(e => Number.isFinite(e?.p)) : [], n: d.n || '' }; },
  best(id) { return this.mein(id).top.find(e => e.r !== 'D') || null; },
  // Kurzstand fuer alle Karten auf einmal
  async alle() { const r = await ruf('GET', 'punkte'); if (r?.ok && r.punkte) { this.da = true; for (const id in r.punkte) this.welt.set(id, { top: [], ...this.welt.get(id), er: z(r.punkte[id].er), ihr: z(r.punkte[id].ihr) }); } return this.da; },
  nimm(id, r) { if (!r?.ok || !Array.isArray(r.top)) return null; this.da = true; const d = { er: z(r.er), ihr: z(r.ihr), top: r.top.filter(e => Number.isFinite(e?.p)), voll: true }; this.welt.set(id, d); return d; },
  async hol(id) { return this.nimm(id, await ruf('GET', `bosse/${id}/punkte`)); },
  // Duell: alle Kaempfe der Welt, ohne Server nur die eigenen
  duell(id) { const w = this.welt.get(id), m = this.mein(id); return w && (w.er || w.ihr || this.da) ? { ...w, welt: true } : { er: m.er, ihr: m.ihr, top: [], welt: false }; },
  start(id) { this.schein = ruf('POST', `bosse/${id}/kampf`, {}).then(r => r?.ok ? r.schein : null); },
  // Ergebnis: erst hier merken, dann melden. Der Server rechnet selbst noch einmal
  ende(id, roh, gast) { const w = werte(roh), r = rechne(w), A = lies('punkte', {}), m = this.mein(id), vor = m.top.find(e => e.r !== 'D')?.p || 0; m[w.sieg ? 'ihr' : 'er']++; m.top = [...m.top, { p: r.summe, r: r.rang, z: w.zeit, h: w.helden, k: w.klasse, ts: Date.now() }].sort((a, b) => b.p - a.p).slice(0, 10); schreib('punkte', { ...A, [id]: m });
    const s = this.schein; this.schein = null; const welt = (async () => { const c = await s; if (!c) return null; const e = await ruf('POST', `bosse/${id}/punkte`, { ...w, schein: c, gast: gast === true }); return this.nimm(id, e) && { platz: e.platz, beleg: e.beleg || null }; })(); return { ...r, w, neu: w.sieg && r.summe > vor, vor, mein: m, welt }; },
  async trag(id, name, beleg) { let g = lies('geraet', ''); if (!g) schreib('geraet', g = crypto.randomUUID?.() || String(Math.random()).slice(2)); const r = await ruf('POST', `bosse/${id}/name`, { name, beleg, geraet: g }); if (!r) throw new Error('Keine Verbindung. Versuch es gleich noch einmal.'); if (!r.ok) throw new Error(r.fehler || 'Das hat nicht geklappt.'); this.nimm(id, r); const A = lies('punkte', {}); if (A[id]) { A[id].n = name; schreib('punkte', A); } return r; },
};
