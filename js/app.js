/* Travis Study Hub — router and boot */
(function () {
  'use strict';
  const TH = window.TH;
  TH.VERSION = '1';

  const TITLES = { home: 'Atlas', calendar: 'Calendar', library: 'Research library', tools: 'Study tools', settings: 'Settings', search: 'Search' };

  function parse() {
    const h = location.hash.replace(/^#/, '') || '/';
    const [path, qs] = h.split('?');
    const parts = path.split('/').filter(Boolean);
    return { name: parts[0] || 'home', arg: parts[1] || '', params: new URLSearchParams(qs || '') };
  }

  TH.refresh = function () { render(true); };

  function render(keepScroll) {
    const { name, arg, params } = parse();
    const view = document.getElementById('view');
    const y = window.scrollY;
    const onMap = name === 'home' || name === 'year';
    const fn = onMap ? TH.views.home : TH.views[name];
    TH.index = null; // rebuild search index lazily after any change
    document.body.classList.toggle('on-map', onMap);
    view.className = '';
    if (!onMap && TH.atlas) TH.atlas.setVisible(false);
    if (!fn) {
      view.innerHTML = '<div class="notfound"><h1 class="display sm">Page not found</h1><p><a href="#/">Back to the atlas</a></p></div>';
    } else {
      try { fn(view, params, arg, name); }
      catch (e) { console.error(e); view.innerHTML = '<div class="notfound"><h1 class="display sm">Something broke on this page</h1><p>' + TH.esc(e.message) + '</p><p><a href="#/">Back to the atlas</a></p></div>'; }
    }
    const courseId = name === 'course' ? arg : name === 'note' && TH.note(arg) ? TH.note(arg).course : '';
    TH.renderSidebar();
    TH.setActiveNav(name, courseId, arg);
    if (!(name === 'tools' && arg === 'focus' && TH.timer && TH.timer.running)) {
      let t = TITLES[name] || '';
      if (name === 'year') t = TH.yearName(+arg);
      if (name === 'course' && TH.course(arg)) t = TH.courseName(arg);
      if (name === 'note' && TH.note(arg)) t = TH.note(arg).title;
      document.title = (t && name !== 'home' ? t + ' · ' : '') + 'Travis Study Hub';
    }
    TH.hydrateIcons(view);
    TH.paintTimer && TH.paintTimer();
    if (keepScroll) window.scrollTo(0, y);
    else if (!params.get('q') && !params.get('item') && !params.get('week') && !params.get('s')) { window.scrollTo(0, 0); }
    document.body.classList.remove('nav-open');
  }

  async function boot() {
    TH.applySettings();
    TH.hydrateIcons(document);
    const view = document.getElementById('view');
    view.innerHTML = '<div class="loading"><span></span>Unrolling the map…</div>';
    try {
      await TH.load();
    } catch (e) {
      view.innerHTML = '<div class="notfound"><h1 class="display sm">Couldn’t load the classes</h1><p>' + TH.esc(e.message) + '. If you opened index.html straight from your computer, run it through a local server or open the GitHub Pages link instead.</p></div>';
      return;
    }
    TH.initPalette();
    document.getElementById('topSearch').addEventListener('click', () => TH.openPalette());
    document.getElementById('sideSearch').addEventListener('click', () => TH.openPalette());
    document.getElementById('quickAdd').addEventListener('click', () => {
      const { name, arg } = parse();
      const n = name === 'note' && TH.note(arg);
      TH.deadlineDialog(name === 'course' ? { course: arg } : n ? { course: n.course } : {});
    });
    document.getElementById('menuBtn').addEventListener('click', () => document.body.classList.add('nav-open'));
    document.getElementById('closeNav').addEventListener('click', () => document.body.classList.remove('nav-open'));
    document.getElementById('scrim').addEventListener('click', () => document.body.classList.remove('nav-open'));
    window.addEventListener('hashchange', () => render(false));
    render(false);
  }
  document.addEventListener('DOMContentLoaded', boot);
})();
