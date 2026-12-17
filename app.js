/*
 * 架构蓝图 · 系统架构设计师题库（MVP）
 * 纯原生 JS 单页应用：章节小测 / 模拟考试 / 错题本 / 学习记录
 */
(function () {
  'use strict';

  /* ---------------- 常量与题库索引 ---------------- */
  var BANK = window.QUESTION_BANK;
  var QUESTIONS = BANK.questions;
  var CHAPTERS = BANK.chapters;
  var QUESTION_MAP = {};
  var CHAPTER_MAP = {};
  QUESTIONS.forEach(function (q) { QUESTION_MAP[q.id] = q; });
  CHAPTERS.forEach(function (c) { CHAPTER_MAP[c.id] = c; });

  var STORE_KEY = 'ruankao-arch-v1';
  var LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];
  var MOCK_COUNT = Math.min(40, QUESTIONS.length);
  var MOCK_MINUTES = MOCK_COUNT * 2; // 正式考试 75 题 / 150 分钟，即 2 分钟/题
  var PASS_SCORE = 45;               // 75 分制合格线

  /* ---------------- 图标 ---------------- */
  var ICONS = {
    brand: '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 21 8l-9 5-9-5 9-5Z" stroke="#f2b53c"/><path d="M3 12l9 5 9-5" stroke="#5cc8d6"/><path d="M3 16l9 5 9-5" stroke="#5cc8d6" opacity=".55"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5v-15Z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20"/><path d="M8 7h8M8 11h6"/></svg>',
    wrong: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h14a1 1 0 0 1 1 1v15l-8-4-8 4V5a1 1 0 0 1 1-1Z"/><path d="M9.5 9.5l5 5M14.5 9.5l-5 5"/></svg>',
    records: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
    arrowRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h4"/></svg>',
    caret: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5-11-6.5Z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4v7h-7"/></svg>'
  };

  /* ---------------- 安全插入 HTML（所有题库文本均经 esc 转义） ---------------- */
  function setHTML(el, html) {
    var range = document.createRange();
    range.selectNodeContents(el);
    var frag = range.createContextualFragment(html);
    el.replaceChildren(frag);
  }

  /* ---------------- 本地存储 ---------------- */
  function defaultProgress() {
    return { seen: {}, wrong: {}, history: [] };
  }
  function loadProgress() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaultProgress();
      var data = JSON.parse(raw);
      return {
        seen: data && data.seen && typeof data.seen === 'object' ? data.seen : {},
        wrong: data && data.wrong && typeof data.wrong === 'object' ? data.wrong : {},
        history: data && Array.isArray(data.history) ? data.history : []
      };
    } catch (e) {
      return defaultProgress();
    }
  }
  function saveProgress() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(progress)); } catch (e) { /* 隐私模式下忽略 */ }
  }
  var progress = loadProgress();

  /* ---------------- 工具函数 ---------------- */
  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return pad2(m) + ':' + pad2(s);
  }
  function fmtDate(ts) {
    var d = new Date(ts);
    return pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function fmtDur(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return m > 0 ? m + '分' + pad2(s) + '秒' : s + '秒';
  }
  function pct(a, b) { return b > 0 ? Math.round(a / b * 100) : 0; }

  function replaceRoute(r) {
    try { history.replaceState(null, '', '#/' + r); }
    catch (e) { location.hash = '#/' + r; }
  }
  function route() {
    return location.hash.replace(/^#\/?/, '') || 'home';
  }

  /* ---------------- 运行态 ---------------- */
  var session = null;       // 当前答题会话
  var reviewFilter = 'all'; // 成绩页解析筛选：all | wrong
  var toastTimer = null;

  /* ---------------- 统计 ---------------- */
  function overallStats() {
    var answered = 0, correct = 0;
    Object.keys(progress.seen).forEach(function (id) {
      var s = progress.seen[id];
      answered += s.answered || 0;
      correct += s.correct || 0;
    });
    return {
      answered: answered,
      correct: correct,
      accuracy: answered ? Math.round(correct / answered * 100) : null,
      wrong: Object.keys(progress.wrong).length
    };
  }
  function chapterStats(chapterId) {
    var qs = QUESTIONS.filter(function (q) { return q.chapterId === chapterId; });
    var seenCount = 0, answered = 0, correct = 0;
    qs.forEach(function (q) {
      var s = progress.seen[q.id];
      if (s) {
        if ((s.answered || 0) > 0) seenCount++;
        answered += s.answered || 0;
        correct += s.correct || 0;
      }
    });
    return {
      total: qs.length,
      seen: seenCount,
      answered: answered,
      correct: correct,
      accuracy: answered ? Math.round(correct / answered * 100) : null
    };
  }

  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  /* ---------------- 通用模板 ---------------- */
  function topbar() {
    return '<header class="topbar">' +
      '<div class="brand">' +
        '<div class="brand-mark">' + ICONS.brand + '</div>' +
        '<div class="brand-text">' +
          '<span class="brand-name">架构蓝图</span>' +
          '<span class="brand-sub">SYSTEM ARCHITECT · 软考高级</span>' +
        '</div>' +
      '</div>' +
      '<span class="top-tag">MVP · ' + QUESTIONS.length + ' 题</span>' +
    '</header>';
  }

  function tabbar(active) {
    var o = overallStats();
    function tab(routeName, label, icon, badge) {
      return '<button class="tab' + (active === routeName ? ' active' : '') + '" data-action="go" data-route="' + routeName + '">' +
        icon + '<span>' + label + '</span>' +
        (badge ? '<span class="badge">' + (badge > 99 ? '99+' : badge) + '</span>' : '') +
      '</button>';
    }
    return '<nav class="tabbar"><div class="tabbar-inner">' +
      tab('home', '题库', ICONS.book, 0) +
      tab('wrong', '错题本', ICONS.wrong, o.wrong) +
      tab('records', '记录', ICONS.records, 0) +
    '</div></nav>';
  }

  /* ---------------- 首页 ---------------- */
  function renderHome() {
    var o = overallStats();
    var chaptersHtml = CHAPTERS.map(function (c, idx) {
      var cs = chapterStats(c.id);
      var p = pct(cs.seen, cs.total);
      var accText = cs.accuracy === null ? '未开始' : '正确率 ' + cs.accuracy + '%';
      return '<button class="panel chapter-card" data-action="start-chapter" data-id="' + c.id + '">' +
        '<span class="chapter-index">' + pad2(idx + 1) + '</span>' +
        '<span class="chapter-body">' +
          '<span class="chapter-name">' + esc(c.name) + '</span>' +
          '<span class="chapter-en">' + esc(c.en) + '</span>' +
          '<span class="chapter-desc">' + esc(c.desc) + '</span>' +
          '<span class="chapter-progress">' +
            '<span class="bar"><i style="width:' + p + '%"></i></span>' +
            '<span class="chapter-progress-text">已练 ' + cs.seen + '/' + cs.total + ' · ' + accText + '</span>' +
          '</span>' +
        '</span>' +
        '<span class="chapter-side">' +
          '<span class="chapter-count">' + cs.total + ' 题</span>' +
          '<span class="chapter-arrow">' + ICONS.arrowRight + '</span>' +
        '</span>' +
      '</button>';
    }).join('');

    return topbar() +
      '<div class="view stagger">' +
        '<section class="hero">' +
          '<div class="eyebrow">SOFTWARE ARCHITECT · 软考高级</div>' +
          '<h1 class="display">系统<span class="accent">架构</span>设计师</h1>' +
          '<p class="hero-sub">蓝图题库 — 章节小测 · 模拟考试 · 答案解析</p>' +
          '<div class="hero-rule"></div>' +
          '<div class="panel stat-strip">' +
            '<div class="stat"><div class="stat-num amber">' + o.answered + '</div><div class="stat-label">累计作答</div></div>' +
            '<div class="stat"><div class="stat-num cyan">' + (o.accuracy === null ? '—' : o.accuracy + '%') + '</div><div class="stat-label">综合正确率</div></div>' +
            '<div class="stat"><div class="stat-num' + (o.wrong ? ' red' : '') + '">' + o.wrong + '</div><div class="stat-label">待攻克错题</div></div>' +
          '</div>' +
        '</section>' +

        '<div class="panel panel-dashed mock-card">' +
          '<div class="mock-info">' +
            '<div class="eyebrow no-rule">MOCK EXAM · 模拟考试</div>' +
            '<div class="mock-title">全真模拟卷</div>' +
            '<p class="mock-desc">随机抽题 ' + MOCK_COUNT + ' 题 · 限时 ' + MOCK_MINUTES + ' 分钟 · 自动判分，对照 45 分合格线</p>' +
            '<button class="btn btn-primary btn-sm" data-action="start-exam">' + ICONS.play + ' 开始模考</button>' +
          '</div>' +
          '<div class="mock-stamp">75<br>分制<br>45 PASS</div>' +
        '</div>' +

        '<div class="section-head">' +
          '<div class="section-title">章节练习 <span class="en">CHAPTERS</span></div>' +
          '<div class="section-count">' + CHAPTERS.length + ' 章 · ' + QUESTIONS.length + ' 题</div>' +
        '</div>' +
        '<div class="chapter-list">' + chaptersHtml + '</div>' +

        '<div class="app-foot">MVP 示例题库 · 原创模拟题 · 依据 2022 修订版考纲整理</div>' +
      '</div>' +
      tabbar('home');
  }

  /* ---------------- 答题会话 ---------------- */
  function beginSession(mode, qs, title, sub, chapterId) {
    if (session) clearTimer();
    var now = Date.now();
    session = {
      mode: mode,
      chapterId: chapterId || null,
      title: title,
      sub: sub,
      questions: qs,
      answers: new Array(qs.length).fill(null),
      index: 0,
      submitted: false,
      result: null,
      startAt: now,
      elapsed: 0,
      deadline: mode === 'exam' ? now + MOCK_MINUTES * 60 * 1000 : null,
      timerId: null
    };
    reviewFilter = 'all';
    closeOverlay();
    window.scrollTo(0, 0);
    if (location.hash === '#/quiz') render();
    else location.hash = '#/quiz';
  }

  function startQuiz(mode, chapterId) {
    if (mode === 'chapter') {
      var c = CHAPTER_MAP[chapterId];
      if (!c) return;
      var qs = QUESTIONS.filter(function (q) { return q.chapterId === chapterId; });
      if (!qs.length) { toast('本章暂无题目'); return; }
      beginSession('chapter', qs, c.name, '章节小测 · ' + qs.length + ' 题', chapterId);
    } else if (mode === 'exam') {
      var examQs = shuffle(QUESTIONS).slice(0, MOCK_COUNT);
      beginSession('exam', examQs, '全真模拟卷', '模拟考试 · ' + examQs.length + ' 题 / ' + MOCK_MINUTES + ' 分钟', null);
    } else if (mode === 'wrong') {
      var ids = Object.keys(progress.wrong).sort(function (a, b) {
        return ((progress.wrong[b] && progress.wrong[b].lastAt) || 0) - ((progress.wrong[a] && progress.wrong[a].lastAt) || 0);
      });
      var wrongQs = ids.map(function (id) { return QUESTION_MAP[id]; }).filter(Boolean);
      if (!wrongQs.length) { toast('错题本为空，先去练几题吧'); return; }
      beginSession('wrong', wrongQs, '错题重练', '错题本 · ' + wrongQs.length + ' 题', null);
    }
  }

  function retake() {
    if (!session) { go('home'); return; }
    if (session.mode === 'chapter') startQuiz('chapter', session.chapterId);
    else if (session.mode === 'exam') startQuiz('exam');
    else startQuiz('wrong');
  }

  function redoWrongFromResult() {
    if (!session || !session.result) return;
    var wrongQs = session.questions.filter(function (q, i) {
      return session.answers[i] !== q.answer;
    });
    if (!wrongQs.length) { toast('本套没有错题，太棒了'); return; }
    beginSession('wrong', wrongQs, '错题重练', '本次错题 · ' + wrongQs.length + ' 题', null);
  }

  /* ---------------- 计时器 ---------------- */
  function ensureTimer() {
    if (!session || session.submitted || session.timerId) return;
    session.timerId = setInterval(tick, 250);
    tick();
  }
  function clearTimer() {
    if (session && session.timerId) {
      clearInterval(session.timerId);
      session.timerId = null;
    }
  }
  function tick() {
    if (!session || session.submitted) { clearTimer(); return; }
    var el = document.getElementById('quiz-timer');
    var now = Date.now();
    if (session.deadline) {
      var remain = Math.max(0, Math.ceil((session.deadline - now) / 1000));
      if (el) {
        el.textContent = fmtTime(remain);
        el.classList.toggle('urgent', remain <= 300);
      }
      if (remain <= 0) submitQuiz(true);
    } else if (el) {
      el.textContent = fmtTime(Math.floor((now - session.startAt) / 1000));
    }
  }

  /* ---------------- 答题页 ---------------- */
  function renderQuiz() {
    var s = session;
    var q = s.questions[s.index];
    var selected = s.answers[s.index];
    var answeredCount = s.answers.filter(function (a) { return a !== null; }).length;
    var n = s.questions.length;
    var isLast = s.index === n - 1;

    var optionsHtml = q.options.map(function (opt, oi) {
      var sel = selected === oi;
      return '<button class="option' + (sel ? ' selected' : '') + '" data-action="select-option" data-opt="' + oi + '" role="radio" aria-checked="' + sel + '">' +
        '<span class="letter">' + LETTERS[oi] + '</span>' +
        '<span class="opt-text">' + esc(opt) + '</span>' +
      '</button>';
    }).join('');

    var modeLabel = s.mode === 'exam' ? '剩余时间' : (s.mode === 'chapter' ? '章节小测' : '错题重练');

    return '<div class="view no-tabs">' +
      '<div class="quiz-top">' +
        '<button class="icon-btn" data-action="ask-exit">' + ICONS.back + '<span>退出</span></button>' +
        '<div class="quiz-top-title">' +
          '<div class="t1">' + esc(s.title) + '</div>' +
          '<div class="t2">' + modeLabel + ' · <span class="timer" id="quiz-timer">--:--</span></div>' +
        '</div>' +
        '<button class="icon-btn" data-action="open-card">' + ICONS.card + '<span>答题卡</span></button>' +
      '</div>' +

      '<div class="q-progress">' +
        '<div class="q-progress-label">Q ' + pad2(s.index + 1) + ' / ' + pad2(n) + '</div>' +
        '<div class="bar"><i style="width:' + ((s.index + 1) / n * 100) + '%"></i></div>' +
        '<div class="q-progress-label"><span id="quiz-answered">' + answeredCount + '</span> 已答</div>' +
      '</div>' +

      '<article class="panel question-card">' +
        '<div class="q-meta">' +
          '<span class="q-no">QUESTION ' + pad2(s.index + 1) + '</span>' +
          '<span class="chip cyan">' + esc(q.knowledge) + '</span>' +
          '<span class="chip">单项选择题</span>' +
        '</div>' +
        '<h2 class="q-stem">' + esc(q.stem) + '</h2>' +
        '<div class="options" role="radiogroup" aria-label="选项">' + optionsHtml + '</div>' +
      '</article>' +

      '<div class="quiz-nav">' +
        '<button class="btn btn-ghost" data-action="prev-q"' + (s.index === 0 ? ' disabled' : '') + '>上一题</button>' +
        (isLast
          ? '<button class="btn btn-primary" data-action="ask-submit">' + ICONS.check + ' 交卷</button>'
          : '<button class="btn btn-primary" data-action="next-q">下一题 ' + ICONS.arrowRight + '</button>') +
      '</div>' +
      '<div class="quiz-hint">' + (s.mode === 'exam' ? '机考模式：限时作答，交卷后统一显示答案与解析' : '作答完成后统一交卷，届时显示答案与解析') + '</div>' +
    '</div>';
  }

  function selectOption(oi) {
    if (!session || session.submitted) return;
    session.answers[session.index] = oi;
    var opts = document.querySelectorAll('.question-card .option');
    Array.prototype.forEach.call(opts, function (el, idx) {
      el.classList.toggle('selected', idx === oi);
      el.setAttribute('aria-checked', idx === oi ? 'true' : 'false');
    });
    var answeredEl = document.getElementById('quiz-answered');
    if (answeredEl) {
      answeredEl.textContent = session.answers.filter(function (a) { return a !== null; }).length;
    }
  }

  /* ---------------- 弹层 ---------------- */
  function openOverlay(html, center) {
    var root = document.getElementById('overlay-root');
    setHTML(root, '<div class="backdrop"' + (center ? ' style="align-items:center"' : '') + ' data-action="backdrop">' + html + '</div>');
    document.body.style.overflow = 'hidden';
  }
  function closeOverlay() {
    var root = document.getElementById('overlay-root');
    if (root) root.replaceChildren();
    document.body.style.overflow = '';
  }

  function openAnswerSheet() {
    if (!session || session.submitted) return;
    var n = session.questions.length;
    var answered = session.answers.filter(function (a) { return a !== null; }).length;
    var grid = session.questions.map(function (q, i) {
      var cls = 'grid-btn' +
        (session.answers[i] !== null ? ' answered' : '') +
        (i === session.index ? ' current' : '');
      return '<button class="' + cls + '" data-action="jump-q" data-i="' + i + '">' + (i + 1) + '</button>';
    }).join('');
    openOverlay(
      '<div class="sheet" role="dialog" aria-label="答题卡">' +
        '<div class="sheet-handle"></div>' +
        '<div class="sheet-head"><div class="sheet-title">答题卡</div><div class="sheet-sub">已答 ' + answered + ' / ' + n + '</div></div>' +
        '<div class="answer-grid">' + grid + '</div>' +
        '<div class="grid-legend">' +
          '<span><i class="legend-dot a"></i>已答</span>' +
          '<span><i class="legend-dot c"></i>当前题</span>' +
          '<span><i class="legend-dot"></i>未答</span>' +
        '</div>' +
        '<div class="sheet-actions">' +
          '<button class="btn btn-ghost" data-action="close-overlay">继续答题</button>' +
          '<button class="btn btn-primary" data-action="ask-submit">交卷</button>' +
        '</div>' +
      '</div>'
    );
  }

  function askSubmit() {
    if (!session || session.submitted) return;
    var n = session.questions.length;
    var un = session.answers.filter(function (a) { return a === null; }).length;
    var title = un ? '确认交卷？' : '提交本套试卷？';
    var text = un
      ? '还有 <b>' + un + '</b> 题未作答，未作答将计为错误并收入错题本。'
      : '共 ' + n + ' 题，提交后立即判分并显示逐题答案与解析。';
    openOverlay(
      '<div class="dialog" role="dialog" aria-modal="true">' +
        '<div class="d-title">' + title + '</div>' +
        '<p class="d-text">' + text + '</p>' +
        '<div class="dialog-actions">' +
          '<button class="btn btn-ghost" data-action="close-overlay">再检查一下</button>' +
          '<button class="btn btn-primary" data-action="confirm-submit">确认交卷</button>' +
        '</div>' +
      '</div>', true
    );
  }

  function askExit() {
    if (!session) return;
    openOverlay(
      '<div class="dialog" role="dialog" aria-modal="true">' +
        '<div class="d-title">退出本次练习？</div>' +
        '<p class="d-text">退出后，本次尚未交卷的作答不会计入成绩与错题本。</p>' +
        '<div class="dialog-actions">' +
          '<button class="btn btn-ghost" data-action="close-overlay">继续答题</button>' +
          '<button class="btn btn-danger" data-action="confirm-exit">确认退出</button>' +
        '</div>' +
      '</div>', true
    );
  }

  function askReset() {
    openOverlay(
      '<div class="dialog" role="dialog" aria-modal="true">' +
        '<div class="d-title">重置全部学习数据？</div>' +
        '<p class="d-text">将清空累计作答、错题本和所有练习历史，且无法恢复。</p>' +
        '<div class="dialog-actions">' +
          '<button class="btn btn-ghost" data-action="close-overlay">取消</button>' +
          '<button class="btn btn-danger" data-action="confirm-reset">确认重置</button>' +
        '</div>' +
      '</div>', true
    );
  }
  function doReset() {
    progress = defaultProgress();
    saveProgress();
    closeOverlay();
    toast('学习数据已重置');
    render();
  }

  /* ---------------- 交卷判分 ---------------- */
  function submitQuiz(auto) {
    if (!session || session.submitted) return;
    clearTimer();
    var now = Date.now();
    var elapsed = Math.round((now - session.startAt) / 1000);
    if (session.deadline) elapsed = Math.min(MOCK_MINUTES * 60, elapsed);
    var n = session.questions.length;
    var correct = 0;
    var unanswered = 0;

    session.questions.forEach(function (q, i) {
      var ans = session.answers[i];
      var ok = ans === q.answer;
      if (ok) correct++;
      if (ans === null) unanswered++;

      var s = progress.seen[q.id] || (progress.seen[q.id] = { answered: 0, correct: 0 });
      s.answered += 1;
      if (ok) s.correct += 1;

      if (ok) {
        // 错题重练答对 → 自动移出错题本
        if (session.mode === 'wrong') delete progress.wrong[q.id];
      } else {
        var w = progress.wrong[q.id] || { count: 0 };
        w.count += 1;
        w.lastAt = now;
        progress.wrong[q.id] = w;
      }
    });

    var score75 = Math.round(correct / n * 75 * 10) / 10;
    session.result = {
      correct: correct,
      total: n,
      elapsed: elapsed,
      score75: score75,
      passed: score75 >= PASS_SCORE,
      wrongCount: n - correct,
      unanswered: unanswered,
      mode: session.mode,
      title: session.title,
      ts: now
    };
    session.submitted = true;

    progress.history.push({
      ts: now,
      mode: session.mode,
      title: session.title,
      total: n,
      correct: correct,
      score75: score75,
      elapsed: elapsed
    });
    if (progress.history.length > 60) progress.history = progress.history.slice(-60);
    saveProgress();

    reviewFilter = 'all';
    closeOverlay();
    replaceRoute('result');
    render();
    if (auto) toast('考试时间到，已自动交卷');
  }

  /* ---------------- 成绩页 ---------------- */
  function reviewOptionsHtml(q, userAns) {
    return q.options.map(function (opt, oi) {
      var isCorrect = oi === q.answer;
      var isWrongPick = typeof userAns === 'number' && userAns === oi && !isCorrect;
      var cls = '', tag = '';
      if (isCorrect) {
        cls = 'correct';
        tag = userAns === oi ? '你的选择 · 正确' : '正确答案';
      } else if (isWrongPick) {
        cls = 'wrong';
        tag = '你的选择';
      }
      return '<div class="review-opt ' + cls + '">' +
        '<span class="letter">' + LETTERS[oi] + '</span>' +
        '<span class="opt-text">' + esc(opt) + '</span>' +
        (tag ? '<span class="tag">' + tag + '</span>' : '') +
      '</div>';
    }).join('');
  }

  function reviewItemHtml(q, idx, userAns, statusText, statusClass) {
    return '<article class="panel review-item">' +
      '<div class="review-head">' +
        '<span class="review-no">Q' + pad2(idx + 1) + '</span>' +
        '<span class="chip cyan">' + esc(q.knowledge) + '</span>' +
        '<span class="review-status ' + statusClass + '">' + statusText + '</span>' +
      '</div>' +
      '<p class="review-stem">' + esc(q.stem) + '</p>' +
      '<div class="review-opts">' + reviewOptionsHtml(q, userAns) + '</div>' +
      '<div class="analysis"><div class="analysis-label">解析 · ANALYSIS</div><p>' + esc(q.analysis) + '</p></div>' +
    '</article>';
  }

  function renderResult() {
    var s = session;
    var r = s.result;
    var n = s.questions.length;
    var percent = pct(r.correct, n);
    var circ = 2 * Math.PI * 62;
    var offset = circ * (1 - r.correct / n);
    var isExam = s.mode === 'exam';
    var color = isExam ? (r.passed ? 'var(--amber)' : 'var(--red)') : 'var(--cyan)';
    var modeLabel = s.mode === 'exam' ? '模拟考试' : (s.mode === 'chapter' ? '章节小测' : '错题重练');
    var headline;
    if (isExam) headline = r.passed ? '达到合格线' : '未达合格线';
    else if (percent >= 90) headline = '近乎全对，稳了';
    else if (percent >= 70) headline = '表现不错，继续推进';
    else if (percent >= 50) headline = '基础尚可，注意错题';
    else headline = '还需巩固，先啃错题';

    var items = [];
    s.questions.forEach(function (q, i) {
      var userAns = s.answers[i];
      var ok = userAns === q.answer;
      if (reviewFilter === 'wrong' && ok) return;
      var statusText = ok ? '✓ 正确' : (userAns === null ? '— 未答' : '✗ 错误');
      items.push(reviewItemHtml(q, i, userAns, statusText, ok ? 'ok' : 'bad'));
    });
    var reviewHtml = items.length
      ? items.join('')
      : '<div class="panel empty">' +
          '<div class="empty-mark">' + ICONS.check + '</div>' +
          '<div class="t">全部答对</div>' +
          '<div class="d">本套没有错题，继续保持。</div>' +
        '</div>';

    return '<div class="view no-tabs">' +
      '<div class="page-head">' +
        '<div class="eyebrow">RESULT · ' + modeLabel + '</div>' +
        '<h1 style="font-size:26px">' + esc(r.title) + '</h1>' +
      '</div>' +

      '<section class="panel result-hero">' +
        '<div class="ring-wrap">' +
          '<svg viewBox="0 0 150 150" aria-hidden="true">' +
            '<circle class="ring-track" cx="75" cy="75" r="62"/>' +
            '<circle class="ring-fill" cx="75" cy="75" r="62" stroke-dasharray="' + circ.toFixed(2) + '" ' +
              'style="stroke-dashoffset:' + circ.toFixed(2) + ';stroke:' + color + '" data-offset="' + offset.toFixed(2) + '"/>' +
          '</svg>' +
          '<div class="ring-center">' +
            '<div class="ring-pct">' + percent + '<small>%</small></div>' +
            '<div class="ring-caption">ACCURACY</div>' +
          '</div>' +
        '</div>' +
        '<div class="result-title">' + headline + '</div>' +
        '<p class="result-scoreline">答对 <strong>' + r.correct + '</strong> / ' + n + ' 题' +
          (isExam ? ' · 折算 <strong>' + r.score75.toFixed(1) + '</strong> / 75 分' : '') + '</p>' +
        '<div class="result-badges">' +
          (isExam
            ? (r.passed
                ? '<span class="chip green">达到合格线 ' + PASS_SCORE + ' 分</span>'
                : '<span class="chip red">未达合格线 ' + PASS_SCORE + ' 分</span>')
            : '') +
          (r.correct === n ? '<span class="chip amber">全对！</span>' : '') +
        '</div>' +
        '<div class="result-meta">' +
          '<div><div class="v">' + fmtDur(r.elapsed) + '</div><div class="l">用时</div></div>' +
          '<div><div class="v">' + r.wrongCount + '</div><div class="l">错题</div></div>' +
          '<div><div class="v">' + r.unanswered + '</div><div class="l">未答</div></div>' +
        '</div>' +
        '<div class="result-actions">' +
          '<button class="btn btn-ghost" data-action="go" data-route="home">返回首页</button>' +
          '<button class="btn btn-cyan" data-action="redo-wrong"' + (r.wrongCount ? '' : ' disabled') + '>重练本次错题</button>' +
          '<button class="btn btn-primary wide" data-action="retake">' + ICONS.refresh + ' 再练一次</button>' +
        '</div>' +
      '</section>' +

      '<div class="section-head">' +
        '<div class="section-title">答案解析 <span class="en">REVIEW</span></div>' +
        '<div class="section-count">' + r.correct + ' / ' + n + ' 正确</div>' +
      '</div>' +
      '<div class="review-tabs">' +
        '<button class="review-tab' + (reviewFilter === 'all' ? ' active' : '') + '" data-action="review-filter" data-filter="all">全部<span class="n">' + n + '</span></button>' +
        '<button class="review-tab' + (reviewFilter === 'wrong' ? ' active' : '') + '" data-action="review-filter" data-filter="wrong">错题 / 未答<span class="n">' + r.wrongCount + '</span></button>' +
      '</div>' +
      '<div class="review-list">' + reviewHtml + '</div>' +
    '</div>';
  }

  function renderKeepScroll() {
    var y = window.scrollY || 0;
    var root = document.getElementById('app');
    if (!session || !session.result) return;
    setHTML(root, renderResult());
    window.scrollTo(0, y);
  }

  /* ---------------- 错题本 ---------------- */
  function renderWrong() {
    var ids = Object.keys(progress.wrong).sort(function (a, b) {
      return ((progress.wrong[b] && progress.wrong[b].lastAt) || 0) - ((progress.wrong[a] && progress.wrong[a].lastAt) || 0);
    });
    var qs = ids.map(function (id) { return QUESTION_MAP[id]; }).filter(Boolean);
    var listHtml;
    if (!qs.length) {
      listHtml = '<div class="panel empty">' +
        '<div class="empty-mark">' + ICONS.wrong + '</div>' +
        '<div class="t">错题本空空的</div>' +
        '<div class="d">去章节练习或模拟考试练几题，错题会自动收录到这里</div>' +
        '<button class="btn btn-primary btn-sm" data-action="go" data-route="home">去练习</button>' +
      '</div>';
    } else {
      listHtml = '<div class="wrong-list">' + qs.map(function (q) {
        var c = CHAPTER_MAP[q.chapterId];
        var w = progress.wrong[q.id] || { count: 0 };
        return '<details class="panel wrong-item">' +
          '<summary>' +
            '<span class="caret">' + ICONS.caret + '</span>' +
            '<span class="w-body">' +
              '<span class="w-meta">' +
                '<span class="chip cyan">' + esc(c ? c.name : q.chapterId) + '</span>' +
                '<span class="chip">' + esc(q.knowledge) + '</span>' +
                '<span class="w-count">错 ' + (w.count || 0) + ' 次</span>' +
              '</span>' +
              '<span class="w-stem">' + esc(q.stem) + '</span>' +
            '</span>' +
          '</summary>' +
          '<div class="wrong-detail">' +
            '<div class="review-opts">' + reviewOptionsHtml(q, null) + '</div>' +
            '<div class="analysis"><div class="analysis-label">解析 · ANALYSIS</div><p>' + esc(q.analysis) + '</p></div>' +
          '</div>' +
        '</details>';
      }).join('') + '</div>';
    }

    return topbar() +
      '<div class="view">' +
        '<div class="page-head">' +
          '<div class="eyebrow">WRONG BOOK · 错题本</div>' +
          '<h1>错题本</h1>' +
          '<p>错题自动收录；在错题重练中答对后将自动移出</p>' +
        '</div>' +
        '<div class="panel wrong-summary">' +
          '<div class="num">' + qs.length + '</div>' +
          '<div class="info">' +
            '<div class="t">待攻克错题</div>' +
            '<div class="d">答对即移出 · 重复答错可累计次数</div>' +
          '</div>' +
          (qs.length ? '<button class="btn btn-primary btn-sm" data-action="start-wrong">重练错题</button>' : '') +
        '</div>' +
        listHtml +
      '</div>' +
      tabbar('wrong');
  }

  /* ---------------- 学习记录 ---------------- */
  function renderRecords() {
    var o = overallStats();
    var examCount = progress.history.filter(function (h) { return h.mode === 'exam'; }).length;

    var chapterStatsHtml = CHAPTERS.map(function (c) {
      var cs = chapterStats(c.id);
      var p = pct(cs.seen, cs.total);
      var val = cs.accuracy === null
        ? '未练习'
        : '已练 ' + cs.seen + '/' + cs.total + ' · 正确率 <b>' + cs.accuracy + '%</b>';
      return '<div class="chapter-stat">' +
        '<div class="chapter-stat-top">' +
          '<span class="chapter-stat-name">' + esc(c.name) + '</span>' +
          '<span class="chapter-stat-val">' + val + '</span>' +
        '</div>' +
        '<div class="bar"><i style="width:' + p + '%"></i></div>' +
      '</div>';
    }).join('');

    var history = progress.history.slice().sort(function (a, b) { return b.ts - a.ts; });
    var modeMap = {
      chapter: { label: '章节', cls: 'cyan' },
      exam: { label: '模考', cls: 'amber' },
      wrong: { label: '错题', cls: 'red' }
    };
    var historyHtml = history.length
      ? '<div class="history-list">' + history.map(function (h) {
          var m = modeMap[h.mode] || { label: '练习', cls: '' };
          return '<div class="panel history-item">' +
            '<span class="chip ' + m.cls + ' h-mode">' + m.label + '</span>' +
            '<div class="h-main">' +
              '<div class="h-title">' + esc(h.title) + '</div>' +
              '<div class="h-date">' + fmtDate(h.ts) + ' · 用时 ' + fmtDur(h.elapsed || 0) + '</div>' +
            '</div>' +
            '<div class="h-score">' + h.correct + ' / ' + h.total + '<small>' + pct(h.correct, h.total) + '%</small></div>' +
          '</div>';
        }).join('') + '</div>'
      : '<div class="panel empty">' +
          '<div class="empty-mark">' + ICONS.records + '</div>' +
          '<div class="t">还没有练习记录</div>' +
          '<div class="d">完成一次章节小测或模拟考试后会显示在这里</div>' +
        '</div>';

    return topbar() +
      '<div class="view">' +
        '<div class="page-head">' +
          '<div class="eyebrow">RECORDS · 学习记录</div>' +
          '<h1>学习记录</h1>' +
          '<p>数据保存在本机浏览器，清理站点数据会丢失进度</p>' +
        '</div>' +
        '<div class="stat-grid">' +
          '<div class="panel stat-card"><div class="v amber">' + o.answered + '</div><div class="l">累计作答</div></div>' +
          '<div class="panel stat-card"><div class="v cyan">' + (o.accuracy === null ? '—' : o.accuracy + '%') + '</div><div class="l">综合正确率</div></div>' +
          '<div class="panel stat-card"><div class="v green">' + examCount + '</div><div class="l">模拟考试次数</div></div>' +
          '<div class="panel stat-card"><div class="v red">' + o.wrong + '</div><div class="l">当前错题数</div></div>' +
        '</div>' +

        '<div class="section-head">' +
          '<div class="section-title">章节掌握度 <span class="en">CHAPTER STATS</span></div>' +
        '</div>' +
        '<div class="panel chapter-stats">' + chapterStatsHtml + '</div>' +

        '<div class="section-head">' +
          '<div class="section-title">练习历史 <span class="en">HISTORY</span></div>' +
          '<div class="section-count">' + history.length + ' 条</div>' +
        '</div>' +
        historyHtml +

        '<div class="danger-zone">' +
          '<button class="link-danger" data-action="ask-reset">重置全部学习数据</button>' +
        '</div>' +
      '</div>' +
      tabbar('records');
  }

  /* ---------------- 路由与渲染 ---------------- */
  function go(r) {
    var target = '#/' + r;
    if (location.hash === target) render();
    else location.hash = target;
  }

  function render() {
    var root = document.getElementById('app');
    var r = route();
    if (r === 'quiz' && (!session || session.submitted)) {
      replaceRoute('home');
      r = 'home';
    }
    if (r === 'result' && (!session || !session.submitted)) {
      replaceRoute('home');
      r = 'home';
    }

    if (r === 'quiz') {
      setHTML(root, renderQuiz());
      ensureTimer();
    } else if (r === 'result') {
      setHTML(root, renderResult());
      requestAnimationFrame(function () {
        var f = root.querySelector('.ring-fill');
        if (f && f.dataset.offset) f.style.strokeDashoffset = f.dataset.offset;
      });
    } else if (r === 'wrong') {
      setHTML(root, renderWrong());
    } else if (r === 'records') {
      setHTML(root, renderRecords());
    } else {
      setHTML(root, renderHome());
    }
    window.scrollTo(0, 0);
  }

  /* ---------------- 事件委托 ---------------- */
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
    if (!el) return;
    var action = el.dataset.action;

    if (action === 'backdrop') {
      if (e.target === el) closeOverlay();
      return;
    }

    switch (action) {
      case 'go':
        go(el.dataset.route);
        break;
      case 'start-chapter':
        startQuiz('chapter', el.dataset.id);
        break;
      case 'start-exam':
        startQuiz('exam');
        break;
      case 'start-wrong':
        startQuiz('wrong');
        break;
      case 'select-option':
        selectOption(Number(el.dataset.opt));
        break;
      case 'prev-q':
        if (session && session.index > 0) { session.index--; render(); }
        break;
      case 'next-q':
        if (session && session.index < session.questions.length - 1) { session.index++; render(); }
        break;
      case 'open-card':
        openAnswerSheet();
        break;
      case 'jump-q':
        if (session) {
          session.index = Number(el.dataset.i);
          closeOverlay();
          render();
        }
        break;
      case 'ask-submit':
        askSubmit();
        break;
      case 'confirm-submit':
        submitQuiz(false);
        break;
      case 'ask-exit':
        askExit();
        break;
      case 'confirm-exit':
        closeOverlay();
        go('home');
        break;
      case 'review-filter':
        reviewFilter = el.dataset.filter === 'wrong' ? 'wrong' : 'all';
        renderKeepScroll();
        break;
      case 'retake':
        retake();
        break;
      case 'redo-wrong':
        redoWrongFromResult();
        break;
      case 'ask-reset':
        askReset();
        break;
      case 'confirm-reset':
        doReset();
        break;
      case 'close-overlay':
        closeOverlay();
        break;
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeOverlay();
  });

  window.addEventListener('hashchange', function () {
    var r = route();
    if (r !== 'quiz' && r !== 'result') {
      clearTimer();
      session = null;
    }
    render();
  });

  /* ---------------- 启动 ---------------- */
  render();

  if ('serviceWorker' in navigator &&
      (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* 忽略注册失败 */ });
    });
  }
})();
