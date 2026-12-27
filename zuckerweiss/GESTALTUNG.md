# ZUCKERWEISS – Bremen, 1828

Ego-Thriller nach einem wahren Fall, 20 bis 30 Minuten, ein Spieler, Browser, ab etwa 12 Jahren.

**Ein Satz:** Du bist der Rademachermeister Rumpff, seit Monaten todkrank, und die Frau, die dich pflegt, ist der Grund dafür.

**Kernidee:** Der Spieler legt den Speck selbst mit der Schwarte nach unten in den Schrank. Am nächsten Tag liegt sie oben. Kein Pfeil zeigt darauf. Wer sich erinnert, hat den Fall geöffnet. So steht es auch in der Quelle.

## Fachbegriffe als Arbeitsauftrag

„Mach es AAA“ kann niemand prüfen, auch keine KI. Jeder Begriff ist hier deshalb eine Regel, an der man das Ergebnis messen kann.

| Begriff | Bedeutung | Regel in diesem Spiel | Geprüft durch |
|---|---|---|---|
| Vertical Slice | kleiner Umfang, volle Qualität | ein Haus, eine Apotheke, vier Figuren, dafür fertig | Durchlauf von Anfang bis Epilog |
| Core Loop | was man ständig tut | ansehen, erinnern, vergleichen, folgern | jedes Kapitel enthält alle vier |
| Environmental Storytelling | der Raum erzählt | jeder Raum hat mindestens zwei Dinge, die ohne Text etwas verraten | Bildprüfung je Raum |
| Diegetic UI | Anzeige in der Spielwelt | keine Lebensleiste, Krankheit zeigt sich an Blick, Atem und Herzschlag | Bildprüfung |
| Affordance | man sieht, was geht | benutzbare Dinge bekommen nah einen feinen Lichtsaum und ein Verb | Durchlauf |
| Pacing / Beat | Wechsel von Druck und Ruhe | auf jede Anspannung folgt eine ruhige Szene | Kapitelplan unten |
| Agency | Entscheidungen zählen | Gesches Argwohn verändert Zeitdruck und Dialoge, nie den historischen Ausgang | Test |
| Fail forward | Scheitern geht weiter | kein Game Over, ein Fehler macht die Lage enger | Test |
| Art Bible | verbindliche Bildregeln | siehe unten | Bildprüfung |
| Baked GI / Lightmap | vorberechnetes, echtes Licht | in Blender Cycles gebacken, je Raum für Nacht und Tag | Bildvergleich |
| PBR | Material nach Physik | jede Fläche mit Farbe, Rauheit, Struktur | Asset-Prüfung |
| Performance Budget | feste Obergrenzen | höchstens 45 MB gesamt, 230 Zeichenaufrufe samt Schatten, ein Schattenlicht | Test und Durchlauf |
| Ludonarrative Harmonie | Regeln und Thema passen | man gewinnt durch genaues Hinsehen, nicht durch Gewalt | – |

## Art Bible

- **Licht:** Nacht gehört der Kerze (warm, 1900 K) und dem Mond (kalt, schwach). Tag ist Nebel: weich, grau, ohne Sonne. Nie gleichmäßig hell.
- **Farbe:** Holz, Ruß, Leinen, Ochsenblut. Reines Weiß ist dem Gift vorbehalten, darum fällt es auf.
- **Gesche:** freundlich, gepflegt, ruhig. Der Schrecken entsteht daraus, dass sie nett ist. Kein Monstergesicht.
- **Gewalt:** keine. Kein Blut, keine Leichen, keine Hinrichtung im Bild. Kinder kommen nur als Namen vor.
- **Verboten, weil zu spät erfunden:** Bunsenbrenner (1855), Streichhölzer (erst danach verbreitet), Fotos, Petroleumlampen, Marshsche Probe (1836).

## Ablauf

| Kapitel | Zeit | Anspannung | Neu gelernt |
|---|---|---|---|
| 1 Das Schwein | Di, 4. März, Abend | niedrig, dann Schreck | gehen, ansehen, ablegen |
| 2 Die Schwarte | Mi, 5. März, Morgen | steigend | drehen, erinnern, antworten |
| 3 Das Haus | 5. März, Nachmittag | hoch, Zeitdruck | suchen, nichts verraten |
| 4 Die Probe | 5. März, Abend | Ruhe, Klarheit | Versuch, Gegenprobe, Ausschluss |
| 5 Der Geburtstag | Do, 6. März, Abend | Höhepunkt | Beweis von Gerücht trennen |
| Epilog | – | Stille | 15 Namen, 15 Kerzen |

