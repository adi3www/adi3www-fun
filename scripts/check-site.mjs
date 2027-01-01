// Run with: node scripts/check-site.mjs
// Dependency-free sanity checks for the static site: metadata, navigation, links and structured data.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifyIndex } from './verify-index.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const ORIGIN = 'https://adi3www.fun';
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(ROOT, p));

// file, public path, listed in the sitemap
const PAGES = [
  { file: 'index.html', url: '/', indexed: true, image: '/social-preview.png' },
  { file: 'about/index.html', url: '/about/', indexed: true, image: '/about/social-preview.png' },
  { file: 'tools/index.html', url: '/tools/', indexed: true, image: '/tools/social-preview.png' },
  { file: 'tools/dca/index.html', url: '/tools/dca/', indexed: true, image: '/tools/dca/social-preview.png' },
  { file: 'tools/be/index.html', url: '/tools/be/', indexed: true, image: '/tools/be/social-preview.png' },
  { file: 'tools/ip/index.html', url: '/tools/ip/', indexed: true, image: '/tools/ip/social-preview.png' },
  { file: 'privacy/index.html', url: '/privacy/', indexed: true, image: '/privacy/social-preview.png' },
  { file: '404.html', url: null, indexed: false, image: null }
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

const pages = PAGES.map((p) => ({ ...p, html: read(p.file) }));

t('every page opens and has one h1 and lang="en"', () => {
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
    const png = fs.readFileSync(path.join(ROOT, p.image.slice(1)));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', p.image);
    assert.equal(png.readUInt32BE(16), 1200, p.image + ' width');
    assert.equal(png.readUInt32BE(20), 630, p.image + ' height');
    assert.equal(meta(p.html, 'property', 'og:image:type'), 'image/png', p.file);
    assert.equal(meta(p.html, 'property', 'og:image:width'), '1200', p.file);
    assert.equal(meta(p.html, 'property', 'og:image:height'), '630', p.file);
    assert.equal(meta(p.html, 'name', 'twitter:card'), 'summary_large_image', p.file);
    const version = createHash('sha256').update(png).digest('hex').slice(0, 10);
    const imageUrl = ORIGIN + p.image + '?v=' + version;
    assert.equal(meta(p.html, 'property', 'og:image'), imageUrl, p.file + ' og:image');
    assert.equal(meta(p.html, 'name', 'twitter:image'), imageUrl, p.file + ' twitter:image');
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

t('privacy follows links in every footer', () => {
  for (const { file, html } of pages) {
    const footer = html.match(/<footer>([\s\S]*?)<\/footer>/)[1];
    assert.match(footer, /<\/details>\s*<a href="\/privacy\/"[^>]*>.*?privacy.*?<\/a>\s*<\/nav>/, file);
    assert.equal((footer.match(/href="\/privacy\/"/g) || []).length, 1, file);
    assert.match(footer, /<p>© \d{4} (?:<a href="\/">)?adiew(?:<\/a>)?<\/p>/, file);
    assert.doesNotMatch(html, /hreflang=|data-lang-toggle|data-i[=-]/, file);
  }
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
      assert.match(p.html, /class="privacy"/);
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

t('no automatic social preview capture is left', () => {
  assert.ok(!exists('.gitlab-ci.yml'), '.gitlab-ci.yml still exists');
  assert.ok(!exists('scripts/generate-previews.mjs'), 'generate-previews.mjs still exists');
  const pkg = JSON.parse(read('package.json'));
  assert.ok(!JSON.stringify(pkg).match(/playwright|screenshot|preview/i), 'package.json still mentions screenshots');
});

console.log(n + ' site checks passed');
