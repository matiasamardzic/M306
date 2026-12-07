# CLAUDE.md – MSF Projektboard (Prototyp V1.0)

## Kontext
- Schulprojekt Modul 306 (GBS St. Gallen), Gruppe 5: Matia Samardzic (PL), Sandro Gantenbein, Fabian Brunner. Firma im Projekt: «MSF Informatik».
- Klickbarer Prototyp einer **Eigenentwicklung** für ein digitales Projektboard einer fiktiven Engineering-Firma (50 Mitarbeitende, bis 10 Projekte).
- Zweck: **Demo am Marktstand** (8. und 15.12.2026), ca. 5 Min Demo. Bewertet werden u. a. «Demonstration zeigt Grundfunktionen», «roter Faden», «Technik vorab getestet».
- Jede Funktion stammt aus dem Pflichtenheft (FA_01–FA_08, NFA_01–NFA_06). Neue Funktionen nur, wenn sie zu einer Anforderung passen – sonst nachfragen.

## Starten und testen
- Läuft auf Fabians **MacBook (macOS, Safari/Firefox, Python 3.14)**.
- Start: `./server-starten.command` oder `python3 server.py` → http://localhost:8080
- Ordner muss ausserhalb von Schreibtisch/Dokumente/Downloads liegen (macOS-Schutz blockiert sonst Python).
- `index.html` direkt öffnen geht auch (lokaler Modus), ist aber nur in Chromium-Browsern getestet.
- Nach Änderungen: Syntax prüfen mit `node --check js/<datei>.js`, im Browser durchklicken, Konsole muss fehlerfrei sein. Wenn Playwright verfügbar ist: Login aller Testkonten, Status ändern in einem Fenster → Board in anderem Fenster aktualisiert sich.

## GitHub Pages
- Statisch veröffentlicht, läuft dort im lokalen Modus (`store.js` überspringt auf `*.github.io` die Server-Anfrage).
- Nur relative Pfade verwenden (Seite liegt in einem Unterordner). Kein Sync zwischen Geräten.

## Aufbau (keine Build-Tools, keine externen Bibliotheken, muss offline laufen)
| Datei | Aufgabe |
|---|---|
| `index.html` | lädt Skripte in fester Reihenfolge: model → permissions → seed-data → store → views → app |
| `css/style.css` | Farbvariablen oben, Handy-Layout unter 760 px, dunkles Board (`.board-screen`) |
| `js/model.js` | `STATUS`, `AMPEL`, `TEAMS`, Hilfsfunktionen (`Model.progress` berechnet Fortschritt) |
| `js/permissions.js` | `ROLES`, `PERMISSIONS`-Matrix, `can()`, `canManageProject()`, `canEditPackage()`, `canSeeEntry()` |
| `js/seed-data.js` | `createSeedData()` + `SCHEMA_VERSION` |
| `js/store.js` | zentrale Daten, `Store.mutate(change, logEntry)`, Sync lokal (localStorage/BroadcastChannel/Polling) oder Server |
| `js/views.js` | reine HTML-Vorlagen pro Ansicht (`Views.*`), keine Speicherlogik |
| `js/app.js` | `ROUTES`, Rendering, Rechteprüfung pro Route, Event-Delegation (`actions`, `changes`, `submits`, `inputs`) |
| `server.py` | Demo-Server nur mit Python-Standardbibliothek, `/api/state` mit Konfliktschutz (409) |

## Regeln für Änderungen
1. **Jede Datenänderung über `save()` in app.js** (→ `Store.mutate`) mit Protokolltext. Nie den State direkt in Views ändern.
2. Die `change`-Funktion muss per ID auf dem übergebenen State arbeiten (sie wird bei Konflikten neu angewendet). Keine Objekte von aussen mutieren.
3. **Jede neue Aktion prüft Rechte** (`guard()` / `canManageProject()` / `canEditPackage()`); unerlaubtes → `deny()`, das protokolliert.
4. Neue Ansicht = Eintrag in `ROUTES` + `NAV_ORDER` + Berechtigung in `PERMISSIONS` + Funktion in `Views`.
5. Interaktive Elemente über Attribute verdrahten: `data-action`, `data-change`, `data-submit`, `data-input`.
6. Kacheln/Karten, die bei Änderungen aufleuchten sollen, brauchen `data-key` (eindeutig) und `data-sig` (Inhalt).
7. Anforderungs-IDs mit `req('FA_0x')` anzeigen (über den FA-Knopf einblendbar).
8. Ändert sich das Datenmodell: `SCHEMA_VERSION` erhöhen, sonst laden Browser alte Daten.
9. Kostenänderungen nur mit `scope: 'management'` protokollieren, Rechte-Themen mit `scope: 'admin'`.
10. Keine CDN-Links, keine npm-Pakete – alles muss ohne Internet laufen.

## Sprache und Stil
- Oberfläche und Kommentare **Deutsch (Schweiz)**: immer «ss», nie «ß». Anführungszeichen «».
- Bezeichner, Funktions- und Dateinamen **Englisch**.
- Alle Daten sind erfundene Testdaten – keine echten Firmen- oder Personennamen einbauen.
- Oberfläche luftig halten: Kennzahlen und Karten statt Textblöcke.

## Nicht kaputt machen (Demo-Ablauf hängt daran)
- Testkonten: `u-noah` (Mitarbeiter), `u-lea` (PL von p01, p06), `u-sara` (Personal), `u-jonas` (GL), `u-elias` (Admin), `u-board` (Board, nur lesen), `u-alpha` / `u-beta` (Kunden), `u-super` (Vollzugriff, alle internen Rechte, darf alle Projekte bearbeiten).
- Statusrapporte: `project.report` = aktueller, `project.reportHistory` = Verlauf (neuester zuerst, max. 10), lesen über `Model.reportHistory(p)`.
- Berechtigungsmatrix liegt im State (`state.permissions`), `can()` liest sie über `rolesFor()`. `lockedCell()` schützt Admin-Rechte und die Kunden-Spalte.
- PRJ-01 startet bei **40 %** (2/5); Noah setzt `wp03` «Platinenlayout V2» auf Erledigt → **60 %**.
- PRJ-06 startet **nicht** für den Kunden freigegeben (Lea gibt live frei, Mia sieht es).
- Noah ruft `#/kosten` auf → «Zugriff verweigert» + Eintrag im Zugriffsprotokoll.
- `?konto=board` meldet ein Fenster automatisch als Board-Konto an.
- Knopf «Testdaten zurücksetzen» muss alle Fenster/Geräte zurücksetzen.

## Bewusst nicht umgesetzt (V2/V3)
Echte Anmeldung mit Passwort, HTTPS (NFA_04), Verfügbarkeit (NFA_01), Lasttest (NFA_02), Backup (NFA_05). Nicht ohne Rückfrage einbauen.
