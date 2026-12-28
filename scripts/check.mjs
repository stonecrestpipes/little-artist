// Pre-deploy checks. No dependencies. Run: node scripts/check.mjs
// In CI, set BASE_SHA to the previous commit so the CACHE-bump rule can run.
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';

const errors = [];
const fail = (m) => errors.push(m);
const read = (f) => readFileSync(f, 'utf8');

// 1. index.html has no inline scripts (CSP forbids them); every script file exists and parses.
const html = read('index.html');
if (/<script(?![^>]*\ssrc=)[^>]*>/.test(html)) fail('index.html: inline <script> found (CSP script-src has no unsafe-inline)');
if (/\son[a-z]+\s*=/i.test(html)) fail('index.html: inline event handler attribute found');
if (/(script|style)-src[^;]*unsafe-inline/.test(html)) fail('index.html: CSP allows unsafe-inline');
if (/<style[\s>]/i.test(html)) fail('index.html: inline <style> block found');
if (/\sstyle\s*=/i.test(html)) fail('index.html: inline style attribute found');
const srcs = [...html.matchAll(/<script[^>]*\ssrc="\.\/([^"]+)"/g)].map((m) => m[1]);
if (!srcs.length) fail('index.html: no script files found');
for (const f of srcs) {
  if (!existsSync(f)) { fail(`index.html: missing script ${f}`); continue; }
  try { new vm.Script(read(f), { filename: f }); } catch (e) { fail(`${f}: ${e.message}`); }
}

// 2. Service worker parses and only precaches files that exist.
const sw = read('sw.js');
try { new vm.Script(sw, { filename: 'sw.js' }); } catch (e) { fail(`sw.js: ${e.message}`); }
const list = sw.match(/PRECACHE\s*=\s*\[([\s\S]*?)\]/);
if (!list) fail('sw.js: PRECACHE list not found');
else for (const [, u] of list[1].matchAll(/'([^']+)'/g)) {
  if (u !== './' && !existsSync(u)) fail(`sw.js precaches missing file: ${u}`);
}

// 2b. Activating drops our own old caches and leaves sibling apps' alone. Every app on
// this GitHub Pages origin shares one cache list, so deleting the rest wipes theirs.
try {
  const current = (sw.match(/const CACHE = '([^']+)'/) || [])[1];
  const names = new Set([current, 'little-artist-v0', 'groundline-abc123', 'vrooom-abc123']);
  const handlers = {};
  let done;
  vm.runInNewContext(sw, {
    self: { addEventListener: (t, fn) => { handlers[t] = fn; }, clients: { claim: async () => {} } },
    caches: { keys: async () => [...names], delete: async (k) => names.delete(k) },
  });
  handlers.activate({ waitUntil: (p) => { done = p; } });
  await done;
  const left = [...names].sort().join(', ');
  const want = [current, 'groundline-abc123', 'vrooom-abc123'].sort().join(', ');
  if (left !== want) fail(`sw.js activate left [${left}], expected [${want}]`);
} catch (e) { fail(`sw.js activate: ${e.message}`); }

// 3. Manifest is valid JSON and its icons exist with the declared size.
let manifest;
try { manifest = JSON.parse(read('manifest.webmanifest')); } catch (e) { fail(`manifest.webmanifest: ${e.message}`); }
for (const icon of manifest?.icons ?? []) {
  const file = icon.src.replace(/^\.\//, '');
  if (!existsSync(file)) { fail(`manifest icon missing: ${file}`); continue; }
  const b = readFileSync(file);
  const size = `${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`;
  if (size !== icon.sizes) fail(`${file} is ${size}, manifest says ${icon.sizes}`);
}

// 4. If the app files changed since BASE_SHA, the service-worker CACHE name must change too.
const base = process.env.BASE_SHA;
if (base && !/^0+$/.test(base)) {
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    const changed = git('diff', '--name-only', base, 'HEAD').split('\n').filter(Boolean);
    const appFiles = changed.filter((f) => /^(index\.html|style\.css|app\.js|pixel\.js|manifest\.webmanifest|icon-.*\.png)$/.test(f));
    const cacheOf = (t) => (t.match(/const CACHE = '([^']+)'/) || [])[1];
    if (appFiles.length && cacheOf(git('show', `${base}:sw.js`)) === cacheOf(sw)) {
      fail(`${appFiles.join(', ')} changed but CACHE in sw.js was not bumped`);
    }
  } catch (e) {
    console.warn(`skipping CACHE-bump check (cannot diff against ${base}): ${e.message.split('\n')[0]}`);
  }
}

if (errors.length) { console.error(errors.map((e) => `FAIL ${e}`).join('\n')); process.exit(1); }
console.log('All checks passed');
