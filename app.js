(function () {
  var LA = window.LA;
  var $ = function (s) { return document.querySelector(s); };
  var BG = '#fff';
  var COLORS = ['#E8312F', '#FF922B', '#FFD43B', '#2F9E44', '#1C7ED6', '#7048E8', '#000000'];
  var NAMES = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'Black'];
  var NOTES = [262, 294, 330, 392, 440, 523, 196];
  var BASE_W = { pencil: 6, marker: 22, sparkle: 14 };
  var SIZE_MULT = [0.55, 1, 1.9];
  var MAX_LIVE = 40, BAKE_N = 10;

  var cv = $('#cv'), ctx = cv.getContext('2d');
  var base = document.createElement('canvas'), bctx = base.getContext('2d');
  var dpr = 1;
  var strokes = [];
  var active = {};
  var color = COLORS[0], tool = 'pencil', sizeIdx = 1, erasing = false;
  var muted = false;
  try { muted = localStorage.getItem('la.muted') === '1'; } catch (e) {}

  /* ---------- sound (synthesized, no files) ---------- */
  var AC = null;
  function ac() {
    if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} }
    if (AC && AC.state === 'suspended') AC.resume();
    return AC;
  }
  function tone(freq, dur, type, vol, slide) {
    if (muted) return; var a = ac(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(vol || 0.15, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function whoosh() {
    if (muted) return; var a = ac(); if (!a) return;
    var len = a.sampleRate * 0.5, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime;
    s.buffer = buf; f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(2500, t); f.frequency.exponentialRampToValueAtTime(300, t + 0.5);
    g.gain.value = 0.5; s.connect(f); f.connect(g); g.connect(a.destination); s.start(t);
  }
  function buzz() { try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) {} }

  /* ---------- canvas ---------- */
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var GLINTS = ['#FFD43B', '#FF8AD8', '#74C0FC', '#8CE99A', '#FFA94D'];

  function drawSeg(c, s, i) {
    var b = s.pts[i], a = s.pts[Math.max(0, i - 1)];
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = s.color; c.lineWidth = s.w;
    c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
    if (s.tool === 'sparkle') {
      var r = mulberry(s.seed + i);
      for (var k = 0; k < 3; k++) {
        if (r() < 0.3) continue;
        c.fillStyle = GLINTS[Math.floor(r() * GLINTS.length)];
        c.beginPath();
        c.arc(b[0] + (r() - .5) * s.w * 3.2, b[1] + (r() - .5) * s.w * 3.2, 3 + r() * s.w * 0.4, 0, 6.3);
        c.fill();
      }
    }
  }
  function drawStroke(c, s, from) {
    if (s.tool === 'clear') { c.fillStyle = BG; c.fillRect(0, 0, 1e5, 1e5); return; }
    for (var i = from || 0; i < s.pts.length; i++) drawSeg(c, s, i);
  }
  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = BG; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(base, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (var i = 0; i < strokes.length; i++) drawStroke(ctx, strokes[i]);
  }
  function bake() {
    if (strokes.length <= MAX_LIVE) return;
    for (var id in active) return;
    var old = strokes.splice(0, BAKE_N);
    for (var i = 0; i < old.length; i++) drawStroke(bctx, old[i]);
  }
  function fit() {
    var r = cv.getBoundingClientRect();
    var nd = Math.min(window.devicePixelRatio || 1, 2);
    var nw = Math.round(r.width * nd), nh = Math.round(r.height * nd);
    if (!nw || !nh || (nw === cv.width && nh === cv.height)) return;
    /* keep a store that only grows, so a transient shrink (Android nav bar peeking) never crops the drawing */
    var old = null;
    /* same pixel density: strokes are vectors in CSS px, so keep them (and Undo) across a resize/rotate; only bake if density changed */
    var keep = base.width && dpr === nd;
    if (base.width) {
      if (!keep) for (var i = 0; i < strokes.length; i++) drawStroke(bctx, strokes[i]);
      old = document.createElement('canvas'); old.width = base.width; old.height = base.height; old.getContext('2d').drawImage(base, 0, 0);
    }
    var bw = Math.max(nw, base.width), bh = Math.max(nh, base.height);
    cv.width = nw; cv.height = nh; base.width = bw; base.height = bh; dpr = nd;
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.fillStyle = BG; bctx.fillRect(0, 0, bw, bh);
    if (old) bctx.drawImage(old, 0, 0);
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!keep) strokes = [];
    render();
  }

  function pt(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function isPalm(e) { return e.pointerType === 'touch' && e.width > 90 && e.height > 90; }
  function strokeWidth() {
    var m = SIZE_MULT[sizeIdx];
    return erasing ? 26 * m + 10 : BASE_W[tool] * m;
  }
  cv.addEventListener('pointerdown', function (e) {
    if (isPalm(e) || active[e.pointerId]) return;
    wake();
    var s = { tool: erasing ? 'eraser' : tool, color: erasing ? BG : color, w: strokeWidth(), seed: (Math.random() * 1e9) | 0, pts: [pt(e)] };
    active[e.pointerId] = s; strokes.push(s);
    try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    drawSeg(ctx, s, 0);
    e.preventDefault();
  });
  cv.addEventListener('pointermove', function (e) {
    var s = active[e.pointerId]; if (!s) return;
    var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (!evs.length) evs = [e];
    for (var k = 0; k < evs.length; k++) { s.pts.push(pt(evs[k])); drawSeg(ctx, s, s.pts.length - 1); }
    e.preventDefault();
  });
  function end(e) { if (active[e.pointerId]) { delete active[e.pointerId]; bake(); } }
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);

  /* ---------- controls ---------- */
  var colorsEl = $('#colors');
  COLORS.forEach(function (c, i) {
    var b = document.createElement('button');
    b.className = 'color' + (i === 0 ? ' sel' : ''); b.style.background = c; b.setAttribute('aria-label', NAMES[i]);
    b.addEventListener('click', function () {
      color = c; erasing = false; syncUI(); buzz(); tone(NOTES[i], 0.18, 'sine', 0.2, 1.5);
    });
    colorsEl.appendChild(b);
  });
  function syncUI() {
    var cs = colorsEl.children;
    for (var i = 0; i < cs.length; i++) cs[i].classList.toggle('sel', !erasing && COLORS[i] === color);
    document.querySelectorAll('[data-tool]').forEach(function (t) { t.classList.toggle('sel', !erasing && t.dataset.tool === tool); });
    document.querySelectorAll('[data-size]').forEach(function (t) { t.classList.toggle('sel', +t.dataset.size === sizeIdx); });
    $('#eraser').classList.toggle('sel', erasing);
  }
  document.querySelectorAll('[data-tool]').forEach(function (b) {
    b.addEventListener('click', function () { tool = b.dataset.tool; erasing = false; syncUI(); buzz(); tone(520, 0.1, 'triangle', 0.15, 1.3); });
  });
  document.querySelectorAll('[data-size]').forEach(function (b) {
    b.addEventListener('click', function () { sizeIdx = +b.dataset.size; syncUI(); buzz(); tone([440, 330, 220][sizeIdx], 0.1, 'triangle', 0.15); });
  });
  $('#eraser').addEventListener('click', function () { erasing = !erasing; syncUI(); buzz(); tone(300, 0.12, 'square', 0.06, 0.7); });
  $('#undo').addEventListener('click', function () {
    if (mode !== 'draw') { if (LA.trace.undo()) { buzz(); tone(400, 0.14, 'triangle', 0.15, 0.6); } return; }
    if (!strokes.length) { tone(150, 0.1, 'sine', 0.1); return; }
    strokes.pop(); render(); buzz(); tone(400, 0.14, 'triangle', 0.15, 0.6);
  });
  var confirmEl = $('#confirm');
  $('#clear').addEventListener('click', function () { if (mode !== 'draw') { LA.trace.clear(); whoosh(); return; } confirmEl.classList.add('show'); });
  $('#no').addEventListener('click', function () { confirmEl.classList.remove('show'); });
  $('#yes').addEventListener('click', function () {
    strokes.push({ tool: 'clear', pts: [] }); render(); bake(); confirmEl.classList.remove('show'); whoosh();
  });

  /* ---------- grown-ups corner (hold ~1.2s) ---------- */
  var pbtn = $('#parent'), ptimer = null, pov = $('#parentOverlay'), deferredInstall = null;
  function pdown(e) { e.preventDefault(); pbtn.classList.add('hold'); clearTimeout(ptimer); ptimer = setTimeout(function () { pbtn.classList.remove('hold'); pov.classList.add('show'); refresh(); }, 1200); }
  function pup() { clearTimeout(ptimer); pbtn.classList.remove('hold'); }
  pbtn.addEventListener('pointerdown', pdown);
  pbtn.addEventListener('pointerup', pup); pbtn.addEventListener('pointerleave', pup); pbtn.addEventListener('pointercancel', pup);
  $('#closeParent').addEventListener('click', function () { pov.classList.remove('show'); });
  function sndLabel() { $('#sndBtn').textContent = 'Sound: ' + (muted ? 'off' : 'on'); }
  sndLabel();
  $('#sndBtn').addEventListener('click', function () {
    muted = !muted; try { localStorage.setItem('la.muted', muted ? '1' : '0'); } catch (e) {} sndLabel(); tone(440, 0.1);
  });
  $('#fsBtn').addEventListener('click', function () {
    var d = document.documentElement;
    if (document.fullscreenElement) document.exitFullscreen(); else if (d.requestFullscreen) d.requestFullscreen().catch(function () {});
    pov.classList.remove('show');
  });
  /* Chrome's menu refuses to install when any app on this origin is installed; the page's own prompt still works. Fire on finger lift. */
  var standalone = window.matchMedia('(display-mode: fullscreen)').matches || window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  var topInstall = $('#installTop'), armed = null;
  function showInstall() {
    var on = !!deferredInstall && !standalone;
    topInstall.classList.toggle('show', on);
    $('#install').style.display = on ? 'block' : 'none';
  }
  function doInstall() {
    var d = deferredInstall; if (!d) return;
    deferredInstall = null; showInstall();
    d.prompt().catch(function () { deferredInstall = d; showInstall(); });
  }
  window.addEventListener('beforeinstallprompt', function (e) { deferredInstall = e; showInstall(); });
  window.addEventListener('appinstalled', function () { deferredInstall = null; showInstall(); });
  [topInstall, $('#install')].forEach(function (b) {
    b.addEventListener('pointerdown', function () { armed = b; });
    b.addEventListener('pointerup', function (e) {
      var r = b.getBoundingClientRect(), inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (armed === b && inside) doInstall(); armed = null;
    });
    b.addEventListener('pointercancel', function () { armed = null; });
  });

  /* ---------- modes ---------- */
  var tapp = $('#app'), mode = 'home', timers = [];
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function stop() {
    timers.forEach(clearTimeout); timers = [];
    LA.trace.close();
    try { speechSynthesis.cancel(); } catch (e) {}
  }
  /* switch what is on screen without starting anything */
  function show(m) {
    mode = m;
    tapp.className = 'mode-' + m + (m === 'trace' || m === 'learn' ? ' tracing' : '');
    refresh();
  }
  function go(m) {
    stop(); show(m);
    if (m === 'draw') fit(); /* the canvas was hidden, so it missed any resize */
    else if (m === 'trace') { erasing = false; syncUI(); LA.trace.open(); }
    else LA.screens[m]();
    refresh();
  }
  function refresh() { if (LA.pixels) LA.pixels(); }
  $('#homeBtn').addEventListener('click', function () { buzz(); go('home'); });

  function speak(t) {
    if (muted || !window.speechSynthesis) return;
    try {
      speechSynthesis.cancel();
      [].concat(t).forEach(function (part) { var u = new SpeechSynthesisUtterance(part); u.rate = 0.8; u.pitch = 1.15; speechSynthesis.speak(u); });
    } catch (e) {}
  }
  var parentCheck = false;
  try { parentCheck = localStorage.getItem('la.pcheck') === '1'; } catch (e) {}
  function checkLabel() { $('#checkBtn').textContent = 'Parent check: ' + (parentCheck ? 'on' : 'off'); }
  checkLabel();
  $('#checkBtn').addEventListener('click', function () {
    parentCheck = !parentCheck; try { localStorage.setItem('la.pcheck', parentCheck ? '1' : '0'); } catch (e) {} checkLabel();
    $('#tOk').style.display = parentCheck ? 'flex' : 'none';
  });

  LA.$ = $; LA.tone = tone; LA.buzz = buzz; LA.speak = speak; LA.wake = wake; LA.isPalm = isPalm;
  /* the one place letter sounds are played, so recorded clips can replace speech here later */
  LA.playSound = function (c) { speak([LA.data.letters[c].sound, LA.data.letters[c].word]); };
  LA.pen = function () { return { color: color, size: SIZE_MULT[sizeIdx] }; };
  LA.parentCheck = function () { return parentCheck; };
  LA.go = go; LA.show = show; LA.stop = stop; LA.later = later; LA.refresh = refresh;

  /* ---------- keep a toddler inside the app ---------- */
  document.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  document.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });
  document.addEventListener('dblclick', function (e) { e.preventDefault(); });
  try { history.pushState({ a: 1 }, ''); window.addEventListener('popstate', function () { history.pushState({ a: 1 }, ''); }); } catch (e) {}

  var lock = null;
  function wake() {
    if (!('wakeLock' in navigator) || lock) return;
    navigator.wakeLock.request('screen').then(function (l) { lock = l; l.addEventListener('release', function () { lock = null; }); }).catch(function () {});
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') { wake(); fit(); } });
  window.addEventListener('resize', fit);
  window.addEventListener('orientationchange', function () { setTimeout(fit, 200); });

  syncUI();
  if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () {}); });
})();
