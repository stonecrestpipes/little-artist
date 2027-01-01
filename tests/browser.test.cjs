// Browser regression tests. Not part of the app and not run in CI (needs a browser).
// Run: npm i --no-save playwright-core && node tests/browser.test.cjs
// Set CHROME_PATH if Chrome is not in a default location.
const { chromium } = require('playwright-core');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..');
const CHROME = process.env.CHROME_PATH || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((p) => fs.existsSync(p));

const server = http.createServer((req, res) => {
  const f = path.join(root, req.url === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.end(fs.readFileSync(f));
});

const box = (page, sel) => page.$eval(sel, (e) => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height }; });
const backingMatchesCss = (page) => page.$eval('#cv', (c) => {
  const r = c.getBoundingClientRect(), d = Math.min(devicePixelRatio, 2);
  return c.width === Math.round(r.width * d) && c.height === Math.round(r.height * d);
});

/* draws over the lowercase shapes of `text` with synthetic pointer events; returns whether the app cheered */
const trace = (page, text) => page.evaluate((text) => {
  const D = LA.data, ti = document.querySelector('#ti'), r = ti.getBoundingClientRect();
  const points = (stroke) => {
    const out = []; let at;
    for (const p of stroke) {
      if (p[0] === 'M') out.push(at = [p[1], p[2]]);
      else if (p[0] === 'L') { const a = at; at = [p[1], p[2]]; for (let i = 1; i <= 12; i++) out.push([a[0] + (at[0] - a[0]) * i / 12, a[1] + (at[1] - a[1]) * i / 12]); }
      else {
        const [, cx, cy, rx, ry, from, to, ccw] = p;
        let turn = to - from;
        if (Math.abs(turn) >= 360) turn = ccw ? -360 : 360; else if (ccw && turn > 0) turn -= 360; else if (!ccw && turn < 0) turn += 360;
        for (let i = 0; i <= 24; i++) { const t = (from + turn * i / 24) * Math.PI / 180; out.push(at = [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]); }
      }
    }
    return out;
  };
  /* same placement as place() in trace.js */
  let units = -22; for (const c of text) units += D.shapes[c][0] + 22;
  const s = Math.min(0.94 * r.height / 142, 0.9 * r.width / (units + 11)), y = (r.height - 142 * s) / 2;
  let x = (r.width - units * s) / 2, id = 1;
  for (const c of text) {
    for (const stroke of D.shapes[c].slice(1)) {
      const pts = points(stroke).map((p) => [r.left + x + p[0] * s, r.top + y + p[1] * s]);
      const send = (type, p) => ti.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: p[0], clientY: p[1], pointerType: 'pen' }));
      send('pointerdown', pts[0]); pts.forEach((p) => send('pointermove', p)); send('pointerup', pts[pts.length - 1]); id++;
    }
    x += (D.shapes[c][0] + 22) * s;
  }
  return document.querySelector('#tcheer').classList.contains('show');
}, text);

const pickSet = async (page, set) => { await page.click('#tSet'); await page.click(`[data-set="${set}"]`); };
const showLetter = async (page, c) => {
  await pickSet(page, 'abc');
  for (let i = 0; i < c.charCodeAt(0) - 97; i++) await page.click('#tNext');
};

