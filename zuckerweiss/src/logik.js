// Spielregeln ohne Bild und Ton, damit sie sich pruefen lassen
export const KAPITEL = [
  { titel: 'Das Schwein', datum: 'Dienstag, 4. März 1828', ort: 'Bremen, Pelzerstraße 37. Abend.', zeit: 'nacht' },
  { titel: 'Die Schwarte', datum: 'Mittwoch, 5. März 1828', ort: 'Bremen, Pelzerstraße 37. Morgen.', zeit: 'tag' },
  { titel: 'Das Haus', datum: 'Mittwoch, 5. März 1828', ort: 'Bremen, Pelzerstraße 37. Nachmittag.', zeit: 'tag' },
  { titel: 'Die Probe', datum: 'Mittwoch, 5. März 1828', ort: 'Bremen, Apotheke Kindt. Abend.', zeit: 'nacht' },
  { titel: 'Der Geburtstag', datum: 'Donnerstag, 6. März 1828', ort: 'Bremen, Pelzerstraße 37. Abend.', zeit: 'nacht' },
  { titel: 'Fünfzehn', datum: '', ort: '', zeit: 'nacht' },
];
export const neuerStand = () => ({ v: 1, k: 0, offen: 0, argwohn: 0, karten: [], spuren: [], tabelle: {}, erinnert: null, ertappt: false, fehler: 0, ab: {}, fertig: false, geschafft: false });
// Stand zu Beginn jedes Kapitels: Wer ein Kapitel noch einmal spielt, beginnt es so wie beim ersten Mal
const JE = ['argwohn', 'spuren', 'tabelle', 'erinnert', 'ertappt', 'fehler'], kopie = o => JSON.parse(JSON.stringify(Object.fromEntries(JE.map(k => [k, o[k]]))));
export const merkeAnfang = (s, k) => { (s.ab ??= {})[k] = kopie(s); };
export const zumAnfang = (s, k) => Object.assign(s, kopie(s.ab?.[k] || neuerStand()));
export function pruefeStand(s, tief = true) {
  const n = neuerStand(); if (!s || typeof s !== 'object' || s.v !== 1) return n;
  const zahl = (x, a, b, d) => Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d, liste = x => Array.isArray(x) ? [...new Set(x.filter(y => typeof y === 'string'))].slice(0, 40) : [];
  return { ...n, k: zahl(Math.floor(s.k), 0, 5, 0), offen: zahl(Math.floor(s.offen), 0, 5, 0), argwohn: zahl(s.argwohn, 0, 6, 0), karten: liste(s.karten), spuren: liste(s.spuren), tabelle: s.tabelle && typeof s.tabelle === 'object' && !Array.isArray(s.tabelle) ? Object.fromEntries(Object.entries(s.tabelle).filter(([k]) => { const [p, v] = k.split('.'); return ERGEBNIS[p]?.[v]; }).map(([k]) => [k, true])) : {}, erinnert: typeof s.erinnert === 'number' ? s.erinnert : null, ertappt: !!s.ertappt, fehler: zahl(s.fehler, 0, 99, 0), fertig: !!s.fertig, geschafft: !!s.geschafft, ab: tief && s.ab && typeof s.ab === 'object' ? Object.fromEntries(Object.entries(s.ab).filter(([k, v]) => /^[0-5]$/.test(k) && v && typeof v === 'object').map(([k, v]) => [k, kopie(pruefeStand({ ...v, v: 1 }, false))])) : {} };
}

// Kapitel 3: Je misstrauischer Gesche ist, desto frueher kommt sie zurueck. Nie unter das Machbare.
export const fristen = argwohn => { const a = Math.min(6, Math.max(0, argwohn)); return { dom: Math.max(75, 150 - a * 15), tuer: Math.max(28, 45 - a * 4), zimmer: Math.max(14, 20 - a) }; };

