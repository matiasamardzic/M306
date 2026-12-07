/* =========================================================================
   store.js – Zentrale Datenhaltung («einmal erfassen, überall sichtbar», FA_05)
   Alle Ansichten lesen aus EINEM Datenbestand. Jede Änderung erhöht die
   Revisionsnummer (rev) und wird an alle anderen Fenster bzw. Geräte verteilt.

   Zwei Betriebsarten, automatisch erkannt:
   - lokal:  index.html direkt geöffnet oder über GitHub Pages → Daten im Browser (localStorage),
             live synchron zwischen allen Fenstern DIESES Browsers
   - server: über server.py geöffnet → Daten auf dem Demo-Server,
             live synchron zwischen allen Geräten im selben Netzwerk (FA_07)
   ========================================================================= */

const Store = (() => {
  const STORAGE_KEY = 'msf-projektboard:state';
  const CHANNEL_NAME = 'msf-projektboard';
  const POLL_MS = 1500;
  const LOG_LIMIT = 80;

  let state = null;
  let mode = 'local';
  let online = true;
  let channel = null;
  const listeners = new Set();

  const emit = info => listeners.forEach(fn => {
    try { fn(info); } catch (err) { console.error(err); }
  });

  function pushLog(target, entry) {
    target.log.unshift({ id: Model.uid('log'), rev: target.rev, ts: Date.now(), scope: 'internal', type: 'change', ...entry });
    if (target.log.length > LOG_LIMIT) target.log.length = LOG_LIMIT;
  }

  // Änderung aus einem anderen Fenster/Gerät übernehmen
  function adopt(next, serverIsBoss = false) {
    if (!next || !state) return;
    if (serverIsBoss ? next.rev === state.rev : next.rev <= state.rev) return;
    const prevRev = state.rev;
    const wasReset = next.resetAt !== state.resetAt;
    state = next;
    const entries = wasReset ? [] : next.log.filter(e => e.rev > prevRev);
    emit({ remote: true, reset: wasReset, entries });
  }

  // ---------- Lokaler Modus ----------
  function readLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  function writeLocal(s) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    } catch (err) {
      console.warn('Speichern im Browser nicht möglich – Daten nur bis zum Neuladen', err);
    }
  }

  function initLocal() {
    mode = 'local';
    state = readLocal();
    if (!state || state.schema !== SCHEMA_VERSION) {
      state = createSeedData();
      writeLocal(state);
    }
    // Drei Wege, damit andere Fenster sicher aktualisieren:
    window.addEventListener('storage', e => { if (e.key === STORAGE_KEY) adopt(readLocal()); });
    if ('BroadcastChannel' in window) {
      try {
        channel = new BroadcastChannel(CHANNEL_NAME);
        channel.onmessage = () => adopt(readLocal());
      } catch (_) { channel = null; }
    }
    setInterval(() => adopt(readLocal()), POLL_MS);
  }

  // ---------- Server-Modus ----------
  async function api(method = 'GET', body = null, query = '') {
    const res = await fetch('api/state' + query, {
      method,
      cache: 'no-store',
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = {};
    try { data = await res.json(); } catch (_) { /* leere Antwort */ }
    return { status: res.status, data };
  }

  async function initServer() {
    const { status, data } = await api();
    if (status !== 200 || typeof data.rev !== 'number') throw new Error('kein Demo-Server');
    mode = 'server';
    if (data.state && data.state.schema === SCHEMA_VERSION) {
      state = data.state;
    } else {
      const seed = createSeedData();
      const res = await api('POST', { force: true, state: seed });
      seed.rev = res.data.rev;
      state = seed;
    }
    setInterval(poll, POLL_MS);
  }

  async function poll() {
    try {
      const { status, data } = await api('GET', null, '?since=' + state.rev);
      online = status === 200;
      if (!online) return;
      if (!data.state && !data.unchanged) {
        // Server wurde neu gestartet und ist leer → eigenen Stand wieder hochladen
        const res = await api('POST', { force: true, state });
        if (res.status === 200) state.rev = res.data.rev;
        return;
      }
      if (data.state) adopt(data.state, true);
    } catch (_) {
      online = false;
    }
  }

  // ---------- Änderungen speichern ----------
  // change = Funktion, die den Datenbestand anpasst. Sie wird bei einem Konflikt
  // auf den NEUESTEN Stand erneut angewendet, damit nichts überschrieben wird
  // (Risiko «gleichzeitige Änderungen» aus FA_05).
  async function mutate(change, entry) {
    if (mode === 'local') {
      const base = readLocal() || state;
      change(base);
      base.rev = (base.rev || 0) + 1;
      if (entry) pushLog(base, entry);
      state = base;
      writeLocal(base);
      if (channel) channel.postMessage({ rev: base.rev });
      emit({ remote: false });
      return;
    }

    for (let attempt = 0; attempt < 5; attempt++) {
      let latest;
      try {
        latest = await api();
      } catch (_) {
        online = false;
        throw new Error('Keine Verbindung zum Server');
      }
      if (latest.status !== 200 || !latest.data.state) throw new Error('Server nicht bereit');
      const base = latest.data.state;
      change(base);
      base.rev = latest.data.rev + 1;
      if (entry) pushLog(base, entry);
      const res = await api('POST', { baseRev: latest.data.rev, state: base });
      if (res.status === 200) {
        base.rev = res.data.rev;
        state = base;
        online = true;
        emit({ remote: false });
        return;
      }
      if (res.status !== 409) throw new Error('Server-Fehler ' + res.status);
      // 409 = jemand anders war schneller → neu laden und Änderung erneut anwenden
    }
    throw new Error('Speichern nach mehreren Versuchen fehlgeschlagen');
  }

  // Demo zurücksetzen: frische Testdaten für alle Fenster/Geräte
  async function reset() {
    const seed = createSeedData();
    if (mode === 'local') {
      const current = readLocal() || state;
      seed.rev = ((current && current.rev) || 0) + 1;
      state = seed;
      writeLocal(seed);
      if (channel) channel.postMessage({ rev: seed.rev });
      emit({ remote: false, reset: true });
      return;
    }
    const res = await api('POST', { force: true, state: seed });
    seed.rev = res.data.rev;
    state = seed;
    emit({ remote: false, reset: true });
  }

  async function init() {
    // GitHub Pages liefert nur Dateien aus: dort gar nicht erst nach dem Demo-Server fragen
    // (sonst steht ein 404-Fehler in der Konsole)
    const staticHost = location.hostname.endsWith('.github.io');
    if (!staticHost && (location.protocol === 'http:' || location.protocol === 'https:')) {
      try {
        await initServer();
        return;
      } catch (_) { /* kein Demo-Server erreichbar → lokal weiter */ }
    }
    initLocal();
  }

  return {
    init,
    get: () => state,
    mutate,
    reset,
    onChange: fn => listeners.add(fn),
    mode: () => mode,
    online: () => online,
  };
})();
