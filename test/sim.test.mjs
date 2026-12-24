import test from 'node:test'; import assert from 'node:assert/strict';
import { World, WALL, OPEN } from '../src/world.js'; import { AI, S } from '../src/ai.js';
test('Level sind loesbar und deterministisch', () => {
  for (let s = 1; s <= 60; s++) for (const lv of [0, 1, 2, 4]) {
    const w = new World(s, lv, 1 + s % 4), v = new World(s, lv, 1 + s % 4); assert.deepEqual(w.itemsArr, v.itemsArr); assert.deepEqual([...w.E], [...v.E]);
    const D = w.dist(w.spawnCell); assert.ok(D.every(d => d < 1e8), 'alles erreichbar'); assert.equal(w.itemsArr.filter(i => i.t === 'fuse').length, w.need);
    for (const i of w.itemsArr) { const p = { x: i.x, z: i.z }; w.collide(p, .2); assert.ok(Math.hypot(p.x - i.x, p.z - i.z) < .05, 'Item steckt fest ' + s); assert.ok(D[w.cellAt(i.x, i.z)] < 1e8); }
    assert.ok(D[w.lift.cell] > 16, 'Aufzug zu nah');
  }
});
test('Kollision: man kommt nie durch Waende', () => {
  const w = new World(7, 0), p = { ...w.spawn }; let a = 1; for (let i = 0; i < 60000; i++) { if (i % 40 === 0) a = w.R() * 7; const o = { ...p }; p.x += Math.sin(a) * .08; p.z += Math.cos(a) * .08; w.collide(p, .32); assert.ok(p.x > .3 && p.z > .3 && p.x < w.size - .3 && p.z < w.size - .3); assert.ok(w.ray(o.x, o.z, p.x, p.z) >= 1, 'durch Wand'); }
});
test('Aufzug: Tuer zu blockiert, offen begehbar', () => {
  for (let s = 1; s < 30; s++) { const w = new World(s, 0), l = w.lift, go = () => { const p = { x: l.px - l.dx * 1.5, z: l.pz - l.dz * 1.5 }; for (let i = 0; i < 80; i++) { p.x += l.dx * .04; p.z += l.dz * .04; w.collide(p, .32); } return w.inLift(p.x, p.z); }; assert.equal(go(), false); w.doorOpen = 1; assert.equal(go(), true); }
});
test('Leiser Furz bleibt unbemerkt, lauter loest Jagd aus', () => {
  const w = new World(3, 0), ai = new AI(w), m = ai.m[0]; ai.t = 20; const p = w.cellAt(m.x, m.z), D = w.dist(p), c = w.farCells.find(i => D[i] >= 16 && D[i] < 20);
  assert.equal(ai.noise(w.cx(c), w.cz(c), 5, 'a'), 0); assert.ok(ai.noise(w.cx(c), w.cz(c), 24, 'a') >= 1); assert.ok(ai.noise(w.cx(c), w.cz(c), 60, 'a') === 2); assert.equal(m.st, S.SCREAM);
});
test('Schnueffler lugt um Ecken und erreicht das Geraeusch', () => {
  let peeks = 0, reached = 0, n = 0; for (let s = 1; s <= 25; s++) { const w = new World(s, 0), ai = new AI(w), m = ai.m[0]; ai.m = [m]; const D = w.dist(w.cellAt(m.x, m.z)), c = w.farCells.find(i => D[i] >= 16 && D[i] < 22); ai.noise(w.cx(c), w.cz(c), D[c] * 1.35, 'a'); if (m.st !== S.INVEST) continue; n++; let last = m.st, ok = false; for (let i = 0; i < 60 * 40; i++) { ai.update(1 / 60, []); if (m.st !== last) { if (m.st === S.PEEK) peeks++; last = m.st; } if (Math.hypot(m.x - w.cx(c), m.z - w.cz(c)) < 3.5) ok = true; } if (ok) reached++; }
  console.log({ n, peeks, reached }); assert.ok(n > 8); assert.ok(peeks >= n * .8); assert.ok(reached >= n * .6);
});
test('Schnueffler erwischt sprintende, verliert stille Spieler', () => {
  const w = new World(5, 0), ev = [], ai = new AI(w, 1, (...a) => ev.push(a)), m = ai.m[0]; ai.m = [m]; const D = w.dist(w.cellAt(m.x, m.z)), c = w.farCells.find(i => D[i] === 12), p = { id: 'a', x: w.cx(c), z: w.cz(c), mv: 2, al: true }; ai.t = 20; ai.noise(p.x, p.z, 60, 'a'); for (let i = 0; i < 600; i++) ai.update(1 / 60, [p]); assert.ok(ev.some(e => e[0] === 'dmg'));
});
test('Boxen betaeubt den Schnueffler, Moderling stirbt', () => {
  const w = new World(5, 0), ai = new AI(w), m = ai.m[0]; for (let i = 0; i < 4; i++) ai.hit(m.id, 30, 0, 1, 'a'); assert.equal(m.st, S.STUN); const z = ai.m.find(q => q.type); for (let i = 0; i < 6; i++) ai.hit(z.id, 12, 0, 1, 'a'); assert.equal(z.st, S.DEAD);
});
test('Lightmap-Bake', () => { const w = new World(5, 2, 4), t = performance.now(), b = w.bake(16); const ms = performance.now() - t; console.log('bake', w.N, ms | 0, 'ms'); assert.ok(b.data.some(v => v > 100)); assert.ok(ms < 3000); });
