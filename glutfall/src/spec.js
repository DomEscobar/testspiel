// Baukasten: Ein eigener Boss ist nur eine gepruefte Datendatei. Spiel und Server nutzen dieselben Regeln.
import { ATK } from './atk.js'; import { MATK } from './mifuel.js';
export const FARBEN = { glut: ['Glut', '#ff8a3c', null], blut: ['Blut', '#ff4436', [1, .1, .07]], gold: ['Gold', '#ffc93c', [1, .72, .14]], gift: ['Gift', '#9be02e', [.42, 1, .08]], eis: ['Eis', '#58c8ff', [.16, .62, 1]], violett: ['Violett', '#b46bff', [.6, .2, 1]] };
export const STILE = { klinge: ['Klinge', 'Weite Hiebe, Sprünge, Moonwalk'], faust: ['Faust', 'Boxt, torkelt, zieht in Phase 2 die Waffe'] };
export const WAFFEN = { schwert: 'Glutschwert', stift: 'Kugelschreiber', pfanne: 'Bratpfanne', schild: 'Verkehrsschild', gabel: 'Grillgabel', klobuerste: 'Klobürste', baum: 'Baumstamm' };
export const LEVEL = { burg: 'Ruine', buero: 'Großraumbüro', kueche: 'Küche', keller: 'Zockerkeller', baustelle: 'Baustelle', wald: 'Pilzwald' };
export const STIMMEN = { tief: 'Tief und rau', wild: 'Wild und laut', ruhig: 'Ruhig und eisig', hell: 'Hell und schneidend', alt: 'Alt und brüchig' };
// Sprueche: [Anzeigename, Hoechstlaenge, Ersatz, 1 = Pointe geht vor]
export const SLOTS = {
  intro1: ['Auftritt', 60, 'Wer stört?'], intro2: ['Vorstellung', 60, ''], intro3: ['Drohung', 70, 'Das hier wird kurz. Für euch.'], p2: ['Phase 2', 60, 'Jetzt reicht es!'], p3: ['Phase 3', 60, 'Jetzt werde ich persönlich!'], die: ['Letzte Worte', 60, 'Endlich … Feierabend.'], win: ['Sieg', 70, 'War das schon alles?'], fake: ['Falscher Tod', 60, 'Das habt ihr geglaubt?'],
  taunt: ['Spott', 50, 'Süß.'], taunt2: ['Spott 2', 50, 'Aufstehen!'], finte: ['Finte', 34, 'Reingelegt!', 1], ups: ['Patzer', 40, 'Moment …'], pause: ['Vorgetäuschte Pause', 40, 'Kurze Pause.'], rein: ['Falle schnappt zu', 34, 'Erwischt!', 1], trink: ['Wenn jemand trinkt', 50, 'Prost.'], extra: ['Lieblingsspruch', 40, 'Und jetzt alle!', 1] };
export const MOVES = {
  klinge: { sweepR: 'Rundhieb', sweepL: 'Rückhand', slam: 'Hammerschlag', slamLate: 'Verspäteter Schlag', thrust: 'Stich', stomp: 'Stampfer', kick: 'Tritt', fist: 'Faustschlag', spin: 'Wirbel', leap: 'Sprung', wave: 'Druckwelle', breath: 'Heißer Atem', rain: 'Regen von oben', rupture: 'Bodenspalten', psych: 'Angetäuschter Schlag', clutch: 'Gespielter Patzer', moon: 'Moonwalk-Hieb', afk: 'Tut so, als wäre er weg', drop: 'Countdown' },
  faust: { jabs: 'Schlagserie', haken: 'Haken', upper: 'Aufwärtshaken', stomp: 'Stampfer', torkel: 'Torkelt in dich rein', nase: 'Klaut deine Nase', flug: 'Fliegender Handschuh', leap: 'Arschbombe', stuetz: 'Tut so, als bräuchte er Hilfe', baumR: 'Rundhieb', baumL: 'Rückhand', timber: 'Lässt die Waffe fallen', breath: 'Rülpser', rain: 'Regen von oben', rupture: 'Bodenspalten', doppelt: 'Sieht dich doppelt' } };
