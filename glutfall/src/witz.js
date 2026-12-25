// Schwarzer Humor an einem Ort: Sprueche (Untertitel, Sekunden, 1 = Pointe geht vor), Erfolge, Grabreden
export const QUIP = {
  v_p2: ['Tutorial vorbei! … Brenne!', 4.6], v_p3: ['Wenn ich untergehe, nehme ich das WLAN mit!', 6.4], v_die: ['Endlich … Feierabend.', 3.2], v_win: ['Ruhet in Frieden. Oder in Teilen. Mir egal.', 5],
  v_psych: ['Psych!', 1.3, 1], v_afk: ['Bin kurz AFK.', 2.6], v_rein: ['Reingefallen.', 1.6, 1], v_skill: ['Skill Issue.', 1.8], v_boden: ['Der Boden mag dich.', 2.4], v_prost: ['Trink nur. Geht aufs Haus.', 3], v_drop: ['Moment … jetzt kommt der Drop.', 3], v_fake: ['Spaß! Ihr habt das echt geglaubt?', 4.4],
};
export const ACH = {
  tot: ['Bodenprobe entnommen', 'Zum ersten Mal gestorben. Nicht zum letzten.'], finte: ['Klassiker', 'Auf eine Finte reingefallen'], moon: ['Rückwärts überfahren', 'Vom Moonwalk erwischt'], schlaf: ['Wecker gestellt', 'Einen Schlafenden gehauen. Er schlief nicht.'], drop: ['Tinnitus', 'Den Drop gespürt'], prost: ['Nebenwirkungen', 'Beim Trinken erwischt'], leer: ['Trockener Januar', 'Alle Flaschen leer'],
  fake: ['Boss besiegt', 'Herzlichen Glückwunsch!'], entzogen: ['Boss doch nicht besiegt', 'Glückwunsch zurückgenommen', 'Erfolg entzogen'], sieg: ['Diesmal wirklich', 'Boss besiegt. Ehrenwort.'],
};
export const LOAD = ['Särge werden vorgewärmt …', 'Testamente werden gespeichert …', 'Kopfhörer werden geladen …', 'Eure Chancen werden berechnet … oh.', 'Grabsteine werden graviert …'];
export const GRAVE = ['Der Bestatter gibt ab vier Personen Rabatt.', 'Immerhin ist die Arena jetzt beheizt.', 'Nächstes Mal vielleicht ausweichen. Nur so eine Idee.', 'Die Hinterbliebenen bitten um Diskretion.', 'Innen noch rosa, aber das wird.'];
export const pickOne = L => L[Math.random() * L.length | 0];
