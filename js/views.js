/* =========================================================================
   views.js – Alle Ansichten als HTML-Vorlagen
   Jede Ansicht ist eine Funktion: Daten rein → HTML raus.
   Keine Ansicht speichert selbst etwas; Änderungen laufen immer über app.js.
   ========================================================================= */

// ---------- Hilfsfunktionen für die Darstellung ----------
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtNumber = n => Math.round(Math.abs(Number(n) || 0)).toLocaleString('de-CH');
const fmtCHF = n => `CHF ${(Number(n) || 0) < 0 ? '−' : ''}${fmtNumber(n)}`;
const fmtSignedCHF = n => `${n > 0 ? '+' : n < 0 ? '−' : '±'} CHF ${fmtNumber(n)}`;
const fmtDate = iso => { if (!iso) return '–'; const [y, m, d] = iso.split('-'); return `${d}.${m}.${y}`; };
const fmtDateShort = iso => { if (!iso) return '–'; const [, m, d] = iso.split('-'); return `${d}.${m}.`; };
const isOverdue = w => w.status !== 'done' && w.due < Model.today();
// «fällig in 3 Tagen» / «2 Tage überfällig» – sagt mehr als ein nacktes Datum
function dueText(w) {
  if (w.status === 'done') return `Fällig ${fmtDate(w.due)}`;
  const days = Math.round((new Date(w.due + 'T00:00') - new Date(Model.today() + 'T00:00')) / 86400000);
  if (days < 0) return `${-days} Tag${days === -1 ? '' : 'e'} überfällig · ${fmtDate(w.due)}`;
  if (days === 0) return `Heute fällig`;
  if (days === 1) return `Morgen fällig`;
  return `Fällig in ${days} Tagen · ${fmtDate(w.due)}`;
}
const isDueSoon = w => w.status !== 'done' && !isOverdue(w) && w.due <= Model.daysFromToday(3);
const byName = (a, b) => a.name.localeCompare(b.name, 'de');

function relTime(ts) {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 10) return 'gerade eben';
  if (s < 60) return `vor ${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `vor ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `vor ${h} h`;
  const d = Math.round(h / 24);
  return `vor ${d} Tag${d > 1 ? 'en' : ''}`;
}
const timeTag = ts => `<time data-ts="${ts}">${relTime(ts)}</time>`;

function hue(text) {
  let h = 0;
  for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}
const initials = name => String(name).split(/\s+/).filter(Boolean).map(part => part[0]).slice(0, 2).join('').toUpperCase();
const avatar = (user, size = '') => user
  ? `<span class="avatar ${size}" style="--h:${hue(user.id)}" title="${esc(user.name)}">${esc(initials(user.name))}</span>`
  : `<span class="avatar ${size} avatar-empty">?</span>`;

// Anforderungs-ID aus dem Pflichtenheft (über den FA-Knopf ein-/ausblendbar)
const req = (...ids) => `<span class="req" title="Anforderung im Pflichtenheft">${ids.join(' · ')}</span>`;

const ampelPill = status => `<span class="ampel ${AMPEL[status].cls}"><i></i>${AMPEL[status].label}</span>`;
const statusPill = st => `<span class="status ${STATUS[st].cls}">${STATUS[st].label}</span>`;
const progressBar = (p, withLabel = true) => `
  <div class="progress" role="progressbar" aria-valuenow="${p.pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${p.pct}%"></span></div>
  ${withLabel ? `<div class="progress-label"><b>${p.pct}%</b> · ${p.done}/${p.total} Arbeitspakete erledigt</div>` : ''}`;
const kpi = (label, value, mod = '') => `<div class="kpi ${mod}"><div class="kpi-value">${value}</div><div class="kpi-label">${label}</div></div>`;
const emptyState = text => `<div class="empty-state card">${esc(text)}</div>`;

function pageHeader(title, subtitle, reqIds = [], actions = '') {
  return `
  <header class="page-header">
    <div>
      <h1>${esc(title)} ${reqIds.length ? req(...reqIds) : ''}</h1>
      ${subtitle ? `<p class="subtitle">${subtitle}</p>` : ''}
    </div>
    ${actions ? `<div class="page-actions">${actions}</div>` : ''}
  </header>`;
}

// ---------- Icons (einfache Strich-Icons als SVG) ----------
const ICON_PATHS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  monitor: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  columns: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
  check: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 20a6.5 6.5 0 0 0-3-5.5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-8M21 20H3"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.4-8 9-4.6-.6-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
  building: '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10 21v-3h4v3"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l-5-5 5-5M5 12h11"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="8" cy="8" r="1.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  phone: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.7-4.4L4 8M4 4v4h4M4 13a8 8 0 0 0 14.7 4.4L20 16M20 20v-4h-4"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
};
const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;

// ---------- Wiederverwendbare Bausteine ----------
function activityFeed(state, user, limit = 8) {
  const entries = state.log.filter(e => canSeeEntry(user, e)).slice(0, limit);
  if (!entries.length) return '<p class="muted">Noch keine Änderungen.</p>';
  return `<ul class="feed">${entries.map(e => {
    const u = Model.user(state, e.userId);
    return `
      <li data-key="feed:${e.id}" data-sig="1">
        ${avatar(u, 'sm')}
        <div>
          <div class="feed-text">${esc(e.text)}</div>
          <div class="feed-meta">${esc(u ? u.name : 'System')} · ${esc(e.device)} · ${timeTag(e.ts)}</div>
        </div>
      </li>`;
  }).join('')}</ul>`;
}

function projectTile(state, p, clickable = false) {
  const pr = Model.progress(state, p.id);
  const lead = Model.user(state, p.leadId);
  const cust = Model.customer(state, p.customerId);
  const search = esc([p.code, p.name, cust ? cust.name : '', p.team, lead ? lead.name : ''].join(' ').toLowerCase());
  const link = clickable
    ? `href="#/team/${p.id}" data-action="open-project" data-project="${p.id}" title="Arbeitspakete von ${esc(p.code)} öffnen"`
    : '';
  const tag = clickable ? 'a' : 'article';
  return `
  <${tag} class="card tile ${clickable ? 'tile-link' : ''}" ${link} data-search="${search}" data-key="tile:${p.id}" data-sig="${p.status}|${pr.done}/${pr.total}|${esc(p.report.text)}">
    <div class="tile-top"><span class="code">${esc(p.code)}</span>${ampelPill(p.status)}</div>
    <h3>${esc(p.name)}</h3>
    <div class="tile-meta">${esc(cust ? cust.name : '')} · Team ${esc(p.team)}</div>
    ${progressBar(pr)}
    <p class="tile-report">«${esc(p.report.text)}»</p>
    <div class="tile-foot">${avatar(lead, 'sm')}<span>${esc(lead ? lead.name : '–')}</span><span class="muted">Rapport ${fmtDateShort(p.report.date)}</span></div>
  </${tag}>`;
}

