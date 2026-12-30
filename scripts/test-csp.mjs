import { retired } from './retired.mjs';
// Run with: node scripts/test-csp.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { onRequest } from '../functions/_middleware.js';

const read = (file) => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const config = JSON.parse(read('_routes.json'));
const matches = (path) => (rule) => rule.endsWith('*') ? path.startsWith(rule.slice(0, -1)) : path === rule;
const routed = (path) => config.include.some(matches(path)) && !config.exclude.some(matches(path));
assert.equal(config.version, 1);
for (const rule of retired) {
  const path = rule.replace('*', 'example/');
  assert.ok(routed(path));
  for (const method of ['GET', 'HEAD']) {
    const response = await onRequest({
      request: new Request('https://adi3www.fun' + path + '?v=old', { method }),
      next: () => assert.fail('retired routes cannot load cached assets')
    });
    assert.equal(response.status, 410);
    assert.equal(response.headers.get('X-Robots-Tag'), 'noindex');
    if (method === 'HEAD') assert.equal(response.body, null);
    else assert.match(await response.text(), /this page has been removed/);
  }
}
for (const [, url] of read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)) {
  assert.ok(routed(new URL(url).pathname), 'missing nonce route for ' + url);
}
for (const asset of ['/style.css', '/gtag-init.js', '/tools/ip/ui.js', '/tools/examples.js',
  '/robots.txt', '/llms.txt', '/sitemap.xml']) {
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
// All calculators exclude analytics, while the tools index keeps it.
for (const path of ['/tools/ip/?v=2', '/tools/dca/', '/tools/be/', '/tools/']) {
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

assert.ok(routed('/csp-report'));
assert.ok(!routed('/.well-known/security.txt'));
for (const page of ['/', '/privacy/', '/tools/be/', '/tools/ip/']) {
  const response = await onRequest({
    request: new Request('https://adi3www.fun' + page),
    next: () => new Response('', { headers: { 'Content-Type': 'text/html' } })
  });
  const enforced = response.headers.get('Content-Security-Policy');
  const trial = response.headers.get('Content-Security-Policy-Report-Only');
  const nonce = enforced.match(/'nonce-[^']+'/)[0];
  assert.ok(trial.includes(nonce));
  assert.match(trial, /worker-src 'none'; report-uri \/csp-report; report-to csp/);
  assert.doesNotMatch(trial, /unsafe-inline|unsafe-eval|report-sample/);
  assert.doesNotMatch(enforced, /report-to|report-uri/);
  assert.equal(response.headers.get('Reporting-Endpoints'), 'csp="https://adi3www.fun/csp-report"');
  if (page !== '/') assert.doesNotMatch(trial + enforced, /googletagmanager|google-analytics/);
}

const { onRequest: receive } = await import('../functions/csp-report.js');
const endpoint = 'https://adi3www.fun/csp-report';
const send = async (body, type = 'application/csp-report') => (await receive({ request: new Request(endpoint, {
  method: 'POST', body, headers: { 'Content-Type': type }
}) })).status;
const documentURL = 'https://adi3www.fun/tools/ip/?private=secret';
const legacy = JSON.stringify({ 'csp-report': {
  'document-uri': documentURL, 'effective-directive': 'img-src', 'blocked-uri': 'private', 'script-sample': 'secret'
} });
const report = { type: 'csp-violation', body: { documentURL, effectiveDirective: 'script-src-elem' } };
const info = console.info;
const logs = [];
console.info = (...args) => logs.push(JSON.stringify(args));
try {
  assert.equal((await receive({ request: new Request(endpoint) })).status, 405);
  assert.equal(await send(legacy), 204);
  assert.equal(await send(JSON.stringify([report, report]), 'application/reports+json; charset=utf-8'), 204);
  assert.equal(await send(legacy.replace('img-src', 'private')), 204);
  assert.equal(await send(legacy.replace('adi3www.fun', 'example.org')), 400);
  assert.equal(await send(legacy, 'text/plain'), 415);
  assert.equal(await send('{"broken"'), 400);
  assert.equal(await send('x'.repeat(16385)), 413);
  assert.equal(await send(JSON.stringify(Array(21).fill(report)), 'application/reports+json'), 400);
  assert.equal(logs.length, 3);
  assert.match(logs[1], /"script-src-elem":2/);
  assert.doesNotMatch(logs.join(''), /private|secret|https|tools/);
} finally {
  console.info = info;
}
console.log('ok - independent CSP trial, bounded reports and category-only logging');
