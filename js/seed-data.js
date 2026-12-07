/* =========================================================================
   seed-data.js – Testdaten für den Prototyp V1.0
   Aufgebaut nach den Testhinweisen im Pflichtenheft:
   - FA_01: zehn Testprojekte
   - FA_06: ein Testkonto pro Rolle
   - FA_08: zwei Kundenkonten mit unterschiedlichen Projekten
   Alle Namen, Firmen und Beträge sind erfunden (Testdaten).
   ========================================================================= */

const SCHEMA_VERSION = 4;   // 2: Vollzugriff-Konto, Berechtigungsmatrix · 3: Rapport-Verlauf · 4: Meine Aufgaben für alle internen Rollen

function createSeedData() {
  const now = Date.now();
  const dateIn = days => Model.daysFromToday(days);

  // ---------- Kunden (externe Auftraggeber) ----------
  const customers = [
    { id: 'c-alpha', name: 'Alpha AG' },
    { id: 'c-beta', name: 'Beta GmbH' },
    { id: 'c-gamma', name: 'Gamma AG' },
    { id: 'c-delta', name: 'Delta AG' },
    { id: 'c-epsilon', name: 'Epsilon AG' },
    { id: 'c-zeta', name: 'Zeta AG' },
    { id: 'c-eta', name: 'Eta AG' },
    { id: 'c-theta', name: 'Theta AG' },
    { id: 'c-iota', name: 'Iota AG' },
  ];

  // ---------- Benutzer ----------
  const users = [];
  const addUser = (id, name, role, department, extra = {}) =>
    users.push({ id, name, role, department, testAccount: false, ...extra });

  // Testkonten: eins pro Rolle (Testhinweis FA_06)
  addUser('u-noah', 'Noah Meier', 'employee', 'Elektronik', { testAccount: true });
  addUser('u-lea', 'Lea Keller', 'project_lead', 'Elektronik', { testAccount: true });
  addUser('u-sara', 'Sara Huber', 'hr', 'Personalbüro', { testAccount: true });
  addUser('u-jonas', 'Jonas Frei', 'management', 'Geschäftsleitung', { testAccount: true });
  addUser('u-elias', 'Elias Graf', 'admin', 'Informatik', { testAccount: true });
  addUser('u-board', 'Board Aufenthaltsraum', 'board', 'Board-Konto', { testAccount: true });
  addUser('u-alpha', 'Mia Roth', 'customer', 'Alpha AG', { testAccount: true, customerId: 'c-alpha' });
  addUser('u-beta', 'Paul Weber', 'customer', 'Beta GmbH', { testAccount: true, customerId: 'c-beta' });
  addUser('u-super', 'Alex Muster', 'superuser', 'Informatik', { testAccount: true });

  // Geschäftsleitung (die drei Gründer), Sekretariat, weitere Projektleitende
  addUser('u-nina', 'Nina Bachmann', 'management', 'Geschäftsleitung');
  addUser('u-david', 'David Wyss', 'management', 'Geschäftsleitung');
  addUser('u-petra', 'Petra Lang', 'employee', 'Sekretariat');
  addUser('u-marco', 'Marco Steiner', 'project_lead', 'Software');
  addUser('u-laura', 'Laura Baumann', 'project_lead', 'Mechanik');
  addUser('u-tim', 'Tim Fischer', 'project_lead', 'Software');
  addUser('u-anna', 'Anna Schmid', 'project_lead', 'Mechanik');

  // 38 weitere Mitarbeitende → zusammen 50 interne Personen wie in der Aufgabenstellung
  const firstNames = ['Alina', 'Ben', 'Chiara', 'Dario', 'Elena', 'Fabio', 'Gina', 'Hannes', 'Ivana', 'Jan',
    'Kim', 'Levin', 'Mara', 'Nico', 'Olivia', 'Pascal', 'Ramona', 'Samuel', 'Tanja', 'Urs',
    'Vanessa', 'Yannick', 'Zoe', 'Andrin', 'Bettina', 'Cedric', 'Dominik', 'Emma', 'Florian', 'Jana',
    'Kevin', 'Lara', 'Manuel', 'Noemi', 'Patrick', 'Rahel', 'Simon', 'Selina'];
  const lastNames = ['Ammann', 'Bühler', 'Egli', 'Fässler', 'Gerber', 'Hug', 'Iten', 'Jäger', 'Kälin', 'Lüthi',
    'Moser', 'Nef', 'Odermatt', 'Pfister', 'Roth', 'Suter', 'Thalmann', 'Vogt', 'Wenger', 'Zürcher',
    'Arnold', 'Bösch', 'Christen', 'Dietrich', 'Eberle', 'Frick', 'Gisler', 'Hofer', 'Imhof', 'Kunz',
    'Locher', 'Marti', 'Ott', 'Portmann', 'Rüegg', 'Schärer', 'Tobler', 'Widmer'];
  const generated = firstNames.map((first, i) => {
    const id = 'u-m' + String(i + 1).padStart(2, '0');
    addUser(id, `${first} ${lastNames[i]}`, 'employee', TEAMS[i % TEAMS.length]);
    return id;
  });

  // ---------- Projekte (zehn Testprojekte, FA_01) ----------
  const project = (id, code, name, customerId, team, leadId, status, reportText, reportDaysAgo, costs, customerRelease = false) => ({
    id, code, name, customerId, team, leadId, status,
    report: { text: reportText, date: dateIn(-reportDaysAgo), by: leadId },
    costs: { budget: costs[0], actual: costs[1], forecast: costs[2] },
    customerRelease,
  });

  const projects = [
    project('p01', 'PRJ-01', 'Sensormodul Lagerüberwachung', 'c-alpha', 'Elektronik', 'u-lea', 'green', 'Layout V2 läuft nach Plan, Kalibrierung startet nächste Woche.', 0, [120000, 64000, 118000], true),
    project('p02', 'PRJ-02', 'Steuerung Förderanlage', 'c-beta', 'Software', 'u-marco', 'yellow', 'Not-Aus-Logik wartet auf Freigabe durch den Sicherheitsverantwortlichen.', 2, [180000, 131000, 196000], true),
    project('p03', 'PRJ-03', 'Prüfstand Elektromotoren', 'c-gamma', 'Mechanik', 'u-laura', 'green', 'CAD-Konstruktion im Zeitplan.', 3, [95000, 40000, 92000]),
    project('p04', 'PRJ-04', 'App Wartungsplanung', 'c-delta', 'Software', 'u-tim', 'red', 'ERP-Schnittstelle des Kunden fehlt, Termin gefährdet.', 0, [140000, 118000, 171000]),
    project('p05', 'PRJ-05', 'Gehäuse Messgerät', 'c-epsilon', 'Mechanik', 'u-anna', 'green', 'Prototyp wird gedruckt.', 4, [60000, 22000, 58000]),
    project('p06', 'PRJ-06', 'Datenlogger Solaranlagen', 'c-alpha', 'Elektronik', 'u-lea', 'green', 'Firmware-Grundfunktionen laufen.', 1, [85000, 30000, 84000]),
    project('p07', 'PRJ-07', 'Antrieb Treppenlift', 'c-zeta', 'Mechanik', 'u-laura', 'yellow', 'Lieferverzug beim Getriebe, Alternativlieferant angefragt.', 2, [150000, 97000, 158000]),
    project('p08', 'PRJ-08', 'Bedienpanel Kaffeemaschine', 'c-eta', 'Elektronik', 'u-anna', 'green', 'Menüführung fast fertig.', 5, [70000, 51000, 69000]),
    project('p09', 'PRJ-09', 'Kühlsystem Serverschrank', 'c-theta', 'Mechanik', 'u-marco', 'green', 'Wärmelastanalyse läuft.', 6, [110000, 35000, 104000]),
    project('p10', 'PRJ-10', 'Firmware Ladestation', 'c-iota', 'Software', 'u-tim', 'yellow', 'Sicherheitsprüfung blockiert, externer Prüfer angefragt.', 3, [130000, 88000, 139000]),
  ];

  // ---------- Rapport-Verlauf (FA_05): aktueller Rapport + einige frühere ----------
  const earlier = {
    p01: [['green', 'Schaltplan abgeschlossen, Layout V2 gestartet.', 7], ['yellow', 'Bauteil-Lieferung verspätet, Schaltplan leicht im Verzug.', 14]],
    p02: [['green', 'SPS-Grundfunktionen abgenommen.', 9]],
    p04: [['yellow', 'ERP-Schnittstelle beim Kunden verzögert.', 7], ['green', 'UI-Entwürfe vom Kunden freigegeben.', 16]],
    p06: [['green', 'Hardware ausgewählt, Muster bestellt.', 8]],
    p07: [['green', 'Lastberechnung abgeschlossen.', 10]],
    p10: [['green', 'OCPP-Protokoll umgesetzt.', 12]],
  };
  projects.forEach(p => {
    p.reportHistory = [
      { status: p.status, text: p.report.text, date: p.report.date, by: p.leadId },
      ...(earlier[p.id] || []).map(([status, text, days]) => ({ status, text, date: dateIn(-days), by: p.leadId })),
    ];
  });

  // ---------- Personaleinsatz (FA_04) ----------
  const assignments = [];
  const assign = (userId, projectId, workload) => assignments.push({ userId, projectId, workload });

  projects.forEach(p => assign(p.leadId, p.id, 40));
  assign('u-noah', 'p01', 60);
  assign('u-noah', 'p06', 40);

  const byTeam = team => projects.filter(p => p.team === team).map(p => p.id);
  const unassigned = new Set([4, 16, 27, 35]); // bewusst ohne Zuordnung (Testhinweis FA_04)
  const counter = { Elektronik: 0, Mechanik: 0, Software: 0 };
  generated.forEach((id, i) => {
    if (unassigned.has(i)) return;
    const team = TEAMS[i % TEAMS.length];
    const list = byTeam(team);
    const n = counter[team]++;
    const first = list[n % list.length];
    if (i === 9) {               // bewusst überbucht: 80 % + 40 % = 120 %
      assign(id, first, 80);
      assign(id, list[(n + 1) % list.length], 40);
    } else if (n % 3 === 1) {    // einige arbeiten in zwei Projekten
      assign(id, first, 60);
      assign(id, list[(n + 1) % list.length], 40);
    } else {
      assign(id, first, 100);
    }
  });

  // ---------- Arbeitspakete (FA_02, FA_05) ----------
  // who = feste Person ODER Index in die Liste der eingesetzten Mitarbeitenden
  const staffFor = projectId => assignments
    .filter(a => a.projectId === projectId && a.userId !== 'u-noah')
    .map(a => a.userId)
    .filter(uid => users.find(u => u.id === uid).role === 'employee');

  const packageDefs = [
    ['p01', 'Anforderungen mit Kunde klären', 'done', -30, 0],
    ['p01', 'Schaltplan Sensormodul', 'done', -12, 1],
    ['p01', 'Platinenlayout V2', 'in_progress', 6, 'u-noah'],
    ['p01', 'Sensor-Kalibrierung testen', 'open', 14, 'u-noah'],
    ['p01', 'Dokumentation Inbetriebnahme', 'open', 28, 2],
    ['p02', 'SPS-Programm Grundfunktionen', 'done', -20, 0],
    ['p02', 'Visualisierung Bedienpanel', 'in_progress', 5, 1],
    ['p02', 'Not-Aus-Logik prüfen', 'blocked', 2, 2],
    ['p02', 'Inbetriebnahme vor Ort', 'open', 21, 0],
    ['p03', 'Konzept Prüfstand', 'done', -15, 0],
    ['p03', 'Rahmenkonstruktion CAD', 'in_progress', 9, 1],
    ['p03', 'Messtechnik beschaffen', 'open', 18, 2],
    ['p04', 'UI-Entwürfe', 'done', -25, 0],
    ['p04', 'Schnittstelle zum Kunden-ERP', 'blocked', -2, 1],
    ['p04', 'Offline-Modus', 'in_progress', 10, 2],
    ['p04', 'Testphase mit Kunde', 'open', 30, 0],
    ['p05', 'Designvarianten', 'done', -18, 0],
    ['p05', '3D-Druck Prototyp', 'in_progress', 4, 1],
    ['p05', 'Dichtigkeitstest IP67', 'open', 16, 0],
    ['p06', 'Hardware-Auswahl', 'done', -10, 0],
    ['p06', 'Firmware Datenerfassung', 'in_progress', 8, 'u-noah'],
    ['p06', 'Anbindung Webportal', 'open', 24, 1],
    ['p07', 'Lastberechnung', 'done', -22, 0],
    ['p07', 'Getriebe auslegen', 'in_progress', 3, 1],
    ['p07', 'Sicherheitsabnahme vorbereiten', 'open', 20, 2],
    ['p07', 'Prototyp montieren', 'open', 35, 0],
    ['p08', 'Touch-Display evaluieren', 'done', -28, 0],
    ['p08', 'Platine bestücken', 'done', -6, 1],
    ['p08', 'Software Menüführung', 'in_progress', 7, 2],
    ['p09', 'Wärmelastanalyse', 'in_progress', 5, 0],
    ['p09', 'Lüfterregelung entwickeln', 'open', 15, 1],
    ['p09', 'Testlauf Prototyp', 'open', 27, 2],
    ['p10', 'Ladeprotokoll OCPP umsetzen', 'done', -14, 0],
    ['p10', 'Update über Mobilfunk', 'in_progress', 6, 1],
    ['p10', 'Sicherheitsprüfung Firmware', 'blocked', 1, 2],
    ['p10', 'Feldtest', 'open', 32, 0],
  ];

  const packages = packageDefs.map(([projectId, title, status, dueDays, who], i) => {
    const staff = staffFor(projectId);
    const responsibleId = typeof who === 'string' ? who : staff[who % staff.length];
    return { id: 'wp' + String(i + 1).padStart(2, '0'), projectId, title, status, due: dateIn(dueDays), responsibleId };
  });

  // ---------- Änderungsprotokoll mit ein paar früheren Einträgen ----------
  const minutesAgo = m => now - m * 60000;
  const p08Staff = staffFor('p08');
  const log = [
    { id: 'log-s1', rev: 0, ts: minutesAgo(40), userId: 'u-lea', device: 'PC', type: 'report', scope: 'internal', text: 'Statusrapport PRJ-01: Auf Kurs' },
    { id: 'log-s2', rev: 0, ts: minutesAgo(125), userId: 'u-tim', device: 'Tablet', type: 'report', scope: 'internal', text: 'Statusrapport PRJ-04: Stark gefährdet' },
    { id: 'log-s3', rev: 0, ts: minutesAgo(190), userId: 'u-sara', device: 'PC', type: 'change', scope: 'internal', text: 'Einsatz Kim Moser aktualisiert (1 Projekt)' },
    { id: 'log-s4', rev: 0, ts: minutesAgo(300), userId: 'u-jonas', device: 'PC', type: 'costs', scope: 'management', text: 'Kosten PRJ-02 aktualisiert' },
    { id: 'log-s5', rev: 0, ts: minutesAgo(1260), userId: p08Staff[1] || p08Staff[0], device: 'Smartphone', type: 'change', scope: 'internal', text: '«Platine bestücken» (PRJ-08) → Erledigt' },
  ];

  return { schema: SCHEMA_VERSION, rev: 0, resetAt: now, customers, users, projects, packages, assignments, log, permissions: defaultPermissionMatrix() };
}
