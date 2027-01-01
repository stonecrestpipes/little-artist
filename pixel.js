/* Pixel styling: draws the guide's 5x7 font and icon sprites. Whole-number scales only. Display only, no behaviour. */
(function () {
  var COL = { white: '#DFE8FF', dim: '#5F7099', warn: '#FF4D6A', ok: '#5CFF9D', gold: '#FFD23D', blue: '#2F7FE0' };
  var FONT = {};
  ('A .###./#...#/#...#/#####/#...#/#...#/#...#\nB ####./#...#/#...#/####./#...#/#...#/####.\nC .####/#..../#..../#..../#..../#..../.####\nD ####./#...#/#...#/#...#/#...#/#...#/####.\nE #####/#..../#..../####./#..../#..../#####\nF #####/#..../#..../####./#..../#..../#....\nG .####/#..../#..../#.###/#...#/#...#/.###.\nH #...#/#...#/#...#/#####/#...#/#...#/#...#\nI .###./..#../..#../..#../..#../..#../.###.\nJ ..###/...#./...#./...#./...#./#..#./.##..\nK #...#/#..#./#.#../##.../#.#../#..#./#...#\nL #..../#..../#..../#..../#..../#..../#####\nM #...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#\nN #...#/##..#/#.#.#/#..##/#...#/#...#/#...#\nO .###./#...#/#...#/#...#/#...#/#...#/.###.\nP ####./#...#/#...#/####./#..../#..../#....\nQ .###./#...#/#...#/#...#/#.#.#/#..#./.##.#\nR ####./#...#/#...#/####./#.#../#..#./#...#\nS .####/#..../#..../.###./....#/....#/####.\nT #####/..#../..#../..#../..#../..#../..#..\nU #...#/#...#/#...#/#...#/#...#/#...#/.###.\nV #...#/#...#/#...#/#...#/#...#/.#.#./..#..\nW #...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#\nX #...#/#...#/.#.#./..#../.#.#./#...#/#...#\nY #...#/#...#/.#.#./..#../..#../..#../..#..\nZ #####/....#/...#./..#../.#.../#..../#####\n0 .###./#...#/#..##/#.#.#/##..#/#...#/.###.\n1 ..#../.##../..#../..#../..#../..#../.###.\n2 .###./#...#/....#/...#./..#../.#.../#####\n3 ####./....#/....#/.###./....#/....#/####.\n4 #...#/#...#/#...#/#####/....#/....#/....#\n5 #####/#..../####./....#/....#/#...#/.###.\n6 .###./#..../#..../####./#...#/#...#/.###.\n7 #####/....#/...#./..#../.#.../.#.../.#...\n8 .###./#...#/#...#/.###./#...#/#...#/.###.\n9 .###./#...#/#...#/.####/....#/....#/.###.\n: ...../..#../...../...../...../..#../.....\n- ...../...../...../#####/...../...../.....\n. ...../...../...../...../...../.##../.##..')
    .split('\n').forEach(function (l) { FONT[l[0]] = l.slice(2).split('/'); });
  function flip(r) { return r.map(function (x) { return x.split('').reverse().join(''); }); }
  var IC = {
    eraser: ['....bb#####', '...bb#####.', '..bb#####..', '.bb#####...', 'bb#####....', '...........', '###########'],
    undo: ['..#........', '.##........', '##########.', '.##.......#', '..#.......#', '........##.', '..#######..'],
    trash: ['...###...', '#########', '.#######.', '.#.#.#.#.', '.#.#.#.#.', '.#.#.#.#.', '.#.#.#.#.', '.#######.'],
    pencil: ['........##.', '.......###.', '......###..', '.....###...', '....###....', '...###.....', '..###......', '.###.......', '.##b.......', '#bb........'],
    marker: ['......####.', '.....#####.', '....#####..', '...#####...', '..#####....', '.#####.....', '#####......', 'bbbbbbbbb..'],
    sparkle: ['....g....', '....g....', '...ggg...', 'ggggggggg', '...ggg...', '....g....', '....g....'],
    lock: ['..#####..', '.#.....#.', '.#.....#.', '#########', '#########', '####.####', '####.####', '#########', '#########'],
    say: ['....#......', '...##..#...', '####....#..', '####..#..#.', '####....#..', '...##..#...', '....#......'],
    layout: ['#####.#####', '#...#.#...#', '#...#.#...#', '#...#.#...#', '#...#.#...#', '#...#.#...#', '#...#.#...#', '#...#.#...#', '#####.#####'],
    prev: ['...##', '..##.', '.##..', '##...', '.##..', '..##.', '...##'],
    x: ['##...##', '.##.##.', '..###..', '...#...', '..###..', '.##.##.', '##...##'],
    check: ['........#', '.......##', '#.....##.', '##...##..', '.##.##...', '..###....', '...#.....'],
    A: FONT.A,
    home: ['.....#.....', '....###....', '...#####...', '..#######..', '.#########.', '###########', '.#########.', '.###...###.', '.###...###.', '.###...###.'],
    star: ['....g....', '....g....', '...ggg...', 'ggggggggg', '.ggggggg.', '..ggggg..', '..ggggg..', '.ggg.ggg.', '.g.....g.'],
    dice: ['#########', '#.......#', '#.##....#', '#.##....#', '#...##..#', '#...##..#', '#....##.#', '#....##.#', '#########'],
    gift: ['..g...g..', '...g.g...', '####g####', '####g####', 'ggggggggg', '####g####', '####g####', '####g####'],
    blend: ['###.###.###', '#.#.#.#.#.#', '###.###.###', '...........', '.g.......g.', '..ggggggg..'],
    ear: ['..####..', '.#....#.', '#..##..#', '#.#....#', '#..#...#', '.#.#..#.', '....#.#.', '.....#..']
  };
  IC.redo = flip(IC.undo); IC.next = flip(IC.prev);

  function unit() { return Math.min(0.12 * innerHeight, 0.10 * innerWidth); }

  function icon(cv) {
    var rows = IC[cv.dataset.ico]; if (!rows) return;
    var w = rows[0].length, h = rows.length;
    var main = COL[cv.dataset.col] || COL.white, map = { '#': main, b: COL.blue, g: COL.gold };
    var s = Math.max(1, Math.round(unit() * parseFloat(cv.dataset.k || '.45') / Math.max(w, h)));
    cv.width = w; cv.height = h; cv.style.width = w * s + 'px'; cv.style.height = h * s + 'px';
    var g = cv.getContext('2d'); g.clearRect(0, 0, w, h);
    rows.forEach(function (r, y) { for (var x = 0; x < w; x++) if (r[x] !== '.') { g.fillStyle = map[r[x]]; g.fillRect(x, y, 1, 1); } });
  }

  var tc = document.createElement('canvas'), tg = tc.getContext('2d');
  function label(el) {
    var t = el.textContent.replace(/\s+/g, ' ').trim().toUpperCase();
    var fs = parseFloat(getComputedStyle(el).fontSize) || 14, s = Math.max(1, Math.round(fs / 7));
    var box = el.closest('button'), bw = box ? box.clientWidth : 0;
    if (box && getComputedStyle(box).flexDirection === 'row') {
      /* label sits beside an icon: leave room for it, the gap and the 2px borders */
      var kids = box.children, gap = parseFloat(getComputedStyle(box).columnGap) || 0;
      for (var j = 0; j < kids.length; j++) if (kids[j] !== el) bw -= kids[j].offsetWidth + gap;
      bw -= 4;
    }
    if (bw > 0) while (s > 1 && t.length * 6 * s - s > bw * 0.9) s--;
    var key = t + '|' + s; if (el._k === key) return; el._k = key;
    var w = Math.max(1, t.length * 6 - 1);
    tc.width = w; tc.height = 7; tg.clearRect(0, 0, w, 7); tg.fillStyle = COL.white;
    for (var i = 0; i < t.length; i++) { var r = FONT[t[i]]; if (!r) continue; for (var y = 0; y < 7; y++) for (var x = 0; x < 5; x++) if (r[y][x] === '#') tg.fillRect(i * 6 + x, y, 1, 1); }
    el.style.setProperty('--pt', 'url(' + tc.toDataURL() + ')');
    el.style.setProperty('--ptw', w * s + 'px'); el.style.setProperty('--pth', 7 * s + 'px');
  }
  var LABELS = '.btn span, #parentCard button';
  function all() {
    document.querySelectorAll('canvas.pi').forEach(icon);
    document.querySelectorAll('.size i').forEach(function (d, i) {
      var p = Math.max(2, 2 * Math.round(unit() * [0.14, 0.26, 0.4][i] / 2));
      d.style.width = d.style.height = p + 'px';
    });
    document.querySelectorAll(LABELS).forEach(function (e) { e._k = null; label(e); });
  }
  all();
  window.LA.pixels = all;
  window.LA.setLabel = function (el, text) { el.textContent = text; label(el); };
  window.addEventListener('resize', all);
  new MutationObserver(function (ms) {
    ms.forEach(function (m) { var e = m.target.nodeType === 3 ? m.target.parentElement : m.target; if (e && e.matches && e.matches(LABELS)) label(e); });
  }).observe(document.body, { childList: true, characterData: true, subtree: true });
})();
