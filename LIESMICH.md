# MSF Projektboard – Prototyp V1.0

Klickbarer Prototyp zum Pflichtenheft M306 (Gruppe 5: Matia, Sandro, Fabian).
Variante **Eigenentwicklung**. Alle Namen, Firmen und Beträge sind **Testdaten**.

---

## Starten

| Variante | So geht's | Wofür |
|---|---|---|
| **A – ohne Installation** | ZIP entpacken → `index.html` doppelklicken (Edge oder Chrome) | Demo auf einem Laptop. Alle Fenster im selben Browser sind live synchron. |
| **B – mit Server** | macOS: `server-starten.command` doppelklicken · Windows: `server-starten.bat` · Linux: `python3 server.py` | Laptop + Handy gleichzeitig, läuft in jedem Browser (auch Safari/Firefox). Braucht Python 3. |

**Bei Variante B:**
- Laptop: `http://localhost:8080`
- Handy: die Adresse aus dem Konsolenfenster, z. B. `http://192.168.1.23:8080`
- Windows-Firewall fragt beim ersten Start → «Private Netzwerke» erlauben
- Schul-WLAN blockiert oft Geräte untereinander → **Handy-Hotspot** aufmachen und den Laptop damit verbinden

---

## Als Webseite auf GitHub Pages veröffentlichen

1. Auf github.com anmelden → **New repository**, z. B. `msf-projektboard`, Sichtbarkeit **Public**.
2. Im leeren Repository **uploading an existing file** wählen und den **Inhalt** dieses Ordners hineinziehen (`index.html` muss zuoberst liegen, `css/` und `js/` als Ordner) → **Commit changes**.
3. **Settings → Pages** → Source: **Deploy from a branch** → Branch `main`, Ordner `/ (root)` → **Save**.
4. Nach ein bis zwei Minuten läuft die Seite unter `https://<benutzername>.github.io/msf-projektboard/`.

**Einschränkung:** GitHub Pages hat keinen Server. Die Seite läuft im lokalen Modus: Jeder Browser hat eigene Daten, live synchron sind nur Fenster **desselben** Browsers. Für die Demo mit Laptop **und** Handy weiterhin `server.py` verwenden (Variante B).

---

## Testkonten (eins pro Rolle, FA_06)

| Rolle | Name | Startet in |
|---|---|---|
| Projektmitarbeiter/in | Noah Meier | Meine Aufgaben |
| Projektleiter/in | Lea Keller | Meine Projekte (PRJ-01, PRJ-06) |
| Personalbüro | Sara Huber | Personaleinsatz |
| Geschäftsleitung | Jonas Frei | Kosten & Prognosen |
| Administration | Elias Graf | Rollen & Rechte |
| Board-Konto | Board Aufenthaltsraum | Board-Anzeige (nur lesen) |
| Vollzugriff (Test) | Alex Muster | Übersicht – sieht und bearbeitet alle internen Bereiche (nicht das Kundenportal) |
| Kunde | Mia Roth (Alpha AG) | Kundenportal (PRJ-01, PRJ-06) |
| Kunde | Paul Weber (Beta GmbH) | Kundenportal (PRJ-02) |

---

## Demo in 5 Minuten

**Vorbereitung:** Laptop am Beamer → «Board-Fenster öffnen». Zweites Fenster bzw. Handy → als Noah anmelden.

| Zeit | Was | Zeigt |
|---|---|---|
| 0:00 | Board zeigen: «Heute trägt das Sekretariat das von Hand nach.» | Ist-Zustand |
| 0:30 | **Handy:** Noah setzt «Platinenlayout V2» auf *Erledigt* → Board: PRJ-01 springt von 40 % auf 60 %, Kachel leuchtet, Ticker zeigt «Smartphone». Optional: «Rückgängig» im Hinweis antippen → zurück auf 40 %, dann nochmals *Erledigt* | FA_05, FA_07, FA_01, NFA_03 |
| 1:30 | **Lea (PL):** Statusrapport PRJ-01 auf *Gefährdet* + neues Arbeitspaket für Noah → Board und Noahs Handy übernehmen es sofort. In der Teamansicht eine Karte per **Drag & Drop** in eine andere Spalte ziehen | FA_05, FA_02 |
| 2:30 | **Sara (Personal):** Filter «Ohne Zuordnung» → Person einem Projekt zuordnen | FA_04 |
| 3:15 | **Jonas (GL):** Kosten & Prognosen. Dann auf Noahs Handy `#/kosten` in die Adresszeile tippen → **Zugriff verweigert** | FA_03, FA_06 |
| 4:00 | **Lea:** PRJ-06 für Kunde freigeben → **Mia (Alpha AG)** sieht das Projekt sofort | FA_08 |
| 4:40 | Knopf **FA** oben rechts → jede Funktion trägt ihre Anforderungs-ID aus dem Pflichtenheft. Ausblick V2/V3. | Rückverfolgbarkeit |

**Interaktive Extras (falls Zeit bleibt oder jemand fragt):**

| Wo | Was | Anforderung |
|---|---|---|
| Übersicht | Kennzahl antippen (z. B. «Gefährdet», «Mit Blockaden») → nur diese Projekte. Suche nach Projekt, Kunde oder Person. Kachel antippen → Arbeitspakete des Projekts | FA_01, FA_02 |
| Teamansicht | Eigene Karten per Drag & Drop verschieben (nur mit Bearbeitungsrecht, am PC) | FA_02, FA_05, FA_06 |
| Meine Aufgaben | Filter Offen / Bald fällig / Blockiert / Erledigt, Anzeige «fällig in x Tagen» bzw. «überfällig» | FA_05 |
| Jede Statusänderung | Hinweis zeigt neuen Projektfortschritt und «Rückgängig» (7 s) | NFA_03 |

Nach jeder Runde am Marktstand: **«Testdaten zurücksetzen»** (unten links oder auf der Anmeldeseite).

---

## Was der Prototyp zeigt – und was nicht

| Abgedeckt (V1.0) | Noch nicht (V2/V3, Betrieb) |
|---|---|
| FA_01 bis FA_08, alle Ansichten mit Testdaten | NFA_01 Verfügbarkeit 99 % (Betrieb) |
| Rollenprüfung auch bei direkt eingetippter Adresse | NFA_02 Lasttest mit 50 Benutzern |
| Mobile Darstellung (NFA_06), Statusänderung in 2 Klicks (NFA_03) | NFA_04 HTTPS / echte Anmeldung mit Passwort |
| Schutz vor gleichzeitigem Überschreiben | NFA_05 Backup und Wiederherstellung |

---

## Dateien

| Datei | Aufgabe |
|---|---|
| `index.html` | Startseite, lädt alles der Reihe nach |
| `css/style.css` | Gestaltung, Handy-Layout, dunkles Board |
| `js/model.js` | Grundbegriffe: Status, Ampel, Teams, Fortschrittsberechnung |
| `js/permissions.js` | Rollen und Berechtigungsmatrix (FA_06) |
| `js/seed-data.js` | Testdaten: 10 Projekte, 50 Mitarbeitende, Testkonten |
| `js/store.js` | Zentrale Datenhaltung und Live-Sync (lokal oder Server) |
| `js/views.js` | Alle Ansichten als HTML-Vorlagen |
| `js/app.js` | Navigation, Rechteprüfung, Klicks → Speichern |
| `server.py` | Optionaler Demo-Server für Handy-Sync (nur Python-Standardbibliothek) |
| `server-starten.bat` | Startet den Server unter Windows per Doppelklick |
