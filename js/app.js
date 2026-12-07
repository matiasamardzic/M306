/* =========================================================================
   app.js – Ablaufsteuerung
   Anmeldung, Navigation über Adressen (#/…), Rechteprüfung pro Adresse,
   Klicks und Eingaben → Änderungen im Store, Live-Aktualisierung.
   ========================================================================= */

const SESSION_KEY = 'msf-projektboard:session';
const UI_KEY = 'msf-projektboard:ui';

// Adresse → Ansicht + nötige Berechtigung.
// Auch wer eine Adresse direkt eintippt, wird geprüft (Testhinweis FA_06).
const ROUTES = {
  aufgaben:   { view: 'tasks',    perm: 'view.tasks',    label: 'Meine Aufgaben',   icon: 'check' },
  projekte:   { view: 'projects', perm: 'view.projects', label: 'Meine Projekte',   icon: 'folder' },
  uebersicht: { view: 'overview', perm: 'view.overview', label: 'Übersicht',        icon: 'grid' },
  team:       { view: 'team',     perm: 'view.team',     label: 'Teamansicht',      icon: 'columns' },
  personal:   { view: 'staff',    perm: 'view.staff',    label: 'Personaleinsatz',  icon: 'users' },
  kosten:     { view: 'costs',    perm: 'view.costs',    label: 'Kosten & Prognosen', icon: 'chart' },
  admin:      { view: 'admin',    perm: 'view.admin',    label: 'Rollen & Rechte',  icon: 'shield' },
  kunde:      { view: 'customer', perm: 'view.customer', label: 'Kundenportal',     icon: 'building' },
  board:      { view: 'board',    perm: 'view.board',    label: 'Board-Anzeige',    icon: 'monitor', bare: true },
};
const NAV_ORDER = ['aufgaben', 'projekte', 'uebersicht', 'team', 'personal', 'kosten', 'admin', 'kunde', 'board'];

const App = {
  ui: Object.assign({
    teamFilter: 'Alle', manageProject: null, staffFilter: 'all', staffSearch: '',
    adminSearch: '', costEdit: null, showReq: false,
    overviewFilter: 'all', overviewSearch: '', taskFilter: 'all',
  }, loadUi()),
  dragging: null,         // ID des Arbeitspakets, das gerade gezogen wird
  sigs: new Map(),        // letzter Stand jedes Elements → für den Aufblink-Effekt
  flashRoute: null,
  deniedLogged: null,
  pendingRender: false,
  confirmCallback: null,
  lastRouteId: null,
};

function loadUi() {
  try { return JSON.parse(sessionStorage.getItem(UI_KEY)) || {}; } catch (_) { return {}; }
}
function saveUi() {
  try { sessionStorage.setItem(UI_KEY, JSON.stringify({ showReq: App.ui.showReq })); } catch (_) { /* egal */ }
}

// ---------- Sitzung ----------
// Die Anmeldung gilt pro Fenster (sessionStorage). So kann ein Fenster das Board
// sein und ein anderes das «Handy» von Noah – gleichzeitig.
function currentUser() {
  const id = sessionStorage.getItem(SESSION_KEY);
  return id ? Model.user(Store.get(), id) || null : null;
}
const userName = id => (Model.user(Store.get(), id) || { name: 'System' }).name;

