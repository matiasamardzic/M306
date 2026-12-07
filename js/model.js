/* =========================================================================
   model.js – Grundbegriffe und Hilfsfunktionen
   Status, Ampel und Teams sind hier EINMAL definiert und werden von allen
   Ansichten verwendet. So gibt es keine widersprüchlichen Kopien.
   ========================================================================= */

// Status eines Arbeitspakets (FA_02, FA_05)
const STATUS = {
  open:        { label: 'Offen',     cls: 'st-open' },
  in_progress: { label: 'In Arbeit', cls: 'st-progress' },
  blocked:     { label: 'Blockiert', cls: 'st-blocked' },
  done:        { label: 'Erledigt',  cls: 'st-done' },
};
const STATUS_ORDER = ['open', 'in_progress', 'blocked', 'done'];

// Projekt-Ampel – gleiche Legende wie im Projektstatusbericht
const AMPEL = {
  green:  { label: 'Auf Kurs',        cls: 'amp-green' },
  yellow: { label: 'Gefährdet',       cls: 'amp-yellow' },
  red:    { label: 'Stark gefährdet', cls: 'amp-red' },
};

const TEAMS = ['Elektronik', 'Mechanik', 'Software'];

const Model = {
  user: (s, id) => s.users.find(u => u.id === id),
  project: (s, id) => s.projects.find(p => p.id === id),
  customer: (s, id) => s.customers.find(c => c.id === id),
  packagesOf: (s, projectId) => s.packages.filter(w => w.projectId === projectId),

  // Fortschritt wird aus den Arbeitspaketen BERECHNET, nicht von Hand gepflegt
  progress(s, projectId) {
    const list = Model.packagesOf(s, projectId);
    const done = list.filter(w => w.status === 'done').length;
    return { done, total: list.length, pct: list.length ? Math.round((done / list.length) * 100) : 0 };
  },

  // Statusrapporte, neuester zuerst. Ältere Daten ohne Verlauf: nur der aktuelle Rapport
  reportHistory(p) {
    if (Array.isArray(p.reportHistory) && p.reportHistory.length) return p.reportHistory;
    return p.report ? [{ status: p.status, ...p.report }] : [];
  },

  assignmentsOf: (s, userId) => s.assignments.filter(a => a.userId === userId),
  workloadOf: (s, userId) => Model.assignmentsOf(s, userId).reduce((sum, a) => sum + a.workload, 0),
  staffOf: (s, projectId) => s.assignments
    .filter(a => a.projectId === projectId)
    .map(a => Model.user(s, a.userId))
    .filter(Boolean),
  internalStaff: s => s.users.filter(u => !['board', 'customer', 'superuser'].includes(u.role)),

  nextProjectCode(s) {
    const numbers = s.projects.map(p => parseInt(String(p.code).replace(/\D/g, ''), 10) || 0);
    return 'PRJ-' + String(Math.max(0, ...numbers) + 1).padStart(2, '0');
  },

  uid: prefix => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,

  // Datum lokal als JJJJ-MM-TT (nicht UTC, sonst falscher Tag kurz nach Mitternacht)
  isoDate(date = new Date()) {
    const pad = n => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  },
  today: () => Model.isoDate(new Date()),
  daysFromToday: days => Model.isoDate(new Date(Date.now() + days * 86400000)),
};

// Grobe Geräteerkennung für das Änderungsprotokoll (zeigt FA_07: Handy, Tablet, PC)
function detectDevice() {
  const width = Math.min(window.innerWidth || 9999, (window.screen && window.screen.width) || 9999);
  const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if (width < 700) return 'Smartphone';
  if (touch && width < 1300) return 'Tablet';
  return 'PC';
}
