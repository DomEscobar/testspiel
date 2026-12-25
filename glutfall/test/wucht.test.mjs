import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { WAFFE, wucht, ruck } from '../src/wucht.js'; import { CLASSES } from '../src/chars.js';
test('Jede Klasse hat eigene Treffer- und Schwungtoene, und alle Dateien liegen bereit', () => {
  assert.equal(new Set(CLASSES.map(c => WAFFE[c.w].ton)).size, 4); const da = f => fs.existsSync(new URL(`../public/snd/${f}.mp3`, import.meta.url));
  for (const c of CLASSES) { const W = WAFFE[c.w]; for (let i = 1; i <= W.n; i++) assert.ok(da(W.ton + i)); for (let i = 1; i <= 3; i++) assert.ok(da(W.zug + i)); } for (const f of ['t_schwer', 't_ende', 't_boden', 'uff1', 'uff2', 'uff3']) assert.ok(da(f), f);
});
test('Wucht waechst mit der Stufe und friert nie zu lange ein', () => {
  for (const w in WAFFE) { const S = [{}, { ende: 1 }, { heavy: 1 }, { heavy: 1, crit: 1 }].map(o => wucht(w, o)); for (let i = 1; i < 4; i++) { assert.ok(S[i].halt > S[i - 1].halt || S[i].halt === .26, w + i); assert.ok(S[i].k > S[i - 1].k && S[i].stoss > S[i - 1].stoss && S[i].zoom > S[i - 1].zoom); } for (const s of S) assert.ok(s.halt <= .26 && s.beben <= .85 && s.motor[0] <= 1); }
  assert.ok(wucht('hammer').halt > wucht('gs').halt && wucht('gs').halt > wucht('dual').halt); assert.ok(wucht('dual', { heavy: 1, multi: 1 }).halt * 6 < .4);
});
test('Der Boss weicht in Schlagrichtung aus, egal wie er steht', () => {
  const [n, d] = ruck({ x: 1, y: 0, z: 0 }, 0, 1), [n2, d2] = ruck({ x: 0, y: 0, z: -1 }, Math.PI / 2, 1); assert.ok(d > 0 && Math.abs(n) < 1e-9); assert.ok(Math.abs(d - d2) < 1e-9 && Math.abs(n2) < 1e-9); assert.ok(ruck({ x: 0, y: -1, z: 0 }, 1, 1)[0] > 0);
});
