// A disposable site with dated commits exercises the same generator Pages runs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'adiew sitemap '));
const read = (name) => fs.readFileSync(path.join(tmp, name), 'utf8');
const write = (file, text) => {
  fs.mkdirSync(path.dirname(path.join(tmp, file)), { recursive: true });
  fs.writeFileSync(path.join(tmp, file), text);
};
const run = (exe, args, env = {}) => execFileSync(exe, args, {
  cwd: tmp, stdio: 'pipe', env: { ...process.env, ...env }
});
const commit = (date) => {
  run('git', ['add', '.']);
  run('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false',
    'commit', '-qm', 'fixture'], { GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date });
};
const build = () => {
  run(process.execPath, ['scripts/site-index.mjs']);
  run(process.execPath, ['scripts/verify-index.mjs']);
  return read('sitemap.xml');
};
const page = url => '<html lang="en"><head><title>Test</title><link href="https://adi3www.fun' +
  url + '" rel="canonical"></head><body>Example</body></html>';
try {
  run('git', ['init', '-q']);
  for (const name of ['page-dates', 'site-index', 'retired', 'verify-index']) {
    write('scripts/' + name + '.mjs', fs.readFileSync(fileURLToPath(new URL('./' + name + '.mjs', import.meta.url))));
  }
  write('_headers', '/hidden/*\n  X-Robots-Tag: noindex');
  write('robots.txt', 'Sitemap: https://adi3www.fun/sitemap.xml\n');
  write('index.html', page('/'));
  write('404.html', page('/404'));
  write('hidden/index.html', page('/hidden/'));
  write('private/index.html', '<meta content="NoIndex, follow" name="robots">');
  write('dist/obsolete/index.html', page('/obsolete/'));
  commit('2024-01-03T12:00:00Z');
  const first = build();
  assert.doesNotMatch(first, /private|404|hidden|obsolete/);
  assert.equal(first, build());
  write('tools/new/index.html', page('/tools/new/'));
  write('index.html', page('/').replace('</head>', '<style>body{color:blue}</style></head>'));
  commit('2024-02-01T20:00:00Z');
  const revised = build();
  assert.match(revised, /fun\/<\/loc>\s*<lastmod>2024-01-03/);
  assert.match(revised, /new\/<\/loc>\s*<lastmod>2024-02-02/);
  const outputs = ['sitemap.xml', 'llms.txt', '_routes.json'];
  for (const file of outputs) assert.ok(read(file).includes('/tools/new/'));
  write('tools/new/index.html', page('/tools/new/').replace('Example', 'Updated'));
  commit('2024-02-10T03:00:00Z');
  assert.match(build(), /new\/<\/loc>\s*<lastmod>2024-02-10/);
  fs.unlinkSync(path.join(tmp, 'tools/new/index.html'));
  commit('2024-02-12T12:00:00Z');
  assert.equal(build(), first);
  for (const file of outputs) assert.ok(!read(file).includes('/tools/new/'));
  write('sitemap.xml', revised);
  assert.throws(() => run(process.execPath, ['scripts/verify-index.mjs']), /sitemap does not match/);
  write('other/index.html', page('/wrong/'));
  assert.throws(build, /canonical/);
  write('other/index.html', page('/other/'));
  write('sitemap.xml', build().replace('2024-01-03', '2024-02-31'));
  assert.throws(() => run(process.execPath, ['scripts/verify-index.mjs']), /invalid date/);
  console.log('ok - sitemap discovery, revisions, exclusions, deletion and invalid builds');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
