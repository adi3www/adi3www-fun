// Run with: node scripts/check-site.mjs
// Dependency-free sanity checks for the static site: metadata, navigation, links, structured data and translations.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { verifyIndex } from './verify-index.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const ORIGIN = 'https://adi3www.fun';
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(ROOT, p));

// file, public path, has the language switcher, listed in the sitemap
const PAGES = [
  { file: 'index.html', url: '/', lang: false, indexed: true, image: '/social-preview.png' },
  { file: 'about/index.html', url: '/about/', lang: true, indexed: true, image: '/about/social-preview.png' },
  { file: 'tools/index.html', url: '/tools/', lang: true, indexed: true, image: '/tools/social-preview.png' },
  { file: 'tools/dca/index.html', url: '/tools/dca/', lang: true, indexed: true, image: '/tools/dca/social-preview.png' },
  { file: 'tools/be/index.html', url: '/tools/be/', lang: true, indexed: true, image: '/tools/be/social-preview.png' },
  { file: 'tools/ip/index.html', url: '/tools/ip/', lang: true, indexed: true, image: '/tools/ip/social-preview.png' },
  { file: 'privacy/index.html', url: '/privacy/', lang: true, indexed: true, image: '/social-preview.png' },
  { file: '404.html', url: null, lang: false, indexed: false, image: null }
];

// the Links dropdown, in order: label, url, whether it is a referral (sponsored) link
const LINKS = [
  ['x', 'https://x.com/adi3www', false],
  ['github', 'https://github.com/adi3www', false],
  ['pump.fun', 'https://pump.fun/u/adi3www', true],
  ['terminal', 'https://trade.padre.gg/rk/adi3www', true],
  ['basedbot', 'https://t.me/based_eth_bot?start=r_adi3www', true],
  ['spotify', 'https://open.spotify.com/user/31kq6tck5pgbsc7tm3xl42gslgkq', false]
];

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok -', name); };
const meta = (html, attr, name) => {
  const m = html.match(new RegExp('<meta\\s+' + attr + '="' + name + '"\\s+content="([^"]*)"', 'i'));
  return m ? m[1] : null;
};
const strip = (s) => s.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

// load the translation dictionary without a browser
const ctx = { document: { documentElement: { lang: 'id', classList: { add() {}, remove() {} } }, readyState: 'complete', querySelectorAll: () => [], addEventListener() {}, dispatchEvent() {} },
  localStorage: { getItem: () => 'id', setItem() {} }, CustomEvent: function () {} };
ctx.window = ctx;
vm.runInNewContext(read('i18n.js'), ctx);
const I18N = ctx.I18N;

const pages = PAGES.map((p) => ({ ...p, html: read(p.file) }));

t('every page opens and has one h1 and lang="en" by default', () => {
  for (const p of pages) {
    assert.match(p.html, /<html lang="en">/, p.file);
    assert.equal((p.html.match(/<h1[ >]/g) || []).length, 1, p.file + ' h1');
  }
});

t('title and description are unique, and the description fits a search snippet', () => {
  const titles = new Set();
  const descs = new Set();
  for (const p of pages) {
    const title = p.html.match(/<title>([^<]*)<\/title>/)[1];
    assert.ok(title.length > 0 && title.length <= 70, p.file + ' title length ' + title.length);
    assert.ok(!titles.has(title), 'duplicate title ' + title);
    titles.add(title);
    if (!p.indexed) continue;
    const d = meta(p.html, 'name', 'description');
    assert.ok(d && d.length >= 50 && d.length <= 160, p.file + ' description length ' + (d && d.length));
    assert.ok(!descs.has(d), 'duplicate description ' + d);
    descs.add(d);
  }
});

