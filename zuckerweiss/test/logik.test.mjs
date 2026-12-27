import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs'; import path from 'node:path';
import * as G from '../src/logik.js'; import { L, NAME, KARTE, OPFER } from '../src/text.js';
const da = path.join(import.meta.dirname, '..'), oeff = p => path.join(da, 'public', p);
test('Argwohn verkuerzt die Zeit, laesst sie aber immer machbar', () => {
  let v = G.fristen(0); for (let a = 1; a <= 6; a++) { const f = G.fristen(a); assert.ok(f.dom <= v.dom && f.tuer <= v.tuer); v = f; } assert.ok(v.dom >= 75 && v.zimmer >= 14); assert.deepEqual(G.fristen(99), G.fristen(6)); assert.deepEqual(G.fristen(-3), G.fristen(0));
});
test('Labor: kein Schluss ohne Vergleich, nur eine Antwort ist richtig', () => {
  const t = {}; assert.equal(G.reif(t), false); for (const v of ['wasser', 'flamme', 'kohle']) t['fund.' + v] = true; assert.equal(G.reif(t), false); assert.match(G.fehlt(t), /Fett/);
  t['fett.lupe'] = t['zucker.lupe'] = t['mehl.lupe'] = true; assert.equal(G.reif(t), false, 'Hinsehen allein ist kein Vergleich'); t['fett.wasser'] = t['zucker.kohle'] = t['mehl.flamme'] = true; assert.equal(G.reif(t), true); assert.equal(G.fehlt(t), '');
  assert.equal(G.SCHLUSS.filter(s => s.ok).length, 1); for (const v of Object.keys(G.VERSUCHE)) assert.equal(new Set(Object.keys(G.PROBEN).map(p => G.ERGEBNIS[p][v])).size, 4, 'jede Probe reagiert anders: ' + v);
});
test('Kapitelwahl: ein Kapitel beginnt wieder wie beim ersten Mal', () => {
  const s = G.neuerStand(); s.argwohn = 1; G.merkeAnfang(s, 2); s.argwohn = 3; s.spuren.push('bibel'); s.ertappt = true; G.merkeAnfang(s, 3); s.tabelle['fund.kohle'] = true; const g = G.pruefeStand(JSON.parse(JSON.stringify(s)));
  G.zumAnfang(g, 3); assert.deepEqual(g.tabelle, {}); assert.deepEqual(g.spuren, ['bibel']); assert.equal(g.argwohn, 3); G.zumAnfang(g, 2); assert.deepEqual(g.spuren, []); assert.equal(g.argwohn, 1); assert.equal(g.ertappt, false); g.spuren.push('x'); G.zumAnfang(g, 2); assert.deepEqual(g.spuren, [], 'Kopie, kein Verweis'); G.zumAnfang(g, 5); assert.equal(g.argwohn, 0);
});
test('Beweislage: Spuren aus Kapitel 3 zaehlen, loesbar auch ohne', () => {
  const ohne = G.auswahl([]), alle = G.auswahl(['kruke', 'bibel', 'vertrag', 'brief']); assert.ok(alle.length > ohne.length); for (const l of [ohne, alle]) { for (const a of ['beweis', 'hinweis', 'geruecht']) assert.ok(l.some(x => x.art === a)); assert.deepEqual(G.urteil(l, Object.fromEntries(l.map(a => [a.id, a.art]))), []); assert.equal(G.urteil(l, {}).length, l.length); }
});
test('Spielstand: Unsinn wird abgefangen', () => {
  for (const x of [null, 3, 'x', { v: 2 }, []]) assert.deepEqual(G.pruefeStand(x), G.neuerStand()); const s = G.pruefeStand({ v: 1, k: 99, argwohn: 'x', karten: ['a', 'a', 3], tabelle: { 'fund.kohle': 1, 'a.b': 1 } }); assert.equal(s.k, 5); assert.equal(s.argwohn, 0); assert.deepEqual(s.karten, ['a']); assert.equal(G.pruefeStand({ v: 1, geschafft: true }).geschafft, true, 'Nachwort bleibt nach dem Neuladen erreichbar'); assert.deepEqual(s.tabelle, { 'fund.kohle': true });
});
test('Texte: jede benutzte Zeile gibt es, jede Zeile hat eine Stimme', () => {
  const regie = readdirSync(path.join(da, 'src')).filter(f => f.startsWith('kapitel') || f === 'regie.js').map(f => readFileSync(path.join(da, 'src', f), 'utf8')).join('\n');
  for (const m of regie.matchAll(/'([rgdlk]\d{3}[abc]?)'/g)) assert.ok(L[m[1]] || L[m[1] + 'a'], 'fehlt: ' + m[1]); for (const m of regie.matchAll(/karte\('(\w+)'/g)) assert.ok(KARTE[m[1]], 'Karte fehlt: ' + m[1]);
  for (const k of Object.keys(L)) { assert.ok(NAME[L[k][0]] && k[0] === L[k][0], k); assert.ok(existsSync(oeff(`snd/v_${k}.mp3`)), 'Stimme fehlt: ' + k); assert.match(regie, new RegExp(`['"\`]${k}['"\`]|${k.slice(0, 4)}'\\s*\\+`), 'ungenutzt: ' + k); }
});
test('Geschichte: fuenfzehn Opfer in zeitlicher Folge, die letzte Tat ist Kleine', () => {
  const M = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'], z = OPFER.map(o => { const [t, m, j] = o[1].split(' '); return Date.UTC(+j, M.indexOf(m), parseInt(t)); }); assert.equal(OPFER.length, 15); assert.deepEqual(z, [...z].sort((a, b) => a - b)); assert.match(OPFER[14][0], /Kleine/);
  assert.equal(new Date(Date.UTC(1828, 2, 4)).getUTCDay(), 2); assert.equal(new Date(Date.UTC(1828, 2, 6)).getUTCDay(), 4);
});
test('Groesse: hoechstens 45 MB', () => { const s = d => readdirSync(d, { withFileTypes: true }).reduce((a, e) => a + (e.isDirectory() ? s(path.join(d, e.name)) : statSync(path.join(d, e.name)).size), 0); const mb = s(oeff('.')) / 1048576; assert.ok(mb < 45, mb.toFixed(1) + ' MB'); });