// Statusrapport-Verlauf als Zeitleiste; markiert, wenn die Ampel gewechselt hat (FA_05)
function reportTimeline(state, list) {
  return `<ol class="report-timeline">${list.map((r, i) => {
    const older = list[i + 1];
    const changed = older && older.status !== r.status;
    const author = Model.user(state, r.by);
    return `
    <li class="rt-item">
      <span class="rt-dot ${AMPEL[r.status].cls}"></span>
      <div>
        <div class="rt-meta"><b>${fmtDate(r.date)}</b> · ${esc(author ? author.name : '–')}${changed ? ` · <span class="rt-change">Ampel ${esc(AMPEL[older.status].label)} → ${esc(AMPEL[r.status].label)}</span>` : ''}</div>
        <div class="rt-text">«${esc(r.text)}»</div>
      </div>
    </li>`;
  }).join('')}</ol>`;
}

// Aktueller Rapport gross, frühere aufklappbar
function reportCard(state, p) {
  const [current, ...older] = Model.reportHistory(state.projects.find(x => x.id === p.id) || p);
  if (!current) return '';
  const author = Model.user(state, current.by);
  return `
  <section class="card report-card" data-key="report:${p.id}" data-sig="${esc(current.date + current.text + p.status)}">
    <div class="report-head">
      <h2>Statusrapport ${req('FA_05')}</h2>
      ${ampelPill(p.status)}
    </div>
    <p class="report-text">«${esc(current.text)}»</p>
    <div class="muted small">${fmtDate(current.date)} · ${esc(author ? author.name : '–')}</div>
    ${older.length ? `<details class="report-older"><summary>Frühere Rapporte (${older.length})</summary>${reportTimeline(state, older)}</details>` : ''}
  </section>`;
}

function kanbanCard(state, user, project, w) {
  const resp = Model.user(state, w.responsibleId);
  const editable = canEditPackage(user, project, w);
  return `
  <article class="kanban-card kc-${w.status} ${editable ? 'kc-draggable' : ''}" ${editable ? 'draggable="true"' : ''} data-package="${w.id}" data-key="wp:${w.id}" data-sig="${w.status}|${w.responsibleId}|${w.due}"${editable ? ' title="Ziehen, um den Status zu ändern"' : ''}>
    <div class="kc-title">${esc(w.title)}</div>
    <div class="kc-meta">${avatar(resp, 'sm')}<span>${esc(resp ? resp.name : 'nicht zugewiesen')}</span></div>
    <div class="kc-foot">
      <span class="${isOverdue(w) ? 'overdue' : isDueSoon(w) ? 'due-soon' : 'muted'}">${dueText(w)}</span>
      ${editable ? `<select class="select-sm" data-change="package-status" data-package="${w.id}" aria-label="Status ändern">
        ${STATUS_ORDER.map(s => `<option value="${s}" ${s === w.status ? 'selected' : ''}>${STATUS[s].label}</option>`).join('')}
      </select>` : ''}
    </div>
  </article>`;
}

