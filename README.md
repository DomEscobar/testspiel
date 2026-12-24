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
