// Run with: node scripts/test-csp.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { onRequest } from '../functions/_middleware.js';

const read = (file) => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const config = JSON.parse(read('_routes.json'));
const matches = (path) => (rule) => rule.endsWith('*') ? path.startsWith(rule.slice(0, -1)) : path === rule;
const routed = (path) => config.include.some(matches(path)) && !config.exclude.some(matches(path));
assert.equal(config.version, 1);
for (const [, url] of read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)) {
  assert.ok(routed(new URL(url).pathname), 'missing nonce route for ' + url);
}
assert.ok(routed('/journal/future-post/'));
for (const asset of ['/style.css', '/gtag-init.js', '/tools/ip/ui.js', '/journal/journal.css',
  '/journal/social-preview.png', '/robots.txt', '/llms.txt', '/sitemap.xml']) {
  assert.ok(!routed(asset), 'unnecessary Function invocation for ' + asset);
}

const baseline = new Headers();
for (const line of read('_headers').split('\n\n')[0].split('\n').slice(1)) {
  const i = line.indexOf(':');
  baseline.set(line.slice(0, i).trim(), line.slice(i + 1).trim());
}
const html = read('index.html');
const nonces = new Set();
for (const method of ['GET', 'HEAD']) {
  for (const inherited of [false, true]) {
    const request = new Request('https://adi3www.fun/', {
      method, headers: { 'If-None-Match': '"old"', 'If-Modified-Since': 'Tue, 01 Dec 2026 00:00:00 GMT' }
    });
    const next = async (input, init) => {
      const upstream = new Request(input, init);
      assert.equal(upstream.method, method);
      assert.ok(!upstream.headers.has('If-None-Match') && !upstream.headers.has('If-Modified-Since'));
      const headers = new Headers(inherited ? baseline : {});
      headers.set('Content-Type', 'text/html; charset=utf-8');
      headers.set('ETag', '"old"');
      headers.set('Last-Modified', 'Tue, 01 Dec 2026 00:00:00 GMT');
      headers.set('X-Robots-Tag', 'noindex');
      return new Response(method === 'HEAD' ? null : html, { headers });
    };
    const response = await onRequest({ request, next });
    assert.equal(await response.text(), method === 'HEAD' ? '' : html);
    const headers = response.headers;
    const csp = headers.get('Content-Security-Policy');
    const nonce = csp.match(/script-src 'nonce-([A-Za-z0-9+/]{24})' /)?.[1];
    assert.ok(nonce && !nonces.has(nonce), 'expected a new script nonce per response');
    nonces.add(nonce);
    assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
    for (const [key, value] of baseline) {
      assert.equal(headers.get(key).replace("'nonce-" + nonce + "' ", ''), value, key);
    }
    assert.equal(headers.get('X-Robots-Tag'), 'noindex');
    assert.equal(headers.get('Cache-Control'), 'private, no-store');
    assert.ok(!headers.has('ETag') && !headers.has('Last-Modified'));
  }
}
// Both languages of all calculators exclude analytics, while the tools index keeps it.
for (const path of ['/tools/ip/?v=2', '/id/tools/ip/', '/tools/dca/', '/id/tools/dca/', '/tools/be/', '/id/tools/be/', '/tools/', '/id/tools/']) {
  const request = new Request('https://adi3www.fun' + path);
  const next = () => {
    const headers = new Headers(baseline);
    headers.set('Content-Type', 'text/html');
    return new Response('', { headers });
  };
  const csp = (await onRequest({ request, next })).headers.get('Content-Security-Policy');
  assert.match(csp, /script-src 'nonce-[^']+' 'self'/);
  if (!path.endsWith('/tools/')) {
    assert.doesNotMatch(csp, /https?:|unsafe-inline|unsafe-eval/);
    assert.ok(csp.includes("connect-src 'self';") && csp.includes("frame-ancestors 'none'"));
  } else {
    assert.match(csp, /googletagmanager/);
  }
}
for (const response of [Response.redirect('https://adi3www.fun/'), new Response('body{}', { headers: { 'Content-Type': 'text/css' } })]) {
  assert.equal(await onRequest({ request: new Request('https://adi3www.fun/'), next: () => response }), response);
}
console.log('ok - Cloudflare CSP, nonce rotation, security headers, cache and static routes');