function parseHash() {
  const [key = '', param = null] = location.hash.replace(/^#\/?/, '').split('/');
  return { key: decodeURIComponent(key), param: param ? decodeURIComponent(param) : null };
}

// ---------- Darstellen ----------
function render() {
  const state = Store.get();
  const user = currentUser();
  const root = document.getElementById('app');
  const scrollY = window.scrollY;
  document.body.classList.toggle('show-req', App.ui.showReq);

  if (!user) {
    document.body.dataset.mode = 'login';
    root.innerHTML = Views.login({ state });
    finishRender('login', scrollY);
    return;
  }

  const { key, param } = parseHash();
  if (!ROUTES[key]) {
    location.replace('#/' + ROLES[user.role].start);
    return;
  }

  const route = ROUTES[key];
  let reason = null;
  if (!can(user, route.perm)) {
    reason = `Die Rolle «${ROLES[user.role].label}» darf die Ansicht «${route.label}» nicht öffnen.`;
  } else if (key === 'kunde' && param && !state.projects.some(p => p.id === param && p.customerId === user.customerId)) {
    reason = 'Dieses Projekt gehört nicht zu Ihrem Unternehmen.';   // Testhinweis FA_08
  }

  let content;
  if (reason) {
    content = Views.denied({ reason });
    logDenied(user, route.label + (param ? ` (${param})` : ''));
  } else {
    content = Views[route.view]({ state, user, ui: App.ui, param, routeKey: key });
  }

  const bare = route.bare && !reason;
  document.body.dataset.mode = bare ? 'board' : 'app';
  root.innerHTML = bare ? content : Views.shell(user, key, content);
  finishRender(key + '/' + (param || ''), scrollY);
}

function finishRender(routeId, scrollY) {
  applyFlash(routeId);
  if (App.lastRouteId === routeId) window.scrollTo(0, scrollY);
  App.lastRouteId = routeId;
  applySearchFilters();
  tick();
}

// Geänderte Kacheln/Karten kurz aufleuchten lassen («Live-Effekt»)
function applyFlash(routeId) {
  const ready = App.flashRoute === routeId;
  document.querySelectorAll('[data-key]').forEach(el => {
    const key = el.dataset.key;
    const sig = el.dataset.sig || '';
    if (ready && App.sigs.get(key) !== sig) el.classList.add('flash');
    App.sigs.set(key, sig);
  });
  App.flashRoute = routeId;
}

function applySearchFilters() {
  filterRows('staff', App.ui.staffSearch);
  filterRows('admin', App.ui.adminSearch);
  filterRows('overview', App.ui.overviewSearch);
}
function filterRows(scope, query) {
  const q = (query || '').trim().toLowerCase();
  document.querySelectorAll(`[data-search-scope="${scope}"] [data-search]`).forEach(row => {
    row.hidden = Boolean(q) && !row.dataset.search.includes(q);
  });
}

// Uhr, «vor x s»-Angaben und Sync-Anzeige jede Sekunde nachführen
function tick() {
  const now = new Date();
  document.querySelectorAll('[data-clock="time"]').forEach(el => { el.textContent = now.toLocaleTimeString('de-CH'); });
  document.querySelectorAll('[data-clock="date"]').forEach(el => {
    el.textContent = now.toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  });
  document.querySelectorAll('time[data-ts]').forEach(el => {
    const text = relTime(Number(el.dataset.ts));
    if (el.textContent !== text) el.textContent = text;
  });
  updateSyncIndicator();
}

function updateSyncIndicator() {
  const el = document.getElementById('sync-indicator');
  if (!el) return;
  const server = Store.mode() === 'server';
  const online = Store.online();
  const html = `<i></i><span>${online ? 'Live' : 'Offline'}<span class="hide-sm"> · ${server ? 'WLAN-Sync' : 'Lokal'}</span></span>`;
  if (el.innerHTML !== html) el.innerHTML = html;
  el.className = 'sync ' + (online ? 'sync-ok' : 'sync-off');
  el.title = server
    ? 'Server-Modus: Daten liegen auf dem Demo-Server, alle Geräte im Netzwerk sind synchron.'
    : 'Lokaler Modus: Daten im Browser, alle Fenster dieses Browsers sind synchron.';
}

// Während jemand tippt, nicht neu zeichnen – sonst geht die Eingabe verloren
function isEditing() {
  const a = document.activeElement;
  if (!a || !a.closest || !a.closest('#app')) return false;
  if (a.tagName === 'TEXTAREA' || a.tagName === 'SELECT') return true;
  return a.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit'].includes(a.type);
}

function onStoreChange(info) {
  const user = currentUser();
  if (info.remote) {
    if (info.reset) toast('Testdaten wurden zurückgesetzt', 'info');
    (info.entries || [])
      .filter(e => user && canSeeEntry(user, e))
      .slice(0, 2)
      .forEach(e => toast(`<b>${esc(userName(e.userId))}</b> (${esc(e.device)}): ${esc(e.text)}`, 'live'));
    // Während Tippen oder Ziehen nicht neu zeichnen – wird danach nachgeholt
    if (isEditing() || App.dragging) {
      App.pendingRender = true;
      return;
    }
  }
  render();
}

// ---------- Rückmeldungen ----------
function toast(html, kind = 'info') {
  const box = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast toast-${kind}`;
  el.innerHTML = html;
  box.appendChild(el);
  while (box.children.length > 4) box.firstElementChild.remove();
  const hasButton = Boolean(el.querySelector('button'));   // mit «Rückgängig» etwas länger stehen lassen
  setTimeout(() => { el.classList.add('toast-out'); setTimeout(() => el.remove(), 300); }, hasButton ? 7000 : 4500);
}

function openModal(html) {
  document.getElementById('modal-root').innerHTML =
    `<div class="modal-backdrop" data-action="modal-backdrop"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`;
  const first = document.querySelector('.modal input:not([type=checkbox]), .modal select, .modal button');
  if (first) first.focus();
}
function closeModal() {
  document.getElementById('modal-root').innerHTML = '';
  App.confirmCallback = null;
}
function openConfirm(title, text, yesLabel, onYes) {
  openModal(Views.confirmModal(title, text, yesLabel));
  App.confirmCallback = onYes;
}

// ---------- Speichern mit Protokolleintrag ----------
async function save(change, text, opts = {}) {
  const user = currentUser();
  try {
    await Store.mutate(change, {
      userId: user.id,
      device: detectDevice(),
      text,
      type: opts.type || 'change',
      scope: opts.scope || 'internal',
    });
    if (opts.toast !== false) toast(opts.toast || '✓ Gespeichert – in allen Ansichten sichtbar', 'success');
    return true;
  } catch (err) {
    toast('Speichern fehlgeschlagen: ' + esc(err.message), 'error');
    render();
    return false;
  }
}

// Unerlaubte Aktion: abweisen UND protokollieren (FA_06)
function deny(message, what) {
  toast(esc(message), 'error');
  logDenied(currentUser(), what || message);
  render();
}
function guard(permission) {
  if (can(currentUser(), permission)) return true;
  deny('Keine Berechtigung für diese Aktion.', PERMISSIONS[permission].label);
  return false;
}

function logDenied(user, what) {
  const marker = location.hash + '|' + what;
  if (!user || App.deniedLogged === marker) return;
  App.deniedLogged = marker;
  // Erst nach dem aktuellen Zeichnen speichern
  setTimeout(() => {
    Store.mutate(() => {}, {
      userId: user.id, device: detectDevice(), type: 'denied', scope: 'admin',
      text: `Zugriff abgewiesen: ${what}`,
    }).catch(() => {});
  }, 0);
}

// ---------- Fachliche Aktionen ----------
// Statusänderung mit «Rückgängig» im Hinweis – falsch getippt ist schnell korrigiert (NFA_03)
function setPackageStatus(packageId, status, opts = {}) {
  const state = Store.get();
  const user = currentUser();
  const w = state.packages.find(x => x.id === packageId);
  if (!w || !STATUS[status]) return;
  const p = Model.project(state, w.projectId);
  if (!canEditPackage(user, p, w)) return deny('Du darfst nur eigene Arbeitspakete ändern.', `Status «${w.title}»`);
  if (w.status === status) return;
  const previous = w.status;
  const before = Model.progress(state, p.id).pct;
  const after = Math.round(Model.packagesOf(state, p.id)
    .filter(x => (x.id === packageId ? status : x.status) === 'done').length / Model.packagesOf(state, p.id).length * 100);
  const progressText = before !== after ? ` · ${p.code} ${before}% → <b>${after}%</b>` : '';
  const undoBtn = opts.undo ? '' :
    ` <button class="toast-btn" data-action="undo-status" data-package="${esc(packageId)}" data-status="${previous}">Rückgängig</button>`;
  save(s => {
    const x = s.packages.find(y => y.id === packageId);
    if (x) x.status = status;
  }, `${opts.undo ? 'Rückgängig: ' : ''}«${w.title}» (${p.code}) → ${STATUS[status].label}`,
  { toast: `✓ ${esc(STATUS[status].label)}${progressText}${undoBtn}` });
}

function updatePackageField(packageId, field, value) {
  const state = Store.get();
  const user = currentUser();
  const w = state.packages.find(x => x.id === packageId);
  if (!w) return;
  const p = Model.project(state, w.projectId);
  if (!canManageProject(user, p)) return deny('Nur die Projektleitung darf das ändern.', `Arbeitspaket «${w.title}»`);
  if (field === 'status') return setPackageStatus(packageId, value);
  if (!['responsibleId', 'due'].includes(field) || !value) return render();
  const text = field === 'responsibleId'
    ? `«${w.title}» (${p.code}): verantwortlich ${userName(value)}`
    : `«${w.title}» (${p.code}): fällig ${fmtDate(value)}`;
  save(s => {
    const x = s.packages.find(y => y.id === packageId);
    if (x) x[field] = value;
  }, text);
}

const actions = {
  login(el) {
    sessionStorage.setItem(SESSION_KEY, el.dataset.user);
    App.sigs.clear();
    const target = '#/' + ROLES[currentUser().role].start;
    if (location.hash === target) render(); else location.hash = target;
  },
  logout() {
    sessionStorage.removeItem(SESSION_KEY);
    closeModal();
    history.replaceState(null, '', location.pathname);
    render();
  },
  'toggle-req'() {
    App.ui.showReq = !App.ui.showReq;
    saveUi();
    document.body.classList.toggle('show-req', App.ui.showReq);
    toast(App.ui.showReq ? 'Anforderungs-IDs aus dem Pflichtenheft eingeblendet' : 'Anforderungs-IDs ausgeblendet', 'info');
  },
  'open-board-window'() {
    window.open(location.pathname + '?konto=board#/board', 'msf-board', 'width=1280,height=760');
  },
  'open-phone-window'() {
    window.open(location.pathname + '#/', 'msf-phone', 'width=400,height=820');
  },
  'reset-demo'() {
    openConfirm('Testdaten zurücksetzen?', 'Alle Änderungen gehen verloren, in allen Fenstern und Geräten.', 'Zurücksetzen', async () => {
      await Store.reset();
      App.sigs.clear();
      App.ui.manageProject = null;
      toast('Testdaten zurückgesetzt', 'success');
    });
  },
  'confirm-yes'() {
    const callback = App.confirmCallback;
    closeModal();
    if (callback) callback();
  },
  'modal-close'() { closeModal(); },
  'modal-backdrop'(el, e) { if (e.target === el) closeModal(); },

  'set-status'(el) { setPackageStatus(el.dataset.package, el.dataset.status); },
  'undo-status'(el) {
    const box = el.closest('.toast');
    if (box) box.remove();
    setPackageStatus(el.dataset.package, el.dataset.status, { undo: true });
  },
  'task-filter'(el) { App.ui.taskFilter = el.dataset.filter; render(); },
  'overview-filter'(el) {
    const next = el.dataset.filter;
    App.ui.overviewFilter = App.ui.overviewFilter === next ? 'all' : next;   // zweiter Klick hebt Filter auf
    render();
  },
  // Kachel in der Übersicht → Arbeitspakete dieses Projekts (FA_01 → FA_02)
  'open-project'(el) {
    if (!can(currentUser(), 'view.team')) return;
    App.ui.teamFilter = 'Alle';
    location.hash = '#/team/' + el.dataset.project;
  },
  'manage-select'(el) { App.ui.manageProject = el.dataset.project; render(); },
  'delete-package'(el) {
    const state = Store.get();
    const w = state.packages.find(x => x.id === el.dataset.package);
    if (!w) return;
    const p = Model.project(state, w.projectId);
    if (!canManageProject(currentUser(), p)) return deny('Nur die Projektleitung darf Arbeitspakete löschen.', `Löschen «${w.title}»`);
    openConfirm('Arbeitspaket löschen?', `«${w.title}» wird aus ${p.code} entfernt.`, 'Löschen', () => {
      save(s => { s.packages = s.packages.filter(x => x.id !== w.id); }, `Arbeitspaket «${w.title}» aus ${p.code} gelöscht`);
    });
  },
  'new-project'() {
    if (!guard('edit.project')) return;
    openModal(Views.newProjectModal(Store.get()));
  },
  'edit-staff'(el) {
    if (!guard('edit.staff')) return;
    const state = Store.get();
    openModal(Views.staffModal(state, Model.user(state, el.dataset.user)));
  },
  'staff-filter'(el) { App.ui.staffFilter = el.dataset.filter; render(); },
  'cost-edit'(el) {
    if (!guard('edit.costs')) return;
    App.ui.costEdit = el.dataset.project;
    render();
    const first = document.querySelector('.editing input');
    if (first) first.focus();
  },
  'cost-cancel'() { App.ui.costEdit = null; render(); },
  'new-account'() {
    if (!guard('edit.accounts')) return;
    openModal(Views.accountModal(Store.get()));
  },
};

const changes = {
  'team-filter'(el) {
    App.ui.teamFilter = el.value;
    const state = Store.get();
    const current = Model.project(state, parseHash().param);
    if (current && (el.value === 'Alle' || current.team === el.value)) return render();
    const first = state.projects.find(p => el.value === 'Alle' || p.team === el.value);
    if (first) location.hash = '#/team/' + first.id; else render();
  },
  'team-project'(el) { location.hash = '#/team/' + el.value; },
  'package-status'(el) { setPackageStatus(el.dataset.package, el.value); },
  'package-field'(el) { updatePackageField(el.dataset.package, el.dataset.field, el.value); },
  'toggle-release'(el) {
    const state = Store.get();
    const p = Model.project(state, el.dataset.project);
    const user = currentUser();
    if (!canManageProject(user, p) || !can(user, 'edit.release')) return deny('Nur die Projektleitung darf freigeben.', `Kundenfreigabe ${p ? p.code : ''}`);
    const on = el.checked;
    save(s => { Model.project(s, p.id).customerRelease = on; },
      `${p.code} für Kunde ${on ? 'freigegeben' : 'gesperrt'}`,
      { toast: on ? '✓ Freigegeben – der Kunde sieht das Projekt jetzt' : '✓ Freigabe entzogen' });
  },
  'account-role'(el) { accountRoleChanged(el.form); },
  // FA_06: Admin passt die Berechtigungsmatrix an – wirkt sofort in allen Fenstern
  'toggle-permission'(el) {
    if (!guard('edit.permissions')) return;
    const { perm, role } = el.dataset;
    if (!PERMISSIONS[perm] || !ROLES[role] || lockedCell(perm, role) !== null) return render();
    const on = el.checked;
    save(s => {
      if (!s.permissions) s.permissions = defaultPermissionMatrix();
      const list = (s.permissions[perm] || []).filter(r => r !== role);
      if (on) list.push(role);
      s.permissions[perm] = list;
    }, `Berechtigung «${PERMISSIONS[perm].label}» für ${ROLES[role].label} ${on ? 'erteilt' : 'entzogen'}`,
    { scope: 'admin', toast: `✓ ${esc(ROLES[role].label)}: «${esc(PERMISSIONS[perm].label)}» ${on ? 'erlaubt' : 'entzogen'}` });
  },
  'role-change'(el) {
    if (!guard('edit.roles')) return;
    const state = Store.get();
    const person = Model.user(state, el.dataset.user);
    const role = el.value;
    if (!person || person.id === currentUser().id || !INTERNAL_ROLES.includes(role)) return render();
    save(s => { Model.user(s, person.id).role = role; },
      `Rolle ${person.name}: ${ROLES[role].label}`, { scope: 'admin' });
  },
};

// Kundenkonto braucht eine Firma, alle anderen eine Abteilung
function accountRoleChanged(form) {
  const isCustomer = form.querySelector('[name="role"]').value === 'customer';
  form.querySelector('[data-when="customer"]').hidden = !isCustomer;
  form.querySelector('[data-when="internal"]').hidden = isCustomer;
}

const submits = {
  report(form, data) {
    const state = Store.get();
    const user = currentUser();
    const p = Model.project(state, form.dataset.project);
    if (!canManageProject(user, p)) return deny('Nur die Projektleitung darf rapportieren.', `Statusrapport ${p ? p.code : ''}`);
    const status = data.get('status');
    const text = String(data.get('text') || '').trim();
    if (!AMPEL[status] || !text) return;
    save(s => {
      const x = Model.project(s, p.id);
      // Verlauf: neuester Rapport zuoberst, höchstens 10 behalten (vor dem Überschreiben lesen)
      const previous = Model.reportHistory(x);
      x.status = status;
      x.report = { text, date: Model.today(), by: user.id };
      x.reportHistory = [{ status, text, date: Model.today(), by: user.id, ts: Date.now() }, ...previous].slice(0, 10);
    }, `Statusrapport ${p.code}: ${AMPEL[status].label}`, { type: 'report' });
  },
  'add-package'(form, data) {
    const state = Store.get();
    const p = Model.project(state, form.dataset.project);
    if (!canManageProject(currentUser(), p)) return deny('Nur die Projektleitung darf Arbeitspakete anlegen.', `Neues Arbeitspaket in ${p ? p.code : ''}`);
    const title = String(data.get('title') || '').trim();
    const responsibleId = data.get('responsibleId');
    const due = data.get('due');
    if (!title || !responsibleId || !due) return;
    const id = Model.uid('wp');
    save(s => { s.packages.push({ id, projectId: p.id, title, status: 'open', due, responsibleId }); },
      `Neues Arbeitspaket «${title}» in ${p.code}`);
  },
  'create-project'(form, data) {
    if (!guard('edit.project')) return;
    const user = currentUser();
    const name = String(data.get('name') || '').trim();
    const customerId = data.get('customerId');
    const team = TEAMS.includes(data.get('team')) ? data.get('team') : TEAMS[0];
    if (!name) return;
    const id = Model.uid('p');
    const code = Model.nextProjectCode(Store.get());
    closeModal();
    App.ui.manageProject = id;
    save(s => {
      s.projects.push({
        id, code: Model.nextProjectCode(s), name, customerId, team, leadId: user.id, status: 'green',
        report: { text: 'Projekt neu erfasst.', date: Model.today(), by: user.id },
        reportHistory: [{ status: 'green', text: 'Projekt neu erfasst.', date: Model.today(), by: user.id }],
        costs: { budget: 0, actual: 0, forecast: 0 },
        customerRelease: false,
      });
      s.assignments.push({ userId: user.id, projectId: id, workload: 20 });
    }, `Neues Projekt ${code} «${name}» erfasst`);
  },
  'save-staff'(form, data) {
    if (!guard('edit.staff')) return;
    const state = Store.get();
    const person = Model.user(state, form.dataset.user);
    const next = state.projects
      .filter(p => data.get('p:' + p.id))
      .map(p => ({ userId: person.id, projectId: p.id, workload: Number(data.get('w:' + p.id)) || 40 }));
    closeModal();
    save(s => {
      s.assignments = s.assignments.filter(a => a.userId !== person.id).concat(next);
    }, `Einsatz ${person.name} aktualisiert (${next.length} Projekt${next.length === 1 ? '' : 'e'})`);
  },
  // FA_06: neues Konto anlegen (erscheint als Testkonto auf der Anmeldeseite)
  'create-account'(form, data) {
    if (!guard('edit.accounts')) return;
    const state = Store.get();
    const name = String(data.get('name') || '').trim().replace(/\s+/g, ' ');
    const role = data.get('role');
    if (!name || !ACCOUNT_ROLES.includes(role)) return;
    if (state.users.some(u => u.name.toLowerCase() === name.toLowerCase())) {
      return toast('Ein Konto mit diesem Namen gibt es schon.', 'error');
    }
    const customer = role === 'customer' ? Model.customer(state, data.get('customerId')) : null;
    if (role === 'customer' && !customer) return toast('Bitte einen Kunden wählen.', 'error');
    const department = customer ? customer.name : String(data.get('department') || '').trim() || 'Informatik';
    const account = {
      id: Model.uid('u'), name, role, department,
      testAccount: data.get('testAccount') === 'on',
      ...(customer ? { customerId: customer.id } : {}),
    };
    closeModal();
    save(s => { s.users.push(account); },
      `Konto ${name} erstellt (${ROLES[role].label})`,
      { scope: 'admin', toast: `✓ Konto «${esc(name)}» erstellt${account.testAccount ? ' – auf der Anmeldeseite wählbar' : ''}` });
  },
  'save-costs'(form, data) {
    if (!guard('edit.costs')) return;
    const p = Model.project(Store.get(), form.dataset.project);
    const values = {};
    for (const key of ['budget', 'actual', 'forecast']) {
      const n = Number(data.get(key));
      if (!Number.isFinite(n) || n < 0) return toast('Bitte gültige Beträge eingeben.', 'error');
      values[key] = Math.round(n);
    }
    App.ui.costEdit = null;
    save(s => { Model.project(s, p.id).costs = values; }, `Kosten ${p.code} aktualisiert`, { scope: 'management', type: 'costs' });
  },
};

const inputs = {
  'staff-search'(el) { App.ui.staffSearch = el.value; applySearchFilters(); },
  'admin-search'(el) { App.ui.adminSearch = el.value; applySearchFilters(); },
  'overview-search'(el) { App.ui.overviewSearch = el.value; applySearchFilters(); },
};

// ---------- Drag & Drop in der Teamansicht (FA_02 / FA_05) ----------
// Nur Karten, die man bearbeiten darf, sind ziehbar. Der Drop läuft über
// setPackageStatus() und damit über dieselbe Rechteprüfung wie das Auswahlfeld.
function bindDragAndDrop() {
  const clearTargets = () => document.querySelectorAll('.drop-target').forEach(c => c.classList.remove('drop-target'));
  document.addEventListener('dragstart', e => {
    const card = e.target.closest && e.target.closest('.kanban-card[draggable="true"]');
    if (!card) return;
    App.dragging = card.dataset.package;
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', card.dataset.package);   // Firefox braucht Daten
    card.classList.add('dragging');
    document.body.classList.add('is-dragging');
  });
  document.addEventListener('dragover', e => {
    const col = App.dragging && e.target.closest && e.target.closest('[data-drop-status]');
    if (!col) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!col.classList.contains('drop-target')) { clearTargets(); col.classList.add('drop-target'); }
  });
  document.addEventListener('drop', e => {
    const col = App.dragging && e.target.closest && e.target.closest('[data-drop-status]');
    if (!col) return;
    e.preventDefault();
    const id = App.dragging;
    App.dragging = null;
    clearTargets();
    document.body.classList.remove('is-dragging');
    setPackageStatus(id, col.dataset.dropStatus);
  });
  document.addEventListener('dragend', () => {
    App.dragging = null;
    clearTargets();
    document.body.classList.remove('is-dragging');
    document.querySelectorAll('.kanban-card.dragging').forEach(c => c.classList.remove('dragging'));
    if (App.pendingRender) { App.pendingRender = false; render(); }
  });
}

// ---------- Ereignisse an einer Stelle einsammeln ----------
function bindEvents() {
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-action]');
    if (!el || !actions[el.dataset.action]) return;
    if (el.dataset.action !== 'modal-backdrop') e.preventDefault();
    actions[el.dataset.action](el, e);
  });
  document.addEventListener('change', e => {
    const el = e.target.closest('[data-change]');
    if (el && changes[el.dataset.change]) changes[el.dataset.change](el, e);
  });
  document.addEventListener('input', e => {
    const el = e.target.closest('[data-input]');
    if (el && inputs[el.dataset.input]) inputs[el.dataset.input](el, e);
  });
  document.addEventListener('submit', e => {
    const form = e.target.closest('form[data-submit]');
    if (!form || !submits[form.dataset.submit]) return;
    e.preventDefault();
    submits[form.dataset.submit](form, new FormData(form));
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
  });
  // Verschobenes Neuzeichnen nachholen, sobald niemand mehr tippt
  document.addEventListener('focusout', () => {
    setTimeout(() => {
      if (App.pendingRender && !isEditing()) {
        App.pendingRender = false;
        render();
      }
    }, 60);
  });
  window.addEventListener('hashchange', () => {
    App.deniedLogged = null;
    App.ui.costEdit = null;
    closeModal();
    render();
  });
}

// ---------- Start ----------
async function start() {
  try {
    await Store.init();
  } catch (err) {
    document.getElementById('app').innerHTML = `<p style="padding:24px">Start fehlgeschlagen: ${esc(err.message)}</p>`;
    return;
  }
  // Board-Fenster meldet sich automatisch mit dem Board-Konto an (nur Leserechte)
  if (new URLSearchParams(location.search).get('konto') === 'board' && !sessionStorage.getItem(SESSION_KEY)) {
    sessionStorage.setItem(SESSION_KEY, 'u-board');
  }
  Store.onChange(onStoreChange);
  bindEvents();
  bindDragAndDrop();
  render();
  setInterval(tick, 1000);
}

start();
