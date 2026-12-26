// Trefferzonen: in welchem Abstand (und unter welchem Winkel) ein Schlag einen stehenden Helden trifft, gemessen ab der Stelle, an der der Boss beim Einschlag steht.
// Die Werte sind ausgemessen, nicht geschaetzt (Test: treffer.test.mjs). z an einem Treffer: [von, bis, Winkel]
import { rootAt } from './pose.js';
const Z = {
  jens: { sweepR: [[8.5, 13]], sweepL: [[7.5, 12.5]], slam: [[9.5, 15]], slamLate: [[9.5, 15]], thrust: [[9, 15, -.15]], kick: [[1.5, 5, -.15]], psych: [[1.5, 5.5, -.15]], spin: [[6, 11.5]], wave: [[6.5, 11]], clutch: [[9, 13.5]], moon: [[11.5, 16, -.15]], counter: [[6, 11.5]] },
  mifuel: { jabs: [[5, 8.5, .15], [5, 9, -.15], [5, 9.5, .15]], haken: [[5.5, 9, 0]], pendel: [[4.5, 8], [4.5, 8], [4.5, 8], [4.5, 8], [5, 10]], upper: [[3.5, 7, .2]], nase: [[5, 11.5, .1]], golf: [[5, 11, .15]], counter: [[2, 8, .1]], timber: [[10, 14]], kreisel: [[5, 8], [5, 8], [7, 12]] },
  amt: { fechten: [[8.5, 14, -.08], [7, 14, -.08]], unterschrift: [[6.5, 13], [8.5, 13], [9.5, 14, -.07]], storno: [[8, 14, -.1]] } };
// Vor dem ersten Gebrauch an die Clips heften
export function hefte(stil, C) { for (const k in Z[stil]) { const H = (C[k]?.hits || []).filter(h => h.k === 'sword' || h.k === 'faust' || h.k === 'foot'); H.forEach((h, i) => { h.z ??= Z[stil][k][i] || undefined; }); } return C; }
const STD = { sword: [6, 10], faust: [4.5, 7.5], foot: [2.5, 5] }, AB = { walze: 7.5, flieger: 6, papier: 6.8, zeiger: 4, wave: 4.5, flug: 5 }, merk = new WeakMap(), SC = 11 / 1.8;
const eine = (c, h) => { if (h.mit || c.air && h.t[0] >= c.air[0] || c.weg && h.t[0] >= c.weg[0] || c.jagd && h.t[0] > c.jagd[0] + .1) return null; if (AB[h.k]) return { lo: AB[h.k], hi: 99, w: 0, ab: 1 }; if (h.k === 'circle') { const a = h.at || 0, s = h.side || 0; return Math.abs(s) > 3 ? null : { lo: Math.max(0, a - h.r + 1.3), hi: a + h.r - 1.3, w: 0 }; } const z = h.z || STD[h.k]; return z ? { lo: z[0], hi: z[1], w: z[2] || 0 } : null; };
// Ein Eintrag je Schlag; was gleichzeitig einschlaegt (Klinge und Krater), zaehlt als eine Zone. ab = nur Mindestabstand (Geworfenes startet vor dem Boss)
export function zonen(c, ph = 1) {
  if (!c?.hits) return []; let m = merk.get(c); if (!m) merk.set(c, m = {}); if (m[ph]) return m[ph]; const L = []; for (const h of c.hits) { if ((h.p || 0) > ph) continue; const z = eine(c, h); if (!z) continue; const t = h.t[0], v = L.at(-1); if (v && t - v.t < .22) { const g = (rootAt(c, t)[0] - rootAt(c, v.t)[0]) * SC; z.lo += g; z.hi += g; if (z.ab || v.ab) { const lo = Math.max(v.lo, z.lo), hi = Math.min(v.hi, z.hi); if (lo < hi) { v.lo = lo; v.hi = hi; } v.ab &&= z.ab; } else if (z.lo < v.hi + 1 && z.hi > v.lo - 1) { v.lo = Math.min(v.lo, z.lo); v.hi = Math.max(v.hi, z.hi); } } else L.push({ t, ...z }); }
  return m[ph] = L; }
