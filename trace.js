/* Tracing board: capitals and numbers from the system font, lowercase letters and short words from our own stroke shapes. */
(function () {
  var LA = window.LA, D = LA.data, $ = LA.$;

  var SETS = {
    ABC: { label: 'ABC', items: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('') },
    abc: { label: 'abc', items: 'abcdefghijklmnopqrstuvwxyz'.split('') },
    '123': { label: '123', items: '0123456789'.split('') },
    sounds: { label: 'Sounds', items: D.order },
    words: { label: 'Words', items: [] }
  };
  var DIGITS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  var FAMILY = '"Arial Rounded MT Bold", "Nunito", system-ui, sans-serif', FONT = '800 100px ' + FAMILY;
  var THICK = 11, GAP = 22, TALL = 142, CAP = 90; /* lowercase shape units */

  var trace = $('#trace'), tmodel = $('#tmodel'), twrap = $('#twrap'), tmc = $('#tmc'), tg = $('#tg'), ti = $('#ti'), tcheer = $('#tcheer'), tkey = $('#tkey'), tpic = $('#tpic');
  var tgx = tg.getContext('2d'), tix = ti.getContext('2d'), tmx = tmc.getContext('2d');
  var scratch = document.createElement('canvas'), sx = scratch.getContext('2d', { willReadFrequently: true });
  var tOn = false, tset = 'ABC', tidx = 0, tlayout = 'side', tdone = false, tstrokes = [], tact = {}, tw = 0, th = 0, tadv = null, tsnd = [];
  var lesson = null, heard = 0;
  try { if (localStorage.getItem('la.tlayout') === 'big') tlayout = 'big'; } catch (e) {}

  function item() { return lesson ? lesson.ch : SETS[tset].items[tidx]; }
  function isShape(t) { return /^[a-z]+$/.test(t); }
  function isLetter(t) { return t.length === 1 && isShape(t); }
  function announce() {
    var t = item();
    if (isLetter(t) && (lesson || tset === 'sounds')) LA.playSound(t);
    else if (isLetter(t.toLowerCase())) LA.speak(D.letters[t.toLowerCase()].name);
    else if (DIGITS[t]) LA.speak(DIGITS[t]);
    else LA.speak(t);
  }
  function sayItem() { var t = item(); if (t.length > 1) LA.speak(t); else if (DIGITS[t]) LA.speak(DIGITS[t]); else LA.speak(D.letters[t.toLowerCase()].name); }
  function playSounds() {
    var t = item().toLowerCase();
    if (t.length > 1) LA.speak(t.split('').map(function (c) { return D.letters[c].sound; }).concat(t));
    else if (D.letters[t]) LA.playSound(t);
    else LA.speak(DIGITS[t]);
  }

  /* ---------- lowercase shapes ---------- */
  /* one fixed size and baseline so a, g and l all sit where a child expects */
  function place(w, h, t) {
    var units = -GAP, x = [], i;
    for (i = 0; i < t.length; i++) units += D.shapes[t[i]][0] + GAP;
    var s = Math.min(0.94 * h / TALL, 0.9 * w / (units + THICK)), at = (w - units * s) / 2;
    for (i = 0; i < t.length; i++) { x.push(at); at += (D.shapes[t[i]][0] + GAP) * s; }
    return { s: s, x: x, y: (h - TALL * s) / 2, cap: CAP * s };
  }
  function pathOf(c, stroke, x, y, s) {
    c.beginPath();
    stroke.forEach(function (p) {
      if (p[0] === 'M') c.moveTo(x + p[1] * s, y + p[2] * s);
      else if (p[0] === 'L') c.lineTo(x + p[1] * s, y + p[2] * s);
      else c.ellipse(x + p[1] * s, y + p[2] * s, p[3] * s, p[4] * s, 0, p[5] * Math.PI / 180, p[6] * Math.PI / 180, p[7]);
    });
  }
  /* strokes every shape of the text; `only` = [letter, stroke] limits it to one stroke */
  function strokeText(c, m, t, width, style, only) {
    c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = width; c.strokeStyle = style;
    for (var i = 0; i < t.length; i++) {
      var shape = D.shapes[t[i]];
      for (var k = 1; k < shape.length; k++) {
        if (only && (only[0] !== i || only[1] !== k)) continue;
        pathOf(c, shape[k], m.x[i], m.y, m.s); c.stroke();
      }
    }
  }
  function startDots(c, m, t) {
    for (var i = 0; i < t.length; i++) {
      var p = D.shapes[t[i]][1][0], px = p[1], py = p[2];
      if (p[0] === 'E') { px += p[3] * Math.cos(p[5] * Math.PI / 180); py += p[4] * Math.sin(p[5] * Math.PI / 180); }
      c.beginPath(); c.arc(m.x[i] + px * m.s, m.y + py * m.s, Math.max(5, THICK * m.s * 0.34), 0, 6.3); c.fillStyle = '#2F9E44'; c.fill();
    }
  }

  /* the points of a stroke that must be touched, in shape units */
  function ends(stroke) {
    function on(p, deg) { var r = deg * Math.PI / 180; return [p[1] + p[3] * Math.cos(r), p[2] + p[4] * Math.sin(r)]; }
    var a = stroke[0], z = stroke[stroke.length - 1];
    var pts = [a[0] === 'E' ? on(a, a[5]) : [a[1], a[2]], z[0] === 'E' ? on(z, z[6]) : [z[1], z[2]]];
    /* a straight line also needs its middle, or an "o" would pass for an "e" */
    if (stroke.length === 2 && z[0] === 'L') pts.push([(a[1] + z[1]) / 2, (a[2] + z[2]) / 2]);
    return pts;
  }
  /* did any ink pass within r pixels of the point? */
  function touched(x, y, r) {
    return tstrokes.some(function (st) {
      return st.pts.some(function (p, i) {
        var q = st.pts[Math.max(0, i - 1)], ax = q[0] * tw, ay = q[1] * th, dx = p[0] * tw - ax, dy = p[1] * th - ay;
        var k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
        return Math.hypot(ax + k * dx - x, ay + k * dy - y) <= r;
      });
    });
  }

  /* the dot on i and j wants its own tap: a long line running through it is not a dot */
  function isDot(stroke) { return stroke.length === 2 && Math.abs(stroke[1][2] - stroke[0][2]) <= 1 && stroke[1][1] === stroke[0][1]; }
  function dotted(x, y, r) {
    return tstrokes.some(function (st) { return st.pts.every(function (p) { return Math.hypot(p[0] * tw - x, p[1] * th - y) <= r; }); });
  }

  /* ---------- font glyphs (capitals, numbers) ---------- */
  function metrics(w, h, ch) {
    sx.font = FONT;
    var a = sx.measureText('H').actualBoundingBoxAscent, d = sx.measureText('g').actualBoundingBoxDescent;
    var s = 0.82 * h / (a + d), size = 100 * s;
    sx.font = '800 ' + size + 'px ' + FAMILY;
    var wd = sx.measureText(ch).width;
    if (wd > 0.9 * w) { size *= 0.9 * w / wd; s = size / 100; }
    return { size: size, cap: a * s, base: (h + a * s - d * s) / 2 };
  }
  function setGlyph(c, m) {
    c.font = '800 ' + m.size + 'px ' + FAMILY;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.lineCap = 'round';
  }
  function measure(w, h, t) { return isShape(t) ? place(w, h, t) : metrics(w, h, t); }

  function drawGlyph(c, w, h, t, mode) {
    var m = measure(w, h, t);
    if (isShape(t)) {
      if (mode === 'model') { strokeText(c, m, t, THICK * m.s, '#DFE8FF'); return m; }
      /* guide lines, as on handwriting paper */
      c.lineWidth = 2;
      [50, 100].forEach(function (u) { c.strokeStyle = '#D5DCF0'; c.beginPath(); c.moveTo(0, m.y + u * m.s); c.lineTo(w, m.y + u * m.s); c.stroke(); });
      strokeText(c, m, t, THICK * m.s, '#E6EBFA');
      c.setLineDash([1, 12]); strokeText(c, m, t, 4, '#8FA6CC'); c.setLineDash([]);
      startDots(c, m, t);
      return m;
    }
    setGlyph(c, m);
    if (mode === 'model') { c.fillStyle = '#DFE8FF'; c.fillText(t, w / 2, m.base); }
    else {
      c.fillStyle = '#E6EBFA'; c.fillText(t, w / 2, m.base);
      c.strokeStyle = '#8FA6CC'; c.lineWidth = 4; c.setLineDash([1, 12]); c.strokeText(t, w / 2, m.base); c.setLineDash([]);
    }
    return m;
  }

  /* ---------- ink ---------- */
  function inkSeg(c, s, i, k) {
    var p = s.pts[i], q = s.pts[Math.max(0, i - 1)], wpx = Math.max(s.w * th, k || 0);
    c.strokeStyle = s.color; c.lineWidth = wpx; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.moveTo(q[0] * tw, q[1] * th); c.lineTo(p[0] * tw, p[1] * th); c.stroke();
  }
  function allInk(c, k) { for (var i = 0; i < tstrokes.length; i++) for (var j = 0; j < tstrokes[i].pts.length; j++) inkSeg(c, tstrokes[i], j, k); }
  function redrawInk() {
    tix.setTransform(1, 0, 0, 1, 0, 0); tix.clearRect(0, 0, ti.width, ti.height);
    if (!tw || !th) return;
    tix.setTransform(ti.width / tw, 0, 0, ti.height / th, 0, 0); allInk(tix);
  }
  function sizeTo(cv, el) {
    var r = el.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.max(1, Math.round(r.width * d)); cv.height = Math.max(1, Math.round(r.height * d));
    return [r.width, r.height, d];
  }

  function lay() {
    if (!tOn) return;
    var t = item(), side = lesson ? true : tlayout === 'side';
    trace.classList.toggle('one', !side);
    var a = sizeTo(tg, twrap); tw = a[0]; th = a[1];
    sizeTo(ti, twrap);
    if (!tw || !th) return;
    tgx.setTransform(a[2], 0, 0, a[2], 0, 0); drawGlyph(tgx, tw, th, t, 'outline');
    var key = isLetter(t);
    tmodel.classList.toggle('keyed', key);
    if (side) {
      var b = sizeTo(tmc, tmodel);
      if (b[0]) {
        tmx.setTransform(b[2], 0, 0, b[2], 0, 0);
        drawGlyph(tmx, b[0], key ? b[1] * 0.58 : b[1], t, 'model');
        if (key) LA.pics.draw(tkey, t, Math.min(b[0] * 0.6, b[1] * 0.3));
      }
    }
    redrawInk();
    LA.setLabel($('#tSet span'), SETS[tset].label);
  }

  function clearTimers() { clearTimeout(tadv); tsnd.forEach(clearTimeout); tsnd = []; }
  function reset() {
    clearTimers(); tstrokes = []; tact = {}; tdone = false; heard = 0; tcheer.classList.remove('show'); redrawInk();
  }
  function go(delta) {
    var n = SETS[tset].items.length; tidx = (tidx + delta + n) % n;
    reset(); lay(); announce();
  }

  /* ---------- did the child cover the shape? ---------- */
  function mask(draw, k) {
    var w = Math.max(1, Math.ceil(tw * k)), h = Math.max(1, Math.ceil(th * k));
    scratch.width = w; scratch.height = h; sx.setTransform(k, 0, 0, k, 0, 0); sx.clearRect(0, 0, tw, th);
    draw(); return sx.getImageData(0, 0, w, h).data;
  }
  function overlap(a, b) {
    var n = 0, hit = 0;
    for (var p = 3; p < a.length; p += 4) if (a[p] > 128) { n++; if (b[p] > 128) hit++; }
    return { n: n, hit: hit };
  }
  /* returns how many letters (from the left) are covered, and whether the ink mostly stayed near the shape */
  function score() {
    var k = 0.25, t = item(), m = measure(tw, th, t), tol = m.cap * 0.3;
    function solid(extra) {
      if (isShape(t)) strokeText(sx, m, t, THICK * m.s + extra, '#000');
      else { setGlyph(sx, m); sx.fillStyle = '#000'; sx.fillText(t, tw / 2, m.base); if (extra) { sx.lineWidth = extra; sx.strokeStyle = '#000'; sx.strokeText(t, tw / 2, m.base); } }
    }
    var cov = mask(function () { allInk(sx, tol); }, k);
    var ink = mask(function () { allInk(sx); }, k);
    var dil = mask(function () { solid(tol); }, k);
    var iN = 0, iOut = 0;
    for (var p = 3; p < ink.length; p += 4) if (ink[p] > 128) { iN++; if (dil[p] <= 128) iOut++; }
    var done = 0;
    if (isShape(t)) {
      /* every stroke needs covering, so a "c" does not pass for an "a" */
      for (var i = 0; i < t.length; i++) {
        var n = 0, hit = 0, each = true;
        for (var s = 1; s < D.shapes[t[i]].length; s++) {
          var o = overlap(mask(function () { strokeText(sx, m, t, THICK * m.s, '#000', [i, s]); }, k), cov);
          n += o.n; hit += o.hit; if (!o.n || o.hit / o.n < 0.55) each = false;
          /* the ends too, or a circle would pass for an "a" by brushing most of its stem */
          var st = D.shapes[t[i]][s];
          if (isDot(st) && !dotted(m.x[i] + st[0][1] * m.s, m.y + st[0][2] * m.s, m.cap * 0.22)) each = false;
          if (!ends(st).every(function (p) { return touched(m.x[i] + p[0] * m.s, m.y + p[1] * m.s, m.cap * 0.1); })) each = false;
        }
        if (!each || hit / n < 0.7) break;
        done++;
      }
    } else {
      var g = overlap(mask(function () { solid(0); }, k), cov);
      done = g.n > 0 && g.hit / g.n >= 0.7 ? t.length : 0;
    }
    return { letters: done, tidy: iOut / Math.max(iN, 1) <= 0.45 };
  }

  function cheer() {
    var t = item();
    tdone = true; tcheer.classList.remove('show'); void tcheer.offsetWidth;
    tpic.style.display = isLetter(t) ? 'block' : 'none';
    if (isLetter(t)) { LA.pics.draw(tpic, t, Math.min(tw, th) * 0.4); LA.store.success(t); }
    if (t.length > 1) t.split('').forEach(LA.store.success);
    tcheer.classList.add('show');
    LA.buzz(); [523, 659, 784, 1047].forEach(function (f, i) { tsnd.push(setTimeout(function () { LA.tone(f, 0.25, 'triangle', 0.2); }, i * 120)); });
    tsnd.push(setTimeout(function () {
      if (t.length > 1) playSounds();
      else if (isLetter(t) && (lesson || tset === 'sounds')) LA.speak([D.letters[t].sound, D.letters[t].word]);
      else sayItem();
    }, 600));
    tadv = setTimeout(function () { if (lesson) lesson.done(); else go(1); }, t.length > 1 ? 4800 : 3400);
  }

  /* ---------- touch ---------- */
  function tpt(e) { var r = ti.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }
  ti.addEventListener('pointerdown', function (e) {
    if (tdone || LA.isPalm(e) || tact[e.pointerId]) return;
    LA.wake();
    var m = measure(tw, th, item()), s = { color: LA.pen().color, w: m.cap * 0.1 * LA.pen().size / th, pts: [tpt(e)] };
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
  function end(e) {
    if (!tact[e.pointerId]) return;
    delete tact[e.pointerId];
    for (var id in tact) return;
    if (tdone || LA.parentCheck()) return; /* with parent check on, the grown-up's tick decides */
    var t = item(), r = score();
    if (r.letters === t.length && r.tidy) cheer();
    else if (t.length > 1 && r.letters > heard) { heard = r.letters; LA.speak(D.letters[t[heard - 1]].sound); }
  }
  ti.addEventListener('pointerup', end); ti.addEventListener('pointercancel', end);

  /* ---------- controls ---------- */
  $('#tPrev').addEventListener('click', function () { LA.buzz(); go(-1); });
  $('#tNext').addEventListener('click', function () { LA.buzz(); if (lesson) { clearTimers(); lesson.done(); } else go(1); });
  $('#tRedo').addEventListener('click', function () { LA.buzz(); reset(); });
  $('#tSay').addEventListener('click', sayItem);
  $('#tSound').addEventListener('click', playSounds);
  $('#tOk').addEventListener('click', function () { if (!tdone) cheer(); });
  $('#tLay').addEventListener('click', function () {
    tlayout = tlayout === 'side' ? 'big' : 'side'; try { localStorage.setItem('la.tlayout', tlayout); } catch (e) {}
    LA.buzz(); lay();
  });
  var picker = $('#setPicker');
  $('#tSet').addEventListener('click', function () { LA.buzz(); picker.classList.add('show'); LA.refresh(); });
  document.querySelectorAll('[data-set]').forEach(function (b) {
    b.addEventListener('click', function () {
      picker.classList.remove('show'); tset = b.dataset.set; tidx = 0;
      if (tset === 'words') SETS.words.items = LA.store.words();
      LA.buzz(); reset(); lay(); announce();
    });
  });
  window.addEventListener('resize', lay);

  function open(opts) {
    tOn = true; lesson = opts || null;
    if (tset === 'words') { SETS.words.items = LA.store.words(); tidx = Math.min(tidx, SETS.words.items.length - 1); }
    $('#tOk').style.display = LA.parentCheck() ? 'flex' : 'none';
    reset(); lay(); announce();
  }
  function close() { tOn = false; lesson = null; clearTimers(); picker.classList.remove('show'); tcheer.classList.remove('show'); }

  /* a single letter drawn in the lowercase shapes, for game and progress tiles */
  function letterCanvas(cv, t, w, h, colour) {
    var d = Math.min(window.devicePixelRatio || 1, 2), c = cv.getContext('2d');
    cv.width = Math.round(w * d); cv.height = Math.round(h * d); cv.style.width = w + 'px'; cv.style.height = h + 'px';
    var m = place(w, h, t); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
    strokeText(c, m, t, THICK * m.s, colour);
  }

  LA.trace = {
    open: open, close: close, letterCanvas: letterCanvas, refresh: lay,
    undo: function () { if (tdone) return false; tstrokes.pop(); heard = 0; redrawInk(); return true; },
    clear: reset
  };
})();
