/* Keyword pictures, one per letter, as 11x11 character maps drawn on a white card. */
(function () {
  var LA = window.LA;
  var PAL = { r: '#E8312F', o: '#FF922B', y: '#FFC400', g: '#2F9E44', b: '#1C7ED6', p: '#7048E8', k: '#1B1B25', n: '#8B5A2B', s: '#9AA5B8', i: '#FF8AD8', c: '#74C0FC' };
  var PICS = {
    a: '...........|.......k..k|........kk.|.......kkkk|.......kwkk|.kkk.k.kkkk|kkkkkkk.kk.|kkkkkkkk...|.kkk.k.....|..k..k..k..|.k..k....k.',
    b: '...........|...rrrrr...|..rwwrrrr..|.rwwrrrrrr.|.rwrrrrrrr.|.bbbbbbbbb.|.yyyyyyyyy.|.rrrrrrrrr.|..rrrrrrr..|...rrrrr...|...........',
    c: '.o.......o.|.oo.....oo.|.ooo...ooo.|.ooooooooo.|.ooooooooo.|.okoooooko.|.ooooioooo.|kkoooooookk|.ooo.k.ooo.|..ooooooo..|...........',
    d: '...........|...yyyy....|..yyyyyy...|..yykyyy...|..yyyyyyooo|...yyyy....|y..yyyyyy..|yyyyyyyyyy.|yyyyyyyyyy.|.yyyyyyyy..|...o..o....',
    e: '...........|....sss....|...s...s...|..s.....s..|..s.....s..|.s..yy...s.|.s.yyyy..s.|.s..yy...s.|.s.......s.|..s.....s..|...sssss...',
    f: '...........|...........|....ooo....|o..ooooo...|oo.oooooo..|oooooooooko|oo.oooooo..|o..ooooo...|....ooo....|...........|...........',
    g: '...y...y...|..y.y.y.y..|...y.y.y...|.bbbbybbbb.|.bbbbybbbb.|..rrryrrr..|..rrryrrr..|..yyyyyyy..|..rrryrrr..|..rrryrrr..|..rrryrrr..',
    h: '...........|...kkkkk...|...kkkkk...|...kkkkk...|...kkkkk...|...rrrrr...|...kkkkk...|kkkkkkkkkkk|kkkkkkkkkkk|...........|...........',
    i: '...........|...........|....bbb....|..bbcccbb..|.bccbccbcb.|.bbbbbbbbb.|bccbccbccbb|bbbbbbbbbbb|bcbbkkkbbcb|bbbbkkkbbbb|cccckkkcccc',
    j: '...........|..sssssss..|..sssssss..|...c...c...|..crrrrrc..|.crrrrrrrc.|.cwwwwwwwc.|.cwrwrwrwc.|.cwwwwwwwc.|.crrrrrrrc.|..ccccccc..',
    k: '.....r.....|....rry....|...rrryy...|..rrrryyy..|.rrrrryyyy.|..bbbbggg..|...bbbgg...|....bbg....|.....k.....|....k......|..kk.......',
    l: '.........g.|....ggggg..|..gggggng..|.ggggggngg.|.gggggnggg.|ggggnnggg..|gggnggggg..|ggnggggg...|.ngggg.....|n..........|...........',
    m: '...........|....yyyy...|..yyyy.....|.yyyy......|.yyy.......|.yyy.......|.yyyy......|..yyyy...y.|...yyyyyyy.|.....yyy...|...........',
    n: '.....k.....|....kk.....|..nnnnnnn..|.nnknknknn.|nknknknknkn|.ooooooooo.|.ooooooooo.|..ooooooo..|...ooooo...|....ooo....|.....o.....',
    o: '...........|...ppppp...|..ppppppp..|..pkpppkp..|..ppppppp..|...ppppp...|.ppppppppp.|pp.pp.pp.pp|p..p...p..p|p.pp...pp.p|..p.....p..',
    p: '...........|.ii.....ii.|.iiiiiiiii.|iiiiiiiiiii|iikiiiiikii|iiiiiiiiiii|iiirrrrriii|iiirkrkriii|.iirrrrrii.|..iiiiiii..|...........',
    q: '...........|.y...y...y.|.yy.yyy.yy.|.yyyyyyyyy.|.yyyyyyyyy.|.yryyryyry.|.yyyyyyyyy.|.bbbbbbbbb.|.yyyyyyyyy.|...........|...........',
    r: '....cbc....|...cbbbc...|....yyy....|..yy...yy..|.yy.....yy.|.y.......y.|.y.......y.|.yy.....yy.|..yy...yy..|...yyyyy...|...........',
    s: '.....o.....|.o...o...o.|..o.....o..|....yyy....|...yyyyy...|oo.ykyky.oo|...kyyyk...|...ykkky...|....yyy....|..o..o..o..|.o...o...o.',
    t: '...........|.....k.....|....ooo....|...ooooo...|...ooooo...|..oooyooo..|..ooykyoo..|.oooykyooo.|.ooykkkyoo.|ooykkkkkyoo|ggggggggggg',
    u: '.....k.....|...rryrr...|..ryyryyr..|.ryyyryyyr.|ryyyyryyyyr|r.r.rkr.r.r|.....k.....|.....k.....|.....k.....|...k.k.....|...kkk.....',
    v: '...........|...........|bbbbbbbb...|bccbccbbb..|bccbccbccb.|bbbbbbbbbbb|bbbbbbbbbbb|bkkbbbbkkby|.kkk...kkk.|..k.....k..|...........',
    w: 'ssssssssss.|sss..s..sss|s.sssssss.s|s.s..s..s.s|.ss.sss.ss.|sssssksssss|.ss.sss.ss.|s.s..s..s.s|s.sssssss.s|sss..s..sss|sssssssssss',
    x: '...........|.nnnnnnnnn.|.nyyyyyyyn.|nnnnnnnnnnn|n.n.....n.n|n..n...n..n|n...n.n...n|n....n....n|n...n.n...n|n..n...n..n|nnnnnnnnnnn',
    y: '.....k.....|.....kk....|.....k.....|...rrrrr...|..rryyyrr..|.rryyyyyrr.|.rrrrrrrrr.|.rrbbbbbrr.|.rrrrrrrrr.|..rrrrrrr..|...rrrrr...',
    z: '...........|ppppppppppp|ppppppppppp|.......ppp.|......ppp..|....ppp....|..ppp......|.ppp.......|ggggggggggg|ggggggggggg|...........'
  };

  /* size is the css width wanted; the picture is scaled by a whole number so pixels stay square */
  function draw(cv, ch, size) {
    var rows = (PICS[ch] || '').split('|'), s = Math.max(1, Math.floor(size / 11));
    cv.width = 11; cv.height = 11; cv.style.width = cv.style.height = 11 * s + 'px';
    var g = cv.getContext('2d'); g.clearRect(0, 0, 11, 11);
    rows.forEach(function (r, y) {
      for (var x = 0; x < r.length; x++) {
        if (r[x] === '.') continue;
        g.fillStyle = r[x] === 'w' ? '#E6EBFA' : PAL[r[x]]; g.fillRect(x, y, 1, 1);
      }
    });
  }
  LA.pics = { draw: draw, maps: PICS };
})();
