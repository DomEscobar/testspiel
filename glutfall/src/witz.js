// Schwarzer Humor an einem Ort: Sprueche (Untertitel, Sekunden, 1 = Pointe geht vor), Erfolge, Grabreden
export const QUIP = {
  v_p2: ['Tutorial vorbei! … Brenne!', 4.6], v_p3: ['Wenn ich untergehe, nehme ich das WLAN mit!', 6.4], v_die: ['Endlich … Feierabend.', 3.2], v_win: ['Ruhet in Frieden. Oder in Teilen. Mir egal.', 5],
  v_psych: ['Psych!', 1.3, 1], v_afk: ['Bin kurz AFK.', 2.6], v_rein: ['Reingefallen.', 1.6, 1], v_skill: ['Skill Issue.', 1.8], v_boden: ['Der Boden mag dich.', 2.4], v_prost: ['Trink nur. Geht aufs Haus.', 3], v_drop: ['Moment … jetzt kommt der Drop.', 3], v_fake: ['Spaß! Ihr habt das echt geglaubt?', 4.4],
  w_p2: ['Jetzt hole ich … den großen Zahnstocher!', 5, 1], w_p3: ['Ich bin nicht betrunken! Die Welt ist schief!', 5.6, 1], w_die: ['Baum fällt.', 2], w_win: ['Vier gegen einen Baum. Und der Baum gewinnt.', 5.8], w_win1: ['Und der Baum gewinnt.', 2.4],
  w_nase: ['Hab deine Nase!', 1.8, 1], w_ups: ['Ups. Daneben.', 2.4], w_doppelt: ['Moment. Ich seh euch doppelt.', 2.8, 1], w_stuetz: ['Kurz abstützen.', 2.2], w_saft: ['Das ist Birkensaft. Ehrlich.', 2.6], w_retour: ['Retour!', 1.3, 1], w_timber: ['Timber!', 1.2, 1], w_kopf: ['Hast du Holz vorm Kopf?', 2.6], w_boden: ['Aufstehen! … Nein? Auch gut.', 6],
};
export const ACH = {
  tot: ['Bodenprobe entnommen', 'Zum ersten Mal gestorben. Nicht zum letzten.'], finte: ['Klassiker', 'Auf eine Finte reingefallen'], moon: ['Rückwärts überfahren', 'Vom Moonwalk erwischt'], schlaf: ['Wecker gestellt', 'Einen Schlafenden gehauen. Er schlief nicht.'], drop: ['Tinnitus', 'Den Drop gespürt'], prost: ['Nebenwirkungen', 'Beim Trinken erwischt'], leer: ['Trockener Januar', 'Alle Flaschen leer'],
  fake: ['Boss besiegt', 'Herzlichen Glückwunsch!'], entzogen: ['Boss doch nicht besiegt', 'Glückwunsch zurückgenommen', 'Erfolg entzogen'], sieg: ['Diesmal wirklich', 'Boss besiegt. Ehrenwort.'],
  nase: ['Nasenlos', 'Deine Nase hat jetzt er'], riech: ['Der richtige Riecher', 'Nase zurückgeprügelt'], flug: ['Rückläufer', 'Vom fliegenden Handschuh erwischt'], stuetze: ['Falsche Hilfsbereitschaft', 'Einen Wankenden gestützt. Mit der Waffe.'], flop: ['Schwerkraft gewinnt', 'Gewartet, bis er von selbst umfiel'], doppelt: ['Zu tief ins Glas geschaut', 'Drei Mifuels gesehen, den echten verpasst'], bombe: ['Platz genommen', 'Als Sitzkissen gedient'], saft: ['Mit Kohlensäure', 'Beim Trinken erwischt'],
  fair: ['Fair Play', 'Einen Wehrlosen verschont'], unfair: ['Fair Play', 'Nase weg, Erfolg weg', 'Erfolg entzogen'], holz: ['Forstwirt', 'Mifuel gefällt. Bitte neu aufforsten.'],
};
// Beim ersten Mal erklaert: nur Angriffe, denen man anders ausweicht als mit einer Rolle
export const HINWEIS = {
  stempel: 'Leuchtende Felder meiden. Danach tauschen sie', frist: 'Spring über den Strahl', fristlos: 'Dunkles Feld suchen und über den Strahl springen', antrag: 'Lauf durch die Lücke', nummer: 'Der Kreis folgt dir. Erst weg, wenn er stehen bleibt', weg: 'Er taucht hinter dir auf',
  walze: 'Spring über den Stamm', kreisel: 'Lauf weg, bis ihm schwindlig wird. Dann drauf', golf: 'Bleib nicht stehen, gleich kommt etwas runter',
};
export const LOAD = ['Särge werden vorgewärmt …', 'Testamente werden gespeichert …', 'Kopfhörer werden geladen …', 'Eure Chancen werden berechnet … oh.', 'Grabsteine werden graviert …', 'Bäume werden gewarnt …'];
export const GRAVE = ['Der Bestatter gibt ab vier Personen Rabatt.', 'Immerhin ist die Arena jetzt beheizt.', 'Nächstes Mal vielleicht ausweichen. Nur so eine Idee.', 'Die Hinterbliebenen bitten um Diskretion.', 'Innen noch rosa, aber das wird.'];
export const pickOne = L => L[Math.random() * L.length | 0];
