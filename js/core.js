/* Travis Study Hub — core: data, storage, helpers */
(function () {
  'use strict';
  const TH = (window.TH = window.TH || {});
  TH.views = TH.views || {};

  /* ---------- localStorage (per-browser conveniences + things you add on the site) ---------- */
  TH.LS = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem('th:' + key);
        return v == null ? fallback : JSON.parse(v);
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem('th:' + key, JSON.stringify(value)); return true; }
      catch (e) { TH.toast && TH.toast('Couldn’t save: browser storage is full or blocked.'); return false; }
    },
    del(key) { try { localStorage.removeItem('th:' + key); } catch (e) {} },
    keys() {
      const out = [];
      try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('th:')) out.push(k.slice(3)); } } catch (e) {}
      return out;
    }
  };

  /* ---------- IndexedDB for uploaded files (PDFs etc.) ---------- */
  TH.idb = (function () {
    let dbp = null;
    function open() {
      if (!dbp) {
        dbp = new Promise((resolve, reject) => {
          if (!('indexedDB' in window)) return reject(new Error('IndexedDB unavailable'));
          const req = indexedDB.open('travis-study-hub', 1);
          req.onupgradeneeded = () => req.result.createObjectStore('files', { keyPath: 'id' });
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => reject(req.error);
        });
      }
      return dbp;
    }
    async function run(mode, fn) {
      const db = await open();
      return new Promise((resolve, reject) => {
        const tx = db.transaction('files', mode);
        const req = fn(tx.objectStore('files'));
        tx.oncomplete = () => resolve(req ? req.result : undefined);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    }
    return {
      put: (rec) => run('readwrite', (s) => s.put(rec)),
      get: (id) => run('readonly', (s) => s.get(id)),
      del: (id) => run('readwrite', (s) => s.delete(id)),
      all: () => run('readonly', (s) => s.getAll()),
      clear: () => run('readwrite', (s) => s.clear())
    };
  })();

  /* ---------- Settings ---------- */
  const DEFAULT_SETTINGS = {
    accent: '#8FF5DA',
    currentYear: 0,         // 0 = use the year set in content/vault.json
    weekStart: 1,           // 1 = Monday, 0 = Sunday
    showDone: true,
    shimmer: true,          // twinkling dots on the map
    calendarView: 'month',
    focusLen: 25,
    breakLen: 5
  };
  TH.settings = Object.assign({}, DEFAULT_SETTINGS, TH.LS.get('settings', {}));
  TH.saveSettings = function (patch) {
    Object.assign(TH.settings, patch);
    TH.LS.set('settings', TH.settings);
    TH.applySettings();
  };
  TH.applySettings = function () {
    document.documentElement.style.setProperty('--accent', TH.settings.accent || DEFAULT_SETTINGS.accent);
    if (TH.atlas) TH.atlas.setShimmer(!!TH.settings.shimmer && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  };
  /** The year Travis is in now: from Settings, else from content/vault.json. */
  TH.currentYear = function () { return +TH.settings.currentYear || (TH.vault && TH.vault.program.currentYear) || 1; };
  TH.YEAR_COLORS = { 1: '#8FF5DA', 2: '#86DDF7', 3: '#BBA4FF', 4: '#E59BF4' };
  TH.yearColor = (y) => TH.YEAR_COLORS[y] || 'var(--muted)';
  TH.yearName = (y) => 'Year ' + y;
  TH.years = () => Array.from(new Set(TH.vault.courses.map((c) => c.year))).sort();

  /* ---------- Load content shipped in the repo ---------- */
  TH.load = async function () {
    const bust = '?v=' + (TH.VERSION || '1');
    const [vault, quiz] = await Promise.all([
      fetch('content/vault.json' + bust).then((r) => { if (!r.ok) throw new Error('vault.json ' + r.status); return r.json(); }),
      fetch('content/quiz.json' + bust).then((r) => (r.ok ? r.json() : [])).catch(() => [])
    ]);
    TH.vault = vault;
    TH.quizBank = quiz;
    await Promise.all(vault.notes.map(async (n) => {
      try { const r = await fetch(n.path + bust); n.body = r.ok ? await r.text() : ''; }
      catch (e) { n.body = ''; }
    }));
  };

  /* ---------- Merged accessors (repo content + things added in this browser) ---------- */
  TH.courses = function () {
    const extraWeeks = TH.LS.get('userWeeks', {});
    return TH.vault.courses.map((c) => {
      const nums = new Set((c.weeks || []).map((w) => w.n));
      const weeks = (c.weeks || []).map((w) => Object.assign({}, w));
      (extraWeeks[c.id] || []).forEach((n) => { if (!nums.has(n)) { weeks.push({ n, title: '', date: '', notes: [], files: [], local: true }); nums.add(n); } });
      weeks.sort((a, b) => a.n - b.n);
      return Object.assign({}, c, { weeks, status: c.year === TH.currentYear() ? 'current' : 'other' });
    });
  };
  TH.course = (id) => TH.courses().find((c) => c.id === id);
  TH.courseColor = (id) => { const c = TH.vault.courses.find((x) => x.id === id); return c ? c.color : 'var(--muted)'; };
  TH.courseName = (id) => { if (id === 'all') return 'All classes'; const c = TH.vault.courses.find((x) => x.id === id); return c ? TH.yearName(c.year) + ' · ' + c.name : 'General'; };
  /** "Week 3", or a section label such as "RD1" for courses not organised by week (e.g. the thesis). */
  TH.weekLabel = function (courseId, n) {
    const c = TH.vault.courses.find((x) => x.id === courseId);
    const w = c && (c.weeks || []).find((x) => x.n === n);
    return w && w.label ? w.label : 'Week ' + n;
  };
  TH.courseShort = (id) => { if (id === 'all') return 'ALL'; const c = TH.vault.courses.find((x) => x.id === id); return c ? c.short : '—'; };

  TH.notes = function () {
    const local = TH.LS.get('userNotes', []).map((n) => Object.assign({ local: true }, n));
    return TH.vault.notes.concat(local);
  };
  TH.note = (id) => TH.notes().find((n) => n.id === id);

  TH.files = function () {
    const local = TH.LS.get('userFiles', []).map((f) => Object.assign({ local: true }, f));
    return TH.vault.files.concat(local);
  };
  TH.file = (id) => TH.files().find((f) => f.id === id);

  TH.deadlines = function () {
    const done = TH.LS.get('doneDeadlines', {});
    const local = TH.LS.get('userDeadlines', []).map((d) => Object.assign({ local: true }, d));
    return TH.vault.deadlines.concat(local)
      .map((d) => Object.assign({}, d, { done: !!done[d.id], when: TH.dateAt(d.date, d.time) }))
      .sort((a, b) => a.when - b.when);
  };
  TH.upcoming = function (n) {
    const now = new Date();
    return TH.deadlines().filter((d) => !d.done && TH.endOfDeadline(d) >= now).slice(0, n || 999);
  };

  TH.library = function (kind) {
    const local = (TH.LS.get('userLibrary', {})[kind] || []).map((x) => Object.assign({ local: true }, x));
    return (TH.vault.library[kind] || []).concat(local);
  };

  TH.extras = function (courseId) {
    const c = TH.vault.courses.find((x) => x.id === courseId);
    const local = (TH.LS.get('userExtras', {})[courseId] || []).map((x) => Object.assign({ local: true }, x));
    return ((c && c.extras) || []).concat(local);
  };

  /* ---------- Recently viewed ---------- */
  TH.addRecent = function (item) {
    if (!item || !item.href) return;
    let list = TH.LS.get('recent', []).filter((r) => r.href !== item.href);
    list.unshift(Object.assign({ ts: Date.now() }, item));
    TH.LS.set('recent', list.slice(0, 12));
    TH.renderRecent && TH.renderRecent();
  };

  /* ---------- Dates ---------- */
  TH.parseDate = function (s) {
    if (!s) return null;
    const [y, m, d] = s.split('-').map(Number);
    return new Date(y, m - 1, d);
  };
  TH.dateAt = function (s, time) {
    const d = TH.parseDate(s);
    if (!d) return null;
    const m = /(\d{1,2}):(\d{2})/.exec(time || '');
    if (m) d.setHours(+m[1], +m[2]); else d.setHours(23, 59);
    return d;
  };
  TH.endOfDeadline = function (d) {
    const base = TH.parseDate(d.date);
    const times = (d.time || '').match(/\d{1,2}:\d{2}/g);
    const t = times ? times[times.length - 1] : '23:59';
    const [h, mi] = t.split(':').map(Number);
    base.setHours(h, mi);
    return base;
  };
  TH.iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  TH.today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  TH.daysUntil = function (s) {
    const d = TH.parseDate(s);
    return Math.round((d - TH.today()) / 86400000);
  };
  TH.relDays = function (s) {
    const n = TH.daysUntil(s);
    if (n === 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    if (n === -1) return 'Yesterday';
    if (n < 0) return Math.abs(n) + ' days ago';
    if (n < 14) return 'In ' + n + ' days';
    return 'In ' + Math.round(n / 7) + ' weeks';
  };
  TH.fmt = function (s, opts) {
    const d = typeof s === 'string' ? TH.parseDate(s) : s;
    if (!d) return '';
    return d.toLocaleDateString('en-GB', opts || { day: 'numeric', month: 'short', year: 'numeric' });
  };

  /* ---------- Misc helpers ---------- */
  TH.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  };
  TH.uid = (p) => (p || 'u') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  TH.size = function (b) {
    if (!b && b !== 0) return '';
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b / 1024).toFixed(0) + ' KB';
    return (b / 1048576).toFixed(1) + ' MB';
  };
  TH.md = function (src) {
    const html = window.marked ? marked.parse(src || '', { gfm: true, breaks: false }) : '<pre>' + TH.esc(src) + '</pre>';
    return window.DOMPurify ? DOMPurify.sanitize(html) : html;
  };
  TH.slug = (s) => String(s).toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  TH.typeLabel = function (t) {
    if (!t) return '';
    if (/^RD\d+/.test(t)) return 'Hand-in';
    if (t === 'FMT') return 'Thesis';
    return t;
  };
  TH.shuffle = function (arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  TH.download = function (filename, content, type) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: type || 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  /** Open or download a file record (repo file or browser-stored file). */
  TH.openFile = async function (fileId, mode) {
    const f = TH.file(fileId);
    if (!f) return;
    TH.addRecent({ type: 'File', title: f.title, href: '#/file/' + f.id, course: f.course });
    if (!f.local) {
      if (mode === 'download') {
        const a = document.createElement('a');
        a.href = f.path; a.download = f.path.split('/').pop(); document.body.appendChild(a); a.click(); a.remove();
      } else window.open(f.path, '_blank', 'noopener');
      return;
    }
    try {
      const rec = await TH.idb.get(f.id);
      if (!rec) return TH.toast('This file isn’t stored in this browser.');
      if (mode === 'download') return TH.download(f.name || f.title, rec.blob);
      const url = URL.createObjectURL(rec.blob);
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { TH.toast('Couldn’t open the file: ' + e.message); }
  };
})();
