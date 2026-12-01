/* Travis Study Hub — Study tools */
(function () {
  'use strict';
  const TH = window.TH;
  const esc = TH.esc;

  const TOOLS = [
    { id: 'quiz', title: 'Practice quiz', icon: 'quiz', text: 'Multiple-choice questions written from your notes, with the reasoning after each answer.' },
    { id: 'flashcards', title: 'Flashcards', icon: 'cards', text: 'Flip through key ideas. Mark what you know and the rest comes back first.' },
    { id: 'focus', title: 'Focus timer', icon: 'clock', text: 'Pomodoro sessions logged against a class, so you can see where your time goes.' },
    { id: 'grades', title: 'Grade calculator', icon: 'calc', text: 'Your weighted average per class, and the mark you need on what’s left.' },
    { id: 'prep', title: 'Question prep', icon: 'chat', text: 'Write your answer to each discussion or exam question before the class.' }
  ];

  function questionsFor(course, note) {
    return TH.quizBank.filter((q) => (!course || q.course === course) && (!note || q.note === note));
  }
  // Notes that have quiz questions, in course order (week, then position) — used as "topics".
  function topicsFor(course) {
    if (!course) return [];
    const ids = Array.from(new Set(questionsFor(course).map((q) => q.note)));
    return ids.map(TH.note).filter(Boolean).sort((a, b) => (a.week || 0) - (b.week || 0));
  }
  const topicName = (n) => (n.week ? 'W' + n.week + ' ' : '') + n.title.split(':')[0];
  // Upcoming exams for courses that have quiz questions.
  function nextExams() {
    const now = new Date();
    return TH.deadlines().filter((d) => d.type === 'Exam' && !d.done && TH.endOfDeadline(d) >= now && questionsFor(d.course).length).slice(0, 2);
  }
  function examPrep(hist, known) {
    const exams = nextExams();
    if (!exams.length) return '';
    return '<section class="sec" aria-labelledby="examH"><div class="sec-head"><h2 id="examH">Exam prep</h2></div><div class="exam-grid">' + exams.map((d) => {
      const c = TH.course(d.course);
      const days = TH.daysUntil(d.date);
      const qs = questionsFor(d.course);
      const cardIds = deck().filter((x) => x.course === d.course).map((x) => x.id);
      const knownN = cardIds.filter((id) => known[id]).length;
      const scores = hist.filter((h) => h.course === d.course && !h.note).map((h) => Math.round(h.score / h.total * 100));
      const best = scores.length ? Math.max.apply(null, scores) : null;
      const topics = topicsFor(d.course);
      return '<div class="panel exam-card" style="--c:' + TH.courseColor(d.course) + '">' +
        '<div class="ex-top"><p class="ex-days"><b>' + (days <= 0 ? 'Today' : days) + '</b>' + (days > 0 ? '<span>' + (days === 1 ? 'day' : 'days') + ' to go</span>' : '') + '</p>' +
        '<div><p class="q-course"><span class="dot"></span>' + esc(c ? c.name : TH.courseName(d.course)) + '</p><h3 class="ex-title">' + esc(d.title) + '</h3><p class="muted">' + esc(TH.fmt(d.date, { weekday: 'long', day: 'numeric', month: 'long' })) + (d.time ? ' · ' + esc(d.time) : '') + '</p></div></div>' +
        '<ul class="ex-stats"><li><b>' + qs.length + '</b> questions</li><li><b>' + knownN + '/' + cardIds.length + '</b> cards known</li><li><b>' + (best == null ? '—' : best + '%') + '</b> best full quiz</li></ul>' +
        '<div class="ex-actions"><a class="btn btn-primary" href="#/tools/quiz?course=' + d.course + '">' + TH.icon('quiz') + 'Quiz the course</a><a class="btn btn-ghost" href="#/tools/flashcards?course=' + d.course + '">' + TH.icon('cards') + 'Flashcards</a><a class="btn btn-ghost" href="#/course/' + d.course + '">Notes</a></div>' +
        (topics.length > 1 ? '<p class="ex-topics-h">Drill one topic</p><div class="filters">' + topics.map((n) => '<a class="filter" href="#/tools/quiz?course=' + d.course + '&note=' + n.id + '">' + esc(topicName(n)) + ' <em>' + questionsFor(d.course, n.id).length + '</em></a>').join('') + '</div>' : '') +
      '</div>';
    }).join('') + '</div></section>';
  }
  function quizCourses() {
    const ids = Array.from(new Set(TH.quizBank.map((q) => q.course)));
    return ids.map((id) => TH.vault.courses.find((c) => c.id === id)).filter(Boolean);
  }
  function deckCourses() {
    const ids = new Set(deck().map((q) => q.course));
    return TH.vault.courses.filter((c) => ids.has(c.id));
  }
  const prepQuestions = () => (TH.vault.questions || []).map((q, i) => Object.assign({ id: 'v' + i }, q)).concat(TH.LS.get('userQuestions', []).map((q) => Object.assign({ own: true }, q)));
  function toolHead(title, sub) {
    return '<header class="page-head"><div><p class="crumb"><a href="#/tools">Study tools</a></p><h1 class="display sm">' + esc(title) + '</h1>' + (sub ? '<p class="page-sub">' + sub + '</p>' : '') + '</div></header>';
  }

  /* ---------- Index ---------- */
  function index(view) {
    const hist = TH.LS.get('quizHistory', []);
    const focusLog = TH.LS.get('focusLog', []);
    const mins = focusLog.reduce((a, b) => a + b.min, 0);
    const best = hist.length ? Math.max.apply(null, hist.map((h) => Math.round(h.score / h.total * 100))) : null;
    const stat = { quiz: hist.length ? hist.length + ' attempts · best ' + best + '%' : TH.quizBank.length + ' questions', flashcards: Object.keys(TH.LS.get('known', {})).length + ' of ' + deck().length + ' marked known', focus: mins ? mins + ' min logged' : 'Nothing logged yet', grades: Object.keys(TH.LS.get('grades', {})).length + ' classes with marks', prep: Object.keys(TH.LS.get('prepAnswers', {})).length + ' of ' + prepQuestions().length + ' answered' };
    view.innerHTML = '<header class="page-head"><div><p class="crumb">Study tools</p><h1 class="display sm">Study tools</h1><p class="page-sub">Quiz yourself, drill flashcards, time your study and track your marks.</p></div></header>' +
      examPrep(hist, TH.LS.get('known', {})) +
      '<div class="tool-grid">' + TOOLS.map((t) => '<a class="tool-card" href="#/tools/' + t.id + '">' + TH.icon(t.icon) + '<h2>' + t.title + '</h2><p>' + t.text + '</p><span class="tc-stat">' + stat[t.id] + '</span></a>').join('') + '</div>' +
      (hist.length ? '<section class="sec"><div class="sec-head"><h2>Recent quiz scores</h2></div><ul class="score-list">' + hist.slice(-6).reverse().map((h) =>
        '<li><span class="dot" style="--c:' + TH.courseColor(h.course) + '"></span>' + esc(h.course ? TH.courseName(h.course) : 'All classes') + (h.note && TH.note(h.note) ? ' · ' + esc(topicName(TH.note(h.note))) : h.retry ? ' · missed' : '') + '<span class="bar"><i style="width:' + Math.round(h.score / h.total * 100) + '%"></i></span><b>' + h.score + '/' + h.total + '</b><em>' + new Date(h.ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + '</em></li>').join('') + '</ul></section>' : '');
  }

  /* ---------- Quiz ---------- */
  let quiz = null;
  function quizSetup(view, params) {
    if (!TH.quizBank.length) {
      view.innerHTML = toolHead('Practice quiz') + '<div class="empty-state">' + TH.icon('quiz') + '<h3>No quiz questions yet</h3><p>Questions are written from the class notes and added to the site’s <code>content/quiz.json</code>. Once a class has notes, ask Bryce to add questions for it. Until then, make your own <a href="#/tools/flashcards">flashcards</a>.</p></div>';
      return;
    }
    const pre = params.get('course') || '';
    const preNote = params.get('note') || '';
    view.innerHTML = toolHead('Practice quiz', 'Questions are written from your notes. Each answer comes with the explanation and a link back to the source.') +
      '<form class="panel quiz-setup" id="qs">' +
        '<fieldset><legend>Class</legend><div class="choice-row">' +
          '<label class="choice"><input type="radio" name="course" value=""' + (!pre ? ' checked' : '') + '><span>All classes <em>' + TH.quizBank.length + '</em></span></label>' +
          quizCourses().map((c) => '<label class="choice" style="--c:' + c.color + '"><input type="radio" name="course" value="' + c.id + '"' + (pre === c.id ? ' checked' : '') + '><span><i class="dot"></i>' + esc(c.short + ' · ' + c.name) + ' <em>' + questionsFor(c.id).length + '</em></span></label>').join('') +
        '</div></fieldset>' +
        '<fieldset id="topicSet" hidden><legend>Topic</legend><div class="choice-row" id="topics"></div></fieldset>' +
        '<fieldset><legend>Length</legend><div class="choice-row">' +
          [5, 10, 0].map((n, i) => '<label class="choice"><input type="radio" name="len" value="' + n + '"' + (i === (preNote ? 2 : 0) ? ' checked' : '') + '><span>' + (n ? n + ' questions' : 'Every question') + '</span></label>').join('') +
        '</div></fieldset>' +
        '<button class="btn btn-primary" type="submit">' + TH.icon('play') + 'Start quiz</button>' +
      '</form>';
    const form = view.querySelector('#qs');
    const paintTopics = (sel) => {
      const course = new FormData(form).get('course');
      const topics = topicsFor(course);
      view.querySelector('#topicSet').hidden = topics.length < 2;
      view.querySelector('#topics').innerHTML = '<label class="choice"><input type="radio" name="note" value=""' + (!sel ? ' checked' : '') + '><span>All topics <em>' + questionsFor(course).length + '</em></span></label>' +
        topics.map((n) => '<label class="choice"><input type="radio" name="note" value="' + n.id + '"' + (sel === n.id ? ' checked' : '') + '><span>' + esc(topicName(n)) + ' <em>' + questionsFor(course, n.id).length + '</em></span></label>').join('');
    };
    paintTopics(preNote);
    form.querySelectorAll('input[name="course"]').forEach((r) => r.addEventListener('change', () => paintTopics('')));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const course = fd.get('course');
      const note = fd.get('note') || '';
      const len = +fd.get('len');
      let qs = TH.shuffle(questionsFor(course, note));
      if (len) qs = qs.slice(0, len);
      if (!qs.length) return TH.toast('No questions for that choice yet.');
      startQuiz(view, { course, note }, qs);
    });
  }
  function startQuiz(view, meta, qs) {
    quiz = Object.assign({ qs: qs.map((q) => { const order = TH.shuffle(q.options.map((_, i) => i)); return Object.assign({}, q, { order }); }), i: 0, score: 0, answered: false, misses: [] }, meta);
    quizStep(view);
  }
  function quizStep(view) {
    const q = quiz.qs[quiz.i];
    if (!q) return quizEnd(view);
    const n = TH.note(q.note);
    view.innerHTML = toolHead('Practice quiz') +
      '<div class="panel quiz">' +
        '<div class="q-progress"><span>Question ' + (quiz.i + 1) + ' of ' + quiz.qs.length + '</span><span class="bar"><i style="width:' + (quiz.i / quiz.qs.length * 100) + '%"></i></span><span>' + quiz.score + ' correct</span></div>' +
        '<p class="q-course"><span class="dot" style="--c:' + TH.courseColor(q.course) + '"></span>' + esc(TH.courseName(q.course)) + '</p>' +
        '<h2 class="q-text">' + esc(q.q) + '</h2>' +
        '<div class="q-options" role="group" aria-label="Answers">' + q.order.map((oi, k) => '<button type="button" class="q-opt" data-oi="' + oi + '"><span class="q-key">' + 'ABCD'[k] + '</span>' + esc(q.options[oi]) + '</button>').join('') + '</div>' +
        '<div class="q-feedback" id="qf" aria-live="polite"></div>' +
      '</div>';
    const fb = view.querySelector('#qf');
    const answer = (btn) => {
      if (quiz.answered) return;
      quiz.answered = true;
      const oi = +btn.dataset.oi;
      const right = oi === q.answer;
      if (right) quiz.score++; else quiz.misses.push(q);
      view.querySelectorAll('.q-opt').forEach((b) => { b.disabled = true; if (+b.dataset.oi === q.answer) b.classList.add('right'); });
      if (!right) btn.classList.add('wrong');
      fb.innerHTML = '<p class="verdict ' + (right ? 'ok' : 'no') + '">' + (right ? 'Correct.' : 'Not quite — the answer is “' + esc(q.options[q.answer]) + '”.') + '</p><p>' + esc(q.explain) + '</p>' +
        '<div class="q-next">' + (n ? '<a href="#/note/' + n.id + '" class="link">From: ' + esc(n.title) + '</a>' : '<span></span>') +
        '<button type="button" class="btn btn-primary" id="qNext">' + (quiz.i + 1 < quiz.qs.length ? 'Next question' : 'See results') + '</button></div>';
      view.querySelector('#qNext').focus();
      view.querySelector('#qNext').addEventListener('click', () => { quiz.i++; quiz.answered = false; quizStep(view); });
    };
    view.querySelectorAll('.q-opt').forEach((b) => b.addEventListener('click', () => answer(b)));
    view.querySelector('.quiz').addEventListener('keydown', (e) => {
      const k = 'abcd'.indexOf(e.key.toLowerCase());
      if (k >= 0 && !quiz.answered) { const b = view.querySelectorAll('.q-opt')[k]; if (b) answer(b); }
    });
    view.querySelector('.q-opt').focus();
  }
  function quizEnd(view) {
    const pct = Math.round(quiz.score / quiz.qs.length * 100);
    const hist = TH.LS.get('quizHistory', []);
    hist.push({ course: quiz.course, note: quiz.note || '', retry: !!quiz.retry, score: quiz.score, total: quiz.qs.length, ts: Date.now() });
    TH.LS.set('quizHistory', hist.slice(-50));
    const notesToReview = Array.from(new Set(quiz.misses.map((m) => m.note))).map(TH.note).filter(Boolean);
    view.innerHTML = toolHead('Practice quiz') +
      '<div class="panel quiz-end">' +
        '<p class="score-big">' + quiz.score + '<span>/' + quiz.qs.length + '</span></p>' +
        '<p class="score-msg">' + (pct === 100 ? 'Perfect score.' : pct >= 70 ? 'Solid — review the ones you missed below.' : 'Worth another pass through the notes below.') + '</p>' +
        (quiz.misses.length ? '<h3 class="sub-h">Review</h3><ul class="miss-list">' + quiz.misses.map((m) => '<li><strong>' + esc(m.q) + '</strong><span>' + esc(m.options[m.answer]) + '</span></li>').join('') + '</ul>' : '') +
        (notesToReview.length ? '<p class="review-notes">Re-read: ' + notesToReview.map((n) => '<a href="#/note/' + n.id + '">' + esc(n.title) + '</a>').join(', ') + '</p>' : '') +
        '<div class="q-next"><a class="btn btn-ghost" href="#/tools">All study tools</a><span class="q-next-r">' + (quiz.misses.length ? '<button type="button" class="btn btn-ghost" id="retry">' + TH.icon('reset') + 'Retry the ' + quiz.misses.length + ' missed</button>' : '') + '<button type="button" class="btn btn-primary" id="again">Try again</button></span></div>' +
      '</div>';
    view.querySelector('#again').addEventListener('click', () => quizSetup(view, new URLSearchParams((quiz.course ? 'course=' + quiz.course : '') + (quiz.note ? '&note=' + quiz.note : ''))));
    const retry = view.querySelector('#retry');
    if (retry) retry.addEventListener('click', () => startQuiz(view, { course: quiz.course, note: quiz.note, retry: true }, TH.shuffle(quiz.misses.map((m) => Object.assign({}, m)))));
  }

  /* ---------- Flashcards ---------- */
  function deck() {
    const fromQuiz = TH.quizBank.map((q, i) => ({ id: 'q' + i, course: q.course, front: q.q, back: q.options[q.answer], more: q.explain, note: q.note }));
    const own = TH.LS.get('userCards', []).map((c) => Object.assign({ own: true }, c));
    return fromQuiz.concat(own);
  }
  let fc = null;
  function flashcards(view, params) {
    const course = params.get('course') || '';
    const note = course ? params.get('note') || '' : '';
    const known = TH.LS.get('known', {});
    const topics = topicsFor(course);
    if (!fc || fc.course !== course || fc.note !== note) {
      const cards = deck().filter((c) => (!course || c.course === course) && (!note || c.note === note));
      // Unknown cards first, shuffled.
      fc = { course, note, cards: TH.shuffle(cards.filter((c) => !known[c.id])).concat(TH.shuffle(cards.filter((c) => known[c.id]))), i: 0, flipped: false };
    }
    const card = fc.cards[fc.i];
    const knownCount = fc.cards.filter((c) => known[c.id]).length;
    view.innerHTML = toolHead('Flashcards', 'Click the card or press Space to flip. Press → for “Got it”, ← for “Again”.') +
      '<div class="fc-bar"><div class="filters">' +
        '<a class="filter' + (!course ? ' on' : '') + '" href="#/tools/flashcards">All</a>' +
        deckCourses().map((c) => '<a class="filter' + (course === c.id ? ' on' : '') + '" style="--c:' + c.color + '" href="#/tools/flashcards?course=' + c.id + '"><span class="dot"></span>' + esc(c.short) + '</a>').join('') +
      '</div><span class="muted">' + knownCount + ' of ' + fc.cards.length + ' known</span>' +
      '<button type="button" class="btn btn-ghost sm" id="addCard">' + TH.icon('plus') + 'Add your own card</button></div>' +
      (topics.length > 1 ? '<div class="filters fc-topics" aria-label="Topic"><a class="filter' + (!note ? ' on' : '') + '" href="#/tools/flashcards?course=' + course + '">All topics</a>' + topics.map((n) => '<a class="filter' + (note === n.id ? ' on' : '') + '" href="#/tools/flashcards?course=' + course + '&note=' + n.id + '">' + esc(topicName(n)) + '</a>').join('') + '</div>' : '') +
      (card ? '<div class="fc-stage"><button type="button" class="flashcard' + (fc.flipped ? ' flipped' : '') + '" id="card" style="--c:' + TH.courseColor(card.course) + '" aria-label="Flashcard. ' + (fc.flipped ? 'Showing answer' : 'Showing question') + '. Press to flip.">' +
          '<span class="fc-face fc-front"><span class="fc-k">' + esc(TH.courseShort(card.course)) + (known[card.id] ? ' · known' : '') + '</span><span class="fc-t">' + esc(card.front) + '</span><span class="fc-hint">Show answer</span></span>' +
          '<span class="fc-face fc-back"><span class="fc-k">Answer</span><span class="fc-t">' + esc(card.back) + '</span>' + (card.more ? '<span class="fc-more">' + esc(card.more) + '</span>' : '') + '</span>' +
        '</button>' +
        '<div class="fc-controls"><button type="button" class="btn btn-ghost" id="again">' + TH.icon('reset') + 'Again</button><span class="muted">' + (fc.i + 1) + ' / ' + fc.cards.length + '</span><button type="button" class="btn btn-primary" id="got">' + TH.icon('check') + 'Got it</button></div>' +
        (card.own ? '<p class="center"><button type="button" class="link-btn danger" id="delCard">Delete this card</button></p>' : '') + '</div>'
        : '<div class="empty-state">' + TH.icon('cards') + '<h3>No cards yet</h3><p>Add your own card with the button above: a term or question on the front, the answer on the back.</p></div>');
    const flip = () => { fc.flipped = !fc.flipped; view.querySelector('#card').classList.toggle('flipped', fc.flipped); };
    const next = (gotIt) => {
      const k = TH.LS.get('known', {});
      if (gotIt) k[card.id] = true; else delete k[card.id];
      TH.LS.set('known', k);
      if (!gotIt) fc.cards.push(fc.cards.splice(fc.i, 1)[0]); else fc.i = (fc.i + 1) % fc.cards.length;
      fc.flipped = false;
      flashcards(view, params);
    };
    if (card) {
      view.querySelector('#card').addEventListener('click', flip);
      view.querySelector('#got').addEventListener('click', () => next(true));
      view.querySelector('#again').addEventListener('click', () => next(false));
      const dc = view.querySelector('#delCard');
      if (dc) dc.addEventListener('click', () => { TH.LS.set('userCards', TH.LS.get('userCards', []).filter((c) => c.id !== card.id)); fc = null; flashcards(view, params); });
      view.onkeydown = (e) => {
        if (document.getElementById('dlg').open || /input|textarea|select/i.test(e.target.tagName)) return;
        if (e.key === ' ' && e.target.id !== 'card') { e.preventDefault(); flip(); }
        else if (e.key === 'ArrowRight') next(true);
        else if (e.key === 'ArrowLeft') next(false);
      };
    }
    view.querySelector('#addCard').addEventListener('click', () => TH.dialog('Add a flashcard',
      '<label class="field"><span>Class</span><select name="course">' + TH.courseOptions(course || TH.defaultCourse()) + '</select></label>' +
      '<label class="field"><span>Front (question or term)</span><textarea name="front" rows="2" required></textarea></label>' +
      '<label class="field"><span>Back (answer)</span><textarea name="back" rows="3" required></textarea></label><p class="form-err" role="alert"></p>',
      { submit: 'Add card', onSubmit: (fd) => {
        const front = fd.get('front').trim(), back = fd.get('back').trim();
        if (!front || !back) throw new Error('Fill in both sides.');
        const list = TH.LS.get('userCards', []);
        list.push({ id: TH.uid('uc'), course: fd.get('course'), front, back });
        TH.LS.set('userCards', list); fc = null; TH.toast('Card added'); TH.refresh();
      } }));
  }

  /* ---------- Focus timer (keeps running while you browse) ---------- */
  const T = TH.timer = TH.timer || { mode: 'focus', left: null, running: false, course: '', h: null };
  function tick() {
    if (!T.running) return;
    T.left = Math.max(0, T.endAt - Date.now());
    if (T.left === 0) {
      T.running = false; clearInterval(T.h);
      if (T.mode === 'focus') {
        const log = TH.LS.get('focusLog', []);
        log.push({ course: T.course, min: TH.settings.focusLen, ts: Date.now() });
        TH.LS.set('focusLog', log.slice(-500));
        beep(); TH.toast('Focus session done — take a ' + TH.settings.breakLen + '-minute break');
        T.mode = 'break'; T.left = TH.settings.breakLen * 60000;
      } else { beep(); TH.toast('Break over — ready for another round?'); T.mode = 'focus'; T.left = TH.settings.focusLen * 60000; }
      if (location.hash.startsWith('#/tools/focus')) TH.refresh();
    }
    paintTimer();
  }
  function beep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.25].forEach((t) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = 660; g.gain.setValueAtTime(0.15, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.22); o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.25); });
    } catch (e) {}
  }
  const mmss = (ms) => { const s = Math.ceil(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  function paintTimer() {
    const pill = document.getElementById('timerPill');
    if (pill) { pill.hidden = !T.running; pill.innerHTML = TH.icon('clock') + mmss(T.left || 0); }
    const big = document.getElementById('bigTime');
    if (big) {
      big.textContent = mmss(T.left);
      const total = (T.mode === 'focus' ? TH.settings.focusLen : TH.settings.breakLen) * 60000;
      const ring = document.getElementById('ringFg');
      if (ring) ring.style.strokeDashoffset = (1 - T.left / total) * 691;
      document.title = (T.running ? mmss(T.left) + ' · ' : '') + 'Focus timer · Travis Study Hub';
    }
  }
  function focus(view) {
    if (T.left == null) T.left = TH.settings.focusLen * 60000;
    const log = TH.LS.get('focusLog', []);
    const byCourse = {};
    log.forEach((l) => (byCourse[l.course || ''] = (byCourse[l.course || ''] || 0) + l.min));
    const max = Math.max.apply(null, Object.values(byCourse).concat([1]));
    const todayMin = log.filter((l) => new Date(l.ts).toDateString() === new Date().toDateString()).reduce((a, b) => a + b.min, 0);
    view.innerHTML = toolHead('Focus timer', 'Work in ' + TH.settings.focusLen + '-minute rounds with ' + TH.settings.breakLen + '-minute breaks. Change the lengths in Settings.') +
      '<div class="focus-layout">' +
        '<div class="panel timer-panel">' +
          '<p class="t-mode">' + (T.mode === 'focus' ? 'Focus' : 'Break') + '</p>' +
          '<div class="ring"><svg viewBox="0 0 240 240" aria-hidden="true"><circle cx="120" cy="120" r="110" class="ring-bg"/><circle cx="120" cy="120" r="110" class="ring-fg" id="ringFg" stroke-dasharray="691"/></svg><span id="bigTime" class="big-time">' + mmss(T.left) + '</span></div>' +
          '<label class="field inline"><span>Studying</span><select id="tCourse">' + TH.courseOptions(T.course, { allowNone: true }) + '</select></label>' +
          '<div class="t-controls"><button type="button" class="btn btn-ghost" id="tReset">' + TH.icon('reset') + 'Reset</button><button type="button" class="btn btn-primary" id="tGo">' + TH.icon(T.running ? 'pause' : 'play') + (T.running ? 'Pause' : 'Start') + '</button><button type="button" class="btn btn-ghost" id="tSkip">' + (T.mode === 'focus' ? 'Skip to break' : 'Skip break') + '</button></div>' +
        '</div>' +
        '<div class="panel"><h2 class="panel-h">Time logged</h2><p class="muted">' + todayMin + ' min today · ' + log.reduce((a, b) => a + b.min, 0) + ' min in total</p>' +
          (Object.keys(byCourse).length ? '<ul class="score-list">' + Object.entries(byCourse).sort((a, b) => b[1] - a[1]).map(([cid, m]) => '<li><span class="dot" style="--c:' + TH.courseColor(cid) + '"></span>' + esc(cid ? TH.courseName(cid) : 'No class') + '<span class="bar"><i style="width:' + Math.round(m / max * 100) + '%;background:' + TH.courseColor(cid) + '"></i></span><b>' + m + ' min</b></li>').join('') + '</ul>' : '<p class="empty sm">Finish a focus round and it’s logged here.</p>') +
        '</div>' +
      '</div>';
    paintTimer();
    view.querySelector('#tCourse').addEventListener('change', (e) => { T.course = e.target.value; });
    view.querySelector('#tGo').addEventListener('click', () => {
      if (T.running) { T.running = false; clearInterval(T.h); }
      else { T.running = true; T.endAt = Date.now() + T.left; clearInterval(T.h); T.h = setInterval(tick, 250); }
      focus(view);
    });
    view.querySelector('#tReset').addEventListener('click', () => { T.running = false; clearInterval(T.h); T.mode = 'focus'; T.left = TH.settings.focusLen * 60000; focus(view); paintTimer(); });
    view.querySelector('#tSkip').addEventListener('click', () => { T.running = false; clearInterval(T.h); T.mode = T.mode === 'focus' ? 'break' : 'focus'; T.left = (T.mode === 'focus' ? TH.settings.focusLen : TH.settings.breakLen) * 60000; focus(view); paintTimer(); });
  }
  TH.paintTimer = paintTimer;

  /* ---------- Grade calculator ---------- */
  function grades(view, params) {
    const all = TH.LS.get('grades', {});
    const course = params.get('course') || TH.LS.get('gradesCourse', '') || TH.defaultCourse();
    const rows = (all[course] && all[course].rows) || [{ name: '', weight: '', mark: '' }];
    const target = (all[course] && all[course].target) || '';
    view.innerHTML = toolHead('Grade calculator', 'Add each piece of assessment with its weight. Leave the mark empty for anything you haven’t done yet. Saved in this browser.') +
      '<div class="calc-layout">' +
        '<form class="panel calc-in" id="gForm">' +
          '<label class="field"><span>Class</span><select name="course" id="gCourse">' + TH.courseOptions(course) + '</select></label>' +
          '<div class="g-head" aria-hidden="true"><span>Assessment</span><span>Weight %</span><span>Mark %</span><span></span></div>' +
          '<ol class="g-rows" id="gRows">' + rows.map((r, i) =>
            '<li class="g-row"><input name="name" aria-label="Assessment ' + (i + 1) + ' name" placeholder="e.g. Midterm exam" value="' + esc(r.name) + '" maxlength="60">' +
            '<input name="weight" type="number" min="0" max="100" step="any" aria-label="Weight in percent" value="' + esc(r.weight) + '">' +
            '<input name="mark" type="number" min="0" max="100" step="any" aria-label="Mark in percent" value="' + esc(r.mark) + '">' +
            '<button type="button" class="icon-btn sm" data-del-row="' + i + '" aria-label="Remove this row">' + TH.icon('x') + '</button></li>').join('') + '</ol>' +
          '<button type="button" class="btn btn-ghost sm" id="gAdd">' + TH.icon('plus') + 'Add assessment</button>' +
          '<label class="field"><span>Final mark you’re aiming for <em>(%, optional)</em></span><input name="target" id="gTarget" type="number" min="0" max="100" step="any" value="' + esc(target) + '"></label>' +
        '</form>' +
        '<div class="calc-out" id="gOut"></div>' +
      '</div>';
    const form = view.querySelector('#gForm');
    const out = view.querySelector('#gOut');
    const read = () => Array.from(form.querySelectorAll('.g-row')).map((li) => ({ name: li.querySelector('[name=name]').value, weight: li.querySelector('[name=weight]').value, mark: li.querySelector('[name=mark]').value }));
    const save = () => {
      const a = TH.LS.get('grades', {});
      const rs = read();
      const tgt = view.querySelector('#gTarget').value;
      if (rs.some((r) => r.name || r.weight || r.mark) || tgt) a[course] = { rows: rs, target: tgt }; else delete a[course];
      TH.LS.set('grades', a);
    };
    const run = () => {
      const rs = read().map((r) => ({ w: parseFloat(r.weight) || 0, m: r.mark === '' ? null : parseFloat(r.mark) }));
      const done = rs.filter((r) => r.m != null && r.w > 0);
      const wDone = done.reduce((a, r) => a + r.w, 0);
      const wAll = rs.reduce((a, r) => a + r.w, 0);
      const earned = done.reduce((a, r) => a + r.w * r.m / 100, 0);
      const avg = wDone ? earned / wDone * 100 : null;
      const tgt = parseFloat(view.querySelector('#gTarget').value);
      const left = Math.max(0, wAll - wDone);
      const need = !isNaN(tgt) && left > 0 ? (tgt - earned) / left * 100 : null;
      const metric = (k, v, l, f) => '<div class="metric"><span class="m-k">' + k + '</span><span class="m-v">' + v + '</span><span class="m-l">' + l + '</span>' + (f ? '<span class="m-f">' + f + '</span>' : '') + '</div>';
      out.innerHTML =
        metric('AVG', avg == null ? '—' : avg.toFixed(1) + '%', 'Average on marked work', 'weighted by each part’s weight') +
        metric('DONE', wDone.toFixed(0) + '%', 'Of the class weight marked', wAll && Math.round(wAll) !== 100 ? 'weights add up to ' + wAll.toFixed(0) + '%, not 100%' : '') +
        metric('BANKED', earned.toFixed(1) + '%', 'Already earned towards the final mark', '') +
        metric('NEED', need == null ? '—' : need > 100 ? 'Over 100%' : need <= 0 ? 'Reached' : need.toFixed(1) + '%', isNaN(tgt) ? 'Set a target to see this' : 'Average needed on the remaining ' + left.toFixed(0) + '%', '');
    };
    form.addEventListener('input', () => { save(); run(); });
    view.querySelector('#gCourse').addEventListener('change', (e) => { TH.LS.set('gradesCourse', e.target.value); location.hash = '/tools/grades?course=' + e.target.value; });
    view.querySelector('#gAdd').addEventListener('click', () => {
      const a = TH.LS.get('grades', {});
      a[course] = { rows: read().concat([{ name: '', weight: '', mark: '' }]), target: view.querySelector('#gTarget').value };
      TH.LS.set('grades', a); grades(view, params);
      const ins = view.querySelectorAll('.g-row [name=name]'); ins[ins.length - 1].focus();
    });
    view.querySelectorAll('[data-del-row]').forEach((b) => b.addEventListener('click', () => {
      const rs = read(); rs.splice(+b.dataset.delRow, 1);
      const a = TH.LS.get('grades', {});
      a[course] = { rows: rs.length ? rs : [{ name: '', weight: '', mark: '' }], target: view.querySelector('#gTarget').value };
      TH.LS.set('grades', a); grades(view, params);
    }));
    run();
  }

  /* ---------- Question prep ---------- */
  function prep(view) {
    const answers = TH.LS.get('prepAnswers', {});
    const qs = prepQuestions().slice().sort((a, b) => TH.courseName(a.course).localeCompare(TH.courseName(b.course)));
    let lastCourse = null;
    view.innerHTML = toolHead('Question prep', 'Add the questions you’ll be asked in class or in an exam, then write your answer. Answers save as you type, in this browser.') +
      '<div class="tab-tools"><button type="button" class="btn btn-primary" id="addQ">' + TH.icon('plus') + 'Add a question</button></div>' +
      (qs.length ? '<div class="debates">' + qs.map((d) => {
        let h = '';
        if (d.course !== lastCourse) { h = '<h2 class="sub-h"><span class="dot" style="--c:' + TH.courseColor(d.course) + '"></span>' + esc(TH.courseName(d.course)) + '</h2>'; lastCourse = d.course; }
        return h + '<div class="debate"><label for="pq-' + esc(d.id) + '">' + (d.section ? '<span class="db-sec">' + esc(d.section) + '</span>' : '') + esc(d.q) + '</label><textarea id="pq-' + esc(d.id) + '" data-q="' + esc(d.id) + '" rows="3" placeholder="Your answer, and one piece of evidence from class…">' + esc(answers[d.id] || '') + '</textarea>' +
          '<span class="db-foot"><span class="saved" aria-live="polite"></span>' + (d.own ? '<button type="button" class="link-btn danger" data-del-q="' + esc(d.id) + '">Delete question</button>' : '') + '</span></div>';
      }).join('') + '</div>' : '<div class="empty-state">' + TH.icon('chat') + '<h3>No questions yet</h3><p>Add a question you expect in class or in an exam, then practise your answer here.</p></div>');
    let t;
    view.querySelectorAll('textarea[data-q]').forEach((ta) => ta.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const a = TH.LS.get('prepAnswers', {});
        if (ta.value.trim()) a[ta.dataset.q] = ta.value; else delete a[ta.dataset.q];
        TH.LS.set('prepAnswers', a);
        const s = ta.parentNode.querySelector('.saved'); s.textContent = 'Saved'; setTimeout(() => (s.textContent = ''), 1200);
      }, 400);
    }));
    view.querySelectorAll('[data-del-q]').forEach((b) => b.addEventListener('click', () => {
      if (!confirm('Delete this question and your answer?')) return;
      TH.LS.set('userQuestions', TH.LS.get('userQuestions', []).filter((q) => q.id !== b.dataset.delQ));
      const a = TH.LS.get('prepAnswers', {}); delete a[b.dataset.delQ]; TH.LS.set('prepAnswers', a);
      prep(view);
    }));
    view.querySelector('#addQ').addEventListener('click', () => TH.dialog('Add a question',
      '<label class="field"><span>Class</span><select name="course">' + TH.courseOptions(TH.defaultCourse()) + '</select></label>' +
      '<label class="field"><span>Question</span><textarea name="q" rows="3" required maxlength="400"></textarea></label><p class="form-err" role="alert"></p>',
      { submit: 'Add question', onSubmit: (fd) => {
        const q = fd.get('q').trim();
        if (!q) throw new Error('Write the question first.');
        const list = TH.LS.get('userQuestions', []);
        list.push({ id: TH.uid('uq'), course: fd.get('course'), q });
        TH.LS.set('userQuestions', list); TH.toast('Question added'); prep(view);
      } }));
  }

  TH.views.tools = function (view, params, sub) {
    view.onkeydown = null;
    if (sub === 'quiz') return quiz && params.get('resume') ? quizStep(view) : quizSetup(view, params);
    if (sub === 'flashcards') return flashcards(view, params);
    if (sub === 'focus') return focus(view);
    if (sub === 'grades') return grades(view, params);
    if (sub === 'prep') return prep(view);
    index(view);
  };
})();