t('canonical, open graph and twitter tags are complete and agree', () => {
  for (const p of pages.filter((x) => x.indexed)) {
    assert.equal(p.html.match(/rel="canonical" href="([^"]*)"/)[1], ORIGIN + p.url, p.file + ' canonical');
    assert.equal(meta(p.html, 'property', 'og:url'), ORIGIN + p.url, p.file + ' og:url');
    assert.equal(meta(p.html, 'property', 'og:image'), ORIGIN + p.image, p.file + ' og:image');
    assert.equal(meta(p.html, 'name', 'twitter:image'), ORIGIN + p.image, p.file + ' twitter:image');
    assert.ok(exists(p.image.slice(1)), p.file + ' social-preview.png is missing');
    for (const k of [['property', 'og:title'], ['property', 'og:description'], ['property', 'og:image:alt'], ['name', 'twitter:title'],
      ['name', 'twitter:description'], ['name', 'twitter:image:alt'], ['name', 'twitter:card']]) {
      assert.ok(meta(p.html, k[0], k[1]), p.file + ' missing ' + k[1]);
    }
    assert.equal(meta(p.html, 'property', 'og:title'), meta(p.html, 'name', 'twitter:title'), p.file + ' og/twitter title');
    assert.equal(meta(p.html, 'property', 'og:description'), meta(p.html, 'name', 'twitter:description'), p.file + ' og/twitter description');
    assert.equal(meta(p.html, 'property', 'og:image:alt'), meta(p.html, 'name', 'twitter:image:alt'), p.file + ' og/twitter alt');
  }
  const nf = pages.find((x) => x.file === '404.html');
  assert.match(nf.html, /name="robots" content="noindex"/);
});

t('home page no longer presents "unapologetic degen" as its identity', () => {
  const home = pages[0].html;
  assert.ok(!/unapologetic|degen/i.test(home), 'home still mentions it');
  const main = home.match(/<main>([\s\S]*?)<\/main>/)[1];
  assert.equal(strip(main), 'adiew unfiltered mind');
  assert.doesNotMatch(main, /<a\b|<nav\b/);
  assert.match(home, /<footer>[\s\S]*?href="\/tools\/"/);
  assert.match(home, /<title>adiew — unfiltered mind<\/title>/);
  assert.match(home, /<span class="t-text">unfiltered mind<\/span>/);
});

t('about page keeps its four cards and "unapologetic degen" in the degen card', () => {
  const about = pages[1].html;
  const cards = [...about.matchAll(/<h2[^>]*>(\[ [^\]]+ \])<\/h2>/g)].map((m) => m[1]);
  assert.deepEqual(cards, ['[ accountant ]', '[ musician ]', '[ tinkerer ]', '[ degen ]']);
  const degen = about.match(/\[ degen \]<\/h2>\s*<p[^>]*>(.*?)<\/p>/s)[1];
  assert.match(degen, /unapologetic degen/);
});

