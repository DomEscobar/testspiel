// Punkte je Kampf. Spiel und Server rechnen mit genau dieser Datei, der Server glaubt nur den Rohwerten.
const cl = (x, a, b) => Math.max(a, Math.min(b, x)), z = (x, a, b) => Number.isFinite(+x) ? cl(+x, a, b) : a;
export const RANG = { S: 'Lebende Legende', A: 'Riesenschreck', B: 'Ernst zu nehmen', C: 'Knapp überlebt', D: 'Kanonenfutter' }, MUT = [1.5, 1.25, 1.1, 1];
export function werte(r) { const sieg = r?.sieg === true; return { sieg, zeit: Math.round(z(r?.zeit, 0, 3600)), rest: sieg ? 0 : z(r?.rest, .01, 1), treffer: Math.round(z(r?.treffer, 0, 999)), gefallen: Math.round(z(r?.gefallen, 0, 99)), aus: Math.round(z(r?.aus, 0, 999)), helden: Math.round(z(r?.helden, 1, 4)), klasse: Math.round(z(r?.klasse, 0, 3)) }; }
export function rechne(r) { const w = werte(r), R = x => Math.round(x / 10) * 10;
  // Wer verliert, bekommt Punkte fuer den angerichteten Schaden, aber nie so viele wie fuer einen Sieg
  if (!w.sieg) { const teile = [['Angekratzt', R((1 - w.rest) * 3500)], ['Ausgewichen', Math.min(500, w.aus * 50)]], summe = teile[0][1] + teile[1][1]; return { teile, mut: 1, summe, rang: 'D' }; }
  const teile = [['Gefällt', 4500], ['Tempo', R(cl((420 - w.zeit) / 320, 0, 1) * 2500)], ['Unversehrt', Math.max(0, 2000 - w.treffer * 125 - w.gefallen * 500)], ['Ausgewichen', Math.min(1000, w.aus * 50)]], mut = MUT[w.helden - 1], summe = R(teile.reduce((a, t) => a + t[1], 0) * mut);
  return { teile, mut, summe, rang: summe >= 9000 ? 'S' : summe >= 7800 ? 'A' : summe >= 6200 ? 'B' : 'C' }; }
export const zahl = n => Math.round(n).toLocaleString('de-DE');
