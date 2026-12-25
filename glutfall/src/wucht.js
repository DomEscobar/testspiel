// Trefferregie: wie hart sich ein Hieb anfuehlt. Reine Zahlen, Schaden und Ausdauer stehen woanders
// halt: Einfrieren beim Treffer, stoss: Ruck des Bosses, vor: so lange vor dem Treffer setzt der Luftzug ein
export const WAFFE = {
  gs: { ton: 't_schwert', n: 3, zug: 'z_schwert', vor: .11, halt: .075, k: .55, stoss: 1, scharf: 1 },
  dual: { ton: 't_klinge', n: 4, zug: 'z_klinge', vor: .055, halt: .04, k: .36, stoss: .6, scharf: 1 },
  hammer: { ton: 't_hammer', n: 3, zug: 'z_hammer', vor: .16, halt: .1, k: .72, stoss: 1.45, scharf: 0 },
  spear: { ton: 't_speer', n: 3, zug: 'z_speer', vor: .07, halt: .065, k: .5, stoss: .9, scharf: 1 } };
// Stufen: 0 leicht, 1 Abschluss der Kombo, 2 schwer, 3 Finisher am Boden
export const stufe = o => o.crit ? 3 : o.heavy ? 2 : o.ende ? 1 : 0;
const MAL = [[1, 1, 1], [1.5, 1.5, 1.7], [2, 1.9, 2.5], [3, 3.2, 4]];
export function wucht(w, o = {}) {
  const W = WAFFE[w] || WAFFE.gs, s = stufe(o), [h, k, st] = MAL[s], viel = o.multi && s < 3 ? .55 : 1;
  return { W, s, halt: Math.min(.26, W.halt * h) * viel, k: Math.min(2.2, W.k * k) * (o.multi ? .8 : 1), stoss: Math.min(4.2, W.stoss * st) * viel, zoom: [0, .16, .34, .75][s], beben: Math.min(.85, (.2 + .13 * s) * (.75 + W.k * .45)) * viel, motor: [Math.min(1, .3 + W.k * .3 + s * .2), 70 + s * 60] };
}
// Ruck in Koerperrichtung des Bosses: vorwaerts/seitwaerts -> Nicken, Drehen, Kopf
export function ruck(dir, yaw, stoss) {
  const s = Math.sin(yaw), c = Math.cos(yaw), v = dir.x * s + dir.z * c, r = dir.x * c - dir.z * s, k = 3.8 * stoss;
  return [v * k * .8 - dir.y * k * .55, r * k * 1.25, -v * k * .9 - dir.y * k * .5];
}
