/* ui.js — واجهة سلم وثعبان لولو */
(function () {
  'use strict';
  const G = window.SnakesGame;
  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const BUILD_VERSION = '1.2';
  const CELL = 100 / G.SIZE;

  let mode = null;          // 'host' | 'guest' | 'local'
  let myIdx = 0;
  let names = ['هادي', 'لولو'];
  let code = null;
  let state = G.createGame();
  let animating = false;
  let cs = 0;               // حجم الخانة بالبكسل
  let boardEl = null;
  const pawnWraps = [null, null];

  /* ---------- أصوات بسيطة ---------- */
  let actx = null;
  function knock(freq, dur, when, vol) {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime + (when || 0);
      const o = actx.createOscillator();
      const g = actx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.35), t + dur);
      g.gain.setValueAtTime(vol || 0.35, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g); g.connect(actx.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch (e) {}
  }
  const sndDice = () => { knock(600, 0.06); knock(850, 0.06, 0.08); knock(700, 0.07, 0.16); };
  const sndStep = () => knock(820, 0.05, 0, 0.4);
  const sndLadder = () => { knock(420, 0.09, 0, 0.4); knock(620, 0.09, 0.08); knock(880, 0.12, 0.16); };
  const sndSnake = () => { knock(300, 0.18, 0, 0.45); knock(170, 0.22, 0.1, 0.35); };
  const sndWin = () => [523, 659, 784, 1046].forEach((f, i) => knock(f, 0.2, i * 0.15, 0.35));

  /* ---------- البيدق ---------- */
  const PAWN_COLORS = [
    { light: '#ff8787', mid: '#e03131', dark: '#8f1414' },
    { light: '#ffe066', mid: '#f5b301', dark: '#9c6d00' }
  ];
  function pawnSVG(pi) {
    const c = PAWN_COLORS[pi];
    const gid = 'sg' + pi;
    return '<svg viewBox="0 0 40 40" style="width:100%;height:100%;display:block">' +
      '<defs><radialGradient id="' + gid + '" cx="35%" cy="28%" r="80%">' +
      '<stop offset="0%" stop-color="' + c.light + '"/>' +
      '<stop offset="55%" stop-color="' + c.mid + '"/>' +
      '<stop offset="100%" stop-color="' + c.dark + '"/>' +
      '</radialGradient></defs>' +
      '<path d="M14.5 15.5 C12.5 20 10.5 24.5 9.5 28.5 C7.5 29.8 6 31.8 6 33.8 C6 36.8 12.2 38.5 20 38.5 C27.8 38.5 34 36.8 34 33.8 C34 31.8 32.5 29.8 30.5 28.5 C29.5 24.5 27.5 20 25.5 15.5 Z" fill="url(#' + gid + ')" stroke="' + c.dark + '" stroke-width="1.2"/>' +
      '<circle cx="20" cy="10" r="6.5" fill="url(#' + gid + ')" stroke="' + c.dark + '" stroke-width="1.2"/>' +
      '<ellipse cx="17" cy="8" rx="2.5" ry="1.7" fill="#fff" opacity="0.75"/>' +
      '</svg>';
  }
  const PAWN_SVG = [pawnSVG(0), pawnSVG(1)];

  /* ---------- النرد ---------- */
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  function setPips(container, v) {
    if (!container) return;
    let box = container.querySelector('.pips');
    if (!box) {
      box = document.createElement('div');
      box.className = 'pips';
      for (let i = 0; i < 9; i++) {
        const p = document.createElement('div');
        p.className = 'pip';
        box.appendChild(p);
      }
      container.appendChild(box);
    }
    if (container.classList.contains('mini-dice')) container.style.visibility = v ? 'visible' : 'hidden';
    const on = v ? PIPS[v] : [];
    Array.prototype.forEach.call(box.children, (p, i) => {
      p.classList.toggle('on', on.indexOf(i) !== -1);
    });
  }

  /* ---------- الرقعة ---------- */
  function cellOf(pos) { return pos === 0 ? 1 : pos; }
  function cellPct(pos) {
    const rc = G.cellRC(cellOf(pos));
    return { x: (rc.col + 0.5) * CELL, y: (G.SIZE - 1 - rc.row + 0.5) * CELL };
  }
  const NS = 'http://www.w3.org/2000/svg';
  function svgEl(name, attrs) {
    const e = document.createElementNS(NS, name);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  function buildArt() {
    const svg = svgEl('svg', { class: 'art', viewBox: '0 0 100 100' });
    // السلالم
    Object.keys(G.LADDERS).forEach((k) => {
      const a = cellPct(+k), b = cellPct(G.LADDERS[k]);
      const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const nx = (-dy / len) * 0.85, ny = (dx / len) * 0.85;
      const rungs = Math.max(3, Math.round(len / 3.2));
      const halo = [], real = [];
      halo.push(svgEl('line', { x1: a.x + nx, y1: a.y + ny, x2: b.x + nx, y2: b.y + ny, class: 'halo' }));
      halo.push(svgEl('line', { x1: a.x - nx, y1: a.y - ny, x2: b.x - nx, y2: b.y - ny, class: 'halo' }));
      real.push(svgEl('line', { x1: a.x + nx, y1: a.y + ny, x2: b.x + nx, y2: b.y + ny, class: 'rail' }));
      real.push(svgEl('line', { x1: a.x - nx, y1: a.y - ny, x2: b.x - nx, y2: b.y - ny, class: 'rail' }));
      for (let i = 1; i < rungs; i++) {
        const t = i / rungs;
        const cx = a.x + dx * t, cy = a.y + dy * t;
        halo.push(svgEl('line', { x1: cx + nx, y1: cy + ny, x2: cx - nx, y2: cy - ny, class: 'halo' }));
        real.push(svgEl('line', { x1: cx + nx, y1: cy + ny, x2: cx - nx, y2: cy - ny, class: 'rung' }));
      }
      halo.forEach((n) => svg.appendChild(n));
      real.forEach((n) => svg.appendChild(n));
    });
    // التعبان
    Object.keys(G.SNAKES).forEach((k) => {
      const head = cellPct(+k), tail = cellPct(G.SNAKES[k]);
      const dx = tail.x - head.x, dy = tail.y - head.y, len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const amp = Math.min(4.5, Math.max(2, len / 9));
      const c1 = { x: head.x + dx * 0.33 + nx * amp, y: head.y + dy * 0.33 + ny * amp };
      const c2 = { x: head.x + dx * 0.66 - nx * amp, y: head.y + dy * 0.66 - ny * amp };
      const d = 'M ' + head.x + ' ' + head.y + ' C ' + c1.x + ' ' + c1.y + ', ' + c2.x + ' ' + c2.y + ', ' + tail.x + ' ' + tail.y;
      svg.appendChild(svgEl('path', { d: d, class: 'snake-halo' }));
      svg.appendChild(svgEl('path', { d: d, class: 'snake-body' }));
      svg.appendChild(svgEl('path', { d: d, class: 'snake-belly' }));
      svg.appendChild(svgEl('circle', { cx: head.x, cy: head.y, r: 1.45, fill: '#2f9e44' }));
      svg.appendChild(svgEl('circle', { cx: head.x - 0.45, cy: head.y - 0.4, r: 0.36, class: 'snake-eye' }));
      svg.appendChild(svgEl('circle', { cx: head.x + 0.45, cy: head.y - 0.4, r: 0.36, class: 'snake-eye' }));
      svg.appendChild(svgEl('circle', { cx: head.x - 0.45, cy: head.y - 0.4, r: 0.17, class: 'snake-pupil' }));
      svg.appendChild(svgEl('circle', { cx: head.x + 0.45, cy: head.y - 0.4, r: 0.17, class: 'snake-pupil' }));
    });
    return svg;
  }

  function buildBoard() {
    boardEl = $('board');
    boardEl.innerHTML = '';
    // الشبكة: الصف 9 فوق، والصف 0 تحت
    for (let row = G.SIZE - 1; row >= 0; row--) {
      for (let col = 0; col < G.SIZE; col++) {
        const n = row * G.SIZE + (row % 2 === 0 ? col + 1 : G.SIZE - col);
        const d = document.createElement('div');
        d.className = 'cell' + ((row + col) % 2 ? ' alt' : '');
        if (G.LADDERS[n]) d.classList.add('ladder-foot');
        if (G.SNAKES[n]) d.classList.add('snake-head');
        if (n === G.FINISH) d.classList.add('finish');
        const s = document.createElement('span');
        s.className = 'num';
        s.textContent = n;
        d.appendChild(s);
        boardEl.appendChild(d);
      }
    }
    boardEl.appendChild(buildArt());
    const layer = document.createElement('div');
    layer.className = 'pawn-layer';
    boardEl.appendChild(layer);
    for (let pi = 0; pi < 2; pi++) {
      const w = document.createElement('div');
      w.className = 'pawn-wrap';
      const p = document.createElement('div');
      p.className = 'pawn pt' + pi;
      p.innerHTML = PAWN_SVG[pi];
      w.appendChild(p);
      layer.appendChild(w);
      pawnWraps[pi] = w;
    }
    measure();
    place(0, state.players[0].pos, 0);
    place(1, state.players[1].pos, 0);
    if (window.ResizeObserver) {
      new ResizeObserver(() => { measure(); place(0, state.players[0].pos, 0); place(1, state.players[1].pos, 0); }).observe(boardEl);
    }
  }

  function measure() { cs = boardEl.clientWidth / G.SIZE; }

  function place(pi, pos, dur) {
    const w = pawnWraps[pi];
    if (!w || !cs) return;
    const rc = G.cellRC(cellOf(pos));
    const size = cs * 0.84;
    const off = pi === 0 ? -cs * 0.11 : cs * 0.11;
    const x = rc.col * cs + (cs - size) / 2 + off;
    const y = (G.SIZE - 1 - rc.row) * cs + (cs - size) / 2 + off;
    w.style.width = size + 'px';
    w.style.height = size + 'px';
    w.style.transition = dur ? 'transform ' + dur + 'ms cubic-bezier(.42,.02,.32,1)' : 'none';
    w.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0)';
  }

  // مدة النقلة: 260ms للخانة (كانت ~112ms) عشان تقدر تتابع كل خطوة،
  // وفي الحركات الطويلة بتقصر شوية عشان الدور ميبقاش بطيء.
  const STEP_MS = 260;
  const STEP_MIN_MS = 210;
  function stepMs(steps) {
    if (steps <= 4) return STEP_MS;
    return Math.max(STEP_MIN_MS, STEP_MS - (steps - 4) * 14);
  }

  function hop(pi, dur) {
    const inner = pawnWraps[pi] && pawnWraps[pi].firstChild;
    if (inner && inner.animate) {
      inner.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)', offset: 0.5 }, { transform: 'scale(1)' }],
        { duration: Math.round(dur * 0.85), easing: 'ease-in-out' });
    }
  }

  async function stepTo(pi, from, to) {
    const per = stepMs(to - from);
    for (let p = from + 1; p <= to; p++) {
      place(pi, p, per);
      hop(pi, per);
      sndStep();
      await sleep(per + 10);
    }
  }

  /* ---------- نص ---------- */
  function setText(el, s) { if (el && el.textContent !== s) el.textContent = s; }

  function toast(msg, ms) {
    const el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.add('hidden'), ms || 1900);
  }

  /* ---------- الرسم ---------- */
  function posText(pos) { return pos === 0 ? 'على البداية' : 'خانة ' + pos; }

  function render() {
    setText($('pcard0').querySelector('.pname'), names[0]);
    setText($('pcard1').querySelector('.pname'), names[1]);
    $('pcard0').classList.toggle('active', state.turn === 0 && state.winner == null);
    $('pcard1').classList.toggle('active', state.turn === 1 && state.winner == null);
    setText($('ppos0'), posText(state.players[0].pos));
    setText($('ppos1'), posText(state.players[1].pos));
    if (state.winner != null) setText($('turn-msg'), '');
    else if (canAct()) setText($('turn-msg'), 'دورك يا ' + names[state.turn] + ' 🎲');
    else setText($('turn-msg'), 'دور ' + names[state.turn] + '… استنى');
    place(0, state.players[0].pos, 0);
    place(1, state.players[1].pos, 0);
    updateControls();
  }

  function canAct() {
    if (state.winner != null) return false;
    if (mode === 'local') return true;
    return state.turn === myIdx;
  }

  function updateControls() {
    const b = $('btn-roll');
    if (b) b.disabled = !canAct() || animating;
  }

  /* ---------- اللعب ---------- */
  async function animateEvents(events) {
    for (const e of events) {
      if (e.type === 'roll') {
        setPips($('dice-pips'), e.value);
        setPips($('mdice' + e.player), e.value);
      } else if (e.type === 'move') {
        await stepTo(e.player, e.from, e.to);
      } else if (e.type === 'ladder') {
        sndLadder();
        toast('🪜 سلم! طلعت من ' + e.from + ' لـ ' + e.to);
        place(e.player, e.to, 460);
        await sleep(520);
      } else if (e.type === 'snake') {
        sndSnake();
        toast('🐍 ثعبان! نزلت من ' + e.from + ' لـ ' + e.to);
        place(e.player, e.to, 560);
        await sleep(620);
      } else if (e.type === 'no-move') {
        toast('لازم توصل 100 بالظبط — يبقى مكانك 🙂');
        await sleep(500);
      } else if (e.type === 'bonus-used') {
        toast('6 تاني — الدور عدّى 🎲');
        await sleep(450);
      } else if (e.type === 'extra') {
        toast('🎲 6 — رمية كمان لنفس اللاعب');
        await sleep(400);
      } else if (e.type === 'win') {
        showWin(e.player);
      }
    }
  }

  async function doRoll(forced) {
    if (animating || !canAct()) return;
    animating = true;
    updateControls();
    const diceEl = $('dice');
    diceEl.classList.remove('rolling');
    void diceEl.offsetWidth;
    diceEl.classList.add('rolling');
    sndDice();
    const tumble = setInterval(() => setPips($('dice-pips'), 1 + Math.floor(Math.random() * 6)), 70);
    const res = G.playTurn(state, forced == null ? null : forced);
    await sleep(330);
    clearInterval(tumble);
    diceEl.classList.remove('rolling');
    if (!res.events.length || res.events[0].type === 'invalid') {
      animating = false;
      updateControls();
      return;
    }
    state = res.state;
    broadcast(res.events);
    await animateEvents(res.events);
    render();
    animating = false;
    updateControls();
  }

  function broadcast(events) {
    if (mode === 'local') return;
    Net.send({ type: 'sync', state: state, events: events, names: names });
  }

  function showWin(p) {
    sndWin();
    setText($('win-title'), '🏆 مبروووك يا ' + names[p] + '!');
    setText($('win-sub'), names[p] + ' وصل 100 الأول ❤️');
    $('overlay-win').classList.remove('hidden');
  }

  /* ---------- شاشات ---------- */
  function startGameScreen() {
    $('screen-start').classList.add('hidden');
    $('screen-wait').classList.add('hidden');
    $('overlay-win').classList.add('hidden');
    $('screen-game').classList.remove('hidden');
    render();
  }

  function resetMatch() {
    state = G.createGame();
    setPips($('mdice0'), null);
    setPips($('mdice1'), null);
    setPips($('dice-pips'), null);
  }

  /* ---------- أونلاين ---------- */
  async function onNetData(msg) {
    if (!msg || !msg.type) return;
    if (msg.type === 'hello' && mode === 'host') {
      names[1] = (msg.name || 'لولو').slice(0, 12);
      resetMatch();
      Net.send({ type: 'start', state: state, names: names });
      startGameScreen();
      toast('🎉 ' + names[1] + ' دخل! يلا نلعب');
    } else if (msg.type === 'start' && mode === 'guest') {
      state = msg.state;
      names = msg.names || names;
      startGameScreen();
    } else if (msg.type === 'sync') {
      state = msg.state;
      names = msg.names || names;
      if (msg.events && msg.events.length) {
        animating = true;
        updateControls();
        await animateEvents(msg.events);
        animating = false;
      }
      render();
    } else if (msg.type === 'rematch' && mode === 'host') {
      resetMatch();
      Net.send({ type: 'start', state: state, names: names });
      $('overlay-win').classList.add('hidden');
      render();
    }
  }

  function netError(e) {
    const m = $('start-msg');
    if (e && e.type === 'peer-unavailable') m.textContent = 'الرقم ده مش موجود — اتأكد وحاول تاني';
    else if (e && e.type === 'unavailable-id') { code = Net.mkCode(); m.textContent = 'الرقم اتاخد، جرب إنشاء تاني'; }
    else m.textContent = 'في مشكلة في الاتصال — جرب تاني';
    console.warn('net error', e && e.type);
  }

  function netClosed() {
    if ($('screen-game').classList.contains('hidden')) return;
    toast('⚠️ الاتصال قطع');
    setTimeout(() => location.reload(), 1600);
  }

  function doHost() {
    const name = $('inp-name').value.trim();
    if (!name) { $('start-msg').textContent = 'اكتب اسمك الأول 🙂'; return; }
    names[0] = name;
    mode = 'host';
    myIdx = 0;
    code = Net.mkCode();
    $('start-msg').textContent = 'بنجهز الغرفة…';
    Net.host(code, {
      onOpen: (c) => {
        code = c;
        $('room-code').textContent = c.split('').join(' ');
        $('screen-start').classList.add('hidden');
        $('screen-wait').classList.remove('hidden');
      },
      onConnect: () => {},
      onData: onNetData,
      onClose: netClosed,
      onError: netError
    });
  }

  function doJoin() {
    const name = $('inp-name').value.trim();
    const c = $('inp-code').value.trim();
    if (!name) { $('start-msg').textContent = 'اكتب اسمك الأول 🙂'; return; }
    if (!/^\d{4}$/.test(c)) { $('start-msg').textContent = 'اكتب رقم الغرفة (4 أرقام)'; return; }
    names[1] = name;
    mode = 'guest';
    myIdx = 1;
    $('start-msg').textContent = 'بندخل الغرفة…';
    Net.join(c, {
      onOpen: () => {
        Net.send({ type: 'hello', name: name });
        $('start-msg').textContent = '';
      },
      onData: onNetData,
      onClose: netClosed,
      onError: netError
    });
  }

  function copyInvite() {
    const url = location.origin + location.pathname;
    const text = 'يلا نلعب سلم وثعبان 🪜🐍\n' + url + '\nرقم الغرفة: ' + code;
    const done = () => { $('copy-note').textContent = 'اتنسخت ✅'; setTimeout(() => { $('copy-note').textContent = ''; }, 1800); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    } else fallbackCopy(text, done);
  }
  function fallbackCopy(text, done) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { $('copy-note').textContent = text; }
    ta.remove();
  }

  /* ---------- إصدار ---------- */
  function initVersioning() {
    const v = document.createElement('div');
    v.className = 'ver';
    v.textContent = 'v' + BUILD_VERSION;
    document.body.appendChild(v);
  }

  /* ---------- وضع تجريبي ---------- */
  function demoMode() {
    mode = 'local';
    state = G.createGame();
    const q = new URLSearchParams(location.search);
    if (q.get('p0')) state.players[0].pos = Math.max(0, Math.min(100, parseInt(q.get('p0'), 10) || 0));
    if (q.get('p1')) state.players[1].pos = Math.max(0, Math.min(100, parseInt(q.get('p1'), 10) || 0));
    if (q.get('turn')) state.turn = q.get('turn') === '1' ? 1 : 0;
    startGameScreen();
  }

  /* ---------- الربط ---------- */
  window.addEventListener('DOMContentLoaded', () => {
    buildBoard();
    initVersioning();
    setPips($('dice-pips'), null);
    $('btn-create').addEventListener('click', doHost);
    $('btn-join').addEventListener('click', doJoin);
    $('btn-local').addEventListener('click', () => {
      const name = $('inp-name').value.trim();
      names = [name || 'هادي', 'لولو'];
      mode = 'local';
      resetMatch();
      startGameScreen();
    });
    $('btn-roll').addEventListener('click', () => doRoll(null));
    $('btn-copy').addEventListener('click', copyInvite);
    $('btn-cancel-wait').addEventListener('click', () => { Net.destroy(); location.reload(); });
    $('btn-again').addEventListener('click', () => {
      if (mode === 'local') { resetMatch(); $('overlay-win').classList.add('hidden'); render(); }
      else if (mode === 'host') { resetMatch(); Net.send({ type: 'start', state: state, names: names }); $('overlay-win').classList.add('hidden'); render(); }
      else Net.send({ type: 'rematch' });
    });
    $('btn-exit').addEventListener('click', () => { Net.destroy(); location.reload(); });

    if (location.search.indexOf('demo') !== -1) demoMode();
  });

  // hook للاختبار
  window.__snakes = {
    getState: () => state,
    roll: doRoll,
    place: place,
    names: () => names,
    mode: () => mode,
    setMode: (m, idx) => { mode = m; myIdx = idx; },
    start: startGameScreen
  };
})();
