/* Saved progress: a three-box spaced review per letter, kept on this device only.
   Box 1 = new or shaky, 2 = knows it today, 3 = still knew it on a later day. */
(function () {
  var LA = window.LA, D = LA.data, KEY = 'la.progress';
  var REVIEW_DAYS = { 1: 0, 2: 1, 3: 3 };
  var state = { v: 1, letters: {} };
  try {
    var saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && saved.v === 1 && saved.letters) state = saved;
  } catch (e) {}

  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  /* whole local days, so "a later day" means after midnight, not 24 hours on */
  function today() { var d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5); }
  function get(c) { return state.letters[c] || { box: 1, seen: 0, last: 0, up: 0 }; }
  function put(c, r) { r.seen++; r.last = today(); state.letters[c] = r; save(); }

  /* one promotion a day: drilling a letter ten times in one sitting is not the same as remembering it */
  function success(c) {
    if (!D.letters[c]) return;
    var r = get(c);
    if (r.box < 3 && r.up !== today()) { r.box++; r.up = today(); }
    put(c, r);
  }
  function miss(c) {
    if (!D.letters[c]) return;
    var r = get(c); r.box = Math.max(1, r.box - 1); r.up = 0; put(c, r);
  }
  function known(c) { return get(c).box >= 2; }
  function seen(c) { return get(c).seen > 0; }
  function due(c) { var r = get(c); return r.seen > 0 && today() - r.last >= REVIEW_DAYS[r.box]; }

  /* index of the first group with a letter still to learn; groups.length when all are known */
  function group() {
    for (var i = 0; i < D.groups.length; i++) if (!D.groups[i].every(known)) return i;
    return D.groups.length;
  }
  /* a lesson: up to 3 review letters that are due, then new ones, padded to 5 because repetition helps */
  function session() {
    var g = group(), fresh = g < D.groups.length ? D.groups[g].filter(function (c) { return !known(c); }) : [];
    function oldest(a, b) { return get(a).box - get(b).box || get(a).last - get(b).last; }
    var review = D.order.filter(function (c) { return due(c) && fresh.indexOf(c) < 0; }).sort(oldest).slice(0, 3);
    var list = review.concat(fresh.slice(0, 3));
    var pad = D.order.filter(function (c) { return list.indexOf(c) < 0 && (seen(c) || fresh.indexOf(c) >= 0); }).sort(oldest);
    while (list.length < 5 && pad.length) list.push(pad.shift());
    return list;
  }
  /* letters games may ask about: what has been seen, or the first group on day one */
  function pool() {
    var p = D.order.filter(seen);
    D.groups[0].forEach(function (c) { if (p.length < 4 && p.indexOf(c) < 0) p.push(c); });
    return p;
  }
  function words() {
    var w = D.words.filter(function (x) { return x.split('').every(known); });
    return w.length >= 3 ? w : D.words.slice(0, 3);
  }

  LA.store = {
    get: get, success: success, miss: miss, known: known, seen: seen, group: group, session: session, pool: pool, words: words,
    reset: function () { state = { v: 1, letters: {} }; save(); }
  };
})();