// =========================================================================
const Views = {

  // ---------- Rahmen: Kopfzeile + Navigation ----------
  shell(user, activeKey, content) {
    const items = NAV_ORDER.filter(key => can(user, ROUTES[key].perm)).map(key => {
      const r = ROUTES[key];
      const openMine = key === 'aufgaben'
        ? Store.get().packages.filter(w => w.responsibleId === user.id && w.status !== 'done').length : 0;
      const badge = openMine ? `<b class="nav-badge" title="${openMine} offene Arbeitspakete">${openMine}</b>` : '';
      return `<a class="nav-item ${key === activeKey ? 'active' : ''}" href="#/${key}">${icon(r.icon)}<span>${r.label}</span>${badge}</a>`;
    }).join('');
    return `
    <header class="topbar">
      <a class="brand" href="#/"><span class="logo">MSF</span><span class="brand-text">Projektboard</span></a>
      <span class="badge hide-sm">Prototyp V1.0</span>
      <span class="badge badge-warn hide-sm">Testdaten</span>
      <span class="spacer"></span>
      <span class="sync" id="sync-indicator"></span>
      <button class="icon-btn req-toggle" data-action="toggle-req" title="Anforderungs-IDs aus dem Pflichtenheft ein-/ausblenden">${icon('tag')}<span class="hide-sm">FA</span></button>
      <div class="user-chip">
        ${avatar(user, 'sm')}
        <div class="hide-sm"><div class="user-name">${esc(user.name)}</div><div class="user-role">${esc(ROLES[user.role].label)}</div></div>
      </div>
      <button class="icon-btn" data-action="logout" title="Abmelden">${icon('logout')}</button>
    </header>
    <div class="layout">
      <nav class="sidenav" aria-label="Hauptnavigation">
        ${items}
        <div class="nav-footer"><button class="btn btn-ghost btn-sm" data-action="reset-demo">${icon('refresh')} Testdaten zurücksetzen</button></div>
      </nav>
      <main class="main">${content}</main>
    </div>`;
  },

  // ---------- Anmeldung mit Testkonten (FA_06) ----------
  login({ state }) {
    const accounts = state.users.filter(u => u.testAccount);
    const card = u => `
      <button class="account-card" data-action="login" data-user="${u.id}">
        ${avatar(u, 'lg')}
        <span class="account-body">
          <span class="account-role">${esc(ROLES[u.role].label)}</span>
          <span class="account-name">${esc(u.name)}${u.role === 'customer' ? ` · ${esc(u.department)}` : ''}</span>
          <span class="account-desc">${esc(ROLES[u.role].summary)}</span>
        </span>
      </button>`;
    const modeText = Store.mode() === 'server'
      ? '<b>Server-Modus:</b> Alle Geräte im selben Netzwerk sehen live dieselben Daten.'
      : '<b>Lokaler Modus:</b> Änderungen erscheinen sofort in allen Fenstern dieses Browsers.';
    return `
    <div class="login-screen">
      <div class="login-inner">
        <section class="login-hero">
          <div class="login-brand">
            <span class="logo">MSF</span>
            <div><div class="login-company">MSF Informatik</div><h1>Projektboard</h1></div>
          </div>
          <div class="login-badges"><span class="badge">Prototyp V1.0</span><span class="badge badge-warn">Testdaten</span>${req('FA_06')}</div>
          <p class="login-intro">Wähle ein Testkonto. Jede Rolle sieht nur das, was sie gemäss Pflichtenheft sehen darf.</p>
        </section>

        <h2 class="section-title">Interne Konten</h2>
        <div class="account-grid">${accounts.filter(u => u.role !== 'customer').map(card).join('')}</div>

        <h2 class="section-title">Externe Auftraggeber ${req('FA_08')}</h2>
        <div class="account-grid">${accounts.filter(u => u.role === 'customer').map(card).join('')}</div>

        <section class="card demo-tools">
          <div>
            <h2>Demo-Setup</h2>
            <p class="muted">${modeText}</p>
          </div>
          <div class="demo-buttons">
            <button class="btn" data-action="open-board-window">${icon('monitor')} Board-Fenster öffnen</button>
            <button class="btn" data-action="open-phone-window">${icon('phone')} Handy-Fenster öffnen</button>
            <button class="btn" data-action="toggle-req">${icon('tag')} FA-IDs</button>
            <button class="btn btn-ghost" data-action="reset-demo">${icon('refresh')} Testdaten zurücksetzen</button>
          </div>
        </section>
      </div>
    </div>`;
  },

  // ---------- FA_01: Projektübersicht ----------
  overview({ state, user, ui }) {
    const projects = state.projects;
    const count = st => projects.filter(p => p.status === st).length;
    const done = state.packages.filter(w => w.status === 'done').length;
    const blockedIds = new Set(state.packages.filter(w => w.status === 'blocked').map(w => w.projectId));
    const filter = ui.overviewFilter || 'all';
    const matches = p => filter === 'all' || p.status === filter || (filter === 'blocked' && blockedIds.has(p.id));
    const shown = projects.filter(matches);
    const clickable = can(user, 'view.team');
    const boardBtn = can(user, 'view.board') ? `<a class="btn" href="#/board">${icon('monitor')} Board-Anzeige</a>` : '';
    // Kennzahlen sind zugleich Filter: antippen → nur diese Projekte
    const kpiBtn = (key, label, value, mod = '') => `
      <button class="kpi kpi-btn ${mod} ${filter === key ? 'active' : ''}" data-action="overview-filter" data-filter="${key}" aria-pressed="${filter === key}">
        <div class="kpi-value">${value}</div><div class="kpi-label">${label}</div>
      </button>`;
    const filterLabel = filter === 'blocked' ? 'mit blockierten Arbeitspaketen' : AMPEL[filter] ? `«${AMPEL[filter].label}»` : '';
    return `
    ${pageHeader('Projektübersicht', `Alle laufenden Projekte – dieselben Daten wie auf dem Board im Aufenthaltsraum${clickable ? '. Kachel antippen für die Arbeitspakete.' : ''}`, ['FA_01'], boardBtn)}
    <section class="kpis">
      ${kpiBtn('all', 'Laufende Projekte', projects.length)}
      ${kpiBtn('green', AMPEL.green.label, count('green'), 'kpi-green')}
      ${kpiBtn('yellow', AMPEL.yellow.label, count('yellow'), 'kpi-yellow')}
      ${kpiBtn('red', AMPEL.red.label, count('red'), 'kpi-red')}
      ${kpiBtn('blocked', 'Mit Blockaden', blockedIds.size, blockedIds.size ? 'kpi-red' : '')}
      ${kpi('Arbeitspakete erledigt', `${done}/${state.packages.length}`)}
    </section>
    <div class="toolbar">
      <input class="search" type="search" placeholder="Projekt, Kunde oder Person suchen …" value="${esc(ui.overviewSearch)}" data-input="overview-search" aria-label="Projekte suchen">
      ${filter !== 'all' ? `<span class="filter-hint">Gefiltert: ${shown.length} Projekt${shown.length === 1 ? '' : 'e'} ${filterLabel} <button class="chip-btn" data-action="overview-filter" data-filter="all">Alle zeigen ✕</button></span>` : ''}
    </div>
    <div class="split">
      <section class="tile-grid" data-search-scope="overview">${shown.map(p => projectTile(state, p, clickable)).join('') || emptyState('Keine Projekte mit diesem Filter.')}</section>
      <aside class="card feed-card"><h2>Letzte Änderungen</h2>${activityFeed(state, user)}</aside>
    </div>
    <p class="note">${icon('lock')} Detaillierte Kosten und Prognosen sind hier bewusst nicht sichtbar, nur in der GL-Ansicht. ${req('FA_01', 'FA_03')}</p>`;
  },

  // ---------- FA_01: Board-Anzeige für den Aufenthaltsraum ----------
  board({ state, user }) {
    const latest = state.log.find(e => canSeeEntry(user, e));
    const latestUser = latest && Model.user(state, latest.userId);
    const tile = p => {
      const pr = Model.progress(state, p.id);
      const blocked = Model.packagesOf(state, p.id).filter(w => w.status === 'blocked').length;
      const lead = Model.user(state, p.leadId);
      return `
      <article class="board-tile bt-${p.status}" data-key="board:${p.id}" data-sig="${p.status}|${pr.done}/${pr.total}|${esc(p.report.text)}">
        <div class="tile-top"><span class="board-code">${esc(p.code)}</span>${ampelPill(p.status)}</div>
        <h3>${esc(p.name)}</h3>
        <div class="board-progress">
          <span class="board-pct">${pr.pct}%</span>
          <span class="board-count">${pr.done}/${pr.total} erledigt${blocked ? ` · <b class="board-blocked">${blocked} blockiert</b>` : ''}</span>
        </div>
        ${progressBar(pr, false)}
        <p class="board-report" title="${esc(p.report.text)}">«${esc(p.report.text)}»</p>
        <div class="board-lead">${esc(lead ? lead.name : '')} · Rapport ${fmtDateShort(p.report.date)}</div>
      </article>`;
    };
    const actions = user.role === 'board'
      ? `<span class="board-hint">Board-Konto · nur lesen</span><button class="btn btn-dark" data-action="logout">Abmelden</button>`
      : `<a class="btn btn-dark" href="#/${ROLES[user.role].start}">${icon('back')} Zurück</a>`;
    return `
    <div class="board-screen">
      <header class="board-head">
        <div>
          <div class="board-kicker">MSF Projektboard · Aufenthaltsraum ${req('FA_01')}</div>
          <h1>Laufende Projekte</h1>
        </div>
        <div class="board-clock"><div data-clock="time">--:--:--</div><div data-clock="date"></div></div>
      </header>
      <section class="board-grid">${state.projects.map(tile).join('')}</section>
      <footer class="board-ticker">
        <span class="live-dot"></span><b>Live</b>
        <span class="ticker-text" data-key="ticker" data-sig="${latest ? latest.id : ''}">
          ${latest ? `${esc(latestUser ? latestUser.name : 'System')} (${esc(latest.device)}): ${esc(latest.text)} · ${timeTag(latest.ts)}` : 'Noch keine Änderungen'}
        </span>
        <span class="board-actions">${actions}</span>
      </footer>
    </div>`;
  },

  // ---------- FA_02: Teamansicht (Arbeitspakete pro Projekt) ----------
  team({ state, user, ui, param }) {
    const filter = ui.teamFilter || 'Alle';
    const list = state.projects.filter(p => filter === 'Alle' || p.team === filter);
    const mine = new Set(Model.assignmentsOf(state, user.id).map(a => a.projectId));
    const selected = list.find(p => p.id === param) || list.find(p => mine.has(p.id)) || list[0];
    const header = pageHeader('Teamansicht', 'Arbeitspakete pro Projekt – wie das Board im Teambüro', ['FA_02']);
    const toolbar = `
    <div class="toolbar">
      <label class="field-inline">Team
        <select data-change="team-filter">${['Alle', ...TEAMS].map(t => `<option ${t === filter ? 'selected' : ''}>${t}</option>`).join('')}</select>
      </label>
      <label class="field-inline grow">Projekt
        <select data-change="team-project">${list.map(p => `<option value="${p.id}" ${selected && p.id === selected.id ? 'selected' : ''}>${esc(p.code)} · ${esc(p.name)}</option>`).join('')}</select>
      </label>
    </div>`;
    if (!selected) return header + toolbar + emptyState('In diesem Team gibt es keine Projekte.');

    const pr = Model.progress(state, selected.id);
    const lead = Model.user(state, selected.leadId);
    const pkgs = Model.packagesOf(state, selected.id);
    const columns = STATUS_ORDER.map(st => {
      const items = pkgs.filter(w => w.status === st);
      return `
      <section class="kanban-col col-${st}" data-drop-status="${st}">
        <h3>${STATUS[st].label} <span class="count">${items.length}</span></h3>
        ${items.map(w => kanbanCard(state, user, selected, w)).join('') || '<p class="col-empty">–</p>'}
      </section>`;
    }).join('');
    return `
    ${header}
    ${toolbar}
    <section class="card project-head">
      <div>
        <div class="tile-top start"><span class="code">${esc(selected.code)}</span>${ampelPill(selected.status)}</div>
        <h2>${esc(selected.name)}</h2>
        <div class="muted">Projektleitung: ${esc(lead ? lead.name : '–')} · Team ${esc(selected.team)}</div>
      </div>
      <div class="project-head-progress">${progressBar(pr)}</div>
    </section>
    ${reportCard(state, selected)}
    ${pkgs.some(w => canEditPackage(user, selected, w)) ? `<p class="hint">${icon('columns')} Tipp: Eigene Karten in eine andere Spalte ziehen, um den Status zu ändern.</p>` : ''}
    <div class="kanban">${columns}</div>`;
  },

  // ---------- FA_05 / FA_07 / NFA_03: Meine Arbeitspakete (mobil optimiert) ----------
  tasks({ state, user, ui }) {
    const mine = state.packages
      .filter(w => w.responsibleId === user.id)
      .sort((a, b) => (a.status === 'done') - (b.status === 'done') || a.due.localeCompare(b.due));
    const openCount = mine.filter(w => w.status !== 'done').length;
    const filters = [
      ['all', 'Alle', () => true],
      ['open', 'Offen', w => w.status !== 'done'],
      ['soon', 'Bald fällig', w => isOverdue(w) || isDueSoon(w)],
      ['blocked', 'Blockiert', w => w.status === 'blocked'],
      ['done', 'Erledigt', w => w.status === 'done'],
    ];
    const active = filters.find(f => f[0] === ui.taskFilter) || filters[0];
    const shown = mine.filter(active[2]);
    const chips = filters.map(([key, label, test]) => {
      const n = mine.filter(test).length;
      return `<button class="chip-btn ${active[0] === key ? 'active' : ''}" data-action="task-filter" data-filter="${key}" aria-pressed="${active[0] === key}">${label} <span class="chip-count">${n}</span></button>`;
    }).join('');
    const card = w => {
      const p = Model.project(state, w.projectId);
      const pr = Model.progress(state, p.id);
      return `
      <article class="card task" data-key="task:${w.id}" data-sig="${w.status}">
        <div class="task-head"><span class="code">${esc(p.code)}</span><span class="muted">${esc(p.name)}</span><span class="task-pct" title="Fortschritt des Projekts">${pr.pct}%</span></div>
        <h3>${esc(w.title)}</h3>
        <div class="${isOverdue(w) ? 'overdue' : isDueSoon(w) ? 'due-soon' : 'muted'}">${dueText(w)}</div>
        <div class="segmented" role="group" aria-label="Status ändern">
          ${STATUS_ORDER.map(s => `<button class="seg ${STATUS[s].cls} ${w.status === s ? 'active' : ''}" aria-pressed="${w.status === s}" data-action="set-status" data-package="${w.id}" data-status="${s}">${STATUS[s].label}</button>`).join('')}
        </div>
      </article>`;
    };
    // Alle Projekte, an denen die Person beteiligt ist: leitet, eingesetzt oder Arbeitspaket
    const load = Model.workloadOf(state, user.id);
    const involved = state.projects.map(p => {
      const assignment = state.assignments.find(a => a.userId === user.id && a.projectId === p.id);
      const leads = p.leadId === user.id;
      const myPkgs = mine.filter(w => w.projectId === p.id);
      if (!leads && !assignment && !myPkgs.length) return null;
      return { p, assignment, leads, open: myPkgs.filter(w => w.status !== 'done').length };
    }).filter(Boolean);
    const linkable = can(user, 'view.team');
    const involvementCard = ({ p, assignment, leads, open }) => {
      const pr = Model.progress(state, p.id);
      const roles = [
        leads ? '<span class="chip">Projektleitung</span>' : '',
        assignment ? `<span class="chip">Einsatz ${assignment.workload}%</span>` : '',
        !leads && !assignment ? '<span class="chip chip-free" title="Arbeitspaket zugewiesen, aber nicht im Personaleinsatz eingetragen">ohne Einsatz</span>' : '',
      ].join('');
      const attrs = linkable ? `href="#/team/${p.id}" data-action="open-project" data-project="${p.id}"` : '';
      const tag = linkable ? 'a' : 'div';
      return `
      <${tag} class="card involve ${linkable ? 'tile-link' : ''}" ${attrs} data-key="inv:${p.id}" data-sig="${p.status}|${pr.pct}|${open}|${assignment ? assignment.workload : ''}">
        <div class="tile-top"><span class="code">${esc(p.code)}</span>${ampelPill(p.status)}</div>
        <div class="involve-name">${esc(p.name)}</div>
        <div>${roles}</div>
        ${progressBar(pr, false)}
        <div class="involve-foot"><span>${pr.pct}% erledigt</span><span class="${open ? 'involve-open' : 'muted'}">${open ? `${open} offen für dich` : 'nichts offen für dich'}</span></div>
      </${tag}>`;
    };
    const involvement = `
    <section class="involve-section">
      <div class="involve-title"><h2>Meine Projekte & Einsätze</h2><span class="muted small">Pensum gesamt <b class="${load > 100 ? 'overdue' : ''}">${load}%</b>${load > 100 ? ' – überbucht' : ''} ${req('FA_04', 'FA_05')}</span></div>
      ${involved.length ? `<div class="involve-grid">${involved.map(involvementCard).join('')}</div>` : '<p class="muted">Du bist aktuell in keinem Projekt eingesetzt.</p>'}
    </section>`;
    return `
    ${pageHeader('Meine Aufgaben', `Hallo ${esc(user.name.split(' ')[0])} – hier siehst du alles, was du zu tun hast, egal in welcher Rolle. Status antippen, fertig.`, ['FA_05', 'FA_07', 'NFA_03'])}
    ${involvement}
    <h2 class="section-title">Meine Arbeitspakete</h2>
    <div class="task-summary"><b>${openCount}</b> offen · <b>${mine.length - openCount}</b> erledigt</div>
    ${mine.length ? `<div class="chips task-filters" role="group" aria-label="Filter">${chips}</div>` : ''}
    <div class="task-list">${shown.map(card).join('') || emptyState(mine.length ? 'Keine Arbeitspakete mit diesem Filter.' : 'Dir sind aktuell keine Arbeitspakete zugewiesen.')}</div>`;
  },

  // ---------- FA_05 / FA_08: Projekte verwalten (Projektleitung) ----------
  projects({ state, user, ui }) {
    const mine = state.projects.filter(p => canManageProject(user, p));
    const actions = `<button class="btn btn-primary" data-action="new-project">${icon('plus')} Neues Projekt</button>`;
    const header = pageHeader('Meine Projekte', 'Einmal erfassen: Übersicht, Teamansicht und Kundenportal übernehmen die Daten automatisch.', ['FA_05'], actions);
    if (!mine.length) return header + emptyState('Du leitest aktuell kein Projekt.');

    const sel = mine.find(p => p.id === ui.manageProject) || mine[0];
    const pkgs = Model.packagesOf(state, sel.id);
    const pr = Model.progress(state, sel.id);
    const cust = Model.customer(state, sel.customerId);
    const inProject = new Set(Model.staffOf(state, sel.id).map(u => u.id));
    const candidates = Model.internalStaff(state).filter(u => u.role === 'employee' || u.role === 'project_lead').sort(byName);
    const opt = (u, selectedId) => `<option value="${u.id}" ${u.id === selectedId ? 'selected' : ''}>${esc(u.name)}</option>`;
    const respOptions = selectedId => `
      <optgroup label="Im Projekt eingesetzt">${candidates.filter(u => inProject.has(u.id)).map(u => opt(u, selectedId)).join('')}</optgroup>
      <optgroup label="Weitere Mitarbeitende">${candidates.filter(u => !inProject.has(u.id)).map(u => opt(u, selectedId)).join('')}</optgroup>`;
    const statusOptions = current => STATUS_ORDER.map(s => `<option value="${s}" ${s === current ? 'selected' : ''}>${STATUS[s].label}</option>`).join('');

    return `
    ${header}
    <div class="pill-tabs">${mine.map(p => `<button class="pill ${p.id === sel.id ? 'active' : ''}" data-action="manage-select" data-project="${p.id}">${esc(p.code)} · ${esc(p.name)}</button>`).join('')}</div>

    <div class="grid-2">
      <section class="card">
        <h2>Statusrapport ${req('FA_05')}</h2>
        <p class="muted small">Letzter Rapport vom ${fmtDate(sel.report.date)}</p>
        <form data-submit="report" data-project="${sel.id}" class="form">
          <div class="ampel-choice" role="radiogroup" aria-label="Ampel">
            ${Object.entries(AMPEL).map(([key, a]) => `<label class="ampel-option ${a.cls}"><input type="radio" name="status" value="${key}" ${sel.status === key ? 'checked' : ''}><span><i></i>${a.label}</span></label>`).join('')}
          </div>
          <label class="field">Kommentar für Übersicht und Projektausschuss
            <textarea name="text" rows="2" maxlength="160" required>${esc(sel.report.text)}</textarea>
          </label>
          <button class="btn btn-primary" type="submit">Rapport speichern</button>
        </form>
        <h3 class="subhead">Verlauf</h3>
        <div data-key="history:${sel.id}" data-sig="${Model.reportHistory(sel).length}">${reportTimeline(state, Model.reportHistory(sel))}</div>
      </section>

      <section class="card">
        <h2>Kundenansicht ${req('FA_08')}</h2>
        <label class="switch">
          <input type="checkbox" data-change="toggle-release" data-project="${sel.id}" ${sel.customerRelease ? 'checked' : ''}>
          <span class="slider" aria-hidden="true"></span>
          <span>Für <b>${esc(cust ? cust.name : '')}</b> freigeben</span>
        </label>
        <p class="muted small">Der Kunde sieht Ampel, Fortschritt und Arbeitspakete, aber keine Personen, Kosten oder internen Kommentare.</p>
        <div class="release-state ${sel.customerRelease ? 'on' : ''}">${sel.customerRelease ? 'Freigegeben – im Kundenportal sichtbar' : 'Nicht freigegeben'}</div>
      </section>
    </div>

    <section class="card">
      <div class="card-head">
        <h2>Arbeitspakete ${req('FA_02', 'FA_05')}</h2>
        <div class="card-head-progress">${progressBar(pr)}</div>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Arbeitspaket</th><th>Verantwortlich</th><th>Status</th><th>Fällig</th><th></th></tr></thead>
          <tbody>
            ${pkgs.map(w => `
            <tr data-key="row:${w.id}" data-sig="${w.status}|${w.responsibleId}|${w.due}">
              <td class="wp-title">${esc(w.title)}</td>
              <td><select data-change="package-field" data-field="responsibleId" data-package="${w.id}" aria-label="Verantwortlich">${respOptions(w.responsibleId)}</select></td>
              <td><select data-change="package-field" data-field="status" data-package="${w.id}" aria-label="Status">${statusOptions(w.status)}</select></td>
              <td><input type="date" value="${w.due}" data-change="package-field" data-field="due" data-package="${w.id}" aria-label="Fällig am"></td>
              <td><button class="icon-btn danger" data-action="delete-package" data-package="${w.id}" title="Arbeitspaket löschen">${icon('trash')}</button></td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
      <form class="add-row" data-submit="add-package" data-project="${sel.id}">
        <input name="title" placeholder="Neues Arbeitspaket …" required maxlength="80" aria-label="Titel">
        <select name="responsibleId" required aria-label="Verantwortlich"><option value="">Verantwortlich …</option>${respOptions('')}</select>
        <input type="date" name="due" required value="${Model.daysFromToday(14)}" aria-label="Fällig am">
        <button class="btn btn-primary" type="submit">${icon('plus')} Hinzufügen</button>
      </form>
    </section>`;
  },

  // ---------- FA_04: Personaleinsatz ----------
  staff({ state, user, ui }) {
    const rows = Model.internalStaff(state).sort(byName).map(u => {
      const as = Model.assignmentsOf(state, u.id);
      return { u, as, load: as.reduce((sum, a) => sum + a.workload, 0) };
    });
    const assigned = rows.filter(r => r.as.length).length;
    const over = rows.filter(r => r.load > 100).length;
    const filter = ui.staffFilter || 'all';
    const filters = [['all', 'Alle'], ['free', 'Ohne Zuordnung'], ['over', 'Überbucht'], ...TEAMS.map(t => [t, t])];
    const visible = rows.filter(r =>
      filter === 'all' || (filter === 'free' && !r.as.length) || (filter === 'over' && r.load > 100) || r.u.department === filter);
    const canEdit = can(user, 'edit.staff');

    const row = ({ u, as, load }) => `
      <tr class="${as.length ? '' : 'row-free'}" data-search="${esc((u.name + ' ' + u.department).toLowerCase())}" data-key="staff:${u.id}" data-sig="${as.map(a => a.projectId + ':' + a.workload).join(',')}">
        <td><div class="person">${avatar(u, 'sm')}<div><b>${esc(u.name)}</b><div class="muted small">${esc(ROLES[u.role].label)}</div></div></div></td>
        <td>${esc(u.department)}</td>
        <td>${as.length
          ? as.map(a => `<span class="chip">${esc(Model.project(state, a.projectId).code)} · ${a.workload}%</span>`).join('')
          : '<span class="chip chip-free">ohne Zuordnung</span>'}</td>
        <td><div class="load ${load > 100 ? 'load-over' : ''}"><div class="load-bar"><span style="width:${Math.min(load, 100)}%"></span></div><span>${load}%${load > 100 ? ' <b>überbucht</b>' : ''}</span></div></td>
        ${canEdit ? `<td><button class="btn btn-sm" data-action="edit-staff" data-user="${u.id}">${icon('edit')} Zuordnen</button></td>` : ''}
      </tr>`;

    return `
    ${pageHeader('Personaleinsatz', canEdit ? 'Projektzuordnung aller Mitarbeitenden pflegen' : 'Projektzuordnung aller Mitarbeitenden (nur lesen)', ['FA_04'])}
    <section class="kpis">
      ${kpi('Mitarbeitende', rows.length)}
      ${kpi('Im Projekteinsatz', assigned, 'kpi-green')}
      ${kpi('Ohne Zuordnung', rows.length - assigned, 'kpi-yellow')}
      ${kpi('Überbucht (> 100 %)', over, over ? 'kpi-red' : '')}
    </section>
    <div class="toolbar">
      <div class="chips">${filters.map(([key, label]) => `<button class="chip-btn ${filter === key ? 'active' : ''}" data-action="staff-filter" data-filter="${key}">${label}</button>`).join('')}</div>
      <input class="search" type="search" placeholder="Name suchen …" value="${esc(ui.staffSearch)}" data-input="staff-search" aria-label="Name suchen">
    </div>
    <section class="card no-pad">
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Name</th><th>Abteilung</th><th>Projekte</th><th>Pensum</th>${canEdit ? '<th></th>' : ''}</tr></thead>
          <tbody data-search-scope="staff">${visible.map(row).join('')}</tbody>
        </table>
      </div>
    </section>`;
  },

  // ---------- FA_03: Kosten und Prognosen (nur GL) ----------
  costs({ state, user, ui }) {
    const canEdit = can(user, 'edit.costs');
    const sum = key => state.projects.reduce((s, p) => s + (Number(p.costs[key]) || 0), 0);
    const totalBudget = sum('budget');
    const totalDev = sum('forecast') - totalBudget;
    const projectCell = p => `<div class="cost-project"><span class="code">${esc(p.code)}</span><span>${esc(p.name)}</span><span class="dot ${AMPEL[p.status].cls}" title="${AMPEL[p.status].label}"></span></div>`;

    const row = p => {
      const c = p.costs;
      if (ui.costEdit === p.id && canEdit) {
        const input = (name, label) => `<input class="num-input" type="number" min="0" step="1000" name="${name}" value="${c[name]}" form="cf-${p.id}" aria-label="${label}" required>`;
        return `
        <tr class="editing">
          <td>${projectCell(p)}</td>
          <td class="num">${input('budget', 'Budget')}</td>
          <td class="num">${input('actual', 'Ist-Kosten')}</td>
          <td class="num">${input('forecast', 'Prognose')}</td>
          <td colspan="3">
            <form id="cf-${p.id}" data-submit="save-costs" data-project="${p.id}"></form>
            <div class="row-actions">
              <button class="btn btn-primary btn-sm" type="submit" form="cf-${p.id}">Speichern</button>
              <button class="btn btn-ghost btn-sm" type="button" data-action="cost-cancel">Abbrechen</button>
            </div>
          </td>
        </tr>`;
      }
      const dev = c.forecast - c.budget;
      const devPct = c.budget ? (dev / c.budget) * 100 : 0;
      const usage = c.budget ? Math.round((c.actual / c.budget) * 100) : 0;
      return `
      <tr data-key="cost:${p.id}" data-sig="${c.budget}|${c.actual}|${c.forecast}">
        <td>${projectCell(p)}</td>
        <td class="num">${fmtCHF(c.budget)}</td>
        <td class="num">${fmtCHF(c.actual)}</td>
        <td class="num">${fmtCHF(c.forecast)}</td>
        <td class="num ${dev > 0 ? 'dev-pos' : 'dev-neg'}">${fmtSignedCHF(dev)}<div class="small">${dev > 0 ? '+' : ''}${devPct.toFixed(1)} %</div></td>
        <td><div class="load ${usage > 100 ? 'load-over' : ''}"><div class="load-bar"><span style="width:${Math.min(usage, 100)}%"></span></div><span>${usage}%</span></div></td>
        <td>${canEdit ? `<button class="btn btn-sm" data-action="cost-edit" data-project="${p.id}">${icon('edit')} Bearbeiten</button>` : ''}</td>
      </tr>`;
    };

    return `
    ${pageHeader('Kosten & Prognosen', 'Detaillierte Projektkosten für die Geschäftsleitung', ['FA_03'])}
    <div class="confidential">${icon('lock')} Vertraulich: nur für die Geschäftsleitung sichtbar ${req('FA_03', 'FA_06')}</div>
    <section class="kpis">
      ${kpi('Budget gesamt', fmtCHF(totalBudget))}
      ${kpi('Ist-Kosten', fmtCHF(sum('actual')))}
      ${kpi('Prognose', fmtCHF(sum('forecast')))}
      ${kpi('Abweichung Prognose', fmtSignedCHF(totalDev), totalDev > 0 ? 'kpi-red' : 'kpi-green')}
    </section>
    <section class="card no-pad">
      <div class="table-wrap">
        <table class="table cost-table">
          <thead><tr><th>Projekt</th><th class="num">Budget</th><th class="num">Ist</th><th class="num">Prognose</th><th class="num">Abweichung</th><th>Ausschöpfung</th><th></th></tr></thead>
          <tbody>${state.projects.map(row).join('')}</tbody>
        </table>
      </div>
    </section>
    <p class="note">Abweichung = Prognose minus Budget. Ausschöpfung = Ist-Kosten im Verhältnis zum Budget.</p>`;
  },

  // ---------- FA_06: Rollen und Berechtigungen ----------
  admin({ state, user, ui }) {
    const roleKeys = Object.keys(ROLES);
    const canEditMatrix = can(user, 'edit.permissions');
    // Zelle: Häkchen zum Umschalten, gesperrte Zellen mit Schloss-Hinweis
    const cell = (key, r) => {
      const on = rolesFor(key).includes(r);
      const locked = lockedCell(key, r) !== null;
      if (!canEditMatrix) return on ? '<td class="yes">✓</td>' : '<td class="no">–</td>';
      const title = locked ? 'Fest – kann nicht geändert werden' : `${ROLES[r].label}: ${PERMISSIONS[key].label}`;
      return `<td class="perm-cell ${on ? 'yes' : 'no'} ${locked ? 'locked' : ''}" title="${esc(title)}">
        <input type="checkbox" data-change="toggle-permission" data-perm="${key}" data-role="${r}" ${on ? 'checked' : ''} ${locked ? 'disabled' : ''} aria-label="${esc(title)}"></td>`;
    };
    const matrix = `
    <div class="table-wrap">
      <table class="table matrix">
        <thead><tr><th>Funktion</th>${roleKeys.map(r => `<th title="${esc(ROLES[r].label)}">${esc(ROLES[r].short)}</th>`).join('')}</tr></thead>
        <tbody>${Object.entries(PERMISSIONS).map(([key, p]) => `
          <tr data-key="perm:${key}" data-sig="${rolesFor(key).join(',')}"><td>${esc(p.label)} <span class="muted small">${p.req}</span></td>
          ${roleKeys.map(r => cell(key, r)).join('')}</tr>`).join('')}
        </tbody>
      </table>
    </div>
    ${canEditMatrix ? '<p class="muted small">Häkchen setzen oder entfernen wirkt sofort in allen Fenstern. Graue Felder sind fest (Schutz vor Aussperren, Kunden sehen nie interne Daten). «Testdaten zurücksetzen» stellt die Grundeinstellung wieder her.</p>' : ''}`;

    const users = [...state.users].sort((a, b) => (b.testAccount - a.testAccount) || byName(a, b));
    const roleCell = u => {
      if (INTERNAL_ROLES.includes(u.role) && u.id !== user.id) {
        return `<select data-change="role-change" data-user="${u.id}" aria-label="Rolle von ${esc(u.name)}">${INTERNAL_ROLES.map(r => `<option value="${r}" ${r === u.role ? 'selected' : ''}>${esc(ROLES[r].label)}</option>`).join('')}</select>`;
      }
      return `<span class="muted">${esc(ROLES[u.role].label)}${u.id === user.id ? ' (eigenes Konto)' : ''}</span>`;
    };
    const denied = state.log.filter(e => e.type === 'denied').slice(0, 8);

    return `
    ${pageHeader('Rollen & Berechtigungen', 'Wer darf was sehen und bearbeiten?', ['FA_06'],
      can(user, 'edit.accounts') ? `<button class="btn btn-primary" data-action="new-account">${icon('plus')} Neues Konto</button>` : '')}
    <div class="grid-admin">
      <section class="card">
        <h2>Berechtigungsmatrix</h2>
        ${matrix}
      </section>
      <section class="card">
        <h2>Zugriffsprotokoll</h2>
        <p class="muted small">Abgewiesene Zugriffe, auch direkte Aufrufe geschützter Adressen.</p>
        ${denied.length ? `<ul class="feed">${denied.map(e => {
          const u = Model.user(state, e.userId);
          return `<li data-key="denied:${e.id}" data-sig="1">${icon('alert', 'icon-warn')}<div><div class="feed-text">${esc(e.text)}</div><div class="feed-meta">${esc(u ? u.name : '?')} · ${esc(e.device)} · ${timeTag(e.ts)}</div></div></li>`;
        }).join('')}</ul>` : '<p class="muted">Bisher keine abgewiesenen Zugriffe.</p>'}
      </section>
    </div>
    <section class="card">
      <div class="card-head">
        <h2>Benutzer & Rollen</h2>
        <input class="search" type="search" placeholder="Person suchen …" value="${esc(ui.adminSearch)}" data-input="admin-search" aria-label="Person suchen">
      </div>
      <div class="table-wrap scroll-box">
        <table class="table">
          <thead><tr><th>Name</th><th>Abteilung</th><th>Rolle</th></tr></thead>
          <tbody data-search-scope="admin">${users.map(u => `
            <tr data-search="${esc((u.name + ' ' + u.department + ' ' + ROLES[u.role].label).toLowerCase())}" data-key="role:${u.id}" data-sig="${u.role}">
              <td><div class="person">${avatar(u, 'sm')}<b>${esc(u.name)}</b>${u.testAccount ? '<span class="tag">Testkonto</span>' : ''}</div></td>
              <td>${esc(u.department)}</td>
              <td>${roleCell(u)}</td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </section>`;
  },

  // ---------- FA_08: Kundenportal (nur freigegebene Infos) ----------
  customer({ state, user, param }) {
    const cust = Model.customer(state, user.customerId);
    const mine = state.projects.filter(p => p.customerId === user.customerId);
    const shown = param ? mine.filter(p => p.id === param) : mine;
    const card = p => {
      if (!p.customerRelease) {
        return `
        <article class="card customer-project locked" data-key="cust:${p.id}" data-sig="locked">
          ${icon('lock', 'icon-lg')}
          <h2>${esc(p.code)} · ${esc(p.name)}</h2>
          <p class="muted">Dieses Projekt wurde von der Projektleitung noch nicht freigegeben.</p>
        </article>`;
      }
      const pr = Model.progress(state, p.id);
      return `
      <article class="card customer-project" data-key="cust:${p.id}" data-sig="${p.status}|${pr.done}/${pr.total}">
        <div class="tile-top"><span class="code">${esc(p.code)}</span>${ampelPill(p.status)}</div>
        <h2>${esc(p.name)}</h2>
        ${progressBar(pr)}
        <ul class="milestones">${Model.packagesOf(state, p.id).map(w => `<li>${statusPill(w.status)}<span>${esc(w.title)}</span></li>`).join('')}</ul>
        <p class="muted small">${icon('lock')} Interne Kommentare, Personaleinsätze und Kosten sind nicht sichtbar.</p>
      </article>`;
    };
    return `
    ${pageHeader('Kundenportal', `${esc(cust ? cust.name : '')} – freigegebene Projektinformationen, nur lesen`, ['FA_08'])}
    <div class="customer-grid">${shown.map(card).join('') || emptyState('Keine Projekte vorhanden.')}</div>`;
  },

  // ---------- FA_06: Zugriff verweigert ----------
  denied({ reason }) {
    return `
    <section class="card denied">
      ${icon('lock', 'icon-xl')}
      <h1>Zugriff verweigert</h1>
      <p>${esc(reason)}</p>
      <p class="muted small">Der Zugriffsversuch wurde protokolliert. ${req('FA_06')}</p>
      <a class="btn btn-primary" href="#/">Zur Startseite</a>
    </section>`;
  },

  // ---------- Dialoge ----------
  staffModal(state, person) {
    const current = new Map(Model.assignmentsOf(state, person.id).map(a => [a.projectId, a.workload]));
    return `
    <form class="modal-body" data-submit="save-staff" data-user="${person.id}">
      <h2>Einsatz von ${esc(person.name)} ${req('FA_04')}</h2>
      <p class="muted">${esc(person.department)} · ${esc(ROLES[person.role].label)}</p>
      <div class="assign-list">
        ${state.projects.map(p => `
        <label class="assign-row">
          <input type="checkbox" name="p:${p.id}" ${current.has(p.id) ? 'checked' : ''}>
          <span><b>${esc(p.code)}</b> ${esc(p.name)}</span>
          <select name="w:${p.id}" aria-label="Pensum">${[20, 40, 60, 80, 100].map(w => `<option value="${w}" ${(current.get(p.id) || 40) === w ? 'selected' : ''}>${w}%</option>`).join('')}</select>
        </label>`).join('')}
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-action="modal-close">Abbrechen</button>
        <button type="submit" class="btn btn-primary">Speichern</button>
      </div>
    </form>`;
  },

  newProjectModal(state) {
    return `
    <form class="modal-body" data-submit="create-project">
      <h2>Neues Projekt erfassen ${req('FA_05')}</h2>
      <label class="field">Projektname<input name="name" required maxlength="60" placeholder="z. B. Steuerung Hebebühne"></label>
      <label class="field">Kunde<select name="customerId" required>${state.customers.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
      <label class="field">Team<select name="team">${TEAMS.map(t => `<option>${t}</option>`).join('')}</select></label>
      <p class="muted small">Projektcode, Projektleitung und Ampel werden automatisch gesetzt. Kosten erfasst die Geschäftsleitung.</p>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-action="modal-close">Abbrechen</button>
        <button type="submit" class="btn btn-primary">Projekt anlegen</button>
      </div>
    </form>`;
  },

  accountModal(state) {
    const departments = [...TEAMS, 'Personalbüro', 'Geschäftsleitung', 'Informatik', 'Sekretariat'];
    return `
    <form class="modal-body" data-submit="create-account">
      <h2>Neues Konto erstellen ${req('FA_06')}</h2>
      <label class="field">Name<input name="name" required maxlength="50" placeholder="z. B. Robin Beispiel"></label>
      <label class="field">Rolle
        <select name="role" data-change="account-role">${ACCOUNT_ROLES.map(r => `<option value="${r}" ${r === 'employee' ? 'selected' : ''}>${esc(ROLES[r].label)}</option>`).join('')}</select>
      </label>
      <label class="field" data-when="internal">Abteilung
        <select name="department">${departments.map(d => `<option>${esc(d)}</option>`).join('')}</select>
      </label>
      <label class="field" data-when="customer" hidden>Kunde
        <select name="customerId">${state.customers.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>
      </label>
      <label class="check-row"><input type="checkbox" name="testAccount" checked> Auf der Anmeldeseite als Testkonto anzeigen</label>
      <p class="muted small">Im Prototyp gibt es keine Passwörter (V2). Was das Konto darf, bestimmt die Rolle in der Berechtigungsmatrix.</p>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-action="modal-close">Abbrechen</button>
        <button type="submit" class="btn btn-primary">Konto erstellen</button>
      </div>
    </form>`;
  },

  confirmModal(title, text, yesLabel) {
    return `
    <div class="modal-body">
      <h2>${esc(title)}</h2>
      <p>${esc(text)}</p>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" data-action="modal-close">Abbrechen</button>
        <button type="button" class="btn btn-danger" data-action="confirm-yes">${esc(yesLabel)}</button>
      </div>
    </div>`;
  },
};
