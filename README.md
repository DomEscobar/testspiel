# Dicke Luft

3D-Koop-Horror für 1 bis 4 Spieler im Browser, auf Handy und Desktop. Es ist blind. Aber es hört jeden Furz.

Findet die Sicherungen, bringt sie zum Aufzug, überlebt, bis er kommt. Euer Bauch arbeitet gegen euch: Der Druck steigt, und je lauter der Furz, desto weiter hört ihn der Schnüffler.

**Direkt spielen:** https://domescobar.github.io/testspiel/

## Starten

```bash
npm install
npm run dev                  # Entwicklung
npm run build && npm start   # Spielserver mit Mehrspieler auf Port 8080 (PORT=… ändert ihn)
npm test                     # Simulationstests (Ebenen, KI, Kampf)
```

## Mehrspieler

Das Spiel nimmt automatisch den ersten passenden Weg:

1. **Claude-Artifact:** Räume von claude.ai. Alle Mitspieler müssen angemeldet sein und Zugriff auf das Artifact haben.
2. **Eigener Server:** `npm start` liefert das Spiel aus und leitet die Raumdaten weiter.
3. **Statisches Hosting:** direkte WebRTC-Verbindung, Vermittlung über öffentliche Nostr-Relays. In strengen Firmennetzen kann das scheitern.

Ein Spieler ist Host und rechnet die Monster. Geht er, übernimmt der nächste mit dem letzten Stand.

## Steuerung

| | Desktop | Handy |
|---|---|---|
| Laufen, umsehen | WASD, Maus | links Stick, rechts wischen |
| Sprinten | Umschalt | Stick ganz nach vorn |
| Boxen, Haken | Klick, Klick halten | Boxen, Boxen halten |
| Kneifen | Leertaste halten | Kneifen halten |
| Furzen (ablassen) | F | Furzen |
| Ducken, Licht, Kissen werfen | C, L, Q | Knöpfe |
| Benutzen, markieren | E, V | Hinweis antippen und halten |

## Aufbau

- `src/world.js` erzeugt die Ebenen aus einem Seed, samt Kollision, Schallwegen und gebackenem Licht
- `src/ai.js` steuert Schnüffler und Moderlinge; läuft auch ohne Browser
- `src/rig.js` animiert die Figuren: Wandgreifen, um die Ecke lugen, Klaue an der Wand, Ducken unter Türen
- `src/render.js`, `src/scene.js`, `src/fx.js` für Bild, `src/audio.js` für Ton
- `src/net.js` und `server.mjs` für Mehrspieler, `src/main.js` und `src/ui.js` für das Spiel
- `tools/` baut Modelle, Texturen und Töne (Blender, Wavespeed); fertige Dateien liegen in `public/a`

Zum Testen: `?net=local` verbindet Tabs im selben Browser, `?lv=2` startet auf einer Ebene, `?q=0` bis `2` wählt die Grafik.

---

# Jens the bigD

Zweites Spiel im selben Repo, eigenständig im Ordner `glutfall/`: Koop-Bosskampf für 1 bis 4 Spieler (fehlende Plätze füllen KI-Gefährten) gegen einen von zwei elf Meter hohen Bossen, wählbar in der Lobby: Jens the bigD, der Glutkönig, oder Mifuel, the drunken Treeboxer. Nach dem Build liegt es unter `/glutfall/`.

- Entwickeln: `npm run dev:glutfall` (Port 5199). `dev.html?a=boss&c=slam,leap` zeigt Bewegungen als Kontaktabzug (`a=mifuel` für Mifuel).
- Bauen und starten: `npm run build && npm start`, dann `http://localhost:8080/glutfall/`
- Tests: `npm test` prüft Boss-KI, Phasen, Trefferregeln und Host-Wechsel ohne Browser.

| Aktion | Tastatur, Maus | Controller |
| --- | --- | --- |
| Bewegen, Umsehen | WASD, Maus | Sticks |
| Leichter / schwerer Angriff | Linksklick / Rechtsklick | RB / RT |
| Rolle (unverwundbar) / Sprint | Leertaste / Shift | B tippen / halten |
| Springen (über Feuerringe) | F | A |
| Fähigkeit / Trinken | Q / R | LB / X |
| Aufhelfen / Ziel erfassen | E halten / Tab | Y halten / R3 |

Aufbau: `src/boss.js` ist das Gehirn des Bosses und läuft nur beim Raumöffner, `src/hero.js` die Helden, `src/clips.js` alle handgesetzten Bewegungen, `src/pose.js` und `src/actor.js` das Animationssystem (IK, Schrittautomatik, Mocap), `src/mifuel.js` Mifuels Bewegungen und Angriffe, `src/bosse.js` die Liste aller Bosse, `src/wer.js` ihre Texte und Stimmen, `src/world.js`, `src/fx.js` und `src/post.js` das Bild, `src/audio.js` der Ton. Verlässt der Raumöffner den Kampf, übernimmt automatisch ein anderer Spieler.
