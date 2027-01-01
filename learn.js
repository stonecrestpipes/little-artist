/* Home screen, lessons, the three games, and the grown-ups' progress view. */
(function () {
  var LA = window.LA, D = LA.data, S = LA.store, $ = LA.$;
  var screen = $('#screen');

  function el(tag, cls, parent) { var e = document.createElement(tag); if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; }
  function button(cls, label, parent, click) {
    var b = el('button', cls, parent); b.setAttribute('aria-label', label);
    b.addEventListener('click', function () { LA.wake(); click(b); });
    return b;
  }
  function tile(parent, ico, text, go) {
    var b = button('btn tile', text, parent, function () { LA.buzz(); go(); });
    var c = el('canvas', 'pi', b); c.dataset.ico = ico; c.dataset.k = '1.1';
    el('span', '', b).textContent = text;
    b.dataset.go = text.toLowerCase();
    return b;
  }
  function clear(cls) { screen.textContent = ''; screen.className = cls; }
  function unit() { return Math.min(0.12 * innerHeight, 0.10 * innerWidth); }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
  function shuffle(list) { for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; } return list; }

  /* ---------- home ---------- */
  function home() {
    clear('home');
    tile(screen, 'pencil', 'Draw', function () { LA.go('draw'); });
    tile(screen, 'A', 'Trace', function () { LA.go('trace'); });
    tile(screen, 'star', 'Learn', function () { LA.go('learn'); });
    tile(screen, 'dice', 'Games', function () { LA.go('games'); });
  }

  /* ---------- stars at the end of a lesson or game ---------- */
  function finished(again) {
    LA.show('games');
    clear('done');
    el('div', 'stars', screen).textContent = '★★★';
    var row = el('div', 'row', screen);
    tile(row, 'redo', 'Again', again);
    tile(row, 'home', 'Home', function () { LA.go('home'); });
    LA.refresh();
    [523, 659, 784, 1047].forEach(function (f, i) { LA.later(function () { LA.tone(f, 0.25, 'triangle', 0.2); }, i * 120); });
    LA.later(function () { LA.speak('Great job'); }, 600);
  }

  /* ---------- lesson: trace each letter, then three quick questions ---------- */
  function learn() {
    var list = S.session(), i = 0;
    function next() {
      LA.stop();
      if (i >= list.length) { LA.show('games'); play('hear', list, 3, function () { finished(function () { LA.go('learn'); }); }); return; }
      LA.show('learn');
      LA.trace.open({ ch: list[i++], done: next });
    }
    next();
  }

  /* ---------- games ---------- */
  function games() {
    clear('home');
    tile(screen, 'say', 'Listen', function () { play('hear', S.pool(), 5, again('hear')); });
    tile(screen, 'gift', 'Pictures', function () { play('picture', S.pool(), 5, again('picture')); });
    tile(screen, 'blend', 'Blend', function () { play('blend', S.words(), 4, again('blend')); });
    LA.refresh();
  }
  function again(kind) {
    return function () {
      finished(function () { LA.show('games'); play(kind, kind === 'blend' ? S.words() : S.pool(), kind === 'blend' ? 4 : 5, again(kind)); });
    };
  }

  /* three choices: the answer plus two letters that do not share its sound */
  function choicesFor(answer) {
    var others = shuffle(D.order.filter(function (c) { return S.seen(c) && D.letters[c].sound !== D.letters[answer].sound; }));
    shuffle(D.groups[0].slice()).forEach(function (c) { if (others.indexOf(c) < 0 && D.letters[c].sound !== D.letters[answer].sound) others.push(c); });
    return shuffle([answer].concat(others.slice(0, 2)));
  }

  function play(kind, pool, rounds, done) {
    var queue = [], n = 0;
    while (queue.length < rounds) queue = queue.concat(shuffle(pool.slice()));
    queue = queue.slice(0, rounds);
    function round() {
      LA.stop();
      if (n >= queue.length) { done(); return; }
      var answer = queue[n++];
      if (kind === 'blend') blendRound(answer, round); else choiceRound(kind, answer, round);
      LA.refresh();
    }
    round();
  }

  function choiceRound(kind, answer, next) {
    var missed = false, solved = false, u = unit();
    function ask() { if (kind === 'hear') LA.speak(D.letters[answer].sound); else LA.speak(D.letters[answer].word); }
    clear('game');
    var prompt = button('btn prompt', 'Hear it again', screen, ask);
    var pc = el('canvas', 'pi', prompt);
    if (kind === 'hear') { pc.dataset.ico = 'say'; pc.dataset.k = '1.6'; }
    else { pc.className = 'card-pic'; LA.pics.draw(pc, answer, u * 2.4); }
    var row = el('div', 'row', screen);
    choicesFor(answer).forEach(function (c) {
      var b = button('btn choice', 'Letter ' + c, row, function () {
        if (solved) return;
        if (c !== answer) {
          /* gentle: a soft tone and a shake, then try again */
          if (!missed) { missed = true; S.miss(answer); }
          b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); LA.tone(220, 0.18, 'sine', 0.08);
          LA.later(ask, 500);
          return;
        }
        solved = true; if (!missed) S.success(answer);
        b.classList.add('right'); LA.buzz(); LA.tone(659, 0.2, 'triangle', 0.2); LA.later(function () { LA.tone(880, 0.3, 'triangle', 0.2); }, 130);
        LA.later(function () { LA.speak([D.letters[answer].sound, D.letters[answer].word]); }, 450);
        LA.later(next, 2600);
      });
      b.dataset.letter = c;
      LA.trace.letterCanvas(el('canvas', '', b), c, u * 1.6, u * 2, '#DFE8FF');
    });
    screen.dataset.answer = answer;
    LA.later(ask, 300);
  }

  /* tap each letter left to right to hear its sound, then hear them run together */
  function blendRound(word, next) {
    var at = 0, u = unit();
    clear('game');
    var row = el('div', 'row', screen);
    var tiles = word.split('').map(function (c, i) {
      var b = button('btn choice', 'Letter ' + c, row, function () {
        LA.speak(D.letters[c].sound);
        if (i !== at) return;
        b.classList.remove('next'); b.classList.add('right'); at++;
        if (at < word.length) { tiles[at].classList.add('next'); return; }
        LA.later(function () { LA.speak(word); star.classList.add('show'); LA.tone(880, 0.3, 'triangle', 0.2); }, 900);
        word.split('').forEach(S.success);
        LA.later(next, 3800);
      });
      b.dataset.letter = c;
      LA.trace.letterCanvas(el('canvas', '', b), c, u * 1.6, u * 2, '#DFE8FF');
      return b;
    });
    tiles[0].classList.add('next');
    var star = el('div', 'stars hidden', screen); star.textContent = '★';
    screen.dataset.answer = word;
  }

  /* ---------- grown-ups: progress, tips, sound check, reset ---------- */
  var ov = $('#progressOverlay'), grid = $('#pgrid'), info = $('#pinfo'), resetBtn = $('#preset'), armed = false;
  function tipFor(c) {
    var l = D.letters[c];
    info.textContent = c + '  says "' + l.sound + '"  as in ' + l.word + '. ' + l.tip;
  }
  function progress() {
    grid.textContent = ''; armed = false; resetBtn.textContent = 'Reset progress';
    D.order.forEach(function (c) {
      var b = button('pl box' + (S.seen(c) ? S.get(c).box : 0), c, grid, function () { tipFor(c); LA.playSound(c); });
      b.textContent = c;
    });
    var g = S.group();
    info.textContent = (g < D.groups.length ? 'Working on: ' + D.groups[g].join(' ') + '. ' : 'Every letter is known. ') + 'Tap a letter to hear it and see a tip.';
    ov.classList.add('show');
  }
  $('#progressBtn').addEventListener('click', function () { $('#parentOverlay').classList.remove('show'); progress(); });
  $('#pclose').addEventListener('click', function () { ov.classList.remove('show'); });
  resetBtn.addEventListener('click', function () {
    if (!armed) { armed = true; resetBtn.textContent = 'Tap again to erase all progress'; return; }
    S.reset(); progress();
  });

  LA.screens = { home: home, learn: learn, games: games };
  LA.go('home');
})();
