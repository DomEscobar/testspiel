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

Zweites Spiel im selben Repo, eigenständig im Ordner `glutfall/`: Koop-Bosskampf für 1 bis 4 Spieler (fehlende Plätze füllen KI-Gefährten) gegen elf Meter hohe Bosse: Jens the bigD, der Glutkönig, Mifuel, the drunken Treeboxer, Detlef, Herr der Belege, oder ein eigener Boss aus der Schmiede. Gewählt wird direkt auf dem Startbild, vor dem Riesen. Nach dem Build liegt es unter `/glutfall/`.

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

## Boss-Schmiede

Foto und Text hochladen, mehr nicht: Claude erfindet daraus Name, Waffe, sechs eigene Angriffe, Haltung, Laufweise, Wurfgegenstand, Arena und Sprüche. Den Entwurf sieht man kostenlos, mit einem Knopf wird er für 3 € gebaut. Ein Boss ist eine geprüfte Datendatei (`glutfall/src/spec.js`) plus Modell, Waffe und Stimme, es entsteht nie neuer Code. Eigene Angriffe sind kurze Partituren aus Geste, Takt und Wirkung (`glutfall/src/eigenart.js`), Schaden und Vorwarnung rechnet immer das Spiel.

**Ausprobieren ohne Kosten:** `npm run build && npm run schmiede:test`, dann `http://localhost:8080/glutfall/`. Im Testmodus wird nichts abgebucht, Körper und Stimme kommen von Detlef. Ohne Spielserver (GitHub Pages, Artifact) zeigt die Schmiede eine Vorführung.

**Echt betreiben:** am einfachsten mit Docker, siehe „Auf dem VPS“. Ohne Docker: `npm ci && npm run build && npm start` mit Node 22, HTTPS davor und installiertem `ffmpeg`. Die Schmiede bleibt geschlossen, bis alles da ist (der Server nennt beim Start, was fehlt):

| Variable | Wofür |
| --- | --- |
| `WAVESPEED_API_KEY` | Bild, 3D-Körper, Skelett, Waffe, Stimme (rund 1 $ je Boss) |
| `CLAUDE_MODELL`, Claude-Zugang | Prüft Foto und Text, schreibt den Entwurf. Auf dem Server `ANTHROPIC_API_KEY` |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Kasse. Webhook auf `/api/kasse`, Ereignisse `checkout.session.completed` und `checkout.session.async_payment_succeeded` |
| `BASIS_URL` | Adresse des Spiels, z. B. `https://spiel.example` |
| `IMPRESSUM_URL`, `DATENSCHUTZ_URL`, `AGB_URL` | Pflichtangaben, vorher rechtlich prüfen lassen |
| `DATEN` | Ablage der Bosse, Standard `daten/`. Dauerhaften Speicher nehmen und sichern |
| `KOSTENDECKEL`, `TAGESBUDGET`, `VORSCHAUEN` | Höchstens 1,50 $ je Boss, dazu höchstens 0,44 $ für seine Waffe, 25 $ am Tag für kostenlose Vorschauen, zwei Entwürfe je Anschluss und Tag |
| `ZAHLARTEN` | Stripe-Zahlarten, Standard `card` (samt Apple Pay und Google Pay), z. B. `card,paypal`. Nur sofortige Arten nehmen |
| `HINTER_PROXY=1` | Nur setzen, wenn ein eigener Proxy davor `x-forwarded-for` setzt |

### Auf dem VPS

Nötig sind Docker mit Compose, etwa 2 GB Arbeitsspeicher, 10 GB Platz und eine (Sub-)Domain, deren DNS-Eintrag auf den VPS zeigt.

```sh
git clone https://github.com/domescobar/testspiel.git && cd testspiel
cp .env.beispiel .env && chmod 600 .env    # DOMAIN eintragen, TESTMODUS=1 zuerst stehen lassen
docker compose --profile https up -d --build
```

Das startet das Spiel und Caddy mit automatischem Zertifikat, die Ports 80 und 443 müssen frei und offen sein. Läuft dort schon ein Webserver, `--profile https` weglassen und ihn auf `127.0.0.1:8080` leiten (Vorlage: `deploy/nginx.conf`, anderer Port über `LOKALER_PORT`).

1. Im Testmodus unter `https://DOMAIN/glutfall/` einen Boss durchspielen.
2. Schlüssel in `.env` eintragen (Stripe zuerst mit Testschlüsseln), `TESTMODUS=` leeren, den `up`-Befehl wiederholen.
3. `docker compose exec spiel node server/startklar.mjs` prüft alle Zugänge, kostet nichts und nennt, was fehlt.
4. Einen Boss mit Stripes Testkarte `4242 4242 4242 4242` kaufen. Bild, Modell und Stimme kosten dabei echtes Guthaben, rund 1,10 $.
5. Echte Stripe-Schlüssel samt eigenem Webhook-Geheimnis eintragen, `up` und Prüfung wiederholen.

