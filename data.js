/* Learning content: letters, sounds, keyword words, parent tips, phonics order, short words, and the lowercase letter shapes. */
(function () {
  var LA = window.LA = window.LA || {};

  /* sound: what the speech voice is asked to say for the letter's sound. Tune here if a voice reads one badly. */
  var L = {
    a: { name: 'ay', sound: 'ah', word: 'ant', tip: 'Short a, as in ant. Open your mouth wide.' },
    b: { name: 'bee', sound: 'buh', word: 'ball', tip: 'Lips together, then pop. Keep the "uh" very short.' },
    c: { name: 'see', sound: 'kuh', word: 'cat', tip: 'Hard c, the same sound as k.' },
    d: { name: 'dee', sound: 'duh', word: 'duck', tip: 'Tongue taps behind the top teeth. b and d are easy to mix up.' },
    e: { name: 'ee', sound: 'eh', word: 'egg', tip: 'Short e, as in egg.' },
    f: { name: 'eff', sound: 'fff', word: 'fish', tip: 'Top teeth on bottom lip. Stretch it: ffff.' },
    g: { name: 'jee', sound: 'guh', word: 'gift', tip: 'Hard g, made at the back of the mouth.' },
    h: { name: 'aitch', sound: 'huh', word: 'hat', tip: 'Just a breath. Try it on your hand.' },
    i: { name: 'eye', sound: 'ih', word: 'igloo', tip: 'Short i, as in igloo.' },
    j: { name: 'jay', sound: 'juh', word: 'jam', tip: 'As in jam. Keep it short.' },
    k: { name: 'kay', sound: 'kuh', word: 'kite', tip: 'Same sound as hard c.' },
    l: { name: 'ell', sound: 'lll', word: 'leaf', tip: 'Tongue up. Stretch it: llll.' },
    m: { name: 'em', sound: 'mmm', word: 'moon', tip: 'Lips closed, hum: mmmm.' },
    n: { name: 'en', sound: 'nnn', word: 'nut', tip: 'Tongue up, hum through the nose: nnnn.' },
    o: { name: 'oh', sound: 'aw', word: 'octopus', tip: 'Short o, as in octopus.' },
    p: { name: 'pee', sound: 'puh', word: 'pig', tip: 'A quiet puff of air.' },
    q: { name: 'cue', sound: 'kwuh', word: 'queen', tip: 'q almost always comes with u: "kw".' },
    r: { name: 'are', sound: 'rrr', word: 'ring', tip: 'Growl it: rrrr. Avoid saying "ruh".' },
    s: { name: 'ess', sound: 'sss', word: 'sun', tip: 'Hiss like a snake: ssss.' },
    t: { name: 'tee', sound: 'tuh', word: 'tent', tip: 'Tongue tap, quiet puff.' },
    u: { name: 'you', sound: 'uh', word: 'umbrella', tip: 'Short u, as in up.' },
    v: { name: 'vee', sound: 'vvv', word: 'van', tip: 'Like f, but with your voice on.' },
    w: { name: 'double you', sound: 'wuh', word: 'web', tip: 'Round lips, then open.' },
    x: { name: 'ex', sound: 'ks', word: 'box', tip: 'x usually ends a word: box, fox.' },
    y: { name: 'why', sound: 'yuh', word: 'yoyo', tip: 'As in yoyo.' },
    z: { name: 'zee', sound: 'zzz', word: 'zigzag', tip: 'Buzz like a bee: zzzz.' }
  };

  /* common phonics teaching order; each group unlocks when the one before it is known */
  var GROUPS = [['s', 'a', 't', 'p', 'i', 'n'], ['c', 'k', 'e', 'h', 'r', 'm', 'd'], ['g', 'o', 'u', 'l', 'f', 'b'], ['j', 'z', 'w', 'v', 'y', 'x', 'q']];

  /* consonant-vowel-consonant words, roughly in the order their letters are learned */
  var WORDS = ['sat', 'pin', 'tap', 'nap', 'pan', 'sit', 'tin', 'pat', 'cat', 'hat', 'map', 'man', 'can', 'pet', 'hen', 'red', 'mat', 'dad',
    'dog', 'pig', 'pot', 'top', 'sun', 'cup', 'bug', 'bed', 'leg', 'bat', 'fan', 'bus', 'van', 'web', 'jam', 'jet', 'box', 'zip'];

  /* Lowercase shapes as the strokes a child is taught. Units: ascender 10, x-height 50, baseline 100, descender 135.
     M/L = move/line x,y. E = elliptical arc: cx, cy, rx, ry, start, end (degrees, clockwise from east), anticlockwise. */
  function O(cx) { return [['E', cx, 75, 25, 25, 0, -360, true]]; }
  function line() { var a = arguments, s = [['M', a[0], a[1]]]; for (var i = 2; i < a.length; i += 2) s.push(['L', a[i], a[i + 1]]); return s; }
  function arch(x, r, y) { return [['M', x, y], ['E', x + r, y, r, r, 180, 360, false], ['L', x + 2 * r, 100]]; }
  var SHAPES = {
    a: [50, O(25), line(50, 50, 50, 100)],
    b: [50, line(0, 10, 0, 100), O(25)],
    c: [46, [['E', 25, 75, 25, 25, -45, 45, true]]],
    d: [50, O(25), line(50, 10, 50, 100)],
    e: [50, line(0, 75, 50, 75), [['E', 25, 75, 25, 25, 0, 45, true]]],
    f: [36, [['E', 27, 27, 15, 17, -30, 180, true], ['L', 12, 100]], line(0, 50, 30, 50)],
    g: [50, O(25), [['M', 50, 50], ['L', 50, 115], ['E', 27, 115, 23, 20, 0, 150, false]]],
    h: [44, line(0, 10, 0, 100), arch(0, 22, 72)],
    i: [10, line(5, 50, 5, 100), line(5, 30, 5, 31)],
    j: [34, [['M', 30, 50], ['L', 30, 115], ['E', 14, 115, 16, 20, 0, 150, false]], line(30, 30, 30, 31)],
    k: [40, line(0, 10, 0, 100), line(36, 50, 0, 78), line(12, 70, 40, 100)],
    l: [10, line(5, 10, 5, 100)],
    m: [68, line(0, 50, 0, 100), arch(0, 17, 70), arch(34, 17, 70)],
    n: [44, line(0, 50, 0, 100), arch(0, 22, 72)],
    o: [50, O(25)],
    p: [50, line(0, 50, 0, 135), O(25)],
    q: [60, O(25), line(50, 50, 50, 135, 60, 124)],
    r: [36, line(0, 50, 0, 100), [['M', 0, 74], ['E', 22, 74, 22, 24, 180, 310, false]]],
    s: [40, [['E', 20, 62.5, 19, 12.5, -25, 90, true], ['E', 20, 87.5, 20, 12.5, 270, 515, false]]],
    t: [38, [['M', 16, 22], ['L', 16, 85], ['E', 31, 85, 15, 15, 180, 70, true]], line(0, 50, 34, 50)],
    u: [44, [['M', 0, 50], ['L', 0, 78], ['E', 22, 78, 22, 22, 180, 0, true]], line(44, 50, 44, 100)],
    v: [44, line(0, 50, 22, 100, 44, 50)],
    w: [64, line(0, 50, 16, 100, 32, 60, 48, 100, 64, 50)],
    x: [42, line(0, 50, 42, 100), line(42, 50, 0, 100)],
    y: [46, line(0, 50, 23, 100), line(46, 50, 7, 135)],
    z: [42, line(0, 50, 40, 50, 0, 100, 42, 100)]
  };

  LA.data = { letters: L, groups: GROUPS, words: WORDS, shapes: SHAPES, order: [].concat.apply([], GROUPS) };
})();