// Kapitel 4: Vergleichsversuche
export const PROBEN = { fett: 'Fett', zucker: 'Zucker', mehl: 'Mehl', fund: 'Ihr Fund' };
export const VERSUCHE = { lupe: 'Lupe', wasser: 'Wasser', flamme: 'Flamme', kohle: 'Glühende Kohle' };
export const ERGEBNIS = {
  fett: { lupe: 'weich, glänzend, keine Körner', wasser: 'schwimmt oben', flamme: 'schmilzt sofort zu Öl', kohle: 'zischt, riecht nach Braten' },
  zucker: { lupe: 'klare, eckige Kristalle', wasser: 'löst sich ganz auf', flamme: 'schmilzt, wird braun', kohle: 'riecht nach Karamell' },
  mehl: { lupe: 'feiner, matter Staub', wasser: 'trübt das Wasser', flamme: 'verkohlt schwarz', kohle: 'riecht nach verbranntem Brot' },
  fund: { lupe: 'schwere, matte Körner', wasser: 'sinkt, löst sich kaum', flamme: 'schmilzt nicht, wird weißer Rauch', kohle: 'weißer Rauch, riecht nach Knoblauch' },
};
export const probiert = (t, p, v) => !!t[p + '.' + v];
export const reif = t => ['wasser', 'flamme', 'kohle'].every(v => probiert(t, 'fund', v)) && ['fett', 'zucker', 'mehl'].every(p => Object.keys(VERSUCHE).some(v => v !== 'lupe' && probiert(t, p, v)));
export const fehlt = t => { for (const v of ['wasser', 'flamme', 'kohle']) if (!probiert(t, 'fund', v)) return `Ihr Fund: ${VERSUCHE[v]}`; for (const p of ['fett', 'zucker', 'mehl']) if (!['wasser', 'flamme', 'kohle'].some(v => probiert(t, p, v))) return `${PROBEN[p]}: ein Versuch zum Vergleich`; return ''; };
export const SCHLUSS = [
  { t: 'Es ist Fett.', ok: false, w: 'Fett schwimmt und schmilzt. Ihr Fund sinkt und schmilzt nicht.' },
  { t: 'Es ist Zucker.', ok: false, w: 'Zucker löst sich im Wasser und wird über der Flamme braun. Ihr Fund tut beides nicht.' },
  { t: 'Es ist Mehl.', ok: false, w: 'Mehl verkohlt schwarz. Ihr Fund wird zu weißem Rauch.' },
  { t: 'Es ist keiner der drei Stoffe.', ok: true, w: '' },
];

// Kapitel 5: Beweis, Hinweis, Geruecht
export const ARTEN = { beweis: 'Beweis', hinweis: 'Hinweis', geruecht: 'Gerücht' };
export const AUSSAGEN = [
  { id: 'probe', art: 'beweis', t: 'Zwei Fachleute haben die Körner vom Speck geprüft. Es ist Arsenik.', w: 'Ein Versuch, den jeder wiederholen kann, ist ein Beweis: In diesem Essen war Gift.' },
  { id: 'schwarte', art: 'hinweis', t: 'Der Speck war eingeschlossen. Am Morgen lag er anders herum.', w: 'Das zeigt, dass jemand am Schrank war. Es zeigt nicht, wer.' },
  { id: 'kruke', art: 'hinweis', spur: 'kruke', t: 'In ihrer Kommode steht Mäusebutter mit Arsenik, halb leer.', w: 'Mäusebutter gab es frei zu kaufen. Der Besitz allein beweist nichts, passt aber zu allem anderen.' },
  { id: 'bibel', art: 'hinweis', spur: 'bibel', t: 'In ihrer Bibel stehen viele Tote, alle „nach kurzem, schwerem Leiden“.', w: 'Eine auffällige Häufung. 1828 starben aber auch ohne Gift viele Menschen früh.' },
  { id: 'vertrag', art: 'hinweis', spur: 'vertrag', t: 'Sie hat an den Rand des Kaufvertrags geschrieben, das Haus komme zu ihr zurück.', w: 'Ein mögliches Motiv. Ein Motiv ist noch keine Tat.' },
  { id: 'brief', art: 'hinweis', spur: 'brief', t: 'Kleine in Hannover starb eine Woche nach ihrem Besuch. Sie schuldete ihm Geld.', w: 'Zeitpunkt und Motiv passen. Untersucht wurde sein Tod noch nicht.' },
  { id: 'blick', art: 'geruecht', t: 'Der Nachbar sagt, sie habe einen bösen Blick.', w: 'Eine Meinung. Niemand kann sie prüfen.' },
  { id: 'schminke', art: 'geruecht', t: 'Eine ehrliche Frau schminkt sich nicht.', w: 'Ein Vorurteil. Über eine Tat sagt es nichts.' },
];
export const auswahl = spuren => AUSSAGEN.filter(a => !a.spur || spuren.includes(a.spur));
export const urteil = (liste, z) => liste.filter(a => z[a.id] !== a.art).map(a => a.id);
