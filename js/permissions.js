/* =========================================================================
   permissions.js – Rollen und Berechtigungen (FA_06)
   Eine zentrale Tabelle legt fest, welche Rolle was darf.
   Navigation, Routen UND jede einzelne Aktion prüfen gegen diese Tabelle.
   ========================================================================= */

const ROLES = {
  employee:     { label: 'Projektmitarbeiter/in', short: 'Mitarbeit',      start: 'aufgaben', summary: 'Eigene Arbeitspakete aktualisieren, Übersicht und Teamansicht lesen' },
  project_lead: { label: 'Projektleiter/in',      short: 'Projektleitung', start: 'projekte', summary: 'Projekte, Arbeitspakete, Statusrapport und Kundenfreigabe pflegen' },
  hr:           { label: 'Personalbüro',          short: 'Personal',       start: 'personal', summary: 'Mitarbeitende den Projekten zuordnen' },
  management:   { label: 'Geschäftsleitung',      short: 'GL',             start: 'kosten',   summary: 'Kosten und Prognosen (vertraulich), alle Ansichten lesen' },
  admin:        { label: 'Administration',        short: 'Admin',          start: 'admin',    summary: 'Rollen zuweisen und Zugriffsprotokoll prüfen' },
  board:        { label: 'Board-Konto',           short: 'Board',          start: 'board',    summary: 'Nur lesen – Anzeige im Aufenthaltsraum' },
  superuser:    { label: 'Vollzugriff (Test)',    short: 'Alle',           start: 'uebersicht', summary: 'Sieht und bearbeitet alle internen Bereiche – nur für Tests und Demo' },
  customer:     { label: 'Kunde (extern)',        short: 'Kunde',          start: 'kunde',    summary: 'Nur freigegebene Infos der eigenen Projekte' },
};

// Diese Rollen kann die Administration internen Personen zuweisen
const INTERNAL_ROLES = ['employee', 'project_lead', 'hr', 'management', 'admin', 'superuser'];
// Alle Rollen, die beim Erstellen eines Kontos wählbar sind
const ACCOUNT_ROLES = [...INTERNAL_ROLES, 'board', 'customer'];

// Berechtigungsmatrix: Funktion → erlaubte Rollen
const PERMISSIONS = {
  'view.overview':          { label: 'Projektübersicht lesen',              req: 'FA_01', roles: ['employee', 'project_lead', 'hr', 'management', 'admin', 'board', 'superuser'] },
  'view.board':             { label: 'Board-Anzeige Aufenthaltsraum',       req: 'FA_01', roles: ['employee', 'project_lead', 'hr', 'management', 'admin', 'board', 'superuser'] },
  'view.team':              { label: 'Teamansicht (Arbeitspakete) lesen',   req: 'FA_02', roles: ['employee', 'project_lead', 'management', 'board', 'superuser'] },
  'view.tasks':             { label: 'Meine Aufgaben und Einsätze',         req: 'FA_05', roles: ['employee', 'project_lead', 'hr', 'management', 'admin', 'superuser'] },
  'edit.ownPackageStatus':  { label: 'Status eigener Arbeitspakete ändern', req: 'FA_05', roles: ['employee', 'project_lead', 'hr', 'management', 'admin', 'superuser'] },
  'view.projects':          { label: 'Eigene Projekte verwalten',           req: 'FA_05', roles: ['project_lead', 'superuser'] },
  'edit.project':           { label: 'Projekte und Arbeitspakete erfassen', req: 'FA_05', roles: ['project_lead', 'superuser'] },
  'edit.release':           { label: 'Kundenfreigabe erteilen',             req: 'FA_08', roles: ['project_lead', 'superuser'] },
  'view.staff':             { label: 'Personaleinsatz lesen',               req: 'FA_04', roles: ['hr', 'management', 'superuser'] },
  'edit.staff':             { label: 'Mitarbeitende zuordnen',              req: 'FA_04', roles: ['hr', 'superuser'] },
  'view.costs':             { label: 'Kosten und Prognosen lesen',          req: 'FA_03', roles: ['management', 'superuser'] },
  'edit.costs':             { label: 'Kosten und Prognosen erfassen',       req: 'FA_03', roles: ['management', 'superuser'] },
  'view.admin':             { label: 'Rollenverwaltung öffnen',             req: 'FA_06', roles: ['admin', 'superuser'] },
  'edit.roles':             { label: 'Rollen zuweisen',                     req: 'FA_06', roles: ['admin', 'superuser'] },
  'edit.permissions':       { label: 'Berechtigungsmatrix anpassen',        req: 'FA_06', roles: ['admin', 'superuser'] },
  'edit.accounts':          { label: 'Konten erstellen',                    req: 'FA_06', roles: ['admin', 'superuser'] },
  'edit.allProjects':       { label: 'Alle Projekte bearbeiten (nicht nur eigene)', req: 'FA_05', roles: ['superuser'] },
  'view.customer':          { label: 'Kundenportal (nur Freigegebenes)',    req: 'FA_08', roles: ['customer'] },
};

// Die Matrix ist anpassbar (Admin). Die aktuelle Fassung liegt im Datenbestand,
// PERMISSIONS oben ist nur die Grundeinstellung beim Zurücksetzen.
const defaultPermissionMatrix = () =>
  Object.fromEntries(Object.entries(PERMISSIONS).map(([key, rule]) => [key, [...rule.roles]]));

function rolesFor(permission) {
  const live = typeof Store !== 'undefined' && Store.get() && Store.get().permissions;
  if (live && Array.isArray(live[permission])) return live[permission];
  return PERMISSIONS[permission] ? PERMISSIONS[permission].roles : [];
}

function can(user, permission) {
  return Boolean(user && PERMISSIONS[permission] && rolesFor(permission).includes(user.role));
}

// Diese Zellen der Matrix sind fest, damit sich niemand aussperrt und
// Kunden nie interne Daten sehen (FA_08). Rückgabe: true/false = fest, null = frei
function lockedCell(permission, role) {
  if (permission === 'view.customer') return role === 'customer';
  if (role === 'customer') return false;
  if (role === 'superuser') return true;
  if (role === 'admin' && ['view.admin', 'edit.roles', 'edit.permissions', 'edit.accounts'].includes(permission)) return true;
  if (permission === 'edit.allProjects') return false;
  return null;
}

// Projektleitende dürfen nur IHRE Projekte bearbeiten
function canManageProject(user, project) {
  return Boolean(project) && can(user, 'edit.project') && (project.leadId === user.id || can(user, 'edit.allProjects'));
}

// Mitarbeitende dürfen nur den Status IHRER Arbeitspakete ändern
function canEditPackage(user, project, pkg) {
  if (canManageProject(user, project)) return true;
  return can(user, 'edit.ownPackageStatus') && pkg.responsibleId === user.id;
}

// Wer darf welchen Eintrag im Änderungsprotokoll sehen?
// Kostenänderungen nur GL, Rechte-/Zugriffsthemen nur Admin und GL.
function canSeeEntry(user, entry) {
  if (!user || user.role === 'customer') return false;
  if (entry.scope === 'management') return can(user, 'view.costs');
  if (entry.scope === 'admin') return ['admin', 'management', 'superuser'].includes(user.role);
  return true;
}