t('structured data parses and points at this page', () => {
  for (const p of pages.filter((x) => x.indexed)) {
    const blocks = [...p.html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.equal(blocks.length, 1, p.file + ' json-ld blocks');
    const data = JSON.parse(blocks[0][1]);
    const text = JSON.stringify(data);
    assert.ok(text.includes('"' + ORIGIN + p.url + '"'), p.file + ' json-ld url');
    if (p.file === 'index.html') assert.ok(!/unapologetic/.test(text));
  }
});

t('navigation: same Links dropdown on every page, no trade or contact menu', () => {
  for (const p of pages) {
    const nav = p.html.match(/<nav class="footer-nav"[\s\S]*?<\/nav>/)[0];
    assert.ok(!/\b(trade|contact)\b/i.test(strip(nav)), p.file + ' still has trade/contact');
    assert.equal((nav.match(/<details/g) || []).length, 1, p.file + ' dropdown count');
    const menu = nav.match(/<div class="fm-menu">([\s\S]*?)<\/div>/)[1];
    const items = [...menu.matchAll(/<a href="([^"]+)" target="_blank" rel="([^"]+)">([^<]*?)(?: <span class="ref">ref<\/span>)?<\/a>/g)];
    assert.equal(items.length, LINKS.length, p.file + ' link count');
    LINKS.forEach(([label, url, sponsored], i) => {
      assert.equal(items[i][3].trim(), label, p.file + ' label #' + i);
      assert.equal(items[i][1], url, p.file + ' url ' + label);
      const rel = items[i][2].split(' ');
      assert.ok(rel.includes('noopener') && rel.includes('noreferrer'), p.file + ' rel ' + label);
      assert.equal(rel.includes('sponsored'), sponsored, p.file + ' sponsored ' + label);
    });
    assert.match(nav, /<summary><span class="b" aria-hidden="true">\[ <\/span>links /, p.file + ' summary label');
  }
});

t('navigation: journal link sits right after about on every page', () => {
  for (const p of pages) {
    const nav = p.html.match(/<nav class="footer-nav"[\s\S]*?<\/nav>/)[0];
    const links = [...nav.matchAll(/<a href="(\/[^"]*)"/g)].map((m) => m[1]);
    const i = links.indexOf('/journal/');
    assert.ok(i > 0, p.file + ' has no journal link');
    assert.equal(links[i - 1], p.file === 'about/index.html' ? '/' : '/about/', p.file + ' journal must follow about (home on the about page)');
  }
});

t('language button: present on every page except home, label starts as "bahasa"', () => {
  for (const p of pages) {
    const has = /data-lang-toggle/.test(p.html);
    assert.equal(has, p.lang, p.file + ' language button');
    assert.equal(/src="\/i18n\.js(?:\?v=[a-f0-9]+)?"/.test(p.html), p.lang, p.file + ' i18n.js');
    if (has) {
      assert.match(p.html, /<span class="lang-label" lang="id">bahasa<\/span>/);
      // one row with the breadcrumb on the left and the button on the right, never inside the footer
      assert.match(p.html, /<div class="topbar[^"]*">\s*<nav class="crumb"[\s\S]*?<\/nav>\s*<a class="lang-btn" data-lang-toggle/, p.file + ' topbar');
      assert.ok(!/<footer>[\s\S]*data-lang-toggle/.test(p.html), p.file + ' button still in footer');
    }
  }
});

t('every data-i key has an indonesian translation', () => {
  const S = I18N.dict.S;
  let keys = 0;
  for (const p of pages.filter((x) => x.lang)) {
    for (const m of p.html.matchAll(/data-i(?:-placeholder|-aria-label)?="([^"]+)"/g)) {
      assert.ok(Object.prototype.hasOwnProperty.call(S, m[1]), p.file + ' missing key ' + m[1]);
      keys++;
    }
  }
  assert.ok(keys > 60);
  for (const k of Object.keys(S)) {
    assert.ok(pages.some((p) => p.html.includes('"' + k + '"')) || read('scripts/locales.mjs').includes("'" + k + "'") || read('scripts/build-journal.mjs').includes('"' + k + '"'), 'unused translation key ' + k);
  }
});

t('script translations: templates, patterns and unknown text', () => {
  assert.equal(I18N.lang(), 'id');
  assert.equal(I18N.t('{n} subnets of /{p}', { n: 8, p: 20 }), '8 subnet /20');
  assert.equal(I18N.t('line 2: hosts must be between 1 and 2147483648'), 'baris 2: jumlah host harus antara 1 dan 2147483648');
  assert.equal(I18N.t('spans several ranges: private network ... loopback'), 'mencakup beberapa rentang: network privat ... loopback');
  assert.equal(I18N.t('too small (smallest is /28)'), 'terlalu kecil (terkecil /28)');
  const before = I18N.missing.length;
  assert.equal(I18N.t('a sentence nobody translated'), 'a sentence nobody translated');
  assert.equal(I18N.missing.length, before + 1);
});

t('no inline scripts, no analytics on calculators, google tag loads in order elsewhere', () => {
  for (const p of pages) {
    const inline = [...p.html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*ld\+json)[^>]*>/g)];
    assert.equal(inline.length, 0, p.file + ' has an inline script');
  }
  for (const p of pages.filter((x) => x.indexed)) {
    if (p.url === '/privacy/') {
      assert.doesNotMatch(p.html, /gtag-init|googletagmanager|google-analytics|cloudflareinsights/i);
      continue;
    }
    if (['/tools/ip/', '/tools/be/', '/tools/dca/'].includes(p.url)) {
      assert.doesNotMatch(p.html, /gtag-init|googletagmanager|google-analytics|cloudflareinsights/i);
      assert.match(p.html, /id="clear-all"/);
      assert.match(p.html, /data-i="(?:ip|calc)\.privacy"/);
      continue;
    }
    const init = p.html.indexOf('src="/gtag-init.js"');
    const tag = p.html.indexOf('googletagmanager.com/gtm.js?id=GTM-');
    assert.ok(init > -1 && tag > init, p.file + ' google tag order');
    assert.equal((p.html.match(/gtm\.js\?id=/g) || []).length, 1, p.file + ' must have exactly one google tag');
  }
  assert.ok(exists('gtag-init.js'));
  const csp = read('_headers').split('\n')[1];
  for (const part of ['script-src', 'img-src', 'connect-src']) assert.match(csp, new RegExp(part + "[^;]*googletagmanager"), 'CSP ' + part);
  assert.ok(!/unsafe-inline/.test(csp), 'CSP must not allow unsafe-inline');
});

t('internal links and assets resolve to files', () => {
  for (const p of pages) {
    for (const m of p.html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
      let target = m[1];
      if (target.endsWith('/')) target += 'index.html';
      assert.ok(exists(target.slice(1)), p.file + ' broken reference ' + m[1]);
    }
  }
});

