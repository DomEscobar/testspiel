// Gefahren im Raum: reine Geometrie aus dem Bosszustand. Treffer, Bild und Bots rechnen mit denselben Formeln.
import { drehAt } from './pose.js';
export const FELD = 6.5, LUECKE = 2.7, WAND0 = 4; const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// Schachbrett: Ist der Punkt in Welle j ein Schlagfeld?
export const paar = (seq, j) => ((seq + j) % 2 + 2) % 2;
export const feld = (x, z, seq, j) => ((Math.floor(x / FELD) + Math.floor(z / FELD) + paar(seq, j)) % 2 + 2) % 2 === 0;
// Uhrzeiger: Der erste folgt der Drehung des Bosses, der zweite laeuft dagegen
export const zeiger = (B, H, c, t) => { const w = drehAt(c.dreh, t) * Math.PI / 180, L = [B.yaw + w]; if (H.zwei && B.ph >= H.zwei) L.push(B.yaw + Math.PI - w); return L; };
// Papierwand: Winkel der Luecke, mal links, mal rechts, nie genau vor der Nase
export const luecke = (B, H) => { const u = ((B.seq * .618 + (H.j || 0) * .43) % 1 + 1) % 1, s = (B.seq + (H.j || 0)) % 2 ? 1 : -1; return B.yaw + s * (.24 + u * .5); };
export const wandR = (H, t) => WAND0 + H.v * (t - H.t[0]);
// Papierflieger: Faecher, einer nach dem anderen
export const flieger = (B, H, t) => { const L = []; for (let i = 0; i < H.n; i++) { const r = 3.5 + H.v * (t - H.t[0] - i * (H.dt || 0)); if (r < 3.5 || r > 36) continue; const a = B.yaw + (i - (H.n - 1) / 2) * H.da; L.push({ i, a, x: B.x + Math.sin(a) * r, z: B.z + Math.cos(a) * r }); } return L; };
// Rollender Stamm: Abstand vor dem Boss, Koordinaten des Punktes im Boss-System
export const rollR = (H, t) => 6 + H.v * (t - H.t[0]);
export const lokal = (B, p) => { const x = p.x - B.x, z = p.z - B.z, s = Math.sin(B.yaw), c = Math.cos(B.yaw); return [x * s + z * c, x * c - z * s]; };
// Trifft Gefahr H den Helden? Liefert [Schluesselzusatz, Schlagrichtung] oder null
export function trifft(B, H, c, t, h, geo) {
  const x = h.x - B.x, z = h.z - B.z, d = Math.hypot(x, z), a = Math.atan2(x, z);
  if (H.k === 'felder') { const j = H.waves.findIndex(w => t >= w && t < w + .16); return j >= 0 && h.y < 3 && feld(h.x, h.z, B.seq, j + (H.j || 0)) ? [j, a] : null; }
  if (H.k === 'zeiger') { if (d < 2 || d > 34 || h.y > .55) return null; const L = zeiger(B, H, c, t); for (let i = 0; i < L.length; i++) { const q = wrap(a - L[i]); if (Math.abs(q) < 1.2 && Math.abs(Math.sin(q)) * d < .95) return [i + '/' + Math.round((L[i] - a) / (2 * Math.PI)), L[i] + Math.PI / 2 * (i ? -1 : 1)]; } return null; }
  if (H.k === 'papier') { const r = wandR(H, t); return Math.abs(d - r) < .9 && Math.abs(wrap(a - B.yaw)) < H.w / 2 && Math.abs(wrap(a - luecke(B, H))) * r > LUECKE - .4 ? ['', a] : null; }
  if (H.k === 'marke') { for (const m of geo.marken || []) if (Math.hypot(h.x - m.x, h.z - m.z) < H.r && h.y < 3) return ['', Math.atan2(h.x - m.x, h.z - m.z)]; return null; }
  if (H.k === 'flieger') { for (const p of flieger(B, H, t)) if (Math.hypot(h.x - p.x, h.z - p.z) < 1.05 && h.y < 2) return [p.i, p.a]; return null; }
  if (H.k === 'walze') { const [f, l] = lokal(B, h); return Math.abs(f - rollR(H, t)) < 1.15 && Math.abs(l) < H.L && h.y < .95 ? ['', B.yaw] : null; }
  return null;
}
export const RAUM = new Set(['felder', 'zeiger', 'papier', 'marke', 'flieger', 'walze']);