## Faktenlage

**Belegt** (Alexis/Hitzig, *Der neue Pitaval*, 1842; Voget 1831; Wikipedia „Gesche Gottfried“)
- Haus Pelzerstraße 37, Rumpff als Käufer, Gesche Gottfried als Mitbewohnerin, „Tante Gottfried“
- Tod der Wilhelmine Rumpff am 22. Dezember 1826, am fünfzehnten Tag nach der Geburt
- Salat und Bouillon mit weißem Belag, der umgedrehte Speck, ihre Antwort „Fett“
- Rumpff ließ Dielen heben und Wände untersuchen, weil er faulige Dünste vermutete
- Dr. Luce und Apotheker Kindt, Fund am 5. März, Verhaftung am Abend des 6. März 1828, ihrem 43. Geburtstag, angeblich krank im Bett
- der Stammbuchspruch und die Aussage über das Haus stammen wörtlich aus der Quelle
- die 15 Namen und Daten

**Nachgestellt:** Grundriss, Möbel, die einzelnen Laborversuche (bekannte Verfahren der Zeit, die Quelle nennt nur das Ergebnis), der Gang über den Friedhof am 5. März, Drostes Anwesenheit im Haus.

**Erfunden:** alle übrigen Dialoge, Rumpffs Gedanken, die Suche in Gesches Zimmer.

**Offen:** Warum sie es tat. Das Spiel gibt darauf keine Antwort, weil es keine gesicherte gibt.
Die Quellen widersprechen sich auch, ob der Hauskauf 1821 oder 1825 war; das Spiel nennt deshalb kein Jahr.

## Fremde Kritik, Runde 1

Ein unabhängiger Prüfer hat die erste Fassung gespielt, ohne die Absichten dahinter zu kennen. Was daraus Regel wurde:

- **Beweise tragen ihren Inhalt selbst.** Wer ein Papier in der Hand hält, kann es lesen (`papiere.js`). Stimme und Untertitel deuten nur.
- **Was man notieren soll, muss man sehen.** Bei jedem Versuch fährt die Kamera auf 25 cm heran.
- **Nichts vorsagen.** Kindt nennt keine Ergebnisse, Karten verraten nichts, Tastenhinweise nennen die Handlung und nicht die Lösung.
- **Ausschließen reicht nicht.** Erst die Gegenprobe mit bekanntem Arsenik macht aus der Vermutung Wissen.
- **Antworten sind Absicht.** 0,6 Sekunden Sperre, keine Vorauswahl, bei Wissensfragen gemischte Reihenfolge.
- **Die Pause ist eine eigene Ebene.** Sie ersetzt nie, was darunter offen ist, und Gesprochenes geht danach an derselben Stelle weiter.
- **Jedes Kapitel beginnt wie beim ersten Mal.** `merkeAnfang` und `zumAnfang` in `logik.js`.
- **Gesichter bleiben frei:** kein Zielpunkt, keine Flamme und kaum Krankheitseffekt davor, mindestens 1,15 m Abstand.
- **Wer nichts hört, liest mit:** Auch Geräusche, die die Handlung tragen, stehen in Klammern im Bild.

Geprüft wird das mit `test/bedienung.mjs` (echte Tasten und Finger) und `test/durchlauf.mjs` (ganze Kapitel).

### Runde 2

Derselbe Prüfer, neue Fassung: Didaktik 8, Atmosphäre, Spannung, Verständlichkeit und Barrierefreiheit 7, Oberfläche 6, Interaktion 5, Mobil 3 von 10. Die 3 kam von einem Knopf, der am Handy außerhalb des Bildes lag; er ist behoben, die Noten wurden danach nicht neu vergeben. Neue Regeln daraus:

- **Jeder Knopf, den man braucht, wird auf drei Bildschirmgrößen angetippt**, nicht nur gesucht (`test/bedienung.mjs`).
- **Die Probe bleibt sichtbar, bis das Ergebnis gelesen ist.**
- **Im Blickkontakt weicht der Krankheitseffekt.**