t('sitemap, guide, dates and canonical pages match', verifyIndex);

t('journal: generated pages are complete, consistent and in the sitemap', () => {
  const listFile = 'journal/index.html';
  assert.ok(exists(listFile), 'run npm run journal');
  const list = read(listFile);
  const slugs = ['journal', 'id/journal'].flatMap(dir => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })
    .filter(d => d.isDirectory() && exists(dir + '/' + d.name + '/index.html')).map(d => dir + '/' + d.name + '/index.html'));
  const sm = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((l) => l.includes('/journal/'));
  const src = fs.existsSync(path.join(ROOT, 'content/journal')) ? fs.readdirSync(path.join(ROOT, 'content/journal')).filter((f) => f.endsWith('.md') && !f.startsWith('_')) : [];
  const expected = src.flatMap(file => {
    const raw = read('content/journal/' + file);
    const slug = file.slice(11, -3);
    const languages = /^=== id ===/m.test(raw) ? ['en', 'id'] : [/^lang: id/m.test(raw) ? 'id' : 'en'];
    return languages.map(lang => (lang === 'id' ? 'id/' : '') + 'journal/' + slug + '/index.html');
  });
  assert.deepEqual(slugs.sort(), expected.sort(), 'every article needs the correct language pages');
  assert.equal(sm.length, slugs.length ? slugs.length + 2 : 0, 'sitemap journal entries');
  assert.match(list, slugs.length ? /content="index, follow/ : /content="noindex/, 'list robots');
  const image = list.match(/property="og:image" content="https:\/\/adi3www\.fun(\/[^"]+)"/)[1];
  assert.ok(exists(image.slice(1)), 'journal og:image missing: ' + image);
  for (const f of [listFile, 'id/' + listFile, ...slugs]) {
    const html = read(f);
    const isList = f.endsWith(listFile);
    const lang = f.startsWith('id/') ? 'id' : 'en';
    const url = '/' + f.replace(/index\.html$/, '');
    assert.equal(html.match(/rel="canonical" href="([^"]*)"/)[1], ORIGIN + url, f + ' canonical');
    assert.equal(meta(html, 'property', 'og:url'), ORIGIN + url, f + ' og:url');
    assert.equal(meta(html, 'property', 'og:title'), meta(html, 'name', 'twitter:title'), f + ' og/twitter title');
    assert.ok(meta(html, 'name', 'description').length > 0 && meta(html, 'name', 'description').length <= 160, f + ' description length');
    assert.equal((html.match(/<h1[ >]/g) || []).length, 1, f + ' h1');
    assert.match(html, /<script src="\/i18n\.js\?v=[a-f0-9]+"><\/script>/);
    assert.match(html, /<script src="\/gtag-init\.js"><\/script>/);
    if (html.includes('data-lang-toggle')) assert.match(html, /<div class="topbar">\s*<nav class="crumb"[\s\S]*?<\/nav>\s*<a class="lang-btn" data-lang-toggle/, f + ' topbar');
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    assert.equal(blocks.length, 1);
    JSON.parse(blocks[0][1]);
    const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>/g)].filter((m) => !/application\/ld\+json/.test(m[1]));
    assert.equal(inline.length, 0, f + ' inline script');
    if (!isList) assert.ok(sm.includes(ORIGIN + url), f + ' not in sitemap');
    assert.equal(html.includes('<a href="' + (lang === 'id' ? '/id' : '') + '/journal/"><span class="b"'), !isList, f + ' nav journal link');
    assert.ok(html.includes('<html lang="' + lang + '">'));
    assert.doesNotMatch(html, /data-post-lang|data-text-id/);
    if (!isList) assert.ok(html.includes('<article class="post" lang="' + lang + '">'));
    for (const m of html.matchAll(/data-i(?:-placeholder|-aria-label)?="([^"]+)"/g)) assert.ok(I18N.dict.S[m[1]] !== undefined, f + ' missing key ' + m[1]);
  }
});

t('no automatic social preview capture is left', () => {
  assert.ok(!exists('.gitlab-ci.yml'), '.gitlab-ci.yml still exists');
  assert.ok(!exists('scripts/generate-previews.mjs'), 'generate-previews.mjs still exists');
  const pkg = JSON.parse(read('package.json'));
  assert.ok(!JSON.stringify(pkg).match(/playwright|screenshot|preview/i), 'package.json still mentions screenshots');
});

console.log(n + ' site checks passed');
