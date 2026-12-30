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
  run(process.execPath, ['scripts/build-journal.mjs']);
  run(process.execPath, ['scripts/verify-index.mjs']);
  return read('sitemap.xml');
};
const article = 'content/journal/2024-01-02-example.md';
const page = (url) => '<head><title>Test</title><link href="https://adi3www.fun' + url + '" rel="canonical"></head>';
try {
  run('git', ['init', '-q']);
  for (const name of ['page-dates', 'site-index', 'build-journal', 'verify-index', 'locales']) {
    write('scripts/' + name + '.mjs', fs.readFileSync(fileURLToPath(new URL('./' + name + '.mjs', import.meta.url))));
  }
  for (const name of ['i18n.js', 'style.css']) write(name, fs.readFileSync(new URL('../' + name, import.meta.url)));
  write('_routes.json', '{"version":1,"include":["/*"],"exclude":[]}');
  write('_headers', '/hidden/*\n  X-Robots-Tag: noindex');
  write('robots.txt', 'Sitemap: https://adi3www.fun/sitemap.xml\n');
  const home = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  write('index.html', home);
  write('404.html', page('/404'));
  write('hidden/index.html', page('/hidden/'));
  write('private/index.html', '<meta content="NoIndex, follow" name="robots">');
  write(article, '---\ntitle: One\n---\n\nInitial note.');
  commit('2024-01-03T12:00:00Z');
  const first = build();
  assert.doesNotMatch(first, /private|404|hidden/);
  assert.match(first, /example\/<\/loc>\s*<lastmod>2024-01-02/);
  assert.equal(first, build());
  write('tools/new/index.html', page('/tools/new/'));
  write('id/example/index.html', page('/id/example/'));
  write(article, '---\ntitle: Revised\n---\n\nRevised text.');
  write('index.html', home + '<style>body{color:blue}</style>');
  commit('2024-02-01T20:00:00Z');
  const revised = build();
  assert.match(revised, /fun\/<\/loc>\s*<lastmod>2024-01-03/);
  assert.match(revised, /example\/<\/loc>\s*<lastmod>2024-02-02/);
  assert.match(read('journal/example/index.html'), /"datePublished": "2024-01-02"/);
  for (const url of ['/tools/new/', '/id/example/']) {
    for (const file of ['sitemap.xml', 'llms.txt', '_routes.json']) assert.ok(read(file).includes(url));
  }
  write('content/journal/2024-02-10-two.md', '---\ntitle: Second\n---\n\nSecond entry.');
  commit('2024-02-10T03:00:00Z');
  assert.ok(build().includes('/journal/two/'));
  fs.unlinkSync(path.join(tmp, 'content/journal/2024-02-10-two.md'));
  fs.unlinkSync(path.join(tmp, 'tools/new/index.html'));
  commit('2024-02-12T12:00:00Z');
  const after = build();
  assert.match(after, /journal\/<\/loc>\s*<lastmod>2024-02-12/);
  for (const file of ['sitemap.xml', 'llms.txt', '_routes.json']) assert.doesNotMatch(read(file), /tools\/new|journal\/two/);
  assert.ok(!fs.existsSync(path.join(tmp, 'journal/two/index.html')));
  write(article, '---\ntitle: EN\ntitle_id: ID\n---\n\n=== en ===\n\nEnglish post.\n\n=== id ===\n\nID post.');
  build();
  const translated = read('id/journal/example/index.html');
  write('id/journal/example/index.html', translated.replace('hreflang="en"', 'hreflang="fr"'));
  assert.throws(() => run(process.execPath, ['scripts/verify-index.mjs']), /hreflang|reciprocal/);
  write('id/journal/example/index.html', translated);
  assert.match(read('journal/example/index.html'), /English post\./);
  assert.doesNotMatch(read('journal/example/index.html'), /ID post\./);
  assert.match(read('id/journal/example/index.html'), /ID post\./);
  assert.doesNotMatch(read('id/journal/example/index.html'), /English post\./);
  write(article, '---\ntitle: ID\nlang: id\n---\n\nID only.');
  build();
  assert.ok(!fs.existsSync(path.join(tmp, 'journal/example/index.html')));
  assert.doesNotMatch(read('id/journal/example/index.html'), /rel="alternate"|data-lang-toggle/);
  const graph = file => JSON.parse(read(file).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'][0];
  const entry = graph('journal/index.html').blogPost[0];
  const post = graph('id/journal/example/index.html');
  assert.equal(entry['@id'], post['@id']);
  assert.equal(entry.inLanguage, 'id');
  assert.equal(post.author['@id'], 'https://adi3www.fun/#person');
  assert.equal(post.author.url, 'https://adi3www.fun/id/about/');
  assert.match(read('journal/index.html'), /href="\/id\/journal\/example\/"/);
  fs.unlinkSync(path.join(tmp, article));
  assert.doesNotMatch(build(), /journal/);
  write('sitemap.xml', first);
  assert.throws(() => run(process.execPath, ['scripts/verify-index.mjs']), /sitemap does not match/);
  write('other/index.html', page('/wrong/'));
  assert.throws(build, /canonical/);
  write('other/index.html', page('/other/'));
  write(article, '---\ntitle: Date\nupdated: 2024-02-31\n---\n\nBody.');
  assert.throws(build, /invalid date/);
  console.log('ok - sitemap discovery, localization, revisions, exclusions, deletion and invalid builds');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
