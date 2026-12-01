/* Travis Study Hub — the atlas (home and year views) */
(function () {
  'use strict';
  const TH = window.TH;
  const esc = TH.esc;
  const pad = (n) => String(n).padStart(2, '0');

  let loading = null;
  /** Load the 3D map once and keep it alive between pages. */
  function ensureAtlas() {
    if (TH.atlas) return Promise.resolve(TH.atlas);
    if (loading) return loading;
    const stage = document.getElementById('atlas');
    stage.classList.add('is-loading');
    loading = import('./map.js?v=' + TH.VERSION).then((m) => {
      TH.atlas = m.createMap(stage, {
        shimmer: !!TH.settings.shimmer,
        onPick: (y) => { location.hash = y ? '/year/' + y : '/'; },
        onHover: (y) => document.querySelectorAll('.cont-label').forEach((b) => b.classList.toggle('hover', +b.dataset.year === y))
      });
      stage.classList.remove('is-loading');
      stage.classList.add('is-ready');
      return TH.atlas;
    }).catch((e) => {
      console.warn('Atlas unavailable:', e);
      stage.classList.remove('is-loading');
      stage.classList.add('is-failed');
      document.body.classList.add('no-atlas');
      loading = null;
      throw e;
    });
    return loading;
  }

  const classStats = (c) => {
    const nNotes = TH.notes().filter((n) => n.course === c.id).length;
    const nFiles = TH.files().filter((f) => f.course === c.id).length;
    return nNotes + (nNotes === 1 ? ' note' : ' notes') + ' · ' + nFiles + (nFiles === 1 ? ' file' : ' files');
  };

  function upNext(list, emptyText) {
    return list.length
      ? '<ul class="dl-list compact">' + list.map((d) => TH.deadlineRow(d)).join('') + '</ul>'
      : '<p class="empty sm">' + emptyText + '</p>';
  }

  /* Fallback when WebGL isn't available: the same years and classes, as a plain chart. */
  function fallback(year) {
    const cs = TH.courses();
    return '<div class="atlas-fallback">' + TH.years().filter((y) => !year || y === year).map((y) =>
      '<section class="fb-year" style="--c:' + TH.yearColor(y) + '"><h2><a href="#/year/' + y + '"><span class="fb-n">' + pad(y) + '</span>' + TH.yearName(y) + '</a></h2><ul>' +
      cs.filter((c) => c.year === y).map((c) => '<li><a href="#/course/' + c.id + '"><span class="fb-code">' + esc(c.short) + '</span>' + esc(c.name) + '</a></li>').join('') + '</ul></section>').join('') + '</div>';
  }

  TH.views.home = function (view, params, arg, route) {
    const years = TH.years();
    const year = route === 'year' && years.includes(+arg) ? +arg : 0;
    const cs = TH.courses();
    const up = TH.upcoming();
    const cur = TH.currentYear();
    view.classList.add('map-view');

    const contLabels = years.map((y) => {
      const list = cs.filter((c) => c.year === y);
      const dl = up.filter((d) => list.some((c) => c.id === d.course)).length;
      return '<button type="button" class="cont-label' + (year && y !== year ? ' dim' : '') + (y === year ? ' on' : '') + '" data-year="' + y + '" data-anchor-year="' + y + '" style="--c:' + TH.yearColor(y) + '" aria-label="' + TH.yearName(y) + ': show its ' + list.length + ' classes">' +
        '<span class="cl-k">Year</span><span class="cl-n">' + pad(y) + '</span>' +
        (!year ? '<span class="cl-s">' + list.length + ' classes' + (dl ? ' · ' + dl + ' due' : '') + (y === cur ? ' · now' : '') + '</span>' : '') + '</button>';
    }).join('');
    const pins = year ? cs.filter((c) => c.year === year).map((c, i) => {
      const nd = up.find((d) => d.course === c.id);
      return '<a class="pin-label" href="#/course/' + c.id + '" data-anchor-class="' + year + '-' + i + '" style="--c:' + c.color + '">' +
        '<span class="pl-code">' + esc(c.short) + '</span><span class="pl-name">' + esc(c.name) + '</span>' +
        (nd ? '<span class="pl-due">' + esc(nd.type) + ' · ' + esc(TH.relDays(nd.date)) + '</span>' : '') + '</a>';
    }).join('') : '';

    let panel;
    if (!year) {
      const recentNotes = TH.LS.get('recent', []).filter((r) => r.type === 'Note').slice(0, 1);
      const last = recentNotes[0] && TH.note(recentNotes[0].href.replace('#/note/', ''));
      panel =
        '<header class="atlas-head">' +
          '<p class="kicker">Study atlas · ' + esc(TH.vault.program.student) + '</p>' +
          '<h1 class="atlas-title">Four years, <br>one map</h1>' +
          '<p class="atlas-lede">Each continent is a year of uni, rising a little higher than the last. Pick one to land on its classes.</p>' +
          '<nav class="year-chips" aria-label="Years">' + years.map((y) => '<a class="year-chip" href="#/year/' + y + '" data-year="' + y + '" style="--c:' + TH.yearColor(y) + '"><span>' + pad(y) + '</span>' + TH.yearName(y) + (y === cur ? '<em>now</em>' : '') + '</a>').join('') + '</nav>' +
        '</header>' +
        '<aside class="atlas-card next-card" aria-labelledby="upH">' +
          '<div class="sec-head"><h2 id="upH">Up next</h2><a class="sec-link" href="#/calendar?view=agenda">All deadlines</a></div>' +
          upNext(up.slice(0, 3), 'No deadlines yet. Add one and it shows up here and on the calendar.') +
          (last ? '<a class="resume" href="#/note/' + last.id + '" style="--c:' + TH.courseColor(last.course) + '"><span class="r-k">Pick up where you left off · ' + esc(TH.courseShort(last.course)) + '</span><span class="r-t">' + esc(last.title) + '</span></a>' : '') +
        '</aside>';
    } else {
      const list = cs.filter((c) => c.year === year);
      const yUp = up.filter((d) => list.some((c) => c.id === d.course));
      const prev = years[years.indexOf(year) - 1], next = years[years.indexOf(year) + 1];
      panel =
        '<aside class="atlas-card year-card" style="--c:' + TH.yearColor(year) + '" aria-labelledby="yearH">' +
          '<a class="back-link" href="#/">' + TH.icon('left') + 'Whole atlas</a>' +
          '<p class="kicker">' + (year === cur ? 'This year' : year < cur ? 'Done' : 'Still to come') + '</p>' +
          '<h1 class="year-title" id="yearH"><span>Year</span>' + pad(year) + '</h1>' +
          '<ol class="class-list">' + list.map((c) => {
            const nd = up.find((d) => d.course === c.id);
            return '<li><a class="class-row" href="#/course/' + c.id + '" style="--c:' + c.color + '">' +
              '<span class="cr-code">' + esc(c.short) + '</span>' +
              '<span class="cr-text"><span class="cr-name">' + esc(c.name) + '</span><span class="cr-sub">' + (nd ? esc(nd.type) + ' · ' + esc(TH.relDays(nd.date)) : classStats(c)) + '</span></span>' + TH.icon('right', 'cr-go') + '</a></li>';
          }).join('') + '</ol>' +
          (yUp.length ? '<h2 class="sub-h">Up next this year</h2>' + upNext(yUp.slice(0, 3), '') : '') +
          '<div class="year-nav">' +
            (prev ? '<a class="btn btn-ghost sm" href="#/year/' + prev + '">' + TH.icon('left') + TH.yearName(prev) + '</a>' : '<span></span>') +
            (next ? '<a class="btn btn-ghost sm" href="#/year/' + next + '">' + TH.yearName(next) + TH.icon('right') + '</a>' : '<span></span>') +
          '</div>' +
        '</aside>';
    }

    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    view.innerHTML =
      '<div class="map-labels" id="mapLabels">' + contLabels + pins + '</div>' +
      '<div class="atlas-ui' + (year ? ' is-year' : '') + '">' + panel + '</div>' +
      (reduced ? '' : '<button type="button" class="shimmer-btn" id="shimmerBtn" aria-pressed="' + !TH.settings.shimmer + '">' + TH.icon(TH.settings.shimmer ? 'pause' : 'play') + '<span>' + (TH.settings.shimmer ? 'Pause shimmer' : 'Play shimmer') + '</span></button>') +
      '<div class="atlas-fb-slot"></div>';

    view.querySelectorAll('.cont-label').forEach((b) => {
      b.addEventListener('click', () => { const y = +b.dataset.year; location.hash = y === year ? '/' : '/year/' + y; });
      b.addEventListener('mouseenter', () => TH.atlas && TH.atlas.hoverYear(+b.dataset.year));
      b.addEventListener('mouseleave', () => TH.atlas && TH.atlas.hoverYear(0));
    });
    view.querySelectorAll('.year-chip').forEach((a) => {
      a.addEventListener('mouseenter', () => TH.atlas && TH.atlas.hoverYear(+a.dataset.year));
      a.addEventListener('mouseleave', () => TH.atlas && TH.atlas.hoverYear(0));
    });
    const sb = view.querySelector('#shimmerBtn');
    if (sb) sb.addEventListener('click', () => { TH.saveSettings({ shimmer: !TH.settings.shimmer }); TH.refresh(); });
    TH.bindDeadlineButtons(view);

    const firstLoad = !TH.atlas;
    ensureAtlas().then((atlas) => {
      atlas.setVisible(true);
      atlas.setLabels(view.querySelector('#mapLabels'));
      atlas.focus(year, firstLoad);
    }).catch(() => {
      const slot = view.querySelector('.atlas-fb-slot');
      if (slot) slot.innerHTML = fallback(year);
    });
  };
})();
