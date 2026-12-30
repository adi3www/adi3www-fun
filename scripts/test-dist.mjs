import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
execFileSync(process.execPath, ['scripts/build-dist.mjs'], { cwd: root });
const files = fs.readdirSync(root + 'dist', { recursive: true });
for (const name of ['.well-known/security.txt', 'index.html', '404.html', 'privacy/index.html',
  '_headers', '_redirects', '_routes.json', 'tools/examples.js']) {
  assert.ok(files.includes(name), 'missing from build ' + name);
}
for (const file of files) {
  assert.doesNotMatch(file, /(^|\/)(functions|scripts|content|node_modules|\.git|\.env)($|\/)|\.(md|toml|mjs|yml)$|package\.json$/);
}
const read = file => fs.readFileSync(root + 'dist/' + file, 'utf8');
const policy = read('.well-known/security.txt');
assert.match(policy, /^Contact: https:\/\//m);
assert.match(policy, /^Canonical: https:\/\/adi3www\.fun\/\.well-known\/security\.txt$/m);
for (const file of files.filter(file => file.endsWith('.html'))) {
  const html = read(file);
  // Review any new account verification or third-party script before publishing.
  assert.doesNotMatch(html, /<meta\b[^>]*\bname\s*=\s*["']?[\w-]+-account\b/i, file);
  const external = [];
  for (const [, src] of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)) {
    if (new URL(src, 'https://adi3www.fun').origin !== 'https://adi3www.fun') external.push(src);
  }
  const analytics = ['index.html', 'about/index.html', 'tools/index.html'].includes(file);
  assert.deepEqual(external, analytics ? ['https://www.googletagmanager.com/gtm.js?id=GTM-PDQCGPMB'] : [], file);
  if (!analytics) assert.doesNotMatch(html, /gtm\.js|gtag-init|cloudflareinsights/);
  assert.match(html, /<html lang="en">/, file);
  assert.match(html, /<\/details>\s*<a href="\/privacy\/"/, file);
}
execFileSync(process.execPath, ['scripts/check-links.mjs'], { cwd: root });
// Mutate a temporary copy so a failed test can never contaminate the release.
const copy = fs.mkdtempSync(path.join(os.tmpdir(), 'links-'));
try {
  fs.cpSync(root + 'dist', copy + '/dist', { recursive: true });
  for (const script of ['check-links', 'site-index', 'retired', 'page-dates']) {
    const name = '/scripts/' + script + '.mjs';
    fs.cpSync(root + name, copy + name);
  }
  // No outbound traffic in tests. Exercise retries, blocked hosts and referral safety.
  fs.writeFileSync(copy + '/mock.mjs', `
    globalThis.fetch = async input => {
      const url = new URL(input);
      if (url.hostname === 'example.invalid' || url.pathname === '/u/adi3www') {
        console.error('unexpected request');
        process.exit(2);
      }
      if (url.hostname === 'x.com') return new Response(null, { status: 403 });
      if (url.hostname === 'tools.google.com') return Response.redirect('https://support.google.com/analytics/');
      if (url.hostname === 'github.com' && url.pathname === '/adi3www') return new Response(null, { status: 410 });
      return new Response(null, { status: 200 });
    };
  `);
  fs.appendFileSync(copy + '/dist/index.html', '<a href="https://example.invalid/">unapproved</a>');
  const mock = spawnSync(process.execPath, ['--import', './mock.mjs', 'scripts/check-links.mjs', '--external'],
    { cwd: copy, encoding: 'utf8' });
  assert.equal(mock.status, 1);
  assert.match(mock.stderr, /::error::410 https:\/\/github\.com\/adi3www/);
  assert.match(mock.stderr, /::warning::unverified https:\/\/x\.com/);
  assert.match(mock.stderr, /unapproved destination example\.invalid/);
  assert.ok(mock.stdout.includes('200 https://tools.google.com/dlpage/gaoptout'));
  fs.appendFileSync(copy + '/dist/index.html', '<a href="/missing/">test</a><a href="/tools/ip/#missing">anchor</a>');
  fs.rmSync(copy + '/dist/tools/ip/core.js');
  const run = spawnSync(process.execPath, ['scripts/check-links.mjs'], { cwd: copy, encoding: 'utf8' });
  assert.equal(run.status, 1);
  for (const error of ['missing anchor', '/missing/', 'core.js']) assert.ok(run.stderr.includes(error));
} finally {
  fs.rmSync(copy, { recursive: true, force: true });
}
console.log('ok - release boundary, privacy links and broken file, anchor and module detection');