export const TEXTE = { lose: [18, 'Aussortiert'], over: [28, 'Boss besiegt'], verloren: [28, 'Das war nichts'], rip: [60, 'Um Blumenspenden wird gebeten.'] };
export const IDRE = /^[a-z0-9][a-z0-9-]{2,46}$/, BASIS = { klinge: 'jens', faust: 'mifuel' }, BASEA = { klinge: ATK, faust: MATK };
const pick = (o, k, d) => typeof k === 'string' && Object.hasOwn(o, k) ? k : d, num = (x, a, b, d) => Number.isFinite(+x) && x !== null && x !== '' ? Math.max(a, Math.min(b, +x)) : d;
// Text saeubern: keine Steuerzeichen, keine spitzen Klammern, ein Leerraum
export const txt = (s, n, d = '') => { s = String(typeof s === 'string' ? s : '').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff<>]/g, ' ').replace(/\s+/g, ' ').trim(); return [...s].slice(0, n).join('').trim() || d; };
// Wie viele Angriffe reichen je Phase bis in Entfernung d?
export const reicht = (A, ph, d) => Object.values(A).filter(m => m.w > 0 && m.p <= ph && !(m.q < ph) && d >= m.r[0] && d <= m.r[1]).length;
export function luecken(A) { const L = []; for (const ph of [1, 2, 3]) { for (let d = 3; d <= 28; d++) if (reicht(A, ph, d) < (d <= 12 ? 3 : 1)) L.push([ph, d]); const n = Object.values(A).filter(m => m.w > 0 && m.p <= ph && !(m.q < ph)).length; if (n < 6) L.push([ph, 0]); } return L; }
// Angriffsliste eines eigenen Bosses: nur Gewichte aendern sich, Zeiten und Schaden bleiben geprueft
export function angriffe(s) {
  const B = BASEA[s.stil], A = {}; for (const k in B) A[k] = { ...B[k], w: B[k].w * [0, .5, 1, 1.9][s.moves[k] ?? 1] };
  for (let n = 0; n < 30; n++) { const L = luecken(A); if (!L.length) break; const [ph, d] = L[0], c = Object.keys(B).filter(k => B[k].w > 0 && !A[k].w && B[k].p <= ph && !(B[k].q < ph) && (!d || d >= B[k].r[0] && d <= B[k].r[1])); if (!c.length) break; A[c[0]].w = B[c[0]].w * .5; }
  for (const k in A) if (A[k].nx) A[k].nx = A[k].nx.filter(n => A[n].w > 0); return A; }
// Rufname: erstes Wort, bei Ueberlaenge der Teil vor dem Bindestrich, erst dann gekuerzt
export const rufname = n => { let w = n.split(/[ ,]/)[0]; if ([...w].length > 14) w = w.split('-')[0]; return [...w].length > 14 ? [...w].slice(0, 13).join('') + '…' : w; };
export function pruefe(r, id) {
  r = r && typeof r === 'object' && !Array.isArray(r) ? r : {}; id = String(id ?? r.id ?? ''); if (!IDRE.test(id)) throw new Error('Ungültige Boss-Kennung'); const stil = pick(STILE, r.stil, 'klinge'), name = txt(r.name, 28, 'Namenlos'), kurz = txt(r.kurz, 14) || rufname(name), M = r.moves && typeof r.moves === 'object' ? r.moves : {}, moves = {}, sprueche = {}, dauer = {}, texte = {};
  for (const k in MOVES[stil]) moves[k] = Math.round(num(M[k], 0, 3, 1)); for (const k in SLOTS) { sprueche[k] = txt(r.sprueche?.[k], SLOTS[k][1], SLOTS[k][2] || `Ich bin ${name}.`); const d = num(r.dauer?.[k], .2, 12, 0); if (d) dauer[k] = Math.round(d * 100) / 100; } for (const k in TEXTE) texte[k] = txt(r.texte?.[k], ...TEXTE[k]);
  return { v: 1, id, name, kurz, titel: txt(r.titel, 34, 'Der Unvermeidliche'), teaser: txt(r.teaser, 36, 'Frisch aus der Schmiede'), stil, waffe: pick(WAFFEN, r.waffe, stil === 'klinge' ? 'schwert' : 'baum'), farbe: pick(FARBEN, r.farbe, 'glut'), level: pick(LEVEL, r.level, 'burg'), umhang: r.umhang !== false && stil === 'klinge', aufdruck: txt(r.aufdruck, 10, 'NEIN'), stimme: pick(STIMMEN, r.stimme, 'tief'), tempo: Math.round(num(r.tempo, .85, 1.15, 1) * 100) / 100, zaeh: Math.round(num(r.zaeh, .8, 1.25, 1) * 100) / 100, moves, sprueche, dauer, texte }; }
// Neuer Name: Wo ein Spruch den alten nennt, zieht er mit
export const taufe = (s, neu) => { const kurz = rufname(txt(neu, 28)), o = {}; if (kurz.length < 2) return o; for (const k in s.sprueche) { const t = s.sprueche[k], n = [s.name, s.kurz].filter(x => x.length > 1).reduce((t, x, i) => t.includes(x) ? t.replaceAll(x, i ? kurz : '\u0001') : t, t).replaceAll('\u0001', neu.trim()); if (n !== t && n.length <= SLOTS[k][1]) o[k] = n; } return o; };
// Drei auffaelligste Kniffe fuer die Vorschau
export const kniffe = s => { const F = { klinge: ['moon', 'afk', 'drop', 'psych', 'clutch', 'spin', 'leap', 'wave', 'kick'], faust: ['nase', 'doppelt', 'flug', 'stuetz', 'torkel', 'leap', 'timber'] }[s.stil]; return F.map((k, i) => [k, (s.moves[k] ?? 1) * 10 - i]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => MOVES[s.stil][k]); };