const tests = {
  async 'Every lowercase letter can be traced'(page) {
    await page.click('[data-go=trace]'); await pickSet(page, 'abc');
    const failed = [];
    for (const c of 'abcdefghijklmnopqrstuvwxyz') { if (!(await trace(page, c))) failed.push(c); await page.click('#tNext'); }
    assert.deepEqual(failed, []);
  },
  async 'Look-alike letters are not accepted for each other'(page) {
    await page.click('[data-go=trace]');
    const passed = [];
    for (const [want, drew] of [['a', 'o'], ['d', 'c'], ['o', 'c'], ['b', 'o'], ['h', 'n'], ['q', 'a'], ['n', 'r'], ['m', 'n'], ['e', 'c'], ['e', 'o'], ['i', 'l']]) {
      await showLetter(page, want);
      if (await trace(page, drew)) passed.push(`${drew} as ${want}`);
    }
    assert.deepEqual(passed, []);
  },
  async 'Progress moves up at most once a day and down on a miss'(page) {
    const boxes = await page.evaluate(() => {
      const S = LA.store, out = [];
      S.success('s'); out.push(S.get('s').box);
      S.success('s'); out.push(S.get('s').box);
      S.miss('s'); out.push(S.get('s').box);
      return out;
    });
    assert.deepEqual(boxes, [2, 2, 1]);
    await page.reload();
    assert.equal(await page.evaluate(() => LA.store.get('s').seen), 3, 'progress was not saved');
  },
  async 'A lesson traces its letters then asks questions'(page) {
    const plan = await page.evaluate(() => LA.store.session());
    assert.equal(plan.length, 5);
    await page.click('[data-go=learn]');
    for (const c of plan) { assert.ok(await trace(page, c), `could not trace ${c}`); await page.waitForTimeout(3600); }
    for (let i = 0; i < 3; i++) {
      const answer = await page.$eval('#screen', (e) => e.dataset.answer);
      await page.click(`.choice[data-letter="${answer}"]`); await page.waitForTimeout(2800);
    }
    assert.equal(await page.$eval('#screen', (e) => e.className), 'done');
  },
  async 'Trace one-board layout keeps a usable board'(page) {
    await page.click('[data-go=trace]');
    const side = await box(page, '#trace');
    await page.click('#tLay');
    const one = await box(page, '#trace'), board = await box(page, '#twrap');
    assert.ok(Math.abs(one.w - side.w) < 2 && Math.abs(one.h - side.h) < 2, `trace area shrank: ${JSON.stringify(one)}`);
    assert.ok(board.w > 200 && board.h > 200, `board too small: ${JSON.stringify(board)}`);
    await page.click('#tLay');
  },
  async 'Drawing canvas refits after resizing while tracing'(page) {
    await page.click('[data-go=trace]');
    await page.setViewportSize({ width: 1000, height: 650 });
    await page.click('#homeBtn'); await page.click('[data-go=draw]');
    assert.ok(await backingMatchesCss(page), 'canvas backing store is stale after leaving Trace');
  },
  async 'Trace toolbar labels fit their buttons'(page) {
    await page.click('[data-go=trace]');
    for (const set of ['sounds', 'words', 'ABC', 'abc', '123']) {
      await pickSet(page, set);
      const fits = await page.$eval('#tSet', (b) => b.querySelector('span').getBoundingClientRect().width <= b.getBoundingClientRect().width);
      assert.ok(fits, `label wider than its button: ${set}`);
    }
  },
  async 'Undo removes the last stroke and Clear can be undone'(page) {
    await page.click('[data-go=draw]');
    const r = await page.$eval('#cv', (c) => { const b = c.getBoundingClientRect(); return { x: b.left, y: b.top }; });
    await page.mouse.move(r.x + 100, r.y + 100); await page.mouse.down();
    await page.mouse.move(r.x + 300, r.y + 300, { steps: 5 }); await page.mouse.up();
    const inked = await page.$eval('#cv', (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 750) return true; return false; });
    assert.ok(inked, 'stroke did not draw');
    await page.click('#clear'); await page.click('#yes');
    await page.click('#undo'); // undoes the Clear
    assert.ok(await page.$eval('#cv', (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 750) return true; return false; }), 'Undo did not restore after Clear');
    await page.click('#undo');
    assert.ok(!(await page.$eval('#cv', (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 750) return true; return false; })), 'Undo did not remove the stroke');
  },
};

(async () => {
  assert.ok(CHROME, 'Chrome not found; set CHROME_PATH');
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ executablePath: CHROME });
  let failed = 0;
  for (const [name, fn] of Object.entries(tests)) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.75 });
    const page = await ctx.newPage();
    const errs = []; page.on('pageerror', (e) => errs.push(e.message));
    try {
      await page.goto(url); await page.waitForTimeout(200);
      await fn(page);
      assert.deepEqual(errs, [], `page errors: ${errs}`);
      console.log('PASS', name);
    } catch (e) { failed++; console.log('FAIL', name, '-', e.message); }
    await ctx.close();
  }
  await browser.close(); server.close();
  process.exit(failed ? 1 : 0);
})();
