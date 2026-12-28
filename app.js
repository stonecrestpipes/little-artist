(function () {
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
    if (tOn) { if (tdone) return; tstrokes.pop(); redrawInk(); buzz(); tone(400, 0.14, 'triangle', 0.15, 0.6); return; }
    if (!strokes.length) { tone(150, 0.1, 'sine', 0.1); return; }
    strokes.pop(); render(); buzz(); tone(400, 0.14, 'triangle', 0.15, 0.6);
  });
  var confirmEl = $('#confirm');
  $('#clear').addEventListener('click', function () { if (tOn) { tReset(); whoosh(); return; } confirmEl.classList.add('show'); });
  $('#no').addEventListener('click', function () { confirmEl.classList.remove('show'); });
  $('#yes').addEventListener('click', function () {
    strokes.push({ tool: 'clear', pts: [] }); render(); bake(); confirmEl.classList.remove('show'); whoosh();
  });

  /* ---------- grown-ups corner (hold ~1.2s) ---------- */
  var pbtn = $('#parent'), ptimer = null, pov = $('#parentOverlay'), deferredInstall = null;
  function pdown(e) { e.preventDefault(); pbtn.classList.add('hold'); clearTimeout(ptimer); ptimer = setTimeout(function () { pbtn.classList.remove('hold'); pov.classList.add('show'); }, 1200); }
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

  /* ---------- trace mode ---------- */
  var SETS = { ABC: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '123': '0123456789', abc: 'abcdefghijklmnopqrstuvwxyz' };
  var SAY = { a: 'ay', b: 'bee', c: 'see', d: 'dee', e: 'ee', f: 'eff', g: 'jee', h: 'aitch', i: 'eye', j: 'jay', k: 'kay', l: 'ell', m: 'em', n: 'en', o: 'oh', p: 'pee', q: 'cue', r: 'are', s: 'ess', t: 'tee', u: 'you', v: 'vee', w: 'double you', x: 'ex', y: 'why', z: 'zee',
    0: 'zero', 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine' };
  var FAMILY = '"Arial Rounded MT Bold", "Nunito", system-ui, sans-serif', FONT = '800 100px ' + FAMILY;
  var tapp = $('#app'), trace = $('#trace'), tmodel = $('#tmodel'), twrap = $('#twrap'), tmc = $('#tmc'), tg = $('#tg'), ti = $('#ti'), tcheer = $('#tcheer');
  var tgx = tg.getContext('2d'), tix = ti.getContext('2d'), tmx = tmc.getContext('2d');
  var scratch = document.createElement('canvas'), sx = scratch.getContext('2d', { willReadFrequently: true });
  var tOn = false, tset = 'ABC', tidx = 0, tlayout = 'side', tdone = false, tstrokes = [], tact = {}, tw = 0, th = 0, tadv = null, tsnd = [];
  try { if (localStorage.getItem('la.tlayout') === 'big') tlayout = 'big'; } catch (e) {}

  function tch() { return SETS[tset].charAt(tidx); }
  function nameOf(c) { return SAY[c.toLowerCase()] || c; }
  function speak(t) {
    if (muted || !window.speechSynthesis) return;
    try { speechSynthesis.cancel(); var u = new SpeechSynthesisUtterance(t); u.rate = 0.8; u.pitch = 1.15; speechSynthesis.speak(u); } catch (e) {}
  }
  /* one fixed size and baseline per canvas so a, g and A all sit where a child expects */
  function metrics(w, h, c) {
    sx.font = FONT;
    var a = sx.measureText('H').actualBoundingBoxAscent, d = sx.measureText('g').actualBoundingBoxDescent;
    var s = 0.82 * h / (a + d), size = 100 * s;
    sx.font = '800 ' + size + 'px ' + FAMILY;
    var wd = sx.measureText(c).width;
    if (wd > 0.9 * w) { size *= 0.9 * w / wd; s = size / 100; }
    return { size: size, cap: a * s, base: (h + a * s - d * s) / 2 };
  }
  function setGlyph(c, m) {
    c.font = '800 ' + m.size + 'px ' + FAMILY;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.lineCap = 'round';
  }
  function drawGlyph(c, w, h, ch, mode) {
    var m = metrics(w, h, ch); setGlyph(c, m);
    if (mode === 'model') { c.fillStyle = '#DFE8FF'; c.fillText(ch, w / 2, m.base); }
    else if (mode === 'outline') {
      c.fillStyle = '#E6EBFA'; c.fillText(ch, w / 2, m.base);
      c.strokeStyle = '#8FA6CC'; c.lineWidth = 4; c.setLineDash([1, 12]); c.strokeText(ch, w / 2, m.base); c.setLineDash([]);
    } else if (mode === 'solid') { c.fillStyle = '#000'; c.fillText(ch, w / 2, m.base); }
    return m;
  }
  function inkSeg(c, s, i, k) {
    var p = s.pts[i], q = s.pts[Math.max(0, i - 1)], wpx = Math.max(s.w * th, k || 0);
    c.strokeStyle = s.color; c.lineWidth = wpx; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(q[0] * tw, q[1] * th); c.lineTo(p[0] * tw, p[1] * th); c.stroke();
  }
  function redrawInk() {
    tix.setTransform(1, 0, 0, 1, 0, 0); tix.clearRect(0, 0, ti.width, ti.height);
    tix.setTransform(ti.width / tw, 0, 0, ti.height / th, 0, 0);
    for (var i = 0; i < tstrokes.length; i++) for (var j = 0; j < tstrokes[i].pts.length; j++) inkSeg(tix, tstrokes[i], j);
  }
  function sizeTo(cv, el) {
    var r = el.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d));
    return [r.width, r.height, d];
  }
  function tlay() {
    if (!tOn) return;
    trace.classList.toggle('one', tlayout === 'big');
    var ch = tch(), a = sizeTo(tg, twrap); tw = a[0]; th = a[1];
    sizeTo(ti, twrap);
    if (!tw || !th) return;
    tgx.setTransform(a[2], 0, 0, a[2], 0, 0); drawGlyph(tgx, tw, th, ch, 'outline');
    if (tlayout === 'side') {
      var b = sizeTo(tmc, tmodel);
      if (b[0]) { tmx.setTransform(b[2], 0, 0, b[2], 0, 0); drawGlyph(tmx, b[0], b[1], ch, 'model'); }
    }
    redrawInk();
    document.querySelectorAll('[data-set]').forEach(function (t) { t.classList.toggle('sel', t.dataset.set === tset); });
  }
  function tClear() { clearTimeout(tadv); tsnd.forEach(clearTimeout); tsnd = []; }
  function tReset() {
    tClear(); tstrokes = []; tact = {}; tdone = false; tcheer.classList.remove('show'); redrawInk();
  }
  function tgo(delta) {
    var n = SETS[tset].length; tidx = (tidx + delta + n) % n;
    tReset(); tlay(); speak(nameOf(tch()));
  }
  function tmask(draw, k) {
    var w = Math.max(1, Math.ceil(tw * k)), h = Math.max(1, Math.ceil(th * k));
    scratch.width = w; scratch.height = h; sx.setTransform(k, 0, 0, k, 0, 0); sx.clearRect(0, 0, tw, th);
    draw(); return sx.getImageData(0, 0, w, h).data;
  }
  function traced() {
    var k = 0.2, ch = tch(), m, glyph = tmask(function () { m = drawGlyph(sx, tw, th, ch, 'solid'); }, k);
    var dil = tmask(function () { var q = drawGlyph(sx, tw, th, ch, 'solid'); sx.lineWidth = q.cap * 0.3; sx.strokeStyle = '#000'; sx.strokeText(ch, tw / 2, q.base); }, k);
    var cov = tmask(function () { for (var i = 0; i < tstrokes.length; i++) for (var j = 0; j < tstrokes[i].pts.length; j++) inkSeg(sx, tstrokes[i], j, m.cap * 0.3); }, k);
    var ink = tmask(function () { for (var i = 0; i < tstrokes.length; i++) for (var j = 0; j < tstrokes[i].pts.length; j++) inkSeg(sx, tstrokes[i], j); }, k);
    var gN = 0, gHit = 0, iN = 0, iOut = 0;
    for (var p = 3; p < glyph.length; p += 4) {
      if (glyph[p] > 128) { gN++; if (cov[p] > 128) gHit++; }
      if (ink[p] > 128) { iN++; if (dil[p] <= 128) iOut++; }
    }
    return gN > 0 && gHit / gN >= 0.7 && iOut / Math.max(iN, 1) <= 0.45;
  }
  function cheer() {
    tdone = true; tcheer.classList.remove('show'); void tcheer.offsetWidth; tcheer.classList.add('show');
    buzz(); [523, 659, 784, 1047].forEach(function (f, i) { tsnd.push(setTimeout(function () { tone(f, 0.25, 'triangle', 0.2); }, i * 120)); });
    tsnd.push(setTimeout(function () { speak(nameOf(tch())); }, 500));
    tadv = setTimeout(function () { tgo(1); }, 3200);
  }
  function tpt(e) { var r = ti.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }
  ti.addEventListener('pointerdown', function (e) {
    if (tdone || isPalm(e) || tact[e.pointerId]) return;
    wake();
    var m = metrics(tw, th, tch()), s = { color: color, w: m.cap * 0.1 * SIZE_MULT[sizeIdx] / th, pts: [tpt(e)] };
    tact[e.pointerId] = s; tstrokes.push(s);
    try { ti.setPointerCapture(e.pointerId); } catch (x) {}
    tix.setTransform(ti.width / tw, 0, 0, ti.height / th, 0, 0); inkSeg(tix, s, 0);
    e.preventDefault();
  });
  ti.addEventListener('pointermove', function (e) {
    var s = tact[e.pointerId]; if (!s) return;
    var evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (!evs.length) evs = [e];
    tix.setTransform(ti.width / tw, 0, 0, ti.height / th, 0, 0);
    for (var i = 0; i < evs.length; i++) { s.pts.push(tpt(evs[i])); inkSeg(tix, s, s.pts.length - 1); }
    e.preventDefault();
  });
  function tend(e) {
    if (!tact[e.pointerId]) return;
    delete tact[e.pointerId];
    for (var id in tact) return;
    if (traced()) cheer();
  }
  ti.addEventListener('pointerup', tend); ti.addEventListener('pointercancel', tend);

  function traceMode(on) {
    tOn = on; tapp.classList.toggle('tracing', on); $('#traceBtn span').textContent = on ? 'Draw' : 'Trace';
    $('#traceBtn').classList.toggle('sel', on);
    if (on) { erasing = false; syncUI(); tReset(); tlay(); speak(nameOf(tch())); }
    else { tClear(); try { speechSynthesis.cancel(); } catch (e) {} fit(); /* the canvas was hidden, so it missed any resize */ }
  }
  $('#traceBtn').addEventListener('click', function () { buzz(); traceMode(!tOn); });
  $('#tPrev').addEventListener('click', function () { buzz(); tgo(-1); });
  $('#tNext').addEventListener('click', function () { buzz(); tgo(1); });
  $('#tRedo').addEventListener('click', function () { buzz(); tReset(); });
  $('#tSay').addEventListener('click', function () { speak(nameOf(tch())); });
  $('#tLay').addEventListener('click', function () {
    tlayout = tlayout === 'side' ? 'big' : 'side'; try { localStorage.setItem('la.tlayout', tlayout); } catch (e) {}
    buzz(); tlay();
  });
  document.querySelectorAll('[data-set]').forEach(function (b) {
    b.addEventListener('click', function () { tset = b.dataset.set; tidx = 0; buzz(); tReset(); tlay(); speak(nameOf(tch())); });
  });
  window.addEventListener('resize', tlay);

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

  fit(); syncUI();
  if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('./sw.js').catch(function () {}); });
})();
