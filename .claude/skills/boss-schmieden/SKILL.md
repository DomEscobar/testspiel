---
name: boss-schmieden
description: Baut aus einem Foto und ein paar Sätzen einen neuen spielbaren Boss für das Spiel in glutfall/ (Bild, 3D-Körper, Skelett, eigene Waffe, eigene Angriffe, Stimme, Sprüche, Level, Probekampf). Nutzen, wenn jemand einen neuen Boss, Gegner oder ein Level aus einem Foto oder einer Beschreibung haben will.
---

# Boss schmieden

Ein Boss ist eine geprüfte Datendatei plus Modell, Waffe und Stimme. Es entsteht kein neuer Code. Regeln und Auswahl stehen in `glutfall/src/spec.js`, der Baukasten für eigene Angriffe in `glutfall/src/eigenart.js`, der Ablauf in `server/ablauf.mjs`.

## Vorher

- Die abgebildete Person ist erwachsen und einverstanden, sonst nicht bauen. Keine Promis, keine geschützten Figuren.
- Necken ja, verletzen nein: keine Witze über Aussehen, Herkunft, Glauben, Krankheit oder Sexualität.
- Das Repository ist öffentlich. Fotos echter Menschen nie einchecken, auch nicht als Zwischenstand. `daten/` ist ausgenommen.
- Ein Boss kostet rund 1 $. Vor dem Bauen den Preis nennen und auf ein Ja warten.

## Ablauf

1. Foto ansehen und den Entwurf selbst schreiben: `entwurf.json` mit `boss` (Felder wie in `glutfall/public/bosse/detlef/boss.json`) und `kostuem` (Englisch, höchstens 90 Wörter, keine Waffe, kein Umhang) und `waffenform` (Englisch, höchstens 60 Wörter: ein Gegenstand aus dem Leben der Person als lange Riesenwaffe, Griff unten, Schlagende oben). Waffe, Level und Sprüche aus konkreten Eigenheiten ableiten. Der Boss nimmt sich todernst. Der Stil entscheidet, wie er kämpft: `klinge` jagt mit weiten Hieben und Finten, `faust` klebt am Gegner, torkelt und kreiselt, `amt` hält Abstand und macht die Arena selbst gefährlich. Nimm den, der zur Person passt, und wechsle ab.

   Das Wichtigste sind sechs eigene Angriffe in `eigen`, je `{name, ruf, phase, schlaege: [[geste, takt, wirkung], …]}` mit ein bis vier Schritten und höchstens einer Show-Geste. Jeder erzählt etwas aus dem Text und unterscheidet sich deutlich von den anderen: einer schnell, einer schwer, mindestens eine Finte, mindestens einer, der die Arena füllt, der stärkste in Phase 3. Dazu `haltung`, `gang`, `ding` (Wurfgegenstand) und `waffenname`. Alle erlaubten Wörter samt Bedeutung stehen oben in `glutfall/src/eigenart.js`. Schaden, Vorwarnung und Reichweite rechnet das Spiel. Prüfen, bevor Geld fließt: `node tools/schmiede.mjs pruefen boss.json`.
2. `node tools/schmiede.mjs vorschau foto.jpg "Text" entwurf.json`, danach `p.webp` im genannten Ordner ansehen: Person wiederzuerkennen, Arme 45 Grad weg vom Körper, leere Hände, Füße im Bild? Zeigen und Freigabe holen.
3. `node tools/schmiede.mjs bauen <kennung>` dauert rund sechs Minuten. Bricht es ab, denselben Befehl noch einmal: Laufende Aufträge werden weiterverfolgt, nicht neu bezahlt.
4. Nur wenn der Boss mit dem Spiel ausgeliefert werden soll: `node tools/schmiede.mjs einbauen <kennung> <kurzname>`, dann `npm test`.
5. Im Spiel ansehen: `npm run dev:glutfall`, `http://localhost:5199/?boss=<kurzname>`. Auftritt, ein Kampf, alle Sprüche.

`WAVESPEED_API_KEY` kommt aus der Umgebung. Ohne Schlüssel läuft mit `TESTMODUS=1` derselbe Weg ohne Kosten, heraus kommt der Körper von Detlef.