Im Alltag: Update mit `git pull` und demselben `up`-Befehl, Protokoll mit `docker compose logs -f spiel`, Freigaben mit `docker compose exec spiel node server/pruefen.mjs`. Sicherung täglich: `docker compose exec -T spiel tar cz -C /daten . > bosse-$(date +%F).tgz`. Die Sicherung enthält Bilder echter Personen: geschützt ablegen und alte Stände löschen.

### Ablauf und Freigabe

Ablauf: Prüfung und Entwurf → Bild → Kauf → Körper, Skelett, Waffe, Stimme → Probekampf → fertig. Den Probekampf muss schon der Entwurf bestehen, sonst wird er vor dem Kauf angepasst. Misslingt nur die Waffe, kämpft der Boss mit der nächstbesten gebauten Form. Jeder Auftrag wird vor dem Warten gespeichert, ein Neustart baut weiter und zahlt nicht doppelt. Misslingt ein Boss, geht das Geld automatisch zurück, ebenso jede Zahlung, zu der kein offener Boss gehört. Auf dem Server wird das Foto gelöscht, sobald die Vorschau steht. Der Bilddienst bewahrt hochgeladene Dateien nach eigenen Angaben sieben Tage auf und löscht sie dann selbst, früher geht es dort nicht; das gehört in die Datenschutzerklärung. Nicht gekaufte Entwürfe verschwinden nach fünf Tagen.

Öffentliche Bosse erscheinen erst nach Freigabe: `node server/pruefen.mjs` zeigt die Warteschlange, `node server/pruefen.mjs freigeben <kennung>` gibt frei, `sperren` nimmt weg, `entsperren` gibt nach einer Prüfung wieder frei. Nach drei Meldungen oder wenn sich die abgebildete Person meldet, ist ein Boss sofort gesperrt. Private Bosse sieht niemand durch, ihre Texte prüft nur Claude.

**Punkte und Bestenliste.** Jeder Boss hat ein Duell (seine Siege gegen die der Spieler) und eine Bestenliste, beides ohne Schlüssel und auch bei geschlossener Schmiede. Die Regeln stehen in `glutfall/src/punkte.js`, Spiel und Server rechnen mit derselben Datei. Jeder Kampf holt sich beim Start einen Schein vom Server, der einmal gilt: Der Server rechnet die Punkte selbst aus und lehnt Zeiten ab, die noch nicht vergangen sein können. Wer sein Spiel verändert, kann trotzdem bessere Rohwerte melden, für Preise taugt die Liste also nicht. Gespeichert wird unter `DATEN` (`punkte/<boss>.json`, bei eigenen Bossen im Ordner des Bosses), dabei nur der frei gewählte Name und das Ergebnis; das gehört in die Datenschutzerklärung. Ansehen: `node server/pruefen.mjs punkte jens`, eine Zeile streichen: `node server/pruefen.mjs punkte jens 3`. Ohne Server zeigt das Spiel nur die eigenen Kämpfe auf dem Gerät.

Von Hand, ohne Kasse: `node tools/schmiede.mjs` oder in Claude Code der Skill `boss-schmieden`. Code: `server/ablauf.mjs` (Schritte), `server/anbieter.mjs` (Dienste), `server/schmiede.mjs` (Schnittstelle), `glutfall/src/schmiede.js`, `halle.js` und `tafel.js` (Oberfläche).

---

# Zuckerweiss – Bremen, 1828

Drittes Spiel im selben Repo, eigenständig im Ordner `zuckerweiss/`: ein Ego-Thriller nach dem wahren Fall der Gesche Gottfried, für einen Spieler, 25 bis 35 Minuten, ab etwa 12 Jahren. Man ist der kranke Rademacher Rumpff und überführt die Frau, die ihn pflegt. Nach dem Build liegt es unter `/zuckerweiss/`.

- Entwickeln: `npm run dev:zuckerweiss` (Port 5299)
- Steuerung: WASD und Maus, E oder Klick benutzen, Leertaste überspringt Gesprochenes, J Notizheft, H erinnert ans Vorhaben. Auf dem Handy links laufen, rechts umsehen.
- Gestaltungsregeln, Fachbegriffe und was belegt, nachgestellt oder erfunden ist: `zuckerweiss/GESTALTUNG.md`
- Aufbau: `src/kapitel1.js` bis `kapitel6.js` sind das Drehbuch, `regie.js` die Bausteine dafür, `welt.js` Haus und Licht, `figur.js` die Figuren, `logik.js` die Regeln ohne Bild, `text.js` alle Worte
- Durchspielen lassen: `node zuckerweiss/test/durchlauf.mjs <0-5> <bilderordner>` spielt ein Kapitel in Chromium und prüft Erreichbarkeit und Fehler (braucht Playwright und den laufenden Entwicklungsserver); `node zuckerweiss/test/bedienung.mjs <bilderordner>` prüft Pause, Antworten, Notizheft und schmale Bildschirme mit echten Eingaben
- `tools/` baut alles neu: `holen.py` (Vorlagen), `haus.py` (Haus und Lichtkarten in Blender), `figuren.py` (Menschen), `licht.py`, `packen.mjs`, `stimmen.py`, `probesatz.py`, `klang.py`
- Herkunft und Lizenzen: `zuckerweiss/LIZENZEN.md`
