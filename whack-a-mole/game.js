/* 打地鼠 · Whack a Mole — 纯前端，无依赖 */
(function () {
  'use strict';

  var HOLES = 9;
  var LEVELS = {
    easy:   { name: '简单', time: 40, stay: [1000, 1400], bomb: 0.00, gap: [420, 700] },
    normal: { name: '普通', time: 30, stay: [750,  1100], bomb: 0.12, gap: [280, 520] },
    hard:   { name: '困难', time: 30, stay: [550,   850], bomb: 0.22, gap: [160, 340] }
  };

  var board = document.getElementById('board');
  var elScore = document.getElementById('score');
  var elTime = document.getElementById('time');
  var elCombo = document.getElementById('combo');
  var elBest = document.getElementById('best');
  var overlay = document.getElementById('overlay');
  var ovTitle = document.getElementById('ovTitle');
  var ovText = document.getElementById('ovText');
  var ovStat = document.getElementById('ovStat');
  var ovScore = document.getElementById('ovScore');
  var ovMaxCombo = document.getElementById('ovMaxCombo');
  var ovAcc = document.getElementById('ovAcc');
  var ovBest = document.getElementById('ovBest');
  var ovBtn = document.getElementById('ovBtn');
  var startBtn = document.getElementById('startBtn');
  var pauseBtn = document.getElementById('pauseBtn');
  var levelsBox = document.getElementById('levels');

  var MOLE_SVG =
    '<svg viewBox="0 0 100 110" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="50" cy="104" rx="30" ry="7" fill="rgba(0,0,0,.18)"/>' +
    '<path d="M22 60 Q22 26 50 26 Q78 26 78 60 Q78 92 50 96 Q22 92 22 60Z" fill="#8d6e63"/>' +
    '<path d="M50 32 Q76 34 78 60 Q78 92 50 96 Q64 88 64 60 Q64 38 50 32Z" fill="#795548"/>' +
    '<ellipse cx="34" cy="56" rx="10" ry="12" fill="#a1887f"/>' +
    '<ellipse cx="66" cy="56" rx="10" ry="12" fill="#a1887f"/>' +
    '<ellipse cx="34" cy="57" rx="4.5" ry="6" fill="#2b1a12"/>' +
    '<ellipse cx="66" cy="57" rx="4.5" ry="6" fill="#2b1a12"/>' +
    '<circle cx="35.4" cy="54.6" r="1.6" fill="#fff"/>' +
    '<circle cx="67.4" cy="54.6" r="1.6" fill="#fff"/>' +
    '<ellipse cx="50" cy="72" rx="13" ry="10" fill="#f3c3c0"/>' +
    '<ellipse cx="50" cy="67" rx="5" ry="3.6" fill="#3e2723"/>' +
    '<path d="M50 74 q-6 6 -11 4" stroke="#8d6e63" stroke-width="2" fill="none" stroke-linecap="round"/>' +
    '<path d="M50 74 q6 6 11 4" stroke="#8d6e63" stroke-width="2" fill="none" stroke-linecap="round"/>' +
    '<rect x="43" y="78" width="4" height="6" rx="1.6" fill="#fff"/>' +
    '<rect x="53" y="78" width="4" height="6" rx="1.6" fill="#fff"/>' +
    '<path d="M30 40 q-6 -6 -12 -4" stroke="#795548" stroke-width="3" fill="none" stroke-linecap="round"/>' +
    '</svg>';

  var BOMB_SVG =
    '<svg viewBox="0 0 100 110" xmlns="http://www.w3.org/2000/svg">' +
    '<ellipse cx="50" cy="104" rx="26" ry="6" fill="rgba(0,0,0,.18)"/>' +
    '<circle cx="50" cy="66" r="30" fill="#2f2f2f"/>' +
    '<ellipse cx="40" cy="54" rx="9" ry="6" fill="#ffffff" opacity=".25"/>' +
    '<rect x="47" y="30" width="7" height="10" rx="2" fill="#5d4037"/>' +
    '<path d="M50 30 q6 -12 16 -14" stroke="#8d6e63" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
    '<circle cx="68" cy="14" r="6" fill="#ffb300"/>' +
    '<circle cx="68" cy="14" r="3" fill="#fff176"/>' +
    '<text x="50" y="78" font-size="26" text-anchor="middle" fill="#fff" font-family="Arial" font-weight="700">!</text>' +
    '</svg>';

  var holes = [];
  var state = {
    running: false, paused: false, over: false, level: 'normal',
    score: 0, combo: 0, maxCombo: 0, hits: 0, clicks: 0, timeLeft: 30,
    timers: [], spawnTimer: null, tickTimer: null
  };

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clearTimers() {
    state.timers.forEach(clearTimeout);
    state.timers = [];
    clearInterval(state.spawnTimer); state.spawnTimer = null;
    clearInterval(state.tickTimer); state.tickTimer = null;
  }
  function later(fn, ms) { var t = setTimeout(fn, ms); state.timers.push(t); return t; }

  for (var i = 0; i < HOLES; i++) {
    (function (idx) {
      var hole = document.createElement('div');
      hole.className = 'hole';
      hole.dataset.index = idx;
      hole.innerHTML = '<div class="mole">' + MOLE_SVG + '</div><div class="bomb">' + BOMB_SVG + '</div>';
      hole.addEventListener('pointerdown', function (e) { e.preventDefault(); whack(idx, hole); });
      board.appendChild(hole);
      holes.push(hole);
    })(i);
  }

  Object.keys(LEVELS).forEach(function (key) {
    var b = document.createElement('button');
    b.className = 'lv' + (key === state.level ? ' on' : '');
    b.textContent = LEVELS[key].name;
    b.addEventListener('click', function () {
      if (state.running && !state.over) return;
      state.level = key;
      state.timeLeft = LEVELS[key].time;
      elTime.textContent = state.timeLeft;
      Array.prototype.forEach.call(levelsBox.children, function (c) { c.classList.remove('on'); });
      b.classList.add('on');
      loadBest();
    });
    levelsBox.appendChild(b);
  });

  function bestKey() { return 'wam_best_' + state.level; }
  function loadBest() {
    var v = 0;
    try { v = parseInt(localStorage.getItem(bestKey()) || '0', 10) || 0; } catch (e) { v = 0; }
    elBest.textContent = v; return v;
  }
  function saveBest(v) { try { localStorage.setItem(bestKey(), String(v)); } catch (e) {} }

  function floatText(hole, txt, color) {
    var el = document.createElement('div');
    el.className = 'fx'; el.textContent = txt;
    if (color) el.style.color = color;
    var r = hole.getBoundingClientRect(), br = board.getBoundingClientRect();
    el.style.left = (r.left - br.left + r.width / 2 - 14) + 'px';
    el.style.top = (r.top - br.top + r.height * 0.18) + 'px';
    board.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 700);
  }
  function shakeGame() {
    if (!board.animate) return;
    board.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' },
      { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 220 });
  }

  function scheduleSpawn() {
    var L = LEVELS[state.level];
    state.spawnTimer = setTimeout(function () {
      if (state.running && !state.paused && !state.over) spawn();
      scheduleSpawn();
    }, rnd(L.gap[0], L.gap[1]));
  }

  function spawn() {
    var L = LEVELS[state.level];
    var free = holes.filter(function (h) { return !h.classList.contains('up'); });
    if (!free.length) return;
    var hole = free[Math.floor(Math.random() * free.length)];
    var isBomb = Math.random() < L.bomb;
    hole.classList.remove('hit');
    hole.classList.toggle('bombhole', isBomb);
    void hole.offsetWidth;
    hole.classList.add('up');
    hole.dataset.isBomb = isBomb ? '1' : '0';
    hole.dataset.alive = '1';
    later(function () {
      if (hole.classList.contains('up') && hole.dataset.alive === '1') {
        hole.classList.remove('up');
        hole.dataset.alive = '0';
        if (!isBomb && state.combo > 0) { state.combo = 0; elCombo.textContent = 0; }
      }
    }, rnd(L.stay[0], L.stay[1]));
  }

  function whack(idx, hole) {
    if (!state.running || state.paused || state.over) return;
    state.clicks++;
    if (hole.dataset.alive === '1' && hole.classList.contains('up')) {
      hole.dataset.alive = '0';
      var isBomb = hole.dataset.isBomb === '1';
      hole.classList.remove('up');
      hole.classList.add('hit');
      if (isBomb) {
        state.combo = 0; elCombo.textContent = 0;
        state.score = Math.max(0, state.score - 20);
        elScore.textContent = state.score;
        floatText(hole, '-20', '#C00000');
        shakeGame();
        if (navigator.vibrate) navigator.vibrate(120);
      } else {
        state.hits++;
        state.combo++;
        if (state.combo > state.maxCombo) state.maxCombo = state.combo;
        elCombo.textContent = state.combo;
        var gain = 10 + Math.floor((state.combo - 1) / 3) * 5;
        state.score += gain;
        elScore.textContent = state.score;
        floatText(hole, '+' + gain, '#ffffff');
        if (navigator.vibrate) navigator.vibrate(25);
      }
      later(function () { hole.classList.remove('hit'); }, 260);
    } else if (state.combo > 0) {
      state.combo = 0; elCombo.textContent = 0;
    }
  }

  function tick() {
    if (state.paused || state.over) return;
    state.timeLeft--;
    elTime.textContent = state.timeLeft;
    if (state.timeLeft <= 0) endGame();
  }

  function resetBoard() {
    holes.forEach(function (h) { h.classList.remove('up', 'hit', 'bombhole'); h.dataset.alive = '0'; });
    var fxs = document.querySelectorAll('.fx');
    for (var k = 0; k < fxs.length; k++) fxs[k].remove();
  }

  function startGame() {
    clearTimers(); resetBoard();
    var L = LEVELS[state.level];
    state.running = true; state.paused = false; state.over = false;
    state.score = 0; state.combo = 0; state.maxCombo = 0;
    state.hits = 0; state.clicks = 0; state.timeLeft = L.time;
    elScore.textContent = 0; elCombo.textContent = 0; elTime.textContent = L.time;
    pauseBtn.textContent = '暂停';
    startBtn.textContent = '重新开始';
    overlay.classList.add('hidden');
    loadBest();
    scheduleSpawn();
    state.tickTimer = setInterval(tick, 1000);
  }

  function togglePause() {
    if (!state.running || state.over) return;
    state.paused = !state.paused;
    pauseBtn.textContent = state.paused ? '继续' : '暂停';
    if (state.paused) { showOverlay('已暂停', '点击继续按钮回到游戏', false); ovBtn.textContent = '继续游戏'; }
    else overlay.classList.add('hidden');
  }

  function endGame() {
    state.over = true; state.running = false; state.paused = false;
    clearTimers();
    var prevBest = loadBest();
    var isNew = state.score > prevBest;
    if (isNew) { saveBest(state.score); elBest.textContent = state.score; }
    var acc = state.clicks ? Math.round(state.hits / state.clicks * 100) : 0;
    showOverlay(isNew ? '新纪录！' : '时间到！',
      state.score >= 150 ? '打得漂亮，反应力满分！' :
      state.score >= 80 ? '不错不错，再快一点就更稳了～' : '再练几局，手感会越来越好！',
      true, acc);
    ovBtn.textContent = '再来一局';
  }

  function showOverlay(title, text, withStat, acc) {
    ovTitle.textContent = title;
    ovText.textContent = text;
    if (withStat) {
      ovStat.style.display = 'flex';
      ovScore.textContent = state.score;
      ovMaxCombo.textContent = state.maxCombo;
      ovAcc.textContent = (acc || 0) + '%';
      ovBest.textContent = '本难度最高分：' + loadBest();
    } else { ovStat.style.display = 'none'; ovBest.textContent = ''; }
    overlay.classList.remove('hidden');
  }

  startBtn.addEventListener('click', startGame);
  ovBtn.addEventListener('click', function () {
    if (state.paused && !state.over) { togglePause(); return; }
    startGame();
  });
  pauseBtn.addEventListener('click', togglePause);

  document.addEventListener('keydown', function (e) {
    if (e.key >= '1' && e.key <= '9') { whack(parseInt(e.key, 10) - 1, holes[parseInt(e.key, 10) - 1]); }
    else if (e.code === 'Space') { e.preventDefault(); if (!state.running || state.over) startGame(); else togglePause(); }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state.running && !state.paused && !state.over) togglePause();
  });

  loadBest();
  elTime.textContent = LEVELS[state.level].time;
  showOverlay('打地鼠', '选好难度后开始，敲中地鼠得分，连击额外加分，敲到炸弹扣 20 分。', false);
})();
